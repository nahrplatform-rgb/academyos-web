'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { paymentProofBytes, prepaidMonths, type PrepaidMonths } from '@/lib/platform-prepaid-contract';
import { Button, Input, Select } from './ui/controls';
import { PrepaidDocuments, PrepaidHistory } from './platform-prepaid-history';

type View = 'owner' | 'platform';
type Translator = (english: string, arabic: string) => string;
type Command = (action: string, fields: Record<string, unknown>) => Promise<boolean>;
type Read = <T>(fields: Record<string, unknown>) => Promise<T>;
type InvoiceLine = { kind: string; code: string; name: string; quantity: number; price: number; amount: number;
  month: string; start: string; end: string };
type Quote = { revision: string; planVersion: number; monthlyPrice: number; months: PrepaidMonths; start: string;
  end: string; amount: number; discount: number; lines: InvoiceLine[]; cancellationPolicy: string; alreadyIssued: boolean };
type Invoice = Omit<Quote, 'revision' | 'discount' | 'lines' | 'alreadyIssued'> & {
  id: string; paid: number; cash: number; credit: number; due: string; expiresOn: string;
  state: 'due' | 'pending' | 'paid' | 'expired' | 'superseded'; transferredOn: string | null;
  settlementId: string | null; unusedFullMonths: number | null;
};
type Claim = { id: string; amount: number; state: 'pending' | 'rejected' | 'accepted'; reference: string;
  method: string; sender: string; transferredOn: string; version: number; reason: string | null;
  outcome: 'exact' | 'underpayment' | 'overpayment'; proofStatus: 'available' | 'expired' | 'deleted' };
type Method = { code: string; en: string; ar: string };
type Billing = { current: string | null; detail: string | null; paidThrough: string | null; daysRemaining: number;
  lastPrepaidThrough: string | null;
  today: string; invoices: Invoice[]; claims: Claim[]; lines: InvoiceLine[]; methods: Method[]; creditBalance: number;
  needsCycleInvoice: boolean; legacyClaimPending: boolean;
  recognition: { month: string; amount: number; recognized: number }[];
  financeInvoice?: string;
};
type Props = { view: View; t: Translator; academy: string; locale: 'en' | 'ar'; allowed: boolean;
  refresh: number; read: Read; command: Command; initialInvoice?: string };

const money = (cents: number) => (cents / 100).toFixed(2);
const fieldsStyle = { display: 'grid', gap: '0.5rem', maxWidth: '34rem' };

function addonName(code: string, name: string, t: Translator) {
  if (code === 'extra_programs') return t('Extra programs', 'برامج إضافية');
  if (code === 'extra_storage') return t('Extra storage', 'مساحة تخزين إضافية');
  if (code === 'advanced_analytics') return t('Advanced analytics', 'تحليلات متقدمة');
  return name;
}

function policyLabel(policy: string, t: Translator) {
  return policy === 'annual_full_month_review'
    ? t('Annual cancellation is reviewed for unused full months.', 'عند الإلغاء السنوي تُراجع الأشهر الكاملة غير المستخدمة للاسترداد.')
    : t('Unused months are nonrefundable. Service failures may be reviewed separately.', 'الأشهر غير المستخدمة غير قابلة للاسترداد. يمكن مراجعة حالات تعطل الخدمة بشكل منفصل.');
}

function Lines({ lines, t }: { lines: InvoiceLine[]; t: Translator }) {
  return <div style={{ overflowX: 'auto' }}><table className="workspace-table">
    <caption>{t('Charges by service period', 'الرسوم حسب فترة الخدمة')}</caption>
    <thead><tr><th scope="col">{t('Item', 'البند')}</th><th scope="col">{t('Service dates', 'تواريخ الخدمة')}</th>
      <th scope="col">{t('Quantity', 'الكمية')}</th><th scope="col">{t('Monthly unit price', 'سعر الوحدة شهرياً')}</th>
      <th scope="col">{t('Amount', 'المبلغ')}</th></tr></thead>
    <tbody>{lines.map(line => <tr key={`${line.code}:${line.month}:${line.start}`}>
      <td>{line.kind === 'plan' ? t('Plan', 'الخطة') : addonName(line.code, line.name, t)}</td>
      <td><bdi>{line.start} – {line.end}</bdi></td><td>{line.quantity}</td>
      <td><bdi>{money(line.price)}</bdi></td><td><bdi>{money(line.amount)}</bdi></td>
    </tr>)}</tbody>
  </table></div>;
}

