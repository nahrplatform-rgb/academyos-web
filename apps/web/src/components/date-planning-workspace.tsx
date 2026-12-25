"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { listenForVisibleResume } from '@/lib/visible-resume';
import { ownerNavigation } from './owner-navigation';
import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import { useUser, UserButton } from '@clerk/nextjs';
import { WorkspaceReadFailure as Failure } from '@/lib/workspace-read-owner';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { Button, Input } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import type { DatePlan, PersonChoice } from '@/lib/planning';
import { ownerSessionSourceSuffix } from '@/lib/owner-session-navigation';

type Props = {
  locale: string;
  academy: string;
  program: string;
  day: string;
  from?: string;
  returnTo?: 'home' | 'calendar';
  cursorDay?: string;
  cursorProgram?: string;
  classMediaEnabled?: boolean;
};

type Intent = {
  schedule_version: number;
  version: number;
  capacity: string;
  trainer: PersonChoice | null;
  add: PersonChoice[];
  remove: PersonChoice[];
};

type Dated = {
  scheduled_date?: string;
  canceled?: boolean;
  program_id: string;
  name: string;
  date: string;
  start: string;
  end: string;
};

export default function DatePlanningWorkspace(props: Props) {
  const workspaceSubject = useWorkspaceSubject();
  const session = useUser();
  const subject = workspaceSubject ?? (session.isLoaded ? session.user?.id ?? null : null);
  const ar = props.locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const nextLocale = ar ? 'en' : 'ar';
  const title = t('Training · Draft planning', 'التدريب · تخطيط المسودات');
  const langHref = `/${nextLocale}/workspace/${props.academy}/programs/${props.program}/${props.day}`;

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
        languageHref={langHref}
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
    <PlanningJourney
      key={`${subject}:${props.academy}:${props.program}:${props.day}`}
      {...props}
      subject={subject}
    />
  );
}

