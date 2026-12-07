"use client";
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { ownerNavigation } from './owner-navigation';
import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { UserButton, useUser } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { Button, Input, Select } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import { ownerTodayTaskReturn, useOwnerTodayTaskSource } from '@/lib/owner-session-navigation';
import {
  programDefinition,
  proposedProgramCount,
  ProgramInputError,
  type ProgramReviewReceipt,
  type ProgramContext,
  type ProgramDate,
  type ProgramDefinition,
  type ProgramRecord,
} from '@/lib/programs';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
type Stage = 'directory' | 'form' | 'preview' | 'review' | 'operation' | 'detail' | 'unknown';
type AgendaRow = {
  scheduled_date?: string;
  canceled?: boolean;
  window: number;
  date: string;
  program_id: string;
  name: string;
  start: string;
  end: string;
  timezone: string;
};
type Recovery = { kind: 'create' | 'step'; id: string };
class Failure extends Error { constructor(public code: string) { super(code); } }
const empty: ProgramDefinition = { name: '', from: '', to: '', rules: [] };

export default function ProgramWorkspace(props: { locale: string; academy: string; initialProgram?: string }) {
  const workspaceSubject = useWorkspaceSubject();
  const session = useUser();
  const subject = workspaceSubject ?? (session.isLoaded ? session.user?.id ?? null : null);
  const ar = props.locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const nextLocale = ar ? 'en' : 'ar';
  const title = t('Training', 'التدريب');
  const langHref = `/${nextLocale}/workspace/${props.academy}/programs${props.initialProgram ? `/${props.initialProgram}` : ''}`;

  if (!subject && !session.isLoaded) {
    return (
      <WorkspaceShell
        role="owner"
        module="training"
        locale={props.locale}
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={langHref}
        navigation={ownerNavigation(props.locale, props.academy, 'training')}
        account={<UserButton />}
      >
        <SkeletonPage variant={props.initialProgram ? 'detail' : 'table'} delayMs={150} label={title} />
      </WorkspaceShell>
    );
  }

  if (!subject) {
    return (
      <WorkspaceShell
        role="owner"
        module="training"
        locale={props.locale}
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={langHref}
        navigation={ownerNavigation(props.locale, props.academy, 'training')}
        account={<UserButton />}
      >
        <section className="journey-card apex-focus-card">
          <p role="alert">{t('Sign in again to continue.', 'سجّل الدخول مجدداً للمتابعة.')}</p>
          <div className="journey-actions">
            <Link className="button primary" prefetch={false} href={`/${props.locale}/sign-in`}>
              {t('Sign in', 'تسجيل الدخول')}
            </Link>
          </div>
        </section>
      </WorkspaceShell>
    );
  }

  return (
    <ProgramJourney
      key={`${subject}:${props.academy}:${props.initialProgram ?? ''}`}
      {...props}
      subject={subject}
    />
  );
}

