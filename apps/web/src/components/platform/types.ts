export type PlatformDestination = 'overview' | 'academies' | 'payment-review' | 'finance' | 'catalog' | 'demos-audit';
export type PaymentQueueFilter = 'all' | 'claims' | 'invoices';
export type AcademyStatusFilter = 'all' | 'active' | 'due' | 'grace' | 'no_plan' | 'setup' | 'near_quota';
export type BillingTab = 'plan' | 'invoices' | 'payments' | 'usage' | 'settings';

export type Plan = {
  id: string;
  version: number;
  price: number;
  trialDays: number;
  programLimit: number;
  paymobPlanId?: number | null;
  whopPlanId?: string | null;
};

export type Subscription = {
  id: string;
  plan: string;
  planVersion: number;
  trialStart: string;
  trialEnd: string;
  periodStart: string;
  periodEnd: string;
  due: string;
  graceEnd: string;
  status: string;
  programCount: number;
  programLimit: number;
  price: number;
  dunningState: string;
  dunningStarted: string | null;
  retryCount: number;
};

export type Invoice = {
  id: string;
  amount: number;
  paid: number;
  balance: number;
  issuedOn: string;
  due: string;
  periodStart: string;
  periodEnd: string;
};

export type Claim = {
  id: string;
  amount: number;
  reference: string;
  state: string;
  version: number;
  submittedOn: string;
  reason: string | null;
};

export type CapacityResource = {
  base: number | null;
  effective: number | null;
  used: number | null;
  exception: { limit: number; expiresOn: string; reason: string } | null;
};

export type Capacity = {
  subscribed: boolean;
  enforced: boolean;
  resources: Record<'program' | 'player' | 'branch' | 'staff' | 'storage', CapacityResource>;
  storageMeasuredOn: string | null;
  freeReference: { player: number; branch: number; staff: number; storage: number } | null;
};

export type CommercialStatus = {
  state: string;
  accountType: string;
  setupComplete: boolean;
  paidThrough: string | null;
  nextAction: string;
};

export type PlatformContext = {
  role: 'platform' | 'owner';
  academies: { id: string; name: string; setup: boolean }[];
  plans: Plan[];
  subscription: Subscription | null;
  invoice: Invoice | null;
  claims: Claim[];
  prepaidAvailable?: boolean;
  prepaidCurrent?: boolean;
  launchSettingsAvailable?: boolean;
  platformOverviewAvailable?: boolean;
  platformCatalogAvailable?: boolean;
  capacityExceptionsAvailable?: boolean;
  commercialStatus?: CommercialStatus;
  capacity?: Capacity;
};

export type OverviewCustomer = {
  id: string;
  name: string;
  setup: boolean;
  planVersion: number | null;
  monthlyPrice: number | null;
  dueOn: string | null;
  status: string | null;
  periodEnd: string | null;
};

export type OverviewOutstanding = {
  id: string;
  academy: string;
  name: string;
  due: string;
  amount: number;
  prepaid: boolean;
};

export type OverviewClaim = {
  id: string;
  invoice: string;
  academy: string;
  name: string;
  submitted: string;
  amount: number;
  prepaid: boolean;
};

export type PlatformOverviewData = {
  customerCount: number;
  activeCount: number;
  outstandingCount: number;
  pendingCount: number;
  customers: OverviewCustomer[];
  outstanding: OverviewOutstanding[];
  claims: OverviewClaim[];
  audit: { id: string; event: string; at: string; academy: string | null; operation: string }[];
  demos: { active: number; held: number; deleted: number };
};

export type PlatformFinanceSummary = {
  invoicedTotal: number;
  confirmedCashTotal: number;
  appliedToInvoicesTotal: number;
  unappliedCreditRemaining: number;
  refundedTotal: number;
  unpaidOutstandingTotal: number;
  mrr: {
    activeSubscriptions: number;
    activeMrr: number;
    cancelledPendingMrr: number;
    netMrr: number;
  };
  financialRetentionYears: number;
};

export type DemoItem = {
  academyId: string;
  name: string;
  status: 'active' | 'held' | 'deleted';
  lastActiveAt: string;
  heldAt: string | null;
  deletedAt: string | null;
  invitationId: string | null;
  deliveryStatus: string | null;
  deliveryAttempts: number | null;
  deliveryChannel: string | null;
  expiresAt: string | null;
  seedItems?: { type: string; quantity: number; labelEn: string; labelAr: string }[];
};

export type PlanChange = {
  id: string;
  changeType: string;
  effectiveOn: string;
  fromVersion: number;
  toVersion: number;
  currentPrice: number;
  newPrice: number;
  currentProgramLimit: number;
  newProgramLimit: number;
  status: string;
  acceptedAt: string | null;
  acceptedBy: string | null;
};

