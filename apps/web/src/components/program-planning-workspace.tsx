"use client";
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { ownerNavigation } from './owner-navigation';
import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import { useUser, UserButton } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell, { useWorkspacePresentationLocale } from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { Button, Input, Select } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import type { ProgramProposal, ProgramRule } from '@/lib/program-planning';
import type { ProgramContext, ProgramRecord, ProgramDate } from '@/lib/programs';
import type { PersonChoice } from '@/lib/planning';

type Props = { locale: string; academy: string; program: string };
type Choice = { capacity: string; trainer: PersonChoice | null; players: PersonChoice[] };
type Pending = { op: string; job?: string };
class Failure extends Error { constructor(public code: string) { super(code); } }

const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const arNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const empty: Choice = { capacity: '', trainer: null, players: [] };

export default function ProgramPlanningWorkspace(props: Props) {
  const workspaceSubject = useWorkspaceSubject();
  const session = useUser();
  const subject = workspaceSubject ?? (session.isLoaded ? session.user?.id ?? null : null);
  const ar = props.locale === 'ar';
  const t = (en: string, a: string) => (ar ? a : en);
  const title = t('Training · Program planning', 'التدريب · تخطيط البرنامج');
  const nextLocale = ar ? 'en' : 'ar';

  if (!subject && !session.isLoaded) {
    return (
      <WorkspaceShell
        role="owner"
        module="training"
        locale={props.locale}
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={`/${nextLocale}/workspace/${props.academy}/programs/${props.program}/plan`}
        navigation={ownerNavigation(props.locale, props.academy, 'training')}
        account={<UserButton />}
      >
        <SkeletonPage variant="detail" delayMs={150} label={title} />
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
        languageHref={`/${nextLocale}/workspace/${props.academy}/programs/${props.program}/plan`}
        navigation={ownerNavigation(props.locale, props.academy, 'training')}
        account={<UserButton />}
      >
        <section className="journey-card apex-focus-card">
          <p role="alert">{t('Sign in to continue.', 'سجّل الدخول للمتابعة.')}</p>
          <div className="journey-actions">
            <Link className="button primary" prefetch={false} href={`/${props.locale}/sign-in`}>
              {t('Sign in again', 'تسجيل الدخول')}
            </Link>
          </div>
        </section>
      </WorkspaceShell>
    );
  }

  return (
    <ProgramPlanningJourney
      {...props}
      subject={subject}
      key={`${subject}:${props.academy}:${props.program}`}
    />
  );
}

