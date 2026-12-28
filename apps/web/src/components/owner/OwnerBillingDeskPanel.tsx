'use client';

import styles from './PlayerBilling.module.css';
type Policy = { basis:string; first:string; included:number; rate:number; effective:string|null; next:number|null };
type Close = {subscription:string;attended:number;extra:number;supplement:number};
type Quote = { dates:string[]; base:number; extra:number; supplement:number; total:number; end:string; program:string; policy:Policy };
import { sendProof } from '@/lib/payment-proof-client';

import { useCallback, useState } from 'react';
import { useToast } from '../ui/toast';

export type DeskPlan = {
  program_policy?: Policy | null;
  id: string;
  name: string;
  kind: 'monthly_plan' | 'session_pack' | 'one_off_fee';
  amount: number;
  session_count: number | null;
  description: string;
  active: boolean;
};

export type DeskOffer = {
  id: string;
  name: string;
  code: string | null;
  discount_type: 'percent' | 'fixed_minor';
  discount_value: number;
  auto_sibling: boolean;
  active: boolean;
};

export type DeskSub = {
  program_close?:Close; program_quote?:Quote; program_due?:number;
  id: string;
  player_id: string;
  player_name: string;
  guardian_link_id?:string;
  self_pay_enabled: boolean;
  plan_id?: string;
  plan_name: string;
  plan_kind: string;
  payer_kind: 'guardian' | 'self';
  status: 'active' | 'frozen' | 'expired' | 'cancelled';
  starts_on: string;
  ends_on: string | null;
  frozen_from: string | null;
  frozen_to: string | null;
  freeze_reason: string;
  sessions_total: number | null;
  sessions_used: number;
  amount_minor: number;
  auto_renew?: boolean;
};

export type DeskProof = {
  id: string;
  player_id: string;
  player_name: string;
  payer_kind: 'guardian' | 'self';
  method: 'instapay' | 'vodafone_cash' | 'cash' | 'bank_transfer';
  amount_minor: number;
  reference: string;
  note: string;
  proof_url: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
};

export type DeskOverdue = {
  link_id: string;
  player_id: string;
  player_name: string;
  payer_email: string;
  payer_active?: boolean;
  due_minor: number;
};

export type DeskPlayer = {
  id: string;
  display_name: string;
  self_pay_enabled: boolean;
  has_guardian_payer?: boolean;
  guardian_label?: string | null;
  due_minor?: number;
  active_plan_name?: string | null;
  active_plan_kind?: string | null;
  plan_amount_minor?: number | null;
  subscription_status?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  sessions_total?: number | null;
  sessions_used?: number | null;
  due_on?: string | null;
  days_late?: number;
  payment_status?: 'paid' | 'due_soon' | 'due_today' | 'grace_late' | 'overdue' | 'frozen';
};

export type DeskPaymentSettings = {
  instapay_handle: string;
  vodafone_cash: string;
  bank_iban: string;
  payment_instructions: string;
  grace_days?: number;
};

export type DeskExpiring = {
  id: string;
  player_id: string;
  player_name: string;
  plan_name: string;
  plan_kind: string;
  status: string;
  ends_on: string | null;
  sessions_total: number | null;
  sessions_used: number;
  amount_minor: number;
  auto_renew?: boolean;
};

export type DeskDirectEntry = {
  id: string;
  player_id: string;
  kind: 'charge' | 'receipt' | 'credit' | 'refund';
  amount_minor: number;
  method: string;
  reference: string;
  note: string;
  posted_on: string;
  due_on?: string | null;
  created_at: string;
};

export type DeskContext = {
  academy_today?: string;
  programs?: {id:string;name:string}[];
  plans: DeskPlan[];
  offers: DeskOffer[];
  subscriptions: DeskSub[];
  proofs: DeskProof[];
  directEntries?: DeskDirectEntry[];
  overdue: DeskOverdue[];
  players: DeskPlayer[];
  paymentSettings?: DeskPaymentSettings;
  expiringSoon?: DeskExpiring[];
  totals?: {
    total_due_minor: number;
    collected_month_minor: number;
    overdue_count: number;
    delayed_count?: number;
    expiring_count?: number;
    grace_days?: number;
  };
};

