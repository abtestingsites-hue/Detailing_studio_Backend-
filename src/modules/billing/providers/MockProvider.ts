import crypto from 'crypto';
import { PaymentProvider, CheckoutSessionParams, CheckoutSessionResult, WebhookProcessResult } from './PaymentProvider';

export class MockProvider implements PaymentProvider {
  readonly name = 'MOCK_SANDBOX';

  async createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutSessionResult> {
    const sessionId = `mock_sess_${crypto.randomBytes(8).toString('hex')}`;
    return {
      sessionId,
      gateway: this.name,
      orderId: `mock_order_${Date.now()}`,
      amount: params.amount,
      currency: params.currency || 'INR',
      checkoutUrl: `/billing/mock-checkout?session_id=${sessionId}&amount=${params.amount}`
    };
  }

  verifyWebhookSignature(rawBody: string | Buffer, signature: string): boolean {
    return signature === 'valid_mock_signature' || signature.startsWith('mock_sig_');
  }

  async processWebhook(event: any): Promise<WebhookProcessResult> {
    return {
      handled: true,
      eventType: event.type || 'subscription.payment.succeeded',
      tenantId: event.tenantId,
      subscriptionId: event.subscriptionId,
      amountPaid: event.amount || 2999,
      currency: event.currency || 'INR',
      status: 'PAID'
    };
  }
}

