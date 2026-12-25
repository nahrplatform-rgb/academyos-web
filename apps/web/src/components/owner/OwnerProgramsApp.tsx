'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type {
  ProgramContext,
  ProgramDate,
  ProgramDefinition,
  ProgramRecord,
  ProgramReviewReceipt,
  ProgramRule,
} from '@/lib/programs';
import OwnerDrawer from './OwnerDrawer';

type ProgramsListPayload = {
  context: ProgramContext;
  items: ProgramRecord[];
  more: boolean;
};

type PreviewPayload = {
  total: number;
  windows: number;
  receipt: ProgramReviewReceipt;
};

type WaitlistEntry = {
  id: string;
  player_id: string;
  player_name: string;
  status: string;
  note: string;
  created_at: string;
};

type WaitlistPayload = {
  program: {
    id: string;
    name: string;
    active: boolean;
    defaultCapacity: number | null;
    notes: string;
    version: number;
  };
  entries: WaitlistEntry[];
  eligiblePlayers: Array<{ id: string; display_name: string }>;
};

type Props = {
  locale: string;
  academy: string;
};

async function programsApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/programs', {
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

export default function OwnerProgramsApp({ locale, academy }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const storageKey = `academyos:owner-programs:${subject}:${academy}`;

  const [ctx, setCtx] = useState<ProgramContext | null>(null);
  const [items, setItems] = useState<ProgramRecord[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedWindow, setSelectedWindow] = useState(0);
  const [selectedDates, setSelectedDates] = useState<ProgramDate[]>([]);
  const [datesLoading, setDatesLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [progFilter, setProgFilter] = useState<'all' | 'ready' | 'preparing' | 'paused'>('all');

  // Create program 2-step drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [progName, setProgName] = useState('');
  const [progFrom, setProgFrom] = useState('');
  const [progTo, setProgTo] = useState('');
  const [progSportId, setProgSportId] = useState('');
  const [ruleDay, setRuleDay] = useState('1');
  const [ruleStart, setRuleStart] = useState('17:00');
  const [ruleEnd, setRuleEnd] = useState('18:30');
  const [rules, setRules] = useState<ProgramRule[]>([{ day: 1, start: '17:00', end: '18:30' }]);
  const [preview, setPreview] = useState<PreviewPayload | null>(null);

  const [pendingOp, setPendingOp] = useState<string | null>(null);

  // Editable program metadata & waiting list
  const [editProgName, setEditProgName] = useState('');
  const [editProgActive, setEditProgActive] = useState(true);
  const [editProgCapacity, setEditProgCapacity] = useState('');
  const [editProgNotes, setEditProgNotes] = useState('');
  const [editProgSaving, setEditProgSaving] = useState(false);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [eligiblePlayers, setEligiblePlayers] = useState<Array<{ id: string; display_name: string }>>([]);
  const [waitlistPlayerId, setWaitlistPlayerId] = useState('');
  const [waitlistNote, setWaitlistNote] = useState('');
  const [waitlistBusy, setWaitlistBusy] = useState(false);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    programsApi<WaitlistPayload>({ action: 'waitlist-list', academy, program: selectedId })
      .then(data => {
        if (!active) return;
        setEditProgName(data.program.name ?? '');
        setEditProgActive(Boolean(data.program.active));
        setEditProgCapacity(data.program.defaultCapacity == null ? '' : String(data.program.defaultCapacity));
        setEditProgNotes(data.program.notes ?? '');
        setWaitlist(Array.isArray(data.entries) ? data.entries : []);
        const elig = Array.isArray(data.eligiblePlayers) ? data.eligiblePlayers : [];
        setEligiblePlayers(elig);
        setWaitlistPlayerId(elig[0]?.id ?? '');
      })
      .catch(err => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'unavailable';
        showToast(t(`Could not load program settings (${msg}).`, `تعذر تحميل إعدادات البرنامج (${msg}).`), 'error');
      });
    return () => {
      active = false;
    };
  }, [academy, selectedId, showToast, t]);

  const saveProgramEdit = async (programId: string) => {
    if (!editProgName.trim()) return;
    const parsedCap = editProgCapacity.trim() === '' ? null : Number(editProgCapacity.trim());
    if (parsedCap !== null && (!Number.isSafeInteger(parsedCap) || parsedCap < 1 || parsedCap > 500)) {
      showToast(t('Capacity must be between 1 and 500.', 'السعة يجب أن تكون بين 1 و 500.'), 'error');
      return;
    }
    setEditProgSaving(true);
    try {
      const updated = await programsApi<{ id: string; name: string; active: boolean; defaultCapacity: number | null; notes: string; version: number }>({
        action: 'update',
        academy,
        op: crypto.randomUUID(),
        program: programId,
        name: editProgName.trim(),
        active: editProgActive,
        default_capacity: parsedCap,
        notes: editProgNotes.trim(),
      });
      setItems(prev =>
        prev.map(p => (p.id === programId ? { ...p, definition: { ...p.definition, name: updated.name }, version: updated.version } : p)),
      );
      showToast(t('Program updated.', 'تم تحديث البرنامج.'), 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unavailable';
      showToast(t(`Could not save program changes (${msg}).`, `تعذر حفظ تعديلات البرنامج (${msg}).`), 'error');
    } finally {
      setEditProgSaving(false);
    }
  };

  const manageWaitlist = async (programId: string, act: 'add' | 'promote' | 'remove', entryId?: string) => {
    if (act === 'add' && !waitlistPlayerId) return;
    setWaitlistBusy(true);
    try {
      const data = await programsApi<WaitlistPayload>({
        action: 'waitlist-manage',
        academy,
        op: crypto.randomUUID(),
        program: programId,
        act,
        player: act === 'add' ? waitlistPlayerId : null,
        entry: act === 'add' ? null : (entryId ?? null),
        note: act === 'add' ? waitlistNote.trim() : '',
      });
      setWaitlist(Array.isArray(data.entries) ? data.entries : []);
      const elig = Array.isArray(data.eligiblePlayers) ? data.eligiblePlayers : [];
      setEligiblePlayers(elig);
      setWaitlistPlayerId(elig[0]?.id ?? '');
      if (act === 'add') setWaitlistNote('');
      showToast(
        act === 'add'
          ? t('Player added to waiting list.', 'تمت إضافة اللاعب لقائمة الانتظار.')
          : act === 'promote'
            ? t('Player promoted from waiting list.', 'تمت ترقية اللاعب من قائمة الانتظار.')
            : t('Player removed from waiting list.', 'تمت إزالة اللاعب من قائمة الانتظار.'),
        'success',
      );
    } catch {
      showToast(t('Could not update waiting list.', 'تعذر تحديث قائمة الانتظار.'), 'error');
    } finally {
      setWaitlistBusy(false);
    }
  };

  const dayNames = ar
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const load = useCallback(async (append = false, forceFresh = false) => {
    if (!append && items.length === 0) setLoading(true);
    setError('');
    try {
      const after = append ? items.at(-1)?.id : undefined;
      const ac = new AbortController();
      const data = await readOwner.read<ProgramsListPayload>(
        'owner',
        '/api/programs',
        { action: 'list', ...(after ? { after } : {}) },
        ac.signal,
        { forceFresh: forceFresh || append },
      );
      setCtx(data.context);
      setItems(prev => (append ? [...prev, ...data.items] : data.items));
      setMore(Boolean(data.more));
      if (data.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: data.context.academy_name }));
      }
      if (data.context?.sport_id && !progSportId) {
        setProgSportId(data.context.sport_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [items, progSportId, readOwner]);

  const inspectProgram = useCallback(async (id: string, win = 0) => {
    setSelectedId(id);
    const existing = items.find(p => p.id === id);
    if (existing) setEditProgName(existing.definition.name);
    setSelectedWindow(win);
    setSelectedDates([]);
    setDatesLoading(true);
    try {
      const ac = new AbortController();
      const res = await readOwner.read<{ dates?: ProgramDate[] }>(
        'owner',
        '/api/programs',
        { action: 'read', program: id, window: win },
        ac.signal,
      );
      setSelectedDates(Array.isArray(res?.dates) ? res.dates : []);
    } catch {
      setSelectedDates([]);
    } finally {
      setDatesLoading(false);
    }
  }, [readOwner]);

  useEffect(() => {
    void load(false);
    try {
      const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
      if (raw && typeof raw.op === 'string') setPendingOp(raw.op);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, storageKey]);

  const reconcile = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      await programsApi({ action: 'reconcile', academy, op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
      await load(false);
    } catch {
      showToast(t('Still checking original operation — do not duplicate.', 'لا يزال التحقق جارياً — لا تكرر العملية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const buildDef = (): ProgramDefinition => ({
    name: progName.trim(),
    from: progFrom,
    to: progTo,
    rules,
    ...(progSportId ? { sport_id: progSportId } : {}),
  });

  const runPreview = async (e: FormEvent) => {
    e.preventDefault();
    if (!ctx || !progName.trim() || !progFrom || !progTo || rules.length === 0) return;
    setBusy(true);
    try {
      const def = buildDef();
      let res = await programsApi<PreviewPayload>({
        action: 'preview',
        academy,
        definition: def,
        context: ctx.version,
        window: 0,
        receipt: null,
      });
      // Chain signed preview receipts through every window for multi-month programs
      const totalWindows = Math.min(Math.max(res.windows ?? 1, 1), 60);
      for (let w = 1; w < totalWindows; w++) {
        res = await programsApi<PreviewPayload>({
          action: 'preview',
          academy,
          definition: def,
          context: ctx.version,
          window: w,
          receipt: res.receipt,
        });
      }
      setPreview(res);
      setCreateStep(2);
    } catch {
      showToast(t('Check program dates and schedule rules.', 'تحقق من تواريخ البرنامج وقواعد الجدول.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async () => {
    if (!ctx || !preview) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await programsApi({
        action: 'create',
        academy,
        definition: buildDef(),
        context: ctx.version,
        op,
        receipt: preview.receipt,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setCreateOpen(false);
      setCreateStep(1);
      setProgName('');
      setPreview(null);
      showToast(t('Program created.', 'تم إنشاء البرنامج.'), 'success');
      await load(false);
    } catch {
      showToast(t('Program creation did not confirm — check original operation.', 'لم يتأكد إنشاء البرنامج — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const runStep = async (program: ProgramRecord, step: 'prepare' | 'pause' | 'resume' | 'finalize') => {
    setBusy(true);
    try {
      await programsApi({ action: 'step', academy, program: program.id, version: program.version, step });
      showToast(t('Program updated.', 'تم تحديث البرنامج.'), 'success');
      await load(false);
    } catch {
      showToast(t('Could not advance program state.', 'تعذر تحديث حالة البرنامج.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const addRule = () => {
    const day = Number(ruleDay);
    if (rules.some(r => r.day === day) || ruleEnd <= ruleStart) return;
    setRules(prev => [...prev, { day, start: ruleStart, end: ruleEnd }].sort((a, b) => a.day - b.day));
  };

  const selected = selectedId ? items.find(p => p.id === selectedId) ?? null : null;
  const readyCount = items.filter(i => i.state === 'ready').length;
  const prepCount = items.filter(i => i.state === 'preparing' || i.state === 'paused').length;
  const pausedCount = items.filter(i => i.state === 'paused').length;
  const q = search.trim().toLowerCase();
  const visibleItems = items.filter(p => {
    if (q && !`${p.definition.name} ${p.sport_name ?? ''} ${p.sport_name_ar ?? ''} ${p.state}`.toLowerCase().includes(q)) return false;
    if (progFilter === 'ready') return p.state === 'ready';
    if (progFilter === 'preparing') return p.state === 'preparing';
    if (progFilter === 'paused') return p.state === 'paused';
    return true;
  });
  const avatarTones = ['emerald', 'indigo', 'sky', 'amber', 'violet'] as const;

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{ctx?.branch_name ?? t('Training programs', 'برامج التدريب')}</span>
          <h1 className="ao-title">{t('Programs', 'البرامج')}</h1>
          <p className="ao-subtitle">
            {t('Create recurring training schedules, plan rosters and publish sessions to families.', 'أنشئ جداول التدريب المتكررة، خطّط القوائم وانشر الحصص للأسر.')}
          </p>
        </div>
        <div className="ao-actions">
          <button type="button" className="ao-btn" disabled={loading} onClick={() => void load(false)}>{t('Refresh', 'تحديث')}</button>
          <button type="button" className="ao-btn ao-btn--primary" disabled={busy || Boolean(pendingOp) || !ctx} onClick={() => { setCreateStep(1); setPreview(null); setCreateOpen(true); }}>
            {t('+ New program', '+ برنامج جديد')}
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
          {error === 'denied' ? t('You do not have permission to manage programs.', 'ليس لديك صلاحية لإدارة البرامج.') : t('Could not load programs right now.', 'تعذر تحميل البرامج الآن.')}
        </div>
      )}

      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Loaded programs', 'البرامج المحمّلة')}</span>
          <div className="ao-kpi-val"><bdi>{items.length}</bdi></div>
          <span className="ao-kpi-sub">{ctx?.branch_name ?? '—'}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Ready', 'جاهز')}</span>
          <div className="ao-kpi-val"><bdi>{readyCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Prepared schedules', 'جداول جاهزة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Preparing / Paused', 'قيد التجهيز')}</span>
          <div className="ao-kpi-val"><bdi>{prepCount}</bdi></div>
          <span className="ao-kpi-sub">{t('In progress', 'قيد العمل')}</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading programs…', 'جارٍ تحميل البرامج…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="ao-filters" role="group" aria-label={t('Filter programs', 'تصفية البرامج')}>
              {([
                ['all', `${t('All', 'الكل')} (${items.length})`],
                ['ready', `${t('Ready', 'جاهز')} (${readyCount})`],
                ['preparing', `${t('Preparing', 'قيد التجهيز')} (${items.filter(i => i.state === 'preparing').length})`],
                ['paused', `${t('Paused', 'متوقف')} (${pausedCount})`],
              ] as const).map(([k, lbl]) => (
                <button key={k} type="button" className="ao-fpill" aria-pressed={progFilter === k} onClick={() => setProgFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="ao-input"
              style={{ width: 240 }}
              placeholder={t('Instant search program or sport…', 'بحث فوري بالبرنامج أو الرياضة…')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {visibleItems.length === 0 ? (
            <div className="ao-empty">{t('No training programs match your search.', 'لا توجد برامج تدريبية مطابقة للبحث.')}</div>
          ) : (
            <div className="ao-list">
              {visibleItems.map((p, idx) => {
                const initials = p.definition.name.trim().slice(0, 2).toUpperCase();
                const tone = avatarTones[idx % avatarTones.length];
                return (
                  <div key={p.id} className="ao-row" style={{ cursor: 'default' }}>
                    <Link
                      href={`${base}/programs/${p.id}`}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minInlineSize: 0, textDecoration: 'none', color: 'inherit' }}
                    >
                      <span className={`ao-avatar ao-avatar--${tone}`} aria-hidden="true">{initials}</span>
                      <div style={{ minInlineSize: 0 }}>
                        <div className="ao-row-title"><bdi>{p.definition.name}</bdi></div>
                        <div className="ao-row-sub">
                          <bdi>{p.definition.from} → {p.definition.to}</bdi> · {p.prepared}/{p.total} {t('sessions', 'حصة')}
                          {p.sport_name ? ` · ${ar ? (p.sport_name_ar ?? p.sport_name) : p.sport_name}` : ''}
                        </div>
                      </div>
                    </Link>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span className={`ao-pill ao-pill--${p.state === 'ready' ? 'ok' : p.state === 'failed' ? 'bad' : 'warn'}`}>
                        {p.state === 'ready' ? t('Schedule ready', 'الجدول جاهز') : p.state}
                      </span>
                      <button type="button" className="ao-btn ao-btn--sm" onClick={() => void inspectProgram(p.id)}>
                        {t('Preview', 'معاينة')}
                      </button>
                      <Link href={`${base}/programs/${p.id}`} className="ao-btn ao-btn--primary ao-btn--sm">
                        {t('Open →', 'فتح ←')}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {more && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void load(true)}>
                {t('Load more programs', 'تحميل المزيد')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* RIGHT DRAWER: INSPECT PROGRAM */}
      <OwnerDrawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        eyebrow={t('Program inspector', 'معاينة البرنامج')}
        title={selected?.definition.name ?? ''}
        subtitle={selected ? `${selected.definition.from} → ${selected.definition.to}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={selected ? (
          <Link href={`${base}/programs/${selected.id}`} className="ao-btn ao-btn--primary" style={{ width: '100%' }}>
            {t('Manage program (Coach, Roster & Publish) →', 'إدارة البرنامج (المدرب، القائمة والنشر) ←')}
          </Link>
        ) : undefined}
      >
        {selected && (
          <>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('State', 'الحالة')}</div><div className="ao-kv-v">{selected.state}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Sessions', 'الحصص')}</div><div className="ao-kv-v"><bdi>{selected.prepared} / {selected.total}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Sport', 'الرياضة')}</div><div className="ao-kv-v">{ar ? (selected.sport_name_ar ?? selected.sport_name ?? '—') : (selected.sport_name ?? '—')}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Timezone', 'المنطقة الزمنية')}</div><div className="ao-kv-v"><bdi>{selected.timezone}</bdi></div></div>
            </div>
            <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>{t('Edit Program', 'تعديل البرنامج')}</strong>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={editProgActive} onChange={e => setEditProgActive(e.target.checked)} />
                  <span>{editProgActive ? t('Active', 'نشط') : t('Paused', 'متوقف مؤقتاً')}</span>
                </label>
              </div>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Program name', 'اسم البرنامج')}</span>
                <input className="ao-input" maxLength={160} value={editProgName} onChange={e => setEditProgName(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Default seat capacity (optional)', 'السعة الافتراضية للمقاعد (اختياري)')}</span>
                <input
                  className="ao-input"
                  type="number"
                  min={1}
                  max={500}
                  value={editProgCapacity}
                  onChange={e => setEditProgCapacity(e.target.value)}
                  placeholder="20"
                />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Notes', 'ملاحظات')}</span>
                <textarea className="ao-input" rows={2} maxLength={500} value={editProgNotes} onChange={e => setEditProgNotes(e.target.value)} />
              </label>
              <button
                type="button"
                className="ao-btn ao-btn--primary ao-btn--sm"
                disabled={editProgSaving || !editProgName.trim()}
                onClick={() => void saveProgramEdit(selected.id)}
              >
                {editProgSaving ? t('Saving…', 'جارٍ الحفظ…') : t('Save program', 'حفظ تعديلات البرنامج')}
              </button>
            </div>

            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>{t('Waiting List', 'قائمة الانتظار')}</strong>
                <span className="ao-pill ao-pill--neutral">{waitlist.length}</span>
              </div>
              {eligiblePlayers.length > 0 && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <select
                    className="ao-input"
                    value={waitlistPlayerId}
                    onChange={e => setWaitlistPlayerId(e.target.value)}
                  >
                    {eligiblePlayers.map(pl => (
                      <option key={pl.id} value={pl.id}>
                        {pl.display_name}
                      </option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="ao-input"
                      style={{ flex: 1 }}
                      maxLength={300}
                      value={waitlistNote}
                      onChange={e => setWaitlistNote(e.target.value)}
                      placeholder={t('Note (optional)', 'ملاحظة (اختياري)')}
                    />
                    <button
                      type="button"
                      className="ao-btn ao-btn--sm"
                      disabled={waitlistBusy || !waitlistPlayerId}
                      onClick={() => void manageWaitlist(selected.id, 'add')}
                    >
                      {t('Add', 'إضافة')}
                    </button>
                  </div>
                </div>
              )}
              {waitlist.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                  {t('No players waiting for this program.', 'لا يوجد لاعبون في قائمة الانتظار لهذا البرنامج.')}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 6 }}>
                  {waitlist.map(w => (
                    <div
                      key={w.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px 8px',
                        borderRadius: 8,
                        border: '1px solid var(--ao-border)',
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <strong>{w.player_name}</strong>
                        {w.note && <div style={{ fontSize: 11, opacity: 0.75 }}>{w.note}</div>}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="ao-btn ao-btn--sm"
                          disabled={waitlistBusy}
                          onClick={() => void manageWaitlist(selected.id, 'promote', w.id)}
                        >
                          {t('Promote', 'ترقية')}
                        </button>
                        <button
                          type="button"
                          className="ao-btn ao-btn--sm"
                          disabled={waitlistBusy}
                          onClick={() => void manageWaitlist(selected.id, 'remove', w.id)}
                        >
                          {t('Remove', 'إزالة')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ao-kv" style={{ display: 'grid', gap: 6 }}>
              <div className="ao-kv-k">{t('Weekly schedule rules', 'قواعد الجدول الأسبوعي')}</div>
              {selected.definition.rules.map(r => (
                <div key={r.day} style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{dayNames[r.day]}</strong>
                  <span><bdi>{r.start} – {r.end}</bdi></span>
                </div>
              ))}
            </div>
            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="ao-kv-k">
                  {t('Scheduled dates', 'التواريخ المجدولة')} · {t('Window', 'النافذة')} <bdi>{selectedWindow + 1}/{Math.max(selected.windows, 1)}</bdi>
                </div>
                {selected.windows > 1 && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="ao-btn ao-btn--sm"
                      disabled={datesLoading || selectedWindow <= 0}
                      onClick={() => void inspectProgram(selected.id, selectedWindow - 1)}
                    >
                      {ar ? '›' : '‹'}
                    </button>
                    <button
                      type="button"
                      className="ao-btn ao-btn--sm"
                      disabled={datesLoading || selectedWindow + 1 >= selected.windows}
                      onClick={() => void inspectProgram(selected.id, selectedWindow + 1)}
                    >
                      {ar ? '‹' : '›'}
                    </button>
                  </div>
                )}
              </div>
              {datesLoading ? (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="ao-skel" style={{ height: 34 }} />
                  <div className="ao-skel" style={{ height: 34 }} />
                </div>
              ) : selectedDates.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>{t('No dates prepared in this window yet.', 'لا توجد تواريخ جاهزة في هذه النافذة بعد.')}</div>
              ) : (
                <div style={{ display: 'grid', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                  {selectedDates.map(d => (
                    <Link
                      key={d.date}
                      href={`${base}/programs/${selected.id}/${d.date}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: 9,
                        border: '1px solid var(--ao-border)',
                        background: 'var(--ao-surface)',
                        textDecoration: 'none',
                        color: 'inherit',
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <strong style={{ textDecoration: d.canceled ? 'line-through' : undefined }}><bdi>{d.date}</bdi></strong>
                        <span style={{ color: 'var(--ao-muted)', marginInlineStart: 8 }}><bdi>{d.start}–{d.end}</bdi></span>
                      </div>
                      <span className={`ao-pill ${d.canceled ? 'ao-pill--bad' : 'ao-pill--info'}`}>
                        {d.canceled ? t('Cancelled', 'ملغى') : t('Inspect →', 'معاينة ←')}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {selected.state !== 'ready' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {selected.state === 'preparing' && (
                  <>
                    <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void runStep(selected, 'prepare')}>{t('Prepare next window', 'تجهيز النافذة التالية')}</button>
                    <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void runStep(selected, 'pause')}>{t('Pause', 'إيقاف مؤقت')}</button>
                  </>
                )}
                {selected.state === 'paused' && (
                  <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void runStep(selected, 'resume')}>{t('Resume', 'استئناف')}</button>
                )}
                <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void runStep(selected, 'finalize')}>{t('Finalize', 'إنهاء التجهيز')}</button>
              </div>
            )}
          </>
        )}
      </OwnerDrawer>

      {/* RIGHT DRAWER: 2-STEP CREATE PROGRAM */}
      <OwnerDrawer
        open={createOpen}
        onClose={() => { if (!busy) setCreateOpen(false); }}
        eyebrow={createStep === 1 ? t('Step 1 of 2 · Schedule definition', 'الخطوة 1 من 2 · تعريف الجدول') : t('Step 2 of 2 · Confirm preview', 'الخطوة 2 من 2 · تأكيد المعاينة')}
        title={t('New training program', 'برنامج تدريبي جديد')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          createStep === 1 ? (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" onClick={() => setCreateOpen(false)}>{t('Cancel', 'إلغاء')}</button>
              <button type="submit" form="ao-program-form" className="ao-btn ao-btn--primary" disabled={busy}>{t('Preview schedule →', 'معاينة الجدول ←')}</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" disabled={busy} onClick={() => setCreateStep(1)}>{t('← Edit', '→ تعديل')}</button>
              <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void submitCreate()}>{t('Confirm & create', 'تأكيد وإنشاء')}</button>
            </div>
          )
        }
      >
        {createStep === 1 ? (
          <form id="ao-program-form" onSubmit={e => void runPreview(e)} style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Program name', 'اسم البرنامج')}
              <input className="ao-input" required maxLength={160} value={progName} onChange={e => setProgName(e.target.value)} placeholder="U14 Winter Football" />
            </label>
            {ctx?.sports && ctx.sports.length > 0 && (
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                {t('Sport', 'الرياضة')}
                <select className="ao-select" value={progSportId} onChange={e => setProgSportId(e.target.value)}>
                  {ctx.sports.map(sp => <option key={sp.id} value={sp.id}>{ar ? sp.label_ar : sp.label_en}</option>)}
                </select>
              </label>
            )}
            <div className="ao-kv-grid">
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                {t('Start date', 'تاريخ البداية')}
                <input className="ao-input" type="date" required value={progFrom} onChange={e => setProgFrom(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
                {t('End date', 'تاريخ النهاية')}
                <input className="ao-input" type="date" required value={progTo} onChange={e => setProgTo(e.target.value)} />
              </label>
            </div>
            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div className="ao-kv-k">{t('Weekly days', 'الأيام الأسبوعية')}</div>
              {rules.map(r => (
                <div key={r.day} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                  <span>{dayNames[r.day]} · <bdi>{r.start}–{r.end}</bdi></span>
                  {rules.length > 1 && <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setRules(prev => prev.filter(x => x.day !== r.day))}>×</button>}
                </div>
              ))}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 6 }}>
                <select className="ao-select" value={ruleDay} onChange={e => setRuleDay(e.target.value)}>
                  {dayNames.map((d, i) => <option key={i} value={i}>{d}</option>)}
                </select>
                <input className="ao-input" type="time" value={ruleStart} onChange={e => setRuleStart(e.target.value)} />
                <input className="ao-input" type="time" value={ruleEnd} onChange={e => setRuleEnd(e.target.value)} />
                <button type="button" className="ao-btn ao-btn--sm" onClick={addRule}>+</button>
              </div>
            </div>
          </form>
        ) : preview && (
          <div className="ao-kv-grid">
            <div className="ao-kv"><div className="ao-kv-k">{t('Program', 'البرنامج')}</div><div className="ao-kv-v"><bdi>{progName.trim()}</bdi></div></div>
            <div className="ao-kv"><div className="ao-kv-k">{t('Generated sessions', 'الحصص المولّدة')}</div><div className="ao-kv-v"><bdi>{preview.total}</bdi></div></div>
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