function amountInCents(input: string) {
  const normalized = input.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660)).replace('٫', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized)) return 0;
  const [whole, fraction = ''] = normalized.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

function proofData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      const data = typeof reader.result === 'string' ? reader.result.split(',')[1] : undefined;
      if (data) resolve(data);
      else reject(new Error('invalid_proof'));
    }, { once: true });
    reader.addEventListener('error', () => reject(new Error('invalid_proof')), { once: true });
    reader.readAsDataURL(file);
  });
}

function ClaimForm({ invoice, methods, today, allowed, command, t }: {
  invoice: Invoice; methods: Method[]; today: string; allowed: boolean; command: Command; t: Translator;
}) {
  const [method, setMethod] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState('');
  const [sender, setSender] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const cents = amountInCents(amount);
  const blocked = !allowed || reading;
  const fileAllowed = Boolean(file && file.size > 0 && file.size <= paymentProofBytes &&
    ['image/jpeg', 'image/png'].includes(file.type));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (blocked || !file || !fileAllowed || cents < 1 || cents > 1_000_000_000) return;
    setReading(true);
    setInvalid(false);
    try {
      const image = await proofData(file);
      await command('prepaid_claim', { invoice: invoice.id, method, amount: cents, reference,
        transferredOn: date, sender, proof: image, proofType: file.type });
    } catch { setInvalid(true); }
    finally { setReading(false); }
  }

  return <form className="apex-focus-card" style={{ ...fieldsStyle, width: '100%' }} onSubmit={event => void submit(event)}>
    <h4>{t('Submit payment claim', 'تقديم طلب دفع')}</h4>
    <label>{t('Payment method', 'طريقة الدفع')} <Select required value={method} disabled={blocked}
      onChange={event => setMethod(event.target.value)}>
      <option value="">{t('Select a payment method', 'اختر طريقة الدفع')}</option>
      {methods.map(item => <option key={item.code} value={item.code}>{t(item.en, item.ar)}</option>)}
    </Select></label>
    <label>{t('Transferred amount', 'المبلغ المحوّل')} <Input required inputMode="decimal" value={amount}
      disabled={blocked} maxLength={14} onChange={event => setAmount(event.target.value)} /></label>
    <label>{t('Transfer reference', 'مرجع التحويل')} <Input required value={reference} maxLength={120}
      disabled={blocked} onChange={event => setReference(event.target.value)} /></label>
    <label>{t('Payment date', 'تاريخ الدفع')} <Input required type="date" value={date} max={today}
      disabled={blocked} onChange={event => setDate(event.target.value)} /></label>
    <label>{t('Sender name as shown on the transfer', 'اسم المرسل كما يظهر في التحويل')} <Input required
      value={sender} maxLength={100} disabled={blocked} onChange={event => setSender(event.target.value)} /></label>
    <label>{t('Payment proof', 'إثبات الدفع')} <Input required type="file" accept="image/png,image/jpeg"
      disabled={blocked} onChange={event => setFile(event.target.files?.[0] ?? null)} /></label>
    <p>{t('Attach a JPEG or PNG up to 1 MB. Use a fictional receipt.', 'أرفق صورة JPEG أو PNG حتى 1 ميغابايت. استخدم إيصالاً افتراضياً.')}</p>
    {(invalid || (file && !fileAllowed)) && <p role="alert">{t('The payment proof could not be read as a valid image.', 'تعذر قراءة إثبات الدفع كصورة صالحة.')}</p>}
    {cents > 0 && cents < invoice.amount && <p>{t('This amount is below the invoice total. The invoice will stay due.', 'المبلغ أقل من إجمالي الفاتورة. ستظل الفاتورة مستحقة.')}</p>}
    {cents > invoice.amount && <p>{t('A verified excess will be recorded as an unapplied credit.', 'يُسجل المبلغ الزائد بعد التحقق كرصيد دائن غير مستخدم.')}</p>}
    <Button type="submit" disabled={blocked || !method || cents < 1 || cents > 1_000_000_000 ||
      !reference.trim() || !sender.trim() || !date || !fileAllowed}>{t('Submit payment claim', 'تقديم طلب الدفع')}</Button>
  </form>;
}

