import crypto from 'crypto';
import { PaymentProvider, CheckoutSessionParams, CheckoutSessionResult, WebhookProcessResult } from './PaymentProvider';

export class RazorpayProvider implements PaymentProvider {
  readonly name = 'RAZORPAY';
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string;

  constructor(keyId?: string, keySecret?: string, webhookSecret?: string) {
    this.keyId = keyId || process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder_key';
    this.keySecret = keySecret || process.env.RAZORPAY_KEY_SECRET || 'rzp_test_placeholder_secret';
    this.webhookSecret = webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_webhook_secret_placeholder';
  }

  async createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutSessionResult> {
    const orderId = `order_${crypto.randomBytes(8).toString('hex')}`;
    const amountInPaise = Math.round(params.amount * 100);

    return {
      sessionId: orderId,
      gateway: this.name,
      orderId,
      amount: params.amount,
      currency: params.currency || 'INR',
      checkoutUrl: `https://api.razorpay.com/v1/checkout/mock?order_id=${orderId}`
    };
  }

  verifyWebhookSignature(rawBody: string | Buffer, signature: string): boolean {
    if (!signature || !this.webhookSecret) return false;
    const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
    const expectedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(bodyStr)
      .digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signature));
  }

  async processWebhook(event: any): Promise<WebhookProcessResult> {
    const eventType = event.event || 'payment.captured';
    const payload = event.payload || {};
    const payment = payload.payment?.entity || {};
    const notes = payment.notes || {};

    return {
      handled: true,
      eventType,
      tenantId: notes.tenantId,
      subscriptionId: notes.subscriptionId,
      amountPaid: payment.amount ? payment.amount / 100 : undefined,
      currency: payment.currency || 'INR',
      status: payment.status === 'captured' ? 'PAID' : 'FAILED'
    };
  }
}

