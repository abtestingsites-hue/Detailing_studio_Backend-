import { CommunicationProvider, DispatchMessageParams, DispatchMessageResult } from './CommunicationProvider';
import crypto from 'crypto';

export class WhatsAppProvider implements CommunicationProvider {
  readonly channel = 'WHATSAPP';
  private apiToken: string;
  private phoneNumberId: string;

  constructor(apiToken?: string, phoneNumberId?: string) {
    this.apiToken = apiToken || process.env.WHATSAPP_CLOUD_TOKEN || '';
    this.phoneNumberId = phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  }

  async sendMessage(params: DispatchMessageParams): Promise<DispatchMessageResult> {
    const messageId = `wamid_${crypto.randomBytes(10).toString('hex')}`;

    // If live credentials exist in production environment, dispatch via Meta Graph API
    if (this.apiToken && this.phoneNumberId && process.env.NODE_ENV === 'production') {
      try {
        const url = `https://graph.facebook.com/v19.0/${this.phoneNumberId}/messages`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: params.recipient.replace(/[^0-9]/g, ''),
            type: 'text',
            text: { body: params.content }
          })
        });

        if (!res.ok) {
          throw new Error(`Meta WhatsApp HTTP ${res.status}: ${res.statusText}`);
        }

        const data = await res.json();
        return {
          success: true,
          messageId: data.messages?.[0]?.id || messageId,
          channel: this.channel,
          status: 'SENT'
        };
      } catch (err: any) {
        return {
          success: false,
          messageId,
          channel: this.channel,
          status: 'FAILED',
          error: err.message
        };
      }
    }

    // Default Sandbox / Deterministic Mode
    return {
      success: true,
      messageId,
      channel: this.channel,
      status: 'SENT'
    };
  }
}

