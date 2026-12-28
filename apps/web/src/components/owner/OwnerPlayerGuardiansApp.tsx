'use client';

import { afterCommit } from '../../lib/after-commit';
import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import OwnerDrawer from './OwnerDrawer';

type GuardianAppointment = {
  id: string;
  recipient: string;
  state: string;
  delivery: string;
  version: number;
  expires_at: string;
  link_id?: string | null;
  training_enabled?: boolean;
  development_enabled?: boolean;
};

type GuardianListPayload = {
  items?: GuardianAppointment[];
  more?: boolean;
  player?: { id?: string; display_name: string; branch_name: string };
};

type Props = {
  locale: string;
  academy: string;
  player: string;
};

async function guardiansApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/guardians', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    throw new Error(res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable');
  }
  return json.data as T;
}

export default function OwnerPlayerGuardiansApp({ locale, academy, player }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const storageKey = `academyos:owner-guardians:${subject}:${academy}:${player}`;

  const [items, setItems] = useState<GuardianAppointment[]>([]);
  const [person, setPerson] = useState<{ display_name: string; branch_name: string } | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [trainingEnabled, setTrainingEnabled] = useState(false);
  const [devEnabled, setDevEnabled] = useState(false);
  const [confirmKind, setConfirmKind] = useState<'revoke' | 'end' | null>(null);
  const [reason, setReason] = useState('');

  const [appointOpen, setAppointOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');

  const [pendingOp, setPendingOp] = useState<string | null>(null);

  const load = useCallback(async (append = false, forceFresh = false) => {
    if (!append && items.length === 0) setLoading(true);
    setError('');
    try {
      const after = append ? items.at(-1)?.id : undefined;
      const ac = new AbortController();
      const data = await readOwner.read<GuardianListPayload>(
        'owner',
        '/api/guardians',
        { action: 'owner-list', player, ...(after ? { after } : {}) },
        ac.signal,
        { forceFresh: forceFresh || append },
      );
      const next = Array.isArray(data.items) ? data.items : [];
      setItems(prev => (append ? [...prev, ...next] : next));
      setMore(Boolean(data.more));
      if (data.player) setPerson(data.player);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [items, player, readOwner]);

  useEffect(() => {
    return afterCommit(() => {
      void load(false);
      try {
        const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
        if (raw && typeof raw.op === 'string') setPendingOp(raw.op);
      } catch { /* ignore */ }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, player, storageKey]);

  const reconcile = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      await guardiansApi({ action: 'operation', academy, op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
      await load(false);
    } catch {
      showToast(t('Still checking original operation — do not duplicate.', 'لا يزال التحقق جارياً — لا تكرر الطلب.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitAppoint = async () => {
    setBusy(true);
    const op = crypto.randomUUID();
    const invitation = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await guardiansApi({
        action: 'appoint',
        academy,
        player,
        invitation,
        op,
        email: email.trim().toLowerCase(),
        confirmed: true,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setAppointOpen(false);
      setStep(1);
      setEmail('');
      showToast(t('Guardian invitation queued.', 'تم إرسال دعوة ولي الأمر.'), 'success');
      await load(false);
    } catch {
      showToast(t('Could not confirm guardian invitation — check original operation.', 'تعذر تأكيد الدعوة — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveVisibility = async (item: GuardianAppointment) => {
    if (!item.link_id) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await guardiansApi({
        action: 'set-visibility',
        academy,
        link: item.link_id,
        op,
        training_enabled: trainingEnabled,
        development_enabled: devEnabled,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Guardian visibility saved.', 'تم حفظ صلاحيات العرض لولي الأمر.'), 'success');
      await load(false);
    } catch {
      showToast(t('Visibility update did not confirm — check original operation.', 'لم يتأكد التحديث — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const runLifecycle = async (kind: 'retry' | 'revoke' | 'end', item: GuardianAppointment) => {
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await guardiansApi({
        action: kind,
        academy,
        invitation: item.id,
        op,
        version: item.version,
        ...(kind === 'retry' ? {} : { reason: reason.trim() }),
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setConfirmKind(null);
      setReason('');
      showToast(t('Guardian link updated.', 'تم تحديث علاقة ولي الأمر.'), 'success');
      await load(false);
    } catch {
      showToast(t('Action did not confirm — check original operation.', 'لم يتأكد الإجراء — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const selected = selectedId ? items.find(i => i.id === selectedId) ?? null : null;

  const onStep1 = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStep(2);
  };

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <Link href={`${base}/players`} className="ao-btn ao-btn--sm" style={{ marginBottom: 6 }}>
            {t('← Back to players', '→ العودة إلى اللاعبين')}
          </Link>
          <h1 className="ao-title">{t('Guardians & visibility', 'أولياء الأمور والصلاحيات')}</h1>
          <p className="ao-subtitle">
            {person ? <><bdi>{person.display_name}</bdi> · {person.branch_name}</> : t('Per-child guardian invitations and training/progress visibility grants.', 'دعوات أولياء الأمور وصلاحيات عرض التدريب والتطور لكل طفل.')}
          </p>
        </div>
        <div className="ao-actions">
          <button type="button" className="ao-btn" disabled={loading} onClick={() => void load(false)}>{t('Refresh', 'تحديث')}</button>
          <button type="button" className="ao-btn ao-btn--primary" disabled={busy || Boolean(pendingOp)} onClick={() => { setStep(1); setAppointOpen(true); }}>
            {t('+ Invite guardian', '+ دعوة ولي أمر')}
          </button>
        </div>
      </header>

      {pendingOp && (
        <div className="ao-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <strong>{t('Check the original operation', 'التحقق من العملية الأصلية')}</strong>
            <div style={{ fontSize: 12 }}>{t('Reference:', 'المرجع:')} <bdi>{pendingOp}</bdi></div>
          </div>
          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void reconcile()}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          {error === 'denied' ? t('You do not have permission to manage guardians.', 'ليس لديك صلاحية لإدارة أولياء الأمور.') : t('Could not load guardian relationships.', 'تعذر تحميل علاقات أولياء الأمور.')}
        </div>
      )}

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading guardians…', 'جارٍ تحميل أولياء الأمور…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-panel-head">
            <div>
              <h2>{t('Linked guardians & invitations', 'أولياء الأمور والدعوات')}</h2>
              <p>{t('Training & progress visibility is managed per child and kept strictly separate from Payer / billing authority.', 'تُدار صلاحية عرض التدريب والتطور لكل طفل بشكل مستقل تماماً عن صلاحية الدافع والفوترة.')}</p>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="ao-empty">{t('No guardians linked to this player yet.', 'لا يوجد أولياء أمور مرتبطون بهذا اللاعب بعد.')}</div>
          ) : (
            <div className="ao-list">
              {items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="ao-row"
                  onClick={() => {
                    setSelectedId(item.id);
                    setTrainingEnabled(Boolean(item.training_enabled));
                    setDevEnabled(Boolean(item.development_enabled));
                    setConfirmKind(null);
                    setReason('');
                  }}
                >
                  <div>
                    <div className="ao-row-title"><bdi>{item.recipient}</bdi></div>
                    <div className="ao-row-sub">
                      {t('Delivery', 'التسليم')}: {item.delivery}
                      {item.link_id && (
                        <> · {t('Training', 'التدريب')}: <strong>{item.training_enabled ? t('On', 'مفعّل') : t('Off', 'متوقف')}</strong> · {t('Progress', 'التطور')}: <strong>{item.development_enabled ? t('On', 'مفعّل') : t('Off', 'متوقف')}</strong></>
                      )}
                    </div>
                  </div>
                  <span className={`ao-pill ao-pill--${item.state === 'active' || item.state === 'accepted' ? 'ok' : item.state === 'revoked' || item.state === 'ended' ? 'bad' : 'warn'}`}>
                    {item.state}
                  </span>
                </button>
              ))}
            </div>
          )}

          {more && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void load(true)}>
                {t('Load more', 'تحميل المزيد')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* RIGHT DRAWER: MANAGE GUARDIAN VISIBILITY & LIFECYCLE */}
      <OwnerDrawer
        open={Boolean(selected)}
        onClose={() => { setConfirmKind(null); setSelectedId(null); }}
        eyebrow={t('Guardian relationship', 'علاقة ولي الأمر')}
        title={selected?.recipient ?? ''}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
      >
        {selected && (
          <>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{selected.state}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Delivery', 'التسليم')}</div><div className="ao-kv-v">{selected.delivery}</div></div>
            </div>

            {selected.link_id && (
              <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
                <div className="ao-kv-k">{t('Per-child visibility grants (C2 / C4)', 'صلاحيات العرض لهذا الطفل')}</div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={trainingEnabled} disabled={busy} onChange={e => setTrainingEnabled(e.target.checked)} />
                  {t('Training schedule & attendance visibility', 'عرض جدول التدريب والحضور')}
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={devEnabled} disabled={busy} onChange={e => setDevEnabled(e.target.checked)} />
                  {t('Published progress & development visibility', 'عرض تقارير التطور المنشورة')}
                </label>
                <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                  {t('Strictly separate from Payer / billing authority.', 'منفصل تماماً عن صلاحية الدافع والفوترة.')}
                </div>
                <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void saveVisibility(selected)}>
                  {t('Save visibility', 'حفظ الصلاحيات')}
                </button>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['queued', 'failed', 'blocked', 'sending'].includes(selected.delivery) && (
                <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void runLifecycle('retry', selected)}>
                  {t('Retry delivery', 'إعادة الإرسال')}
                </button>
              )}
              {(selected.state === 'pending' || selected.state === 'invited') && (
                <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => setConfirmKind('revoke')}>
                  {t('Revoke invitation', 'إلغاء الدعوة')}
                </button>
              )}
              {(selected.state === 'active' || selected.state === 'accepted') && (
                <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => setConfirmKind('end')}>
                  {t('End link', 'إنهاء الربط')}
                </button>
              )}
            </div>

            {confirmKind && (
              <div className="ao-alert" style={{ display: 'grid', gap: 10 }}>
                <strong>{confirmKind === 'revoke' ? t('Confirm revocation', 'تأكيد الإلغاء') : t('Confirm ending guardian link', 'تأكيد إنهاء الربط')}</strong>
                <input className="ao-input" value={reason} maxLength={240} onChange={e => setReason(e.target.value)} placeholder={t('Reason (required)', 'السبب (مطلوب)')} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !reason.trim()} onClick={() => void runLifecycle(confirmKind, selected)}>
                    {t('Confirm', 'تأكيد')}
                  </button>
                  <button type="button" className="ao-btn ao-btn--sm" onClick={() => setConfirmKind(null)}>{t('Cancel', 'إلغاء')}</button>
                </div>
              </div>
            )}
          </>
        )}
      </OwnerDrawer>

      {/* RIGHT DRAWER: 2-STEP INVITE GUARDIAN */}
      <OwnerDrawer
        open={appointOpen}
        onClose={() => { if (!busy) setAppointOpen(false); }}
        eyebrow={step === 1 ? t('Step 1 of 2 · Guardian email', 'الخطوة 1 من 2 · بريد ولي الأمر') : t('Step 2 of 2 · Confirm invitation', 'الخطوة 2 من 2 · تأكيد الدعوة')}
        title={t('Invite guardian', 'دعوة ولي أمر')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          step === 1 ? (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" onClick={() => setAppointOpen(false)}>{t('Cancel', 'إلغاء')}</button>
              <button type="submit" form="ao-guardian-form" className="ao-btn ao-btn--primary">{t('Review →', 'مراجعة ←')}</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" disabled={busy} onClick={() => setStep(1)}>{t('← Edit', '→ تعديل')}</button>
              <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void submitAppoint()}>{t('Confirm invitation', 'تأكيد الدعوة')}</button>
            </div>
          )
        }
      >
        {step === 1 ? (
          <form id="ao-guardian-form" onSubmit={onStep1} style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Guardian email', 'البريد الإلكتروني لولي الأمر')}
              <input className="ao-input" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} />
            </label>
          </form>
        ) : (
          <div className="ao-kv">
            <div className="ao-kv-k">{t('Guardian email', 'بريد ولي الأمر')}</div>
            <div className="ao-kv-v"><bdi>{email.trim().toLowerCase()}</bdi></div>
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
