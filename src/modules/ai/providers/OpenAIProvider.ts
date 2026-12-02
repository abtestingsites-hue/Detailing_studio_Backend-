import { AIProvider, AICompletionParams, AICompletionResult } from './AIProvider';

export class OpenAIProvider implements AIProvider {
  readonly name = 'OPENAI';
  readonly defaultModel = 'gpt-4o-mini';
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENAI_API_KEY || '';
  }

  async generateCompletion(params: AICompletionParams): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key missing. Configure OPENAI_API_KEY in environment variables.');
    }

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.defaultModel,
          messages: [
            { role: 'system', content: params.systemPrompt },
            ...params.messages.map((m) => ({ role: m.role, content: m.content }))
          ],
          temperature: params.temperature || 0.2
        })
      });

      if (!res.ok) {
        throw new Error(`OpenAI HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();
      const choice = data.choices?.[0];
      const content = choice?.message?.content || '';

      return {
        content,
        provider: this.name,
        model: this.defaultModel,
        usage: {
          promptTokens: data.usage?.prompt_tokens || 100,
          completionTokens: data.usage?.completion_tokens || 50,
          totalTokens: data.usage?.total_tokens || 150,
          estimatedCostUsd: 0.0001
        }
      };
    } catch (err: any) {
      throw new Error(`OpenAI Provider failure: ${err.message}`);
    }
  }
}