function ClaimReview({ claim, view, methods, t, allowed, read, command }: {
  claim: Claim; view: View; methods: Method[]; t: Translator; allowed: boolean; read: Read; command: Command;
}) {
  const [image, setImage] = useState('');
  const [proofChecked, setProofChecked] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(false);
  const [credited, setCredited] = useState(false);
  const [reason, setReason] = useState('');
  const proof = useRef('');
  const alive = useRef(false);
  const method = methods.find(item => item.code === claim.method);
  const pending = claim.state === 'pending';
  const platform = view === 'platform';
  const blocked = !allowed || reading;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (proof.current) URL.revokeObjectURL(proof.current);
    };
  }, []);

  function closeProof() {
    if (proof.current) URL.revokeObjectURL(proof.current);
    proof.current = '';
    setImage('');
  }

  async function openProof() {
    setError(false); setReading(true);
    try {
      const result = await read<{ image: string }>({ action: 'prepaid_proof', claim: claim.id, view, operation: crypto.randomUUID() });
      if (!alive.current) return;
      closeProof();
      const bytes = Uint8Array.from(atob(result.image), character => character.charCodeAt(0));
      proof.current = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
      setImage(proof.current);
      setProofChecked(true);
    } catch { if (alive.current) { closeProof(); setProofChecked(false); setError(true); } }
    finally { if (alive.current) setReading(false); }
  }

  async function review(decision: 'accepted' | 'rejected') {
    await command('prepaid_review', { claim: claim.id, version: claim.version, reason: reason.trim(),
      decision, credited: decision === 'accepted' && credited });
  }

  return <article className="apex-plan-card" style={{ display: 'grid', gap: '0.5rem' }}>
    <h4>{t('Payment claim', 'طلب الدفع')} <bdi>{claim.reference}</bdi></h4>
    <p>{method ? t(method.en, method.ar) : claim.method} · <bdi>{money(claim.amount)}</bdi> · <bdi>{claim.transferredOn}</bdi></p>
    <p>{t('Sender', 'المرسل')} <bdi>{claim.sender}</bdi></p>
    <p role={pending ? 'status' : undefined}>{pending ? t('Payment pending review', 'الدفع قيد المراجعة')
      : claim.state === 'accepted' ? t('Payment approved', 'تم اعتماد الدفع') : t('Payment rejected', 'رُفض الدفع')}</p>
    {claim.reason && <p>{t('Review reason', 'سبب المراجعة')} <bdi>{claim.reason}</bdi></p>}
    {claim.outcome === 'underpayment' && <p>{t('Underpayment. Keep the invoice due and record a reason when rejecting.', 'المبلغ ناقص. أبقِ الفاتورة مستحقة وسجّل السبب عند الرفض.')}</p>}
    {claim.outcome === 'overpayment' && <p>{t('The confirmed excess is held as unapplied credit.', 'يُحفظ المبلغ الزائد المؤكد كرصيد دائن غير مستخدم.')}</p>}
    {claim.proofStatus === 'available' ? <>
      <Button disabled={blocked} onClick={() => void openProof()}>{t('View private proof', 'عرض إثبات الدفع الخاص')}</Button>
      {error && <p role="alert">{t('The private proof could not be opened.', 'تعذر فتح إثبات الدفع الخاص.')}</p>}
      {image && <div>
        <picture><img src={image} alt={t('Private payment proof', 'إثبات الدفع الخاص')} width={520}
          style={{ maxWidth: '100%', height: 'auto', display: 'block' }} /></picture>
        <Button onClick={closeProof}>{t('Close proof', 'إغلاق الإثبات')}</Button>
      </div>}
    </> : <p>{claim.proofStatus === 'expired' ? t('Proof retention has expired.', 'انتهت مدة الاحتفاظ بالإثبات.')
      : t('The expired proof was deleted.', 'حُذف الإثبات بعد انتهاء مدة الاحتفاظ.')}</p>}
    {platform && claim.proofStatus === 'expired' && <Button disabled={blocked}
      onClick={() => void command('prepaid_purge_proof', { claim: claim.id })}>{t('Delete expired proof', 'حذف الإثبات منتهي الصلاحية')}</Button>}
    {platform && pending && <div style={fieldsStyle}>
      <label>{t('Review reason', 'سبب المراجعة')} <Input required value={reason} maxLength={300} disabled={blocked}
        onChange={event => setReason(event.target.value)} /></label>
      <label><input type="checkbox" checked={credited} disabled={blocked || !proofChecked || claim.outcome === 'underpayment'}
        onChange={event => setCredited(event.target.checked)} /> {t('I confirmed the stated amount was credited to the account.', 'أؤكد قيد المبلغ المذكور فعلياً في الحساب.')}</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Button disabled={blocked || !proofChecked || !credited || !reason.trim() || claim.outcome === 'underpayment'}
          onClick={() => void review('accepted')}>{t('Approve payment', 'اعتماد الدفع')}</Button>
        <Button disabled={blocked || !reason.trim()} onClick={() => void review('rejected')}>{t('Reject payment', 'رفض الدفع')}</Button>
      </div>
    </div>}
  </article>;
}