function ProgramJourney({ locale, academy, subject, initialProgram }: { locale: string; academy: string; subject: string; initialProgram?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const confirm = useConfirmDialog();
  const ar = locale === 'ar';
  const nextLocale = ar ? 'en' : 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const translatedPath =
    pathname && /^\/(en|ar)(?=\/|$)/.test(pathname)
      ? pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${nextLocale}`)
      : `/${nextLocale}/workspace/${academy}/programs${initialProgram ? `/${initialProgram}` : ''}`;

  const todayTaskId = useOwnerTodayTaskSource('program');
  const [stage, setStage] = useState<Stage>('directory');
  const [context, setContext] = useState<ProgramContext | null>(null);
  const [items, setItems] = useState<ProgramRecord[]>([]);
  const [more, setMore] = useState(false);
  const [previewWindows, setPreviewWindows] = useState<ProgramDate[][]>([]);
  const [draft, setDraft] = useState<ProgramDefinition>(empty);
  const [record, setRecord] = useState<ProgramRecord | null>(null);
  const [createCancelled, setCreateCancelled] = useState(false);
  const languageHref = record && (stage === 'detail' || stage === 'operation')
    ? `/${nextLocale}/workspace/${academy}/programs/${record.id}`
    : translatedPath;
  const [rows, setRows] = useState<ProgramDate[]>([]);
  const [windowIndex, setWindowIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [reviewReceipt, setReviewReceipt] = useState<ProgramReviewReceipt | null>(null);
  const [total, setTotal] = useState(0);
  const [windows, setWindows] = useState(0);
  const [directoryMode, setDirectoryMode] = useState<'programs' | 'dates'>('programs');
  const [agenda, setAgenda] = useState<AgendaRow[]>([]);
  const [agendaMore, setAgendaMore] = useState(false);
  const [agendaFrom, setAgendaFrom] = useState('');
  const [agendaDirty, setAgendaDirty] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [auto, setAuto] = useState(false);
  const [pauseRequested, setPauseRequested] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const live = useRef(true);
  const lock = useRef(false);
  const controllers = useRef(new Set<AbortController>());
  const recovery = useRef<Recovery | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const createOpener = useRef<HTMLButtonElement>(null);
  const key = `academyos:programs:${subject}:${academy}`;

  function invalidateWorkspaceReads() {
    readOwner.invalidatePath('/api/programs');
    readOwner.invalidatePath('/api/planning');
    readOwner.invalidatePath('/api/experience');
  }

  function remember(value: Recovery) {
    recovery.current = value;
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  function forget() {
    recovery.current = null;
    try { sessionStorage.removeItem(key); } catch {}
  }

  function fail(e: unknown) {
    if (!live.current) return;
    const code = e instanceof Failure ? e.code : e instanceof ProgramInputError ? 'invalid' : 'unavailable';
    setError(code);
    setAuto(false);
    setPauseRequested(false);
    if (code === 'denied' || code === 'setup_required') {
      setDenied(true);
      setContext(null);
      setItems([]);
      setAgenda([]);
      setRecord(null);
      setRows([]);
      setDraft(empty);
      setReviewed(0);
      setReviewReceipt(null);
      forget();
    }
  }

  async function call<T>(body: Record<string, unknown>): Promise<T> {
    const controller = new AbortController();
    controllers.current.add(controller);
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ ...body, academy }),
      });
      const value = await response.json();
      if (!response.ok) throw new Failure(value.error ?? 'unavailable');
      if (!live.current) throw new Failure('unavailable');
      return value.data as T;
    } finally {
      clearTimeout(timer);
      controllers.current.delete(controller);
    }
  }

  async function directory(after?: string, background = false) {
    if (lock.current) return;
    lock.current = true;
    if (!background) setBusy(true);
    setError('');
    try {
      const data = await call<{ context: ProgramContext; items: ProgramRecord[]; more: boolean }>({ action: 'list', after });
      setContext(data.context);
      setItems(data.items);
      setMore(data.more);
      setDenied(false);
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      if (live.current && !background) setBusy(false);
    }
  }

  async function dateDirectory(from: string, after?: AgendaRow, background = false) {
    if (lock.current) return;
    lock.current = true;
    if (!background) {
      setBusy(true);
      setAgenda([]);
    }
    setError('');
    try {
      const data = await call<{ items: AgendaRow[]; more: boolean }>({
        action: 'dates',
        from,
        after_day: after?.date,
        after_program: after?.program_id,
      });
      setAgenda(data.items);
      setAgendaMore(data.more);
      setAgendaDirty(false);
      setAgendaFrom(from);
      setDirectoryMode('dates');
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      if (live.current && !background) setBusy(false);
    }
  }

  function moveAgenda(days: number) {
    const value = new Date(agendaFrom + 'T00:00:00Z');
    value.setUTCDate(value.getUTCDate() + days);
    void dateDirectory(value.toISOString().slice(0, 10));
  }

  async function openDate(row: AgendaRow) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await call<{ program: ProgramRecord; context: ProgramContext; dates: ProgramDate[] }>({
        action: 'read',
        program: row.program_id,
        window: row.window,
      });
      show(response.program);
      setRows(response.dates);
      setWindowIndex(row.window);
      setContext(response.context);
    } catch (e) {
      setReadFailed(true);
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  function show(p: ProgramRecord, preserveRows = false) {
    setRecord(p);
    if (!preserveRows) setRows([]);
    setReadFailed(false);
    setStage(p.state === 'ready' ? 'detail' : 'operation');
    setAuto(false);
    setPauseRequested(false);
  }

  async function read(p: Pick<ProgramRecord, 'id'>, index = 0, background = false) {
    if (lock.current) return;
    lock.current = true;
    if (!background) {
      setBusy(true);
      setRows([]);
    }
    setError('');
    try {
      const r = await call<{ program: ProgramRecord; context: ProgramContext; dates: ProgramDate[] }>({
        action: 'read',
        program: p.id,
        window: index,
      });
      setContext(r.context);
      show(r.program, background);
      setRows(r.dates);
      setWindowIndex(index);
    } catch (e) {
      setReadFailed(true);
      fail(e);
    } finally {
      lock.current = false;
      if (live.current && !background) setBusy(false);
    }
  }

  async function recover() {
    if (lock.current || !recovery.current) return;
    const original = recovery.current;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (original.kind === 'create') {
        const current = await call<{ context: ProgramContext }>({ action: 'list' });
        setContext(current.context);
        const r = await call<{ program?: ProgramRecord; cancelled?: boolean }>({ action: 'reconcile', op: original.id });
        if (r.program) {
          show(r.program);
          if (r.program.state === 'ready') setReadFailed(true);
          showToast(t('Original program found. Continue from its current state.', 'عُثر على البرنامج الأصلي. تابع من حالته الحالية.'), 'info');
        } else if (r.cancelled) {
          setStage('form');
          setCreateCancelled(true);
          setReviewed(0);
          setReviewReceipt(null);
          setRows([]);
        }
      } else {
        const r = await call<{ program: ProgramRecord; dates: ProgramDate[]; context: ProgramContext }>({
          action: 'read',
          program: original.id,
          window: 0,
        });
        setContext(r.context);
        show(r.program);
        setRows(r.dates);
        setWindowIndex(0);
      }
      forget();
      invalidateWorkspaceReads();
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function refreshDraftContext() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const current = await call<{ context: ProgramContext }>({ action: 'list' });
      setContext(current.context);
      setReviewed(0);
      setReviewReceipt(null);
      setConfirmed(false);
      setRows([]);
      setStage('form');
      showToast(t('Draft retained. Preview the current dates again before saving.', 'احتُفظ بالمسودة. أعد معاينة التواريخ الحالية قبل الحفظ.'), 'info');
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  const refresh = useEffectEvent(() => {
    if (lock.current || stage === 'unknown' || auto) return;
    if (stage === 'directory') {
      if (directoryMode === 'dates') void dateDirectory(agendaFrom, undefined, true);
      else void directory(undefined, true);
    } else if ((stage === 'operation' || stage === 'detail') && record) {
      void read(record, windowIndex, true);
    } else if (stage === 'form' || stage === 'preview' || stage === 'review') {
      void refreshDraftContext();
    }
  });

  useEffect(() => {
    live.current = true;
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
        if (saved && ['create', 'step'].includes(saved.kind) && typeof saved.id === 'string' && uuidPattern.test(saved.id)) {
          recovery.current = saved;
          setStage('unknown');
          setBusy(false);
        } else if (initialProgram) {
          void read({ id: initialProgram });
        } else {
          void directory();
        }
      } catch {
        if (initialProgram) void read({ id: initialProgram });
        else void directory();
      }
    });
    const current = controllers.current;
    const stopResume = listenForVisibleResume(() => { if (live.current) refresh(); });
    return () => {
      mounted = false;
      live.current = false;
      current.forEach(c => c.abort());
      stopResume();
    };
    // Identity/academy key owns private requests and opaque recovery state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (['directory', 'form', 'preview'].includes(stage)) heading.current?.focus();
  }, [stage]);

  function edit(value: Partial<ProgramDefinition>) {
    setDraft(d => ({ ...d, ...value }));
    setReviewed(0);
    setReviewReceipt(null);
    setRows([]);
    setConfirmed(false);
    setError('');
  }

  async function preview(event?: FormEvent) {
    event?.preventDefault();
    if (lock.current || !context) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setConfirmed(false);
    setReviewed(0);
    setReviewReceipt(null);
    setPreviewWindows([]);
    setRows([]);
    try {
      const definition = programDefinition(draft);
      const current = await call<{ context: ProgramContext }>({ action: 'list' });
      if (current.context.version !== context.version || (current.context.sports && !definition.sport_id)) {
        setContext(current.context);
        setError('conflict');
        setStage('form');
        return;
      }
      setContext(current.context);
      setDraft(definition);
      setStage('preview');
      setWindowIndex(0);
      setWindows(0);
      setTotal(0);
      let receipt: ProgramReviewReceipt | null = null;
      let expectedWindows = 1;
      let expectedTotal: number | null = null;
      const checked: ProgramDate[][] = [];
      // Sequential signed receipts bind every bounded window to the same definition/context.
      for (let index = 0; index < expectedWindows; index++) {
        const result: { error?: string; date?: string; dates: ProgramDate[]; total: number; windows: number; receipt: ProgramReviewReceipt } =
          await call({ action: 'preview', definition, context: context.version, window: index, receipt });
        if (result.error) { setError(`invalid_time:${result.date}`); setRows([]); return; }
        if (
          !Number.isSafeInteger(result.total) ||
          result.total < 0 ||
          !Array.isArray(result.dates) ||
          !Number.isSafeInteger(result.windows) ||
          result.windows < 1 ||
          result.receipt?.through !== index ||
          (index > 0 && (result.windows !== expectedWindows || result.total !== expectedTotal))
        ) {
          throw new Failure('unavailable');
        }
        expectedWindows = result.windows;
        expectedTotal = result.total;
        receipt = result.receipt;
        checked.push(result.dates);
        setTotal(result.total);
        setWindows(result.windows);
        setReviewed(index + 1);
        setPreviewWindows([...checked]);
      }
      if (checked.reduce((count, dates) => count + dates.length, 0) !== expectedTotal) throw new Failure('unavailable');
      if (!live.current) return;
      setReviewReceipt(receipt);
      setRows(checked[0] ?? []);
    } catch (e) {
      setReviewReceipt(null);
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  function inspectPreview(index: number) {
    setWindowIndex(index);
    setRows(previewWindows[index] ?? []);
  }

  async function create() {
    if (lock.current || !context || !confirmed || reviewed !== windows || !windows) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const op = crypto.randomUUID();
    remember({ kind: 'create', id: op });
    try {
      const p = await call<ProgramRecord>({
        action: 'create',
        definition: draft,
        context: context.version,
        op,
        receipt: reviewReceipt,
      });
      show(p);
      forget();
      invalidateWorkspaceReads();
      setAuto(true);
    } catch (e) {
      fail(e);
      const code = e instanceof Failure ? e.code : 'unavailable';
      if (!['denied', 'setup_required', 'invalid', 'limited', 'plan_restricted', 'program_limit'].includes(code)) {
        setStage('unknown');
      } else {
        forget();
        if (['limited', 'plan_restricted', 'program_limit'].includes(code)) setStage('review');
      }
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function step(action: 'prepare' | 'pause' | 'resume' | 'finalize') {
    if (lock.current || !record) return;
    lock.current = true;
    setBusy(true);
    setError('');
    remember({ kind: 'step', id: record.id });
    try {
      const p = await call<ProgramRecord>({ action: 'step', program: record.id, version: record.version, step: action });
      setRecord(p);
      forget();
      invalidateWorkspaceReads();
      if (action === 'pause' || p.state !== 'preparing') setPauseRequested(false);
      if (p.state === 'ready') {
        setAuto(false);
        setStage('detail');
        setRows([]);
        setWindowIndex(0);
        setReadFailed(false);
        showToast(t('Draft ready. These saved dates are not published.', 'المسودة جاهزة. هذه التواريخ المحفوظة غير منشورة.'), 'success');
        try {
          const data = await call<{ context: ProgramContext; dates: ProgramDate[] }>({ action: 'read', program: p.id, window: 0 });
          setRows(data.dates);
          setWindowIndex(0);
          setContext(data.context);
        } catch (readError) {
          setReadFailed(true);
          fail(readError);
        }
      } else if (p.state === 'failed' || p.state === 'paused') {
        setAuto(false);
      } else if (action === 'resume') {
        setAuto(true);
      }
    } catch (e) {
      fail(e);
      const code = e instanceof Failure ? e.code : 'unavailable';
      if (!['denied', 'setup_required', 'limited', 'invalid', 'conflict'].includes(code)) setStage('unknown');
      else forget();
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  const pump = useEffectEvent((action: 'prepare' | 'pause' | 'finalize') => { void step(action); });

  useEffect(() => {
    if (busy || denied || stage !== 'operation' || record?.state !== 'preparing' || (!auto && !pauseRequested)) return;
    const action = pauseRequested ? 'pause' : record.completed === record.windows ? 'finalize' : 'prepare';
    const timer = setTimeout(() => pump(action), 750);
    return () => clearTimeout(timer);
  }, [auto, pauseRequested, busy, denied, stage, record]);

  function back() {
    if (busy || stage === 'unknown') return;
    setAuto(false);
    setPauseRequested(false);
    if (stage === 'review') {
      setStage('preview');
      setConfirmed(false);
    } else if (stage === 'preview') {
      setStage('form');
    } else {
      setStage('directory');
      setRecord(null);
      setRows([]);
      if (directoryMode === 'dates') void dateDirectory(agendaFrom);
      else void directory();
      requestAnimationFrame(() => createOpener.current?.focus());
    }
  }

  function navigate(e: MouseEvent<HTMLAnchorElement>) {
    // A separate tab leaves the current draft/operation intact.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (busy || lock.current || stage === 'unknown') return;
    const href = e.currentTarget.getAttribute('href');
    if (!href) return;
    const isLang = e.currentTarget.hasAttribute('hreflang');
    void (async () => {
      if (['form', 'preview', 'review'].includes(stage)) {
        const ok = await confirm({
          title: t('Leave unsaved draft?', 'مغادرة المسودة غير المحفوظة؟'),
          description: t('Your unsaved program draft will be discarded.', 'ستُفقد مسودة البرنامج غير المحفوظة.'),
          confirmLabel: t('Discard & leave', 'تجاهل ومغادرة'),
          cancelLabel: t('Stay', 'البقاء'),
          tone: 'destructive',
        });
        if (!ok) return;
      }
      const target = isLang && typeof window !== 'undefined' && !href.includes('?')
        ? href + window.location.search + window.location.hash
        : href;
      router.push(target);
    })();
  }

  const draftSport = context?.sports?.find(sport => sport.id === draft.sport_id);
  const draftSportLabel = draftSport ? (ar ? draftSport.label_ar : draftSport.label_en) : (ar ? context?.sport_name_ar : context?.sport_name);
  const enabledSports = context?.sports ?? [];
  const sportOptions = enabledSports.map(sport => {
    const label = ar ? sport.label_ar : sport.label_en;
    const hasDuplicate = enabledSports.some(other =>
      other.id !== sport.id &&
      (other.label_en.trim().toLowerCase() === sport.label_en.trim().toLowerCase() ||
        other.label_ar.trim() === sport.label_ar.trim()),
    );
    const qualifier = sport.catalog_key ? t('Sport catalog', 'دليل الرياضات') : t('Original academy sport', 'رياضة الأكاديمية الأصلية');
    return { id: sport.id, label: hasDuplicate ? `${label} (${qualifier})` : label };
  });
  const savedSportLabel = ar ? record?.sport_name_ar : record?.sport_name;
  const days = ar
    ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const date = (value: string) =>
    new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value + 'T12:00:00Z'));

  const errorText: Record<string, string> = {
    denied: t('Access unavailable. Check your account and workspace.', 'الصلاحية غير متاحة. تحقق من حسابك ومساحة العمل.'),
    setup_required: t('Complete initial setup first.', 'أكمل الإعداد الأولي أولاً.'),
    plan_restricted: t('Program creation is paused. Check Academy plan to restore access.', 'إنشاء البرامج متوقف مؤقتًا. راجع خطة الأكاديمية لاستعادة الوصول.'),
    program_limit: t('This academy has reached its program limit. Check Academy plan.', 'بلغت الأكاديمية حد البرامج. راجع خطة الأكاديمية.'),
    limited: t('Request limit reached. Wait, then resume the original program.', 'تم بلوغ حد الطلبات. انتظر ثم استأنف البرنامج الأصلي.'),
    unavailable: stage === 'unknown'
      ? t('Could not confirm the response. Check the original operation.', 'تعذر تأكيد الرد. تحقق من العملية الأصلية.')
      : t('Could not load the current view. Retry this view.', 'تعذر تحميل العرض الحالي. أعد المحاولة لهذا العرض.'),
    conflict: t('The version or context changed. Reload current state and review before continuing.', 'تغير الإصدار أو السياق. أعد تحميل الحالة وراجعها قبل المتابعة.'),
    invalid: t('Check the name, inclusive date range and same-day weekday times.', 'تحقق من الاسم وفترة التواريخ الشاملة وأوقات الأيام في اليوم نفسه.'),
  };

  const displayedError = error.startsWith('invalid_time:')
    ? t(`Invalid or ambiguous local time on ${error.slice(13)}. Change the weekday times.`, `وقت محلي غير موجود أو ملتبس في ${error.slice(13)}. عدّل أوقات أيام الأسبوع.`)
    : errorText[error] ?? error;

  const creationStepper = (activeStep: 1 | 2 | 3) => (
    <div className="apex-setup-stepper" aria-label={t('Program creation steps', 'خطوات إنشاء البرنامج')}>
      <div className="apex-setup-step" data-state={activeStep > 1 ? 'done' : 'active'} aria-current={activeStep === 1 ? 'step' : undefined}>
        <span>{ar ? '١' : '1'}</span>
        <strong>{t('Program details', 'بيانات البرنامج')}</strong>
      </div>
      <div className="apex-setup-step" data-state={activeStep > 2 ? 'done' : activeStep === 2 ? 'active' : 'pending'} aria-current={activeStep === 2 ? 'step' : undefined}>
        <span>{ar ? '٢' : '2'}</span>
        <strong>{t('All dates', 'جميع التواريخ')}</strong>
      </div>
      <div className="apex-setup-step" data-state={activeStep === 3 ? 'active' : 'pending'} aria-current={activeStep === 3 ? 'step' : undefined}>
        <span>{ar ? '٣' : '3'}</span>
        <strong>{t('Confirm draft', 'تأكيد المسودة')}</strong>
      </div>
    </div>
  );

  const stateLabel = (p: ProgramRecord) =>
    p.state === 'ready'
      ? t('Draft ready · Owner only', 'مسودة جاهزة · للمالك فقط')
      : p.state === 'paused'
        ? t('Preparation paused', 'توقف الإعداد مؤقتاً')
        : p.state === 'failed'
          ? t('Preparation stopped', 'توقف الإعداد')
          : t('Preparation incomplete', 'الإعداد غير مكتمل');

  const schedule = (d: ProgramDefinition) => (
    <ul className="program-rule-summary">
      {d.rules.map(r => <li key={r.day}><span>{days[r.day]}</span><bdi dir="ltr">{r.start}–{r.end}</bdi></li>)}
    </ul>
  );

  const table = busy && !rows.length ? (
    <p role="status">{t('Loading dates…', 'جارٍ تحميل التواريخ…')}</p>
  ) : (
    <table className="workspace-table program-dates" aria-busy={busy || undefined}>
      <caption>{t('Dates in this window', 'تواريخ هذه الفترة')} · {rows.length}</caption>
      <thead><tr><th>{t('Date', 'التاريخ')}</th><th>{t('Local time', 'الوقت المحلي')}</th><th>{t('Timezone / UTC', 'المنطقة الزمنية / UTC')}</th></tr></thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.date}>
            <th scope="row">
              {date(r.scheduledDate ?? r.date)}
              {r.scheduledDate && r.scheduledDate !== r.date && <p>{t('Original occurrence:', 'التدريب الأصلي:')} {date(r.date)}</p>}
              {r.canceled && t(' · Canceled', ' · ملغى')}
              {stage === 'detail' && record && (
                <p>
                  <Link
                    prefetch={false}
                    onClick={navigate}
                    href={`/${locale}/workspace/${academy}/programs/${record.id}/${r.date}?from=${r.scheduledDate && r.scheduledDate !== r.date ? r.scheduledDate : new Date(Date.parse(record.definition.from + 'T00:00:00Z') + windowIndex * 28 * 86400000).toISOString().slice(0, 10)}`}
                  >
                    {t('Inspect this date', 'فحص هذا التاريخ')}
                  </Link>
                </p>
              )}
            </th>
            <td><bdi dir="ltr">{r.start}–{r.end}</bdi></td>
            <td>
              <bdi dir="ltr">{record?.timezone ?? context?.timezone}</bdi>
              <details>
                <summary>{t('Exact UTC instants', 'أوقات UTC الدقيقة')}</summary>
                <bdi dir="ltr">{r.utcStart}<br />{r.utcEnd}</bdi>
              </details>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const weeklyTotals = Object.entries(previewWindows.flat().reduce<Record<string, number>>((counts, row) => {
    const start = new Date(row.date + 'T00:00:00Z');
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
    const week = start.toISOString().slice(0, 10);
    counts[week] = (counts[week] ?? 0) + 1;
    return counts;
  }, {}));

  const previewPaging = (
    <div className="program-window">
      <p>{t('Window', 'الفترة')} {windowIndex + 1} / {windows}</p>
      <div className="journey-actions">
        <Button disabled={busy || windowIndex === 0} onClick={() => inspectPreview(windowIndex - 1)}>{t('Previous dates', 'التواريخ السابقة')}</Button>
        <Button disabled={busy || windowIndex + 1 >= windows} onClick={() => inspectPreview(windowIndex + 1)}>{t('Next dates', 'التواريخ التالية')}</Button>
      </div>
    </div>
  );

  const savedPaging = (
    <div className="program-window">
      <p>{t('Window', 'الفترة')} {windowIndex + 1} / {record?.windows}</p>
      <div className="journey-actions">
        <Button disabled={busy || windowIndex === 0} onClick={() => record && void read(record, windowIndex - 1)}>{t('Previous dates', 'التواريخ السابقة')}</Button>
        <Button disabled={busy || windowIndex + 1 >= (record?.windows ?? 0)} onClick={() => record && void read(record, windowIndex + 1)}>{t('Next dates', 'التواريخ التالية')}</Button>
      </div>
    </div>
  );

  const messages = <>{error && <p role="alert" className="journey-error">{displayedError}</p>}</>;
  const todayReturn = todayTaskId && record?.id === todayTaskId ? ownerTodayTaskReturn(locale, academy, 'program', todayTaskId) : null;
  const todayReturnLink = todayReturn && <p><Link prefetch={false} onClick={navigate} href={todayReturn.href}>{todayReturn.label}</Link></p>;
  const selected = ['review', 'operation', 'detail', 'unknown'].includes(stage);

  const detail = denied ? (
    <p role="alert">{errorText.denied}</p>
  ) : (
    <>
      {selected && messages}
      {todayReturnLink}
      {stage === 'unknown' && (
        <section className="journey-card apex-focus-card">
          <h2>{t('Outcome uncertain', 'النتيجة غير مؤكدة')}</h2>
          <p>{t('Check the original operation before another save.', 'تحقق من العملية الأصلية قبل حفظ آخر.')}</p>
          <Button disabled={busy} onClick={() => void recover()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button>
        </section>
      )}
      {stage === 'review' && (
        <section className="journey-card apex-focus-card">
          {creationStepper(3)}
          <h2>{t('Confirm draft program', 'تأكيد مسودة البرنامج')}</h2>
          <p><strong>{draft.name}</strong></p>
          <p>{date(draft.from)} — {date(draft.to)}</p>
          {schedule(draft)}
          <p>{total} {t('dates · all remain Owner-only drafts', 'تواريخ · تبقى مسودات للمالك فقط')}</p>
          <p>{t('Record the program, prepare its dates, then confirm readiness. No assignment, publication or financial effect.', 'سجّل البرنامج وأعدّ تواريخه ثم تحقق من جاهزيته. لا تعيينات أو نشر أو أثر مالي.')}</p>
          <label className="checkbox-row">
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={busy} />
            {t('I reviewed the weekly summary, exceptions and branch timezone.', 'راجعت الملخص الأسبوعي والاستثناءات والمنطقة الزمنية للفرع.')}
          </label>
          <Button className="button" disabled={busy || !confirmed} onClick={() => void create()}>
            {busy ? t('Recording request…', 'جارٍ تسجيل الطلب…') : t('Save draft program', 'حفظ مسودة البرنامج')}
          </Button>
        </section>
      )}
      {stage === 'operation' && record && (
        <section className="program-preparation journey-card apex-focus-card">
          <span className="badge apex-role-badge">{stateLabel(record)}</span>
          <h2>{record.definition.name}</h2>
          <p>{date(record.definition.from)} — {date(record.definition.to)}</p>
          <label htmlFor="program-progress">{record.completed} / {record.windows} {t('windows prepared', 'فترات أُعدّت')}</label>
          <progress id="program-progress" value={record.completed} max={record.windows} />
          <p>{record.prepared} / {record.total} {t('dates prepared', 'تواريخ أُعدّت')}</p>
          <p>{t('The request exists. Only a complete final check makes this draft ready.', 'الطلب موجود. لا تصبح المسودة جاهزة إلا بعد فحص الاكتمال النهائي.')}</p>
          {record.failure === 'invalid_time' && (
            <p role="alert" className="journey-error">
              {t('Invalid or ambiguous local time on', 'وقت محلي غير موجود أو ملتبس في')} {record.failure_date}.{' '}
              {t('This definition cannot complete. Return to Programs to start a separately reviewed definition; this incomplete record is preserved.', 'لا يمكن إكمال هذا التعريف. عد للبرامج لإنشاء تعريف منفصل ومراجع؛ يُحفظ السجل غير المكتمل.')}
            </p>
          )}
          {record.failure === 'preview_changed' && (
            <p role="alert" className="journey-error">
              {t('The generated dates changed after review. This program is not ready. Return to Programs and review a new draft; the incomplete record is preserved.', 'تغيّرت التواريخ الناتجة بعد المراجعة. البرنامج غير جاهز. عد للبرامج وراجع مسودة جديدة؛ يُحفظ السجل غير المكتمل.')}
            </p>
          )}
          <div className="journey-actions">
            {record.state === 'preparing' && (auto || busy || pauseRequested) ? (
              <Button disabled={pauseRequested} onClick={() => { setAuto(false); setPauseRequested(true); }}>
                {pauseRequested ? t('Pausing after current response…', 'جارٍ الإيقاف بعد الرد الحالي…') : t('Pause preparation', 'إيقاف الإعداد مؤقتاً')}
              </Button>
            ) : !['invalid_time', 'preview_changed'].includes(record.failure ?? '') && (
              <Button className="button" disabled={busy} onClick={() => record.state === 'preparing' ? setAuto(true) : void step('resume')}>
                {t('Resume original program', 'استئناف البرنامج الأصلي')}
              </Button>
            )}
            <Button disabled={busy} onClick={() => void read(record)}>{t('Check current progress', 'التحقق من التقدم الحالي')}</Button>
          </div>
        </section>
      )}
      {stage === 'detail' && record && (
        <section className="journey-card apex-planning-card">
          <div className="apex-studio-head">
            <h2>{record.definition.name}</h2>
            <span className="badge apex-role-badge">{stateLabel(record)}</span>
          </div>
          {savedSportLabel && <p>{savedSportLabel}</p>}
          {record.state === 'ready' && (
            <p className="journey-actions">
              <Link prefetch={false} className="button" onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${record.id}/plan`}>
                {t('Plan the program', 'تخطيط البرنامج')}
              </Link>
              <Link prefetch={false} className="button" onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${record.id}/publish`}>
                {t('Publication and withdrawal', 'النشر والسحب')}
              </Link>
            </p>
          )}
          <p>{record.total} {t('saved draft dates', 'تواريخ مسودة محفوظة')}</p>
          <p>{t('Plan the whole program or individual dates privately, then review publication for assigned Trainers.', 'خطط للبرنامج كله أو لكل تاريخ بشكل خاص، ثم راجع النشر للمدربين المخصصين.')}</p>
        </section>
      )}
      {!selected && context && (
        <section className="journey-card apex-planning-card">
          <h3>{t('Program context', 'سياق البرنامج')}</h3>
          <p>{context.academy_name} · {context.branch_name}</p>
          <p>{draftSportLabel}</p>
          <bdi dir="ltr">{context.timezone}</bdi>
          {stage === 'form' && (
            <>
              <h3>{t('Proposed weekly pattern', 'النمط الأسبوعي المقترح')}</h3>
              <p>{draft.name}</p>
              {schedule(draft)}
              <p role="status">{proposedProgramCount(draft) ?? '—'} {t('proposed dates · server preview required', 'تواريخ مقترحة · يلزم فحص الخادم')}</p>
            </>
          )}
          <p>{t('Owner-only drafts; no assignments, publication or financial effect.', 'مسودات للمالك فقط؛ لا تعيينات أو نشر أو أثر مالي.')}</p>
        </section>
      )}
    </>
  );

  const initialLoading = busy && !context && !record && !denied && !error && stage !== 'unknown';

  return (
    <WorkspaceShell
      role="owner"
      module="training"
      locale={locale}
      context={context?.academy_name ?? t('Academy workspace', 'مساحة الأكاديمية')}
      title={t('Training', 'التدريب')}
      homeHref={`/${locale}/workspace`}
      languageHref={languageHref}
      onNavigate={navigate}
      account={<UserButton />}
      navigation={ownerNavigation(locale, academy, 'training')}
    >
      {initialLoading ? (
        <SkeletonPage variant={initialProgram ? 'detail' : 'table'} delayMs={150} label={t('Training programs', 'برامج التدريب')} />
      ) : (
        <WorkspacePanes
          task={selected}
          arabic={ar}
          inspector={detail}
          title={
            stage === 'operation'
              ? t('Draft preparation', 'إعداد المسودة')
              : stage === 'detail'
                ? t('Saved program', 'البرنامج المحفوظ')
                : stage === 'review'
                  ? t('Review draft', 'مراجعة المسودة')
                  : t('Program context', 'سياق البرنامج')
          }
          selected={selected}
          blocked={busy || stage === 'unknown'}
          onBack={back}
          backLabel={stage === 'detail' || stage === 'operation' ? t('Back to programs', 'العودة للبرامج') : undefined}
          selectionKey={stage}
        >
          <header className="task-header apex-studio-head">
            <h1 ref={heading} tabIndex={-1}>
              {stage === 'form' ? t('New training program', 'برنامج تدريب جديد') : stage === 'preview' ? t('Review program summary', 'مراجعة ملخص البرنامج') : t('Training programs', 'برامج التدريب')}
            </h1>
            {stage === 'directory' && (
              <Button disabled={busy} onClick={() => directoryMode === 'dates' ? void dateDirectory(agendaFrom) : void directory()}>
                {t('Refresh view', 'تحديث العرض')}
              </Button>
            )}
          </header>
          <nav className="apex-tabs" aria-label={t('Schedule views', 'طرق عرض الجدول')}>
            <Link href={`/${locale}/workspace/${academy}/calendar`} onClick={navigate}>
              {t('Calendar', 'التقويم')}
            </Link>
            <Link href={`/${locale}/workspace/${academy}/programs`} className="btn primary" aria-current="page" onClick={navigate}>
              {t('Programs', 'البرامج')}
            </Link>
          </nav>
          {!selected && messages}
          {denied ? (
            <p role="alert">{errorText[error] ?? errorText.denied}</p>
          ) : (
            <>
              {stage === 'directory' && (
                <section className="journey-card apex-planning-card" aria-busy={busy || undefined}>
                  <div className="section-heading apex-studio-head">
                    <h2>{t('Draft programs', 'مسودات البرامج')}</h2>
                    <Button
                      ref={createOpener}
                      className="button"
                      disabled={busy || !context || Boolean(error)}
                      onClick={() => {
                        setCreateCancelled(false);
                        setDraft(context?.sports ? { ...empty, sport_id: context.sport_id } : empty);
                        setReviewed(0);
                        setReviewReceipt(null);
                        setRows([]);
                        setRecord(null);
                        setStage('form');
                        setError('');
                      }}
                    >
                      {t('New program', 'برنامج جديد')}
                    </Button>
                  </div>
                  <div className="journey-actions" role="group" aria-label={t('Browse drafts', 'تصفح المسودات')}>
                    <Button variant={directoryMode === 'programs' ? 'primary' : 'default'} disabled={busy} aria-pressed={directoryMode === 'programs'} onClick={() => setDirectoryMode('programs')}>
                      {t('Programs', 'البرامج')}
                    </Button>
                    <Button variant={directoryMode === 'dates' ? 'primary' : 'default'} disabled={busy || !context} aria-pressed={directoryMode === 'dates'} onClick={() => void dateDirectory(agendaFrom || items.map(p => p.definition.from).sort()[0] || new Date().toISOString().slice(0, 10))}>
                      {t('Draft dates', 'تواريخ المسودات')}
                    </Button>
                  </div>
                  {directoryMode === 'dates' ? (
                    <section className="apex-planning-card">
                      <label htmlFor="program-date-window">{t('Date window starts', 'بداية فترة التواريخ')}</label>
                      <Input id="program-date-window" type="date" value={agendaFrom} disabled={busy} onChange={e => { setAgendaFrom(e.target.value); setAgenda([]); setAgendaMore(false); setAgendaDirty(true); }} />
                      <div className="journey-actions">
                        <Button disabled={busy || !agendaFrom} onClick={() => void dateDirectory(agendaFrom)}>{t('Show dates', 'عرض التواريخ')}</Button>
                        <Button disabled={busy || !agendaFrom} onClick={() => moveAgenda(-28)}>{t('Previous window', 'الفترة السابقة')}</Button>
                        <Button disabled={busy || !agendaFrom} onClick={() => moveAgenda(28)}>{t('Next window', 'الفترة التالية')}</Button>
                      </div>
                      {error ? (
                        <p>{t('The date view is unavailable. Retry Show dates.', 'عرض التواريخ غير متاح. أعد عرض التواريخ.')}</p>
                      ) : agendaDirty ? (
                        <p>{t('Choose Show dates to load this window.', 'اختر عرض التواريخ لتحميل هذه الفترة.')}</p>
                      ) : !agenda.length && !busy ? (
                        <p className="notice">{t('No ready draft dates in this window. Incomplete programs remain in Programs.', 'لا توجد تواريخ مسودة جاهزة في هذه الفترة. تبقى البرامج غير المكتملة في البرامج.')}</p>
                      ) : (
                        <table className="workspace-table">
                          <thead><tr><th>{t('Date / time', 'التاريخ / الوقت')}</th><th>{t('Program', 'البرنامج')}</th></tr></thead>
                          <tbody>
                            {agenda.map(r => (
                              <tr key={r.program_id + r.date}>
                                <td>
                                  {date(r.scheduled_date ?? r.date)}
                                  {r.canceled && t(' · Canceled', ' · ملغى')}
                                  <p><bdi dir="ltr">{r.start}–{r.end} · {r.timezone}</bdi></p>
                                </td>
                                <th scope="row">
                                  <Button onClick={() => void openDate(r)}>{r.name}</Button>
                                  <p><span className="badge apex-role-badge">{t('Draft · Owner only', 'مسودة · للمالك فقط')}</span></p>
                                </th>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {agendaMore && <Button disabled={busy} onClick={() => void dateDirectory(agendaFrom, agenda.at(-1))}>{t('More dates in this window', 'تواريخ أخرى في هذه الفترة')}</Button>}
                    </section>
                  ) : (
                    <>
                      {!context && !busy ? (
                        <p>{t('Programs could not be loaded. Retry the current read.', 'تعذر تحميل البرامج. أعد محاولة القراءة الحالية.')}</p>
                      ) : error ? (
                        <p>{t('The program view is unavailable. Retry Refresh view.', 'عرض البرامج غير متاح. أعد تحديث العرض.')}</p>
                      ) : !items.length && !busy ? (
                        <p className="notice">{t('No draft programs yet. Choose a weekly pattern, review every date, then save a private draft.', 'لا توجد مسودات برامج بعد. اختر النمط الأسبوعي وراجع كل تاريخ ثم احفظ مسودة خاصة.')}</p>
                      ) : (
                        <table className="workspace-table">
                          <thead><tr><th>{t('Program', 'البرنامج')}</th><th>{t('Period / dates', 'الفترة / التواريخ')}</th><th>{t('State', 'الحالة')}</th></tr></thead>
                          <tbody>
                            {items.map(p => (
                              <tr key={p.id}>
                                <th scope="row"><Button onClick={() => { show(p); void read(p); }}>{p.definition.name}</Button></th>
                                <td>{date(p.definition.from)} — {date(p.definition.to)}<p>{p.total} {t('dates', 'تواريخ')}</p></td>
                                <td><span className="badge apex-role-badge">{stateLabel(p)}</span><p>{p.completed} / {p.windows}</p></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      <div className="journey-actions">
                        {more && <Button disabled={busy} onClick={() => void directory(items.at(-1)?.id)}>{t('Next programs', 'البرامج التالية')}</Button>}
                        <Button disabled={busy || !context} onClick={() => void directory()}>{t('First page', 'الصفحة الأولى')}</Button>
                      </div>
                    </>
                  )}
                </section>
              )}
              {stage === 'form' && context && (
                <section className="journey-card apex-planning-card">
                  {createCancelled && <p role="status">{t('The original request did not commit and is cancelled. Review before saving again.', 'لم يُحفظ الطلب الأصلي وحُسم إلغاؤه. راجع قبل الحفظ مجدداً.')}</p>}
                  <p className="scope-line"><strong>{context.branch_name} · {draftSportLabel}</strong><bdi dir="ltr">{context.timezone}</bdi></p>
                  <details className="program-mobile-summary">
                    <summary>{t('Program summary', 'ملخص البرنامج')} · {proposedProgramCount(draft) ?? '—'} {t('proposed dates', 'تواريخ مقترحة')}</summary>
                    {schedule(draft)}
                  </details>
                  {creationStepper(1)}
                  <form onSubmit={e => void preview(e)}>
                    <fieldset disabled={busy}>
                      {context.sports && (
                        <>
                          <label htmlFor="program-sport">{t('Sport', 'الرياضة')}</label>
                          <Select id="program-sport" required value={draft.sport_id ?? ''} onChange={e => edit({ sport_id: e.target.value })}>
                            <option value="" disabled>{t('Choose a sport', 'اختر رياضة')}</option>
                            {sportOptions.map(sport => <option key={sport.id} value={sport.id}>{sport.label}</option>)}
                          </Select>
                        </>
                      )}
                      <label htmlFor="program-name">{t('Fictional program name', 'اسم البرنامج الخيالي')}</label>
                      <Input id="program-name" required maxLength={160} value={draft.name} onChange={e => edit({ name: e.target.value })} />
                      <div className="program-form-columns">
                        <div>
                          <label htmlFor="program-from">{t('First date (inclusive)', 'أول تاريخ (شامل)')}</label>
                          <Input id="program-from" type="date" required value={draft.from} onChange={e => edit({ from: e.target.value })} />
                        </div>
                        <div>
                          <label htmlFor="program-to">{t('Last date (inclusive)', 'آخر تاريخ (شامل)')}</label>
                          <Input id="program-to" type="date" required value={draft.to} onChange={e => edit({ to: e.target.value })} />
                        </div>
                      </div>
                      <fieldset>
                        <legend>{t('Weekdays', 'أيام الأسبوع')}</legend>
                        <div className="program-weekdays">
                          {days.map((dayName, i) => (
                            <label key={i} className="checkbox-row">
                              <input
                                type="checkbox"
                                checked={draft.rules.some(r => r.day === i)}
                                onChange={e => edit({
                                  rules: e.target.checked
                                    ? [...draft.rules, { day: i, start: '', end: '' }].sort((a, b) => a.day - b.day)
                                    : draft.rules.filter(r => r.day !== i),
                                })}
                              />
                              {dayName}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <h3>{t('Times for each selected weekday', 'أوقات كل يوم مختار')}</h3>
                      {draft.rules.map(r => (
                        <fieldset className="program-time-row" key={r.day}>
                          <legend>{days[r.day]}</legend>
                          <div className="program-form-columns">
                            <div>
                              <label htmlFor={`program-start-${r.day}`}>{t('Start time', 'وقت البداية')}</label>
                              <Input id={`program-start-${r.day}`} aria-label={`${days[r.day]} ${t('start time', 'وقت البداية')}`} type="time" required value={r.start} onChange={e => edit({ rules: draft.rules.map(x => x.day === r.day ? { ...x, start: e.target.value } : x) })} />
                            </div>
                            <div>
                              <label htmlFor={`program-end-${r.day}`}>{t('End time — same day', 'وقت النهاية — اليوم نفسه')}</label>
                              <Input id={`program-end-${r.day}`} aria-label={`${days[r.day]} ${t('end time', 'وقت النهاية')}`} type="time" required value={r.end} onChange={e => edit({ rules: draft.rules.map(x => x.day === r.day ? { ...x, end: e.target.value } : x) })} />
                            </div>
                          </div>
                        </fieldset>
                      ))}
                      <p className="notice">{t('Choose the full program period. Dates are checked in windows of up to 28 days; this is not the program duration limit.', 'اختر فترة البرنامج كاملة. تُفحص التواريخ في فترات حتى ٢٨ يوماً؛ هذا ليس حداً لمدة البرنامج.')}</p>
                      <div className="journey-actions">
                        <Button className="button" type="submit" disabled={!draft.rules.length}>{t('Preview every date', 'معاينة جميع التواريخ')}</Button>
                        <Button onClick={back}>{t('Back to programs', 'العودة للبرامج')}</Button>
                      </div>
                    </fieldset>
                  </form>
                </section>
              )}
              {(stage === 'preview' || stage === 'review') && (
                <section className="journey-card apex-planning-card">
                  {creationStepper(stage === 'preview' ? 2 : 3)}
                  <h2>{draft.name}</h2>
                  <p>{draftSportLabel}</p>
                  <p>{total} {t('dates in the full period', 'تواريخ في الفترة الكاملة')} · {reviewed} / {windows} {t('windows checked', 'فترات فُحصت')}</p>
                  <bdi dir="ltr">{context?.timezone}</bdi>
                  {stage === 'preview' ? (
                    <>
                      <h3>{t('Weekly pattern', 'النمط الأسبوعي')}</h3>
                      {schedule(draft)}
                      {busy ? (
                        <p role="status">{t('Checking every date…', 'جارٍ فحص كل تاريخ…')} {reviewed}/{windows || '…'}</p>
                      ) : reviewed === windows && reviewReceipt && !error ? (
                        <p className="notice status-ok">{t('Every date passed the system checks. No blocking time exceptions.', 'اجتازت كل التواريخ فحوص النظام. لا استثناءات زمنية مانعة.')}</p>
                      ) : (
                        <>
                          <p role="alert">{t('Checks are incomplete. Resolve the exception or retry before saving.', 'الفحوص غير مكتملة. عالج الاستثناء أو أعد المحاولة قبل الحفظ.')}</p>
                          <Button disabled={busy} onClick={() => void preview()}>{t('Retry all date checks', 'إعادة فحص كل التواريخ')}</Button>
                        </>
                      )}
                      <details>
                        <summary>{t('Weekly date counts', 'عدد التدريبات في كل أسبوع')} · {weeklyTotals.length}</summary>
                        <ul>{weeklyTotals.map(([week, count]) => <li key={week}>{date(week)} · {count} {t('dates', 'تدريبات')}</li>)}</ul>
                      </details>
                      <details>
                        <summary>{t('View every date', 'عرض كل تاريخ')}</summary>
                        {previewPaging}
                        {table}
                      </details>
                    </>
                  ) : table}
                  {stage === 'preview' && (
                    <div className="journey-actions">
                      <Button className="button" disabled={busy || Boolean(error) || !reviewReceipt || !windows || reviewed !== windows} onClick={() => { setStage('review'); setConfirmed(false); }}>
                        {t('Continue to confirmation', 'المتابعة إلى التأكيد')}
                      </Button>
                      <Button disabled={busy} onClick={back}>{t('Edit program details', 'تعديل بيانات البرنامج')}</Button>
                    </div>
                  )}
                </section>
              )}
              {stage === 'operation' && record && (
                <section className="journey-card apex-planning-card">
                  <h2>{record.definition.name}</h2>
                  {savedSportLabel && <p>{savedSportLabel}</p>}
                  <p>{context?.branch_name} · <bdi dir="ltr">{record.timezone}</bdi></p>
                  {schedule(record.definition)}
                  <p>{t('The original definition is retained while dates are prepared. Acknowledgement does not mean ready.', 'يُحفظ التعريف الأصلي أثناء إعداد التواريخ. تأكيد الاستلام لا يعني الجاهزية.')}</p>
                </section>
              )}
              {stage === 'detail' && record && (
                <section className="program-desktop-dates journey-card apex-planning-card">
                  <h2>{record.definition.name}</h2>
                  {savedSportLabel && <p>{savedSportLabel}</p>}
                  {schedule(record.definition)}
                  {readFailed ? (
                    <Button disabled={busy} onClick={() => void read(record, windowIndex)}>{t('Load saved dates', 'تحميل التواريخ المحفوظة')}</Button>
                  ) : (
                    <>
                      {savedPaging}
                      {table}
                    </>
                  )}
                </section>
              )}
            </>
          )}
        </WorkspacePanes>
      )}
    </WorkspaceShell>
  );
}
