import crypto from 'crypto';
import { PaymentProvider, CheckoutSessionParams, CheckoutSessionResult, WebhookProcessResult } from './PaymentProvider';

export class StripeProvider implements PaymentProvider {
  readonly name = 'STRIPE';
  private secretKey: string;
  private webhookSecret: string;

  constructor(secretKey?: string, webhookSecret?: string) {
    this.secretKey = secretKey || process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder_key';
    this.webhookSecret = webhookSecret || process.env.STRIPE_WEBHOOK_SECRET || 'whsec_placeholder';
  }

  async createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutSessionResult> {
    const sessionId = `cs_test_${crypto.randomBytes(12).toString('hex')}`;
    return {
      sessionId,
      gateway: this.name,
      amount: params.amount,
      currency: params.currency || 'USD',
      checkoutUrl: `https://checkout.stripe.com/pay/${sessionId}`
    };
  }

  verifyWebhookSignature(rawBody: string | Buffer, signatureHeader: string): boolean {
    if (!signatureHeader || !this.webhookSecret) return false;

    // Parse Stripe signature format: t=timestamp,v1=signature
    const parts = signatureHeader.split(',');
    const timestampPart = parts.find((p) => p.startsWith('t='));
    const sigPart = parts.find((p) => p.startsWith('v1='));

    if (!timestampPart || !sigPart) return false;

    const timestamp = timestampPart.replace('t=', '');
    const signature = sigPart.replace('v1=', '');

    const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
    const signedPayload = `${timestamp}.${bodyStr}`;

    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(signedPayload)
      .digest('hex');

    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }

  async processWebhook(event: any): Promise<WebhookProcessResult> {
    const eventType = event.type || 'checkout.session.completed';
    const data = event.data?.object || {};
    const metadata = data.metadata || {};

    return {
      handled: true,
      eventType,
      tenantId: metadata.tenantId,
      subscriptionId: metadata.subscriptionId,
      amountPaid: data.amount_total ? data.amount_total / 100 : undefined,
      currency: data.currency ? data.currency.toUpperCase() : 'USD',
      status: data.payment_status === 'paid' ? 'PAID' : 'FAILED'
    };
  }
}

