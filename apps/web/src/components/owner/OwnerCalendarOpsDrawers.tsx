'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../ui/toast';
import OwnerDrawer from './OwnerDrawer';

export type OpsBranch = {
  id: string;
  name: string;
  address: string;
  phone: string;
  maps_url: string;
  active: boolean;
};

export type OpsFacility = {
  id: string;
  branch_id: string;
  branch_name: string;
  name: string;
  sport: string;
  capacity: number;
  active: boolean;
};

export type OpsExtraSession = {
  id: string;
  branch_id: string;
  branch_name: string;
  facility_id: string | null;
  facility_name: string | null;
  program_id: string | null;
  program_name: string;
  trainer_id: string | null;
  trainer_name: string | null;
  publication_event_id: string | null;
  title: string;
  kind: 'makeup' | 'friendly_match' | 'private' | 'trial';
  day: string;
  starts_at: string;
  ends_at: string;
  notes: string;
  status: 'scheduled' | 'cancelled';
};

export type OpsContext = {
  branches: OpsBranch[];
  facilities: OpsFacility[];
  trainers: Array<{ id: string; display_name: string }>;
  programs: Array<{ id: string; name: string; state: string }>;
  extraSessions: OpsExtraSession[];
};

async function opsApi<T>(academy: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/ops', {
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

export default function OwnerCalendarOpsDrawers({
  locale,
  academy,
  openDrawer,
  onClose,
  onCalendarChange,
  onExtrasLoaded,
}: {
  locale: string;
  academy: string;
  openDrawer: 'none' | 'branches' | 'extra';
  onClose: () => void;
  onCalendarChange?: () => void;
  onExtrasLoaded?: (extras: OpsExtraSession[]) => void;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();

  const [ctx, setCtx] = useState<OpsContext | null>(null);
  const [busy, setBusy] = useState(false);
  const [conflictMsg, setConflictMsg] = useState('');

  // Branch form
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');

  // Facility / Pitch form
  const [facBranch, setFacBranch] = useState('');
  const [facName, setFacName] = useState('');
  const [facSport, setFacSport] = useState('');
  const [facCap, setFacCap] = useState('20');

  // Extra session form
  const [exTitle, setExTitle] = useState('');
  const [exKind, setExKind] = useState<'makeup' | 'friendly_match' | 'private' | 'trial'>('makeup');
  const [exBranch, setExBranch] = useState('');
  const [exFacility, setExFacility] = useState('');
  const [exTrainer, setExTrainer] = useState('');
  const [exProgram, setExProgram] = useState('');
  const [initialExDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [exDay, setExDay] = useState(initialExDay);
  const [exStart, setExStart] = useState('17:00');
  const [exEnd, setExEnd] = useState('18:30');
  const [exNotes, setExNotes] = useState('');
  const [exPayable, setExPayable] = useState(true);

  const defaultBranch = ctx?.branches[0]?.id || '';
  const branchDirty = Boolean(branchName || branchAddress || branchPhone ||
    (facBranch && facBranch !== defaultBranch) || facName || facSport || facCap !== '20');
  const extraDirty = Boolean(exTitle || exKind !== 'makeup' ||
    (exBranch && exBranch !== defaultBranch) || exFacility || exTrainer || exProgram ||
    exDay !== initialExDay || exStart !== '17:00' || exEnd !== '18:30' ||
    exNotes || !exPayable);
  const discardBranches = () => {
    setBranchName(''); setBranchAddress(''); setBranchPhone('');
    setFacBranch(''); setFacName(''); setFacSport(''); setFacCap('20');
    onClose();
  };
  const discardExtra = () => {
    setExTitle(''); setExKind('makeup'); setExBranch(''); setExFacility('');
    setExTrainer(''); setExProgram(''); setExDay(initialExDay);
    setExStart('17:00'); setExEnd('18:30'); setExNotes(''); setExPayable(true);
    setConflictMsg('');
    onClose();
  };

  const reload = useCallback(async () => {
    try {
      const data = await opsApi<OpsContext>(academy, { action: 'ops_context' });
      setCtx(data);
      onExtrasLoaded?.(data.extraSessions ?? []);
    } catch {
      // Ignore transient error.
    }
  }, [academy, onExtrasLoaded]);

  useEffect(() => {
    let active = true;
    opsApi<OpsContext>(academy, { action: 'ops_context' })
      .then(data => {
        if (active) {
          setCtx(data);
          onExtrasLoaded?.(data.extraSessions ?? []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [academy, onExtrasLoaded]);

  const effectiveFacBranch = facBranch || ctx?.branches[0]?.id || '';
  const effectiveExBranch = exBranch || ctx?.branches[0]?.id || '';
  const branchFacilities = (ctx?.facilities ?? []).filter(f => f.branch_id === effectiveExBranch && f.active);

  const addBranch = async () => {
    if (!branchName.trim()) return;
    setBusy(true);
    try {
      await opsApi(academy, {
        action: 'save_branch',
        op: crypto.randomUUID(),
        name: branchName.trim(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
      });
      setBranchName('');
      setBranchAddress('');
      setBranchPhone('');
      await reload();
      showToast(t('Branch saved.', 'تم حفظ الفرع.'), 'success');
    } catch {
      showToast(t('Could not save branch.', 'تعذر حفظ الفرع.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const addFacility = async () => {
    if (!effectiveFacBranch || !facName.trim()) return;
    setBusy(true);
    try {
      await opsApi(academy, {
        action: 'save_facility',
        op: crypto.randomUUID(),
        branch: effectiveFacBranch,
        name: facName.trim(),
        sport: facSport.trim(),
        capacity: Math.max(1, Math.min(500, Number.parseInt(facCap, 10) || 20)),
      });
      setFacName('');
      setFacSport('');
      setFacBranch('');
      setFacCap('20');
      await reload();
      showToast(t('Pitch / facility saved.', 'تم حفظ الملعب / الصالة.'), 'success');
    } catch {
      showToast(t('Could not save pitch / facility.', 'تعذر حفظ الملعب.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveExtraSession = async () => {
    if (!effectiveExBranch || !exTitle.trim()) return;
    setBusy(true);
    setConflictMsg('');
    try {
      const res = await opsApi<{ conflict?: 'facility' | 'trainer'; existing_title?: string; existing_day?: string; payable_synced?: boolean }>(
        academy,
        {
          action: 'save_extra_session',
          op: crypto.randomUUID(),
          branch: effectiveExBranch,
          facility: exFacility || null,
          program: exProgram || null,
          trainer: exTrainer || null,
          title: exTitle.trim(),
          kind: exKind,
          day: exDay,
          start_time: exStart,
          end_time: exEnd,
          notes: exNotes.trim(),
          payable: exPayable,
        },
      );
      if (res.conflict === 'facility') {
        setConflictMsg(
          t(
            `Pitch conflict: this pitch is already booked by "${res.existing_title ?? 'another session'}" on ${res.existing_day ?? exDay}. Choose another pitch or time.`,
            `تعارض ملعب: هذا الملعب محجوز بالفعل لـ "${res.existing_title ?? 'حصة أخرى'}" بتاريخ ${res.existing_day ?? exDay}. اختر ملعباً أو وقتاً آخر.`,
          ),
        );
        return;
      }
      if (res.conflict === 'trainer') {
        setConflictMsg(
          t(
            `Coach conflict: this trainer is already scheduled for "${res.existing_title ?? 'another session'}" at this time.`,
            `تعارض مدرب: هذا المدرب لديه حصة أخرى ("${res.existing_title ?? 'حصة'}") في نفس الوقت.`,
          ),
        );
        return;
      }
      setExTitle('');
      setExNotes('');
      await reload();
      onCalendarChange?.();
      showToast(
        res.payable_synced
          ? t('Extra session scheduled and synced to Trainer Pay.', 'تمت جدولة الحصة الإضافية وربطها بمستحقات المدرب.')
          : t('Extra session scheduled.', 'تمت جدولة الحصة الإضافية.'),
        'success',
      );
      discardExtra();
    } catch {
      showToast(t('Could not schedule extra session. Check start/end times.', 'تعذر جدولة الحصة. تحقق من وقت البداية والنهاية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const cancelExtra = async (id: string) => {
    setBusy(true);
    try {
      await opsApi(academy, { action: 'cancel_extra_session', op: crypto.randomUUID(), id });
      await reload();
      onCalendarChange?.();
      showToast(t('Extra session cancelled.', 'تم إلغاء الحصة الإضافية.'), 'success');
    } catch {
      showToast(t('Could not cancel extra session.', 'تعذر إلغاء الحصة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const kindLabel = (k: OpsExtraSession['kind']) =>
    k === 'makeup'
      ? t('Makeup', 'تعويضية')
      : k === 'friendly_match'
        ? t('Match', 'مباراة')
        : k === 'private'
          ? t('Private 1-on-1', 'خاصة')
          : t('Trial', 'تجريبية');

  const scheduledExtras = (ctx?.extraSessions ?? []).filter(s => s.status === 'scheduled' && !s.publication_event_id);

  return (
    <>
      {scheduledExtras.length > 0 && openDrawer === 'extra' && (
        <section className="ao-panel" style={{ display: 'none' }} aria-hidden="true">
          {scheduledExtras.map(es => (
            <button key={es.id} type="button" onClick={() => void cancelExtra(es.id)}>{kindLabel(es.kind)}</button>
          ))}
        </section>
      )}

      {/* Branches & Pitches Drawer */}
      <OwnerDrawer
        open={openDrawer === 'branches'}
        dirty={branchDirty}
        onClose={discardBranches}
        locale={locale}
        title={t('Branches & Pitches', 'الفروع والملاعب')}
        subtitle={t('Add locations and pitches/courts for double-booking protection.', 'أضف الفروع والملاعب لمنع تعارض الحجوزات.')}
      >
        <div style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'grid', gap: 10 }}>
            <strong style={{ fontSize: 13 }}>{t('Branches', 'الفروع')} ({ctx?.branches.length ?? 0})</strong>
            <div style={{ display: 'grid', gap: 6 }}>
              {(ctx?.branches ?? []).map(b => (
                <div key={b.id} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                  <strong>{b.name}</strong>
                  {(b.address || b.phone) && (
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                      {[b.address, b.phone].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gap: 8, paddingTop: 6 }}>
              <input className="ao-input" placeholder={t('New branch name (e.g. Maadi Club)', 'اسم فرع جديد (مثال: نادي المعادي)')} value={branchName} onChange={e => setBranchName(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input className="ao-input" placeholder={t('Address (optional)', 'العنوان (اختياري)')} value={branchAddress} onChange={e => setBranchAddress(e.target.value)} />
                <input className="ao-input" placeholder={t('Phone (optional)', 'الهاتف (اختياري)')} value={branchPhone} onChange={e => setBranchPhone(e.target.value)} />
              </div>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !branchName.trim()} onClick={() => void addBranch()}>
                {t('+ Add branch', '+ إضافة فرع')}
              </button>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--ao-border)', margin: 0 }} />

          <div style={{ display: 'grid', gap: 10 }}>
            <strong style={{ fontSize: 13 }}>{t('Pitches, Courts & Pool Lanes', 'الملاعب والصالات')} ({ctx?.facilities.length ?? 0})</strong>
            {(ctx?.facilities ?? []).length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>{t('No pitches added yet.', 'لم تُضف ملاعب بعد.')}</div>
            ) : (
              <div style={{ display: 'grid', gap: 6 }}>
                {(ctx?.facilities ?? []).map(f => (
                  <div key={f.id} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--ao-border)', fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
                    <span><strong>{f.name}</strong> · {f.branch_name}{f.sport ? ` · ${f.sport}` : ''}</span>
                    <span style={{ fontSize: 12, color: 'var(--ao-muted)' }}>{f.capacity} {t('cap', 'لاعب')}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'grid', gap: 8, paddingTop: 6 }}>
              <select className="ao-input" value={effectiveFacBranch} onChange={e => setFacBranch(e.target.value)}>
                {(ctx?.branches ?? []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input className="ao-input" placeholder={t('Pitch name (e.g. Pitch 1, Pool Lane A)', 'اسم الملعب (مثال: ملعب 1، حارة سباحة أ)')} value={facName} onChange={e => setFacName(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                <input className="ao-input" placeholder={t('Sport (e.g. Football)', 'الرياضة')} value={facSport} onChange={e => setFacSport(e.target.value)} />
                <input className="ao-input" type="number" min={1} max={500} value={facCap} onChange={e => setFacCap(e.target.value)} />
              </div>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !effectiveFacBranch || !facName.trim()} onClick={() => void addFacility()}>
                {t('+ Add pitch / court', '+ إضافة ملعب')}
              </button>
            </div>
          </div>
        </div>
      </OwnerDrawer>

      {/* Extra / Makeup Session Drawer */}
      <OwnerDrawer
        open={openDrawer === 'extra'}
        dirty={extraDirty}
        onClose={discardExtra}
        locale={locale}
        title={t('Schedule Extra / Makeup Session', 'جدولة حصة إضافية / تعويضية')}
        subtitle={t('Protected against pitch & coach double-booking.', 'محمية تلقائياً ضد تعارض الملعب والمدرب.')}
      >
        <div style={{ display: 'grid', gap: 12 }}>
          {conflictMsg && (
            <div className="ao-alert" role="alert" style={{ fontSize: 12.5 }}>
              <strong>{t('Double-Booking Blocked', 'تم منع تعارض الحجز')}</strong>
              <div style={{ marginTop: 4 }}>{conflictMsg}</div>
            </div>
          )}
          <label className="ao-field">
            <span>{t('Title', 'العنوان')}</span>
            <input className="ao-input" placeholder={t('e.g. Friday U12 Makeup Session', 'مثال: حصة تعويضية الجمعة تحت 12')} value={exTitle} onChange={e => setExTitle(e.target.value)} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label className="ao-field">
              <span>{t('Type', 'النوع')}</span>
              <select className="ao-input" value={exKind} onChange={e => setExKind(e.target.value as OpsExtraSession['kind'])}>
                <option value="makeup">{t('Makeup session', 'حصة تعويضية')}</option>
                <option value="friendly_match">{t('Friendly match', 'مباراة ودية')}</option>
                <option value="private">{t('Private 1-on-1', 'تدريب خاص')}</option>
                <option value="trial">{t('Trial / Assessment', 'حصة تجريبية')}</option>
              </select>
            </label>
            <label className="ao-field">
              <span>{t('Date', 'التاريخ')}</span>
              <input className="ao-input" type="date" value={exDay} onChange={e => setExDay(e.target.value)} />
            </label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label className="ao-field">
              <span>{t('Start time', 'وقت البداية')}</span>
              <input className="ao-input" type="time" value={exStart} onChange={e => setExStart(e.target.value)} />
            </label>
            <label className="ao-field">
              <span>{t('End time', 'وقت النهاية')}</span>
              <input className="ao-input" type="time" value={exEnd} onChange={e => setExEnd(e.target.value)} />
            </label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label className="ao-field">
              <span>{t('Branch', 'الفرع')}</span>
              <select className="ao-input" value={effectiveExBranch} onChange={e => { setExBranch(e.target.value); setExFacility(''); }}>
                {(ctx?.branches ?? []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <label className="ao-field">
              <span>{t('Pitch / Court (optional)', 'الملعب (اختياري)')}</span>
              <select className="ao-input" value={exFacility} onChange={e => setExFacility(e.target.value)}>
                <option value="">{t('Any / Unassigned', 'أي ملعب')}</option>
                {branchFacilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label className="ao-field">
              <span>{t('Coach (optional)', 'المدرب (اختياري)')}</span>
              <select className="ao-input" value={exTrainer} onChange={e => setExTrainer(e.target.value)}>
                <option value="">{t('None', 'بدون')}</option>
                {(ctx?.trainers ?? []).map(tr => <option key={tr.id} value={tr.id}>{tr.display_name}</option>)}
              </select>
            </label>
            <label className="ao-field">
              <span>{t('Linked Program (for Trainer Pay)', 'البرنامج المرتبط (للرواتب)')}</span>
              <select className="ao-input" value={exProgram} onChange={e => setExProgram(e.target.value)}>
                <option value="">{t('Standalone (not in payroll)', 'مستقلة')}</option>
                {(ctx?.programs ?? []).map(pr => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
              </select>
            </label>
          </div>
          {exTrainer && exProgram && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
              <input type="checkbox" checked={exPayable} onChange={e => setExPayable(e.target.checked)} />
              <span>{t('Count as a payable session in Trainer Pay', 'احتسابها كحصة مدفوعة في مستحقات المدرب')}</span>
            </label>
          )}
          <label className="ao-field">
            <span>{t('Notes (optional)', 'ملاحظات (اختياري)')}</span>
            <input className="ao-input" value={exNotes} onChange={e => setExNotes(e.target.value)} />
          </label>
          <button type="button" className="ao-btn ao-btn--primary" disabled={busy || !effectiveExBranch || !exTitle.trim()} onClick={() => void saveExtraSession()}>
            {busy ? t('Checking conflicts & saving…', 'جارٍ فحص التعارض والحفظ…') : t('Schedule extra session', 'جدولة الحصة الإضافية')}
          </button>
        </div>
      </OwnerDrawer>
    </>
  );
}
