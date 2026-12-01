export type PaymentProviderName = 'paymob' | 'whop';
export type PaymentProviderMode = 'test' | 'live';
export type InvoiceIssuer = 'academyos_manual' | 'academyos_paymob' | 'whop';

export type ProviderCheckoutRequest = {
  academyId: string;
  planVersionId: string;
  externalPlanId: string;
  operationId: string;
  returnUrl: string;
  customerEmail?: string | null;
};

export type ProviderCheckoutResult = {
  provider: PaymentProviderName;
  checkoutUrl: string;
  externalSessionId: string;
};

export type VerifiedWebhookEvent = {
  provider: PaymentProviderName;
  mode: PaymentProviderMode;
  externalEventId: string;
  eventType: string;
  academyId: string | null;
  externalSubscriptionId: string | null;
  occurredAt: string;
  issuedBy: InvoiceIssuer;
  payloadSha256: string;
};
