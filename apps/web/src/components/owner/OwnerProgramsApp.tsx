'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type {
  ProgramContext,
  ProgramDefinition,
  ProgramReviewReceipt,
  ProgramRule,
} from '@/lib/programs';
import OwnerDrawer from './OwnerDrawer';
import OwnerProgramSquadModal, { type SquadProgram } from './OwnerProgramSquadModal';

type ProgramsListPayload = {
  context: ProgramContext;
  items: SquadProgram[];
  more: boolean;
};

type PreviewPayload = {
  total: number;
  windows: number;
  receipt: ProgramReviewReceipt;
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
  const storageKey = `academyos:owner-programs:${subject}:${academy}`;

  const [ctx, setCtx] = useState<ProgramContext | null>(null);
  const [items, setItems] = useState<SquadProgram[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listMode, setListMode] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');
  const [progFilter, setProgFilter] = useState<'all' | 'live' | 'draft' | 'completed'>('all');
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'mixed' | 'male' | 'female'>('all');
  const [ageFilter, setAgeFilter] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<string>('all');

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

  const [pendingOp, setPendingOp] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
      return raw && typeof raw.op === 'string' ? raw.op : null;
    } catch {
      return null;
    }
  });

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

  useEffect(() => {
    let cancelled = false;
    const ac = new AbortController();
    readOwner
      .read<ProgramsListPayload>('owner', '/api/programs', { action: 'list' }, ac.signal)
      .then(data => {
        if (cancelled) return;
        setCtx(data.context);
        setItems(data.items);
        setMore(Boolean(data.more));
        if (data.context?.academy_name) {
          window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: data.context.academy_name }));
        }
        if (data.context?.sport_id) {
          setProgSportId(prev => prev || data.context.sport_id || '');
        }
      })
      .catch(err => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'unavailable');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [academy, readOwner]);

  const reconcile = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      await programsApi({ action: 'reconcile', academy, op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
      readOwner.invalidatePath('/api/programs');
      await load(false, true);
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
    ...(ctx?.sports?.length && progSportId ? { sport_id: progSportId } : {}),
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
      const created = await programsApi<{ id?: string; program?: { id: string; version: number; state: string } }>({
        action: 'create',
        academy,
        definition: buildDef(),
        context: ctx.version,
        op,
        receipt: preview.receipt,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      const createdId = created?.program?.id ?? created?.id;
      let curVersion = created?.program?.version ?? 1;
      let curState = created?.program?.state ?? 'preparing';
      const totalPreparationWindows = preview.windows ?? 60;
      let finalize: boolean = false;
      if (createdId && curState === 'preparing') {
        try {
          for (let i = 0; i <= totalPreparationWindows && curState === 'preparing'; i++) {
            const stepRes = await programsApi<{ program?: { version: number; state: string; completed?: number; windows?: number }; version?: number; state?: string; completed?: number; windows?: number }>({
              action: 'step',
              academy,
              program: createdId,
              version: curVersion,
              step: finalize ? 'finalize' : 'prepare',
            });
            const progress: {windows?:number;completed?:number} = stepRes.program ?? stepRes;
            finalize = progress.windows !== undefined && progress.completed === progress.windows;
            curVersion = stepRes?.program?.version ?? stepRes?.version ?? curVersion + 1;
            curState = stepRes?.program?.state ?? stepRes?.state ?? 'unknown';
          }
        } catch {
          // Non-fatal: user can still inspect inside the Squad Command Modal.
        }
      }
      setCreateOpen(false);
      setCreateStep(1);
      setProgName('');
      setPreview(null);
      if (curState !== 'ready') showToast(t('Draft saved. Check the schedule before publishing.', 'تم حفظ المسودة. راجع الجدول قبل النشر.'), 'error');
      else showToast(t('Program created and schedule ready.', 'تم إنشاء البرنامج وتجهيز جدوله.'), 'success');
      readOwner.invalidatePath('/api/programs');
      await load(false, true);
      if (createdId) {
        setSelectedId(createdId);
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'quota_exceeded'].includes(code)) {
        sessionStorage.removeItem(storageKey);
        setPendingOp(null);
        showToast(
          code === 'denied'
            ? t('Program limit reached or access denied. Archive an old program or check Academy plan.', 'تم الوصول للحد الأقصى للبرامج أو الوصول غير متاح. أرشف برنامجاً قديماً أو راجع خطة الأكاديمية.')
            : t('Check program dates, schedule rules, and name.', 'تحقق من تواريخ البرنامج وقواعد الجدول والاسم.'),
          'error',
        );
      } else {
        showToast(t('Program creation did not confirm — check original operation.', 'لم يتأكد إنشاء البرنامج — تحقق من العملية الأصلية.'), 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const addRule = () => {
    const day = Number(ruleDay);
    if (rules.some(r => r.day === day) || ruleEnd <= ruleStart) return;
    setRules(prev => [...prev, { day, start: ruleStart, end: ruleEnd }].sort((a, b) => a.day - b.day));
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const businessStatus = (p: SquadProgram): 'archived' | 'completed' | 'live' | 'draft' => {
    if (p.archived_at || p.active === false) return 'archived';
    if (p.definition.to < todayIso) return 'completed';
    if ((p.published_count ?? 0) > 0) return 'live';
    return 'draft';
  };
  const statusMeta = (st: 'archived' | 'completed' | 'live' | 'draft') =>
    st === 'live'
      ? { tone: 'ok', label: t('Live', 'مباشر') }
      : st === 'completed'
        ? { tone: 'neutral', label: t('Completed', 'مكتمل') }
        : st === 'archived'
          ? { tone: 'neutral', label: t('Archived', 'مؤرشف') }
          : { tone: 'warn', label: t('Draft', 'مسودة') };

  const formatRulesSummary = (rList: ProgramRule[]) => {
    if (!rList || rList.length === 0) return t('No weekly schedule', 'لا يوجد جدول أسبوعي');
    const days = rList.map(r => dayNames[r.day] ?? '').filter(Boolean).join(ar ? '، ' : ', ');
    const first = rList[0];
    return `${days} · ${first.start}–${first.end}`;
  };

  const selected = selectedId ? items.find(p => p.id === selectedId) ?? null : null;
  const activeModeItems = items.filter(p => (listMode === 'archived' ? businessStatus(p) === 'archived' : businessStatus(p) !== 'archived'));
  const liveCount = items.filter(i => businessStatus(i) === 'live').length;
  const draftCount = items.filter(i => businessStatus(i) === 'draft').length;
  const completedCount = items.filter(i => businessStatus(i) === 'completed').length;
  const archivedCount = items.filter(i => businessStatus(i) === 'archived').length;
  const q = search.trim().toLowerCase();
  const parsedAge = /^\d+$/.test(ageFilter.trim()) ? Number(ageFilter.trim()) : null;
  const visibleItems = activeModeItems.filter(p => {
    const st = businessStatus(p);
    if (
      q &&
      !`${p.definition.name} ${p.sport_name ?? ''} ${p.sport_name_ar ?? ''} ${p.coach_name ?? ''} ${p.branch_name ?? ''} ${st}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    if (listMode === 'active') {
      if (progFilter === 'live' && st !== 'live') return false;
      if (progFilter === 'draft' && st !== 'draft') return false;
      if (progFilter === 'completed' && st !== 'completed') return false;
    }
    if (sportFilter !== 'all' && p.sport_id !== sportFilter) return false;
    if (genderFilter !== 'all' && (p.gender_group ?? 'mixed') !== genderFilter) return false;
    if (levelFilter !== 'all' && (p.skill_level ?? 'all') !== levelFilter) return false;
    if (parsedAge !== null) {
      const min = p.age_min ?? null;
      const max = p.age_max ?? null;
      if (min === null && max === null) return false;
      if (min !== null && parsedAge < min) return false;
      if (max !== null && parsedAge > max) return false;
    }
    return true;
  });

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{ctx?.branch_name ?? t('Training programs', 'برامج التدريب')}</span>
          <h1 className="ao-title">{t('Programs', 'البرامج')}</h1>
          <p className="ao-subtitle">
            {t('Click any squad card to manage its coach, players, sessions and publishing in one place.', 'اضغط على أي بطاقة فريق لإدارة المدرب واللاعبين والحصص والنشر من مكان واحد.')}
          </p>
        </div>
        <div className="ao-actions">
          <button type="button" className="ao-btn" disabled={loading} onClick={() => { readOwner.invalidatePath('/api/programs'); void load(false, true); }}>
            {t('Refresh', 'تحديث')}
          </button>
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
          <span className="ao-kpi-lbl">{t('Active programs', 'البرامج النشطة')}</span>
          <div className="ao-kpi-val"><bdi>{items.length - archivedCount}</bdi></div>
          <span className="ao-kpi-sub">{ctx?.branch_name ?? '—'}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Live', 'مباشر')}</span>
          <div className="ao-kpi-val"><bdi>{liveCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Published to families', 'منشورة للأسر')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Drafts', 'مسودات')}</span>
          <div className="ao-kpi-val"><bdi>{draftCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Ready to staff & publish', 'جاهزة للتعيين والنشر')}</span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Archived', 'مؤرشف')}</span>
          <div className="ao-kpi-val"><bdi>{archivedCount}</bdi></div>
          <span className="ao-kpi-sub">{t('History preserved', 'السجل محفوظ')}</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading programs…', 'جارٍ تحميل البرامج…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="ao-tabs" role="tablist">
                <button type="button" role="tab" className="ao-tab" aria-selected={listMode === 'active'} onClick={() => setListMode('active')}>
                  {t('Active', 'نشط')} ({items.length - archivedCount})
                </button>
                <button type="button" role="tab" className="ao-tab" aria-selected={listMode === 'archived'} onClick={() => setListMode('archived')}>
                  {t('Archived', 'مؤرشف')} ({archivedCount})
                </button>
              </div>
              {listMode === 'active' && (
                <div className="ao-filters" role="group" aria-label={t('Filter programs', 'تصفية البرامج')}>
                  {([
                    ['all', `${t('All', 'الكل')} (${items.length - archivedCount})`],
                    ['live', `${t('Live', 'مباشر')} (${liveCount})`],
                    ['draft', `${t('Draft', 'مسودة')} (${draftCount})`],
                    ['completed', `${t('Completed', 'مكتمل')} (${completedCount})`],
                  ] as const).map(([k, lbl]) => (
                    <button key={k} type="button" className="ao-fpill" aria-pressed={progFilter === k} onClick={() => setProgFilter(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              type="search"
              className="ao-input"
              style={{ width: 260 }}
              placeholder={t('Instant search program, coach, sport…', 'بحث فوري بالبرنامج أو المدرب أو الرياضة…')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Group / Sport / Age / Gender / Level filter bar */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '0 16px 12px', alignItems: 'center' }}>
            {ctx?.sports && ctx.sports.length > 0 && (
              <select className="ao-select" style={{ width: 'auto', minWidth: 130, fontSize: 12.5, padding: '5px 10px' }} value={sportFilter} onChange={e => setSportFilter(e.target.value)}>
                <option value="all">{t('All sports', 'كل الرياضات')}</option>
                {ctx.sports.map(sp => (
                  <option key={sp.id} value={sp.id}>{ar ? sp.label_ar : sp.label_en}</option>
                ))}
              </select>
            )}
            <select className="ao-select" style={{ width: 'auto', minWidth: 125, fontSize: 12.5, padding: '5px 10px' }} value={genderFilter} onChange={e => setGenderFilter(e.target.value as typeof genderFilter)}>
              <option value="all">{t('All groups', 'كل الفئات')}</option>
              <option value="mixed">{t('Mixed', 'مختلط')}</option>
              <option value="male">{t('Boys', 'بنين')}</option>
              <option value="female">{t('Girls', 'بنات')}</option>
            </select>
            <input
              type="text"
              className="ao-input"
              style={{ width: 115, fontSize: 12.5, padding: '5px 10px' }}
              placeholder={t('Age (e.g. 7)', 'العمر (7)')}
              value={ageFilter}
              onChange={e => setAgeFilter(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
            />
            <select className="ao-select" style={{ width: 'auto', minWidth: 130, fontSize: 12.5, padding: '5px 10px' }} value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
              <option value="all">{t('All levels', 'كل المستويات')}</option>
              <option value="beginner">{t('Beginner', 'مبتدئ')}</option>
              <option value="intermediate">{t('Intermediate', 'متوسط')}</option>
              <option value="advanced">{t('Advanced', 'متقدم')}</option>
              <option value="competitive">{t('Competitive', 'تنافسي')}</option>
            </select>
            {(sportFilter !== 'all' || genderFilter !== 'all' || ageFilter !== '' || levelFilter !== 'all') && (
              <button
                type="button"
                className="ao-btn ao-btn--ghost ao-btn--sm"
                onClick={() => { setSportFilter('all'); setGenderFilter('all'); setAgeFilter(''); setLevelFilter('all'); }}
              >
                {t('Reset filters', 'إعادة التصفية')}
              </button>
            )}
          </div>

          {visibleItems.length === 0 ? (
            <div className="ao-empty">{t('No training programs match this filter.', 'لا توجد برامج تدريبية مطابقة للتصفية.')}</div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                gap: 14,
                padding: 16,
              }}
            >
              {visibleItems.map(p => {
                const st = statusMeta(businessStatus(p));
                const cap = Math.max(p.capacity ?? 18, 1);
                const enrolled = p.roster_count ?? 0;
                const fillPct = Math.min(100, Math.round((enrolled / cap) * 100));
                const sportLabel = ar ? (p.sport_name_ar ?? p.sport_name) : p.sport_name;
                const branchLabel = p.branch_name ?? ctx?.branch_name;
                const ended = p.definition.to < todayIso;
                return (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(p.id)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(p.id);
                      }
                    }}
                    style={{
                      border: '1px solid var(--ao-border)',
                      borderRadius: 16,
                      background: 'var(--ao-surface)',
                      padding: 16,
                      display: 'grid',
                      gap: 12,
                      cursor: 'pointer',
                      textAlign: 'start',
                    }}
                  >
                    {/* Top row: Sport + Name + Status */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ minInlineSize: 0 }}>
                        {sportLabel && (
                          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ao-muted)', marginBottom: 3 }}>
                            {sportLabel}{branchLabel ? ` · ${branchLabel}` : ''}
                          </div>
                        )}
                        <div style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--ao-ink)', lineHeight: 1.3 }}>
                          <bdi>{p.definition.name}</bdi>
                        </div>
                      </div>
                      <span className={`ao-pill ao-pill--${st.tone}`} style={{ flexShrink: 0 }}>{st.label}</span>
                    </div>

                    {/* Weekly schedule + Target group badges */}
                    <div style={{ fontSize: 12.5, color: 'var(--ao-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span><bdi>{formatRulesSummary(p.definition.rules)}</bdi></span>
                      {p.gender_group && p.gender_group !== 'mixed' && (
                        <span className="ao-pill ao-pill--info" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                          {p.gender_group === 'male' ? t('Boys', 'بنين') : t('Girls', 'بنات')}
                        </span>
                      )}
                      {(p.age_min != null || p.age_max != null) && (
                        <span className="ao-pill ao-pill--neutral" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                          {t('Age', 'عمر')} <bdi>{p.age_min ?? '?'}–{p.age_max ?? '+'}</bdi>
                        </span>
                      )}
                      {p.skill_level && p.skill_level !== 'all' && (
                        <span className="ao-pill ao-pill--neutral" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                          {({
                            beginner: t('Beginner', 'مبتدئ'),
                            intermediate: t('Intermediate', 'متوسط'),
                            advanced: t('Advanced', 'متقدم'),
                            competitive: t('Competitive', 'تنافسي'),
                          })[p.skill_level] ?? p.skill_level}
                        </span>
                      )}
                    </div>

                    {/* Coach + Roster fill bar */}
                    <div style={{ display: 'grid', gap: 8, padding: '10px 12px', borderRadius: 12, background: 'var(--ao-surface-2)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                        <span style={{ color: 'var(--ao-muted)' }}>{t('Coach', 'المدرب')}</span>
                        {p.coach_name ? (
                          <strong style={{ color: 'var(--ao-ink)' }}><bdi>{p.coach_name}</bdi></strong>
                        ) : (
                          <span style={{ color: '#b45309', fontWeight: 700 }}>{t('Needs coach', 'يحتاج مدرباً')}</span>
                        )}
                      </div>

                      <div style={{ display: 'grid', gap: 5 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12 }}>
                          <span style={{ color: 'var(--ao-muted)' }}>{t('Roster', 'القائمة')}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <strong style={{ color: 'var(--ao-ink)' }}>
                              <bdi>{enrolled} / {cap}</bdi> {t('players', 'لاعب')}
                            </strong>
                            {(p.waitlist_count ?? 0) > 0 && (
                              <span className="ao-pill ao-pill--warn" style={{ fontSize: 10.5, padding: '1px 6px' }}>
                                +{p.waitlist_count} {t('waitlist', 'انتظار')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ height: 6, borderRadius: 99, background: 'var(--ao-border)', overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${fillPct}%`,
                              borderRadius: 99,
                              background: fillPct >= 90 ? '#d97706' : enrolled > 0 ? '#16a34a' : 'transparent',
                              transition: 'width 0.2s ease',
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Footer: Next session / Ended + Live count */}
                    <div
                      style={{
                        borderTop: '1px solid var(--ao-border)',
                        paddingTop: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 12,
                        color: 'var(--ao-muted)',
                      }}
                    >
                      <span>
                        {p.next_session_day ? (
                          <>{t('Next:', 'القادمة:')} <strong style={{ color: 'var(--ao-ink)' }}><bdi>{p.next_session_day}</bdi></strong></>
                        ) : ended ? (
                          <>{t('Ended', 'انتهى')} <bdi>{p.definition.to}</bdi></>
                        ) : (
                          <><bdi>{p.definition.from} → {p.definition.to}</bdi></>
                        )}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span><bdi>{p.published_count ?? 0}/{p.total}</bdi> {t('live', 'منشورة')}</span>
                        <strong style={{ color: 'var(--ao-ink)' }}>{ar ? '←' : '→'}</strong>
                      </span>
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

      {/* WIDE 2-COLUMN SQUAD COMMAND MODAL */}
      {selected && (
        <OwnerProgramSquadModal
          key={selected.id}
          locale={locale}
          academy={academy}
          program={selected}
          branchFallback={ctx?.branch_name}
          onClose={() => setSelectedId(null)}
          onChanged={async () => {
            readOwner.invalidatePath('/api/programs');
            await load(false, true);
          }}
        />
      )}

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
