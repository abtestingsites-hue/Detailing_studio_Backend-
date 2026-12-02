import { PaymentProvider } from './PaymentProvider';
import { RazorpayProvider } from './RazorpayProvider';
import { StripeProvider } from './StripeProvider';
import { MockProvider } from './MockProvider';

export * from './PaymentProvider';
export * from './RazorpayProvider';
export * from './StripeProvider';
export * from './MockProvider';

export function getPaymentProvider(gatewayName?: string): PaymentProvider {
  const selected = (gatewayName || process.env.DEFAULT_PAYMENT_GATEWAY || 'MOCK_SANDBOX').toUpperCase();

  switch (selected) {
    case 'RAZORPAY':
      return new RazorpayProvider();
    case 'STRIPE':
      return new StripeProvider();
    case 'MOCK_SANDBOX':
    default:
      return new MockProvider();
  }
}

