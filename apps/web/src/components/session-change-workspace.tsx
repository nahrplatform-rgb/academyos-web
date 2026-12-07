"use client";
import Link from 'next/link';
import { ownerNavigation } from './owner-navigation';
import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { combineSignals, timeoutSignal } from '@/lib/abort-signal';
import { usePathname, useRouter } from 'next/navigation';
import { useUser, UserButton } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell, { useWorkspacePresentationLocale } from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { Button, Input } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import type { SessionChangeRead, SessionChangeIntent, SessionState } from '@/lib/session-changes';

type Props = { locale: string; academy: string; program: string; day: string };
type Review = { before: SessionState; after: SessionState; reason: string };
class Failure extends Error { constructor(public code: string) { super(code); } }

const definitive = [
  'denied', 'setup_required', 'invalid', 'limited', 'stale', 'conflict',
  'canceled', 'occupied', 'published_locked', 'started', 'invalid_time',
  'timezone', 'trainer_unavailable', 'full', 'overlap',
];

export default function SessionChangeWorkspace(props: Props) {
  const workspaceSubject = useWorkspaceSubject();
  const session = useUser();
  const subject = workspaceSubject ?? (session.isLoaded ? session.user?.id ?? null : null);
  const ar = props.locale === 'ar';
  const t = (en: string, a: string) => (ar ? a : en);
  const nextLocale = ar ? 'en' : 'ar';
  const title = t('Training · Session changes', 'التدريب · تغييرات التدريب');
  const langHref = `/${nextLocale}/workspace/${props.academy}/programs/${props.program}/${props.day}/change`;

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
    <ChangeJourney
      key={`${subject}:${props.academy}:${props.program}:${props.day}`}
      {...props}
      subject={subject}
    />
  );
}