function PlanningJourney({
  locale,
  academy,
  program,
  day,
  from,
  returnTo,
  cursorDay,
  cursorProgram,
  classMediaEnabled,
  subject,
}: Props & { subject: string }) {
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();
  const confirm = useConfirmDialog();
  const ar = locale === 'ar';
  const nextLocale = ar ? 'en' : 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const languageHref =
    pathname && /^\/(en|ar)(?=\/|$)/.test(pathname)
      ? pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${nextLocale}`)
      : `/${nextLocale}/workspace/${academy}/programs/${program}/${day}`;

  const [data, setData] = useState<DatePlan | null>(null);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [stage, setStage] = useState<'detail' | 'edit' | 'review' | 'unknown'>('detail');
  const [selected, setSelected] = useState(true);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [dates, setDates] = useState<Dated[]>([]);
  const [dateMore, setDateMore] = useState(false);
  const [dateFrom, setDateFrom] = useState(from ?? day);
  const [dateAfter, setDateAfter] = useState<Pick<Dated, 'date' | 'program_id'> | null>(
    cursorDay && cursorProgram ? { date: cursorDay, program_id: cursorProgram } : null,
  );
  const [dateError, setDateError] = useState(false);
  const [kind, setKind] = useState<'player' | 'trainer'>('player');
  const [query, setQuery] = useState('');
  const [choices, setChoices] = useState<PersonChoice[]>([]);
  const [choiceMore, setChoiceMore] = useState(false);
  const [choiceError, setChoiceError] = useState(false);
  const [searched, setSearched] = useState(false);
  const live = useRef(true);
  const deniedNow = useRef(false);
  const lock = useRef(false);
  const controllers = useRef(new Set<AbortController>());
  const pending = useRef<string | null>(null);
  const key = `academyos:planning:${subject}:${academy}:${program}:${day}`;

  function invalidateWorkspaceReads() {
    readOwner.invalidatePath('/api/planning');
    readOwner.invalidatePath('/api/programs');
    readOwner.invalidatePath('/api/experience');
  }

  function remember(op: string) {
    try {
      const original = sessionStorage.getItem(key);
      if (original !== null) {
        if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(original)) {
          setError('storage_invalid');
          return false;
        }
        pending.current = original;
        setStage('unknown');
        return false;
      }
      sessionStorage.setItem(key, op);
      pending.current = op;
      return true;
    } catch {
      setError('storage_unavailable');
      return false;
    }
  }

  function forget() {
    pending.current = null;
    try { sessionStorage.removeItem(key); } catch {}
  }

  function fail(e: unknown) {
    if (!live.current) return;
    const code = e instanceof Failure ? e.code : 'unavailable';
    setError(code);
    if (code === 'denied' || code === 'setup_required') {
      deniedNow.current = true;
      setDenied(true);
      setData(null);
      setDates([]);
      setChoices([]);
      setIntent(null);
      forget();
    }
  }

  async function call<T>(body: Record<string, unknown>, forceFresh = false): Promise<T> {
    const controller = new AbortController();
    controllers.current.add(controller);
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      if (body.action === 'read' || body.action === 'dates' || body.action === 'candidates') {
        const result = await readOwner.read<T>('owner', '/api/planning', body, controller.signal, {
          staleTime: 45_000,
          forceFresh,
        });
        if (!live.current) throw new Failure('unavailable');
        return result;
      }
      const response = await fetch('/api/planning', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ ...body, academy }),
      });
      const result = await response.json();
      if (!response.ok) throw new Failure(result.error ?? 'unavailable');
      if (!live.current) throw new Failure('unavailable');
      if (result.data?.error) throw new Failure(result.data.error);
      return result.data;
    } finally {
      clearTimeout(timer);
      controllers.current.delete(controller);
    }
  }

  async function read(append = false, compare = false, forceFresh = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await call<DatePlan>(
        { action: 'read', program, day, after: append ? data?.players.at(-1)?.id : undefined },
        forceFresh,
      );
      if (append && data && (r.version !== data.version || r.schedule_version !== data.schedule_version)) {
        throw new Failure('stale');
      }
      setData(append && data ? { ...r, players: [...data.players, ...r.players] } : r);
      setReadFailed(false);
      deniedNow.current = false;
      setDenied(false);
      if (compare) {
        setIntent(d => (d ? { ...d, schedule_version: r.schedule_version ?? 1, version: r.version } : d));
        setStage('edit');
        setConfirmed(false);
        showToast(t('Your choices are retained. Compare current state and review again.', 'احتُفظ باختياراتك. قارن الحالة الحالية وراجع مجدداً.'), 'info');
      }
    } catch (e) {
      setReadFailed(true);
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function directory(
    fromDate = dateFrom,
    after: Pick<Dated, 'date' | 'program_id'> | null = dateAfter,
    forceFresh = false,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setDateError(false);
    try {
      const r = await call<{ items: Dated[]; more: boolean }>(
        { action: 'dates', from: fromDate, after_day: after?.date, after_program: after?.program_id },
        forceFresh,
      );
      setDates(r.items);
      setDateMore(r.more);
      setDateFrom(fromDate);
      setDateAfter(after);
    } catch (e) {
      setDateError(true);
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function bootstrap() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    await Promise.allSettled([
      call<DatePlan>({ action: 'read', program, day })
        .then(r => { if (!deniedNow.current) setData(r); })
        .catch(e => { setReadFailed(true); fail(e); }),
      ...(returnTo === 'home' || returnTo === 'calendar'
        ? []
        : [
            call<{ items: Dated[]; more: boolean }>({
              action: 'dates',
              from: from ?? day,
              after_day: cursorDay,
              after_program: cursorProgram,
            })
              .then(r => { if (!deniedNow.current) { setDates(r.items); setDateMore(r.more); } })
              .catch(e => { setDateError(true); if (e instanceof Failure && ['denied', 'setup_required'].includes(e.code)) fail(e); }),
          ]),
    ]);
    lock.current = false;
    if (live.current) setBusy(false);
  }

  const refresh = useEffectEvent(() => {
    if (lock.current || stage === 'unknown') return;
    if (!selected) void directory(dateFrom, dateAfter, true);
    else {
      if (intent) {
        setStage('edit');
        setConfirmed(false);
        showToast(t('Your choices are retained. Compare current state and review again.', 'احتُفظ باختياراتك. قارن الحالة الحالية وراجع مجدداً.'), 'info');
      }
      void read(false, false, true);
    }
  });

  useEffect(() => {
    live.current = true;
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      try {
        const op = sessionStorage.getItem(key);
        if (op && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(op)) {
          pending.current = op;
          setStage('unknown');
          setBusy(false);
          return;
        }
      } catch {}
      void bootstrap();
    });
    const active = controllers.current;
    const stopResume = listenForVisibleResume(() => { if (live.current) refresh(); });
    return () => {
      mounted = false;
      live.current = false;
      active.forEach(c => c.abort());
      stopResume();
    };
    // Identity, academy and dated target own all private requests and recovery identifiers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function edit() {
    if (!data || data.published || data.canceled) return;
    setIntent({
      schedule_version: data.schedule_version ?? 1,
      version: data.version,
      capacity: data.capacity?.toString() ?? '',
      trainer: data.trainer,
      add: [],
      remove: [],
    });
    setStage('edit');
    setError('');
    setChoices([]);
    setSearched(false);
    setConfirmed(false);
  }

  function change(value: Partial<Intent>) {
    setIntent(i => (i ? { ...i, ...value } : i));
    setError('');
    setConfirmed(false);
  }

  async function search(next = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setChoiceError(false);
    try {
      const r = await call<{ items: PersonChoice[]; more: boolean }>({
        action: 'candidates',
        program,
        day,
        kind,
        query,
        after: next ? choices.at(-1)?.id : undefined,
      });
      setChoices(r.items);
      setChoiceMore(r.more);
      setSearched(true);
    } catch (e) {
      setChoiceError(true);
      if (e instanceof Failure && ['denied', 'setup_required'].includes(e.code)) fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  function body() {
    if (!intent) return {};
    return {
      program,
      day,
      schedule_version: intent.schedule_version,
      version: intent.version,
      capacity: Number(intent.capacity),
      trainer: intent.trainer?.id ?? null,
      add: intent.add.map(x => x.id),
      remove: intent.remove.map(x => x.id),
    };
  }

  async function review() {
    if (lock.current || !intent) return;
    if (!Number.isInteger(Number(intent.capacity)) || Number(intent.capacity) < 1) {
      setError('invalid');
      return;
    }
    if (intent.add.length + intent.remove.length > 25) {
      setError('delta_limit');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await call({ action: 'review', ...body() });
      setStage('review');
      setConfirmed(false);
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function save() {
    if (lock.current || !intent || !confirmed) return;
    setError('');
    const op = crypto.randomUUID();
    if (!remember(op)) return;
    lock.current = true;
    setBusy(true);
    let committed = false;
    try {
      await call({ action: 'save', ...body(), op });
      committed = true;
      forget();
      invalidateWorkspaceReads();
      showToast(t('Draft plan saved. It remains private to the Owner.', 'حُفظت خطة المسودة. تبقى خاصة بالمالك.'), 'success');
      setIntent(null);
      setStage('detail');
      setData(null);
      try {
        setData(await call<DatePlan>({ action: 'read', program, day }, true));
        setReadFailed(false);
      } catch (e) {
        setReadFailed(true);
        fail(e);
      }
    } catch (e) {
      fail(e);
      if (!committed) {
        const code = e instanceof Failure ? e.code : 'unavailable';
        if (['invalid', 'denied', 'setup_required', 'limited', 'stale', 'conflict', 'full', 'duplicate', 'overlap', 'trainer_unavailable', 'published_locked', 'canceled'].includes(code)) {
          forget();
          setStage('edit');
          setConfirmed(false);
        } else {
          setStage('unknown');
        }
      }
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function recover() {
    if (lock.current || !pending.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await call<{ cancelled?: boolean }>({ action: 'reconcile', op: pending.current });
      forget();
      invalidateWorkspaceReads();
      if (result.cancelled) {
        setStage(intent ? 'edit' : 'detail');
        showToast(t('Original operation did not commit and is cancelled.', 'لم تُحفظ العملية الأصلية وحُسم إلغاؤها.'), 'info');
        setConfirmed(false);
      } else {
        setStage('detail');
        showToast(t('Draft plan saved. It remains private to the Owner.', 'حُفظت خطة المسودة. تبقى خاصة بالمالك.'), 'success');
        setIntent(null);
      }
      try {
        setData(await call<DatePlan>({ action: 'read', program, day }, true));
        setReadFailed(false);
      } catch (e) {
        setReadFailed(true);
        fail(e);
      }
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function confirmDiscard(): Promise<boolean> {
    if (!intent) return true;
    return confirm({
      title: t('Leave unsaved changes?', 'مغادرة التغييرات غير المحفوظة؟'),
      description: t('Your unsaved date plan changes will be discarded.', 'ستُفقد تغييرات خطة التاريخ غير المحفوظة.'),
      confirmLabel: t('Discard & leave', 'تجاهل ومغادرة'),
      cancelLabel: t('Keep editing', 'متابعة التعديل'),
      tone: 'destructive',
    });
  }

  function back() {
    if (busy || stage === 'unknown') return;
    if (stage === 'review') {
      setStage('edit');
      setConfirmed(false);
      return;
    }
    void (async () => {
      if (!(await confirmDiscard())) return;
      if (returnTo === 'calendar' || returnTo === 'home') {
        router.push(`/${locale}/workspace/${academy}/${returnTo}`);
        return;
      }
      setIntent(null);
      setSelected(false);
      setError('');
      void directory();
    })();
  }

  function navigate(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.currentTarget.target && e.currentTarget.target !== '_self')) return;
    e.preventDefault();
    if (busy || stage === 'unknown') return;
    const href = e.currentTarget.getAttribute('href');
    if (!href) return;
    const isLang = e.currentTarget.hasAttribute('hreflang');
    void (async () => {
      if (!(await confirmDiscard())) return;
      const target = isLang && typeof window !== 'undefined' && !href.includes('?') ? href + window.location.search : href;
      router.push(target);
    })();
  }

  function openDate(e: MouseEvent<HTMLAnchorElement>, target: Dated) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.currentTarget.target && e.currentTarget.target !== '_self')) return;
    if (target.program_id !== program || target.date !== day) {
      navigate(e);
      return;
    }
    e.preventDefault();
    if (busy || stage === 'unknown') return;
    void (async () => {
      if (!(await confirmDiscard())) return;
      setIntent(null);
      setStage('detail');
      setSelected(true);
      setConfirmed(false);
      void read();
    })();
  }

  const errors: Record<string, string> = {
    canceled: t('This date is canceled. History and roster are retained.', 'هذا التاريخ ملغى. يبقى السجل واللاعبون.'),
    published_locked: t('Published plan is locked. Withdraw this future date before editing.', 'الخطة المنشورة مقفلة. اسحب هذا التاريخ المستقبلي قبل تعديله.'),
    denied: t('Access unavailable. Check your account and workspace.', 'الصلاحية غير متاحة. تحقق من الحساب ومساحة العمل.'),
    setup_required: t('Complete initial setup first.', 'أكمل الإعداد الأولي أولاً.'),
    invalid: t('Enter a positive whole-number capacity and check the selected people.', 'أدخل سعة موجبة صحيحة وتحقق من الأشخاص المختارين.'),
    delta_limit: t('Review up to 25 roster changes in one save. Save these, then deliberately review further changes.', 'راجع حتى ٢٥ تغييراً للاعبين في الحفظ الواحد. احفظها ثم راجع التغييرات التالية صراحة.'),
    full: t('The roster exceeds capacity. Increase capacity or explicitly remove players.', 'يتجاوز عدد اللاعبين السعة. زِد السعة أو أزل لاعبين صراحة.'),
    duplicate: t('A selected player is already enrolled. Compare the current plan and review again.', 'أحد اللاعبين المختارين مسجل بالفعل. قارن الخطة الحالية وراجع مجدداً.'),
    stale: t('The date plan changed. Compare current state with your retained choices.', 'تغيرت خطة التاريخ. قارن الحالة الحالية باختياراتك المحفوظة.'),
    conflict: t('The original operation or plan version conflicts. Compare current state before continuing.', 'تعارضت العملية الأصلية أو نسخة الخطة. قارن الحالة الحالية قبل المتابعة.'),
    overlap: t('This Trainer or a player has an overlapping draft plan in this academy. Adjust the choices and review again.', 'لدى هذا المدرب أو أحد اللاعبين خطة مسودة متعارضة في الأكاديمية. عدّل الاختيارات وراجع مجدداً.'),
    trainer_unavailable: t('The selected Trainer is no longer eligible. Choose an active branch Trainer or leave it unassigned.', 'المدرب المختار لم يعد مؤهلاً. اختر مدرباً نشطاً بالفرع أو اتركه غير معيّن.'),
    limited: t('Request limit reached. Your choices remain; wait, then retry.', 'تم بلوغ حد الطلبات. بقيت اختياراتك؛ انتظر ثم أعد المحاولة.'),
    unavailable: stage === 'unknown'
      ? t('Could not confirm the response. Check the original operation.', 'تعذر تأكيد الرد. تحقق من العملية الأصلية.')
      : t('Could not load this view. Retry; your choices are retained.', 'تعذر تحميل العرض. أعد المحاولة؛ احتُفظ باختياراتك.'),
    storage_unavailable: t('This browser cannot store the recovery reference. Nothing was submitted. Allow site storage and try again.', 'تعذّر حفظ مرجع الاستعادة في المتصفح. لم يُرسل شيء. اسمح بتخزين الموقع وأعد المحاولة.'),
    storage_invalid: t('The recovery reference is invalid. Saving is blocked for this date.', 'مرجع الاستعادة غير صالح. الحفظ محظور لهذا التاريخ.'),
  };

  const initialLoading = busy && !data && !dates.length && !denied && !error && stage !== 'unknown';

  const messages = (
    <>
      {error && <p role="alert" className="journey-error">{errors[error] ?? errors.unavailable}</p>}
    </>
  );

  const context = data && (
    <div className="journey-card apex-planning-card">
      <div className="apex-studio-head">
        <div>
          <strong>{data.name}</strong>
          <p>{data.scheduled_day ?? data.day} · <bdi dir="ltr">{data.start}–{data.end}</bdi></p>
          {data.scheduled_day && data.scheduled_day !== day && <p>{t('Original occurrence:', 'التدريب الأصلي:')} <bdi>{day}</bdi></p>}
          <p>{data.context.branch_name} · <bdi dir="ltr">{data.timezone}</bdi></p>
        </div>
        <span className="badge apex-role-badge">
          {data.canceled ? t('Canceled · history retained', 'ملغى · السجل محفوظ') : data.published ? t('Published · assigned Trainer view', 'منشور · عرض المدرب المعيّن') : t('Draft · Owner only', 'مسودة · للمالك فقط')}
        </span>
      </div>
    </div>
  );

  const detail = (
    <section>
      {messages}
      {denied ? null : stage === 'unknown' ? (
        <div className="journey-card apex-focus-card">
          <h3>{t('Outcome uncertain', 'النتيجة غير مؤكدة')}</h3>
          <p>{t('Check the original operation before another save.', 'تحقق من العملية الأصلية قبل حفظ آخر.')}</p>
          <Button type="button" disabled={busy} onClick={() => void recover()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button>
        </div>
      ) : readFailed || !data ? (
        <div className="journey-card apex-focus-card">
          <Button type="button" disabled={busy} onClick={() => void read(false, false, true)}>{t('Load saved plan', 'تحميل الخطة المحفوظة')}</Button>
        </div>
      ) : (
        <>
          {context}
          {stage === 'detail' ? (
            <>
              <div className="journey-card apex-planning-card">
                <dl>
                  <dt>{t('Capacity', 'السعة')}</dt>
                  <dd>{data.capacity ?? t('Not set', 'لم تُحدد')}</dd>
                  <dt>{t('Trainer', 'المدرب')}</dt>
                  <dd>
                    {data.trainer?.name ?? t('Unassigned', 'غير معيّن')}
                    {data.trainer && !data.trainer.eligible && (
                      <p role="status">{t('Coverage unavailable: appointment is not active.', 'التغطية غير متاحة: التعيين غير نشط.')}</p>
                    )}
                  </dd>
                  <dt>{t('Roster', 'اللاعبون')}</dt>
                  <dd>{data.count}</dd>
                </dl>
                {data.players.length ? (
                  <ul>{data.players.map(x => <li key={x.id}>{x.name}</li>)}</ul>
                ) : (
                  <p>{t('No players on this roster page.', 'لا يوجد لاعبون في هذه الصفحة.')}</p>
                )}
                {data.more && (
                  <>
                    <p>{t('More roster members exist; this page is not the full roster.', 'يوجد لاعبون آخرون؛ هذه الصفحة ليست القائمة الكاملة.')}</p>
                    <Button type="button" disabled={busy} onClick={() => void read(true)}>{t('More roster members', 'لاعبون آخرون')}</Button>
                  </>
                )}
              </div>
              <div className="journey-card apex-focus-card">
                {data.attendance_locked && <p>{t('Attendance recorded: schedule, roster and publication are protected.', 'سُجّل حضور: الموعد والقائمة والنشر محمية.')}</p>}
                {data.published && !data.attendance_locked && <p role="status">{errors.published_locked}</p>}
                <div className="journey-actions">
                  <Button type="button" className="button" disabled={busy || data.published || data.canceled || data.attendance_locked} onClick={edit}>
                    {t('Plan this date', 'تخطيط هذا التاريخ')}
                  </Button>
                  {data?.attendance_event && (
                    <Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/attendance/${data.attendance_event}${ownerSessionSourceSuffix('#', returnTo ? { returnTo, from } : undefined)}`}>
                      {t('Open attendance', 'فتح الحضور')}
                    </Link>
                  )}
                  {classMediaEnabled && data.published && !data.canceled && data.attendance_event && (
                    <Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/class-media/${data.attendance_event}`}>
                      {t('Class photos', 'صور الحصة')}
                    </Link>
                  )}
                  <Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${program}/${day}/change`}>
                    {t('Move, cancel and history', 'النقل والإلغاء والسجل')}
                  </Link>
                  <Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${program}/publish`}>
                    {t('Publication and withdrawal', 'النشر والسحب')}
                  </Link>
                </div>
              </div>
            </>
          ) : intent && (
            <>
              {['stale', 'duplicate', 'conflict'].includes(error) && (
                <Button type="button" disabled={busy} onClick={() => void read(false, true, true)}>
                  {t('Compare current plan', 'مقارنة الخطة الحالية')}
                </Button>
              )}
              {stage === 'edit' ? (
                <form className="journey-card apex-planning-card" onSubmit={e => { e.preventDefault(); void review(); }}>
                  <fieldset disabled={busy}>
                    <label htmlFor="planning-capacity">{t('Capacity for this date', 'سعة هذا التاريخ')}</label>
                    <Input id="planning-capacity" type="number" required min="1" step="1" max="2147483647" value={intent.capacity} onChange={e => change({ capacity: e.target.value })} />
                    <p>{t('Trainer:', 'المدرب:')} {intent.trainer?.name ?? t('Unassigned', 'غير معيّن')}</p>
                    <Button type="button" onClick={() => change({ trainer: null })}>{t('Leave unassigned', 'اتركه غير معيّن')}</Button>
                    <fieldset>
                      <legend>{t('Existing roster', 'اللاعبون الحاليون')}</legend>
                      <p>{data.count} {t('total players', 'إجمالي اللاعبين')}</p>
                      {data.players.map(x => (
                        <label className="checkbox-row" key={x.id}>
                          <input
                            type="checkbox"
                            checked={!intent.remove.some(r => r.id === x.id)}
                            onChange={e => change({
                              remove: e.target.checked
                                ? intent.remove.filter(r => r.id !== x.id)
                                : [...intent.remove, x],
                            })}
                          />
                          {x.name}
                        </label>
                      ))}
                      {data.more && <Button type="button" onClick={() => void read(true)}>{t('More roster members', 'لاعبون آخرون')}</Button>}
                    </fieldset>
                    <div className="journey-actions">
                      <Button type="button" variant={kind === 'player' ? 'primary' : 'default'} aria-pressed={kind === 'player'} onClick={() => { setKind('player'); setSearched(false); setChoices([]); setQuery(''); }}>
                        {t('Find players', 'البحث عن لاعبين')}
                      </Button>
                      <Button type="button" variant={kind === 'trainer' ? 'primary' : 'default'} aria-pressed={kind === 'trainer'} onClick={() => { setKind('trainer'); setSearched(false); setChoices([]); setQuery(''); }}>
                        {t('Find Trainer', 'البحث عن مدرب')}
                      </Button>
                    </div>
                    <label htmlFor="planning-search">{t('Search names in this branch', 'البحث في أسماء هذا الفرع')}</label>
                    <Input
                      id="planning-search"
                      maxLength={80}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }}
                      value={query}
                      onChange={e => { setQuery(e.target.value); setChoices([]); setSearched(false); }}
                    />
                    <div className="journey-actions">
                      <Button type="button" onClick={() => void search()}>{t('Search', 'بحث')}</Button>
                    </div>
                    {choiceError ? (
                      <p role="alert">{t('Candidates could not be loaded. Retry Search.', 'تعذر تحميل المرشحين. أعد البحث.')}</p>
                    ) : searched && !choices.length ? (
                      <p>
                        {kind === 'trainer'
                          ? t('No eligible Trainer found. Leave unassigned or change the search; ended appointments cannot be restored here.', 'لم يُعثر على مدرب مؤهل. اتركه غير معيّن أو غيّر البحث؛ لا تُستعاد التعيينات المنتهية هنا.')
                          : t('No matching players found. Selected players are retained.', 'لم يُعثر على لاعبين مطابقين. بقي اللاعبون المختارون.')}
                      </p>
                    ) : (
                      <div className="journey-actions">
                        {choices.map(x => kind === 'trainer' ? (
                          <Button type="button" key={x.id} onClick={() => change({ trainer: x })}>{x.name}</Button>
                        ) : (
                          <label className="checkbox-row" key={x.id}>
                            <input
                              type="checkbox"
                              checked={x.enrolled ? !intent.remove.some(r => r.id === x.id) : intent.add.some(r => r.id === x.id)}
                              onChange={e => x.enrolled
                                ? change({ remove: e.target.checked ? intent.remove.filter(r => r.id !== x.id) : [...intent.remove.filter(r => r.id !== x.id), x] })
                                : change({ add: e.target.checked ? [...intent.add.filter(r => r.id !== x.id), x] : intent.add.filter(r => r.id !== x.id) })}
                            />
                            {x.name}
                          </label>
                        ))}
                      </div>
                    )}
                    {choiceMore && <Button type="button" onClick={() => void search(true)}>{t('More candidates', 'مرشحون آخرون')}</Button>}
                    <p>{t('Players to add:', 'اللاعبون للإضافة:')} {intent.add.map(x => x.name).join('، ') || t('None', 'لا يوجد')}</p>
                    <p>{t('Players to remove:', 'اللاعبون للإزالة:')} {intent.remove.map(x => x.name).join('، ') || t('None', 'لا يوجد')}</p>
                    <p>{t('This date only. No recurring enrollment or fee.', 'هذا التاريخ فقط. لا تسجيل متكرر أو رسوم.')}</p>
                    <Button className="button" type="submit">{t('Review changes', 'مراجعة التغييرات')}</Button>
                  </fieldset>
                </form>
              ) : (
                <div className="journey-card apex-focus-card">
                  <h3>{t('Before and after', 'قبل وبعد')}</h3>
                  <div className="apex-compare">
                    <div className="journey-card apex-planning-card">
                      <p>{t('Current capacity:', 'السعة الحالية:')} {data.capacity ?? '—'}</p>
                      <p>{t('Current Trainer:', 'المدرب الحالي:')} {data.trainer?.name ?? t('Unassigned', 'غير معيّن')}</p>
                      <p>{t('Players to remove:', 'اللاعبون للإزالة:')} {intent.remove.map(x => x.name).join('، ') || t('None', 'لا يوجد')}</p>
                    </div>
                    <div className="journey-card apex-planning-card">
                      <p>{t('New capacity:', 'السعة الجديدة:')} {intent.capacity}</p>
                      <p>{t('New Trainer:', 'المدرب الجديد:')} {intent.trainer?.name ?? t('Unassigned', 'غير معيّن')}</p>
                      <p>{t('Players to add:', 'اللاعبون للإضافة:')} {intent.add.map(x => x.name).join('، ') || t('None', 'لا يوجد')}</p>
                    </div>
                  </div>
                  <p>{t('Other dates remain unchanged. Current eligibility, capacity and conflicts are checked again at save.', 'تبقى التواريخ الأخرى كما هي. تُفحص الأهلية والسعة والتعارضات الحالية مجدداً عند الحفظ.')}</p>
                  <label className="checkbox-row">
                    <input type="checkbox" disabled={busy} checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
                    {t('I reviewed this date and these changes.', 'راجعت هذا التاريخ وهذه التغييرات.')}
                  </label>
                  <div className="journey-actions">
                    <Button type="button" className="button" disabled={busy || !confirmed || Boolean(error)} onClick={() => void save()}>
                      {t('Save draft plan', 'حفظ خطة المسودة')}
                    </Button>
                    <Button type="button" disabled={busy} onClick={() => { setStage('edit'); setConfirmed(false); setError(''); }}>
                      {t('Edit choices', 'تعديل الاختيارات')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );

  return (
    <WorkspaceShell
      role="owner"
      module="training"
      locale={locale}
      context={data?.context.academy_name ?? t('Academy workspace', 'مساحة الأكاديمية')}
      title={t('Training · Draft planning', 'التدريب · تخطيط المسودات')}
      homeHref={`/${locale}/workspace`}
      languageHref={languageHref}
      onNavigate={navigate}
      account={<UserButton />}
      navigation={ownerNavigation(locale, academy, 'training')}
    >
      {initialLoading ? (
        <SkeletonPage variant="detail" delayMs={150} label={t('Date planning', 'تخطيط التاريخ')} />
      ) : (
        <WorkspacePanes
          task={selected}
          arabic={ar}
          title={t('Date planning', 'تخطيط التاريخ')}
          inspector={detail}
          selected={selected}
          blocked={busy || stage === 'unknown'}
          onBack={back}
          selectionKey={stage}
          backLabel={
            stage === 'review'
              ? t('Back to editing', 'العودة إلى التعديل')
              : returnTo === 'calendar'
                ? t('Back to calendar', 'العودة إلى التقويم')
                : returnTo === 'home'
                  ? t('Back to academy home', 'العودة إلى رئيسية الأكاديمية')
                  : t('Back to dates', 'العودة للتواريخ')
          }
        >
          <header className="task-header apex-studio-head">
            <div>
              <h1>{selected ? t('Session plan', 'خطة الحصة') : t('Draft dates', 'تواريخ المسودات')}</h1>
              <p>{selected ? t('Inspect or update coach, capacity, roster, and attendance status for this training date.', 'معاينة أو تحديث المدرب والسعة والقائمة وحالة الحضور لهذا التاريخ.') : t('Private Owner planning · no publication, fees or notifications.', 'تخطيط خاص للمالك · لا نشر أو رسوم أو إشعارات.')}</p>
            </div>
          </header>
          {denied ? (
            <p role="alert">{errors.denied}</p>
          ) : !selected && (
            <section className="journey-card apex-planning-card">
              {dateError && <p role="alert">{t('Dates could not be loaded. Retry this view.', 'تعذر تحميل التواريخ. أعد تحميل العرض.')}</p>}
              <div className="journey-actions">
                <Button type="button" disabled={busy || stage === 'unknown'} onClick={() => void directory(dateFrom, dateAfter, true)}>
                  {t('Refresh dates', 'تحديث التواريخ')}
                </Button>
              </div>
              <table className="workspace-table">
                <caption>{dateFrom} · {t('28-day view', 'عرض ٢٨ يوماً')}</caption>
                <thead><tr><th>{t('Date / program', 'التاريخ / البرنامج')}</th><th>{t('Time', 'الوقت')}</th></tr></thead>
                <tbody>
                  {dates.map(x => (
                    <tr key={x.program_id + x.date}>
                      <th scope="row">
                        <Link
                          prefetch={false}
                          aria-disabled={busy || stage === 'unknown'}
                          onClick={e => openDate(e, x)}
                          href={`/${locale}/workspace/${academy}/programs/${x.program_id}/${x.date}?from=${dateFrom}${dateAfter ? `&after_day=${dateAfter.date}&after_program=${dateAfter.program_id}` : ''}`}
                        >
                          {x.scheduled_date ?? x.date} · {x.name}{x.canceled && t(' · Canceled', ' · ملغى')}
                        </Link>
                      </th>
                      <td><bdi dir="ltr">{x.start}–{x.end}</bdi></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!selected && !busy && !dateError && !dates.length && (
                <p>{t('No ready draft dates in this window.', 'لا توجد تواريخ مسودة جاهزة في هذه الفترة.')}</p>
              )}
              <div className="journey-actions">
                {dateAfter && <Button type="button" disabled={busy} onClick={() => void directory(dateFrom, null)}>{t('First date page', 'أول صفحة تواريخ')}</Button>}
                {dateMore && <Button type="button" disabled={busy} onClick={() => void directory(dateFrom, dates.at(-1) ?? null)}>{t('More dates', 'تواريخ أخرى')}</Button>}
              </div>
              <p><Link prefetch={false} onClick={navigate} href={`/${locale}/workspace/${academy}/programs`}>{t('Back to programs', 'العودة للبرامج')}</Link></p>
            </section>
          )}
        </WorkspacePanes>
      )}
    </WorkspaceShell>
  );
}
