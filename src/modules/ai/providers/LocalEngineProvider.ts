import { AIProvider, AICompletionParams, AICompletionResult, AIToolCall } from './AIProvider';

export class LocalEngineProvider implements AIProvider {
  readonly name = 'LOCAL_DETERMINISTIC_ENGINE';
  readonly defaultModel = 'autostudio-intent-v1';

  async generateCompletion(params: AICompletionParams): Promise<AICompletionResult> {
    const lastUserMessage = [...params.messages].reverse().find((m) => m.role === 'user');
    const prompt = (lastUserMessage?.content || '').toLowerCase();
    const toolCalls: AIToolCall[] = [];

    // Intent detection mapped to grounded tool execution
    if (prompt.includes('active') || prompt.includes('floor') || prompt.includes('bay') || prompt.includes('in progress')) {
      toolCalls.push({
        id: `call_ws_${Date.now()}`,
        name: 'get_workshop_status',
        arguments: {}
      });
    } else if (prompt.includes('delay') || prompt.includes('late') || prompt.includes('overdue project')) {
      toolCalls.push({
        id: `call_del_${Date.now()}`,
        name: 'get_delayed_jobs',
        arguments: {}
      });
    } else if (prompt.includes('revenue') || prompt.includes('profit') || prompt.includes('sales') || prompt.includes('financial')) {
      toolCalls.push({
        id: `call_rev_${Date.now()}`,
        name: 'get_revenue_summary',
        arguments: { timeRange: 'month' }
      });
    } else if (prompt.includes('outstanding') || prompt.includes('unpaid') || prompt.includes('pending payment') || prompt.includes('due balance')) {
      toolCalls.push({
        id: `call_pay_${Date.now()}`,
        name: 'get_outstanding_payments',
        arguments: {}
      });
    } else if (prompt.includes('inventory') || prompt.includes('stock') || prompt.includes('materials') || prompt.includes('reorder') || prompt.includes('low')) {
      toolCalls.push({
        id: `call_inv_${Date.now()}`,
        name: 'get_inventory_status',
        arguments: { onlyLowStock: prompt.includes('low') || prompt.includes('reorder') }
      });
    } else if (prompt.includes('lead') || prompt.includes('inquiry') || prompt.includes('crm') || prompt.includes('pipeline')) {
      toolCalls.push({
        id: `call_crm_${Date.now()}`,
        name: 'get_lead_pipeline',
        arguments: {}
      });
    } else if (prompt.includes('technician') || prompt.includes('staff') || prompt.includes('workload') || prompt.includes('employee')) {
      toolCalls.push({
        id: `call_stf_${Date.now()}`,
        name: 'get_staff_workload',
        arguments: {}
      });
    } else if (prompt.includes('quote') || prompt.includes('estimate') || prompt.includes('conversion')) {
      toolCalls.push({
        id: `call_qte_${Date.now()}`,
        name: 'get_quotation_summary',
        arguments: {}
      });
    }

    // Estimate token footprint
    const promptTokens = Math.ceil(prompt.length / 4) + 120;
    const completionTokens = toolCalls.length > 0 ? 50 : 80;

    return {
      content: toolCalls.length > 0
        ? 'Analyzing live workshop floor and business registry...'
        : "AutoStudio Copilot at your service. Ask me about active studio jobs, delayed projects, monthly revenue, pending invoices, material stock levels, or lead pipelines.",
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      provider: this.name,
      model: this.defaultModel,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCostUsd: 0.0
      }
    };
  }
}

