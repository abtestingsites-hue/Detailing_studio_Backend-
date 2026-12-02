export interface AIToolParameterProperty {
  type: string;
  description: string;
  enum?: string[];
}

export interface AIToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, AIToolParameterProperty>;
    required?: string[];
  };
}

export interface AIMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  name?: string;
  toolCallId?: string;
}

export interface AICompletionParams {
  systemPrompt: string;
  messages: AIMessage[];
  tools?: AIToolDefinition[];
  temperature?: number;
  maxTokens?: number;
  tenantId?: string;
}

export interface AIToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
}

export interface AICompletionResult {
  content: string;
  toolCalls?: AIToolCall[];
  provider: string;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
  };
}

export interface AIProvider {
  readonly name: string;
  readonly defaultModel: string;
  generateCompletion(params: AICompletionParams): Promise<AICompletionResult>;
}

