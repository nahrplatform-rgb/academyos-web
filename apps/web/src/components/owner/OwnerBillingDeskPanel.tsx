'use client';

import { useCallback, useState } from 'react';
import { useToast } from '../ui/toast';

export type DeskPlan = {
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
  id: string;
  player_id: string;
  player_name: string;
  self_pay_enabled: boolean;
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
  due_minor?: number;
  active_plan_name?: string | null;
  subscription_status?: string | null;
};

export type DeskContext = {
  plans: DeskPlan[];
  offers: DeskOffer[];
  subscriptions: DeskSub[];
  proofs: DeskProof[];
  overdue: DeskOverdue[];
  players: DeskPlayer[];
  totals?: {
    total_due_minor: number;
    collected_month_minor: number;
    overdue_count: number;
  };
};

const money = (minor: number) =>
  (minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

export default function OwnerBillingDeskPanel({
  locale,
  academy,
  mode,
  ctx,
  onReload,
  onGoToCatalog,
  onStatementChange,
}: {
  locale: string;
  academy: string;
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
  const [assignPlayer, setAssignPlayer] = useState('');
  const [assignPlan, setAssignPlan] = useState('');
  const [assignOffer, setAssignOffer] = useState('');
  const [assignPayer, setAssignPayer] = useState<'guardian' | 'self'>('guardian');
  const [assignStart, setAssignStart] = useState(() => new Date().toISOString().slice(0, 10));

  // Freeze inline
  const [freezeSubId, setFreezeSubId] = useState<string | null>(null);
  const [freezeFrom, setFreezeFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [freezeTo, setFreezeTo] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [freezeReason, setFreezeReason] = useState('');

  // Quick proof submit (Owner walk-in)
  const [proofPlayer, setProofPlayer] = useState('');
  const [proofMethod, setProofMethod] = useState<'instapay' | 'vodafone_cash' | 'cash' | 'bank_transfer'>('instapay');
  const [proofAmount, setProofAmount] = useState('');
  const [proofRef, setProofRef] = useState('');

  const activePlans = (ctx?.plans ?? []).filter(p => p.active);
  const effectiveAssignPlayer = assignPlayer || ctx?.players[0]?.id || '';
  const effectiveAssignPlan = assignPlan || activePlans[0]?.id || '';
  const effectiveProofPlayer = proofPlayer || ctx?.players[0]?.id || '';
  const selectedPlayerObj = (ctx?.players ?? []).find(p => p.id === effectiveAssignPlayer);

  const toMinor = (v: string) => Math.round(Number(v) * 100);

  const createPlan = async () => {
    const amt = toMinor(planAmount);
    if (!planName.trim() || !Number.isFinite(amt) || amt < 1) return;
    setBusy(true);
    try {
      await deskApi(academy, {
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

  const assignSubscription = async () => {
    if (!effectiveAssignPlayer || !effectiveAssignPlan) return;
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'assign_subscription',
        op: crypto.randomUUID(),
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
        msg === 'unavailable' || msg === 'invalid'
          ? t('Enable Self-Pay for this player first, or choose Parent / Guardian.', 'فعّل الدفع الذاتي لهذا اللاعب أولاً، أو اختر ولي الأمر.')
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
      await deskApi(academy, {
        action: 'freeze_subscription',
        op: crypto.randomUUID(),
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

  const submitWalkinProof = async () => {
    const amt = toMinor(proofAmount);
    if (!effectiveProofPlayer || !proofRef.trim() || !Number.isFinite(amt) || amt < 1) return;
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'submit_proof',
        op: crypto.randomUUID(),
        player: effectiveProofPlayer,
        method: proofMethod,
        amount: amt,
        reference: proofRef.trim(),
        note: '',
        proof_url: '',
      });
      setProofAmount('');
      setProofRef('');
      await onReload();
      showToast(t('Payment proof logged for approval.', 'تم تسجيل إثبات الدفع للمراجعة.'), 'success');
    } catch {
      showToast(t('Could not log payment proof.', 'تعذر تسجيل إثبات الدفع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const reviewProof = async (proof: DeskProof, decision: 'approved' | 'rejected') => {
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'review_proof',
        op: crypto.randomUUID(),
        proof: proof.id,
        decision,
        note: '',
      });
      await onReload();
      onStatementChange?.();
      showToast(
        decision === 'approved'
          ? t('Payment approved and posted to statement.', 'تم اعتماد الدفع وترحيله إلى كشف الحساب.')
          : t('Payment proof rejected.', 'تم رفض إثبات الدفع.'),
        'success',
      );
    } catch {
      showToast(t('Could not review payment proof.', 'تعذر مراجعة إثبات الدفع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'subscriptions') {
    return (
      <section className="ao-card" style={{ marginTop: 18 }}>
        <div className="ao-card-head">
          <div>
            <h2 className="ao-card-title">{t('Subscriptions & Session Packs', 'الاشتراكات وحزم الحصص')}</h2>
            <p className="ao-subtitle">
              {t('Assign reusable monthly plans or session packs and freeze active subscriptions.', 'فعّل الباقات الشهرية أو حزم الحصص وجمّد الاشتراكات عند الحاجة.')}
            </p>
          </div>
          {activePlans.length === 0 && (
            <button type="button" className="ao-btn ao-btn-primary" onClick={onGoToCatalog}>
              {t('+ Create your first plan', '+ إنشاء أول باقة')}
            </button>
          )}
        </div>

        {activePlans.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 16 }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Player', 'اللاعب')}</span>
              <select
                className="ao-input"
                value={effectiveAssignPlayer}
                onChange={e => {
                  const nextId = e.target.value;
                  setAssignPlayer(nextId);
                  const nextPl = (ctx?.players ?? []).find(p => p.id === nextId);
                  if (nextPl?.self_pay_enabled && !nextPl.has_guardian_payer) setAssignPayer('self');
                  else if (nextPl && !nextPl.self_pay_enabled) setAssignPayer('guardian');
                }}
              >
                {(ctx?.players ?? []).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}{p.self_pay_enabled ? (ar ? ' (دفع ذاتي)' : ' (Self-pay)') : ''}
                  </option>
                ))}
              </select>
            </label>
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
                  {!selectedPlayerObj?.self_pay_enabled ? (ar ? ' (غير مفعل)' : ' (turn on in table)') : ''}
                </option>
              </select>
            </label>
            {(ctx?.offers ?? []).some(o => o.active) && (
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
              <input className="ao-input" type="date" value={assignStart} onChange={e => setAssignStart(e.target.value)} />
            </label>
            <button
              type="button"
              className="ao-btn ao-btn-primary"
              disabled={busy || !effectiveAssignPlayer || !effectiveAssignPlan}
              onClick={() => void assignSubscription()}
            >
              {t('Assign plan', 'تفعيل الباقة')}
            </button>
          </div>
        )}

        {(ctx?.subscriptions ?? []).length === 0 ? (
          <div className="ao-empty">
            {activePlans.length === 0
              ? t('No plans created yet. Click "+ Create your first plan" above to set up monthly plans or session packs.', 'لم تُنشأ باقات بعد. اضغط "+ إنشاء أول باقة" لإضافة اشتراكات شهرية أو حزم حصص.')
              : t('No active subscriptions assigned yet.', 'لا توجد اشتراكات مفعلة بعد.')}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {(ctx?.subscriptions ?? []).map(s => (
              <div key={s.id} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <strong>{s.player_name}</strong> · {s.plan_name} ({money(s.amount_minor)})
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                      {s.payer_kind === 'self' ? t('Self-pay', 'دفع ذاتي') : t('Parent-paid', 'ولي الأمر')} · {s.status}
                      {s.sessions_total ? ` · ${s.sessions_used}/${s.sessions_total} ${t('sessions', 'حصة')}` : ''}
                      {s.status === 'frozen' && s.frozen_from ? ` · ${s.frozen_from} → ${s.frozen_to}` : ''}
                    </div>
                  </div>
                  {s.status === 'frozen' ? (
                    <button type="button" className="ao-btn" disabled={busy} onClick={() => void toggleFreeze(s, false)}>
                      {t('Resume', 'استئناف')}
                    </button>
                  ) : (
                    <button type="button" className="ao-btn" disabled={busy} onClick={() => setFreezeSubId(s.id)}>
                      {t('Freeze', 'تجميد')}
                    </button>
                  )}
                </div>
                {freezeSubId === s.id && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                    <input className="ao-input" type="date" value={freezeFrom} onChange={e => setFreezeFrom(e.target.value)} />
                    <input className="ao-input" type="date" value={freezeTo} onChange={e => setFreezeTo(e.target.value)} />
                    <input className="ao-input" placeholder={t('Reason (e.g. Exams)', 'السبب (مثال: امتحانات)')} value={freezeReason} onChange={e => setFreezeReason(e.target.value)} />
                    <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={() => void toggleFreeze(s, true)}>
                      {t('Confirm freeze', 'تأكيد التجميد')}
                    </button>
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
    return (
      <section className="ao-card">
        <div className="ao-card-head">
          <div>
            <h2 className="ao-card-title">{t('InstaPay, Vodafone Cash & Cash Proofs', 'إثباتات الدفع (إنستاباي، فودافون كاش، كاش)')}</h2>
            <p className="ao-subtitle">
              {t('Approve parent or self-pay payment proofs to automatically post receipts to their statement.', 'اعتمد إثباتات الدفع لترحيل الإيصالات تلقائياً إلى كشف الحساب.')}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 16 }}>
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

        {(ctx?.proofs ?? []).length === 0 ? (
          <div className="ao-empty">{t('No payment proofs submitted yet.', 'لا توجد إثباتات دفع مسجلة بعد.')}</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {(ctx?.proofs ?? []).map(pr => (
              <div key={pr.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                <div>
                  <strong>{pr.player_name}</strong> · {money(pr.amount_minor)} · <span>{pr.method}</span> · <code>{pr.reference}</code>
                  <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                    {pr.status} · {pr.created_at.slice(0, 16).replace('T', ' ')} {pr.note ? `· ${pr.note}` : ''}
                  </div>
                </div>
                {pr.status === 'pending' && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={() => void reviewProof(pr, 'approved')}>
                      {t('Approve & Post', 'اعتماد وترحيل')}
                    </button>
                    <button type="button" className="ao-btn" disabled={busy} onClick={() => void reviewProof(pr, 'rejected')}>
                      {t('Reject', 'رفض')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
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
          <input className="ao-input" style={{ width: 100 }} type="number" step="0.01" placeholder="600" value={planAmount} onChange={e => setPlanAmount(e.target.value)} />
          {planKind === 'session_pack' && (
            <input className="ao-input" style={{ width: 75 }} type="number" min={1} max={500} value={planSessions} onChange={e => setPlanSessions(e.target.value)} />
          )}
          <button type="button" className="ao-btn ao-btn-primary" disabled={busy || !planName.trim() || !planAmount} onClick={() => void createPlan()}>
            {t('Add plan', 'إضافة')}
          </button>
        </div>
        {(ctx?.plans ?? []).length === 0 ? (
          <div className="ao-empty">{t('No plans created yet.', 'لم تُنشأ باقات بعد.')}</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {(ctx?.plans ?? []).map(p => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--ao-border)' }}>
                <span><strong>{p.name}</strong> · {p.kind}{p.session_count ? ` (${p.session_count})` : ''}</span>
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
  );
}
