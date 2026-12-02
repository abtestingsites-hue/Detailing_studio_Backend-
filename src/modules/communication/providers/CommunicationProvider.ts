export interface DispatchMessageParams {
  recipient: string;
  template: string;
  content: string;
  relatedId?: string;
  metadata?: Record<string, any>;
}

export interface DispatchMessageResult {
  success: boolean;
  messageId: string;
  channel: string;
  status: 'SENT' | 'DELIVERED' | 'FAILED' | 'SIMULATED';
  error?: string;
}

export interface CommunicationProvider {
  readonly channel: string;
  sendMessage(params: DispatchMessageParams): Promise<DispatchMessageResult>;
}