export default function PlatformPrepaidBilling({ academy, locale, view, allowed, refresh, t, read, command, initialInvoice }: Props) {
  const [loaded, setLoaded] = useState<{ data: Billing; refresh: number; invoiceId: string } | null>(null);
  const [error, setError] = useState(false);
  const [invoiceId, setInvoiceId] = useState(initialInvoice ?? '');
  const [term, setTerm] = useState<PrepaidMonths | ''>('');
  const [quoted, setQuoted] = useState<{ months: PrepaidMonths; refresh: number; quote: Quote | null } | null>(null);
  const issuedCycle = useRef('');
  const invoiceHeading = useRef<HTMLHeadingElement>(null);
  const archiveTrigger = useRef<HTMLButtonElement | null>(null);
  const moveFocus = useRef<'invoice' | 'archive' | null>(initialInvoice ? 'invoice' : null);
  const platform = view === 'platform';
  const data = loaded?.data;
  const canAct = allowed && loaded?.refresh === refresh && loaded.invoiceId === invoiceId;

  useEffect(() => {
    let live = true;
    void read<Billing>({ action: 'prepaid_context', view, ...(invoiceId ? { invoice: invoiceId } : {}) })
      .then(result => { if (live) { setLoaded({ data: result, refresh, invoiceId }); setError(false); } })
      .catch(() => { if (live) { setError(true); setLoaded(null); } });
    return () => { live = false; };
  }, [read, view, invoiceId, refresh]);

  useEffect(() => {
    if (!term) return;
    let live = true;
    void read<{ quote: Quote | null }>({ action: 'prepaid_quote', months: term })
      .then(result => { if (live) setQuoted({ months: term, refresh, quote: result.quote }); })
      .catch(() => { if (live) setQuoted({ months: term, refresh, quote: null }); });
    return () => { live = false; };
  }, [read, term, refresh]);

  useEffect(() => {
    if (platform || !canAct || !data?.needsCycleInvoice || !data.paidThrough || issuedCycle.current === data.paidThrough) return;
    issuedCycle.current = data.paidThrough;
    void command('prepaid_cycle', { view });
  }, [canAct, command, data, platform, view]);

  useEffect(() => {
    if (!canAct || !moveFocus.current) return;
    const target = moveFocus.current === 'invoice' ? invoiceHeading.current : archiveTrigger.current;
    (target?.isConnected ? target : invoiceHeading.current)?.focus();
    moveFocus.current = null;
  }, [canAct, invoiceId]);

  function selectInvoice(id: string, trigger: HTMLButtonElement) {
    archiveTrigger.current = trigger;
    if (id === invoiceId) {
      invoiceHeading.current?.focus();
      return;
    }
    moveFocus.current = 'invoice';
    setInvoiceId(id);
    setTerm('');
  }

  if (!data) return <section className="apex-planning-card"><h2>{t('Prepaid billing', 'الفوترة مسبقة الدفع')}</h2>
    <p role={error ? 'alert' : 'status'}>{error ? t('Prepaid billing could not be loaded.', 'تعذر تحميل الفوترة مسبقة الدفع.')
      : t('Loading prepaid billing…', 'جارٍ تحميل الفوترة مسبقة الدفع…')}</p></section>;

  const invoice = data.invoices.find(item => item.id === data.detail && (!invoiceId || item.id === invoiceId));
  const quote = quoted?.months === term && quoted.refresh === refresh ? quoted.quote : null;
  const pending = data.claims.some(claim => claim.state === 'pending');
  const canChoose = !platform && data.daysRemaining === 0 && !invoiceId && !pending && !data.legacyClaimPending;
  const financeInvoice = data.invoices.find(item => item.state === 'paid' &&
    (data.financeInvoice ? item.id === data.financeInvoice : item.end === data.lastPrepaidThrough));
  const recognized = data.recognition.reduce((total, month) => total + month.recognized, 0);
  const state: Record<Invoice['state'], string> = {
    pending: t('Payment pending review', 'الدفع قيد المراجعة'), due: t('Due', 'مستحقة'), paid: t('Paid', 'مدفوعة'),
    expired: t('Expired invoice', 'فاتورة منتهية'), superseded: t('Replaced invoice', 'فاتورة مستبدلة'),
  };
  return <section className="apex-planning-card" style={{ display: 'grid', gap: '1rem' }}>
    <div className="apex-studio-title">
      <span className="apex-role-badge">{t('Prepaid cycle', 'الدفع المسبق')}</span>
      <h2 style={{ margin: 0 }}>{t('Prepaid billing', 'الفوترة مسبقة الدفع')}</h2>
    </div>
    <div className="apex-kpi-strip">
      <div><p style={{ margin: 0 }}>{t('Paid through', 'مدفوع حتى')} <bdi>{data.paidThrough ?? '—'}</bdi> · {t('Coverage days remaining', 'أيام التغطية المتبقية')} {data.daysRemaining}</p></div>
      <div><p style={{ margin: 0 }}>{t('Automatic renewal is off. Each invoice requires a separate manual payment.', 'التجديد التلقائي متوقف. تتطلب كل فاتورة دفعة يدوية منفصلة.')}</p></div>
    </div>
    {platform && data.needsCycleInvoice && <Button disabled={!canAct} onClick={() => void command('prepaid_cycle', { view })}>
      {t('Issue next invoice', 'إصدار الفاتورة التالية')}</Button>}
    {canChoose && <div className="apex-plan-card" style={{ display: 'grid', gap: '0.75rem' }}>
      <label>{t('Prepaid term', 'مدة الدفع المسبق')} <Select value={term} disabled={!canAct}
        onChange={event => setTerm(event.target.value ? Number(event.target.value) as PrepaidMonths : '')}>
        <option value="">{t('Select a term', 'اختر المدة')}</option>
        {prepaidMonths.map(months => <option key={months} value={months}>{t(`${months} ${months === 1 ? 'month' : 'months'}`,
          ({ 1: 'شهر واحد', 3: '٣ أشهر', 6: '٦ أشهر', 12: '١٢ شهراً' })[months])}</option>)}
      </Select></label>
      {term && !quote && <p role="status">{t('Waiting for a current quote.', 'بانتظار عرض سعر محدث.')}</p>}
      {quote && <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.5rem' }}>
        <h3>{t('Review prepaid quote', 'مراجعة عرض الدفع المسبق')}</h3>
        <p>{t('Plan version', 'إصدار الخطة')} {quote.planVersion} · {t('Monthly plan price', 'سعر الخطة شهرياً')} <bdi>{money(quote.monthlyPrice)}</bdi></p>
        <p>{t('Covered dates', 'تواريخ التغطية')} <bdi>{quote.start} – {quote.end}</bdi></p>
        <Lines lines={quote.lines} t={t} />
        <p>{t('Discount', 'الخصم')} <bdi>{money(quote.discount)}</bdi> · <strong>{t('Quote total', 'إجمالي العرض')} <bdi>{money(quote.amount)}</bdi></strong></p>
        <p>{policyLabel(quote.cancellationPolicy, t)}</p>
        <Button disabled={!canAct || quote.alreadyIssued}
          onClick={async () => {
            if (await command('prepaid_issue', { months: quote.months, revision: quote.revision })) setTerm('');
          }}>{t('Confirm and issue invoice', 'تأكيد وإصدار الفاتورة')}</Button>
      </div>}
    </div>}
    {data.invoices.length > 0 && <label>{t('Prepaid invoice history', 'سجل فواتير الدفع المسبق')} <Select value={invoiceId}
      disabled={!canAct} onChange={event => {
        archiveTrigger.current = null;
        setInvoiceId(event.target.value);
        setTerm('');
      }}>
      <option value="">{t('Current prepaid invoice', 'فاتورة الدفع المسبق الحالية')}</option>
      {data.invoices.map(item => <option key={item.id} value={item.id}>{item.start} – {item.end} · {state[item.state]}</option>)}
    </Select></label>}
    <PrepaidHistory {...{ t, read, view, refresh }} section="invoices" allowed={canAct} stateLabels={state} onInvoice={selectInvoice} />
    {invoice && <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.75rem' }}>
      <h3 ref={invoiceHeading} tabIndex={-1} style={{ margin: 0 }}>{t('Prepaid invoice', 'فاتورة الدفع المسبق')}</h3>
      {invoiceId && <Button disabled={!canAct} onClick={() => {
        moveFocus.current = 'archive';
        setInvoiceId('');
      }}>{t('Back to current invoice', 'العودة إلى الفاتورة الحالية')}</Button>}
      <p><bdi>{invoice.id}</bdi> · {t('Amounts in fictional units', 'المبالغ بوحدات افتراضية')}</p>
      <p>{t('Plan version', 'إصدار الخطة')} {invoice.planVersion} · {t('Covered months', 'الأشهر المشمولة')} {invoice.months} ·
        {' '}{t('Monthly plan price', 'سعر الخطة شهرياً')} <bdi>{money(invoice.monthlyPrice)}</bdi></p>
      <p>{t('Covered dates', 'تواريخ التغطية')} <bdi>{invoice.start} – {invoice.end}</bdi></p>
      <p>{t('Total', 'الإجمالي')} <bdi>{money(invoice.amount)}</bdi> · {t('Balance due', 'الرصيد المستحق')} <bdi>{money(invoice.state === 'superseded' ? 0 : invoice.amount - invoice.paid)}</bdi></p>
      <p>{state[invoice.state]} · {t('Due date', 'تاريخ الاستحقاق')} <bdi>{invoice.due}</bdi> · {t('Payment claim deadline', 'آخر موعد لتقديم طلب الدفع')} <bdi>{invoice.expiresOn}</bdi></p>
      <p>{policyLabel(invoice.cancellationPolicy, t)}</p>
      {invoice.unusedFullMonths !== null && <p>{t('Unused full months eligible for refund review', 'قيمة الأشهر الكاملة المتبقية لمراجعة الاسترداد')} <bdi>{money(invoice.unusedFullMonths)}</bdi></p>}
      <details><summary>{t('Invoice lines', 'بنود الفاتورة')}</summary><Lines lines={data.lines} t={t} /></details>
      {invoice.settlementId && <p>{t('Settlement', 'التسوية')} <bdi>{invoice.settlementId}</bdi> · {t('Applied to invoice', 'المبلغ المخصص للفاتورة')} <bdi>{money(invoice.paid)}</bdi></p>}
      <PrepaidDocuments key={invoice.id} {...{ t, view, academy, locale }} invoice={invoice.id}
        receipt={invoice.state === 'paid' && Boolean(invoice.settlementId)} allowed={canAct} />
      {data.claims.map(claim => <ClaimReview key={`${claim.id}:${claim.version}:${claim.proofStatus}`}
        {...{ claim, methods: data.methods, view, t, read, command }} allowed={canAct} />)}
      {!platform && invoice.state === 'due' && !invoiceId &&
        <ClaimForm key={invoice.id} {...{ invoice, methods: data.methods, today: data.today, command, t }} allowed={canAct} />}
    </div>}
    {(platform || data.creditBalance > 0) && <p className="apex-role-badge">{t('Unapplied payment credit', 'رصيد الدفع الدائن غير المستخدم')} <bdi>{money(data.creditBalance)}</bdi></p>}
    {platform && financeInvoice && <section className="apex-settlement-card" style={{ display: 'grid', gap: '0.5rem' }}>
      <h3>{t('Prepaid finance', 'مالية الدفع المسبق')}</h3>
      <p>{t('Covered dates', 'تواريخ التغطية')} <bdi>{financeInvoice.start} – {financeInvoice.end}</bdi></p>
      <p>{t('Cash collected upfront', 'النقد المحصّل مقدماً')} <bdi>{money(financeInvoice.cash)}</bdi> · <bdi>{financeInvoice.transferredOn}</bdi></p>
      <p>{t('Revenue recognized to date', 'الإيراد المعترف به حتى اليوم')} <bdi>{money(recognized)}</bdi> ·
        {' '}{t('Remaining prepaid revenue', 'الإيراد المدفوع مقدماً المتبقي')} <bdi>{money(financeInvoice.paid - recognized)}</bdi></p>
      <div style={{ overflowX: 'auto' }}><table className="workspace-table"><caption>{t('Revenue by service month', 'الإيراد حسب شهر الخدمة')}</caption>
        <thead><tr><th scope="col">{t('Service month start', 'بداية شهر الخدمة')}</th><th scope="col">{t('Allocated', 'المخصص')}</th>
          <th scope="col">{t('Recognized', 'المعترف به')}</th></tr></thead>
        <tbody>{data.recognition.map(month => <tr key={month.month}><td><bdi>{month.month}</bdi></td>
          <td><bdi>{money(month.amount)}</bdi></td><td><bdi>{money(month.recognized)}</bdi></td></tr>)}</tbody>
      </table></div>
    </section>}
    {platform && <PrepaidHistory {...{ t, read, view, refresh }} section="audit" allowed={canAct} stateLabels={state} onInvoice={selectInvoice} />}
  </section>;
}
