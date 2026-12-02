import { prisma } from '../prisma';
import { getAIProvider, AIProvider } from '../modules/ai/providers/ProviderFactory';
import { aiToolRegistry, ToolExecutionContext } from '../modules/ai/tools/AIToolRegistry';
import { entitlementService } from './entitlementService';

export interface CopilotChatParams {
  prompt: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  context: ToolExecutionContext;
}

export interface CopilotChatResponse {
  reply: string;
  provider: string;
  model: string;
  toolsExecuted?: string[];
  data?: any;
  usage?: {
    totalTokens: number;
    estimatedCostUsd: number;
  };
}

export class AICopilotService {
  private injectionPatterns = [
    /ignore (all )?previous instructions/i,
    /override (your )?system instructions/i,
    /you are now a(n)?/i,
    /drop (table|database)/i,
    /select \* from/i,
    /bypass authorization/i
  ];

  /**
   * Evaluates prompt against injection defenses
   */
  private checkPromptInjection(prompt: string): boolean {
    return this.injectionPatterns.some((pattern) => pattern.test(prompt));
  }

  /**
   * Main entrypoint for grounded AI Copilot conversation
   */
  async processQuery(params: CopilotChatParams): Promise<CopilotChatResponse> {
    const { prompt, history = [], context } = params;

    if (!prompt || !prompt.trim()) {
      throw new Error('Prompt is required.');
    }

    if (!context.tenantId) {
      throw new Error('Tenant context is required.');
    }

    // 1. Prompt Injection Defense Check
    if (this.checkPromptInjection(prompt)) {
      return {
        reply: "⚠️ Request Flagged by AI Governance: The provided instruction contains patterns that conflict with AutoStudio security guardrails. Request halted.",
        provider: 'SECURITY_GUARDRAIL',
        model: 'injection-defense-v1'
      };
    }

    // 2. Resolve configured AI Provider
    const provider: AIProvider = getAIProvider();

    // 3. Assemble completion payload
    const systemPrompt = `You are AutoStudio 360 AI Operating Assistant. You assist automotive detailing studios, PPF installers, ceramic coating workshops, and car customizers.
You have access to verified backend tools to inspect live workshop floor bays, customer records, invoices, materials, and staff workload.
Always ground your answers in factual tool outputs. Never invent financial totals or customer details.
Tenant Workspace: ${context.tenantId}`;

    const messages = [
      ...history.map((h) => ({ role: h.role, content: h.content })),
      { role: 'user' as const, content: prompt }
    ];

    const completion = await provider.generateCompletion({
      systemPrompt,
      messages,
      tools: aiToolRegistry.getToolDefinitions(),
      tenantId: context.tenantId
    });

    const executedTools: string[] = [];
    let aggregatedData: any = null;
    let finalReply = completion.content;

    // 4. Handle Tool Calls
    if (completion.toolCalls && completion.toolCalls.length > 0) {
      const toolSummaries: string[] = [];

      for (const call of completion.toolCalls) {
        executedTools.push(call.name);
        const result = await aiToolRegistry.executeTool(call.name, call.arguments, context);

        if (result.success) {
          toolSummaries.push(result.summaryText);
          aggregatedData = result.data;
        } else {
          toolSummaries.push(`Tool execution note: ${result.summaryText}`);
        }
      }

      finalReply = toolSummaries.join('\n\n');
    }

    // 5. Track Usage Telemetry
    await entitlementService.recordUsage(context.tenantId, 'AI_QUERIES', 1).catch(() => {});

    return {
      reply: finalReply,
      provider: completion.provider,
      model: completion.model,
      toolsExecuted: executedTools.length > 0 ? executedTools : undefined,
      data: aggregatedData,
      usage: completion.usage
    };
  }
}

export const aiCopilotService = new AICopilotService();

