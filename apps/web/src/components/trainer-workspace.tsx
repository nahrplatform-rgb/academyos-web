"use client";
import Link from 'next/link';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { useRouter } from 'next/navigation';
import { SignInButton, SignUpButton, UserButton, useUser } from '@clerk/nextjs';
import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import WorkspaceShell, { PublicWorkspace } from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { Button, Input } from './ui/controls';
type Props = {
    locale: string;
    mode: 'owner' | 'trainer' | 'invitation';
    academy?: string;
};
type Appointment = {
    id: string;
    recipient: string;
    state: string;
    delivery: string;
    version: number;
    expires_at: string;
    display_name: string;
    branch_name: string;
};
type Result<T = Appointment> = {
    items?: T[];
    more?: boolean;
    branch?: { branch_id: string; branch_name: string };
    role?: string;
    state?: string;
    display_name?: string;
    branch_name?: string;
    academy_id?: string;
    accepted?: boolean;
    cancelled?: boolean;
};
type Command = Record<string, unknown>;
class Failure extends Error {
    constructor(public code: string) { super(code); }
}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
async function exchange(body: Command) { const res = await fetch('/api/trainers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000), body: JSON.stringify(body) }); if (!res.ok)
    throw new Failure('invalid'); }
export default function TrainerWorkspace(props: Props) {
    const session = useUser(), [handoff, setHandoff] = useState(props.mode !== 'invitation'), [failed, setFailed] = useState(false), [authExpired, setAuthExpired] = useState(false);
    const handoffRequest = useRef<Promise<void> | null>(null);
    useEffect(() => { if (session.isLoaded)
        return; const timer = setTimeout(() => setAuthExpired(true), 15000); return () => clearTimeout(timer); }, [session.isLoaded]);
    useEffect(() => {
        let live = true;
        if (props.mode === 'invitation') {
            if (!handoffRequest.current) {
                const fragment = window.location.hash.slice(1);
                window.history.replaceState(null, '', window.location.pathname);
                const [invitation, token] = fragment.split('.');
                handoffRequest.current = fragment ? exchange({ action: 'exchange', invitation, token }) : Promise.resolve();
            }
            handoffRequest.current.then(() => { if (live)
                setHandoff(true); }).catch(() => { if (live)
                setFailed(true); });
        }
        return () => { live = false; };
    }, [props.mode]);
    if (failed)
        return <PublicWorkspace locale={props.locale} title={props.locale === 'ar' ? 'تسجيل الدخول والصلاحية' : 'Sign-in and access'}><p role="alert">{props.locale === 'ar' ? 'افتح رابط الدعوة الأصلي وحاول مجدداً.' : 'Reopen the original invitation link and try again.'}</p></PublicWorkspace>;
    if (!session.isLoaded || !handoff)
        return <PublicWorkspace locale={props.locale} title={props.locale === 'ar' ? 'تسجيل الدخول والصلاحية' : 'Sign-in and access'}><p role="status">{authExpired ? (props.locale === 'ar' ? 'تعذر تحميل تسجيل الدخول. أعد تحميل الصفحة.' : 'Could not load sign-in. Reload this page.') : (props.locale === 'ar' ? 'جارٍ التحميل…' : 'Loading…')}</p>{authExpired && <Button onClick={() => window.location.reload()}>{props.locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}</Button>}</PublicWorkspace>;
    if (!session.user)
        return <PublicWorkspace locale={props.locale} title={props.locale === 'ar' ? 'تسجيل الدخول والصلاحية' : 'Sign-in and access'}><section className="journey-card apex-focus-card"><span className="apex-role-badge">{props.locale === 'ar' ? 'دعوة المدرب' : 'Trainer invitation'}</span><h1>{props.locale === 'ar' ? 'دعوة المدرب' : 'Your trainer invitation'}</h1><p>{props.locale === 'ar' ? 'وثّق بريدك المقصود ثم راجع الدعوة. تسجيل الحساب وحده لا يمنح صلاحية.' : 'Verify your intended email, then review the invitation. Creating an account alone grants no academy access.'}</p><div className="journey-actions"><SignInButton forceRedirectUrl={`/${props.locale}/trainer-invitation`}><Button>{props.locale === 'ar' ? 'تسجيل الدخول' : 'Sign in'}</Button></SignInButton><SignUpButton forceRedirectUrl={`/${props.locale}/trainer-invitation`}><Button>{props.locale === 'ar' ? 'إنشاء حساب' : 'Create account'}</Button></SignUpButton></div></section></PublicWorkspace>;
    return <TrainerJourney key={`${session.user.id}:${props.mode}:${props.academy ?? ''}`} {...props} subject={session.user.id}/>;
}
function TrainerJourney({ locale: initialLocale, mode, academy, subject }: Props & {
    subject: string;
}) {
    const router = useRouter();
    const [draftOpen, setDraftOpen] = useState(false);
    const [locale, setLocale] = useState(initialLocale), ar = locale === 'ar', t = (en: string, arabic: string) => ar ? arabic : en;
    const [branch, setBranch] = useState<{ branch_id: string; branch_name: string } | null>(null), [name, setName] = useState(''), [appointments, setAppointments] = useState<Appointment[]>([]), [profile, setProfile] = useState<Result | null>(null), [more, setMore] = useState(false), [invite, setInvite] = useState<Result | null>(null);
    const [email, setEmail] = useState(''), [confirmed, setConfirmed] = useState(false), [reason, setReason] = useState(''), [inspected, setInspected] = useState<Appointment | null>(null), [selected, setSelected] = useState<Appointment | null>(null), [review, setReview] = useState<Command | null>(null);
    const [busy, setBusy] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState(''), [unknown, setUnknown] = useState(false), [blocked, setBlocked] = useState(false);
    const readInFlight = useRef(false);
    const appointmentOpener = useRef<HTMLButtonElement | null>(null);
    const creationOpener = useRef<HTMLButtonElement>(null);
    const active = useRef(true), locked = useRef(false), generation = useRef(0), controllers = useRef(new Set<AbortController>()), operation = useRef<string | null>(null), heading = useRef<HTMLHeadingElement>(null);
    const storageKey = `academyos:trainer:${subject}:${mode}:${academy ?? 'invitation'}`;
    function wipe() { setDraftOpen(false); setBranch(null); setAppointments([]); setProfile(null); setInvite(null); setSelected(null); setInspected(null); setEmail(''); setName(''); setReason(''); setReview(null); setConfirmed(false); }
    function fail(e: unknown) { if (!active.current)
        return; const code = e instanceof Failure ? e.code : 'unavailable'; setError(code); if (code === 'denied' || code === 'setup_required') {
        wipe();
        setBlocked(true);
    } }
    async function request<T = Appointment>(body: Command): Promise<Result<T>> { const c = new AbortController(); controllers.current.add(c); const timeout = setTimeout(() => c.abort(), 15000); try {
        const res = await fetch('/api/trainers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...(academy ? { academy } : {}) }), cache: 'no-store', signal: c.signal });
        const json = await res.json();
        if (!active.current || c.signal.aborted)
            throw new Failure('stale');
        if (!res.ok)
            throw new Failure(json.error ?? 'unavailable');
        return json.data;
    }
    finally {
        clearTimeout(timeout);
        controllers.current.delete(c);
    } }
    function forget() { operation.current = null; try {
        sessionStorage.removeItem(storageKey);
    }
    catch { } }
    async function load(after?: string, inspect?: string, confirmedNotice = '') {
        const ticket = ++generation.current;
        readInFlight.current = true;
        setBusy(true);
        setError('');
        setNotice(confirmedNotice);
        setBlocked(false);
        setBranch(null);
        setInvite(null);
        if (!inspect) setAppointments([]);
        setInspected(null);
        setProfile(null);
        try {
            if (mode === 'owner') {
                const r = await request({ action: 'owner-list', ...(after ? { after } : {}), ...(inspect ? { inspect } : {}) });
                if (ticket !== generation.current)
                    return;
                setBranch(r.branch ?? null);
                if (inspect) setInspected(r.items?.[0] ?? null); else setAppointments(r.items ?? []);
                setMore(Boolean(r.more));
            }
            else if (mode === 'trainer') {
                const r = await request({ action: 'profile' });
                if (ticket !== generation.current)
                    return;
                setProfile(r);
                setMore(Boolean(r.more));
            }
            else {
                const r = await request({ action: 'review' });
                if (ticket !== generation.current)
                    return;
                setInvite(r);
            }
        }
        catch (e) {
            if (ticket === generation.current) { setAppointments([]); fail(e); }
        }
        finally {
            if (active.current && ticket === generation.current) { readInFlight.current = false; setBusy(false); }
        }
    }
    const refresh = useEffectEvent(() => {
        if (locked.current || unknown || document.visibilityState !== 'visible') return;
        if (email || reason || review || confirmed || name) {
            setReview(null); setConfirmed(false);
            setNotice('recheck');
            return;
        }
        if (!readInFlight.current) void load();
    });
    useEffect(() => {
        active.current = true;
        const pendingControllers = controllers.current;
        let live = true;
        void Promise.resolve().then(() => { if (!live)
            return; try {
            const saved = sessionStorage.getItem(storageKey);
            if (saved && uuid.test(saved)) {
                operation.current = saved;
                setUnknown(true);
            }
        }
        catch { } void load(); });
        const stopResume = listenForVisibleResume(() => refresh());
        return () => { live = false; active.current = false; pendingControllers.forEach(c => c.abort()); stopResume(); };
        // Keyed identity/context owns every private request and draft.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => { if (review || unknown)
        heading.current?.focus(); }, [review, unknown]);
    async function commit() {
        if (locked.current || !review || operation.current)
            return;
        locked.current = true;
        setBusy(true);
        setError('');
        setNotice('');
        const op = crypto.randomUUID();
        operation.current = op;
        try {
            sessionStorage.setItem(storageKey, op);
        }
        catch { }
        try {
            await request({ ...review, op });
            if (!active.current)
                return;
            forget();
            setReview(null);
            setSelected(null);
            setEmail('');
            setDraftOpen(false);
            setName('');
            setReason('');
            setConfirmed(false);
            await load(undefined, undefined, 'saved');
        }
        catch (e) {
            if (!active.current)
                return;
            const code = e instanceof Failure ? e.code : 'unavailable';
            if (['invalid', 'denied', 'recipient_not_authorized', 'setup_required', 'conflict', 'limited'].includes(code)) {
                forget();
                setReview(null);
                fail(e);
            }
            else {
                setUnknown(true);
                setReview(null);
                wipe();
                setError('unknown');
            }
        }
        finally {
            locked.current = false;
            if (active.current)
                setBusy(false);
        }
    }
    async function reconcile() { if (locked.current || !operation.current)
        return; locked.current = true; setBusy(true); setError(''); setNotice(''); try {
        const r = await request({ action: mode === 'invitation' ? 'reconcile-accept' : 'operation', op: operation.current });
        if (!active.current)
            return;
        forget();
        setUnknown(false);
        await load(undefined, undefined, r.cancelled ? 'cancelled' : 'recovered');
    }
    catch (e) {
        fail(e);
    }
    finally {
        locked.current = false;
        if (active.current)
            setBusy(false);
    } }
    function prepare(e: FormEvent) { e.preventDefault(); if (!confirmed || !email.trim() || !name.trim() || !branch)
        return; setNotice(''); setReview({ action: 'appoint', branch: branch.branch_id, name: name.trim(), invitation: crypto.randomUUID(), email: email.trim().toLowerCase(), confirmed: true }); }
    function navigate(e: MouseEvent<HTMLAnchorElement>) {
        if (busy || unknown) { e.preventDefault(); return; }
        const languageTarget = new URL(`/${ar ? 'en' : 'ar'}/${mode === 'invitation' ? 'trainer-invitation' : `workspace/${academy}/${mode === 'trainer' ? 'trainer' : 'staff'}`}`, window.location.origin).href;
        if (e.currentTarget.href === languageTarget) {
            e.preventDefault(); setLocale(ar ? 'en' : 'ar'); return;
        }
        if ((name || email || reason || review) && !window.confirm(t('Discard this unsaved draft?', 'تجاهل المسودة غير المحفوظة؟'))) e.preventDefault();
    }
    const errorText: Record<string, string> = { denied: t('Access unavailable. Check your account and workspace.', 'الصلاحية غير متاحة. تحقق من حسابك ومساحة العمل.'), invalid: t('Check the invitation link and required fields.', 'تحقق من رابط الدعوة والحقول المطلوبة.'), recipient_not_authorized: t('This recipient has not been separately authorized for the synthetic staging test. No invitation was created.', 'لم يُعتمد هذا المستلم بشكل منفصل لاختبار البيئة التجريبية. لم تُنشأ دعوة.'), conflict: t('The appointment changed. Refresh and review its current state before trying again.', 'تغيرت الدعوة. حدّث الحالة وراجعها قبل المحاولة.'), limited: t('Too many requests. Wait and try again.', 'طلبات كثيرة. انتظر وحاول مجدداً.'), unavailable: t('Could not load current access. Retry.', 'تعذر تحميل الصلاحية الحالية. أعد المحاولة.'), unknown: t('The result is not confirmed. Check the original operation before starting another.', 'النتيجة غير مؤكدة. تحقق من العملية الأصلية قبل بدء أخرى.'), setup_required: t('Complete initial academy setup first.', 'أكمل الإعداد الأولي أولاً.') };
    const title = mode === 'owner' ? t('Trainer appointments', 'تعيينات المدربين') : mode === 'invitation' ? t('Your trainer invitation', 'دعوة المدرب') : t('Your staff profile', 'ملفك الوظيفي');
    const scope = t('Trainer access: your own fictional staff profile and explicitly assigned published sessions, including fictional player display names. No player profiles or contact details, other staff, salary or Owner controls.', 'صلاحية المدرب: ملفك الوظيفي الخيالي والتدريبات المنشورة والمخصصة لك صراحة، بما فيها أسماء عرض اللاعبين الخياليين. لا ملفات لاعبين أو بيانات اتصال أو موظفين آخرين أو راتب أو أدوات المالك.');
    const state = (s: string) => ({ pending: t('Awaiting recipient acceptance', 'بانتظار قبول المستلم'), accepted: t('Trainer appointment accepted; current access is checked on each request', 'قُبل تعيين المدرب؛ تُفحص الصلاحية الحالية مع كل طلب'), ended: t('Trainer appointment ended', 'انتهى تعيين المدرب'), revoked: t('Invitation revoked', 'أُلغيت الدعوة'), expired: t('Invitation expired', 'انتهت صلاحية الدعوة') }[s] ?? s);
    const delivery = (s: string) => ({ queued: t('Queued; not sent yet', 'في الطابور؛ لم تُرسل بعد'), sending: t('Delivery pending', 'الإرسال قيد الانتظار'), accepted: t('Provider accepted; inbox unverified', 'قبِل المزود الرسالة؛ الوصول غير مؤكد'), failed: t('Delivery failed; retry the original invitation', 'فشل الإرسال؛ أعد إرسال الدعوة الأصلية'), unknown: t('Delivery unconfirmed; do not create a replacement', 'الإرسال غير مؤكد؛ لا تُنشئ بديلاً'), blocked: t('Delivery blocked; check the authorized staging recipient', 'الإرسال محظور؛ تحقق من المستلم المعتمد') }[s] ?? s);
    const path = mode === 'invitation' ? 'trainer-invitation' : `workspace/${academy}/${mode === 'trainer' ? 'trainer' : 'staff'}`;

    function closeInspector() { if (busy || unknown) return; if (review) { setReview(null); return; } if (draftOpen && !review) { setDraftOpen(false); requestAnimationFrame(() => creationOpener.current?.focus()); return; } if (mode !== 'owner' && !review) { router.push(`/${locale}/workspace`); return; } setReview(null); setSelected(null); setInspected(null); requestAnimationFrame(() => appointmentOpener.current?.focus()); }
    const confirmedPending = busy && (notice === 'saved' || notice === 'recovered');
    const noticeText = notice === 'recheck' ? t('Draft retained. Recheck current state before a new confirmation; current server authority and version are checked on submit.', 'حُفظت المسودة في الذاكرة. أعد التحقق قبل تأكيد جديد؛ تُفحص الصلاحية والإصدار على الخادم عند الإرسال.') : notice === 'cancelled' ? t('The original operation was cancelled before commit. Review before starting again.', 'أُلغيت العملية الأصلية قبل الحفظ. راجع قبل البدء مجدداً.') : confirmedPending ? t('Operation confirmed. Loading current access…', 'تأكدت العملية. جارٍ تحميل الصلاحية الحالية…') : error ? t('Operation confirmed; current access could not be refreshed. Retry loading.', 'تأكدت العملية؛ تعذر تحديث الصلاحية الحالية. أعد التحميل.') : t('Operation confirmed. Current saved state is shown below.', 'تأكدت العملية. الحالة المحفوظة الحالية موضحة أدناه.');
    const inspector = <>
      {notice && (review || selected || draftOpen || unknown) && <p role="status" className="notice">{noticeText}</p>}
      {draftOpen && !review && !unknown && !blocked && mode === 'owner' && branch && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Draft appointment','مسودة تعيين')}</span><h2>{t('Invite a fictional trainer','دعوة مدرب خيالي')}</h2><p>{t('Trainer','مدرب')} · {branch.branch_name}</p><p>{scope}</p><p className="eyebrow">{t('1. Enter details → 2. Review → 3. Confirm','١. البيانات ← ٢. المراجعة ← ٣. التأكيد')}</p><form onSubmit={prepare}><fieldset disabled={Boolean(review) || busy}><legend className="visually-hidden">{t('Appointment details','بيانات التعيين')}</legend>
 <label>{t('Fictional staff name','اسم الموظف الخيالي')}<Input required maxLength={160} value={name} onChange={e=>{setName(e.target.value);setConfirmed(false);}}/></label>
 <label>{t('Intended test recipient email','بريد مستلم الاختبار المقصود')}<Input required type="email" maxLength={254} value={email} dir="ltr" onChange={e=>{setEmail(e.target.value);setConfirmed(false);}}/></label>
 <label className="checkbox-row"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t('I explicitly approve this fictional Trainer appointment in this branch.','أوافق صراحة على تعيين هذا المدرب الخيالي في هذا الفرع.')}</label><p>{t('Invitation expires after 72 hours. Access begins only after verified-recipient acceptance.','تنتهي الدعوة بعد ٧٢ ساعة. تبدأ الصلاحية بعد قبول المستلم الموثق فقط.')}</p><Button className="button" type="submit" disabled={!confirmed||!name.trim()||!email.trim()}>{t('Review appointment','مراجعة التعيين')}</Button></fieldset></form></section>}
      {inspected && !selected && !review && !unknown && !blocked && <section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Recipient inspection','فحص المستلم')}</span><h3>{inspected.display_name}</h3><p><bdi dir="ltr">{inspected.recipient}</bdi></p><p>{state(inspected.state)}</p><p>{delivery(inspected.delivery)}</p><p>{scope}</p><p>{new Date(inspected.expires_at).toLocaleString(ar?'ar-EG':'en-GB',{timeZone:'UTC'})} UTC</p></section>}



      {error && (unknown || review || selected || draftOpen) && <p role="alert" className="notice error">{errorText[error] ?? errorText.unavailable}</p>}
      {busy && !confirmedPending && <p role="status">{t('Loading… awaiting confirmation','جارٍ التحميل… بانتظار التأكيد')}</p>}

 {unknown ? <section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Recovery required','يتطلب التحقق')}</span><h2>{t('Check the original operation', 'تحقق من العملية الأصلية')}</h2><Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button><p>{t('If the invitation handoff expired, reopen the original email link in this browser and check again.', 'إذا انتهت جلسة الدعوة، افتح رابط البريد الأصلي في هذا المتصفح وتحقق مجدداً.')}</p></section> : null}

      {unknown && <p>{t('Keep the original operation reference. Use Check original operation before any replacement.', 'احتفظ بمرجع العملية الأصلي. تحقق منه قبل أي طلب بديل.')}</p>}
 {selected&&!review&&!unknown&&<section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Access action','إجراء الصلاحية')}</span><h2>{selected.state==='accepted'?t('End this Trainer appointment','إنهاء تعيين هذا المدرب'):t('Revoke this invitation','إلغاء هذه الدعوة')}</h2><p>{selected.display_name} · {selected.branch_name} · <bdi>{selected.recipient}</bdi></p><p>{t('Only this Trainer role and branch appointment end. Other roles and history are preserved.','ينتهي دور المدرب وتعيين الفرع هذا فقط. تُحفظ الأدوار الأخرى والسجلات.')}</p><form onSubmit={e=>{e.preventDefault();if(reason.trim())setReview({action:selected.state==='accepted'?'end':'revoke',invitation:selected.id,version:selected.version,reason:reason.trim()});}}><label>{t('Fictional test reason','سبب الاختبار الخيالي')}<Input required maxLength={240} value={reason} onChange={e=>setReason(e.target.value)}/></label><div className="journey-actions"><Button type="submit">{t('Review ending access','مراجعة إنهاء الصلاحية')}</Button></div></form></section>}

 {review && !unknown && !blocked && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Final review','المراجعة النهائية')}</span><h2>{t('Review the exact access', 'مراجعة الصلاحية المحددة')}</h2><p>{review.action==='appoint'?String(review.name):selected?.display_name ?? invite?.display_name} · {branch?.branch_name ?? selected?.branch_name ?? invite?.branch_name}</p>{review.action === 'appoint' && <p><bdi dir="ltr">{String(review.email)}</bdi></p>}{selected && <p><bdi dir="ltr">{selected.recipient}</bdi></p>}<p>{scope}</p>{['end', 'revoke'].includes(String(review.action)) && <p>{t('The next server request will lose this Trainer appointment’s access. Other roles and history are preserved.', 'يفقد الطلب التالي للخادم صلاحية تعيين المدرب هذا. تُحفظ الأدوار الأخرى والسجل.')} {String(review.reason)}</p>}<div className="journey-actions"><Button className="button" disabled={busy} onClick={() => void commit()}>{busy ? t('Awaiting confirmation…', 'بانتظار التأكيد…') : review.action === 'accept' ? t('Accept Trainer appointment', 'قبول تعيين المدرب') : review.action === 'appoint' ? t('Confirm appointment', 'تأكيد الدعوة') : t('Confirm this operation', 'تأكيد العملية')}</Button><Button disabled={busy} onClick={() => setReview(null)}>{t('Back to review', 'العودة للمراجعة')}</Button></div></section>}
      {!unknown && !selected && !inspected && !review && !draftOpen && mode === 'owner' && <div className="apex-focus-card"><span className="apex-role-badge">{t('Appointment guide','دليل التعيينات')}</span><p>{t('Select an appointment to review its scope or end access. Exact recipient details load only when explicitly inspected.', 'اختر تعييناً لمراجعة نطاقه أو إنهاء الصلاحية. يُحمّل البريد المحدد عند طلب فحصه فقط.')}</p></div>}
      {mode !== 'owner' && !review && !unknown && <p>{scope}</p>}
    </>;
    return <WorkspaceShell role={mode==='trainer'?'trainer':mode==='owner'?'owner':'workspace'} module="people" locale={locale} context={mode === 'trainer' ? t('Trainer workspace', 'مساحة المدرب') : t('Academy workspace', 'مساحة الأكاديمية')} title={title} homeHref={`/${locale}/workspace`} languageHref={`/${ar ? 'en' : 'ar'}/${path}`} onNavigate={navigate} account={<UserButton />} navigation={[...(mode === 'trainer' ? [{href:`/${locale}/workspace/${academy}/trainer/home`,label:t('Home','الرئيسية')},{href:`/${locale}/workspace/${academy}/trainer/calendar`,label:t('Calendar','التقويم')}] : []), { href: `/${locale}/workspace`, label: t('Your workspaces', 'مساحات العمل') }, ...(mode === 'owner' ? [{ href: `/${locale}/workspace/${academy}/staff`, label: title, current: true }, { href: `/${locale}/workspace/${academy}`, label: t('Initial setup', 'الإعداد الأولي') }] : [])]}>
 <WorkspacePanes arabic={ar} title={draftOpen && !review ? t('New appointment','دعوة جديدة') : review ? t('Confirm appointment','تأكيد الدعوة') : t('Appointment details','تفاصيل الدعوة')} inspector={inspector} selected={Boolean(unknown || review || selected || inspected || draftOpen)} onBack={closeInspector} selectionKey={review ? 'review' : selected?.id ?? inspected?.id ?? (draftOpen ? 'draft' : '')} blocked={busy || unknown}>
 <header className="task-header apex-studio-head"><div><span className="apex-role-badge">{mode === 'owner' ? t('Staff access', 'صلاحية الطاقم') : mode === 'invitation' ? t('Invitation review', 'مراجعة الدعوة') : t('Staff profile', 'الملف الوظيفي')}</span><h1 ref={heading} tabIndex={-1}>{title}</h1></div>{!unknown && mode === 'owner' && <div className="read-toolbar"><Button disabled={busy} onClick={() => { if (email || reason || review) { setReview(null); setConfirmed(false); setNotice('recheck'); } void load(undefined, undefined, notice === 'saved' || notice === 'recovered' ? notice : ''); }}>{t(error ? 'Retry current read' : 'Refresh view', error ? 'إعادة محاولة قراءة الحالة' : 'تحديث العرض')}</Button></div>}{mode !== 'owner' && !unknown && <div className="read-toolbar"><Button disabled={busy} onClick={() => void load(undefined, undefined, notice === 'saved' || notice === 'recovered' ? notice : '')}>{t(error ? 'Retry current read' : 'Refresh view', error ? 'إعادة محاولة قراءة الحالة' : 'تحديث العرض')}</Button></div>}</header>{mode === 'owner' && branch && <p className="scope-line"><strong>{branch.branch_name}</strong><span>{t('Trainer appointments','تعيينات المدربين')}</span></p>}{mode !== 'owner' && !unknown && !review && error && <p role="alert" className="journey-error">{errorText[error] ?? errorText.unavailable}</p>} {!busy&&!unknown&&!blocked&&!review&&mode==='invitation'&&invite&&<section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Pending review','قيد المراجعة')}</span><h2>{invite.display_name}</h2><p>{t('Trainer','مدرب')} · {invite.branch_name}</p><p>{scope}</p>{invite.state==='accepted'?<Link className="button" href={`/${locale}/workspace/${invite.academy_id}/trainer`}>{t('Open staff profile','فتح الملف الوظيفي')}</Link>:<Button onClick={()=>setReview({action:'accept'})}>{t('Review acceptance','مراجعة القبول')}</Button>}</section>}
 {!busy&&!unknown&&!blocked&&!error&&!review&&mode==='trainer'&&profile&&<section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Active appointment','تعيين نشط')}</span><h2>{profile.display_name}</h2><p>{t('Trainer','مدرب')} · {profile.branch_name}</p><p>{scope}</p><p>{t('Your schedule includes only published dates currently assigned to you. Open a session to view its attendance register; recording follows the session window.','يتضمن جدولك التواريخ المنشورة والمخصصة لك حالياً فقط. افتح جلسة لعرض سجل الحضور؛ يتاح التسجيل خلال الفترة المحددة للجلسة.')}</p><div className="journey-actions"><Link className="button" href={`/${locale}/workspace/${academy}/attendance/scan`}>{t('Open session scanner','فتح ماسح الجلسات')}</Link><Link className="button" href={`/${locale}/workspace/${academy}/trainer/schedule`}>{t('Open training schedule','فتح جدول التدريب')}</Link><Link className="button" href={`/${locale}/workspace/${academy}/development`}>{t('Development feedback','ملاحظات التطور')}</Link></div></section>}
<p className="eyebrow">{t('Synthetic staging only. No real staff data.', 'بيئة اختبار فقط. لا بيانات موظفين حقيقية.')}</p>
 {error && !unknown && !review && !selected && !draftOpen && mode === 'owner' && <p role="alert" className="notice error">{errorText[error] ?? errorText.unavailable}</p>}{notice && !review && !selected && !draftOpen && !unknown && <p role="status" className="notice">{noticeText}</p>}
 {busy && !confirmedPending && <p role="status">{t('Loading… awaiting confirmation', 'جارٍ التحميل… بانتظار التأكيد')}</p>}

 {!busy && !unknown && !blocked && mode === 'owner' && branch && <>

 <section className="journey-card apex-planning-card"><div className="section-heading"><h2>{t('Saved appointments','التعيينات المحفوظة')}</h2><Button ref={creationOpener} className="button" disabled={busy || unknown || Boolean(review)} onClick={event=>{appointmentOpener.current=event.currentTarget;setSelected(null);setInspected(null);setDraftOpen(true);}}>{t('Invite trainer','دعوة مدرب')}</Button></div>{!error && appointments.length===0 && <p>{t('No appointments on this page.','لا توجد تعيينات في هذه الصفحة.')}</p>}{appointments.length > 0 && <table className="workspace-table"><caption className="visually-hidden">{t('Saved appointments','التعيينات المحفوظة')}</caption><thead><tr><th>{t('Appointment','التعيين')}</th><th>{t('Current state','الحالة الحالية')}</th><th>{t('Actions','الإجراءات')}</th></tr></thead><tbody>{appointments.map(v=><tr key={v.id} className={inspected?.id===v.id||selected?.id===v.id?'selected':undefined}><th scope="row"><Button onClick={event=>{appointmentOpener.current=event.currentTarget;setDraftOpen(false);setInspected(v);setSelected(null);}}>{v.display_name}</Button><p>{v.branch_name}</p></th><td><bdi dir="ltr">{v.recipient.replace(/^(.).*@/,'$1***@')}</bdi><p>{state(v.state)}</p><p>{delivery(v.delivery)}</p><p>{new Date(v.expires_at).toLocaleString(ar?'ar-EG':'en-GB',{timeZone:'UTC'})} UTC</p></td><td><div className="journey-actions"><Button onClick={event=>{appointmentOpener.current=event.currentTarget;setDraftOpen(false);void load(undefined,v.id);}}>{t('Inspect exact recipient','فحص المستلم المحدد')}</Button>{['pending','accepted'].includes(v.state)&&<Button onClick={event=>{appointmentOpener.current = event.currentTarget; setDraftOpen(false);setSelected(v);setReason('');setReview(null);}}>{v.state==='accepted'?t('End appointment','إنهاء التعيين'):t('Revoke invitation','إلغاء الدعوة')}</Button>}{v.state==='pending'&&['queued','failed'].includes(v.delivery)&&<Button onClick={() => { setSelected(v); setReview({ action: 'retry', invitation: v.id, version: v.version }); }}>{t('Review delivery retry','مراجعة إعادة الإرسال')}</Button>}</div></td></tr>)}</tbody></table>}{more&&<Button onClick={()=>void load(appointments.at(-1)?.id)}>{t('Next page','الصفحة التالية')}</Button>}</section>

 </>}

 </WorkspacePanes></WorkspaceShell>;
}