const money = (minor: number) =>
  (minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const escHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildWhatsAppReminderUrl(params: {
  locale: string;
  playerName: string;
  amountMinor: number;
  paymentSettings?: DeskPaymentSettings;
  reason?: string;
}): string {
  const ar = params.locale === 'ar';
  const amt = money(params.amountMinor);
  const ps = params.paymentSettings;
  const payParts: string[] = [];
  if (ps?.instapay_handle) payParts.push(`InstaPay: ${ps.instapay_handle}`);
  if (ps?.vodafone_cash) payParts.push(`Vodafone Cash: ${ps.vodafone_cash}`);
  if (ps?.bank_iban) payParts.push(`IBAN: ${ps.bank_iban}`);
  const payLine = payParts.length > 0 ? `\n${payParts.join(' | ')}` : '';
  const text = ar
    ? `مرحباً، تذكير بسداد رصيد اللاعب ${params.playerName} بمبلغ ${amt}${params.reason ? ` (${params.reason})` : ''}.${payLine}`
    : `Hello, friendly reminder for ${params.playerName}'s academy balance of ${amt}${params.reason ? ` (${params.reason})` : ''}.${payLine}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function openPrintableReceipt(params: {
  locale: string;
  playerName: string;
  amountMinor: number;
  method: string;
  reference: string;
  date: string;
  note?: string;
}) {
  const ar = params.locale === 'ar';
  const win = window.open('', '_blank', 'width=640,height=720');
  if (!win) return;
  const html = `<!doctype html>
<html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<title>${ar ? 'إيصال سداد' : 'Payment Receipt'}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 32px; color: #0f172a; }
  .box { max-width: 520px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 14px; padding: 24px; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .sub { color: #64748b; font-size: 13px; margin-bottom: 18px; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #dcfce7; color: #166534; font-size: 12px; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
  td { padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
  td:last-child { text-align: end; font-weight: 600; }
  .total { font-size: 18px; font-weight: 800; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="box">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h1>${ar ? 'إيصال سداد الأكاديمية' : 'Academy Payment Receipt'}</h1>
      <span class="badge">${ar ? 'معتمد' : 'APPROVED'}</span>
    </div>
    <div class="sub">${escHtml(params.date)}</div>
    <table>
      <tr><td>${ar ? 'اللاعب' : 'Player'}</td><td>${escHtml(params.playerName)}</td></tr>
      <tr><td>${ar ? 'طريقة الدفع' : 'Method'}</td><td>${escHtml(params.method)}</td></tr>
      <tr><td>${ar ? 'رقم المرجع' : 'Reference #'}</td><td>${escHtml(params.reference)}</td></tr>
      ${params.note ? `<tr><td>${ar ? 'ملاحظة' : 'Note'}</td><td>${escHtml(params.note)}</td></tr>` : ''}
      <tr><td class="total">${ar ? 'المبلغ المدفوع' : 'Amount Paid'}</td><td class="total">${escHtml(money(params.amountMinor))}</td></tr>
    </table>
    <div class="no-print" style="margin-top:20px;text-align:end;">
      <button onclick="window.print()" style="padding:8px 16px;border-radius:8px;border:1px solid #0f172a;background:#0f172a;color:#fff;cursor:pointer;">
        ${ar ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}
      </button>
    </div>
  </div>
</body>
</html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export async function deskApi<T>(academy: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/billing-desk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ academy, ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !Object.hasOwn(json, 'data')) {
    throw new Error(typeof json?.error === 'string' ? json.error : 'unavailable');
  }
  return json.data as T;
}

const subscriptionWrites = new Set<string>();

// Scope retries to one payer or subscription. Store no amounts or form contents.
export async function subscriptionWrite<T>(subject: string, academy: string, body: Record<string, unknown>): Promise<T> {
  const key = 'academyos:subscription:' + JSON.stringify([subject, academy, body.action, body.subscription ?? body.player]);
  if (!subject || subject === 'anonymous' || subscriptionWrites.has(key)) throw new Error('busy');
  subscriptionWrites.add(key);
  try {
    const saved = sessionStorage.getItem(key);
    const op = saved ?? crypto.randomUUID();
    if (!saved) sessionStorage.setItem(key, op);
    try {
      const result = await deskApi<T>(academy, { ...body, op });
      sessionStorage.removeItem(key);
      return result;
    } catch (error) {
      if (!saved && error instanceof Error && ['invalid','denied','conflict','setup_required','review_required'].includes(error.message)) {
        sessionStorage.removeItem(key);
      }
      throw error;
    }
  } finally {
    subscriptionWrites.delete(key);
  }
}

function ScheduledDates({quote,ar}:{quote:Quote;ar:boolean}) {
  const end=new Date(quote.end+'T00:00:00Z');
  const first=new Date(quote.end.slice(0,8)+'01T00:00:00Z').getUTCDay();
  return <div className={styles.calendar}>
    {(ar?'ح ن ث ر خ ج س':'S M T W T F S').split(' ').map((label,i)=><span key={i}>{label}</span>)}
    {Array.from({length:end.getUTCDate()},(_,i)=>{
      const date=quote.end.slice(0,8)+String(i+1).padStart(2,'0');
      const index=quote.dates.indexOf(date);
      const extra=quote.policy.basis==='scheduled' && index>=quote.policy.included;
      const label=extra?(ar?'إضافية':'Extra'):index>=0?(ar?'مجدولة':'Scheduled'):'';
      return <time key={date} dateTime={date} aria-label={date+' '+label}
        style={i===0?{gridColumnStart:first+1}:undefined}
        className={extra?styles.extra:index>=0?styles.scheduled:undefined}>{i+1}{extra?' +':''}</time>;
    })}
  </div>;
}

export default function OwnerBillingDeskPanel({
  subject,
  locale,
  academy,
  mode,
  initialPlayer,
  ctx,
  onReload,
  onGoToCatalog,
  onStatementChange,
}: {
  subject: string;
  locale: string;
  academy: string;
  initialPlayer?: string;
  mode: 'subscriptions' | 'proofs' | 'catalog';
  ctx: DeskContext | null;
  onReload: () => Promise<void>;
  onGoToCatalog: () => void;
  onStatementChange?: () => void;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();

  const [busy, setBusy] = useState(false);

  const [basis,setBasis]=useState('scheduled');
  const [first,setFirst]=useState('sessions');
  const [included,setIncluded]=useState('12');
  const [rate,setRate]=useState('');
  const [effective,setEffective]=useState('');
  const [next,setNext]=useState('');
  const [program,setProgram]=useState('');
  const [review,setReview]=useState<{key:string;quote:Quote}|null>(null);
  const [problem,setProblem]=useState('');

  // Plan form
  const [planName, setPlanName] = useState('');
  const [planKind, setPlanKind] = useState<'monthly_plan' | 'session_pack' | 'one_off_fee'>('monthly_plan');
  const [planAmount, setPlanAmount] = useState('');
  const [planSessions, setPlanSessions] = useState('8');

  // Offer form
  const [offerName, setOfferName] = useState('');
  const [offerCode, setOfferCode] = useState('');
  const [offerType, setOfferType] = useState<'percent' | 'fixed_minor'>('percent');
  const [offerValue, setOfferValue] = useState('15');
  const [offerSibling, setOfferSibling] = useState(true);

  // Assign subscription form
  const [adding, setAdding] = useState(false);
  const [assignPlan, setAssignPlan] = useState('');
  const [assignOffer, setAssignOffer] = useState('');
  const [payerChoice, setAssignPayer] = useState<'guardian' | 'self' | null>(null);
  const today = ctx?.academy_today ?? new Date().toISOString().slice(0, 10);
  const [startInput, setAssignStart] = useState<string>();
  const assignStart = startInput ?? today;

  // Freeze inline
  const [freezeSubId, setFreezeSubId] = useState<string | null>(null);
  const [fromInput, setFreezeFrom] = useState<string>();
  const freezeFrom = fromInput ?? today;
  const [toInput, setFreezeTo] = useState<string>();
  const freezeTo = toInput ?? new Date(Date.parse(today) + 14 * 86400000).toISOString().slice(0, 10);
  const [freezeReason, setFreezeReason] = useState('');

  // Quick proof submit (Owner walk-in)
  const [proofPlayer, setProofPlayer] = useState('');
  const [proofMethod, setProofMethod] = useState<'instapay' | 'vodafone_cash' | 'cash' | 'bank_transfer'>('instapay');
  const [proofAmount, setProofAmount] = useState('');
  const [proofRef, setProofRef] = useState('');

  // Change plan inline
  const [changePlanSubId, setChangePlanSubId] = useState<string | null>(null);
  const [changePlanId, setChangePlanId] = useState('');

  // Academy payment settings (nullable local overrides so no useEffect sync is needed)
  const [instapayInput, setInstapayInput] = useState<string | null>(null);
  const [vodafoneInput, setVodafoneInput] = useState<string | null>(null);
  const [ibanInput, setIbanInput] = useState<string | null>(null);
  const [instructionsInput, setInstructionsInput] = useState<string | null>(null);
  const [graceInput, setGraceInput] = useState<string | null>(null);

  const instapayVal = instapayInput ?? ctx?.paymentSettings?.instapay_handle ?? '';
  const vodafoneVal = vodafoneInput ?? ctx?.paymentSettings?.vodafone_cash ?? '';
  const ibanVal = ibanInput ?? ctx?.paymentSettings?.bank_iban ?? '';
  const instructionsVal = instructionsInput ?? ctx?.paymentSettings?.payment_instructions ?? '';
  const graceVal = graceInput ?? String(ctx?.paymentSettings?.grace_days ?? 5);

  const activePlans = (ctx?.plans ?? []).filter(p => p.active);
  const effectiveAssignPlayer = (ctx?.players.some(p=>p.id===initialPlayer) ? initialPlayer : '') || '';
  const effectiveAssignPlan = assignPlan || activePlans[0]?.id || '';
  const effectiveProofPlayer = proofPlayer || ctx?.players[0]?.id || '';
  const selectedPlayerObj = (ctx?.players ?? []).find(p => p.id === effectiveAssignPlayer);

  const toMinor = (v: string) => Math.round(Number(v) * 100);

  const programPricing=planKind==='monthly_plan' && basis!=='legacy';
  const createPlan = async () => {
    const amt = toMinor(planAmount);
    if (!planName.trim() || !Number.isFinite(amt) || amt < 1) return;
    setBusy(true);
    try {
      if (programPricing) {
        await subscriptionWrite(subject,academy,{action:'program_save',name:planName.trim(),amount:amt,
          policy:{basis,first,included:Number(included),rate:toMinor(rate),effective:effective?effective+'-01':null,next:toMinor(next)}});
      } else await deskApi(academy, {
        action: 'save_plan',
        op: crypto.randomUUID(),
        name: planName.trim(),
        kind: planKind,
        amount: amt,
        sessions: planKind === 'session_pack' ? Number(planSessions) : null,
        description: '',
        active: true,
      });
      setPlanName('');
      setPlanAmount('');
      await onReload();
      showToast(t('Plan saved.', 'تم حفظ الباقة.'), 'success');
    } catch {
      showToast(t('Could not save plan.', 'تعذر حفظ الباقة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const createOffer = async () => {
    const val = offerType === 'percent' ? Math.round(Number(offerValue)) : toMinor(offerValue);
    if (!offerName.trim() || !Number.isFinite(val) || val < 1) return;
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'save_offer',
        op: crypto.randomUUID(),
        name: offerName.trim(),
        code: offerCode.trim() || null,
        discount_type: offerType,
        discount_value: val,
        auto_sibling: offerSibling,
        active: true,
      });
      setOfferName('');
      setOfferCode('');
      await onReload();
      showToast(t('Discount saved.', 'تم حفظ الخصم.'), 'success');
    } catch {
      showToast(t('Could not save discount.', 'تعذر حفظ الخصم.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const selectedPlanObj = activePlans.find(p => p.id === effectiveAssignPlan);
  const priced=selectedPlanObj?.program_policy;
  const pricingName=(value:string)=>value==='scheduled'?t('Scheduled sessions','الحصص المجدولة'):
    value==='attended'?t('Attended extras','إضافات الحضور'):t('Flat monthly','شهري ثابت');
  const assignPayer = payerChoice ?? (selectedPlayerObj?.self_pay_enabled && !selectedPlayerObj.has_guardian_payer ? 'self' : 'guardian');
  const missingPayer = assignPayer==='guardian' ? selectedPlayerObj?.has_guardian_payer===false : !selectedPlayerObj?.self_pay_enabled;
  const choice={player:effectiveAssignPlayer,plan:effectiveAssignPlan,program,start:assignStart,payer:assignPayer};
  const choiceKey=JSON.stringify(choice);
  const quote=review?.key===choiceKey ? review.quote : null;
  const [extras,setExtras]=useState<Close|null>(null);
  const settleExtras=async(subscription:string)=>{
    setBusy(true);
    try {
      if(extras?.subscription===subscription){
        await subscriptionWrite(subject,academy,{action:'close_extras',subscription,quote:extras});
        setExtras(null);
        await onReload();
        onStatementChange?.();
        showToast(t('Attendance settled.','تمت تسوية الحضور.'),'success');
      } else setExtras(await deskApi<Close>(academy,{action:'review_extras',subscription}));
    } catch {
      setExtras(null);
      showToast(t('Check all attendance marks and payer approval before settling.','راجع تسجيل الحضور وصلاحية الدافع قبل التسوية.'),'error');
    } finally {setBusy(false)}
  };
  const programAction=async(issue:boolean)=>{
    setBusy(true);
    setProblem('');
    try {
      if(!issue){
        const value=await deskApi<Quote>(academy,{action:'program_preview',...choice});
        setReview({key:choiceKey,quote:value});
        return;
      }
      await subscriptionWrite(subject,academy,{action:'program_issue',...choice,quote});
      setReview(null);
      await onReload();
      onStatementChange?.();
      showToast(t('Bill issued. Open the player account to collect payment.','صدرت الفاتورة. افتح حساب اللاعب للتحصيل.'),'success');
    } catch(error) {
      setReview(null);
      const code=error instanceof Error ? error.message : '';
      setProblem(code==='conflict'?t('Already billed. Check the player account.','راجع حساب اللاعب. توجد فاتورة بالفعل.'):
        code==='setup_required'||code==='review_required'?t('Check payer authorization and preview again.','تحقق من صلاحية الدافع ثم راجع الفاتورة.'):
        t('Check the published roster, month and payer. Refresh before retrying.','راجع جدول اللاعب المنشور والشهر والدافع ثم حدّث الصفحة.'));
    } finally {setBusy(false)}
  };
  const hasDuplicateActiveSub = Boolean(!priced &&
    effectiveAssignPlayer &&
    effectiveAssignPlan &&
    (ctx?.subscriptions ?? []).some(
      s =>
        s.player_id === effectiveAssignPlayer &&
        (s.status === 'active' || s.status === 'frozen') &&
        (s.plan_id ? s.plan_id === effectiveAssignPlan : s.plan_name === selectedPlanObj?.name),
    ),
  );

  const assignSubscription = async () => {
    if (!effectiveAssignPlayer || !effectiveAssignPlan || hasDuplicateActiveSub) return;
    setBusy(true);
    try {
      await subscriptionWrite(subject, academy, {
        action: 'assign_subscription',
        player: effectiveAssignPlayer,
        plan: effectiveAssignPlan,
        payer_kind: assignPayer,
        starts_on: assignStart,
        offer: assignOffer || null,
      });
      await onReload();
      onStatementChange?.();
      showToast(t('Plan assigned to player.', 'تم تفعيل الباقة للاعب.'), 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unavailable';
      showToast(
        msg === 'denied' && assignPayer === 'guardian'
          ? t('Grant billing access to a Guardian before assigning this monthly plan.', 'فعّل صلاحية الفوترة لولي الأمر قبل تعيين هذه الباقة الشهرية.')
          : t(`Could not assign plan (${msg}).`, `تعذر تفعيل الباقة (${msg}).`),
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleFreeze = async (sub: DeskSub, freeze: boolean) => {
    setBusy(true);
    try {
      await subscriptionWrite(subject, academy, {
        action: 'freeze_subscription',
        subscription: sub.id,
        freeze,
        from: freeze ? freezeFrom : null,
        to: freeze ? freezeTo : null,
        reason: freeze ? freezeReason.trim() : '',
      });
      setFreezeSubId(null);
      setFreezeReason('');
      await onReload();
      showToast(freeze ? t('Subscription frozen.', 'تم تجميد الاشتراك.') : t('Subscription resumed.', 'تم استئناف الاشتراك.'), 'success');
    } catch {
      showToast(t('Could not update freeze status.', 'تعذر تحديث حالة التجميد.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const manageSub = async (
    subId: string,
    subAction: 'renew' | 'change_plan' | 'cancel' | 'toggle_auto_renew',
    extra?: { plan?: string; auto_renew?: boolean },
  ) => {
    setBusy(true);
    try {
      await subscriptionWrite(subject, academy, {
        action: 'manage_subscription',
        subscription: subId,
        act: subAction,
        ...(extra?.plan ? { new_plan: extra.plan } : {}),
        ...(typeof extra?.auto_renew === 'boolean' ? { auto_renew: extra.auto_renew } : {}),
      });
      setChangePlanSubId(null);
      await onReload();
      onStatementChange?.();
      const msg =
        subAction === 'renew'
          ? t('Subscription renewed.', 'تم تجديد الاشتراك.')
          : subAction === 'change_plan'
            ? t('Plan updated.', 'تم تغيير الباقة.')
            : subAction === 'cancel'
              ? ctx?.subscriptions?.some(s => s.id === subId && s.payer_kind === 'guardian' && s.plan_kind === 'monthly_plan')
                ? t('Renewal stopped. The current period is unchanged.', 'تم إيقاف التجديد دون تغيير الفترة الحالية.')
                : t('Subscription cancelled.', 'تم إلغاء الاشتراك.')
              : t('Auto-renew updated.', 'تم تحديث التجديد التلقائي.');
      showToast(msg, 'success');
    } catch {
      showToast(t('Could not update subscription.', 'تعذر تحديث الاشتراك.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const savePaymentSettings = async () => {
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'save_payment_settings',
        op: crypto.randomUUID(),
        instapay_handle: instapayVal.trim(),
        vodafone_cash: vodafoneVal.trim(),
        bank_iban: ibanVal.trim(),
        payment_instructions: instructionsVal.trim(),
        grace_days: Math.max(0, Math.min(30, Number.parseInt(graceVal, 10) || 0)),
      });
      setInstapayInput(null);
      setVodafoneInput(null);
      setIbanInput(null);
      setInstructionsInput(null);
      setGraceInput(null);
      await onReload();
      showToast(t('Academy payment details saved.', 'تم حفظ بيانات الدفع للأكاديمية.'), 'success');
    } catch {
      showToast(t('Could not save payment details.', 'تعذر حفظ بيانات الدفع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitWalkinProof = async () => {
    const amt = toMinor(proofAmount);
    if (!effectiveProofPlayer || !proofRef.trim() || !Number.isFinite(amt) || amt < 1) return;
    setBusy(true);
    try {
      if (!await sendProof(subject, academy, {
        action: 'submit_proof',
        player: effectiveProofPlayer,
        method: proofMethod,
        amount: amt,
        reference: proofRef.trim(),
        note: '',
        proof_url: '',
      })) return;
      setProofAmount('');
      setProofRef('');
      await onReload();
      showToast(t('Payment proof logged for approval.', 'تم تسجيل إثبات الدفع للمراجعة.'), 'success');
    } catch {
      showToast(t('Payment proof unconfirmed. Check the list before retrying with the same details.', 'لم نتأكد من إثبات الدفع. راجع القائمة قبل إعادة المحاولة بنفس البيانات.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const reviewProof = async (proof: DeskProof, decision: 'approved' | 'rejected') => {
    setBusy(true);
    try {
      if (!await sendProof(subject, academy, {
        action: 'review_proof',
        proof: proof.id,
        decision,
        note: '',
      })) return;
      await onReload();
      onStatementChange?.();
      showToast(
        decision === 'approved'
          ? t('Payment approved and posted to statement.', 'تم اعتماد الدفع وترحيله إلى كشف الحساب.')
          : t('Payment proof rejected.', 'تم رفض إثبات الدفع.'),
        'success',
      );
    } catch {
      showToast(t('Payment proof unconfirmed. Check the list before retrying with the same details.', 'لم نتأكد من إثبات الدفع. راجع القائمة قبل إعادة المحاولة بنفس البيانات.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const [showHistory,setShowHistory] = useState(false);
  if (mode === 'subscriptions') {
    const expiring = (ctx?.expiringSoon ?? []).filter(item => item.player_id === effectiveAssignPlayer && !ctx?.subscriptions.some(sub=>sub.id===item.id && sub.program_quote));
    const terms = (ctx?.subscriptions ?? []).filter(s=>s.player_id===effectiveAssignPlayer);
    const hasUnusedSessions = (term: DeskSub) => term.sessions_total != null &&
      term.sessions_used < term.sessions_total &&
      (!term.ends_on || term.ends_on > today);
    const alternatives = (term: DeskSub) => activePlans.filter(plan =>
      !hasUnusedSessions(term) && !plan.program_policy && plan.id !== term.plan_id &&
      !terms.some(other => other.plan_id === plan.id && ['active','frozen'].includes(other.status))
    );
    const visibleTerms = terms.filter(s=>showHistory || s.status!=='cancelled');
    return (
      <section style={{ display: "grid", gap: 12, minWidth: 0 }}>
        <div className="ao-card-head">
          <div>
            <h2 className="ao-card-title">{t('Subscriptions & Session Packs', 'الاشتراكات وحزم الحصص')}</h2>
            <p className="ao-subtitle">
              {t('Choose a plan. Preview the published schedule before issuing a program bill.', 'اختر الباقة وراجع الجدول المنشور قبل إصدار الفاتورة.')}
            </p>
          </div>
          {activePlans.length === 0 && (
            <button type="button" className="ao-btn ao-btn-primary" onClick={onGoToCatalog}>
              {t('+ Create your first plan', '+ إنشاء أول باقة')}
            </button>
          )}
        </div>

        {activePlans.length > 0 && visibleTerms.length > 0 &&
          <button type="button" className="ao-btn" aria-expanded={adding} onClick={()=>setAdding(!adding)}>
            {adding ? t('Hide form','إخفاء النموذج') : t('+ Add plan or pack','+ إضافة باقة أو حزمة')}
          </button>}
        {activePlans.length > 0 && (adding || !visibleTerms.length) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 16 }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Plan / Pack', 'الباقة / الحزمة')}</span>
              <select className="ao-input" value={effectiveAssignPlan} onChange={e => setAssignPlan(e.target.value)}>
                {activePlans.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({money(p.amount)})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Who pays?', 'من يدفع؟')}</span>
              <select className="ao-input" value={assignPayer} onChange={e => setAssignPayer(e.target.value as 'guardian' | 'self')}>
                <option value="guardian">{t('Parent / Guardian', 'ولي الأمر')}</option>
                <option value="self" disabled={!selectedPlayerObj?.self_pay_enabled}>
                  {t('Self-paying player', 'اللاعب نفسه')}
                  {!selectedPlayerObj?.self_pay_enabled ? (ar ? ' (فعّله من حساب اللاعب)' : ' (enable in player account)') : ''}
                </option>
              </select>
            </label>
            {!priced && (ctx?.offers ?? []).some(o => o.active) && (
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Discount', 'خصم')}</span>
                <select className="ao-input" value={assignOffer} onChange={e => setAssignOffer(e.target.value)}>
                  <option value="">{t('None', 'بدون')}</option>
                  {(ctx?.offers ?? []).filter(o => o.active).map(o => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.discount_type === 'percent' ? `${o.discount_value}%` : money(o.discount_value)})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Start date', 'تاريخ البدء')}</span>
              <input className="ao-input" id="program-start" type="date" value={assignStart} onChange={e => setAssignStart(e.target.value)} />
            </label>
            {priced ? <div className={styles.preview}>
              <label>{t('Published program','البرنامج المنشور')}
                <select className="ao-input" value={program} onChange={e=>setProgram(e.target.value)}>
                  <option value="">{t('Choose program','اختر البرنامج')}</option>
                  {ctx?.programs?.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <button type="button" className="ao-btn" disabled={busy||missingPayer||!program||!effectiveAssignPlayer||!assignStart}
                onClick={()=>void programAction(false)}>{t('Preview month','معاينة الشهر')}</button>
              {problem && <p role="alert">{problem}</p>}
              {quote && <div className={styles.summary}>
                <div><small>{selectedPlayerObj?.display_name} · {assignPayer==='self'?t('Self-pay','دفع ذاتي'):t('Family bill','فاتورة الأسرة')}</small>
                  <strong>{money(quote.total)} {t('EGP','ج.م')}</strong></div>
                <div>{pricingName(quote.policy.basis)}
                  <small>{quote.policy.basis==='flat'?t('No extra fees','بدون إضافات'):
                    quote.policy.included+' '+t('included','مشمولة')}</small></div>
                <div>{money(quote.base)} + {money(quote.supplement)}
                  <small>{quote.dates.length} {t('scheduled','مجدولة')} · {quote.extra} {t('extra','إضافية')}</small></div>
                <div>{assignStart} → {quote.end}<small>{t('Training on hold until paid','التدريب معلق حتى السداد')}</small></div>
                <button type="button" disabled={busy||missingPayer} onClick={()=>void programAction(true)}>{t('Confirm and issue','تأكيد وإصدار')}</button>
                <details><summary>{t('View scheduled dates','عرض مواعيد التدريب')}</summary><ScheduledDates quote={quote} ar={ar}/></details>
              </div>}
            </div> : <>
            <button
              type="button"
              className="ao-btn ao-btn-primary"
              disabled={busy || missingPayer || !effectiveAssignPlayer || !effectiveAssignPlan || hasDuplicateActiveSub}
              onClick={() => void assignSubscription()}
            >
              {t('Assign plan', 'تفعيل الباقة')}
            </button>
            {hasDuplicateActiveSub && (
              <p style={{ color: '#b45309', fontSize: 12.5, margin: 0, width: '100%' }}>
                {t(
                  'This player already has an active subscription for this plan. Use Renew or Manage below instead of assigning a duplicate.',
                  'يمتلك هذا اللاعب اشتراكاً نشطاً بالفعل في هذه الباقة. استخدم التجديد أو الإدارة أدناه بدلاً من تكرار التفعيل.',
                )}
              </p>
            )}
            {missingPayer && selectedPlayerObj && <p role="status">{t('Use Payments & history to authorize a Guardian or enable self-pay.','استخدم الدفعات والسجل لتفويض ولي أمر أو تفعيل الدفع الذاتي.')}</p>}
            {!missingPayer && assignPayer === 'guardian' && activePlans.find(plan => plan.id === effectiveAssignPlan)?.kind === 'monthly_plan' && (
              <p>{t('Issue the monthly bill on the authorized Guardian’s account. No direct charge will be added.',
                'أصدر الفاتورة الشهرية على حساب ولي الأمر المصرح له. لن يتم تسجيل رسوم مباشرة على اللاعب.')}</p>
            )}
            </>}
          </div>
        )}

        {expiring.length > 0 && (
          <div style={{ marginBottom: 16, padding: 12, borderRadius: 12, border: '1px solid rgba(234, 88, 12, 0.35)', background: 'rgba(255, 237, 213, 0.35)' }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
              {t(`Expiring Soon (${expiring.length})`, `اشتراكات تنتهي قريباً (${expiring.length})`)}
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {expiring.map(ex => (
                <div key={ex.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
                  <span>
                    <strong>{ex.player_name}</strong> · {ex.plan_name}
                    {ex.sessions_total ? ` (${ex.sessions_used}/${ex.sessions_total} ${t('sessions', 'حصة')})` : ex.ends_on ? ` · ${t('ends', 'ينتهي')} ${ex.ends_on}` : ''}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <a
                      href={buildWhatsAppReminderUrl({
                        locale,
                        playerName: ex.player_name,
                        amountMinor: ex.amount_minor,
                        paymentSettings: ctx?.paymentSettings,
                        reason: ex.plan_name,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ao-btn"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                    >
                      {t('WhatsApp', 'واتساب')}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {terms.some(s=>s.status==='cancelled') && <button type="button" className="ao-btn" aria-pressed={showHistory} onClick={()=>setShowHistory(!showHistory)}>{showHistory?t('Hide cancelled plans','إخفاء الخطط الملغاة'):t('Show cancelled plans','عرض الخطط الملغاة')}</button>}
        {visibleTerms.length === 0 ? (
          <div className="ao-empty">
            {activePlans.length === 0
              ? t('No plans created yet. Click "+ Create your first plan" above to set up monthly plans or session packs.', 'لم تُنشأ باقات بعد. اضغط "+ إنشاء أول باقة" لإضافة اشتراكات شهرية أو حزم حصص.')
              : t('No active subscriptions assigned yet.', 'لا توجد اشتراكات مفعلة بعد.')}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {visibleTerms.map(s => (
              <div key={s.id} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <strong>{s.player_name}</strong> · {s.plan_name} ({money(s.amount_minor)})
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                      {s.payer_kind === 'self' ? t('Self-pay', 'دفع ذاتي') : t('Parent-paid', 'ولي الأمر')} · {s.program_quote ? (s.program_due ? t('On hold · due ','معلق · متبقي ')+money(s.program_due):t('Paid','مدفوع')) : s.status}
                      {s.ends_on ? ` · ${t('until', 'حتى')} ${s.ends_on}` : ''}
                      {s.sessions_total ? ` · ${s.sessions_used}/${s.sessions_total} ${t('sessions', 'حصة')}` : ''}
                      {s.status === 'frozen' && s.frozen_from ? ` · ${s.frozen_from} → ${s.frozen_to}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {s.program_quote && <button type="button" className="ao-btn" onClick={()=>{
                      setAdding(true);
                      setAssignPlan(s.plan_id ?? '');
                      setAssignPayer(s.payer_kind);
                      setProgram(s.program_quote?.program ?? '');
                      setReview(null);
                      setProblem('');
                      setAssignStart('');
                      requestAnimationFrame(() => document.getElementById('program-start')?.focus());
                    }}>{t('Renew or return','تجديد أو عودة')}</button>}
                    {s.program_quote ? <details><summary>{t('Monthly breakdown','تفاصيل الشهر')}</summary>
                      {money(s.program_quote.base)} + {money(s.program_quote.supplement)} · {s.program_quote.extra} {t('extra','إضافية')}
                      <p>{s.program_quote.dates.join(' · ')}</p>
                      {s.program_quote.policy.basis==='attended' && <p>
                        {s.program_close ? t('Extra charges posted','رسوم إضافية مسجلة')+' · '+money(s.program_close.supplement) :
                          <button type="button" className="ao-btn" disabled={busy} onClick={()=>void settleExtras(s.id)}>
                            {extras?.subscription===s.id ? t('Confirm extras','تأكيد الإضافات')+' · '+extras.extra+' · '+money(extras.supplement)
                              : t('Review extras after final attendance','مراجعة الإضافات بعد آخر حصة')}
                          </button>}
                      </p>}
                      <small>{t('To renew or return, preview a new start date above.','للتجديد أو العودة اختر تاريخ بداية جديد أعلاه.')}</small>
                    </details> : <>
                    {s.status !== 'cancelled' && (
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--ao-muted)', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={s.auto_renew !== false}
                          onChange={e => void manageSub(s.id, 'toggle_auto_renew', { auto_renew: e.target.checked })}
                        />
                        <span>{t('Auto-renew', 'تجديد تلقائي')}</span>
                      </label>
                    )}
                    {s.status === 'active' && hasUnusedSessions(s) && (
                      <small>{t('Use the remaining sessions before renewing or changing plans.', 'استخدم الحصص المتبقية قبل التجديد أو تغيير الباقة.')}</small>
                    )}
                    {s.status !== 'cancelled' && (
                      <button type="button" className="ao-btn" disabled={busy || hasUnusedSessions(s) || s.status==='frozen' || s.plan_kind==='one_off_fee' || Boolean(s.plan_kind==='monthly_plan' && s.ends_on && s.ends_on>today)} onClick={() => void manageSub(s.id, 'renew')}>
                        {t('Renew', 'تجديد')}
                      </button>
                    )}
                    {s.status === 'active' && alternatives(s).length > 0 && (
                      <button
                        type="button"
                        className="ao-btn"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => {
                          setFreezeSubId(null);
                          setChangePlanSubId(changePlanSubId === s.id ? null : s.id);
                          setChangePlanId(alternatives(s)[0]?.id ?? '');
                        }}
                      >
                        {t('Change plan', 'تغيير الباقة')}
                      </button>
                    )}
                    {s.status === 'frozen' ? (
                      <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => void toggleFreeze(s, false)}>
                        {t('Resume', 'استئناف')}
                      </button>
                    ) : s.status === 'active' ? (
                      <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => {setChangePlanSubId(null); setFreezeReason(''); setFreezeSubId(s.id)}}>
                        {t('Freeze', 'تجميد')}
                      </button>
                    ) : null}
                    {s.status !== 'cancelled' && (
                      <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => {
                        const stop = s.payer_kind === 'guardian' && s.plan_kind === 'monthly_plan';
                        if (window.confirm(s.plan_name + ' — ' + (stop
                          ? t('Stop renewal and keep the current period?', 'إيقاف التجديد مع الاحتفاظ بالفترة الحالية؟')
                          : t('Cancel this subscription? Posted charges will remain.', 'إلغاء الاشتراك؟ ستبقى الرسوم المسجلة.')))) void manageSub(s.id, 'cancel');
                      }}>
                        {s.payer_kind === 'guardian' && s.plan_kind === 'monthly_plan'
                          ? t('Stop renewal', 'إيقاف التجديد')
                          : t('Cancel', 'إلغاء')}
                      </button>
                    )}
                    </>}
                  </div>
                </div>
                {changePlanSubId === s.id && s.status === 'active' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                    <select className="ao-input" value={changePlanId} onChange={e => setChangePlanId(e.target.value)}>
                      {alternatives(s).map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({money(p.amount)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={busy || !alternatives(s).some(plan => plan.id === changePlanId)}
                      onClick={() => void manageSub(s.id, 'change_plan', { plan: changePlanId })}
                    >
                      {t('Save plan', 'حفظ الباقة')}
                    </button>
                  </div>
                )}
                {freezeSubId === s.id && s.status === 'active' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                    <label>{t('Freeze from','تجميد من')}<input className="ao-input" type="date" value={freezeFrom} onChange={e => setFreezeFrom(e.target.value)} /></label>
                    <label>{t('Freeze through','تجميد حتى')}<input className="ao-input" type="date" value={freezeTo} onChange={e => setFreezeTo(e.target.value)} /></label>
                    <label>{t('Reason','السبب')}<input className="ao-input" maxLength={240} placeholder={t('Reason (e.g. Exams)', 'السبب (مثال: امتحانات)')} value={freezeReason} onChange={e => setFreezeReason(e.target.value)} /></label>
                    <button type="button" className="ao-btn ao-btn-primary" disabled={busy || !freezeFrom || !freezeTo || freezeFrom > freezeTo} onClick={() => void toggleFreeze(s, true)}>
                      {t('Confirm freeze', 'تأكيد التجميد')}
                    </button>
                    <button type="button" className="ao-btn" onClick={()=>{setFreezeSubId(null);setFreezeReason('')}}>{t('Discard freeze','تجاهل التجميد')}</button>
                    {freezeFrom > freezeTo && <span role="alert">{t('End date must follow the start date.','تاريخ النهاية يسبق البداية.')}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (mode === 'proofs') {
    const allProofs = ctx?.proofs ?? [];
    const pendingProofs = allProofs.filter(p => p.status === 'pending');
    const reviewedProofs = allProofs.filter(p => p.status !== 'pending');
    const activePending = pendingProofs[0] ?? null;
    const activePlayerMeta = activePending ? (ctx?.players ?? []).find(p => p.id === activePending.player_id) : null;

    return (
      <div style={{ display: 'grid', gap: 16 }}>
        {/* Focused Next-Pending Proof Review Workspace (auto-advances after decision) */}
        <section className="ao-card" style={{ display: 'grid', gap: 14 }}>
          <div className="ao-card-head">
            <div>
              <h2 className="ao-card-title">
                {t(`Pending payment proofs (${pendingProofs.length})`, `إثباتات الدفع بانتظار المراجعة (${pendingProofs.length})`)}
              </h2>
              <p className="ao-subtitle">
                {t(
                  'Compare transfer details against the account balance, then confirm or reject. The next pending proof opens automatically.',
                  'قارن تفاصيل التحويل برصيد الحساب ثم اعتمد أو ارفض. يفتح الإثبات المعلّق التالي تلقائياً.',
                )}
              </p>
            </div>
          </div>

          {!activePending ? (
            <div className="ao-empty">
              {t('All submitted payment proofs have been reviewed.', 'تمت مراجعة جميع إثباتات الدفع المرسلة.')}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 14, padding: 14, borderRadius: 12, border: '1.5px solid var(--ao-accent, #84cc16)', background: 'var(--ao-bg-subtle)' }}>
              <div style={{ display: 'grid', gap: 8 }}>
                <div className="ao-kpi-label">{t('SUBMITTED TRANSFER', 'التحويل المرسل')}</div>
                <div style={{ fontSize: 16, fontWeight: 800 }}>
                  {activePending.player_name} · <bdi>{money(activePending.amount_minor)}</bdi>
                </div>
                <div style={{ fontSize: 13, color: 'var(--ao-muted)', display: 'grid', gap: 4 }}>
                  <div>{t('Method', 'الطريقة')}: <strong>{activePending.method}</strong></div>
                  <div>{t('Reference', 'المرجع')}: <code><bdi>{activePending.reference}</bdi></code></div>
                  <div>{t('Submitted', 'وقت الإرسال')}: <bdi>{activePending.created_at.slice(0, 16).replace('T', ' ')}</bdi></div>
                  {activePending.note && <div>{t('Note', 'ملاحظة')}: {activePending.note}</div>}
                </div>
              </div>

              <div style={{ display: 'grid', gap: 10, alignContent: 'space-between' }}>
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="ao-kpi-label">{t('EXPECTED ACCOUNT CONTEXT', 'سياق الحساب المتوقع')}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                    <div style={{ padding: 10, borderRadius: 10, border: '1px solid var(--ao-border)', background: 'var(--ao-surface, transparent)' }}>
                      <div style={{ color: 'var(--ao-muted)' }}>{t('Balance due', 'الرصيد المستحق')}</div>
                      <strong><bdi>{typeof activePlayerMeta?.due_minor === 'number' ? money(activePlayerMeta.due_minor) : '—'}</bdi></strong>
                    </div>
                    <div style={{ padding: 10, borderRadius: 10, border: '1px solid var(--ao-border)', background: 'var(--ao-surface, transparent)' }}>
                      <div style={{ color: 'var(--ao-muted)' }}>{t('Active plan', 'الباقة النشطة')}</div>
                      <strong>{activePlayerMeta?.active_plan_name ?? t('None', 'لا يوجد')}</strong>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={() => void reviewProof(activePending, 'approved')}>
                    {t('Confirm & post receipt', 'اعتماد وترحيل الإيصال')}
                  </button>
                  <button type="button" className="ao-btn" disabled={busy} onClick={() => void reviewProof(activePending, 'rejected')}>
                    {t('Reject', 'رفض')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {pendingProofs.length > 1 && (
            <div style={{ display: 'grid', gap: 6 }}>
              <div className="ao-kpi-label">{t(`REMAINING IN QUEUE (${pendingProofs.length - 1})`, `المتبقي في القائمة (${pendingProofs.length - 1})`)}</div>
              {pendingProofs.slice(1).map(pr => (
                <div key={pr.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                  <div>
                    <strong>{pr.player_name}</strong> · <bdi>{money(pr.amount_minor)}</bdi> · {pr.method} · <code>{pr.reference}</code>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="ao-btn ao-btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => void reviewProof(pr, 'approved')}>
                      {t('Confirm', 'اعتماد')}
                    </button>
                    <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => void reviewProof(pr, 'rejected')}>
                      {t('Reject', 'رفض')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Collapsible walk-in transfer logging so it doesn't clutter the review queue */}
          <details style={{ borderTop: '1px solid var(--ao-border)', paddingTop: 12 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
              {t('+ Log walk-in transfer proof', '+ تسجيل إثبات تحويل يدوي')}
            </summary>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginTop: 12 }}>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Player', 'اللاعب')}</span>
                <select className="ao-input" value={effectiveProofPlayer} onChange={e => setProofPlayer(e.target.value)}>
                  {(ctx?.players ?? []).map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}
                </select>
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Method', 'الطريقة')}</span>
                <select className="ao-input" value={proofMethod} onChange={e => setProofMethod(e.target.value as 'instapay' | 'vodafone_cash' | 'cash' | 'bank_transfer')}>
                  <option value="instapay">InstaPay</option>
                  <option value="vodafone_cash">Vodafone Cash</option>
                  <option value="cash">{t('Cash', 'كاش')}</option>
                  <option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option>
                </select>
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Amount', 'المبلغ')}</span>
                <input className="ao-input" type="number" step="0.01" placeholder="600.00" value={proofAmount} onChange={e => setProofAmount(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Reference #', 'رقم المرجع')}</span>
                <input className="ao-input" placeholder="IPN-123456" value={proofRef} onChange={e => setProofRef(e.target.value)} />
              </label>
              <button
                type="button"
                className="ao-btn ao-btn-primary"
                disabled={busy || !effectiveProofPlayer || !proofAmount || !proofRef.trim()}
                onClick={() => void submitWalkinProof()}
              >
                {t('Log payment proof', 'تسجيل إثبات دفع')}
              </button>
            </div>
          </details>
        </section>

        {/* Reviewed History */}
        {reviewedProofs.length > 0 && (
          <section className="ao-card" style={{ display: 'grid', gap: 10 }}>
            <h3 className="ao-card-title" style={{ margin: 0 }}>{t('Reviewed proof history', 'سجل الإثباتات التي تمت مراجعتها')}</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {reviewedProofs.map(pr => (
                <div key={pr.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                  <div>
                    <strong>{pr.player_name}</strong> · <bdi>{money(pr.amount_minor)}</bdi> · <span>{pr.method}</span> · <code>{pr.reference}</code>
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                      {pr.status} · <bdi>{pr.created_at.slice(0, 16).replace('T', ' ')}</bdi> {pr.note ? `· ${pr.note}` : ''}
                    </div>
                  </div>
                  {pr.status === 'approved' && (
                    <button
                      type="button"
                      className="ao-btn"
                      onClick={() =>
                        openPrintableReceipt({
                          locale,
                          playerName: pr.player_name,
                          amountMinor: pr.amount_minor,
                          method: pr.method,
                          reference: pr.reference,
                          date: pr.created_at.slice(0, 16).replace('T', ' '),
                          note: pr.note,
                        })
                      }
                    >
                      {t('Print Receipt', 'طباعة الإيصال')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="ao-card" style={{ display: 'grid', gap: 12 }}>
        <div>
          <h2 className="ao-card-title">{t('Academy Payment Details (Shown to Parents & Self-Pay Players)', 'بيانات الدفع للأكاديمية (تظهر لأولياء الأمور واللاعبين)')}</h2>
          <p className="ao-subtitle">
            {t(
              'Enter your InstaPay handle, Vodafone Cash number, or Bank IBAN so families know where to transfer.',
              'أدخل حساب إنستاباي أو رقم فودافون كاش أو رقم الحساب البنكي لتسهيل التحويل.',
            )}
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>InstaPay</span>
            <input className="ao-input" placeholder="academy@instapay" value={instapayVal} onChange={e => setInstapayInput(e.target.value)} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>Vodafone Cash</span>
            <input className="ao-input" placeholder="010XXXXXXXX" value={vodafoneVal} onChange={e => setVodafoneInput(e.target.value)} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Bank IBAN', 'رقم الحساب / IBAN')}</span>
            <input className="ao-input" placeholder="EG..." value={ibanVal} onChange={e => setIbanInput(e.target.value)} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Instructions', 'تعليمات إضافية')}</span>
            <input className="ao-input" placeholder={t('Write player name in transfer note', 'اكتب اسم اللاعب في ملاحظة التحويل')} value={instructionsVal} onChange={e => setInstructionsInput(e.target.value)} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
            <span>{t('Grace period (days)', 'فترة السماح (أيام)')}</span>
            <input className="ao-input" type="number" min={0} max={30} value={graceVal} onChange={e => setGraceInput(e.target.value)} />
          </label>
        </div>
        <div>
          <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={() => void savePaymentSettings()}>
            {t('Save payment details', 'حفظ بيانات الدفع')}
          </button>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))', alignItems:'start', gap: 16 }}>
      <section className="ao-card" style={{ display: 'grid', gap: 12 }}>
        <div>
          <h2 className="ao-card-title">{t('Plans, Session Packs & One-Off Fees', 'الباقات وحزم الحصص والرسوم')}</h2>
          <p className="ao-subtitle">{t('Reusable pricing templates you can assign to any player in one click.', 'قوالب أسعار جاهزة يمكنك تفعيلها لأي لاعب بضغطة واحدة.')}</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input className="ao-input" style={{ flex: 1, minWidth: 150 }} placeholder={t('e.g. Football 2x/week', 'مثال: كرة قدم يومين/أسبوع')} value={planName} onChange={e => setPlanName(e.target.value)} />
          <select className="ao-input" value={planKind} onChange={e => setPlanKind(e.target.value as 'monthly_plan' | 'session_pack' | 'one_off_fee')}>
            <option value="monthly_plan">{t('Monthly plan', 'اشتراك شهري')}</option>
            <option value="session_pack">{t('Session pack', 'حزمة حصص')}</option>
            <option value="one_off_fee">{t('One-off fee', 'رسوم لمرة واحدة')}</option>
          </select>
          <input className="ao-input" style={{ width: 100 }} type="number" step="0.01" aria-label={t('Plan price','سعر الباقة')} placeholder="600" value={planAmount} onChange={e => setPlanAmount(e.target.value)} />
          {planKind==='monthly_plan' && <div className={styles.settings}>
            <label>{t('Pricing','طريقة الحساب')}<select className="ao-input" value={basis} onChange={e=>setBasis(e.target.value)}>
              <option value="scheduled">{t('Scheduled sessions','الحصص المجدولة')}</option>
              <option value="flat">{t('Flat monthly','شهري ثابت')}</option>
              <option value="attended">{t('Attended extras','إضافات الحضور')}</option>
              <option value="legacy">{t('Existing monthly rules','القواعد الشهرية السابقة')}</option>
            </select></label>
            {programPricing && <>
              <label>{t('Included sessions','الحصص المشمولة')}<input className="ao-input" type="number" min="1" max="500" value={included} onChange={e=>setIncluded(e.target.value)}/></label>
              {basis!=='flat' && <label>{t('Extra price · blank for automatic','سعر الإضافة · فارغ للتلقائي')}<input className="ao-input" type="number" min="0" step=".01" value={rate} onChange={e=>setRate(e.target.value)}/></label>}
              <label>{t('First month','أول شهر')}<select className="ao-input" value={first} onChange={e=>setFirst(e.target.value)}>
                <option value="sessions">{t('Remaining sessions','الحصص المتبقية')}</option>
                <option value="days">{t('Remaining days','الأيام المتبقية')}</option>
              </select></label>
              <label>{t('Price change month','شهر تغيير السعر')}<input type="month" className="ao-input" value={effective} onChange={e=>setEffective(e.target.value)}/></label>
              {effective && <label>{t('New monthly price','السعر الجديد')}<input className="ao-input" type="number" min=".01" step=".01" value={next} onChange={e=>setNext(e.target.value)}/></label>}
            </>}
          </div>}
          {planKind === 'session_pack' && (
            <input className="ao-input" style={{ width: 75 }} type="number" min={1} max={500} value={planSessions} onChange={e => setPlanSessions(e.target.value)} />
          )}
          <button type="button" className="ao-btn ao-btn-primary" disabled={busy || !planName.trim() || !planAmount || (programPricing && (!Number(included) || (effective!=="" && !Number(next))))} onClick={() => void createPlan()}>
            {t('Add plan', 'إضافة')}
          </button>
        </div>
        {(ctx?.plans ?? []).length === 0 ? (
          <div className="ao-empty">{t('No plans created yet.', 'لم تُنشأ باقات بعد.')}</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {(ctx?.plans ?? []).map(p => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--ao-border)' }}>
                <span><strong>{p.name}</strong> · {p.program_policy ? pricingName(p.program_policy.basis) :
                  p.kind==='session_pack'?t('Session pack','حزمة حصص'):p.kind==='monthly_plan'?t('Monthly plan','شهري'):t('One-off fee','رسم واحد')}
                  {p.program_policy && <small style={{display:'block'}}>
                    {p.program_policy.basis!=='flat' && p.program_policy.included+' '+t('included','مشمولة')+' · '}
                    {p.program_policy.first==='days'?t('First month by day','الشهر الأول بالأيام'):t('First month by session','الشهر الأول بالحصص')}
                    {p.program_policy.effective && ' · '+p.program_policy.effective+' → '+money(p.program_policy.next ?? 0)}
                  </small>}{p.session_count ? ` (${p.session_count})` : ''}</span>
                <strong>{money(p.amount)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="ao-card" style={{ display: 'grid', gap: 12 }}>
        <div>
          <h2 className="ao-card-title">{t('Sibling Discounts & Promo Codes', 'خصومات الأشقاء وأكواد الخصم')}</h2>
          <p className="ao-subtitle">{t('Apply percentage or fixed discounts when assigning plans.', 'طبّق خصومات بنسبة أو مبلغ ثابت عند تفعيل الباقات.')}</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <input className="ao-input" style={{ flex: 1, minWidth: 140 }} placeholder={t('e.g. Sibling 15%', 'مثال: خصم الأخوة 15%')} value={offerName} onChange={e => setOfferName(e.target.value)} />
          <input className="ao-input" style={{ width: 95 }} placeholder={t('Code', 'الكود')} value={offerCode} onChange={e => setOfferCode(e.target.value)} />
          <select className="ao-input" value={offerType} onChange={e => setOfferType(e.target.value as 'percent' | 'fixed_minor')}>
            <option value="percent">%</option>
            <option value="fixed_minor">{t('Fixed', 'ثابت')}</option>
          </select>
          <input className="ao-input" style={{ width: 75 }} type="number" value={offerValue} onChange={e => setOfferValue(e.target.value)} />
          <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
            <input type="checkbox" checked={offerSibling} onChange={e => setOfferSibling(e.target.checked)} />
            {t('Sibling', 'أشقاء')}
          </label>
          <button type="button" className="ao-btn ao-btn-primary" disabled={busy || !offerName.trim() || !offerValue} onClick={() => void createOffer()}>
            {t('Add offer', 'إضافة')}
          </button>
        </div>
        {(ctx?.offers ?? []).length === 0 ? (
          <div className="ao-empty">{t('No discounts created yet.', 'لم تُنشأ خصومات بعد.')}</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {(ctx?.offers ?? []).map(o => (
              <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--ao-border)' }}>
                <span><strong>{o.name}</strong> {o.code ? `(${o.code})` : ''} {o.auto_sibling ? '· Sibling' : ''}</span>
                <strong>{o.discount_type === 'percent' ? `${o.discount_value}%` : money(o.discount_value)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
