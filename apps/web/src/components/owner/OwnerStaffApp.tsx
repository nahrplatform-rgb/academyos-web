'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import OwnerDrawer from './OwnerDrawer';

type Appointment = {
  id: string;
  staff_id?: string;
  recipient: string;
  state: string;
  delivery: string;
  version: number;
  expires_at: string;
  display_name: string;
  branch_id?: string;
  branch_name: string;
  phone?: string;
  specialty?: string;
  active?: boolean;
  gender?: 'male' | 'female' | null;
  sport_id?: string | null;
  sport_name?: string | null;
  sport_name_ar?: string | null;
  permissions_count?: number;
};

type OwnerListPayload = {
  items?: Appointment[];
  more?: boolean;
  branch?: { branch_id: string; branch_name: string };
  branches?: Array<{ id: string; name: string }>;
  sports?: Array<{ id: string; label_en: string; label_ar: string }>;
};

type FilterKey = 'all' | 'active' | 'pending' | 'delivery' | 'ended';

type CoachPermissions = {
  can_record_attendance: boolean;
  can_evaluate_players: boolean;
  can_view_phone_numbers: boolean;
  can_send_group_notices: boolean;
  can_view_reports: boolean;
  can_manage_events: boolean;
  can_invite_players: boolean;
};

type StaffDetails = {
  invitationId: string;
  staffId: string;
  displayName: string;
  phone: string;
  specialty: string;
  bio: string;
  active: boolean;
  gender?: 'male' | 'female' | null;
  sportId?: string | null;
  permissions: CoachPermissions;
};

const DEFAULT_PERMISSIONS: CoachPermissions = {
  can_record_attendance: true,
  can_evaluate_players: true,
  can_view_phone_numbers: false,
  can_send_group_notices: false,
  can_view_reports: false,
  can_manage_events: false,
  can_invite_players: false,
};

const PERMISSION_LABELS: Array<{ key: keyof CoachPermissions; en: string; ar: string }> = [
  { key: 'can_record_attendance', en: 'Record attendance', ar: 'تسجيل الحضور' },
  { key: 'can_evaluate_players', en: 'Evaluate players', ar: 'تقييم اللاعبين' },
  { key: 'can_view_phone_numbers', en: 'See phone numbers', ar: 'رؤية أرقام الهواتف' },
  { key: 'can_send_group_notices', en: 'Send group notices', ar: 'إرسال إشعارات المجموعة' },
  { key: 'can_view_reports', en: 'View reports', ar: 'عرض التقارير' },
  { key: 'can_manage_events', en: 'Manage events', ar: 'إدارة الفعاليات' },
  { key: 'can_invite_players', en: 'Invite players', ar: 'دعوة لاعبين' },
];

type Props = {
  locale: string;
  academy: string;
};

async function trainersApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/trainers', {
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

