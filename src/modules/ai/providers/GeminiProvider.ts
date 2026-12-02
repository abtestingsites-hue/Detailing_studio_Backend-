import { AIProvider, AICompletionParams, AICompletionResult } from './AIProvider';

export class GeminiProvider implements AIProvider {
  readonly name = 'GOOGLE_GEMINI';
  readonly defaultModel = 'gemini-1.5-flash';
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.GEMINI_API_KEY || '';
  }

  async generateCompletion(params: AICompletionParams): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('Gemini API key is missing. Configure GEMINI_API_KEY in environment variables.');
    }

    // Call Google Gemini endpoint if API key is provided
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.defaultModel}:generateContent?key=${this.apiKey}`;
      const contents = params.messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents })
      });

      if (!res.ok) {
        throw new Error(`Gemini API error: ${res.statusText}`);
      }

      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';

      return {
        content: text,
        provider: this.name,
        model: this.defaultModel,
        usage: {
          promptTokens: data.usageMetadata?.promptTokenCount || 100,
          completionTokens: data.usageMetadata?.candidatesTokenCount || 50,
          totalTokens: data.usageMetadata?.totalTokenCount || 150,
          estimatedCostUsd: 0.00005
        }
      };
    } catch (err: any) {
      throw new Error(`Gemini Provider failure: ${err.message}`);
    }
  }
}

