"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { listenForVisibleResume } from "@/lib/visible-resume";
import type { EnabledSport } from "@/lib/programs";
import TimezoneSelect from "./timezone-select";
import WorkspacePanes from "./workspace-panes";
import WorkspaceShell from "./workspace-shell";
import { useWorkspaceSubject } from "./workspace-runtime";
import { useToast } from "./ui/toast";
import { useConfirmDialog } from "./ui/confirm-dialog";
import { SkeletonPage } from "./ui/skeleton";
import AdmissionDirectory, { type Academy, type AdmissionView } from "./admission-directory";
import { Button, Input } from "./ui/controls";
import { SignInButton, SignUpButton, UserButton, useUser } from "@clerk/nextjs";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type MouseEvent } from "react";

type Membership = { membership_id: string; academy_id: string; academy_name: string; role: string };
type Setup = { academy_id: string; name: string; version: number; complete: boolean; timezone: string | null; branch: { id: string; name: string } | null; sport: { id: string; label_en: string; label_ar: string } | null; sports?: EnabledSport[] };
const catalog = [
  { key: 'football', en: 'Football', ar: 'كرة القدم' },
  { key: 'swimming', en: 'Swimming', ar: 'السباحة' },
] as const;
type Context = { platform: boolean; memberships: Membership[]; more: boolean };
type Invitation = { academy_id: string; name: string; accepted: boolean; expires_at?: string };
type Payload = Record<string, unknown>;
class RequestError extends Error { constructor(public code: string) { super(code); } }
async function request(body: Payload) {
  let res: Response; try { res = await fetch('/api/onboarding', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(15000) }); } catch { throw new RequestError('unknown'); }
  const value = await res.json(); if (!res.ok) throw new RequestError(value.error ?? 'unavailable'); return value.data;
}
type WorkspaceProps = { locale: string; mode: 'context' | 'platform' | 'setup' | 'invitation'; academy?: string; galleryAcademy?: string; serverSubject?: string };
type HandoffState = 'pending' | 'ready' | 'failed';
export default function OnboardingWorkspace(props: WorkspaceProps) {
  return <WorkspaceHandoff key={`${props.mode}:${props.academy ?? ''}:${props.locale}`} {...props} />;
}
function WorkspaceHandoff(props: WorkspaceProps) {
  const workspaceSubject = useWorkspaceSubject();
  const session = useUser();
  const resolvedSubject = props.mode === 'invitation' ? session.user?.id : (props.serverSubject ?? workspaceSubject ?? session.user?.id);
  const resolvedLoaded = props.mode === 'invitation' ? session.isLoaded : Boolean(resolvedSubject || session.isLoaded);
  const resolvedSignedIn = props.mode === 'invitation' ? Boolean(session.isSignedIn) : Boolean(resolvedSubject || session.isSignedIn);
  const [handoff, setHandoff] = useState<HandoffState>(props.mode === 'invitation' ? 'pending' : 'ready');
  const exchangeRequest = useRef<Promise<unknown> | null>(null);
  useEffect(() => {
    let live = true;
    if (props.mode === 'invitation') {
      if (!exchangeRequest.current) {
        const fragment = window.location.hash.slice(1); window.history.replaceState(null, '', window.location.pathname);
        const [invitation, token] = fragment.split('.');
        exchangeRequest.current = fragment ? request({ action: 'exchange', invitation, token }) : Promise.resolve();
      }
      exchangeRequest.current.then(() => { if (live) setHandoff('ready'); }).catch(() => { if (live) setHandoff('failed'); });
    }
    return () => { live = false; };
  }, [props.mode]);
  // Handoff lifetime follows the route; private projections still reset with identity.
  return <JourneyWorkspace key={resolvedSubject ?? 'signed-out'} {...props} handoff={handoff} isLoaded={resolvedLoaded} isSignedIn={resolvedSignedIn} subject={resolvedSubject} />;
}
function JourneyWorkspace({ locale, mode, academy, galleryAcademy, handoff, isLoaded, isSignedIn, subject }: WorkspaceProps & { handoff: HandoffState; isLoaded: boolean; isSignedIn: boolean; subject?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const ar = locale === 'ar', t = (en: string, arabic: string) => ar ? arabic : en;
  const [context, setContext] = useState<Context | null>(null), [items, setItems] = useState<Academy[]>([]), [more, setMore] = useState(false), [setup, setSetup] = useState<Setup | null>(null), [invite, setInvite] = useState<Invitation | null>(null);
  const [busy, setBusy] = useState(false), [saving, setSaving] = useState(false), [loading, setLoading] = useState(true), [refreshing, setRefreshing] = useState(false), [requestError, setError] = useState('');
  const [focusOriginalRetry, setFocusOriginalRetry] = useState(false);
  const hasLoadedOnce = context !== null || items.length > 0 || setup !== null || invite !== null;
  const exchanged = handoff === 'ready', error = handoff === 'failed' ? 'invalid' : requestError;
  const [review, setReview] = useState<Payload | null>(null), [pending, setPending] = useState<Payload | null>(null), [uncertain, setUncertain] = useState(false);
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [branch, setBranch] = useState(''), [timezone, setTimezone] = useState(''), [sportEn, setSportEn] = useState(''), [sportAr, setSportAr] = useState('');
  const storageKey = `academyos:staging:m1-operation:${subject ?? 'none'}:${mode}:${academy ?? 'none'}`;
  const [createOpen, setCreateOpen] = useState(false);
  // Only view identifiers/filter input survive an authoritative recheck; records remain read-owned.
  const [admissionView, setAdmissionView] = useState<AdmissionView>({selectedId:null,search:'',filter:'all'});
  const [editing, setEditing] = useState<'branch' | 'sport' | null>(null);
  const alive = useRef(true), readInFlight = useRef(false);
  const retryingContext = useRef(false);
  useEffect(() => {
    if (!retryingContext.current || loading || refreshing) return;
    retryingContext.current = false;
    if (context) heading.current?.focus();
  }, [context, loading, refreshing]);
  const epoch = useRef(0), heading = useRef<HTMLHeadingElement>(null), invitationReviewHeading = useRef<HTMLHeadingElement>(null), originalRetryButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (review && review.action !== 'create') invitationReviewHeading.current?.focus(); }, [review]);
  useEffect(() => {
    if (!focusOriginalRetry || busy || uncertain || review || !pending || pending.action === 'recovered') return;
    // Admission's review dialog returns focus to its opener on close. Wait for
    // that restoration before focusing the same-operation retry action.
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        originalRetryButton.current?.focus({ preventScroll: true });
        setFocusOriginalRetry(false);
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      if (secondFrame) cancelAnimationFrame(secondFrame);
    };
  }, [focusOriginalRetry, busy, pending, review, uncertain]);

  function guardNavigation(e: MouseEvent<HTMLAnchorElement>) {
    if (busy || uncertain || pending) { e.preventDefault(); return; }
    // Opening a new tab leaves the current draft in place.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.currentTarget.target && e.currentTarget.target !== '_self')) return;
    if (editing || name || email || review) {
      const href = e.currentTarget.getAttribute('href');
      e.preventDefault();
      if (!href) return;
      void confirm({
        title: t('Discard unsaved draft?', 'تجاهل المسودة غير المحفوظة؟'),
        description: t('Leaving this page discards your unsaved draft.', 'مغادرة هذه الصفحة ستتجاهل مسودتك غير المحفوظة.'),
        confirmLabel: t('Discard & leave', 'تجاهل ومغادرة'),
        cancelLabel: t('Stay', 'البقاء'),
        tone: 'destructive',
      }).then((ok) => {
        if (ok) router.push(href);
      });
    }
  }
  function forgetOperation() { try { sessionStorage.removeItem(storageKey); } catch { } }
  function wipe() { setContext(null); setItems([]); setSetup(null); setInvite(null); setPending(null); setReview(null); setBranch(''); setTimezone(''); setSportEn(''); setSportAr(''); setName(''); setEmail(''); setEditing(null); setAdmissionView({selectedId:null,search:'',filter:'all'}); }
  async function load(next = false, initial = false, background = false) {
    const ticket = ++epoch.current; readInFlight.current = true;
    const quiet = background && hasLoadedOnce;
    if (!initial && !quiet) { setLoading(true); if (!retryingContext.current) setError(''); }
    if (quiet) { setRefreshing(true); setError(''); }
    try {
      if (mode === 'context') {
        const data = await request({ action: 'context', after: next ? context?.memberships.at(-1)?.membership_id : undefined }) as Context;
        if (!alive.current || ticket !== epoch.current) return; setError(''); setContext(prev => ({ ...data, memberships: next ? [...(prev?.memberships ?? []), ...data.memberships] : data.memberships }));
      } else if (mode === 'platform') {
        const data = await request({ action: 'platform', after: next ? items.at(-1)?.id : undefined }) as { items: Academy[]; more: boolean };
        if (!alive.current || ticket !== epoch.current) return; setItems(prev => next ? [...prev, ...data.items] : data.items); setMore(data.more);
      } else if (mode === 'setup') {
        const data = await request({ action: 'setup', academy }) as Setup; if (!alive.current || ticket !== epoch.current) return; setSetup(data);
      } else {
        const data = await request({ action: 'review' }) as Invitation; if (!alive.current || ticket !== epoch.current) return; setInvite(data);
      }
    } catch (e) { if (alive.current && ticket === epoch.current) { const code = e instanceof RequestError ? e.code : 'unavailable'; setError(code); if (code === 'denied') { wipe(); } else {setContext(null);setItems([]);setSetup(null);setInvite(null);} } }
    finally { if (alive.current && ticket === epoch.current) {readInFlight.current = false;setLoading(false);setRefreshing(false);} }
  }
  useEffect(() => {
    let live = true; alive.current = true;
    if (subject) { try { const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null'); if (stored && typeof stored.op === 'string' && /^[a-f0-9-]{36}$/i.test(stored.op)) void Promise.resolve().then(() => { if (live) { setPending({ action: 'recovered', op: stored.op }); setUncertain(true); } }); } catch { } }
    return () => { live = false; alive.current = false; };
    // Opaque receipt storage is bound to the keyed subject/context, never authority.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  useEffect(() => {
let active = true; if (isLoaded && isSignedIn && exchanged) void Promise.resolve().then(() => { if (active) return load(false, true); });
    return () => { active = false; };
    // Each identity/context change starts a fresh request generation; old results are discarded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, isLoaded, isSignedIn, exchanged, mode, academy]);
  const resume = useEffectEvent(() => {
    if (document.visibilityState !== 'visible' || !isSignedIn || !exchanged || busy || loading || refreshing || readInFlight.current || uncertain || pending) return;
    if (editing || review || name || email) { setReview(null); showToast(t('Draft retained. Recheck current state before confirming.', 'حُفظت المسودة في الذاكرة. أعد التحقق من الحالة قبل التأكيد.'), 'info'); return; }
    void load(false, false, true);
  });
  useEffect(() => listenForVisibleResume(() => resume()), []);
  useEffect(() => { if (!editing) return; const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard); }, [editing]);
  async function mutate(body: Payload) {
    const ticket = epoch.current; const original = { ...body, op: body.op ?? crypto.randomUUID() }; try { sessionStorage.setItem(storageKey, JSON.stringify({ op: original.op, started: Date.now() })); } catch { } setPending(original); setBusy(true); setSaving(true); setError('');
    try { await request(original); setSaving(false); if (!alive.current || ticket !== epoch.current) return; forgetOperation(); setPending(null); setReview(null); setUncertain(false); showToast(t('Changes saved.', 'تم حفظ التغييرات.'), 'success'); setEditing(null); if (body.action === 'create') { setCreateOpen(false); setName(''); setEmail(''); } await load(false, false, hasLoadedOnce); heading.current?.focus(); }
    catch (e) { if (!alive.current || ticket !== epoch.current) return; const code = e instanceof RequestError ? e.code : 'unavailable'; setError(code); setUncertain(['unknown', 'unavailable'].includes(code)); if (code === 'denied') { wipe(); } else if (!['unknown', 'unavailable'].includes(code)) { forgetOperation(); setPending(null); } else { setReview(null); } }
    finally { setSaving(false); setBusy(false); }
  }
  async function reconcile() {
    if (!pending) return; setBusy(true); setError('');
    try { const r = await request({ action: 'operation', op: pending.op }); if (r.found) { if (pending.action === 'create') { setCreateOpen(false); setName(''); setEmail(''); } forgetOperation(); setUncertain(false); setPending(null); setReview(null); showToast(t('The original operation was committed once.', 'حُفظت العملية الأصلية مرة واحدة.'), 'success'); await load(false, false, hasLoadedOnce); } else { setUncertain(false); setReview(null); if (pending.action !== 'recovered') setFocusOriginalRetry(true); if (pending.action === 'recovered' || mode !== 'platform') showToast(t('No committed receipt was found. You can retry the original request.', 'لم يُعثر على نتيجة محفوظة. يمكنك إعادة إرسال الطلب الأصلي.'), 'info'); } }
    catch (e) { const code = e instanceof RequestError ? e.code : 'unavailable'; setError(code); if (code === 'denied') { wipe(); setUncertain(false); } } finally { setBusy(false); }
  }
  function save(e: FormEvent, step: 'branch' | 'sport') { e.preventDefault(); if (!setup) return; void mutate({ action: 'save', academy, version: setup.version, step, fields: step === 'branch' ? { name: branch, timezone } : { label_en: sportEn, label_ar: sportAr } }); }
  const messages: Record<string, string> = {
    denied: t('Access is unavailable for this account. Check your current workspace or sign in with the intended verified invitation email.', 'الصلاحية غير متاحة لهذا الحساب. تحقق من مساحتك أو سجّل الدخول بالبريد الموثق المقصود للدعوة.'),
    invalid: t('Check the details. Reopen the original invitation link if sign-in took over 15 minutes. The invitation may have expired or setup may be incomplete; ask the inviter to review an unavailable invitation.', 'تحقق من التفاصيل. أعد فتح رابط الدعوة الأصلي إذا استغرق الدخول أكثر من ١٥ دقيقة. قد تكون الدعوة منتهية أو الإعداد غير مكتمل؛ اطلب مراجعتها من المرسل.'),
    conflict: t('A newer change or a different request used this version. Reload saved progress and review your entries before trying again.', 'حُفظ تغيير أحدث أو استُخدم الإصدار لطلب مختلف. أعد تحميل التقدم المحفوظ وراجع مدخلاتك قبل المحاولة.'),
    unavailable: t('The service is unavailable. Saved information could not be verified.', 'الخدمة غير متاحة. تعذر التحقق من المعلومات المحفوظة.'),
    unknown: t('Confirmation was interrupted. Check the original operation before another submission.', 'انقطع التأكيد. تحقق من العملية الأصلية قبل إرسال طلب آخر.'),
    limited: t('Too many requests. Wait a minute before checking again.', 'طلبات كثيرة. انتظر دقيقة قبل المحاولة مجدداً.')
};
  const contextReadInterrupted = mode === 'context' && !uncertain && (error === 'unknown' || error === 'unavailable');
  const errorText = contextReadInterrupted
    ? t('We couldn’t verify current workspace access. Saved choices are hidden until access can be checked.', 'تعذر التحقق من صلاحية مساحات العمل الحالية. أُخفيت الخيارات المحفوظة حتى يمكن التحقق من الصلاحية.')
    : messages[error] ?? messages.unavailable;
  const disabled = busy || loading || uncertain || pending !== null || error === 'denied';
  const authReturn = `/${locale}/${mode === 'invitation' ? 'invitation' : 'workspace'}`;
  const createPanel = <>            <section className="journey-card admission-create apex-focus-card">
              <ol className="people-steps" aria-label={t('Academy appointment steps', 'خطوات تعيين مالك الأكاديمية')}><li aria-current={!review ? 'step' : undefined}>{t('Academy and Owner', 'الأكاديمية والمالك')}</li><li aria-current={review?.action === 'create' ? 'step' : undefined}>{t('Review appointment', 'مراجعة التعيين')}</li></ol>
              <h2>{t('Create a synthetic academy', 'إنشاء أكاديمية اختبار')}</h2>
              <p>{t('Appoint one initial owner. They will verify their email and accept before entering setup. No commercial activation is implied.', 'عيّن مالكاً أولاً واحداً. سيتحقق من بريده ويقبل الدعوة قبل الإعداد. لا يعني ذلك التفعيل التجاري.')}</p>
              {(!review || review.action !== 'create') ? <form onSubmit={e => { e.preventDefault(); setReview({ action: 'create', name: name.trim(), email: email.trim().toLowerCase(), invitation: crypto.randomUUID(), op: crypto.randomUUID() }); }}>
                <label htmlFor="academy-name">{t('Academy name', 'اسم الأكاديمية')}</label>
                <Input id="academy-name" required maxLength={160} value={name} onChange={e => setName(e.target.value)} />
                <label htmlFor="owner-email">{t('Intended owner email', 'بريد المالك المقصود')}</label>
                <Input id="owner-email" required maxLength={254} type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} />
                <small>{t('Delivery is limited to the separately approved staging mailbox.', 'الإرسال مقصور على البريد التجريبي المعتمد بشكل منفصل.')}</small>
                <div className="journey-actions">
                  <Button className="button" disabled={disabled} type="submit">{t('Review appointment', 'مراجعة التعيين')}</Button>
                </div>
              </form> : <div>
                <h3>{String(review.name)}</h3>
                <bdi dir="ltr">{String(review.email)}</bdi>
                <p>{t('Academy Owner · academy-wide setup · invitation valid for 72 hours.', 'مالك الأكاديمية · إعداد جميع الفروع · صلاحية الدعوة ٧٢ ساعة.')}</p>
                <div className="journey-actions">
                  <Button disabled={disabled} onClick={() => setReview(null)}>{t('Edit', 'تعديل')}</Button>
                  <Button className="button" disabled={disabled} onClick={() => void mutate(review)}>{t('Create and invite owner', 'إنشاء ودعوة المالك')}</Button>
                </div>
              </div>}
            </section>
</>;
  const changePanel = <>            {review && review.action !== 'create' && <section className="journey-card apex-focus-card" role="region" aria-label={t('Invitation change review', 'مراجعة تغيير الدعوة')}>
              <p className="eyebrow">{review.action === 'revoke' ? t('Withdraw invitation', 'إلغاء الدعوة') : t('Reissue invitation', 'إعادة إصدار الدعوة')}</p>
              <h2 tabIndex={-1} ref={invitationReviewHeading}>{t('Confirm invitation change', 'تأكيد تغيير الدعوة')}</h2>
              <p>{String(review.name)} · {review.action === 'revoke' ? t('Withdraw this pending invitation. It will no longer grant access.', 'إلغاء هذه الدعوة المعلقة. لن تعود صالحة لمنح الصلاحية.') : t('Invalidate the old invitation and issue a new 72-hour invitation to the same recipient.', 'إبطال الدعوة القديمة وإصدار دعوة جديدة لمدة ٧٢ ساعة للمستلم نفسه.')}</p>
              <div className="journey-actions"><Button className="button" disabled={disabled} onClick={() => void mutate(review)}>{t('Confirm change', 'تأكيد التغيير')}</Button>
              <Button disabled={disabled} onClick={() => setReview(null)}>{t('Cancel', 'إلغاء')}</Button></div>
            </section>}
</>;
  const originalOperationRecovery = mode === 'platform' && pending && pending.action !== 'recovered' ? <section className="journey-card apex-focus-card" aria-label={t('Original operation recovery', 'استعادة العملية الأصلية')}>
    {uncertain ? <><h2>{t('Check the original operation', 'التحقق من العملية الأصلية')}</h2><p>{t('Do not create a replacement. Your request keeps its original reference.', 'لا تنشئ طلباً بديلاً. يحتفظ الطلب بمرجعه الأصلي.')}</p><Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button></>
      : !busy && <><p role="status">{t('No committed receipt was found. You can retry the original request.', 'لم يُعثر على نتيجة محفوظة. يمكنك إعادة إرسال الطلب الأصلي.')}</p><Button ref={originalRetryButton} onClick={() => void mutate(pending)}>{t('Retry original request', 'إعادة إرسال الطلب الأصلي')}</Button></>}
  </section> : null;
  const contextPanel = <>
    {mode === 'setup' && setup && <><h3>{setup.name}</h3><p>{t('Academy Owner · initial setup', 'مالك الأكاديمية · الإعداد الأولي')}</p><dl className="admission-properties"><div><dt>{t('Branch','الفرع')}</dt><dd>{setup.branch?.name ?? t('Not saved','لم يُحفظ')}</dd></div><div><dt>{t('Timezone','المنطقة الزمنية')}</dt><dd><bdi>{setup.timezone ?? t('Not saved','لم تُحفظ')}</bdi></dd></div><div><dt>{t('Sport','الرياضة')}</dt><dd>{(ar ? setup.sport?.label_ar : setup.sport?.label_en) ?? t('Not saved','لم تُحفظ')}</dd></div></dl><p>{editing ? t('Draft changes are not saved. Branch/timezone and sport are saved separately.','تغييرات المسودة غير محفوظة. يُحفظ الفرع والمنطقة الزمنية والرياضة بشكل منفصل.') : t('Initial setup does not activate scheduling or billing.','الإعداد الأولي لا يفعل الجدولة أو الفوترة.')}</p></>}
    {mode === 'context' && <p>{t('Choose an existing academy and role. Each workspace checks its current access.','اختر أكاديمية ودوراً حاليين. تتحقق كل مساحة من الصلاحية الحالية.')}</p>}
    {mode === 'invitation' && <p>{t('Verify the intended email and review before accepting. Signing in alone grants no academy authority.','وثّق البريد المقصود وراجع قبل القبول. تسجيل الدخول وحده لا يمنح صلاحية الأكاديمية.')}</p>}
  </>;
  return <div className={mode === 'platform' ? 'owner-operations platform-admission' : undefined}><WorkspaceShell role={mode==='platform'?'platform':mode==='setup'?'owner':'workspace'} module={mode === 'platform' || mode === 'invitation' ? "people" : "operations"} locale={locale}
    context={mode === 'platform' ? t('Platform workspace', 'مساحة المنصة') : mode === 'setup' && setup ? setup.name : t('Academy workspace', 'مساحة الأكاديمية')}
    title={mode === 'platform' ? t('Academy admission', 'قبول الأكاديمية') : mode === 'invitation' ? t('Owner invitation', 'دعوة المالك') : mode === 'setup' ? t('Initial setup', 'الإعداد الأولي') : t('Your workspaces', 'مساحاتك')}
    homeHref={`/${locale}/workspace`}
    languageHref={`/${ar ? 'en' : 'ar'}/${mode === 'platform' ? 'platform' : mode === 'invitation' ? 'invitation' : mode === 'setup' ? `workspace/${academy}` : 'workspace'}`}
    onNavigate={guardNavigation}
    prefetch={mode === 'context' || mode === 'setup' ? false : undefined}
    navigation={[
      { href: `/${locale}/workspace`, label: t('Your workspaces', 'مساحاتك'), current: mode === 'context' },
      ...(mode === 'platform' ? [
        { href: `/${locale}/platform`, label: t('Academy admission', 'قبول الأكاديمية'), group: t('Workspace', 'مساحة العمل'), current: true },
        { href: `/${locale}/platform/commerce#commercial-overview`, label: t('Business overview', 'نظرة عامة على الأعمال'), group: t('Business', 'الأعمال') },
        { href: `/${locale}/platform/commerce#commercial-academies`, label: t('Academies', 'الأكاديميات'), group: t('Business', 'الأعمال') },
        { href: `/${locale}/platform/commerce#commercial-payment-review`, label: t('Payment review', 'مراجعة الدفع'), group: t('Business', 'الأعمال') },
        { href: `/${locale}/platform/commerce#commercial-finance`, label: t('Finance', 'المالية'), group: t('Business', 'الأعمال') },
        { href: `/${locale}/platform/commerce#commercial-catalog`, label: t('Product catalog', 'كتالوج المنتجات'), group: t('Business', 'الأعمال') },
        { href: `/${locale}/platform/commerce#commercial-demos-audit`, label: t('Demos and audit', 'العروض والتدقيق'), group: t('Business', 'الأعمال') },
      ] : []),
      ...(mode === 'setup' && setup ? [{href:`/${locale}/workspace/${academy}`,label:t('Initial setup','الإعداد الأولي'),current:true}, ...(setup.complete ? [{href:`/${locale}/workspace/${academy}/players`,label:t('Players','اللاعبون')},{href:`/${locale}/workspace/${academy}/staff`,label:t('Trainer appointments','تعيينات المدربين')},{href:`/${locale}/workspace/${academy}/programs`,label:t('Training','التدريب')},{href:`/${locale}/workspace/${academy}/development`,label:t('Development','التطور')}] : [])] : []),
    ]}
    account={isSignedIn ? <UserButton /> : null}>
        <WorkspacePanes focusTargetId={mode==='platform'?'admission-detail-heading':undefined} arabic={ar} title={t('Workspace context','سياق مساحة العمل')} inspector={contextPanel} contextLabel={mode === 'setup' ? t('Saved setup summary','ملخص الإعداد المحفوظ') : undefined} plain={mode === 'platform'} collapseEmptyInspector={mode === 'context'}>
        {mode !== 'context' && (mode !== 'platform' || loading || !isSignedIn || uncertain || error === 'denied') && <h1 tabIndex={-1} ref={heading}>{mode === 'platform' ? t('Academy admission', 'قبول الأكاديمية') : mode === 'invitation' ? t('Your owner invitation', 'دعوتك بصفة مالك الأكاديمية') : t('Initial academy setup', 'الإعداد الأولي للأكاديمية')}</h1>}
        {mode === 'setup' && academy && (
          <nav className="apex-tabs" aria-label={t('Settings and support', 'الإعدادات والدعم')}>
            <Link href={`/${locale}/workspace/${academy}`} className="tab active" aria-current="page" onClick={guardNavigation}>
              {t('Workspace setup', 'إعداد مساحة العمل')}
            </Link>
            <Link href={`/${locale}/workspace/${academy}/support`} className="tab" onClick={guardNavigation}>
              {t('Support', 'الدعم')}
            </Link>
          </nav>
        )}
        {error && <div className="journey-error" role="alert">{errorText}</div>}
        {(contextReadInterrupted || (mode === 'context' && error === 'denied')) && !context && isSignedIn && <section className="apex-workspace-context-retry" aria-label={t('Workspace access recovery', 'استعادة الوصول إلى مساحة العمل')}>
          <h1 tabIndex={-1} ref={heading}>{t('Choose your workspace', 'اختر مساحتك')}</h1>
          <p>{error === 'denied'
            ? t('The current access check was refused. No academy or role details are shown. Check again after the account or role has changed.', 'رُفض التحقق الحالي من الصلاحية. لا تُعرض تفاصيل الأكاديمية أو الدور. أعد التحقق بعد تغيير الحساب أو الدور.')
            : t('Reconnect to verify your current academy and role memberships. No previous workspace choice is available until that check succeeds.', 'أعد الاتصال للتحقق من عضويات الأكاديمية والدور الحالية. لن تتاح أي خيارات سابقة حتى ينجح هذا التحقق.')}</p>
          <Button aria-disabled={loading || refreshing} onClick={() => {
            if (loading || refreshing || readInFlight.current) return;
            retryingContext.current = true;
            void load();
          }}>{loading || refreshing ? t('Checking…', 'جارٍ التحقق…') : error === 'denied' ? t('Check access again', 'التحقق من الصلاحية مجدداً') : t('Try again', 'حاول مرة أخرى')}</Button>
        </section>}
        {saving && <span role="status" aria-live="polite" className="apex-role-badge">{t('Saving… waiting for confirmation.', 'جارٍ الحفظ… بانتظار التأكيد.')}</span>}
        {loading && busy && !saving && <span role="status" aria-live="polite" className="apex-role-badge">{t('Checking saved state…', 'جارٍ التحقق من الحالة المحفوظة…')}</span>}
        {refreshing && !saving && <span role="status" aria-live="polite" className="apex-role-badge">{t('Refreshing…', 'جارٍ التحديث…')}</span>}
        {uncertain && (mode !== 'platform' || pending?.action === 'recovered') && <section className="journey-card apex-focus-card">
          <h2>{t('Check the original operation', 'التحقق من العملية الأصلية')}</h2>
          <p>{t('Do not create a replacement. Your request keeps its original reference.', 'لا تنشئ طلباً بديلاً. يحتفظ الطلب بمرجعه الأصلي.')}</p>
          <Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button>
        </section>}
        {pending && !uncertain && !busy && (pending.action === 'recovered' ? <p className="notice">{t('The previous receipt was not found. Return to the saved workspace to review the result. The previous form was not restored; do not recreate an academy until its status is resolved.', 'لم يُعثر على النتيجة السابقة. ارجع إلى الحالة المحفوظة لمراجعة النتيجة. لم تُستعد الاستمارة السابقة؛ لا تُعد إنشاء الأكاديمية حتى تتضح حالتها.')} <Button onClick={() => { forgetOperation(); setPending(null); setError(''); }}>{t('I reviewed saved state; continue', 'راجعت الحالة المحفوظة؛ متابعة')}</Button>
        </p> : mode !== 'platform' ? <Button ref={originalRetryButton} onClick={() => void mutate(pending)}>{t('Retry original request', 'إعادة إرسال الطلب الأصلي')}</Button> : null)}
        {isLoaded && !isSignedIn && <section className="journey-card apex-focus-card">
          {mode === 'invitation' && <div className="apex-setup-stepper" aria-label={t('Owner invitation steps', 'خطوات دعوة المالك')}>
            <div className="apex-setup-step" data-state="active" aria-current="step">
              <span>1</span>
              <strong>{t('Verify email', 'توثيق البريد')}</strong>
            </div>
            <div className="apex-setup-step" data-state="pending">
              <span>2</span>
              <strong>{t('Review appointment', 'مراجعة التعيين')}</strong>
            </div>
            <div className="apex-setup-step" data-state="pending">
              <span>3</span>
              <strong>{t('Enter academy setup', 'دخول إعداد الأكاديمية')}</strong>
            </div>
          </div>}
          <p>{mode === 'invitation' ? t('New to AcademyOS? Create an account using the email that received this invitation. Already have an account? Sign in with that email.', 'هل تستخدم AcademyOS لأول مرة؟ أنشئ حساباً بالبريد الذي استلم هذه الدعوة. لديك حساب بالفعل؟ سجّل الدخول بهذا البريد.') : t('Sign in to verify your current access. Signing in alone grants no academy authority.', 'سجّل الدخول للتحقق من الصلاحيات الحالية. تسجيل الدخول وحده لا يمنح صلاحية الأكاديمية.')}</p>
          {mode === 'invitation' && <p>{t('After verifying your email, return here to review and accept the owner appointment. Creating an account alone does not grant academy access.', 'بعد التحقق من بريدك، ستعود إلى هنا لمراجعة تعيينك مالكاً وقبوله. إنشاء الحساب وحده لا يمنح صلاحية الأكاديمية.')}</p>}
          <div className="journey-actions">
            {mode === 'invitation' && <SignUpButton mode="redirect" forceRedirectUrl={authReturn} signInForceRedirectUrl={authReturn}>
              <Button disabled={!exchanged}>{t('Create account', 'إنشاء حساب')}</Button>
            </SignUpButton>}
            <SignInButton mode="redirect" forceRedirectUrl={authReturn} signUpForceRedirectUrl={authReturn}>
              <Button className="button" disabled={mode === 'invitation' && !exchanged}>{t('Sign in', 'تسجيل الدخول')}</Button>
            </SignInButton>
          </div>
        </section>}
        {handoff !== 'failed' && ((loading && !hasLoadedOnce && isSignedIn) || !isLoaded) && <SkeletonPage variant="directory" delayMs={150} label={t('Loading workspace…', 'جارٍ تحميل مساحة العمل…')} />}
        {isSignedIn && (!loading || hasLoadedOnce) && (!uncertain || (mode === 'platform' && pending?.action !== 'recovered')) && <>
          {mode !== 'context' && (mode !== 'platform' || error === 'denied') && <div className="read-toolbar"><Button disabled={busy} onClick={() => void load()}>{t(error ? 'Retry current read' : editing || review ? 'Recheck current state' : 'Refresh view', error ? 'إعادة محاولة قراءة الحالة' : editing || review ? 'إعادة التحقق من الحالة' : 'تحديث العرض')}</Button></div>}
          {mode === 'context' && context && <>
            <section className="apex-workspace-entry-layout" aria-label={t('Workspace selection', 'اختيار مساحة العمل')}>
              <aside className="apex-guardian-entry-art apex-workspace-entry-art" aria-label={t('AcademyOS identity', 'هوية AcademyOS')}>
                <p className="apex-guardian-entry-eyebrow">APEX SIGNATURE</p>
                <h1 className="apex-guardian-entry-title" tabIndex={-1} ref={heading}>{t('One connected academy.', 'أكاديمية واحدة متصلة.')}</h1>
                <p className="apex-guardian-entry-tagline">{t('Precision in every session.', 'الدقة في كل حصة.')}</p>
                <span className="apex-guardian-entry-rings" aria-hidden="true" />
              </aside>
              <section className="apex-workspace-entry-options" aria-labelledby="workspace-choice-heading">
                <header className="apex-workspace-entry-heading">
                  <div className="apex-workspace-entry-title-row">
                    <h2 id="workspace-choice-heading">{t('Choose your workspace', 'اختر مساحتك')}</h2>
                    {isSignedIn && !uncertain && <Button type="button" className="apex-workspace-entry-refresh" aria-label={loading || refreshing ? t('Checking…', 'جارٍ التحقق…') : error ? t('Try again', 'حاول مرة أخرى') : t('Refresh view', 'تحديث العرض')} title={loading || refreshing ? t('Checking…', 'جارٍ التحقق…') : error ? t('Try again', 'حاول مرة أخرى') : t('Refresh view', 'تحديث العرض')} aria-disabled={busy || loading || refreshing} onClick={() => {
                      if (!busy && !loading && !refreshing && !readInFlight.current) void load();
                    }}><span aria-hidden="true">↻</span></Button>}
                  </div>
                  <p>{t('Access is checked when you enter.', 'يُتحقق من الصلاحية عند الدخول.')}</p>
                </header>
                {context.memberships.length === 0 && !context.platform && <p className="notice">{t('No active academy membership. Use a valid invitation from your academy administrator.', 'لا توجد عضوية أكاديمية نشطة. استخدم دعوة صالحة من مسؤول الأكاديمية.')}</p>}
                {(context.platform || context.memberships.length > 0) && <ul className="apex-workspace-choice-list" aria-label={t('Available workspaces', 'مساحات العمل المتاحة')}>
                  {context.memberships.map(m => {
                    const roleLabel = ({ owner: t('Academy Owner', 'مالك الأكاديمية'), manager: t('Manager', 'مدير'), trainer: t('Trainer', 'مدرب'), guardian: t('Guardian', 'ولي أمر'), player: t('Player', 'لاعب') } as Record<string, string>)[m.role] ?? m.role;
                    const galleryAllowed = (m.role === 'owner' || m.role === 'manager') && (galleryAcademy === 'local' || galleryAcademy === m.academy_id);
                    const destination = m.role === 'owner' ? `/${locale}/workspace/${m.academy_id}/home`
                      : m.role === 'guardian' ? `/${locale}/workspace/${m.academy_id}/guardian`
                      : m.role === 'trainer' ? `/${locale}/workspace/${m.academy_id}/trainer/home`
                      : galleryAllowed ? `/${locale}/workspace/${m.academy_id}/gallery` : null;
                    const action = m.role === 'owner' ? t('Open academy', 'فتح الأكاديمية')
                      : m.role === 'guardian' ? t('Open Guardian workspace', 'فتح مساحة ولي الأمر')
                      : m.role === 'trainer' ? t('Open Trainer home', 'فتح الصفحة الرئيسية للمدرب')
                      : galleryAllowed ? t('Open Gallery', 'فتح المعرض') : null;
                    return <li key={m.membership_id} className="apex-workspace-choice">
                      <div className="apex-workspace-choice-copy">
                        <div className="apex-workspace-choice-title"><strong>{m.academy_name}</strong><span className="apex-role-badge">{roleLabel}</span></div>
                        {!action && <p className="apex-workspace-choice-unavailable">{t('Operational workspace is not available yet.', 'المساحة التشغيلية غير متاحة بعد.')}</p>}
                      </div>
                      {destination && action && <Link prefetch={false} aria-label={action} className="apex-workspace-choice-action" href={destination}><span>{t('Open', 'فتح')}</span><span aria-hidden="true">↗</span></Link>}
                    </li>;
                  })}
                  {context.platform && <li className="apex-workspace-choice">
                    <div className="apex-workspace-choice-copy">
                      <div className="apex-workspace-choice-title"><strong>{t('Platform workspace', 'مساحة المنصة')}</strong><span className="apex-role-badge">{t('Platform Owner', 'مالك المنصة')}</span></div>
                    </div>
                    <Link prefetch={false} aria-label={t('Open Platform workspace', 'فتح مساحة المنصة')} className="apex-workspace-choice-action" href={`/${locale}/platform`}><span>{t('Open', 'فتح')}</span><span aria-hidden="true">↗</span></Link>
                  </li>}
                </ul>}
                {context.more && <Button onClick={() => void load(true)}>{t('More memberships', 'المزيد من العضويات')}</Button>}
                <details className="support-reference"><summary>{t('Account reference for support', 'مرجع الحساب للدعم')}</summary><bdi dir="ltr">{subject}</bdi></details>
              </section>
            </section>
          </>}
          {mode === 'platform' && error !== 'denied' && <>
            <AdmissionDirectory heading={<h1 tabIndex={-1} ref={heading}>{t('Academy admission', 'قبول الأكاديمية')}</h1>} toolbar={<Button disabled={busy} onClick={() => void load()}>{t(error ? 'Retry current read' : editing || review ? 'Recheck current state' : 'Refresh view', error ? 'إعادة محاولة قراءة الحالة' : editing || review ? 'إعادة التحقق من الحالة' : 'تحديث العرض')}</Button>} footer={more && <Button disabled={disabled} onClick={() => void load(true)}>{t('More academies', 'المزيد من الأكاديميات')}</Button>} items={items} arabic={ar} disabled={disabled} hasError={Boolean(error)} hasMore={more} view={admissionView} onViewChange={patch => setAdmissionView(previous => ({...previous,...patch}))}
              onReview={setReview} onRetry={body => void mutate(body)} creation={createPanel} changeReview={changePanel} recovery={originalOperationRecovery} creating={createOpen} reviewing={Boolean(review && review.action !== 'create')}
              onCancelReview={() => setReview(null)} feedback={<>{error && <p className="journey-error" role="alert">{messages[error] ?? messages.unavailable}</p>}{busy && <span className="apex-role-badge" aria-live="polite">{t('Saving…', 'جارٍ الحفظ…')}</span>}</>} onCreate={() => setCreateOpen(true)} onClose={() => {setCreateOpen(false);setReview(null);}} />
          </>}
          {mode === 'invitation' && invite && <section className="journey-card apex-focus-card">
            <div className="apex-setup-stepper" aria-label={t('Owner invitation steps', 'خطوات دعوة المالك')}>
              <div className="apex-setup-step" data-state="done">
                <span>1</span>
                <strong>{t('Verify email', 'توثيق البريد')}</strong>
              </div>
              <div className="apex-setup-step" data-state={invite.accepted ? 'done' : 'active'} aria-current={!invite.accepted ? 'step' : undefined}>
                <span>2</span>
                <strong>{t('Review appointment', 'مراجعة التعيين')}</strong>
              </div>
              <div className="apex-setup-step" data-state={invite.accepted ? 'active' : 'pending'} aria-current={invite.accepted ? 'step' : undefined}>
                <span>3</span>
                <strong>{t('Enter academy setup', 'دخول إعداد الأكاديمية')}</strong>
              </div>
            </div>
            <h2>{invite.name}</h2>
            <p>{t('Academy Owner · all academy branches', 'مالك الأكاديمية · جميع الفروع')}</p>{invite.accepted ? <>
              <p role="status">{t('Your appointment is accepted.', 'تم قبول تعيينك.')}</p>
              <Link className="button" href={`/${locale}/workspace/${invite.academy_id}`}>{t('Enter setup workspace', 'دخول مساحة الإعداد')}</Link>
            </> : <>
              <p>{t('Your intended email was verified. Accepting gives this account initial academy setup authority.', 'تم التحقق من بريدك المقصود. يمنح القبول هذا الحساب صلاحية الإعداد الأولي للأكاديمية.')}</p>
              <Button className="button" disabled={disabled} onClick={() => void mutate({ action: 'accept' })}>{t('Accept owner appointment', 'قبول تعيين المالك')}</Button>
            </>}</section>}
          {mode === 'setup' && setup && <>
            <p>
              <strong>{setup.name}</strong> · {t('Academy Owner · setup only', 'مالك الأكاديمية · الإعداد فقط')}</p>
            <div className="apex-setup-stepper apex-setup-stepper-summary" aria-label={t('Initial setup progress', 'تقدم الإعداد الأولي')}>
              <div className="apex-setup-step" data-state={setup.branch && setup.timezone ? 'done' : editing === 'branch' ? 'active' : 'pending'} aria-current={(!setup.branch || !setup.timezone || editing === 'branch') ? 'step' : undefined}>
                <span>1</span>
                <div>
                  <strong>{t('Branch and timezone', 'الفرع والمنطقة الزمنية')}</strong>
                  <small>{editing === 'branch' ? t('Editing draft', 'مسودة قيد التحرير') : setup.branch && setup.timezone ? t('Saved', 'محفوظ') : t('Not saved', 'لم يُحفظ')}</small>
                </div>
              </div>
              <div className="apex-setup-step" data-state={setup.sport ? 'done' : editing === 'sport' ? 'active' : 'pending'} aria-current={((setup.branch && setup.timezone && !setup.sport) || editing === 'sport') ? 'step' : undefined}>
                <span>2</span>
                <div>
                  <strong>{t('Initial sport', 'الرياضة الأولية')}</strong>
                  <small>{editing === 'sport' ? t('Editing draft', 'مسودة قيد التحرير') : setup.sport ? t('Saved', 'محفوظ') : t('Not saved', 'لم تُحفظ')}</small>
                </div>
              </div>
              <div className="apex-setup-step" data-state={setup.complete ? 'done' : setup.branch && setup.sport ? 'active' : 'pending'} aria-current={!setup.complete && Boolean(setup.branch && setup.sport) ? 'step' : undefined}>
                <span>3</span>
                <div>
                  <strong>{t('Completion', 'الإكمال')}</strong>
                  <small>{setup.complete ? t('Saved', 'محفوظ') : setup.branch && setup.sport && !editing ? t('Ready to complete', 'جاهز للإكمال') : t('Pending previous steps', 'بانتظار الخطوات السابقة')}</small>
                </div>
              </div>
            </div>
            <section className="journey-card">
              <h2>{setup.complete ? t('Initial setup saved', 'حُفظ الإعداد الأولي') : t('Resume saved setup', 'استئناف الإعداد المحفوظ')}</h2>
              <ol>
                <li>{t('Branch: ', 'الفرع: ')}{setup.branch?.name ?? t('Not saved', 'لم يُحفظ')}</li>
                <li>{t('Timezone: ', 'المنطقة الزمنية: ')}<bdi>{setup.timezone ?? t('Not saved', 'لم تُحفظ')}</bdi>
                </li>
                <li>{t('Initial sport: ', 'الرياضة الأولية: ')}{(ar ? setup.sport?.label_ar : setup.sport?.label_en) ?? t('Not saved', 'لم تُحفظ')}</li>
              </ol>
              <div className="journey-actions">
                {setup.complete && <div className="journey-actions">
                  <Link prefetch={false} onClick={guardNavigation} className="button" href={`/${locale}/workspace/${academy}/home`}>{t('Open academy home','فتح الصفحة الرئيسية للأكاديمية')}</Link>
                  <Link prefetch={false} onClick={guardNavigation} className="button" href={`/${locale}/workspace/${academy}/players`}>{t('Open players','فتح اللاعبين')}</Link>
                  <Link prefetch={false} onClick={guardNavigation} className="button" href={`/${locale}/workspace/${academy}/staff`}>{t('Trainer appointments','تعيينات المدربين')}</Link>
                  <Link prefetch={false} onClick={guardNavigation} className="button" href={`/${locale}/workspace/${academy}/programs`}>{t('Draft programs','مسودات البرامج')}</Link>
                </div>}
                <Button disabled={disabled} onClick={() => { setBranch(setup.branch?.name ?? ''); setTimezone(setup.timezone ?? ''); setEditing('branch'); }}>{t('Edit branch and timezone', 'تعديل الفرع والمنطقة الزمنية')}</Button>
                <Button disabled={disabled} onClick={() => { setSportEn(setup.sport?.label_en ?? ''); setSportAr(setup.sport?.label_ar ?? ''); setEditing('sport'); }}>{t('Edit sport', 'تعديل الرياضة')}</Button>
              </div>
            </section>
            {setup.complete && setup.sports && <section className="journey-card">
              <h2>{t('Enabled sports', 'الرياضات المفعّلة')}</h2>
              <ul className="apex-sport-pills">{setup.sports.map(sport => <li key={sport.id} className="apex-sport-pill">{ar ? sport.label_ar : sport.label_en}</li>)}</ul>
              <div className="journey-actions">
                {catalog.filter(sport => !setup.sports?.some(enabled => enabled.catalog_key === sport.key)).map(sport =>
                  <Button key={sport.key} disabled={disabled || Boolean(editing)} onClick={() => void mutate({
                    action: 'save', academy, version: setup.version, step: 'enable_sport', fields: { key: sport.key },
                  })}>{t(`Enable ${sport.en.toLowerCase()}`, `تفعيل ${sport.ar}`)}</Button>
                )}
              </div>
            </section>}
            {editing === 'branch' && <section className="journey-card apex-focus-card onboarding-setup-editor">
              <h2>{t('Branch draft — unsaved changes', 'مسودة الفرع — تغييرات غير محفوظة')}</h2>
              <form onSubmit={e => save(e, 'branch')}>
                <label htmlFor="branch">{t('Branch name', 'اسم الفرع')}</label>
                <Input id="branch" required maxLength={160} value={branch} onChange={e => setBranch(e.target.value)} />
                <TimezoneSelect value={timezone} onChange={setTimezone} arabic={ar} />
                <div className="journey-actions">
                  <Button disabled={disabled} className="button" type="submit">{t('Save branch', 'حفظ الفرع')}</Button>
                  <Button type="button" onClick={() => setEditing(null)}>{t('Discard unsaved draft', 'تجاهل المسودة غير المحفوظة')}</Button>
                </div>
              </form>
            </section>}
            {editing === 'sport' && <section className="journey-card apex-focus-card onboarding-setup-editor">
              <h2>{t('Sport draft — unsaved changes', 'مسودة الرياضة — تغييرات غير محفوظة')}</h2>
              <form onSubmit={e => save(e, 'sport')}>
                <label htmlFor="sport-en">{t('Sport label — English', 'اسم الرياضة — الإنجليزية')}</label>
                <Input id="sport-en" required maxLength={160} dir="ltr" value={sportEn} onChange={e => setSportEn(e.target.value)} />
                <label htmlFor="sport-ar">{t('Sport label — Arabic', 'اسم الرياضة — العربية')}</label>
                <Input id="sport-ar" required maxLength={160} dir="rtl" value={sportAr} onChange={e => setSportAr(e.target.value)} />
                <div className="journey-actions">
                  <Button disabled={disabled} type="submit" className="button">{t('Save sport', 'حفظ الرياضة')}</Button>
                  <Button type="button" onClick={() => setEditing(null)}>{t('Discard unsaved draft', 'تجاهل المسودة غير المحفوظة')}</Button>
                </div>
              </form>
            </section>}
            {setup.branch && setup.sport && !setup.complete && <section className="journey-card apex-focus-card">
              <h2>{t('Review and complete', 'المراجعة والإكمال')}</h2>
              <p>{setup.branch.name} · {ar ? setup.sport.label_ar : setup.sport.label_en} · <bdi>{setup.timezone}</bdi>
              </p>
              <p>{t('Confirm this sport for the branch. This completes initial setup only.', 'أكد هذه الرياضة للفرع. سيكتمل الإعداد الأولي فقط.')}</p>
              <Button disabled={disabled} className="button" onClick={() => void mutate({ action: 'save', academy, version: setup.version, step: 'complete', fields: {} })}>{t('Complete initial setup', 'إكمال الإعداد الأولي')}</Button>
            </section>}
            <p className="muted">{t('Your saved setup can be resumed anytime.', 'يمكنك استئناف الإعداد المحفوظ في أي وقت.')}</p>
          </>}
        </>}
  </WorkspacePanes></WorkspaceShell></div>;
}
