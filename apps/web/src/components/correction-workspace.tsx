"use client";
import Link from 'next/link';
import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { combineSignals, timeoutSignal } from '@/lib/abort-signal';
import { useUser, UserButton } from '@clerk/nextjs';
import { usePathname, useRouter } from 'next/navigation';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell, { useWorkspacePresentationLocale } from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { ownerNavigation } from './owner-navigation';
import { Button, Select } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import { ownerTodayTaskReturn, useOwnerTodayReviewSource } from '@/lib/owner-session-navigation';
import {
  isCorrectionReceipt,
  type CorrectionContext,
  type CorrectionDetail,
  type CorrectionList,
  type CorrectionRow,
  type CorrectionHistory,
  type CorrectionReceipt,
} from '@/lib/corrections';

type Props = { locale: string; academy: string; event?: string; player?: string; initialRequest?: string };
type Pending = { op: string; event: string };
class Failure extends Error { constructor(public code: string) { super(code); } }
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export default function CorrectionWorkspace(props: Props) {
  const workspaceSubject = useWorkspaceSubject();
  const session = useUser();
  const subject = workspaceSubject ?? (session.isLoaded ? session.user?.id ?? null : null);
  const ar = props.locale === 'ar';
  const t = (en: string, a: string) => (ar ? a : en);
  const nextLocale = ar ? 'en' : 'ar';
  const title = t('Attendance corrections', 'تصحيحات الحضور');
  const langHref = `/${nextLocale}/workspace/${props.academy}/attendance/corrections`;

  if (!subject && !session.isLoaded) {
    return (
      <WorkspaceShell
        role="workspace"
        module="attendance"
        locale={props.locale}
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={langHref}
        navigation={ownerNavigation(props.locale, props.academy, 'corrections')}
        account={<UserButton />}
      >
        <SkeletonPage variant="table" delayMs={150} label={title} />
      </WorkspaceShell>
    );
  }

  if (!subject) {
    return (
      <WorkspaceShell
        role="workspace"
        module="attendance"
        locale={props.locale}
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={langHref}
        navigation={ownerNavigation(props.locale, props.academy, 'corrections')}
        account={<UserButton />}
      >
        <section className="journey-card apex-focus-card">
          <p role="alert">{t('Sign in to continue.', 'سجّل الدخول للمتابعة.')}</p>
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
    <CorrectionJourney
      {...props}
      subject={subject}
      key={`${subject}:${props.academy}:${props.event}:${props.player}:${props.initialRequest}`}
    />
  );
}

function CorrectionJourney({ locale: routeLocale, academy, event, player, initialRequest, subject }: Props & { subject: string }) {
  const reviewSource = useOwnerTodayReviewSource();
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
      : `/${nextLocale}/workspace/${academy}/attendance/corrections`;

  const [list, setList] = useState<CorrectionList | null>(null);
  const [selected, setSelected] = useState<CorrectionContext | CorrectionDetail | null>(null);
  const [history, setHistory] = useState<CorrectionHistory | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [scope, setScope] = useState('pending');
  const [cursor, setCursor] = useState<{ after_at: string; after_id: string } | null>(null);
  const [pages, setPages] = useState<({ after_at: string; after_id: string } | null)[]>([]);
  const [stage, setStage] = useState<'detail' | 'edit' | 'review' | 'unknown'>('detail');
  const [reason, setReason] = useState('');
  const [choice, setChoice] = useState('approved');
  const [ack, setAck] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [denied, setDenied] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const resultTarget = useRef<{ receipt: CorrectionReceipt; originalOp?: string } | null>(null);
  const live = useRef(false);
  const lock = useRef(false);
  const controllers = useRef(new Set<AbortController>());
  const opener = useRef('');
  const key = `corrections:v1:${subject}:${academy}`;
  const dirty = stage === 'edit' || stage === 'review';
  const uncertain = !!pending || stage === 'unknown';
  const request = selected && 'id' in selected ? selected : null;

  useEffect(() => {
    live.current = true;
    const current = controllers.current;
    return () => {
      live.current = false;
      current.forEach(c => c.abort());
    };
  }, []);

  async function call<T>(body: Record<string, unknown>): Promise<T> {
    const c = new AbortController();
    controllers.current.add(c);
    try {
      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ academy, event: event ?? null, ...body }),
        cache: 'no-store',
        signal: combineSignals([c.signal, timeoutSignal(15000)]),
      });
      const value = await response.json();
      if (!live.current) throw new Failure('aborted');
      if (!response.ok || value.error || value.data?.error) {
        throw new Failure(value.error ?? value.data?.error ?? 'unavailable');
      }
      return value.data as T;
    } finally {
      controllers.current.delete(c);
    }
  }

  function fail(e: unknown) {
    const code = e instanceof Failure ? e.code : 'unavailable';
    setError(code);
    setAck(false);
    if (code === 'denied') {
      resultTarget.current = null;
      setDenied(true);
      setSelected(null);
      setList(null);
      setHistory(null);
      setReason('');
      setSavedNotice(false);
      setStage('detail');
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

  async function readList(next = cursor, filter = scope, background = false) {
    if (!background) setReadFailed(true);
    try {
      const value = await call<CorrectionList>({ action: 'correction_list', scope: filter, ...next });
      setList(value);
      setDenied(false);
      setReadFailed(false);
    } catch (e) {
      if (live.current) setReadFailed(true);
      throw e;
    }
  }

  async function readSelected(ev: string, id: string, isPlayer = false, background = false) {
    if (!background) {
      setReadFailed(true);
      setHistory(null);
    }
    try {
      const value = await call<CorrectionDetail>({
        action: isPlayer ? 'correction_context' : 'correction_detail',
        event: ev,
        ...(isPlayer ? { player: id } : { request: id }),
      });
      if (background) setHistory(null);
      setSelected(value);
      setDenied(false);
      setReadFailed(false);
    } catch (e) {
      if (live.current) setReadFailed(true);
      throw e;
    }
  }

  async function readInitial(background = false) {
    if (event && initialRequest) {
      await readSelected(event, initialRequest, false, background);
      return;
    }
    await readList(null, scope, background);
    if (event && player) await readSelected(event, player, true, background);
  }

  async function reload(background = false) {
    if (resultTarget.current) {
      const { receipt, originalOp } = resultTarget.current;
      await showResult(receipt, originalOp);
      return;
    }
    if (!selected) {
      await readInitial(background);
      return;
    }
    await readSelected(selected.event, request?.id ?? selected.player, !request, background);
    if (!initialRequest) await readList(cursor, scope, background);
  }

  async function abandon(): Promise<boolean> {
    if (!dirty) return true;
    return confirm({
      title: t('Discard unsaved correction?', 'تجاهل التصحيح غير المحفوظ؟'),
      description: t('Your unsaved correction reason and review will be discarded.', 'سيُفقد سبب التصحيح والمراجعة غير المحفوظين.'),
      confirmLabel: t('Discard', 'تجاهل'),
      cancelLabel: t('Keep editing', 'متابعة التعديل'),
      tone: 'destructive',
    });
  }

  function clear() {
    resultTarget.current = null;
    setSelected(null);
    setReason('');
    setStage('detail');
    setHistory(null);
    setHistoryFailed(false);
    setAck(false);
    setSavedNotice(false);
    setError('');
  }

  function forget() {
    try { sessionStorage.removeItem(key); } catch {}
    setPending(null);
  }

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      void run(async () => {
        let recovery: Pending | null = null;
        try {
          const raw = sessionStorage.getItem(key);
          if (raw) {
            const v = JSON.parse(raw);
            if (typeof v.op === 'string' && uuid.test(v.op) && typeof v.event === 'string' && uuid.test(v.event)) {
              recovery = v;
            }
          }
        } catch {}
        if (recovery) {
          setPending(recovery);
          setStage('unknown');
          return;
        }
        await readInitial();
      });
    });
    return () => { mounted = false; };
    // A subject/academy/event/player remount aborts private reads and clears draft state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useEffectEvent(() => {
    if (!lock.current && !dirty && !uncertain) void run(() => reload(true));
  });

  useEffect(() => {
    const stopResume = listenForVisibleResume(() => refresh());
    const onOnline = () => refresh();
    window.addEventListener('online', onOnline);
    return () => {
      stopResume();
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    if (!dirty && !uncertain) return;
    const guard = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty, uncertain]);

  function navigate(e: MouseEvent<HTMLAnchorElement>) {
    if (switchLanguage(e)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const href = e.currentTarget.getAttribute('href');
    if (!href) return;
    if (denied) {
      router.push(href);
      return;
    }
    if (busy || uncertain) return;
    void (async () => {
      if (!(await abandon())) return;
      router.push(href);
    })();
  }

  async function pick(r: CorrectionRow) {
    if (busy || uncertain) return;
    if (!(await abandon())) return;
    clear();
    await run(() => readSelected(r.event, r.id));
  }

  async function showResult(receipt: CorrectionReceipt, originalOp?: string) {
    resultTarget.current = { receipt, originalOp };
    setStage('detail');
    setReason('');
    setHistory(null);
    setSavedNotice(true);
    if (originalOp && receipt.request !== originalOp && receipt.state === 'pending') {
      showToast(t('Existing pending request opened; no duplicate was created.', 'فُتح الطلب المعلق الموجود؛ لم يُنشأ طلب مكرر.'), 'info');
    } else {
      showToast(t('Correction saved.', 'حُفظ التصحيح.'), 'success');
    }
    await readSelected(receipt.event, receipt.request);
    if (!initialRequest) await readList();
    resultTarget.current = null;
  }

  async function save() {
    if (!selected || !ack || uncertain) return;
    await run(async () => {
      const op = crypto.randomUUID();
      const value = { op, event: selected.event };
      try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { throw new Failure('storage_unavailable'); }
      setPending(value);
      try {
        const result = await call({
          action: request ? 'correction_decide' : 'correction_submit',
          event: selected.event,
          ...(request ? { request: request.id, choice } : { player: selected.player, version: selected.version }),
          reason: reason.trim(),
          op,
        });
        if (
          !isCorrectionReceipt(result, selected.event) ||
          result.player !== selected.player ||
          (request && result.request !== request.id) ||
          (request && result.state !== choice)
        ) {
          throw new Failure('unavailable');
        }
        forget();
        readOwner.invalidatePath('/api/experience');
        try { await showResult(result, op); } catch (e) { setReadFailed(true); fail(e); }
      } catch (e) {
        const code = e instanceof Failure ? e.code : 'unavailable';
        if (['denied', 'invalid', 'limited', 'conflict', 'stale', 'expired', 'ineligible', 'approved', 'rejected', 'window_closed'].includes(code)) {
          forget();
          setStage('detail');
          setReason('');
          fail(e);
          if (code !== 'denied') await reload();
        } else {
          setStage('unknown');
          fail(e);
        }
      }
    });
  }

  async function reconcile() {
    if (!pending) return;
    await run(async () => {
      const r = await call({ action: 'correction_reconcile', event: pending.event, op: pending.op });
      if (r && typeof r === 'object' && 'cancelled' in r && r.cancelled === true) {
        forget();
        setAck(false);
        setSavedNotice(false);
        showToast(t('Original operation did not commit and is fenced.', 'لم تُحفظ العملية الأصلية وأُوقفت.'), 'info');
        if (!initialRequest) await readList();
        if (selected) {
          await readSelected(selected.event, request?.id ?? selected.player, !request);
          setStage(reason.trim() ? 'edit' : 'detail');
        } else {
          setStage('detail');
          if (initialRequest && event) await readSelected(event, initialRequest);
          else if (event && player) await readSelected(event, player, true);
        }
      } else if (isCorrectionReceipt(r, pending.event)) {
        forget();
        readOwner.invalidatePath('/api/experience');
        await showResult(r, pending.op);
      } else {
        throw new Failure('unavailable');
      }
    });
  }

  async function loadHistory(next?: { after_at: string; after_id: string }) {
    if (!request) return;
    setHistoryFailed(false);
    try {
      setHistory(await call<CorrectionHistory>({ action: 'correction_history', event: request.event, request: request.id, ...next }));
    } catch (e) {
      setHistoryFailed(true);
      throw e;
    }
  }

  const status = (s: string | null) => s === 'present' ? t('Present', 'حاضر') : s === 'absent' ? t('Absent', 'غائب') : t('Unmarked', 'لم يُسجّل');
  const states: Record<string, string> = {
    pending: t('Pending', 'بانتظار القرار'),
    approved: t('Approved', 'موافق عليه'),
    rejected: t('Rejected', 'مرفوض'),
    stale: t('Stale — attendance changed', 'متقادم — تغير الحضور'),
    expired: t('Expired — deadline passed', 'منتهٍ — انتهت المهلة'),
    ineligible: t('Requester no longer eligible', 'مقدم الطلب لم يعد مؤهلاً'),
  };
  const labels: Record<string, string> = {
    denied: t('Access unavailable. Check your current account and workspace.', 'الصلاحية غير متاحة. تحقق من الحساب ومساحة العمل.'),
    window_closed: t('Recording window is closed or has not started. A request cannot extend it.', 'فترة التسجيل مغلقة أو لم تبدأ. الطلب لا يمددها.'),
    stale: t('Attendance changed. Your decision was not applied. Review the current result.', 'تغير الحضور. لم يُطبق قرارك. راجع النتيجة الحالية.'),
    ineligible: t('The original Trainer appointment changed. This request cannot be approved.', 'تغير تعيين المدرب الأصلي. لا يمكن الموافقة على هذا الطلب.'),
    expired: t('The attendance deadline passed. This request cannot be approved.', 'انتهت مهلة الحضور. لا يمكن الموافقة على هذا الطلب.'),
    approved: t('Another Owner already approved this request. Your decision was not applied.', 'وافق مالك آخر على الطلب. لم يُطبق قرارك.'),
    rejected: t('Another Owner already rejected this request. Your decision was not applied.', 'رفض مالك آخر الطلب. لم يُطبق قرارك.'),
    invalid: t('Check the correction and required reason.', 'راجع التصحيح والسبب المطلوب.'),
    conflict: t('Operation conflict. Recheck current state and the original operation.', 'تعارض العملية. راجع الحالة الحالية والعملية الأصلية.'),
    limited: t('Too many requests. Wait briefly and retry.', 'طلبات كثيرة. انتظر قليلاً وأعد المحاولة.'),
    storage_unavailable: t('Browser recovery storage is unavailable. Nothing was submitted.', 'تخزين استعادة العملية غير متاح. لم يُرسل شيء.'),
  };

  const format = (date: string) =>
    new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: selected?.projection.timezone ?? 'UTC',
    }).format(new Date(date));

  const messages = (
    <>
      {savedNotice && readFailed && error && (
        <p role="alert">
          {t('Save confirmed; reading failed. Retry reading instead of saving again.', 'تأكد الحفظ؛ فشلت القراءة. أعد القراءة وليس الحفظ.')}
        </p>
      )}
      {error && !(savedNotice && error === 'unavailable') && (
        <p role="alert">{labels[error] ?? t('Service unavailable. No success is assumed.', 'الخدمة غير متاحة. لا نفترض نجاح العملية.')}</p>
      )}
    </>
  );

  const canRequest = selected && !request && !selected.owner && selected.version > 0 && selected.open && !selected.existing;
  const canDecide = request && request.owner && !request.self && request.state === 'pending' && request.open;

  const detail = (
    <section>
      {messages}
      {uncertain ? (
        <div className="journey-card apex-focus-card">
          <h2>{busy ? t('Saving… awaiting confirmation', 'جارٍ الحفظ… بانتظار التأكيد') : t('Outcome unknown', 'النتيجة غير معروفة')}</h2>
          <p>{busy ? t('Do not submit again while confirmation is pending.', 'لا ترسل مجدداً أثناء انتظار التأكيد.') : t('Check the original operation before submitting a replacement.', 'تحقق من العملية الأصلية قبل إرسال بديل.')}</p>
          <Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button>
        </div>
      ) : readFailed ? (
        <div className="journey-card apex-focus-card">
          <Button disabled={busy} onClick={() => void run(reload)}>{t('Retry', 'إعادة المحاولة')}</Button>
        </div>
      ) : selected ? (
        <>
          <div className="journey-card apex-correction-card">
            <h2>{selected.name}</h2>
            <p>{selected.projection.name} · {selected.projection.branch}</p>
            <p>{format(selected.starts_at)} — {format(selected.ends_at)} · <bdi>{selected.projection.timezone}</bdi></p>
            <p>{t('Request and approval deadline', 'مهلة الطلب والموافقة')}: {format(selected.closes_at)}</p>
          </div>
          {stage === 'edit' || stage === 'review' ? (
            <form
              className="journey-card apex-focus-card"
              onSubmit={e => {
                e.preventDefault();
                if (stage === 'edit') {
                  setStage('review');
                  setAck(false);
                } else {
                  void save();
                }
              }}
            >
              <fieldset disabled={busy}>
                <legend>{request ? t('Owner decision', 'قرار المالك') : t('Request a correction', 'طلب تصحيح')}</legend>
                <div className="apex-compare">
                  <div><small>{t('Current attendance', 'الحضور الحالي')}</small><strong>{status(selected.current)}</strong></div>
                  <div><small>{t('Proposed', 'المقترح')}</small><strong>{status(request?.proposed ?? (selected.current === 'present' ? 'absent' : 'present'))}</strong></div>
                </div>
                <p>{t('Current saved version', 'الإصدار الحالي المحفوظ')}: {selected.version}</p>
                {request && (
                  <>
                    <p>{t('Original saved mark/version', 'التسجيل والإصدار الأصليان')}: {status(request.before)} · {request.base}</p>
                    <p className="correction-reason">{request.reason}</p>
                  </>
                )}
                {stage === 'edit' ? (
                  <>
                    {request && (
                      <label>
                        {t('Decision', 'القرار')}
                        <Select value={choice} onChange={e => setChoice(e.target.value)}>
                          <option value="approved">{t('Approve correction', 'الموافقة على التصحيح')}</option>
                          <option value="rejected">{t('Reject request', 'رفض الطلب')}</option>
                        </Select>
                      </label>
                    )}
                    <label>
                      {request ? t('Decision reason', 'سبب القرار') : t('Request reason', 'سبب الطلب')}
                      <textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} rows={4} />
                    </label>
                    <p>{t('Up to 500 characters. Visible to the eligible requester and Owner, not the Guardian.', 'حتى 500 حرف. يظهر لمقدم الطلب المؤهل والمالك وليس لولي الأمر.')}</p>
                    <Button className={initialRequest ? 'primary' : undefined} type="submit" disabled={!reason.trim() || !(canRequest || canDecide)}>
                      {t('Review exact change', 'مراجعة التغيير المحدد')}
                    </Button>
                  </>
                ) : (
                  <>
                    <p>
                      {request
                        ? choice === 'approved'
                          ? t('Approve: decision, attendance and history save together.', 'موافقة: يُحفظ القرار والحضور والسجل معاً.')
                          : t('Reject: attendance remains unchanged.', 'رفض: لا يتغير الحضور.')
                        : t('Submitting a request does not change attendance.', 'إرسال الطلب لا يغير الحضور.')}
                    </p>
                    <p className="correction-reason">{reason}</p>
                    <label className="checkbox-row">
                      <input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} />
                      <span>{t('I reviewed this player, session and consequence.', 'راجعت اللاعب والتدريب والنتيجة.')}</span>
                    </label>
                    <div className="journey-actions">
                      <Button className="button" type="submit" disabled={!ack || !(canRequest || canDecide)}>
                        {request ? t('Confirm decision', 'تأكيد القرار') : t('Submit request', 'إرسال الطلب')}
                      </Button>
                      <Button type="button" onClick={() => { setStage('edit'); setAck(false); }}>
                        {t('Back to edit', 'الرجوع للتعديل')}
                      </Button>
                    </div>
                  </>
                )}
              </fieldset>
            </form>
          ) : (
            <>
              {request ? (
                <>
                  <div className="apex-compare">
                    <div className="journey-card apex-correction-card">
                      <small>{t('Current attendance', 'الحضور الحالي')}</small>
                      <strong>{status(selected.current)}</strong>
                      <p>{t('Current saved version', 'الإصدار الحالي المحفوظ')}: {selected.version}</p>
                    </div>
                    <div className="journey-card apex-correction-card">
                      <small>{t('Original → proposed', 'الأصلي ← المقترح')}</small>
                      <strong>{status(request.before)} → {status(request.proposed)}</strong>
                      <p>{t('Original version', 'الإصدار الأصلي')} {request.base}</p>
                    </div>
                  </div>
                  <div className="journey-card apex-focus-card">
                    <p>{t('Request status', 'حالة الطلب')}: <span className="badge apex-role-badge">{states[request.state] ?? request.state}</span></p>
                    <h3>{t('Request reason', 'سبب الطلب')}</h3>
                    <p className="correction-reason">{request.reason}</p>
                    {request.decision_reason && (
                      <>
                        <h3>{t('Decision reason', 'سبب القرار')}</h3>
                        <p className="correction-reason">{request.decision_reason}</p>
                      </>
                    )}
                    <div className="journey-actions">
                      {canDecide ? (
                        <Button className={initialRequest ? 'primary' : undefined} onClick={() => { setStage('edit'); setReason(''); setChoice('approved'); setSavedNotice(false); setAck(false); }}>
                          {t('Review decision', 'مراجعة القرار')}
                        </Button>
                      ) : request.self && request.owner ? (
                        <p>{t('A different Owner account must review this request.', 'يجب أن يراجع الطلب حساب مالك مختلف.')}</p>
                      ) : (
                        <p>{request.state === 'pending' ? t('Waiting for the Owner. Attendance remains unchanged.', 'بانتظار المالك. لم يتغير الحضور.') : t('This request is read-only; its record is retained.', 'الطلب للقراءة فقط؛ سجله محفوظ.')}</p>
                      )}
                      <Button disabled={busy} onClick={() => void run(() => loadHistory())}>{t('Request history', 'سجل الطلب')}</Button>
                    </div>
                  </div>
                  {historyFailed && <p role="alert">{t('History unavailable. Retry request history.', 'السجل غير متاح. أعد تحميل سجل الطلب.')}</p>}
                  {history && !historyFailed && (
                    <div className="journey-card apex-correction-card">
                      <ol>
                        {history.items.map(h => (
                          <li key={h.id}>
                            {h.kind === 'requested' ? t('Requested', 'أُرسل الطلب') : states[h.kind]} · {format(h.created_at)}
                            <p className="correction-reason">{h.reason}</p>
                          </li>
                        ))}
                      </ol>
                      {history.more && (
                        <Button disabled={busy} onClick={() => { const h = history.items.at(-1)!; void run(() => loadHistory({ after_at: h.created_at, after_id: h.id })); }}>
                          {t('More history', 'سجل إضافي')}
                        </Button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="journey-card apex-focus-card">
                  <p>{t('Current attendance', 'الحضور الحالي')}: <strong>{status(selected.current)}</strong> · {selected.version}</p>
                  {selected.existing ? (
                    <Button disabled={busy} onClick={() => void run(() => readSelected(selected.event, selected.existing!))}>
                      {t('View existing pending request', 'عرض الطلب المعلق الموجود')}
                    </Button>
                  ) : canRequest ? (
                    <Button onClick={() => { setStage('edit'); setReason(''); setAck(false); setSavedNotice(false); }}>
                      {t('Request correction', 'طلب تصحيح')}
                    </Button>
                  ) : (
                    <p>
                      {!selected.version
                        ? t('Unmarked never means Absent. Use initial attendance recording.', 'عدم التسجيل لا يعني الغياب. استخدم التسجيل الأول للحضور.')
                        : selected.owner
                          ? t('Owner direct correction stays in the session register.', 'يبقى التصحيح المباشر للمالك في سجل التدريب.')
                          : t('The request window is closed or has not started.', 'فترة الطلب مغلقة أو لم تبدأ.')}
                    </p>
                  )}
                </div>
              )}
              <p>
                <a href={`/${locale}/workspace/${academy}/attendance/${selected.event}`} onClick={navigate}>
                  {t('Open attendance register and history', 'فتح سجل الحضور وتاريخه')}
                </a>
              </p>
            </>
          )}
        </>
      ) : (
        <div className="journey-card apex-focus-card">
          <p>{t('Choose a correction request to review its exact changes.', 'اختر طلب تصحيح لمراجعة التغيير المحدد.')}</p>
        </div>
      )}
    </section>
  );

  const owner = selected?.owner ?? list?.owner;
  const base = `/${locale}/workspace/${academy}`;
  const returnToToday = owner && initialRequest && reviewSource === initialRequest
    ? ownerTodayTaskReturn(locale, academy, 'correction', initialRequest)
    : null;

  const hubNav = owner ? (
    <nav className="apex-tabs" aria-label={t('Attendance views', 'أقسام الحضور')}>
      {event && (
        <Link href={`${base}/attendance/${event}`} onClick={navigate}>
          {t('Register', 'السجل')}
        </Link>
      )}
      <Link href={`${base}/attendance/scan${event ? `?event=${event}` : ''}`} onClick={navigate}>
        {t('Scan', 'الماسح')}
      </Link>
      <Link
        href={`${base}/attendance/corrections${event ? `?event=${event}` : ''}`}
        className="btn primary"
        aria-current="page"
        onClick={navigate}
      >
        {t('Corrections', 'التصحيحات')}
      </Link>
      <Link href={`${base}/attendance/settings`} onClick={navigate}>
        {t('Settings', 'الإعدادات')}
      </Link>
    </nav>
  ) : null;

  const confirmingRead = savedNotice && busy && !denied && !error;
  const initialLoading = busy && !list && !selected && !denied && !error && !pending && !confirmingRead;

  const task = initialRequest ? (
    <WorkspacePanes
      task
      title={t('Correction details', 'تفاصيل التصحيح')}
      arabic={ar}
      selected={!!selected}
      selectionKey={request?.id}
      inspector={
        denied ? (
          <p role="alert">{labels.denied}</p>
        ) : (
          <>
            {detail}
            {!busy && !selected && !uncertain && !readFailed && (
              <Button onClick={() => void run(reload)}>{t('Retry', 'إعادة المحاولة')}</Button>
            )}
          </>
        )
      }
    >
      <header className="task-header apex-studio-head">
        <div><h1>{t('Attendance correction', 'تصحيح الحضور')}</h1></div>
        <div className="journey-actions">
          {returnToToday && (
            <a className="ui-button" href={returnToToday.href} aria-disabled={busy || uncertain} onClick={navigate}>
              {returnToToday.label}
            </a>
          )}
          <a className="ui-button" href={`${base}/attendance/corrections`} aria-disabled={busy || uncertain} onClick={navigate}>
            {t('Browse corrections', 'تصفح التصحيحات')}
          </a>
        </div>
      </header>
      {hubNav}
    </WorkspacePanes>
  ) : null;

  const navigation = owner
    ? ownerNavigation(locale, academy, 'corrections')
    : [
        { href: `/${locale}/workspace`, label: t('Your workspaces', 'مساحاتك') },
        {
          href: event ? `${base}/attendance/${event}` : `${base}/trainer/schedule`,
          label: t('Training', 'التدريب'),
        },
        {
          href: `${base}/attendance/corrections${event ? `?event=${event}` : ''}`,
          label: t('Correction requests', 'طلبات التصحيح'),
          current: true,
        },
      ];

  return (
    <WorkspaceShell navigationPending={owner === undefined && !denied}
      role={owner === undefined ? 'workspace' : owner ? 'owner' : 'trainer'}
      module="attendance"
      locale={locale}
      context={owner !== undefined ? (owner ? t('Academy Owner workspace', 'مساحة مالك الأكاديمية') : t('Trainer workspace', 'مساحة المدرب')) : t('Academy workspace', 'مساحة الأكاديمية')}
      title={t('Attendance corrections', 'تصحيحات الحضور')}
      homeHref={`/${locale}/workspace`}
      languageHref={languageHref}
      onNavigate={navigate}
      account={<UserButton />}
      navigation={navigation}
    >
      {initialLoading ? (
        <SkeletonPage variant="table" delayMs={150} label={t('Attendance corrections', 'تصحيحات الحضور')} />
      ) : (
        <div className="correction-workspace">
          {confirmingRead && (
            <p role="status" className="notice">{t('Save confirmed. Loading the current result…', 'تأكد الحفظ. جارٍ تحميل النتيجة الحالية…')}</p>
          )}
          {task ?? (
            <WorkspacePanes
              title={t('Correction details', 'تفاصيل التصحيح')}
              arabic={ar}
              selected={!!selected || uncertain}
              selectionKey={`${selected?.player}:${request?.id}:${stage}`}
              blocked={busy || uncertain}
              onBack={() => {
                if (stage === 'review') {
                  setStage('edit');
                  setAck(false);
                } else {
                  void (async () => {
                    if (await abandon()) {
                      clear();
                      requestAnimationFrame(() => document.getElementById(opener.current)?.focus());
                    }
                  })();
                }
              }}
              inspector={denied ? null : detail}
            >
              <header className="task-header apex-studio-head">
                <div><h1>{list?.owner ? t('Correction requests', 'طلبات التصحيح') : t('My correction requests', 'طلبات التصحيح الخاصة بي')}</h1></div>
                {owner !== undefined && !denied && (
                  <span className="badge apex-role-badge">{owner ? t('Academy Owner', 'مالك الأكاديمية') : t('Assigned Trainer', 'المدرب المعيّن')}</span>
                )}
              </header>
              {hubNav}
              {denied ? (
                <p role="alert">{labels.denied}</p>
              ) : (
                <>
                  {!selected && !uncertain && messages}
                  {uncertain ? (
                    <div className="journey-card apex-focus-card">
                      <p>{t('Resolve the original operation before opening other records.', 'احسم العملية الأصلية قبل فتح سجلات أخرى.')}</p>
                    </div>
                  ) : readFailed || !list ? (
                    <div className="journey-card apex-focus-card">
                      <p>{t('Could not load correction requests.', 'تعذر تحميل طلبات التصحيح.')}</p>
                      <Button disabled={busy} onClick={() => void run(reload)}>{t('Retry', 'إعادة المحاولة')}</Button>
                    </div>
                  ) : (
                    <section className="journey-card apex-correction-card">
                      <label>
                        {t('Request filter', 'تصفية الطلبات')}
                        <Select
                          disabled={busy || uncertain}
                          value={scope}
                          onChange={e => {
                            const next = e.target.value;
                            void (async () => {
                              if (!(await abandon())) return;
                              clear();
                              void run(async () => {
                                await readList(null, next);
                                setScope(next);
                                setCursor(null);
                                setPages([]);
                              });
                            })();
                          }}
                        >
                          <option value="pending">{t('Pending', 'بانتظار القرار')}</option>
                          <option value="all">{t('All retained requests', 'كل الطلبات المحفوظة')}</option>
                        </Select>
                      </label>
                      {list.items.length ? (
                        <ul className="correction-list">
                          {list.items.map(r => (
                            <li key={r.id}>
                              <Button
                                id={`correction-${r.id}`}
                                disabled={busy}
                                aria-pressed={request?.id === r.id}
                                onClick={() => { opener.current = `correction-${r.id}`; void pick(r); }}
                              >
                                {r.name} · {status(r.before_status)} → {status(r.proposed)} · {states[r.state]}
                              </Button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>{t('No requests in this selection. Pending requests do not change attendance.', 'لا طلبات ضمن هذا الاختيار. الطلبات المعلقة لا تغير الحضور.')}</p>
                      )}
                      <div className="journey-actions">
                        <Button
                          disabled={busy || !pages.length}
                          onClick={() => {
                            void (async () => {
                              if (!(await abandon())) return;
                              clear();
                              void run(async () => {
                                const previous = pages.at(-1)!;
                                await readList(previous);
                                setCursor(previous);
                                setPages(p => p.slice(0, -1));
                              });
                            })();
                          }}
                        >
                          {t('Previous requests', 'الطلبات السابقة')}
                        </Button>
                        <Button
                          disabled={busy || !list.more}
                          onClick={() => {
                            void (async () => {
                              if (!(await abandon())) return;
                              clear();
                              void run(async () => {
                                const last = list.items.at(-1)!;
                                const next = { after_at: last.created_at, after_id: last.id };
                                await readList(next);
                                setPages(p => [...p, cursor]);
                                setCursor(next);
                              });
                            })();
                          }}
                        >
                          {t('More requests', 'طلبات أخرى')}
                        </Button>
                      </div>
                    </section>
                  )}
                </>
              )}
            </WorkspacePanes>
          )}
        </div>
      )}
    </WorkspaceShell>
  );
}