export type PlanChangeContext = {
  currentPlan: { version: number; price: number; programLimit: number } | null;
  requests: PlanChange[];
};

export type BenefitMigration = {
  id: string;
  fromVersion: number;
  toVersion: number;
  benefit: string;
  effectiveOn: string;
  approvedBy: string | null;
};

export type AddonItem = {
  id?: string;
  code: string;
  name: string;
  quantity?: number;
  unitPrice: number;
  unit: string;
  effectiveOn?: string;
  removedOn?: string | null;
};

export type PaymentMethodItem = {
  id: string;
  type: string;
  label: string;
  last4: string | null;
  provider: string;
  status: string;
};

export type CompletionData = {
  academyId: string;
  subscription: { id: string; planVersion: number; price: number; periodStart: string; periodEnd: string; storageLimitBytes: number } | null;
  invoice: { id: string; amount: number; paid: number; balance: number; billingCycle: string; periodStart: string; periodEnd: string } | null;
  renewal: { nextPeriodStart: string; ready: boolean; acceptedChange: { id: string; toVersion: number; changeType: string; effectiveOn: string; appliedAt: string | null } | null };
  addons: AddonItem[];
  availableAddons?: AddonItem[];
  paymentMethods: PaymentMethodItem[];
  storage: { bytes: number; limitBytes: number; measuredOn: string | null; source: string };
  demoSeed: { type: string; quantity: number; labelEn: string; labelAr: string }[];
};

export type AcademyEnrichment = {
  monthlyPrice: number | null;
  dueOn: string | null;
  periodEnd: string | null;
  status: string | null;
  planVersion: number | null;
  balance: number | null;
  nextAction: string | null;
  paidThrough: string | null;
  capacity: Capacity | null;
};

export type OriginalOperation = { operation: string; academy?: string; demo?: true };

export class PlatformFailure extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const uuidRe = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;

export const formatMoney = (minor: number) => (minor / 100).toFixed(2);

export async function platformApi<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/platform-commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !Object.hasOwn(result, 'data')) {
    const code = response.status === 401
      ? 'sign_in_required'
      : response.status === 403 && typeof result.error !== 'string'
        ? 'denied'
        : typeof result.error === 'string'
          ? result.error
          : 'unavailable';
    throw new PlatformFailure(code);
  }
  return result.data as T;
}

export function originalFromStorage(key: string): OriginalOperation | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error();
    const item = value as Record<string, unknown>;
    if (
      Object.keys(item).some(field => !['operation', 'academy', 'demo'].includes(field)) ||
      typeof item.operation !== 'string' ||
      !uuidRe.test(item.operation) ||
      (item.academy !== undefined && (typeof item.academy !== 'string' || !uuidRe.test(item.academy))) ||
      (item.demo !== undefined && (item.demo !== true || !item.academy))
    ) {
      throw Error();
    }
    return {
      operation: item.operation,
      ...(typeof item.academy === 'string' ? { academy: item.academy } : {}),
      ...(item.demo === true ? { demo: true } : {}),
    };
  } catch {
    throw new PlatformFailure('recovery');
  }
}

export function academyInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function isNearQuota(cap: Capacity | null | undefined): boolean {
  if (!cap) return false;
  return (['player', 'branch', 'program', 'staff'] as const).some(key => {
    const r = cap.resources[key];
    const limit = r?.effective ?? r?.base;
    if (!limit || limit <= 0 || r?.used == null) return false;
    return (r.used / limit) >= 0.8;
  });
}

export function buildStatusLabels(t: (en: string, ar: string) => string): Record<string, string> {
  return {
    trial: t('Trial', 'فترة تجريبية'),
    active: t('Active', 'نشط'),
    due: t('Due', 'مستحق'),
    grace: t('Grace period', 'فترة السماح'),
    restricted: t('Restricted', 'مقيّد'),
    pending: t('Pending review', 'بانتظار المراجعة'),
    accepted: t('Accepted', 'مقبول'),
    rejected: t('Rejected', 'مرفوض'),
    declined: t('Declined', 'مرفوض'),
    cancelled: t('Cancelled', 'ملغى'),
    cancelled_paid: t('Cancelled (paid)', 'ملغى (مدفوع)'),
    free: t('Free', 'مجاني'),
  };
}

export function statusTone(status: string | null | undefined): 'ok' | 'warn' | 'bad' | 'info' | 'neutral' {
  if (status === 'active' || status === 'accepted') return 'ok';
  if (status === 'restricted' || status === 'rejected') return 'bad';
  if (status === 'grace' || status === 'due' || status === 'pending' || status === 'cancelled_paid') return 'warn';
  if (status === 'trial') return 'info';
  return 'neutral';
}