export default function OwnerStaffApp({ locale, academy }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const storageKey = `academyos:owner-staff:${subject}:${academy}`;

  const [items, setItems] = useState<Appointment[]>([]);
  const [branch, setBranch] = useState<{ branch_id: string; branch_name: string } | null>(null);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [sports, setSports] = useState<Array<{ id: string; label_en: string; label_ar: string }>>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [appointOpen, setAppointOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const [reason, setReason] = useState('');
  const [confirmKind, setConfirmKind] = useState<'end' | 'revoke' | null>(null);
  const [pendingOp, setPendingOp] = useState<string | null>(null);

  // Editable coach profile & granular permissions
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editGender, setEditGender] = useState<'' | 'male' | 'female'>('');
  const [editSportId, setEditSportId] = useState<string>('');
  const [editPerms, setEditPerms] = useState<CoachPermissions>(DEFAULT_PERMISSIONS);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    trainersApi<StaffDetails>({ action: 'staff-details', academy, invitation: selectedId })
      .then(d => {
        if (!active) return;
        setEditName(d.displayName ?? '');
        setEditPhone(d.phone ?? '');
        setEditSpecialty(d.specialty ?? '');
        setEditBio(d.bio ?? '');
        setEditActive(Boolean(d.active));
        setEditGender((d.gender ?? '') as '' | 'male' | 'female');
        setEditSportId(d.sportId ?? '');
        setEditPerms({ ...DEFAULT_PERMISSIONS, ...(d.permissions ?? {}) });
      })
      .catch(err => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'unavailable';
        showToast(t(`Could not load coach details (${msg}).`, `تعذر تحميل بيانات المدرب (${msg}).`), 'error');
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [academy, selectedId, showToast, t]);

  const reactivateTrainer = async (item: { id: string; version: number }) => {
    setBusy(true);
    try {
      await trainersApi({
        action: 'reactivate',
        academy,
        op: crypto.randomUUID(),
        invitation: item.id,
        version: item.version,
        reason: 'Reactivated by owner',
      });
      setEditActive(true);
      await load(false, true);
      showToast(t('Trainer reactivated successfully.', 'تمت إعادة تفعيل المدرب بنجاح.'), 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unavailable';
      showToast(t(`Could not reactivate trainer (${msg}).`, `تعذرت إعادة تفعيل المدرب (${msg}).`), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveCoachProfile = async (invitationId: string) => {
    if (!editName.trim()) return;
    setEditSaving(true);
    try {
      const updated = await trainersApi<StaffDetails>({
        action: 'update-profile',
        academy,
        op: crypto.randomUUID(),
        invitation: invitationId,
        name: editName.trim(),
        phone: editPhone.trim(),
        specialty: editSpecialty.trim(),
        bio: editBio.trim(),
        active: editActive,
        gender: editGender || null,
        sport_id: editSportId || null,
        permissions: editPerms,
      });
      setEditName(updated.displayName);
      setEditPhone(updated.phone);
      setEditSpecialty(updated.specialty);
      setEditBio(updated.bio);
      setEditActive(updated.active);
      setEditGender((updated.gender ?? '') as '' | 'male' | 'female');
      setEditSportId(updated.sportId ?? '');
      setEditPerms({ ...DEFAULT_PERMISSIONS, ...updated.permissions });
      readOwner.invalidatePath('/api/trainers');
      await load(false, true);
      showToast(t('Coach profile and permissions saved.', 'تم حفظ ملف المدرب وصلاحياته.'), 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unavailable';
      showToast(t(`Could not save coach changes (${msg}).`, `تعذر حفظ تعديلات المدرب (${msg}).`), 'error');
    } finally {
      setEditSaving(false);
    }
  };

  const load = useCallback(async (append = false, forceFresh = false) => {
    if (!append && items.length === 0) setLoading(true);
    setError('');
    try {
      const after = append ? items.at(-1)?.id : undefined;
      const ac = new AbortController();
      const data = await readOwner.read<OwnerListPayload>(
        'owner',
        '/api/trainers',
        { action: 'owner-list', ...(after ? { after } : {}) },
        ac.signal,
        { forceFresh: forceFresh || append },
      );
      const next = Array.isArray(data.items) ? data.items : [];
      setItems(prev => (append ? [...prev, ...next] : next));
      setMore(Boolean(data.more));
      if (data.branch) setBranch(data.branch);
      if (Array.isArray(data.branches)) setBranches(data.branches);
      if (Array.isArray(data.sports)) setSports(data.sports);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [items, readOwner]);

  useEffect(() => {
    // Cancel superseded mount work before reading this academy's pending operation.
    const task = window.setTimeout(() => {
      void load(false);
      try {
        const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
        if (stored && typeof stored.op === 'string') setPendingOp(stored.op);
      } catch { /* ignore */ }
    }, 0);
    return () => window.clearTimeout(task);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, storageKey]);

  const reconcile = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      await trainersApi({ action: 'operation', academy, op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
      await load(false);
    } catch {
      showToast(t('Could not reconcile yet — do not submit a duplicate.', 'تعذر التحقق الآن — لا ترسل طلباً مكرراً.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitAppoint = async () => {
    if (!branch) return;
    setBusy(true);
    const op = crypto.randomUUID();
    const invitation = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await trainersApi({
        action: 'appoint',
        academy,
        branch: branch.branch_id,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        invitation,
        op,
        confirmed: true,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setAppointOpen(false);
      setStep(1);
      setName('');
      setEmail('');
      showToast(t('Trainer appointed and invitation queued.', 'تم تعيين المدرب وجدولة الدعوة.'), 'success');
      await load(false);
    } catch {
      showToast(t('Outcome uncertain — check original operation before retrying.', 'النتيجة غير مؤكدة — تحقق من العملية الأصلية قبل إعادة المحاولة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const runLifecycle = async (kind: 'retry' | 'revoke' | 'end', item: Appointment) => {
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await trainersApi({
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
      showToast(t('Trainer status updated.', 'تم تحديث حالة المدرب.'), 'success');
      await load(false);
    } catch {
      showToast(t('Action did not confirm — check original operation.', 'لم يتأكد الإجراء — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const needsDelivery = (i: Appointment) =>
    (i.state === 'pending' || i.state === 'invited') && ['queued', 'failed', 'blocked', 'sending'].includes(i.delivery);
  const isEnded = (i: Appointment) => i.state === 'ended' || i.state === 'revoked' || i.state === 'expired';
  const activeCount = items.filter(i => i.state === 'active' || i.state === 'accepted').length;
  const pendingCount = items.filter(i => i.state === 'pending' || i.state === 'invited').length;
  const deliveryCount = items.filter(needsDelivery).length;
  const endedCount = items.filter(isEnded).length;

  const q = query.trim().toLowerCase();
  const visible = items.filter(i => {
    if (q && !`${i.display_name} ${i.recipient} ${i.branch_name} ${i.phone ?? ''} ${i.specialty ?? ''} ${i.sport_name ?? ''} ${i.sport_name_ar ?? ''}`.toLowerCase().includes(q)) return false;
    if (filter === 'active' && !(i.state === 'active' || i.state === 'accepted')) return false;
    if (filter === 'pending' && !(i.state === 'pending' || i.state === 'invited')) return false;
    if (filter === 'delivery' && !needsDelivery(i)) return false;
    if (filter === 'ended' && !isEnded(i)) return false;
    if (sportFilter !== 'all' && i.sport_id !== sportFilter) return false;
    if (genderFilter !== 'all' && i.gender !== genderFilter) return false;
    if (branchFilter !== 'all' && i.branch_id !== branchFilter) return false;
    return true;
  });

  const selected = selectedId ? items.find(i => i.id === selectedId) ?? null : null;

  const onStep1 = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setStep(2);
  };

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{branch?.branch_name ?? t('Academy staff', 'فريق الأكاديمية')}</span>
          <h1 className="ao-title">{t('Staff & trainers', 'الموظفون والمدربون')}</h1>
          <p className="ao-subtitle">
            {t('Appoint trainers, monitor invitation delivery and manage active coaching access.', 'عيّن المدربين، راقب تسليم الدعوات وأدِر صلاحيات التدريب النشطة.')}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`/${locale}/workspace/${academy}/attendance/scan`} className="ao-btn">
            {t('Coach QR & Check-in', 'حضور وQR المدربين')}
          </Link>
          <button type="button" className="ao-btn" disabled={loading} onClick={() => void load(false, true)}>
            {t('Refresh', 'تحديث')}
          </button>
          <button
            type="button"
            className="ao-btn ao-btn--primary"
            disabled={busy || Boolean(pendingOp) || !branch}
            onClick={() => { setStep(1); setAppointOpen(true); }}
          >
            {t('+ Appoint trainer', '+ تعيين مدرب')}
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
        <div className="ao-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error === 'denied' ? t('You do not have permission to manage staff.', 'ليس لديك صلاحية لإدارة الموظفين.') : t('Could not load staff directory.', 'تعذر تحميل دليل المدربين.')}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {error !== 'denied' && <button type="button" className="ao-btn ao-btn--sm" onClick={() => void load(false, true)}>{t('Try again', 'حاول مجدداً')}</button>}
            <button type="button" className="ao-btn ao-btn--sm" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
          </div>
        </div>
      )}

      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Loaded staff', 'الموظفون المحمّلون')}</span>
          <div className="ao-kpi-val"><bdi>{items.length}</bdi></div>
          <span className="ao-kpi-sub">{branch?.branch_name ?? '—'}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Active trainers', 'المدربون النشطون')}</span>
          <div className="ao-kpi-val"><bdi>{activeCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Verified access', 'صلاحية مفعّلة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Awaiting acceptance', 'بانتظار القبول')}</span>
          <div className="ao-kpi-val"><bdi>{pendingCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Open invitations', 'دعوات مفتوحة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Delivery to review', 'تسليم للمراجعة')}</span>
          <div className="ao-kpi-val"><bdi>{deliveryCount}</bdi></div>
          <span className="ao-kpi-sub">{deliveryCount === 0 ? t('All clear', 'مستقر') : t('Retry available', 'إعادة الإرسال متاحة')}</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading staff directory…', 'جارٍ تحميل دليل المدربين…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar">
            <div className="ao-filters" role="group" aria-label={t('Filter staff', 'تصفية المدربين')}>
              {([
                ['all', `${t('All', 'الكل')} (${items.length})`],
                ['active', `${t('Active', 'نشط')} (${activeCount})`],
                ['pending', `${t('Pending', 'معلّق')} (${pendingCount})`],
                ['delivery', `${t('Delivery', 'التسليم')} (${deliveryCount})`],
                ['ended', `${t('Ended', 'منتهي')} (${endedCount})`],
              ] as [FilterKey, string][]).map(([k, lbl]) => (
                <button key={k} type="button" className="ao-fpill" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="ao-input"
              style={{ width: 230 }}
              placeholder={t('Instant search name, email, phone, specialty…', 'بحث فوري بالاسم أو البريد أو الهاتف أو التخصص…')}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '0 16px 12px', alignItems: 'center' }}>
            {sports.length > 0 && (
              <select className="ao-select" style={{ width: 'auto', minWidth: 130, fontSize: 12.5, padding: '5px 10px' }} value={sportFilter} onChange={e => setSportFilter(e.target.value)}>
                <option value="all">{t('All sports', 'كل الرياضات')}</option>
                {sports.map(sp => (
                  <option key={sp.id} value={sp.id}>{ar ? sp.label_ar : sp.label_en}</option>
                ))}
              </select>
            )}
            <select className="ao-select" style={{ width: 'auto', minWidth: 125, fontSize: 12.5, padding: '5px 10px' }} value={genderFilter} onChange={e => setGenderFilter(e.target.value as typeof genderFilter)}>
              <option value="all">{t('All genders', 'الكل (ذكر/أنثى)')}</option>
              <option value="male">{t('Male', 'ذكر')}</option>
              <option value="female">{t('Female', 'أنثى')}</option>
            </select>
            {branches.length > 1 && (
              <select className="ao-select" style={{ width: 'auto', minWidth: 135, fontSize: 12.5, padding: '5px 10px' }} value={branchFilter} onChange={e => setBranchFilter(e.target.value)}>
                <option value="all">{t('All branches', 'كل الفروع')}</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            {(sportFilter !== 'all' || genderFilter !== 'all' || branchFilter !== 'all') && (
              <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => { setSportFilter('all'); setGenderFilter('all'); setBranchFilter('all'); }}>
                {t('Reset filters', 'إعادة التصفية')}
              </button>
            )}
          </div>

          {visible.length === 0 ? (
            <div className="ao-empty">{t('No trainers match this filter.', 'لا يوجد مدربون مطابقون للتصفية.')}</div>
          ) : (
            <div className="ao-list">
              {visible.map((item, idx) => {
                const initials = item.display_name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'TR';
                const tones = ['indigo', 'emerald', 'sky', 'amber', 'violet'] as const;
                const cleanPhone = (item.phone ?? '').replace(/\D/g, '');
                const canReactivate = item.state === 'ended' || item.state === 'revoked' || item.state === 'expired';
                const canRetry = needsDelivery(item);
                const openDrawer = () => {
                  setConfirmKind(null);
                  setReason('');
                  setEditName(item.display_name);
                  setSelectedId(item.id);
                };
                return (
                  <div
                    key={item.id}
                    className="ao-row"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: 'pointer' }}
                    onClick={openDrawer}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(); } }}
                  >
                    <div className="ao-row-left">
                      <span className={`ao-avatar ao-avatar--${tones[idx % tones.length]}`} aria-hidden="true">{initials}</span>
                      <div>
                        <div className="ao-row-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <bdi>{item.display_name}</bdi>
                          {item.sport_name ? <span className="ao-pill ao-pill--info">{ar ? (item.sport_name_ar ?? item.sport_name) : item.sport_name}</span> : null}
                          {item.gender ? <span className="ao-pill ao-pill--neutral">{item.gender === 'male' ? t('M', 'ذكر') : t('F', 'أنثى')}</span> : null}
                          {item.specialty ? <span className="ao-pill ao-pill--neutral">{item.specialty}</span> : null}
                          <span className={`ao-pill ao-pill--${item.state === 'active' || item.state === 'accepted' ? 'ok' : item.state === 'revoked' || item.state === 'ended' ? 'bad' : 'warn'}`}>
                            {item.state}
                          </span>
                          {canRetry && (
                            <span className="ao-pill ao-pill--neutral">{item.delivery}</span>
                          )}
                        </div>
                        <div className="ao-row-sub">
                          <bdi>{item.recipient}</bdi> · {item.branch_name}
                          {item.phone ? <> · <bdi>{item.phone}</bdi></> : null}
                          {typeof item.permissions_count === 'number' ? <> · {item.permissions_count}/7 {t('permissions', 'صلاحيات')}</> : null}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                      {canReactivate && (
                        <button
                          type="button"
                          className="ao-btn ao-btn--primary ao-btn--sm"
                          disabled={busy}
                          onClick={() => void reactivateTrainer(item)}
                        >
                          {t('Reactivate', 'إعادة تفعيل')}
                        </button>
                      )}
                      {cleanPhone.length >= 8 && (
                        <a
                          href={`https://wa.me/${cleanPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ao-btn ao-btn--sm"
                        >
                          {t('WhatsApp', 'واتساب')}
                        </a>
                      )}
                      {canRetry && (
                        <button
                          type="button"
                          className="ao-btn ao-btn--sm"
                          disabled={busy}
                          onClick={() => void runLifecycle('retry', item)}
                        >
                          {t('Retry', 'إعادة إرسال')}
                        </button>
                      )}
                      <Link
                        href={`/${locale}/workspace/${academy}/trainer-compensation${item.staff_id ? `?staff=${item.staff_id}` : ''}`}
                        className="ao-btn ao-btn--sm"
                      >
                        {t('Pay', 'الرواتب')}
                      </Link>
                      <button type="button" className="ao-btn ao-btn--sm" onClick={openDrawer}>
                        {t('Edit', 'تعديل')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {more && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void load(true)}>
                {t('Load more staff', 'تحميل المزيد')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* RIGHT DRAWER: INSPECT TRAINER */}
      <OwnerDrawer
        open={Boolean(selected)}
        onClose={() => { setConfirmKind(null); setSelectedId(null); }}
        eyebrow={t('Trainer appointment', 'تعيين المدرب')}
        title={selected?.display_name ?? ''}
        subtitle={selected?.recipient}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={selected ? (
          <Link href={`${base}/trainer-compensation`} className="ao-btn ao-btn--primary" style={{ width: '100%' }}>
            {t('Open Trainer Pay & Coverage →', 'فتح مستحقات وتغطية المدرب ←')}
          </Link>
        ) : undefined}
      >
        {selected && (
          <>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{selected.state}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Delivery', 'التسليم')}</div><div className="ao-kv-v">{selected.delivery}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Branch', 'الفرع')}</div><div className="ao-kv-v">{selected.branch_name}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Expires', 'ينتهي في')}</div><div className="ao-kv-v"><bdi>{selected.expires_at ? new Date(selected.expires_at).toLocaleDateString() : '—'}</bdi></div></div>
            </div>

            <div className="ao-kv" style={{ display: 'grid', gap: 10, marginTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>{t('Coach Profile & Permissions', 'ملف المدرب والصلاحيات')}</strong>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={e => setEditActive(e.target.checked)}
                  />
                  <span>{editActive ? t('Active', 'نشط') : t('Inactive', 'غير نشط')}</span>
                </label>
              </div>
              {detailsLoading ? (
                <div style={{ fontSize: 12, opacity: 0.7 }}>{t('Loading coach details…', 'جارٍ تحميل بيانات المدرب…')}</div>
              ) : (
                <>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Display name', 'الاسم')}</span>
                    <input className="ao-input" maxLength={160} value={editName} onChange={e => setEditName(e.target.value)} />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{t('Phone / WhatsApp', 'رقم الهاتف / واتساب')}</span>
                      {editPhone.replace(/\D/g, '').length >= 8 && (
                        <a
                          href={`https://wa.me/${editPhone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ textDecoration: 'underline', fontSize: 11 }}
                        >
                          {t('Open WhatsApp ↗', 'فتح واتساب ↗')}
                        </a>
                      )}
                    </span>
                    <input className="ao-input" maxLength={40} value={editPhone} onChange={e => setEditPhone(e.target.value)} placeholder="+2010..." />
                  </label>
                  <div className="ao-kv-grid">
                    <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                      <span>{t('Gender', 'النوع')}</span>
                      <select className="ao-select" value={editGender} onChange={e => setEditGender(e.target.value as '' | 'male' | 'female')}>
                        <option value="">{t('Not set', 'غير محدد')}</option>
                        <option value="male">{t('Male', 'ذكر')}</option>
                        <option value="female">{t('Female', 'أنثى')}</option>
                      </select>
                    </label>
                    <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                      <span>{t('Primary sport', 'الرياضة الأساسية')}</span>
                      <select className="ao-select" value={editSportId} onChange={e => setEditSportId(e.target.value)}>
                        <option value="">{t('Not set', 'غير محدد')}</option>
                        {sports.map(sp => (
                          <option key={sp.id} value={sp.id}>{ar ? sp.label_ar : sp.label_en}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Specialty', 'التخصص')}</span>
                    <input className="ao-input" maxLength={120} value={editSpecialty} onChange={e => setEditSpecialty(e.target.value)} placeholder={t('e.g. U12 Football, Goalkeepers', 'مثال: كرة قدم تحت 12، حراس مرمى')} />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Notes / Bio', 'نبذة / ملاحظات')}</span>
                    <textarea className="ao-input" rows={2} maxLength={500} value={editBio} onChange={e => setEditBio(e.target.value)} />
                  </label>

                  <div style={{ display: 'grid', gap: 6, marginTop: 4 }}>
                    <div className="ao-kv-k">{t('Permissions', 'الصلاحيات')}</div>
                    {PERMISSION_LABELS.map(p => (
                      <label key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, cursor: 'pointer' }}>
                        <span>{ar ? p.ar : p.en}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(editPerms[p.key])}
                          onChange={e => setEditPerms(prev => ({ ...prev, [p.key]: e.target.checked }))}
                        />
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="ao-btn ao-btn--primary ao-btn--sm"
                    disabled={editSaving || !editName.trim()}
                    onClick={() => void saveCoachProfile(selected.id)}
                  >
                    {editSaving ? t('Saving…', 'جارٍ الحفظ…') : t('Save profile & permissions', 'حفظ الملف والصلاحيات')}
                  </button>
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {(selected.state === 'ended' || selected.state === 'revoked' || selected.state === 'expired') && (
                <button
                  type="button"
                  className="ao-btn ao-btn--primary ao-btn--sm"
                  disabled={busy}
                  onClick={() => void reactivateTrainer(selected)}
                >
                  {t('Reactivate trainer', 'إعادة تفعيل المدرب')}
                </button>
              )}
              {needsDelivery(selected) && (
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
                  {t('End appointment', 'إنهاء التعيين')}
                </button>
              )}
            </div>

            {confirmKind && (
              <div className="ao-alert" style={{ display: 'grid', gap: 10 }}>
                <strong>{confirmKind === 'revoke' ? t('Confirm invitation revocation', 'تأكيد إلغاء الدعوة') : t('Confirm ending appointment', 'تأكيد إنهاء التعيين')}</strong>
                <input
                  className="ao-input"
                  value={reason}
                  maxLength={240}
                  onChange={e => setReason(e.target.value)}
                  placeholder={t('Reason (required)', 'السبب (مطلوب)')}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !reason.trim()} onClick={() => void runLifecycle(confirmKind, selected)}>
                    {t('Confirm', 'تأكيد')}
                  </button>
                  <button type="button" className="ao-btn ao-btn--sm" onClick={() => setConfirmKind(null)}>
                    {t('Cancel', 'إلغاء')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </OwnerDrawer>

      {/* RIGHT DRAWER: 2-STEP APPOINT TRAINER */}
      <OwnerDrawer
        open={appointOpen}
        dirty={!busy && Boolean(name || email)}
        onClose={() => { if (!busy) setAppointOpen(false); }}
        eyebrow={step === 1 ? t('Step 1 of 2 · Trainer details', 'الخطوة 1 من 2 · بيانات المدرب') : t('Step 2 of 2 · Confirm appointment', 'الخطوة 2 من 2 · تأكيد التعيين')}
        title={t('Appoint a trainer', 'تعيين مدرب')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          step === 1 ? (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" onClick={() => setAppointOpen(false)}>{t('Cancel', 'إلغاء')}</button>
              <button type="submit" form="ao-appoint-form" className="ao-btn ao-btn--primary">{t('Review appointment →', 'مراجعة التعيين ←')}</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" disabled={busy} onClick={() => setStep(1)}>{t('← Edit', '→ تعديل')}</button>
              <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void submitAppoint()}>{t('Confirm appointment', 'تأكيد التعيين')}</button>
            </div>
          )
        }
      >
        {step === 1 ? (
          <form id="ao-appoint-form" onSubmit={onStep1} style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Trainer display name', 'اسم المدرب')}
              <input className="ao-input" required maxLength={160} value={name} onChange={e => setName(e.target.value)} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Trainer email', 'البريد الإلكتروني للمدرب')}
              <input className="ao-input" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} />
            </label>
          </form>
        ) : (
          <div className="ao-kv-grid">
            <div className="ao-kv"><div className="ao-kv-k">{t('Name', 'الاسم')}</div><div className="ao-kv-v"><bdi>{name.trim()}</bdi></div></div>
            <div className="ao-kv"><div className="ao-kv-k">{t('Email', 'البريد')}</div><div className="ao-kv-v"><bdi>{email.trim().toLowerCase()}</bdi></div></div>
            <div className="ao-kv"><div className="ao-kv-k">{t('Branch', 'الفرع')}</div><div className="ao-kv-v">{branch?.branch_name ?? '—'}</div></div>
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
