'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../ui/toast';

type Plan = {
  id: string;
  name: string;
  kind: 'monthly_plan' | 'session_pack' | 'one_off_fee';
  amount: number;
  session_count: number | null;
  description: string;
  active: boolean;
};

type Offer = {
  id: string;
  name: string;
  code: string | null;
  discount_type: 'percent' | 'fixed_minor';
  discount_value: number;
  auto_sibling: boolean;
  active: boolean;
};

type Sub = {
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

type Proof = {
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

type Overdue = {
  link_id: string;
  player_id: string;
  player_name: string;
  payer_email: string;
  due_minor: number;
};

type PlayerOpt = {
  id: string;
  display_name: string;
  self_pay_enabled: boolean;
};

type DeskContext = {
  plans: Plan[];
  offers: Offer[];
  subscriptions: Sub[];
  proofs: Proof[];
  overdue: Overdue[];
  players: PlayerOpt[];
};

const money = (minor: number) => (minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function deskApi<T>(academy: string, body: Record<string, unknown>): Promise<T> {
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
  onStatementChange,
}: {
  locale: string;
  academy: string;
  onStatementChange?: () => void;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'proofs' | 'catalog' | 'selfpay'>('overview');
  const [ctx, setCtx] = useState<DeskContext | null>(null);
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

  const reload = useCallback(async () => {
    try {
      const data = await deskApi<DeskContext>(academy, { action: 'desk_context' });
      setCtx(data);
      if (data.players.length > 0) {
        setAssignPlayer(prev => prev || data.players[0].id);
        setProofPlayer(prev => prev || data.players[0].id);
      }
      const activePlan = data.plans.find(p => p.active);
      if (activePlan) setAssignPlan(prev => prev || activePlan.id);
    } catch {
      // Non-blocking if desk context fails.
    }
  }, [academy]);

  useEffect(() => {
    let active = true;
    deskApi<DeskContext>(academy, { action: 'desk_context' })
      .then(data => {
        if (!active) return;
        setCtx(data);
        if (data.players.length > 0) {
          setAssignPlayer(data.players[0].id);
          setProofPlayer(data.players[0].id);
        }
        const activePlan = data.plans.find(p => p.active);
        if (activePlan) setAssignPlan(activePlan.id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [academy]);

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
      await reload();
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
      await reload();
      showToast(t('Discount offer saved.', 'تم حفظ العرض / الخصم.'), 'success');
    } catch {
      showToast(t('Could not save offer.', 'تعذر حفظ العرض.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const assignSubscription = async () => {
    if (!assignPlayer || !assignPlan) return;
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'assign_subscription',
        op: crypto.randomUUID(),
        player: assignPlayer,
        plan: assignPlan,
        payer_kind: assignPayer,
        starts_on: assignStart,
        offer: assignOffer || null,
      });
      await reload();
      onStatementChange?.();
      showToast(t('Plan assigned to player.', 'تم تفعيل الباقة للاعب.'), 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unavailable';
      showToast(t(`Could not assign plan (${msg}).`, `تعذر تفعيل الباقة (${msg}).`), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleFreeze = async (sub: Sub, freeze: boolean) => {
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
      await reload();
      showToast(freeze ? t('Subscription frozen.', 'تم تجميد الاشتراك.') : t('Subscription resumed.', 'تم استئناف الاشتراك.'), 'success');
    } catch {
      showToast(t('Could not update freeze status.', 'تعذر تحديث حالة التجميد.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleSelfPay = async (player: PlayerOpt, enabled: boolean) => {
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'set_self_pay',
        op: crypto.randomUUID(),
        player: player.id,
        enabled,
      });
      await reload();
      showToast(
        enabled ? t('Self-pay enabled for player.', 'تم تفعيل الدفع الذاتي للاعب.') : t('Self-pay disabled.', 'تم إيقاف الدفع الذاتي.'),
        'success',
      );
    } catch {
      showToast(t('Could not update self-pay setting.', 'تعذر تحديث إعداد الدفع الذاتي.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitWalkinProof = async () => {
    const amt = toMinor(proofAmount);
    if (!proofPlayer || !proofRef.trim() || !Number.isFinite(amt) || amt < 1) return;
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'submit_proof',
        op: crypto.randomUUID(),
        player: proofPlayer,
        method: proofMethod,
        amount: amt,
        reference: proofRef.trim(),
        note: '',
        proof_url: '',
      });
      setProofAmount('');
      setProofRef('');
      await reload();
      showToast(t('Payment proof logged for approval.', 'تم تسجيل إثبات الدفع للمراجعة.'), 'success');
    } catch {
      showToast(t('Could not log payment proof.', 'تعذر تسجيل إثبات الدفع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const reviewProof = async (proof: Proof, decision: 'approved' | 'rejected') => {
    setBusy(true);
    try {
      await deskApi(academy, {
        action: 'review_proof',
        op: crypto.randomUUID(),
        proof: proof.id,
        decision,
        note: '',
      });
      await reload();
      onStatementChange?.();
      showToast(
        decision === 'approved'
          ? t('Payment approved and posted to billing ledger.', 'تم اعتماد الدفع وترحيله إلى كشف الحساب.')
          : t('Payment proof rejected.', 'تم رفض إثبات الدفع.'),
        'success',
      );
    } catch {
      showToast(t('Could not review payment proof.', 'تعذر مراجعة إثبات الدفع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const pendingProofsCount = (ctx?.proofs ?? []).filter(p => p.status === 'pending').length;

  return (
    <section
      style={{
        marginBottom: 20,
        padding: 16,
        borderRadius: 12,
        border: '1px solid var(--ao-border, rgba(148,163,184,0.28))',
        background: 'var(--ao-surface, transparent)',
      }}
      dir={ar ? 'rtl' : 'ltr'}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
            {t('Billing Desk — Subscriptions, Proofs & Overdue', 'مكتب الفوترة — الاشتراكات، إثباتات الدفع، والمتأخرات')}
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, opacity: 0.72 }}>
            {t('Manage monthly plans, session packs, InstaPay/Cash approvals, freezes, and self-paying players.', 'أدر الباقات الشهرية، حزم الحصص، موافقات إنستاباي والكاش، التجميد، واللاعبين ذوي الدفع الذاتي.')}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(
            [
              ['overview', t(`Overdue & Plans (${ctx?.overdue.length ?? 0})`, `المتأخرات والاشتراكات (${ctx?.overdue.length ?? 0})`)],
              ['proofs', t(`Payment Proofs (${pendingProofsCount})`, `إثباتات الدفع (${pendingProofsCount})`)],
              ['catalog', t('Plans, Packs & Discounts', 'الباقات والحزم والخصومات')],
              ['selfpay', t('Self-Pay Players', 'الدفع الذاتي للاعبين')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`ao-btn ao-btn--sm ${tab === id ? 'ao-btn--primary' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Quick Assign Plan */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end', padding: 12, borderRadius: 10, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))' }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Player', 'اللاعب')}</span>
              <select className="ao-input" value={assignPlayer} onChange={e => setAssignPlayer(e.target.value)}>
                {(ctx?.players ?? []).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}{p.self_pay_enabled ? (ar ? ' (دفع ذاتي)' : ' (Self-pay)') : ''}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Plan / Pack', 'الباقة / الحزمة')}</span>
              <select className="ao-input" value={assignPlan} onChange={e => setAssignPlan(e.target.value)}>
                {(ctx?.plans ?? []).filter(p => p.active).map(p => (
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
                <option value="self">{t('Self-paying player', 'اللاعب نفسه')}</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Discount (optional)', 'خصم (اختياري)')}</span>
              <select className="ao-input" value={assignOffer} onChange={e => setAssignOffer(e.target.value)}>
                <option value="">{t('None', 'بدون')}</option>
                {(ctx?.offers ?? []).filter(o => o.active).map(o => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.discount_type === 'percent' ? `${o.discount_value}%` : money(o.discount_value)})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Start date', 'تاريخ البدء')}</span>
              <input className="ao-input" type="date" value={assignStart} onChange={e => setAssignStart(e.target.value)} />
            </label>
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !assignPlayer || !assignPlan} onClick={() => void assignSubscription()}>
              {t('Assign plan', 'تفعيل الباقة')}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
            {/* Overdue balances */}
            <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))' }}>
              <strong style={{ fontSize: 13.5 }}>{t('Overdue & Balance Due', 'الأرصدة المستحقة والمتأخرة')}</strong>
              {(ctx?.overdue ?? []).length === 0 ? (
                <p style={{ fontSize: 12.5, opacity: 0.7, margin: '8px 0 0' }}>{t('All family accounts are up to date.', 'جميع حسابات الأسر مسددة.')}</p>
              ) : (
                <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                  {(ctx?.overdue ?? []).map(o => (
                    <div key={o.link_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--ao-border, rgba(148,163,184,0.18))' }}>
                      <div>
                        <strong>{o.player_name}</strong>
                        <div style={{ fontSize: 11, opacity: 0.72 }}>{o.payer_email}</div>
                      </div>
                      <strong>{money(o.due_minor)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active & Frozen Subscriptions */}
            <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))' }}>
              <strong style={{ fontSize: 13.5 }}>{t('Active & Frozen Subscriptions', 'الاشتراكات النشطة والمجمدة')}</strong>
              {(ctx?.subscriptions ?? []).length === 0 ? (
                <p style={{ fontSize: 12.5, opacity: 0.7, margin: '8px 0 0' }}>{t('Create a plan first, then assign it to a player above.', 'أنشئ باقة أولاً ثم فعّلها للاعب من الأعلى.')}</p>
              ) : (
                <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                  {(ctx?.subscriptions ?? []).map(s => (
                    <div key={s.id} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--ao-border, rgba(148,163,184,0.18))', fontSize: 12.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <strong>{s.player_name}</strong> · {s.plan_name} ({money(s.amount_minor)})
                          <div style={{ fontSize: 11, opacity: 0.75 }}>
                            {s.payer_kind === 'self' ? t('Self-pay', 'دفع ذاتي') : t('Parent-paid', 'ولي الأمر')} · {s.status}
                            {s.sessions_total ? ` · ${s.sessions_used}/${s.sessions_total} ${t('sessions', 'حصة')}` : ''}
                            {s.status === 'frozen' && s.frozen_from ? ` · ${s.frozen_from} → ${s.frozen_to}` : ''}
                          </div>
                        </div>
                        {s.status === 'frozen' ? (
                          <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void toggleFreeze(s, false)}>
                            {t('Resume', 'استئناف')}
                          </button>
                        ) : (
                          <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => setFreezeSubId(s.id)}>
                            {t('Freeze', 'تجميد')}
                          </button>
                        )}
                      </div>
                      {freezeSubId === s.id && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, alignItems: 'center' }}>
                          <input className="ao-input" type="date" value={freezeFrom} onChange={e => setFreezeFrom(e.target.value)} />
                          <input className="ao-input" type="date" value={freezeTo} onChange={e => setFreezeTo(e.target.value)} />
                          <input className="ao-input" placeholder={t('Reason (e.g. Exams)', 'السبب (مثال: امتحانات)')} value={freezeReason} onChange={e => setFreezeReason(e.target.value)} />
                          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void toggleFreeze(s, true)}>
                            {t('Confirm freeze', 'تأكيد التجميد')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'proofs' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end', padding: 12, borderRadius: 10, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))' }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              <span>{t('Player', 'اللاعب')}</span>
              <select className="ao-input" value={proofPlayer} onChange={e => setProofPlayer(e.target.value)}>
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
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !proofPlayer || !proofAmount || !proofRef.trim()} onClick={() => void submitWalkinProof()}>
              {t('Log payment proof', 'تسجيل إثبات دفع')}
            </button>
          </div>

          {(ctx?.proofs ?? []).length === 0 ? (
            <p style={{ fontSize: 12.5, opacity: 0.7 }}>{t('No payment proofs submitted yet.', 'لا توجد إثباتات دفع مسجلة بعد.')}</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {(ctx?.proofs ?? []).map(pr => (
                <div key={pr.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 10, borderRadius: 8, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))', fontSize: 12.5 }}>
                  <div>
                    <strong>{pr.player_name}</strong> · {money(pr.amount_minor)} · <span>{pr.method}</span> · <code>{pr.reference}</code>
                    <div style={{ fontSize: 11, opacity: 0.75 }}>
                      {pr.status} · {pr.created_at.slice(0, 16).replace('T', ' ')} {pr.note ? `· ${pr.note}` : ''}
                    </div>
                  </div>
                  {pr.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void reviewProof(pr, 'approved')}>
                        {t('Approve & Post', 'اعتماد وترحيل')}
                      </button>
                      <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void reviewProof(pr, 'rejected')}>
                        {t('Reject', 'رفض')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'catalog' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
          <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))', display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 13.5 }}>{t('Plans, Session Packs & Fees', 'الباقات وحزم الحصص والرسوم')}</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1, minWidth: 140 }} placeholder={t('e.g. Football 2x/week', 'مثال: كرة قدم يومين/أسبوع')} value={planName} onChange={e => setPlanName(e.target.value)} />
              <select className="ao-input" value={planKind} onChange={e => setPlanKind(e.target.value as 'monthly_plan' | 'session_pack' | 'one_off_fee')}>
                <option value="monthly_plan">{t('Monthly plan', 'اشتراك شهري')}</option>
                <option value="session_pack">{t('Session pack', 'حزمة حصص')}</option>
                <option value="one_off_fee">{t('One-off fee', 'رسوم لمرة واحدة')}</option>
              </select>
              <input className="ao-input" style={{ width: 95 }} type="number" step="0.01" placeholder="600" value={planAmount} onChange={e => setPlanAmount(e.target.value)} />
              {planKind === 'session_pack' && (
                <input className="ao-input" style={{ width: 70 }} type="number" min={1} max={500} value={planSessions} onChange={e => setPlanSessions(e.target.value)} />
              )}
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !planName.trim() || !planAmount} onClick={() => void createPlan()}>
                {t('Add', 'إضافة')}
              </button>
            </div>
            {(ctx?.plans ?? []).map(p => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--ao-border, rgba(148,163,184,0.18))' }}>
                <span><strong>{p.name}</strong> · {p.kind}{p.session_count ? ` (${p.session_count})` : ''}</span>
                <strong>{money(p.amount)}</strong>
              </div>
            ))}
          </div>

          <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--ao-border, rgba(148,163,184,0.22))', display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 13.5 }}>{t('Sibling Discounts & Promo Codes', 'خصومات الأشقاء وأكواد الخصم')}</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <input className="ao-input" style={{ flex: 1, minWidth: 130 }} placeholder={t('e.g. Sibling 15%', 'مثال: خصم الأخوة 15%')} value={offerName} onChange={e => setOfferName(e.target.value)} />
              <input className="ao-input" style={{ width: 95 }} placeholder={t('Code', 'الكود')} value={offerCode} onChange={e => setOfferCode(e.target.value)} />
              <select className="ao-input" value={offerType} onChange={e => setOfferType(e.target.value as 'percent' | 'fixed_minor')}>
                <option value="percent">%</option>
                <option value="fixed_minor">{t('Fixed', 'ثابت')}</option>
              </select>
              <input className="ao-input" style={{ width: 75 }} type="number" value={offerValue} onChange={e => setOfferValue(e.target.value)} />
              <label style={{ fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" checked={offerSibling} onChange={e => setOfferSibling(e.target.checked)} />
                {t('Sibling', 'أشقاء')}
              </label>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !offerName.trim() || !offerValue} onClick={() => void createOffer()}>
                {t('Add', 'إضافة')}
              </button>
            </div>
            {(ctx?.offers ?? []).map(o => (
              <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--ao-border, rgba(148,163,184,0.18))' }}>
                <span><strong>{o.name}</strong> {o.code ? `(${o.code})` : ''} {o.auto_sibling ? '· Sibling' : ''}</span>
                <strong>{o.discount_type === 'percent' ? `${o.discount_value}%` : money(o.discount_value)}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'selfpay' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <p style={{ fontSize: 12.5, opacity: 0.78, margin: 0 }}>
            {t('Off by default for minors. Turn on for adult or independent players who pay their own tuition directly.', 'مغلق افتراضياً للقُصّر. فعّله فقط للاعبين البالغين أو المستقلين الذين يدفعون رسومهم بأنفسهم.')}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
            {(ctx?.players ?? []).map(pl => (
              <label
                key={pl.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--ao-border, rgba(148,163,184,0.22))',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                <span>{pl.display_name}</span>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={Boolean(pl.self_pay_enabled)}
                  onChange={e => void toggleSelfPay(pl, e.target.checked)}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
