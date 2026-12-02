export interface CheckoutSessionParams {
  tenantId: string;
  planId: string;
  planName: string;
  amount: number; // in minor units (e.g. paise / cents) or major Decimal
  currency: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
}

export interface CheckoutSessionResult {
  sessionId: string;
  gateway: string;
  checkoutUrl?: string;
  orderId?: string;
  amount: number;
  currency: string;
}

export interface WebhookProcessResult {
  handled: boolean;
  eventType: string;
  tenantId?: string;
  subscriptionId?: string;
  invoiceId?: string;
  amountPaid?: number;
  currency?: string;
  status?: string;
}

export interface PaymentProvider {
  readonly name: string;
  createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutSessionResult>;
  verifyWebhookSignature(rawBody: string | Buffer, signature: string): boolean;
  processWebhook(event: any): Promise<WebhookProcessResult>;
}