function ChangeJourney({ locale: routeLocale, academy, program, day, subject }: Props & { subject: string }) {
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
      : `/${nextLocale}/workspace/${academy}/programs/${program}/${day}/change`;

  const [data, setData] = useState<SessionChangeRead | null>(null);
  const [intent, setIntent] = useState<SessionChangeIntent | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [ack, setAck] = useState(false);
  const [stage, setStage] = useState<'detail' | 'edit' | 'review' | 'unknown'>('detail');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [originalOutcome, setOriginalOutcome] = useState<'cancelled' | 'confirmed' | null>(null);
  const [denied, setDenied] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const lock = useRef(false);
  const live = useRef(false);
  const controllers = useRef(new Set<AbortController>());
  const key = `session-change:${subject}:${academy}:${program}:${day}`;

  useEffect(() => {
    live.current = true;
    const set = controllers.current;
    return () => {
      live.current = false;
      set.forEach(c => c.abort());
    };
  }, []);

  function invalidateWorkspaceReads() {
    readOwner.invalidatePath('/api/programs');
    readOwner.invalidatePath('/api/planning');
    readOwner.invalidatePath('/api/experience');
  }

  async function call<T>(body: Record<string, unknown>): Promise<T> {
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const r = await fetch('/api/session-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: combineSignals([controller.signal, timeoutSignal(15000)]),
        body: JSON.stringify({ academy, ...body }),
      });
      const d = await r.json();
      if (!live.current) throw new Failure('aborted');
      if (!r.ok || d.error || d.data?.error) throw new Failure(d.error ?? d.data?.error ?? 'unavailable');
      return d.data as T;
    } finally {
      controllers.current.delete(controller);
    }
  }

  function fail(e: unknown) {
    const code = e instanceof Failure ? e.code : 'unavailable';
    setError(code);
    setAck(false);
    if (['denied', 'setup_required'].includes(code)) {
      setDenied(true);
      setData(null);
      setIntent(null);
      setReview(null);
      setSavedNotice(false);
      setOriginalOutcome(null);
    }
  }

  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      if (live.current) fail(e);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }

  async function read(after?: string, background = false) {
    if (!background) setReadFailed(true);
    try {
      const r = await call<SessionChangeRead>({ action: 'read', program, day, after });
      setData(r);
      setDenied(false);
      setReadFailed(false);
    } catch (e) {
      if (live.current) setReadFailed(true);
      throw e;
    }
  }

  function forget() {
    try { sessionStorage.removeItem(key); } catch {}
    setPending(null);
  }

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) {
        void run(async () => {
          const op = sessionStorage.getItem(key);
          if (op && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(op)) {
            setPending(op);
            setStage('unknown');
          }
          await read();
        });
      }
    });
    return () => { mounted = false; };
    // Actor and target changes remount the complete private journey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useEffectEvent(() => {
    if (lock.current || stage === 'unknown') return;
    setReview(null);
    setAck(false);
    if (stage === 'review') setStage('edit');
    void run(() => read(undefined, true));
  });
  useEffect(() => listenForVisibleResume(() => refresh()), []);

  function start(kind: 'move' | 'cancel') {
    if (!data || busy || pending) return;
    setIntent({ kind, date: data.plan.scheduled_day, start: data.plan.start, end: data.plan.end, reason: '' });
    setReview(null);
    setAck(false);
    setError('');
    setSavedNotice(false);
    setOriginalOutcome(null);
    setStage('edit');
  }

  function edit(p: Partial<SessionChangeIntent>) {
    setIntent(v => (v ? { ...v, ...p } : v));
    setReview(null);
    setAck(false);
    setError('');
  }

  function body() {
    if (!data || !intent) return {};
    return {
      program,
      day,
      schedule_version: data.plan.schedule_version,
      version: data.plan.version,
      head: data.head,
      kind: intent.kind,
      date: intent.kind === 'move' ? intent.date : null,
      start: intent.kind === 'move' ? intent.start : null,
      end: intent.kind === 'move' ? intent.end : null,
      reason: intent.reason,
    };
  }

  async function preview() {
    await run(async () => {
      const r = await call<Review>({ action: 'review', ...body() });
      setReview(r);
      setAck(false);
      setStage('review');
    });
  }

  async function save() {
    if (!review || !ack || !intent) return;
    await run(async () => {
      const op = crypto.randomUUID();
      sessionStorage.setItem(key, op);
      setPending(op);
      try {
        await call({ action: 'save', ...body(), op });
      } catch (e) {
        if (e instanceof Failure && definitive.includes(e.code)) {
          forget();
          setStage('edit');
          setReview(null);
          throw e;
        }
        setStage('unknown');
        throw e;
      }
      forget();
      invalidateWorkspaceReads();
      setStage('detail');
      setIntent(null);
      setReview(null);
      setSavedNotice(true);
      showToast(t('Session change saved.', 'حُفظ تغيير التدريب.'), 'success');
      setData(null);
      await read();
    });
  }

  async function reconcile() {
    if (!pending) return;
    await run(async () => {
      const r = await call<{ cancelled?: boolean }>({ action: 'reconcile', op: pending });
      forget();
      invalidateWorkspaceReads();
      setStage('detail');
      setIntent(null);
      setReview(null);
      setSavedNotice(!r.cancelled);
      setOriginalOutcome(r.cancelled ? 'cancelled' : 'confirmed');
      setData(null);
      await read();
    });
  }

  async function confirmDiscard(): Promise<boolean> {
    if (!intent) return true;
    return confirm({
      title: t('Discard unsaved changes?', 'تجاهل التغييرات غير المحفوظة؟'),
      description: t('Your unsaved session change draft will be lost.', 'ستُفقد مسودة تغيير التدريب غير المحفوظة.'),
      confirmLabel: t('Discard', 'تجاهل'),
      cancelLabel: t('Keep editing', 'متابعة التعديل'),
      tone: 'destructive',
    });
  }

  function navigate(e: MouseEvent<HTMLAnchorElement>) {
    if (switchLanguage(e)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (busy || pending || stage === 'unknown') return;
    const href = e.currentTarget.getAttribute('href');
    if (!href) return;
    void (async () => {
      if (!(await confirmDiscard())) return;
      router.push(href);
    })();
  }

  const errors: Record<string, string> = {
    denied: t('Access unavailable. Check your account and workspace.', 'الصلاحية غير متاحة. تحقق من الحساب ومساحة العمل.'),
    setup_required: t('Complete initial setup first.', 'أكمل الإعداد الأولي أولاً.'),
    invalid: t('Check the date, same-day times and reason.', 'تحقق من التاريخ والأوقات في اليوم نفسه والسبب.'),
    timezone: t('This local time does not exist or is ambiguous. Choose another time.', 'هذا الوقت المحلي غير موجود أو ملتبس. اختر وقتاً آخر.'),
    published_locked: t('Withdraw this published date before changing it.', 'اسحب نشر هذا التاريخ قبل تغييره.'),
    canceled: t('This date is canceled. Its history is retained.', 'هذا التاريخ ملغى. احتُفظ بسجله.'),
    started: t('The current or proposed session has started. It cannot be changed here.', 'بدأ التدريب الحالي أو المقترح. لا يمكن تغييره هنا.'),
    occupied: t('This program already has an active date on that day. Choose another day.', 'يوجد تدريب نشط لهذا البرنامج في ذلك اليوم. اختر يوماً آخر.'),
    overlap: t('The Trainer or a player has an overlapping plan. Choose another time.', 'لدى المدرب أو لاعب خطة متداخلة. اختر وقتاً آخر.'),
    trainer_unavailable: t('The saved Trainer appointment is inactive. Correct the private plan first.', 'تعيين المدرب المحفوظ غير نشط. صحح الخطة الخاصة أولاً.'),
    full: t('The saved roster exceeds capacity. Correct the private plan first.', 'تتجاوز القائمة المحفوظة السعة. صحح الخطة الخاصة أولاً.'),
    stale: t('The date, plan or publication changed. Reload the current date and review again.', 'تغير التاريخ أو الخطة أو النشر. حمّل التاريخ الحالي وراجع مجدداً.'),
    conflict: t('The original operation conflicts. Check its outcome before replacing it.', 'تعارضت العملية الأصلية. تحقق من نتيجتها قبل استبدالها.'),
    limited: t('Too many requests. Wait, then retry. Your choices remain.', 'طلبات كثيرة. انتظر ثم أعد المحاولة. بقيت اختياراتك.'),
  };

  const state = (v: SessionState) => (
    <p><bdi>{v.date} · {v.start}–{v.end}</bdi> · {v.canceled ? t('Canceled', 'ملغى') : t('Private', 'خاص')}</p>
  );

  const initialLoading = busy && !data && !denied && !error && !pending && !originalOutcome;

  const messages = (
    <>
      {originalOutcome && !pending && !denied && (
        <p role="status">{originalOutcome === 'cancelled'
          ? t('Original operation did not commit and is cancelled.', 'لم تُحفظ العملية الأصلية وحُسم إلغاؤها.')
          : t('Original change confirmed.', 'تأكد التغيير الأصلي.')}</p>
      )}
      {savedNotice && readFailed && error && !denied && (
        <p role="alert" className="journey-error">
          {t('Change confirmed; the current read failed. Load the current date instead of saving again.', 'تأكد التغيير؛ فشلت القراءة الحالية. حمّل التاريخ الحالي ولا تحفظ مجدداً.')}
        </p>
      )}
      {error && !(savedNotice && error === 'unavailable') && (
        <p role="alert" className="journey-error">
          {errors[error] ?? t('Could not confirm this request. No success is assumed.', 'تعذر تأكيد الطلب. لا يُفترض نجاح العملية.')}
        </p>
      )}
    </>
  );

  const inspector = (
    <section>
      {messages}
      {data && !readFailed && !denied && stage === 'detail' && (
        <div className="journey-card apex-planning-card">
          <div className="apex-studio-head">
            <div>
              <h2>{data.plan.name}</h2>
              <p><bdi>{data.plan.scheduled_day} · {data.plan.start}–{data.plan.end}</bdi></p>
              <p>{data.plan.context.branch_name} · <bdi>{data.plan.timezone}</bdi></p>
            </div>
            <span className="badge apex-role-badge">
              {data.plan.canceled ? t('Canceled', 'ملغى') : data.plan.attendance_locked ? t('Protected', 'محمي') : data.plan.published ? t('Published', 'منشور') : t('Private', 'خاص')}
            </span>
          </div>
          {data.plan.canceled && <p>{errors.canceled}</p>}
          <div className="journey-actions">
            <Button disabled={busy || !!pending || data.plan.canceled || data.plan.published || data.plan.attendance_locked} onClick={() => start('move')}>
              {t('Move this date', 'نقل هذا التاريخ')}
            </Button>
            <Button disabled={busy || !!pending || data.plan.canceled || data.plan.published || data.plan.attendance_locked} onClick={() => start('cancel')}>
              {t('Cancel this date', 'إلغاء هذا التاريخ')}
            </Button>
          </div>
          {data.plan.attendance_locked && <p>{t('Attendance protects this session from changes.', 'الحضور يحمي هذا التدريب من التغيير.')}</p>}
          {data.plan.published && !data.plan.attendance_locked && (
            <p>
              {errors.published_locked}{' '}
              <a onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${program}/publish`}>
                {t('Publication and withdrawal', 'النشر والسحب')}
              </a>
            </p>
          )}
        </div>
      )}
      {denied ? null : stage === 'unknown' ? (
        <div className="journey-card apex-focus-card">
          <h2>{t('Outcome unknown', 'النتيجة غير معروفة')}</h2>
          <p>{t('Check the original operation before another change.', 'تحقق من العملية الأصلية قبل تغيير آخر.')}</p>
          <Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button>
        </div>
      ) : readFailed || !data ? (
        <div className="journey-card apex-focus-card">
          <Button disabled={busy} onClick={() => void run(() => read())}>{t('Load current date', 'تحميل التاريخ الحالي')}</Button>
        </div>
      ) : stage === 'edit' && intent ? (
        <form className="journey-card apex-planning-card" onSubmit={e => { e.preventDefault(); void preview(); }}>
          <h2>{intent.kind === 'move' ? t('Move this date', 'نقل هذا التاريخ') : t('Cancel this date', 'إلغاء هذا التاريخ')}</h2>
          <fieldset disabled={busy}>
            {intent.kind === 'move' && (
              <>
                <label>{t('New date', 'التاريخ الجديد')}<Input type="date" required value={intent.date} onChange={e => edit({ date: e.target.value })} /></label>
                <label>{t('Start time', 'وقت البداية')}<Input type="time" required value={intent.start} onChange={e => edit({ start: e.target.value })} /></label>
                <label>{t('End time — same day', 'وقت النهاية — اليوم نفسه')}<Input type="time" required value={intent.end} onChange={e => edit({ end: e.target.value })} /></label>
              </>
            )}
            <label>{t('Reason', 'السبب')}<Input required maxLength={240} value={intent.reason} onChange={e => edit({ reason: e.target.value })} /></label>
            <p>
              {intent.kind === 'move'
                ? t('Only this occurrence moves. Trainer, capacity and the exact roster stay attached. It remains private until separately published.', 'يُنقل هذا التدريب فقط. يبقى المدرب والسعة وقائمة اللاعبين نفسها مرتبطة به. يبقى خاصاً حتى نشره بصورة منفصلة.')
                : t('History and roster are retained. Cancellation frees the slot; it creates no makeup session or financial change.', 'يبقى السجل وقائمة اللاعبين. يحرر الإلغاء الموعد؛ ولا ينشئ تدريباً تعويضياً أو تغييراً مالياً.')}
            </p>
            <div className="journey-actions">
              <Button className="button" type="submit">{t('Review change', 'مراجعة التغيير')}</Button>
              <Button type="button" onClick={() => { setIntent(null); setStage('detail'); setError(''); }}>{t('Back to date', 'العودة للتاريخ')}</Button>
            </div>
          </fieldset>
        </form>
      ) : stage === 'review' && review ? (
        <div className="journey-card apex-focus-card">
          <h2>{t('Review this change', 'مراجعة هذا التغيير')}</h2>
          <div className="apex-compare">
            <div className="journey-card apex-planning-card"><h3>{t('Before', 'قبل')}</h3>{state(review.before)}</div>
            <div className="journey-card apex-planning-card"><h3>{t('After', 'بعد')}</h3>{state(review.after)}</div>
          </div>
          <p>{t('Reason:', 'السبب:')} {review.reason}</p>
          <p>{data.plan.trainer?.name ?? t('Unassigned', 'غير معيّن')} · {t('Capacity', 'السعة')}: {data.plan.capacity ?? '—'} · {t('Players', 'اللاعبون')}: {data.plan.count}</p>
          <ul>{data.plan.players.map(x => <li key={x.id}>{x.name}</li>)}</ul>
          {data.plan.more && <p>{t('Only the first roster page is shown. The entire saved roster is retained.', 'تُعرض أول صفحة للاعبين فقط. تبقى القائمة المحفوظة كاملة.')}</p>}
          <p>{t('Trainer, capacity and roster are retained. All other dates remain unchanged.', 'يبقى المدرب والسعة وقائمة اللاعبين. لا تتغير التواريخ الأخرى.')}</p>
          <label className="checkbox-row">
            <input type="checkbox" disabled={busy} checked={ack} onChange={e => setAck(e.target.checked)} />
            {t('I reviewed this occurrence and the change.', 'راجعت هذا التدريب والتغيير.')}
          </label>
          <div className="journey-actions">
            <Button className="button" disabled={busy || !ack || !!error} onClick={() => void save()}>
              {intent?.kind === 'cancel' ? t('Confirm cancellation', 'تأكيد الإلغاء') : t('Confirm move', 'تأكيد النقل')}
            </Button>
            <Button disabled={busy} onClick={() => { setStage('edit'); setReview(null); setAck(false); }}>{t('Edit choices', 'تعديل الاختيارات')}</Button>
          </div>
        </div>
      ) : (
        <div className="journey-card apex-planning-card">
          <h2>{t('Change history', 'سجل التغييرات')}</h2>
          {data.history.length ? data.history.map(h => (
            <article className="journey-card apex-planning-card" key={h.id}>
              <h3>{h.kind === 'move' ? t('Moved', 'نُقل') : t('Canceled', 'أُلغي')}</h3>
              <p>
                <time dateTime={h.created_at}>
                  {new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: data.plan.timezone }).format(new Date(h.created_at))}
                </time>
              </p>
              {state(h.before_state)}
              {state(h.after_state)}
              <p>{h.reason}</p>
            </article>
          )) : <p>{t('No moves or cancellations yet.', 'لا نقل أو إلغاء بعد.')}</p>}
          <div className="journey-actions">
            <Button disabled={busy} onClick={() => void run(() => read())}>{t('First history page', 'أول صفحة سجل')}</Button>
            {data.more && <Button disabled={busy} onClick={() => void run(() => read(data.history.at(-1)?.id))}>{t('More history', 'سجل آخر')}</Button>}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <WorkspaceShell
      role="owner"
      module="training"
      locale={locale}
      context={data?.plan.context.academy_name ?? t('Academy workspace', 'مساحة الأكاديمية')}
      title={t('Training · Session changes', 'التدريب · تغييرات التدريب')}
      homeHref={`/${locale}/workspace`}
      languageHref={languageHref}
      onNavigate={navigate}
      account={<UserButton />}
      navigation={ownerNavigation(locale, academy, 'training')}
    >
      {initialLoading ? (
        <SkeletonPage variant="detail" delayMs={150} label={t('Session date', 'تاريخ التدريب')} />
      ) : (
        <WorkspacePanes
          arabic={ar}
          title={t('Change this date', 'تغيير هذا التاريخ')}
          selected
          selectionKey={stage}
          blocked={busy || !!pending}
          onBack={() => {
            if (stage === 'review') {
              setStage('edit');
              setAck(false);
            } else if (stage === 'edit') {
              void (async () => {
                if (await confirmDiscard()) {
                  setStage('detail');
                  setIntent(null);
                }
              })();
            } else {
              router.push(`/${locale}/workspace/${academy}/programs/${program}/${day}`);
            }
          }}
          inspector={inspector}
        >
          <header className="task-header apex-studio-head">
            <h1>{t('Session date', 'تاريخ التدريب')}</h1>
          </header>
          {denied ? (
            <p role="alert">{errors.denied}</p>
          ) : data && !readFailed ? (
            <section className="journey-card apex-planning-card">
              <div className="apex-studio-head">
                <div>
                  <h2>{data.plan.name}</h2>
                  <p><bdi>{data.plan.scheduled_day} · {data.plan.start}–{data.plan.end}</bdi></p>
                  {data.plan.scheduled_day !== day && <p>{t('Original occurrence:', 'التدريب الأصلي:')} <bdi>{day}</bdi></p>}
                  <p>{data.plan.context.branch_name} · <bdi>{data.plan.timezone}</bdi></p>
                </div>
                <span className="badge apex-role-badge">
                  {data.plan.canceled ? t('Canceled · history retained', 'ملغى · السجل محفوظ') : data.plan.attendance_locked ? t('Attendance protected', 'محمي بالحضور') : data.plan.published ? t('Published · withdraw first', 'منشور · اسحب النشر أولاً') : t('Private · Owner only', 'خاص · للمالك فقط')}
                </span>
              </div>
              <dl>
                <dt>{t('Trainer', 'المدرب')}</dt>
                <dd>{data.plan.trainer?.name ?? t('Unassigned', 'غير معيّن')}</dd>
                <dt>{t('Capacity / players', 'السعة / اللاعبون')}</dt>
                <dd>{data.plan.capacity ?? '—'} / {data.plan.count}</dd>
              </dl>
              <p>
                <a onClick={navigate} href={`/${locale}/workspace/${academy}/programs/${program}/${day}?from=${data.plan.scheduled_day}`}>
                  {t('Plan and roster', 'الخطة واللاعبون')}
                </a>
              </p>
            </section>
          ) : (
            <div className="journey-card apex-focus-card">
              <Button disabled={busy} onClick={() => void run(() => read())}>{t('Load current date', 'تحميل التاريخ الحالي')}</Button>
            </div>
          )}
        </WorkspacePanes>
      )}
    </WorkspaceShell>
  );
}