function ProgramPlanningJourney({ locale: routeLocale, academy, program, subject }: Props & { subject: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const confirm = useConfirmDialog();
  const { locale, switchLanguage } = useWorkspacePresentationLocale(routeLocale);
  const ar = locale === 'ar';
  const nextLocale = ar ? 'en' : 'ar';
  const t = (en: string, a: string) => (ar ? a : en);
  const languageHref =
    pathname && /^\/(en|ar)(?=\/|$)/.test(pathname)
      ? pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${nextLocale}`)
      : `/${nextLocale}/workspace/${academy}/programs/${program}/plan`;

  const [ctx, setCtx] = useState<ProgramContext | null>(null);
  const [record, setRecord] = useState<ProgramRecord | null>(null);
  const [firstDay, setFirstDay] = useState('');
  const [jobs, setJobs] = useState<{ id: string; version: number; state: string }[]>([]);
  const [jobsMore, setJobsMore] = useState(false);
  const [jobsError, setJobsError] = useState(false);
  const [job, setJob] = useState<ProgramProposal | null>(null);
  const [stage, setStage] = useState<'entry' | 'edit' | 'review' | 'unknown'>('entry');
  const [base, setBase] = useState<Choice>(empty);
  const [different, setDifferent] = useState(false);
  const [overrides, setOverrides] = useState<Record<number, Choice>>({});
  const [days, setDays] = useState<number[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [weekday, setWeekday] = useState(0);
  const [kind, setKind] = useState<'player' | 'trainer'>('player');
  const [query, setQuery] = useState('');
  const [choices, setChoices] = useState<PersonChoice[]>([]);
  const [moreChoices, setMoreChoices] = useState(false);
  const [choiceError, setChoiceError] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchFor, setSearchFor] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [recoveryOutcome, setRecoveryOutcome] = useState<'cancelled' | 'committed' | 'recovered' | null>(null);
  const [checkingSavedPreparation, setCheckingSavedPreparation] = useState(false);
  const [denied, setDenied] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [ack, setAck] = useState(false);
  const [selected, setSelected] = useState(false);
  const [pageCursor, setPageCursor] = useState<string | null>(null);
  const [playerCursor, setPlayerCursor] = useState<string | null>(null);
  const [add, setAdd] = useState<PersonChoice[]>([]);
  const [remove, setRemove] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [pausing, setPausing] = useState(false);
  const pause = useRef(false);
  const latestJob = useRef<ProgramProposal | null>(null);
  const targetJob = useRef<string | undefined>(undefined);
  const live = useRef(true);
  const locked = useRef(false);
  const controllers = useRef(new Set<AbortController>());
  const key = `academyos:program-plan:${subject}:${academy}:${program}`;

  function invalidateWorkspaceReads() {
    readOwner.invalidatePath('/api/programs');
    readOwner.invalidatePath('/api/planning');
    readOwner.invalidatePath('/api/experience');
  }

  function remember(p: Pending) {
    setPending(p);
    try { sessionStorage.setItem(key, JSON.stringify(p)); } catch {}
  }

  function forget() {
    setPending(null);
    try { sessionStorage.removeItem(key); } catch {}
  }

  function fail(e: unknown) {
    if (!live.current) return;
    const code = e instanceof Failure ? e.code : 'unavailable';
    setError(code);
    setAck(false);
    if (code === 'denied' || code === 'setup_required') {
      setDenied(true);
      setCtx(null);
      setRecord(null);
      latestJob.current = null;
      setJob(null);
      setJobs([]);
      setChoices([]);
      setBase(empty);
      setOverrides({});
      setAdd([]);
      setRemove([]);
      forget();
    }
  }

  async function call<T>(body: Record<string, unknown>): Promise<T> {
    const c = new AbortController();
    controllers.current.add(c);
    const timer = setTimeout(() => c.abort(), 15000);
    try {
      const r = await fetch('/api/program-planning', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        signal: c.signal,
        body: JSON.stringify({ ...body, academy }),
      });
      const value = await r.json();
      if (!r.ok) throw new Failure(value.error ?? 'unavailable');
      if (!live.current) throw new Failure('unavailable');
      if (value.data?.error) throw new Failure(value.data.error);
      return value.data;
    } finally {
      clearTimeout(timer);
      controllers.current.delete(c);
    }
  }

  async function exclusive(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try { await fn(); } catch (e) { fail(e); } finally {
      locked.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function list(after?: string) {
    try {
      const r = await call<{ items: typeof jobs; more: boolean }>({ action: 'list', program, after });
      setJobs(after ? x => [...x, ...r.items] : r.items);
      setJobsMore(r.more);
      setJobsError(false);
    } catch (e) {
      setJobsError(true);
      if (e instanceof Failure && ['denied', 'setup_required'].includes(e.code)) throw e;
    }
  }

  async function context() {
    const r = await call<{ context: ProgramContext; program: ProgramRecord; dates: ProgramDate[] }>({ action: 'context', program });
    if (r.program.state !== 'ready') throw new Failure('setup_required');
    setCtx(r.context);
    setRecord(r.program);
    setFirstDay(r.dates[0]?.date ?? r.program.definition.from);
    setFrom(r.program.definition.from);
    setTo(r.program.definition.to);
    setDays(r.program.definition.rules.map(x => x.day));
    setWeekday(r.program.definition.rules[0].day);
    setDenied(false);
  }

  async function read(j = targetJob.current ?? job?.job, cursor: string | null = pageCursor, week: number | null = weekday, playerAfter: string | null = playerCursor) {
    if (!j) return;
    if (targetJob.current && targetJob.current !== j) setRecoveryOutcome(null);
    targetJob.current = j;
    setReadFailed(true);
    const r = await call<ProgramProposal>({ action: 'read', job: j, after_day: cursor, weekday: week, after_player: playerAfter });
    if (targetJob.current !== j) return;
    latestJob.current = r;
    setJob(r);
    setWeekday(r.weekday);
    setKind('player');
    setChoices([]);
    setSearched(false);
    setPageCursor(cursor);
    setPlayerCursor(playerAfter);
    setReadFailed(false);
    setDenied(false);
    setAck(false);
    setSelected(true);
    setStage('review');
  }

  async function command(body: Record<string, unknown>, j?: string) {
    setRecoveryOutcome(null);
    const op = crypto.randomUUID();
    remember({ op, job: j });
    try {
      const result = await call<{ job: string; version: number; state: ProgramProposal['state'] }>({ ...body, op });
      forget();
      invalidateWorkspaceReads();
      setStage('review');
      setSelected(true);
      targetJob.current = result.job;
      setJob(current => current?.job === result.job ? { ...current, state: result.state, version: result.version } : current);
      if (body.act === 'activate') {
        showToast(t('All reviewed date changes saved together.', 'حُفظت كل تغييرات التواريخ المراجعة معاً.'), 'success');
      } else if (body.act === 'cancel') {
        showToast(t('Preparation cancelled.', 'أُلغي التجهيز.'), 'info');
      } else if (body.act !== 'prepare') {
        showToast(t('Preparation updated.', 'تُحدّث التجهيز.'), 'success');
      }
      const readingPreparation = body.act === 'prepare';
      if (readingPreparation) setCheckingSavedPreparation(true);
      try {
        await read(result.job, null, body.act === 'players' ? weekday : null);
        await list();
      } catch (e) {
        setReadFailed(true);
        fail(e);
      } finally {
        if (readingPreparation && live.current) setCheckingSavedPreparation(false);
      }
      return result;
    } catch (e) {
      const code = e instanceof Failure ? e.code : 'unavailable';
      if (['invalid', 'denied', 'setup_required', 'limited', 'stale', 'conflict', 'full', 'duplicate', 'overlap', 'trainer_unavailable', 'not_ready', 'empty'].includes(code)) {
        forget();
        fail(e);
      } else {
        setStage('unknown');
        fail(e);
      }
      return null;
    }
  }

  async function checkAll(initial: ProgramProposal) {
    pause.current = false;
    setPausing(false);
    setChecking(true);
    setError('');
    let current = initial;
    try {
      while (live.current && current.state === 'preparing' && current.prepared < current.total && !pause.current) {
        const result = await command({ action: 'change', job: current.job, version: current.version, act: 'prepare' }, current.job);
        const next = latestJob.current;
        if (!result || !next || next.job !== current.job || next.version <= current.version) break;
        if (next.prepared <= current.prepared) { setError('unavailable'); break; }
        current = next;
      }
    } finally {
      if (live.current) { setChecking(false); setPausing(false); }
    }
  }

  useEffect(() => {
    live.current = true;
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      void exclusive(async () => {
        try {
          const raw = sessionStorage.getItem(key);
          if (raw) {
            const p = JSON.parse(raw) as Pending;
            if (/^[a-f0-9-]{36}$/i.test(p.op) && (!p.job || /^[a-f0-9-]{36}$/i.test(p.job))) {
              setPending(p);
              setStage('unknown');
              setSelected(true);
              return;
            }
          }
        } catch {}
        await context();
        await list();
      });
    });
    const active = controllers.current;
    return () => {
      mounted = false;
      live.current = false;
      active.forEach(c => c.abort());
    };
    // Identity, academy and program own private requests and opaque recovery state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const refreshVisible = useEffectEvent(() => {
    if (!live.current || locked.current || pending || stage === 'edit' || add.length > 0 || remove.length > 0) return;
    void exclusive(async () => { setAck(false); if (job) await read(); else { await context(); await list(); } });
  });
  useEffect(() => listenForVisibleResume(() => refreshVisible()), []);

  async function confirmDiscard(): Promise<boolean> {
    if (!(stage === 'edit' || add.length > 0 || remove.length > 0)) return true;
    return confirm({
      title: t('Leave unsaved proposal?', 'مغادرة المقترح غير المحفوظ؟'),
      description: t('Your unsaved proposal choices will be discarded.', 'ستُفقد اختيارات المقترح غير المحفوظة.'),
      confirmLabel: t('Discard & leave', 'تجاهل ومغادرة'),
      cancelLabel: t('Stay', 'البقاء'),
      tone: 'destructive',
    });
  }

  function navigate(e: MouseEvent<HTMLAnchorElement>) {
    if (switchLanguage(e)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (busy || locked.current || pending) return;
    const href = e.currentTarget.getAttribute('href');
    if (!href) return;
    void (async () => {
      if (!(await confirmDiscard())) return;
      router.push(href);
    })();
  }

  async function newProposal() {
    if (busy || pending) return;
    if (!(await confirmDiscard())) return;
    setRecoveryOutcome(null);
    setReadFailed(false);
    targetJob.current = undefined;
    latestJob.current = null;
    setJob(null);
    setStage('edit');
    setBase(empty);
    setDifferent(false);
    setOverrides({});
    setAdd([]);
    setRemove([]);
    setError('');
    setSelected(true);
    setSearchFor(null);
    setChoices([]);
  }

  const valid = (c: Choice) =>
    Number.isSafeInteger(Number(c.capacity)) &&
    Number(c.capacity) > 0 &&
    Number(c.capacity) <= 2147483647 &&
    c.players.length <= Number(c.capacity);

  function editor(c: Choice, change: (x: Choice) => void, label: string, which: number | null) {
    return (
      <fieldset className="journey-card apex-planning-card" disabled={busy}>
        <legend>{label}</legend>
        <label>{t('Capacity', 'السعة')}<Input type="number" min="1" max="2147483647" value={c.capacity} onChange={e => change({ ...c, capacity: e.target.value })} /></label>
        <p>{t('Trainer', 'المدرب')}: {c.trainer?.name ?? t('Unassigned', 'غير معيّن')}</p>
        <Button type="button" onClick={() => change({ ...c, trainer: null })}>{t('Leave unassigned', 'اتركه غير معيّن')}</Button>
        <p>{t('Players', 'اللاعبون')}: {c.players.map(x => x.name).join('، ') || t('None', 'لا يوجد')}</p>
        {c.players.map(x => (
          <Button type="button" key={x.id} onClick={() => change({ ...c, players: c.players.filter(p => p.id !== x.id) })}>
            {t('Remove', 'إزالة')} {x.name}
          </Button>
        ))}
        <div className="journey-actions">
          <Button type="button" onClick={() => { setSearchFor(which); setKind('player'); setQuery(''); setChoices([]); setSearched(false); }}>
            {t('Find players', 'البحث عن لاعبين')}
          </Button>
          <Button type="button" onClick={() => { setSearchFor(which); setKind('trainer'); setQuery(''); setChoices([]); setSearched(false); }}>
            {t('Find Trainer', 'البحث عن مدرب')}
          </Button>
        </div>
      </fieldset>
    );
  }

  async function search(next = false) {
    setChoiceError(false);
    try {
      const r = await call<{ items: PersonChoice[]; more: boolean }>({
        action: 'candidates',
        program,
        day: firstDay,
        kind,
        query,
        after: next ? choices.at(-1)?.id : undefined,
      });
      setChoices(r.items);
      setMoreChoices(r.more);
      setSearched(true);
    } catch (e) {
      setChoiceError(true);
      if (e instanceof Failure && ['denied', 'setup_required'].includes(e.code)) throw e;
    }
  }

  function selectPerson(p: PersonChoice) {
    if (stage === 'edit') {
      const c = searchFor === null ? base : overrides[searchFor];
      if (!c) return;
      let next: Choice;
      if (kind === 'trainer') next = { ...c, trainer: p };
      else {
        if (c.players.some(x => x.id === p.id)) return;
        if (c.players.length >= 25) { setError('initial_limit'); return; }
        next = { ...c, players: [...c.players, p] };
      }
      if (searchFor === null) setBase(next);
      else setOverrides({ ...overrides, [searchFor]: next });
    } else if (kind === 'player') {
      if (!add.some(x => x.id === p.id) && !job?.players.some(x => x.id === p.id)) {
        if (add.length + remove.length >= 25) { setError('delta_limit'); return; }
        setAdd([...add, p]);
      }
    }
  }

  const searchPanel = (
    <section className="journey-card apex-planning-card">
      <h3>{kind === 'player' ? t('Find players', 'البحث عن لاعبين') : t('Find Trainer', 'البحث عن مدرب')}</h3>
      <label htmlFor="program-plan-search">{t('Search names in this branch', 'البحث في أسماء هذا الفرع')}</label>
      <Input
        id="program-plan-search"
        value={query}
        maxLength={80}
        disabled={busy}
        onChange={e => { setQuery(e.target.value); setChoices([]); setSearched(false); }}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void exclusive(() => search()); } }}
      />
      <div className="journey-actions">
        <Button type="button" disabled={busy} onClick={() => void exclusive(() => search())}>{t('Search', 'بحث')}</Button>
      </div>
      {choiceError ? (
        <p role="alert">{t('Search unavailable. Your choices remain. Retry Search.', 'البحث غير متاح. بقيت اختياراتك. أعد البحث.')}</p>
      ) : searched && !choices.length ? (
        <p>{t('No matching eligible people.', 'لا يوجد أشخاص مؤهلون مطابقون.')}</p>
      ) : (
        <div className="journey-actions">
          {choices.map(p => <Button type="button" disabled={busy} key={p.id} onClick={() => selectPerson(p)}>{p.name}</Button>)}
        </div>
      )}
      {moreChoices && (
        <Button type="button" disabled={busy} onClick={() => void exclusive(() => search(true))}>{t('More candidates', 'مرشحون آخرون')}</Button>
      )}
    </section>
  );

  const messages: Record<string, string> = {
    denied: t('Access unavailable. Check your account and workspace.', 'الصلاحية غير متاحة. تحقق من الحساب ومساحة العمل.'),
    setup_required: t('Complete setup and prepare a ready draft program first.', 'أكمل الإعداد وجهّز برنامج مسودة أولاً.'),
    invalid: t('Check the date range, capacity and selected people.', 'تحقق من الفترة والسعة والأشخاص المختارين.'),
    unavailable: t('Could not confirm this response. Retry a read or check the original operation.', 'تعذر تأكيد الرد. أعد القراءة أو تحقق من العملية الأصلية.'),
    limited: t('Request limit reached. Progress remains saved privately. Wait, then retry.', 'بلغت حد الطلبات. بقي التجهيز الخاص. انتظر ثم أعد المحاولة.'),
    stale: t('The proposal or dates changed. This attempt made no changes. Load current state before continuing.', 'تغير المقترح أو التواريخ. لم تُجرِ هذه المحاولة تغييرات. حمّل الحالة الحالية قبل المتابعة.'),
    conflict: t('The original operation conflicts or is cancelled. Check saved state before continuing.', 'تعارضت العملية الأصلية أو أُلغيت. تحقق من الحالة المحفوظة.'),
    overlap: t('An included Trainer or player has an overlapping plan. No dates were changed.', 'لدى مدرب أو لاعب مشمول خطة متعارضة. لم يتغير أي تاريخ.'),
    full: t('An included roster exceeds capacity. No dates were changed.', 'يتجاوز عدد لاعبي تاريخ مشمول سعته. لم يتغير أي تاريخ.'),
    trainer_unavailable: t('An included Trainer is no longer eligible. No dates were changed.', 'لم يعد مدرب مشمول مؤهلاً. لم يتغير أي تاريخ.'),
    duplicate: t('A selected player is already staged. Load the current weekday roster.', 'أحد اللاعبين مُجهز بالفعل. حمّل قائمة اليوم الحالية.'),
    not_ready: t('Finish preparation and resolve every conflict before saving.', 'أكمل التجهيز وحل كل التعارضات قبل الحفظ.'),
    empty: t('All selected dates already have plans; there is no new change to save.', 'كل التواريخ المختارة لها خطط؛ لا تغيير جديد للحفظ.'),
    initial_limit: t('Add up to 25 players in this initial request; add further players in weekday staging before final save. This is not a roster capacity limit.', 'أضف حتى ٢٥ لاعباً في الطلب الأول؛ أضف الباقي في تجهيز الأيام قبل الحفظ. هذا ليس حد سعة اللاعبين.'),
    delta_limit: t('Save this batch of up to 25 player changes, then deliberately add another.', 'احفظ هذه الدفعة حتى ٢٥ تغييراً ثم أضف غيرها صراحة.'),
  };

  async function recover() {
    if (!pending) return;
    const original = pending;
    const r = await call<{ cancelled?: boolean; job?: string; state?: ProgramProposal['state']; version?: number }>({ action: 'reconcile', op: original.op });
    forget();
    invalidateWorkspaceReads();
    setStage('review');
    setReadFailed(true);
    setError('');
    setRecoveryOutcome(r.cancelled ? 'cancelled' : r.state === 'committed' ? 'committed' : 'recovered');
    targetJob.current = r.job ?? original.job;
    const state = r.state;
    const version = r.version;
    if (r.job && state && version !== undefined) {
      setJob(current => current && current.job === r.job ? { ...current, state, version } : current);
    }
    if (!record) await context();
    if (r.job) await read(r.job, null, null);
    else if (original.job) await read(original.job, null, null);
    else { setStage('entry'); setSelected(false); await context(); await list(); }
  }

  const initialLoading = busy && !record && !denied && !error && !pending;

  const detail = (
    <section>
      {checkingSavedPreparation && !denied && (
        <p role="status">{t('Date checks saved. Loading the current preparation…', 'حُفظ فحص التواريخ. جارٍ تحميل التجهيز الحالي…')}</p>
      )}
      {recoveryOutcome && !denied && !pending && (
        <p role="status">
          {recoveryOutcome === 'cancelled'
            ? t('Original operation cancelled before it committed.', 'أُلغيت العملية الأصلية قبل تنفيذها.')
            : recoveryOutcome === 'committed'
              ? t('All reviewed date changes saved together.', 'حُفظت كل تغييرات التواريخ المراجعة معاً.')
              : t('Original preparation recovered.', 'تمت استعادة التجهيز الأصلي.')}
        </p>
      )}
      {error && (
        <>
          <p role="alert">{messages[error] ?? messages.unavailable}</p>
          {job && !pending && !denied && (
            <Button type="button" disabled={busy} onClick={() => void exclusive(async () => { await read(); setError(''); })}>
              {t('Load current preparation', 'تحميل التجهيز الحالي')}
            </Button>
          )}
        </>
      )}
      {denied ? null : stage === 'unknown' ? (
        <div className="journey-card apex-focus-card">
          <h3>{t('Outcome uncertain', 'النتيجة غير مؤكدة')}</h3>
          <Button type="button" disabled={busy} onClick={() => void exclusive(recover)}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </Button>
        </div>
      ) : stage === 'edit' && record ? (
        <>
          <div className="journey-card apex-planning-card">
            <div className="apex-studio-head">
              <h3>{t('Plan the program', 'تخطيط البرنامج')}</h3>
              <span className="badge apex-role-badge">{t('Draft · Owner only', 'مسودة · للمالك فقط')}</span>
            </div>
            <p>{record.definition.name} · <bdi>{record.timezone}</bdi></p>
            <label>{t('First date', 'أول تاريخ')}<Input type="date" value={from} onChange={e => setFrom(e.target.value)} disabled={busy} /></label>
            <label>{t('Last date', 'آخر تاريخ')}<Input type="date" value={to} onChange={e => setTo(e.target.value)} disabled={busy} /></label>
            <fieldset disabled={busy}>
              <legend>{t('Weekdays', 'أيام الأسبوع')}</legend>
              {record.definition.rules.map(r => (
                <label className="checkbox-row" key={r.day}>
                  <input type="checkbox" checked={days.includes(r.day)} onChange={e => setDays(e.target.checked ? [...days, r.day] : days.filter(x => x !== r.day))} />
                  {ar ? arNames[r.day] : names[r.day]}
                </label>
              ))}
            </fieldset>
          </div>
          {editor(base, setBase, t('Shared plan', 'الخطة المشتركة'), null)}
          <div className="journey-card apex-planning-card">
            <label className="checkbox-row">
              <input type="checkbox" checked={different} disabled={busy} onChange={e => setDifferent(e.target.checked)} />
              {t('Different choices by weekday', 'اختيارات مختلفة لكل يوم أسبوعي')}
            </label>
            {different && days.map(day => (
              <details key={day}>
                <summary>{ar ? arNames[day] : names[day]}</summary>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={!!overrides[day]}
                    disabled={busy}
                    onChange={e => {
                      const next = { ...overrides };
                      if (e.target.checked) next[day] = structuredClone(base);
                      else delete next[day];
                      setOverrides(next);
                    }}
                  />
                  {t('Use a separate plan for this weekday', 'خطة مستقلة لهذا اليوم الأسبوعي')}
                </label>
                {overrides[day] && editor(overrides[day], c => setOverrides({ ...overrides, [day]: c }), ar ? arNames[day] : names[day], day)}
              </details>
            ))}
          </div>
          {searchPanel}
          <div className="journey-card apex-focus-card">
            <p>{t('Existing individual-date plans are preserved. Every included change must save together.', 'تبقى خطط التواريخ الموجودة كما هي. تُحفظ كل التغييرات المشمولة معاً.')}</p>
            <Button
              className="button"
              type="button"
              disabled={busy || !days.length || from > to || !days.every(day => valid(different && overrides[day] ? overrides[day] : base))}
              onClick={() => void exclusive(async () => {
                const rules: Record<string, ProgramRule> = {};
                for (const day of days) {
                  const c = different && overrides[day] ? overrides[day] : base;
                  rules[day] = { capacity: Number(c.capacity), trainer: c.trainer?.id ?? null, players: c.players.map(p => p.id) };
                }
                setError('');
                await command({ action: 'create', program, from, to, rules });
              })}
            >
              {t('Review dated proposal', 'مراجعة مقترح التواريخ')}
            </Button>
          </div>
        </>
      ) : readFailed && !busy ? (
        <div className="journey-card apex-focus-card">
          <Button type="button" disabled={busy} onClick={() => void exclusive(async () => { if (!record) await context(); await read(pending?.job ?? targetJob.current ?? job?.job); })}>
            {t('Load saved preparation', 'تحميل التجهيز المحفوظ')}
          </Button>
        </div>
      ) : job ? (
        <>
          <div className="journey-card apex-planning-card">
            <div className="apex-studio-head">
              <h3>{t('Review program plan', 'مراجعة خطة البرنامج')}</h3>
              <span className="badge apex-role-badge">
                {job.state === 'committed' ? t('Committed', 'محفوظ') : job.state === 'cancelled' ? t('Cancelled', 'مُلغى') : job.state === 'ready' ? t('Ready', 'جاهز') : t('Preparing', 'قيد التجهيز')}
              </span>
            </div>
            <p role={job.state === 'committed' || job.state === 'cancelled' ? 'status' : undefined}>
              {job.state === 'committed'
                ? t('All included changes committed together. Individual dates may now differ.', 'حُفظت كل التغييرات المشمولة معاً. قد تختلف التواريخ بعد تعديلها منفردة.')
                : job.state === 'cancelled'
                  ? t('Preparation cancelled. No date changes were applied.', 'أُلغي التجهيز. لم تُطبق تغييرات على التواريخ.')
                  : t('Private preparation · no effective date changes yet.', 'تجهيز خاص · لا تغييرات فعلية على التواريخ بعد.')}
            </p>
            <p><bdi>{job.from} — {job.to}</bdi> · {job.total} {t('dates', 'تاريخاً')}</p>
            <dl className="planning-summary" aria-label={t('Program plan summary', 'ملخص خطة البرنامج')}>
              <div>
                <dt>{job.state === 'committed' ? t('Recorded changes', 'تغييرات مسجلة') : t('Proposed changes', 'تغييرات مقترحة')}</dt>
                <dd>{job.total - job.preserved}</dd>
              </div>
              <div>
                <dt>{t('Individual plans preserved', 'خطط فردية محفوظة')}</dt>
                <dd>{job.preserved}</dd>
              </div>
              <div>
                <dt>{t('Blocked', 'متعارض')}</dt>
                <dd>{job.blocked}</dd>
              </div>
            </dl>
            <p>{job.preserved} {t('preserved individual plans', 'خطط تواريخ موجودة دون تغيير')}</p>
            <ul className="plan-weekday-summary" aria-label={t('Weekday choices', 'اختيارات أيام الأسبوع')}>
              {Object.entries(job.rules).map(([ruleKey, rule]) => {
                const row = job.items.find(item => new Date(item.day + 'T00:00:00Z').getUTCDay() === Number(ruleKey));
                return (
                  <li key={ruleKey}>
                    <strong>{ar ? arNames[Number(ruleKey)] : names[Number(ruleKey)]}</strong>
                    <span>{t('Capacity', 'السعة')}: {rule.capacity} · {typeof job.player_counts[ruleKey] === 'number' ? job.player_counts[ruleKey] : t('Unavailable', 'غير متاح')} {t('players', 'لاعباً')}</span>
                    <span>{rule.trainer ? (row?.trainer_name ?? t('Assigned Trainer · inspect dates for name', 'مدرب معيّن · افحص التواريخ لعرض الاسم')) : t('Trainer unassigned', 'المدرب غير معيّن')}</span>
                  </li>
                );
              })}
            </ul>
            <p>{job.prepared}/{job.total} {t('prepared', 'مجهز')} · {job.blocked} {t('blocked', 'متعارض')} · {job.state === 'committed' ? job.total - job.preserved : 0} {t('dates saved by this proposal', 'تواريخ حفظها هذا المقترح')}</p>
            {job.blocked > 0 && (
              <p role="alert">{t('Nothing can save while any included date is blocked. Correct choices in a new proposal.', 'يتوقف الحفظ كله إذا تعارض أي تاريخ مشمول. صحح الاختيارات في مقترح جديد.')}</p>
            )}
          </div>
          <details className="review-date-inspection journey-card apex-planning-card" open={job.blocked > 0}>
            <summary>{t('Inspect reviewed dates', 'فحص التواريخ المراجعة')} · {job.items.length} {t('on this page', 'في هذه الصفحة')}{job.more && t(' · more available', ' · توجد صفحات أخرى')}</summary>
            <table className="workspace-table">
              <thead><tr><th>{t('Date / time', 'التاريخ / الوقت')}</th><th>{t('Status / proposal', 'الحالة / المقترح')}</th></tr></thead>
              <tbody>
                {job.items.map(d => (
                  <tr key={d.day}>
                    <th scope="row"><bdi>{d.day}</bdi><p><bdi>{d.start}–{d.finish}</bdi></p></th>
                    <td>
                      {d.expected_version > 0 ? t('Preserved individual plan', 'خطة تاريخ محفوظة دون تغيير') : d.problem ? messages[d.problem] ?? messages.unavailable : job.state === 'committed' ? t('Saved by this operation', 'حُفظ بهذه العملية') : d.prepared ? t('Ready', 'جاهز') : t('Not yet validated', 'لم يُتحقق بعد')}
                      <p>{t('Capacity', 'السعة')}: {d.expected_version > 0 ? d.current_capacity : d.rule.capacity} · {t('Trainer', 'المدرب')}: {(d.expected_version > 0 ? d.current_trainer : d.trainer_name) ?? t('Unassigned', 'غير معيّن')} · {t('Players', 'اللاعبون')}: {d.expected_version > 0 ? d.current_count : (job.player_counts[new Date(d.day + 'T12:00:00Z').getUTCDay()] ?? 0)}</p>
                      <Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${program}/${d.day}?from=${job.from}`}>{t('Plan this date', 'تخطيط هذا التاريخ')}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="journey-actions">
              <Button type="button" disabled={busy || !pageCursor} onClick={() => void exclusive(() => read(job.job, null))}>{t('First date page', 'أول صفحة تواريخ')}</Button>
              {job.more && <Button type="button" disabled={busy} onClick={() => void exclusive(() => read(job.job, job.items.at(-1)?.day))}>{t('More dates', 'تواريخ أخرى')}</Button>}
            </div>
          </details>
          {job.state !== 'committed' && job.state !== 'cancelled' && (
            <div className="journey-card apex-focus-card">
              <details className="review-date-inspection">
                <summary>{t('Adjust private weekday rosters', 'تعديل قوائم الأيام الخاصة')}</summary>
                <h3>{t('Private weekday roster', 'قائمة اليوم الخاصة')}</h3>
                <label>
                  {t('Weekday', 'اليوم الأسبوعي')}
                  <Select disabled={busy} value={weekday} onChange={e => { const week = Number(e.target.value); setWeekday(week); setAdd([]); setRemove([]); setChoices([]); setSearched(false); void exclusive(() => read(job.job, pageCursor, week, null)); }}>
                    {Object.keys(job.rules).map(k => <option key={k} value={k}>{ar ? arNames[Number(k)] : names[Number(k)]}</option>)}
                  </Select>
                </label>
                <p>{job.player_counts[weekday] ?? 0} {t('total staged players · this page is bounded', 'إجمالي اللاعبين المجهزين · هذه الصفحة محدودة')}</p>
                {job.players.map(p => (
                  <label key={p.id} className="checkbox-row">
                    <input type="checkbox" disabled={busy} checked={!remove.includes(p.id)} onChange={e => { if (!e.target.checked && remove.length + add.length >= 25) { setError('delta_limit'); return; } setRemove(e.target.checked ? remove.filter(id => id !== p.id) : [...remove, p.id]); setAck(false); }} />
                    {p.name}
                  </label>
                ))}
                <div className="journey-actions">
                  <Button type="button" disabled={busy || !playerCursor || !!add.length || !!remove.length} onClick={() => void exclusive(() => read(job.job, pageCursor, weekday, null))}>{t('First roster page', 'أول صفحة لاعبين')}</Button>
                  {job.players_more && <Button type="button" disabled={busy || !!add.length || !!remove.length} onClick={() => void exclusive(() => read(job.job, pageCursor, weekday, job.players.at(-1)?.id))}>{t('More roster members', 'لاعبون آخرون')}</Button>}
                </div>
                {searchPanel}
                <p>{t('Players to add', 'اللاعبون للإضافة')}: {add.map(p => p.name).join('، ') || t('None', 'لا يوجد')}</p>
                {add.map(p => <Button type="button" disabled={busy} key={p.id} onClick={() => setAdd(add.filter(x => x.id !== p.id))}>{t('Remove choice', 'إزالة الاختيار')} {p.name}</Button>)}
                <p>{t('Players to remove', 'اللاعبون للإزالة')}: {job.players.filter(p => remove.includes(p.id)).map(p => p.name).join('، ') || t('None', 'لا يوجد')}</p>
                <Button type="button" disabled={busy || (!add.length && !remove.length)} onClick={() => void exclusive(async () => { const r = await command({ action: 'change', job: job.job, version: job.version, act: 'players', weekday, add: add.map(p => p.id), remove }, job.job); if (r) { setAdd([]); setRemove([]); } })}>
                  {t('Save these private roster changes', 'حفظ تغييرات القائمة الخاصة')}
                </Button>
                <p>{t('Changing staged players invalidates preparation. No effective date changes until the complete final save.', 'تغييرات اللاعبين تُبطل التجهيز. لا تتغير التواريخ الفعلية حتى الحفظ النهائي الكامل.')}</p>
              </details>
              {job.prepared < job.total && (
                <>
                  <progress max={job.total} value={job.prepared} aria-label={t('Dates checked', 'التواريخ المفحوصة')} />
                  {checking ? (
                    <>
                      <p role="status">{pausing ? t('Pausing after the current check…', 'جارٍ الإيقاف بعد الفحص الحالي…') : t('Checking all dates. Effective plans stay unchanged.', 'جارٍ فحص جميع التواريخ. تبقى الخطط الفعلية دون تغيير.')}</p>
                      <Button type="button" disabled={pausing} onClick={() => { pause.current = true; setPausing(true); }}>{t('Pause checking', 'إيقاف الفحص مؤقتاً')}</Button>
                    </>
                  ) : (
                    <Button className="button" type="button" disabled={busy || !!add.length || !!remove.length} onClick={() => void exclusive(() => checkAll(job))}>
                      {job.prepared ? t('Resume checking dates', 'استئناف فحص التواريخ') : t('Check all dates', 'فحص جميع التواريخ')}
                    </Button>
                  )}
                </>
              )}
              {job.state === 'ready' && job.blocked === 0 && job.total > job.preserved && (
                <>
                  <label className="checkbox-row">
                    <input type="checkbox" checked={ack} disabled={busy || !!add.length || !!remove.length} onChange={e => setAck(e.target.checked)} />
                    {t(`I reviewed the summary, exceptions and exact ${job.total - job.preserved} changes.`, `راجعت الملخص والاستثناءات والتغييرات المحددة (${job.total - job.preserved}).`)}
                  </label>
                  <Button className="button" type="button" disabled={busy || !ack || !!add.length || !!remove.length} onClick={() => void exclusive(async () => { setError(''); await command({ action: 'change', job: job.job, version: job.version, act: 'activate' }, job.job); })}>
                    {t(`Save ${job.total - job.preserved} dates together`, `حفظ ${job.total - job.preserved} تاريخاً معاً`)}
                  </Button>
                </>
              )}
              <div className="journey-actions">
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void (async () => {
                    const ok = await confirm({
                      title: t('Cancel this preparation?', 'إلغاء هذا التجهيز؟'),
                      description: t('No effective date plans will change.', 'لن تتغير خطط التواريخ الفعلية.'),
                      confirmLabel: t('Cancel preparation', 'إلغاء التجهيز'),
                      cancelLabel: t('Keep', 'الإبقاء'),
                      tone: 'destructive',
                    });
                    if (!ok) return;
                    await exclusive(() => command({ action: 'change', job: job.job, version: job.version, act: 'cancel' }, job.job).then(() => {}));
                  })()}
                >
                  {t('Cancel this preparation', 'إلغاء هذا التجهيز')}
                </Button>
              </div>
            </div>
          )}
          <div className="journey-actions">
            <Button type="button" disabled={busy} onClick={() => void newProposal()}>{t('New proposal', 'مقترح جديد')}</Button>
          </div>
        </>
      ) : (
        <div className="journey-card apex-planning-card">
          <p>{t('Choose a saved preparation or plan the program.', 'اختر تجهيزاً محفوظاً أو خطط للبرنامج.')}</p>
        </div>
      )}
    </section>
  );

  return (
    <WorkspaceShell
      role="owner"
      module="training"
      locale={locale}
      context={ctx?.academy_name ?? t('Academy workspace', 'مساحة الأكاديمية')}
      title={t('Training · Program planning', 'التدريب · تخطيط البرنامج')}
      homeHref={`/${locale}/workspace`}
      languageHref={languageHref}
      onNavigate={navigate}
      account={<UserButton />}
      navigation={ownerNavigation(locale, academy, 'training')}
    >
      {initialLoading ? (
        <SkeletonPage variant="detail" delayMs={150} label={t('Program planning', 'تخطيط البرنامج')} />
      ) : (
        <div className="program-planning-layout">
          <WorkspacePanes
            task={selected}
            arabic={ar}
            title={t('Program planning', 'تخطيط البرنامج')}
            selected={selected}
            selectionKey={stage}
            inspector={detail}
            blocked={busy || !!pending}
            onBack={() => {
              void (async () => {
                if (!(await confirmDiscard())) return;
                setSelected(false);
                setStage('entry');
                setAdd([]);
                setRemove([]);
              })();
            }}
          >
            <header className="task-header apex-studio-head">
              <h1>{t('Plan the program', 'تخطيط البرنامج')}</h1>
            </header>
            {denied ? (
              <p role="alert">{messages.denied}</p>
            ) : (
              <>
                {!selected && (
                  <section className="journey-card apex-planning-card">
                    <div className="apex-studio-head">
                      <h2>{record?.definition.name ?? t('Program planning', 'تخطيط البرنامج')}</h2>
                      {record && <span className="badge apex-role-badge">{t('Draft · Owner only', 'مسودة · للمالك فقط')}</span>}
                    </div>
                    {record && (
                      <>
                        <p><bdi>{record.definition.from} — {record.definition.to}</bdi> · {record.total} {t('dates', 'تاريخاً')}</p>
                        <p>{ctx?.branch_name} · <bdi>{record.timezone}</bdi></p>
                      </>
                    )}
                    <p>{t('All reviewed changes save together. Existing individual plans stay preserved. Preparation changes no effective date.', 'تُحفظ كل التغييرات المراجعة معاً. تبقى خطط التواريخ الموجودة. التجهيز لا يغير أي تاريخ فعلي.')}</p>
                  </section>
                )}
                {selected && record && (
                  <div className="journey-card apex-planning-card">
                    <p>{record.definition.name} · {ctx?.branch_name} · <bdi>{record.timezone}</bdi></p>
                  </div>
                )}
                {stage === 'entry' && (
                  <section className="journey-card apex-planning-card">
                    <div className="journey-actions">
                      <Button className="button" type="button" disabled={busy || !!pending || !record} onClick={() => void newProposal()}>
                        {t('New proposal', 'مقترح جديد')}
                      </Button>
                      <Button type="button" disabled={busy || !!pending} onClick={() => void exclusive(async () => { if (!record) await context(); await list(); })}>
                        {t('Load preparations', 'تحميل التجهيزات')}
                      </Button>
                    </div>
                    {jobsError && <p role="alert">{t('Preparations could not be loaded. Retry this view.', 'تعذر تحميل التجهيزات. أعد تحميل العرض.')}</p>}
                    <ul>
                      {jobs.map(j => (
                        <li key={j.id}>
                          <Button type="button" disabled={busy || !!pending} onClick={() => { setWeekday(record?.definition.rules[0].day ?? 0); setAdd([]); setRemove([]); void exclusive(() => read(j.id, null, null, null)); }}>
                            {j.state === 'committed' ? t('Saved together', 'محفوظ معاً') : j.state === 'cancelled' ? t('Cancelled preparation', 'تجهيز مُلغى') : j.state === 'ready' ? t('Reviewed preparation', 'تجهيز مُراجع') : t('Resume preparation', 'استئناف التجهيز')} · <bdi>{j.id.slice(0, 8)}</bdi>
                          </Button>
                        </li>
                      ))}
                    </ul>
                    {jobsMore && (
                      <Button type="button" disabled={busy || !!pending} onClick={() => void exclusive(() => list(jobs.at(-1)?.id))}>
                        {t('More preparations', 'تجهيزات أخرى')}
                      </Button>
                    )}
                  </section>
                )}
                {!selected && (
                  <p><Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/programs`}>{t('Back to programs', 'العودة للبرامج')}</Link></p>
                )}
              </>
            )}
          </WorkspacePanes>
        </div>
      )}
    </WorkspaceShell>
  );
}
