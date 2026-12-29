"use client";
import Link from 'next/link';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { useRouter } from 'next/navigation';
import { SignInButton, SignUpButton, UserButton, useUser } from '@clerk/nextjs';
import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import WorkspaceShell, { PublicWorkspace } from './workspace-shell';
import AppointmentDirectory from './appointment-directory';
import WorkspacePanes from './workspace-panes';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import { Button, Input } from './ui/controls';
import { WorkspaceReadFailure } from '@/lib/workspace-read-owner';
type Props = {
    locale: string;
    mode: 'owner' | 'guardian' | 'invitation';
    academy?: string;
    player?: string;
};
type Person = {
    id?: string;
    display_name: string;
    branch_name: string;
};
type Appointment = {
    id: string;
    recipient: string;
    state: string;
    delivery: string;
    version: number;
    expires_at: string;
    link_id?: string | null;
    training_enabled?: boolean;
    development_enabled?: boolean;
};
type Result<T = Appointment> = {
    items?: T[];
    more?: boolean;
    player?: Person;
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
async function exchange(body: Command) { const res = await fetch('/api/guardians', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000), body: JSON.stringify(body) }); if (!res.ok)
    throw new Failure('invalid'); }
export default function GuardianWorkspace(props: Props) {
    const serverSubject = useWorkspaceSubject();
    const session = useUser(), [handoff, setHandoff] = useState(props.mode !== 'invitation'), [failed, setFailed] = useState(false), [authExpired, setAuthExpired] = useState(false);
    const handoffRequest = useRef<Promise<void> | null>(null);
    const ar = props.locale === 'ar';
    const t = (en: string, arabic: string) => ar ? arabic : en;
    const subject = props.mode === 'invitation' ? (session.user?.id ?? null) : (serverSubject ?? session.user?.id ?? null);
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
    if (props.mode === 'invitation') {
        if (failed)
            return <PublicWorkspace locale={props.locale} title={t('Sign-in and access', 'تسجيل الدخول والصلاحية')}><p role="alert">{t('Reopen the original invitation link and try again.', 'افتح رابط الدعوة الأصلي وحاول مجدداً.')}</p></PublicWorkspace>;
        if (!session.isLoaded || !handoff)
            return <PublicWorkspace locale={props.locale} title={t('Sign-in and access', 'تسجيل الدخول والصلاحية')}><SkeletonPage variant="directory" delayMs={150} label={t('Loading invitation…', 'جارٍ تحميل الدعوة…')} />{authExpired && <div className="journey-actions"><Button onClick={() => window.location.reload()}>{t('Retry', 'إعادة المحاولة')}</Button></div>}</PublicWorkspace>;
        if (!session.user)
            return <PublicWorkspace locale={props.locale} title={t('Sign-in and access', 'تسجيل الدخول والصلاحية')}>
                <div className="apex-guardian-entry-layout">
                    <aside className="apex-guardian-entry-art" aria-hidden="true">
                        <p className="apex-guardian-entry-eyebrow">APEX SIGNATURE</p>
                        <p className="apex-guardian-entry-title">{t('One connected academy.', 'أكاديمية واحدة متصلة.')}</p>
                        <p className="apex-guardian-entry-tagline">{t('Precision in every session.', 'الدقة في كل حصة.')}</p>
                        <span className="apex-guardian-entry-rings" />
                    </aside>
                    <section className="journey-card apex-focus-card apex-guardian-entry-card">
                        <span className="apex-role-badge">{t('Guardian invitation', 'دعوة ولي الأمر')}</span>
                        <h1>{t('Your guardian invitation', 'دعوة ولي الأمر')}</h1>
                        <p>{t('Verify your intended email, then review the invitation. Creating an account alone grants no player access.', 'وثّق بريدك المقصود ثم راجع الدعوة. تسجيل الحساب وحده لا يمنح صلاحية.')}</p>
                        <div className="journey-actions">
                            <SignInButton forceRedirectUrl={`/${props.locale}/guardian-invitation`}><Button>{t('Sign in', 'تسجيل الدخول')}</Button></SignInButton>
                            <SignUpButton forceRedirectUrl={`/${props.locale}/guardian-invitation`}><Button>{t('Create account', 'إنشاء حساب')}</Button></SignUpButton>
                        </div>
                    </section>
                </div>
            </PublicWorkspace>;
    }
    if (!subject) {
        const title = props.mode === 'owner' ? t('Guardian appointments', 'دعوات أولياء الأمور') : t('Your linked players', 'اللاعبون المرتبطون بك');
        const path = `workspace/${props.academy}/${props.mode === 'guardian' ? 'guardian' : `players/${props.player}/guardians`}`;
        return <WorkspaceShell role={props.mode === 'guardian' ? 'guardian' : 'owner'} module={props.mode === 'guardian' ? 'family' : 'people'} locale={props.locale} context={props.mode === 'guardian' ? t('Guardian workspace', 'مساحة ولي الأمر') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')} title={title} homeHref={`/${props.locale}/workspace`} languageHref={`/${ar ? 'en' : 'ar'}/${path}`} navigation={[{ href: `/${props.locale}/${path}`, label: title, current: true }]} account={<UserButton />}>
            {!session.isLoaded ? <SkeletonPage variant="directory" delayMs={150} label={t('Loading…', 'جارٍ التحميل…')} /> : <section className="journey-card"><div className="apex-recovery-panel"><p role="alert">{t('Please sign in to continue.', 'يرجى تسجيل الدخول للمتابعة.')}</p><div className="journey-actions"><Link className="button primary" href={`/${props.locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link></div></div></section>}
        </WorkspaceShell>;
    }
    return <GuardianJourney key={`${subject}:${props.mode}:${props.academy ?? ''}:${props.player ?? ''}`} {...props} subject={subject}/>;
}
function GuardianJourney({ locale, mode, academy, player: playerId, subject }: Props & {
    subject: string;
}) {
    const router = useRouter();
    const readOwner = useWorkspaceReadOwner(subject, academy ?? 'invitation');
    const { showToast } = useToast();
    const { confirm } = useConfirmDialog();
    const [draftOpen, setDraftOpen] = useState(false);
    const ar = locale === 'ar', t = (en: string, arabic: string) => ar ? arabic : en;
    const [person, setPerson] = useState<Person | null>(null), [appointments, setAppointments] = useState<Appointment[]>([]), [children, setChildren] = useState<Person[]>([]), [selectedChild, setSelectedChild] = useState(''), [more, setMore] = useState(false), [invite, setInvite] = useState<Result | null>(null);
    const [email, setEmail] = useState(''), [confirmed, setConfirmed] = useState(false), [reason, setReason] = useState(''), [inspected, setInspected] = useState<Appointment | null>(null), [selected, setSelected] = useState<Appointment | null>(null), [review, setReview] = useState<Command | null>(null);
    const [visibilityTarget, setVisibilityTarget] = useState<Appointment | null>(null), [trainingGrant, setTrainingGrant] = useState(false), [developmentGrant, setDevelopmentGrant] = useState(false);
    const [busy, setBusy] = useState(true), [refreshing, setRefreshing] = useState(false), [error, setError] = useState(''), [unknown, setUnknown] = useState(false), [blocked, setBlocked] = useState(false);
    const readInFlight = useRef(false);
    const [pageAfter, setPageAfter] = useState<string>();
    const appointmentOpener = useRef<HTMLButtonElement | null>(null);
    const creationOpener = useRef<HTMLButtonElement>(null);
    const active = useRef(true), locked = useRef(false), generation = useRef(0), controllers = useRef(new Set<AbortController>()), operation = useRef<string | null>(null), heading = useRef<HTMLHeadingElement>(null);
    const storageKey = `academyos:guardian:${subject}:${mode}:${academy ?? 'invitation'}`;
    const visibilityDirty = Boolean(visibilityTarget && (trainingGrant !== Boolean(visibilityTarget.training_enabled) || developmentGrant !== Boolean(visibilityTarget.development_enabled)));
    function wipe() { setPageAfter(undefined); setDraftOpen(false); setPerson(null); setAppointments([]); setChildren([]); setInvite(null); setSelected(null); setVisibilityTarget(null); setInspected(null); setEmail(''); setReason(''); setReview(null); setConfirmed(false); }
    function fail(e: unknown) { if (!active.current)
        return; const code = e instanceof Failure ? e.code : 'unavailable'; setError(code); if (code === 'denied' || code === 'setup_required') {
        wipe();
        setBlocked(true);
    } }
    async function request<T = Appointment>(body: Command): Promise<Result<T>> { const c = new AbortController(); controllers.current.add(c); const timeout = setTimeout(() => c.abort(), 15000); try {
        const res = await fetch('/api/guardians', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...(academy ? { academy } : {}) }), cache: 'no-store', signal: c.signal });
        const json = await res.json();
        if (!active.current || c.signal.aborted)
            throw new Failure('stale');
        if (!res.ok) {
            const unauthorizedInspection = body.action === 'owner-list' && Boolean(body.inspect) && (res.status === 401 || res.status === 403);
            throw new Failure(unauthorizedInspection ? 'denied' : json.error ?? 'unavailable');
        }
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
    async function load(after?: string, inspect?: string, link?: string, confirmedNotice = '', background = false, forceFresh = false) {
        const ticket = ++generation.current;
        readInFlight.current = true;
        const hasVisibleData = appointments.length > 0 || children.length > 0 || invite !== null;
        if (background || hasVisibleData) setRefreshing(true); else setBusy(true);
        setError('');
        setBlocked(false);
        if (confirmedNotice) {
            const toastText = confirmedNotice === 'cancelled'
                ? t('The original operation was cancelled before commit. Review before starting again.', 'أُلغيت العملية الأصلية قبل الحفظ. راجع قبل البدء مجدداً.')
                : confirmedNotice === 'recovered'
                    ? t('Original operation confirmed.', 'تم تأكيد العملية الأصلية.')
                    : t('Changes saved.', 'تم حفظ التغييرات.');
            showToast(toastText, confirmedNotice === 'cancelled' ? 'info' : 'success');
        }
        try {
            if (mode === 'owner') {
                let r: Result<Appointment>;
                if (!inspect && academy) {
                    const c = new AbortController();
                    controllers.current.add(c);
                    try {
                        r = await readOwner.read<Result<Appointment>>(
                            'owner',
                            '/api/guardians',
                            { action: 'owner-list', player: playerId, ...(after ? { after } : {}) },
                            c.signal,
                            // Always recheck authority before displaying a page of recipients.
                            {forceFresh: true},
                        );
                    } catch (e) {
                        if (e instanceof WorkspaceReadFailure) throw new Failure(e.status === 401 || e.status === 403 || e.code === 'denied' ? 'denied' : e.code);
                        throw e;
                    } finally {
                        controllers.current.delete(c);
                    }
                } else {
                    r = await request({ action: 'owner-list', player: playerId, ...(after ? { after } : {}), ...(inspect ? { inspect } : {}) });
                }
                if (ticket !== generation.current)
                    return;
                setPerson(r.player ?? null);
                if (inspect) {
                    const item = r.items?.find(row => row.id === inspect);
                    if (!item) throw new Failure('unavailable');
                    setInspected(item);
                } else {
                    setInspected(null);
                    setPageAfter(after);
                    setAppointments(r.items ?? []);
                    setMore(Boolean(r.more));
                }
            }
            else if (mode === 'guardian') {
                let r: Result<Person>;
                if (academy) {
                    const c = new AbortController();
                    controllers.current.add(c);
                    try {
                        r = await readOwner.read<Result<Person>>(
                            'guardian',
                            '/api/guardians',
                            { action: 'links', ...(after ? { after } : {}), ...(link ? { link } : {}) },
                            c.signal,
                            {
                                staleTime: 45_000,
                                forceFresh,
                                onRevalidated: (fresh) => {
                                    if (!active.current || ticket !== generation.current) return;
                                    const nextChildren = fresh.items ?? [];
                                    setChildren(nextChildren);
                                    setSelectedChild(prev => prev && nextChildren.some(x => x.id === prev) ? prev : nextChildren[0]?.id ?? '');
                                    setMore(Boolean(fresh.more));
                                },
                            },
                        );
                    } catch (e) {
                        if (e instanceof WorkspaceReadFailure) throw new Failure(e.status === 401 || e.status === 403 || e.code === 'denied' ? 'denied' : e.code);
                        throw e;
                    } finally {
                        controllers.current.delete(c);
                    }
                } else {
                    r = await request<Person>({ action: 'links', ...(after ? { after } : {}), ...(link ? { link } : {}) });
                }
                if (ticket !== generation.current)
                    return;
                const nextChildren = r.items ?? [];
                setChildren(nextChildren);
                setSelectedChild(prev => (link && nextChildren.some(x => x.id === link) ? link : prev && nextChildren.some(x => x.id === prev) ? prev : nextChildren[0]?.id ?? ''));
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
            if (e instanceof DOMException && e.name === 'AbortError') return;
            if (ticket === generation.current) { setInspected(null); setMore(false); setAppointments([]); setChildren([]); setInvite(null); fail(e); }
        }
        finally {
            if (active.current && ticket === generation.current) { readInFlight.current = false; setBusy(false); setRefreshing(false); }
        }
    }
    const refresh = useEffectEvent(() => {
        if (locked.current || unknown || document.visibilityState !== 'visible') return;
        if (email || reason || review || confirmed || visibilityDirty) {
            setReview(null); setConfirmed(false);
            showToast(t('Draft retained. Recheck current state before confirming.', 'حُفظت المسودة في الذاكرة. أعد التحقق قبل التأكيد.'), 'info');
            return;
        }
        if (!readInFlight.current) void load(undefined, undefined, undefined, '', true, true);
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
        catch { }
        void load();
        });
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
            readOwner.invalidatePath('/api/guardians');
            setReview(null);
            setSelected(null);
            setVisibilityTarget(null);
            setEmail('');
            setDraftOpen(false);
            setReason('');
            setConfirmed(false);
            await load(undefined, undefined, undefined, 'saved', true, true);
        }
        catch (e) {
            if (!active.current)
                return;
            const code = e instanceof Failure ? e.code : 'unavailable';
            if (['invalid', 'denied', 'recipient_not_authorized', 'setup_required', 'conflict', 'limited'].includes(code)) {
                forget();
                if (code === 'conflict') readOwner.invalidatePath('/api/guardians');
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
        return; locked.current = true; setBusy(true); setError(''); try {
        const r = await request({ action: mode === 'invitation' ? 'reconcile-accept' : 'operation', op: operation.current });
        if (!active.current)
            return;
        forget();
        readOwner.invalidatePath('/api/guardians');
        setUnknown(false);
        await load(undefined, undefined, undefined, r.cancelled ? 'cancelled' : 'recovered', true, true);
    }
    catch (e) {
        fail(e);
    }
    finally {
        locked.current = false;
        if (active.current)
            setBusy(false);
    } }
    function prepare(e: FormEvent) { e.preventDefault(); if (!confirmed || !email.trim() || !person)
        return; setReview({ action: 'appoint', player: playerId, invitation: crypto.randomUUID(), email: email.trim().toLowerCase(), confirmed: true }); }
    function navigate(e: MouseEvent<HTMLAnchorElement>) {
        if (busy || unknown) { e.preventDefault(); return; }
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.currentTarget.target && e.currentTarget.target !== '_self')) return;
        if (email || reason || review || visibilityDirty) {
            const href = e.currentTarget.getAttribute('href');
            e.preventDefault();
            if (!href) return;
            void confirm({
                title: t('Discard unsaved draft?', 'تجاهل المسودة غير المحفوظة؟'),
                description: t('Leaving this page discards your unsaved appointment draft.', 'مغادرة هذه الصفحة ستتجاهل مسودة الدعوة غير المحفوظة.'),
                confirmLabel: t('Discard & leave', 'تجاهل ومغادرة'),
                cancelLabel: t('Stay', 'البقاء'),
                tone: 'destructive',
            }).then((ok) => {
                if (ok) router.push(href);
            });
        }
    }
    const errorText: Record<string, string> = { denied: t('Access unavailable. Check your account and workspace.', 'الصلاحية غير متاحة. تحقق من حسابك ومساحة العمل.'), invalid: t('Check the invitation link and required fields.', 'تحقق من رابط الدعوة والحقول المطلوبة.'), recipient_not_authorized: t('This recipient has not been separately authorized for the synthetic staging test. No invitation was created.', 'لم يُعتمد هذا المستلم بشكل منفصل لاختبار البيئة التجريبية. لم تُنشأ دعوة.'), conflict: t('The appointment changed. Refresh and review its current state before trying again.', 'تغيرت الدعوة. حدّث الحالة وراجعها قبل المحاولة.'), limited: t('Too many requests. Wait and try again.', 'طلبات كثيرة. انتظر وحاول مجدداً.'), unavailable: t('Could not load current access. Retry.', 'تعذر تحميل الصلاحية الحالية. أعد المحاولة.'), unknown: t('The result is not confirmed. Check the original operation before starting another.', 'النتيجة غير مؤكدة. تحقق من العملية الأصلية قبل بدء أخرى.'), setup_required: t('Complete initial academy setup first.', 'أكمل الإعداد الأولي أولاً.') };
    const title = mode === 'owner' ? t('Guardian appointments', 'دعوات أولياء الأمور') : mode === 'invitation' ? t('Your guardian invitation', 'دعوة ولي الأمر') : t('Your linked players', 'اللاعبون المرتبطون بك');
    const scope = t('View your linked children’s published training, attendance, development feedback, and statements.', 'اعرض التدريبات المنشورة والحضور وملاحظات التطور والكشوف للأبناء المرتبطين.');
    const state = (s: string) => ({ pending: t('Awaiting recipient acceptance', 'بانتظار قبول المستلم'), accepted: t('Link active', 'الارتباط نشط'), ended: t('Link ended', 'انتهى الارتباط'), revoked: t('Invitation revoked', 'أُلغيت الدعوة'), expired: t('Invitation expired', 'انتهت صلاحية الدعوة') }[s] ?? s);
    const delivery = (s: string) => ({ queued: t('Queued; not sent yet', 'في الطابور؛ لم تُرسل بعد'), sending: t('Delivery pending', 'الإرسال قيد الانتظار'), accepted: t('Provider accepted; inbox unverified', 'قبِل المزود الرسالة؛ الوصول غير مؤكد'), failed: t('Delivery failed; retry the original invitation', 'فشل الإرسال؛ أعد إرسال الدعوة الأصلية'), unknown: t('Delivery unconfirmed; do not create a replacement', 'الإرسال غير مؤكد؛ لا تُنشئ بديلاً'), blocked: t('Delivery blocked; check the authorized staging recipient', 'الإرسال محظور؛ تحقق من المستلم المعتمد') }[s] ?? s);
    const path = mode === 'invitation' ? 'guardian-invitation' : `workspace/${academy}/${mode === 'guardian' ? 'guardian' : `players/${playerId}/guardians`}`;

    function returnFromReview() { setReview(null); requestAnimationFrame(() => appointmentOpener.current?.focus()); }
    function closeInspector() { if (busy || unknown) return; if (review) { returnFromReview(); return; } if (draftOpen && !review) { setDraftOpen(false); requestAnimationFrame(() => creationOpener.current?.focus()); return; } if (mode !== 'owner' && !review) { router.push(`/${locale}/workspace`); return; } setReview(null); setSelected(null); setVisibilityTarget(null); setInspected(null); requestAnimationFrame(() => appointmentOpener.current?.focus()); }
    const initialLoading = busy && !appointments.length && !children.length && !invite && !error && !unknown && !blocked;
    const isRefreshing = (busy || refreshing) && !initialLoading;
    const activeChild = children.find(c => c.id === selectedChild) ?? children[0] ?? null;
    const childQuery = activeChild?.id ? `?link=${activeChild.id}` : '';
    const inspector = <>
      {draftOpen && !review && !unknown && !blocked && mode === 'owner' && person && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Draft appointment','مسودة دعوة')}</span><h2>{person.display_name}</h2><p>{person.branch_name}</p><p>{scope}</p><p className="eyebrow">{t('1. Enter details → 2. Review → 3. Confirm','١. البيانات ← ٢. المراجعة ← ٣. التأكيد')}</p><form onSubmit={prepare}><fieldset disabled={Boolean(review) || busy}><legend className="visually-hidden">{t('Appointment details','بيانات التعيين')}</legend><label>{t('Intended test recipient email', 'بريد مستلم الاختبار المقصود')}<Input required type="email" maxLength={254} value={email} dir="ltr" onChange={e => { setEmail(e.target.value); setConfirmed(false); }}/></label><label className="checkbox-row"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>{t('I explicitly approve this fictional guardian–player link for the synthetic test.', 'أوافق صراحة على ارتباط ولي الأمر بهذا اللاعب الخيالي للاختبار.')}</label><p>{t('Email verification identifies the recipient; it does not establish parenthood. Invitation expires after 72 hours.', 'توثيق البريد يحدد المستلم؛ لا يثبت صلة القرابة. تنتهي الدعوة بعد ٧٢ ساعة.')}</p><Button className="button" type="submit" disabled={!confirmed || !email.trim()}>{t('Review appointment', 'مراجعة الدعوة')}</Button></fieldset></form></section>}
      {inspected && !selected && !review && !unknown && !blocked && <section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Recipient inspection','فحص المستلم')}</span><h3>{person?.display_name}</h3><p><bdi dir="ltr">{inspected.recipient}</bdi></p><p>{state(inspected.state)}</p><p>{delivery(inspected.delivery)}</p><p>{scope}</p><p>{new Date(inspected.expires_at).toLocaleString(ar?'ar-EG':'en-GB',{timeZone:'UTC'})} UTC</p></section>}



      {error && (unknown || review || selected || draftOpen) && <p role="alert" className="notice error">{errorText[error] ?? errorText.unavailable}</p>}
      {isRefreshing && (unknown || review || selected || draftOpen) && <span className="apex-role-badge" aria-live="polite">{t('Refreshing…', 'جارٍ التحديث…')}</span>}
      {busy && review && <p role="status" className="notice">{t('Loading… awaiting confirmation', 'جارٍ التحميل… بانتظار التأكيد')}</p>}

 {unknown ? <section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Recovery required','يتطلب التحقق')}</span><h2>{t('Check the original operation', 'تحقق من العملية الأصلية')}</h2><Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'التحقق من العملية الأصلية')}</Button><p>{t('If the invitation handoff expired, reopen the original email link in this browser and check again.', 'إذا انتهت جلسة الدعوة، افتح رابط البريد الأصلي في هذا المتصفح وتحقق مجدداً.')}</p></section> : null}

      {unknown && <p>{t('Keep the original operation reference. Use Check original operation before any replacement.', 'احتفظ بمرجع العملية الأصلي. تحقق منه قبل أي طلب بديل.')}</p>}
 {selected && !visibilityTarget && !review && !unknown && <section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Access action','إجراء الصلاحية')}</span><h2>{selected.state === 'accepted' ? t('End this link', 'إنهاء هذا الارتباط') : t('Revoke this invitation', 'إلغاء هذه الدعوة')}</h2><p>{person?.display_name} · <bdi>{selected.recipient}</bdi></p><form onSubmit={e => { e.preventDefault(); if (reason.trim())
            setReview({ action: selected.state === 'accepted' ? 'end' : 'revoke', invitation: selected.id, version: selected.version, reason: reason.trim() }); }}><label>{t('Fictional test reason', 'سبب الاختبار الخيالي')}<Input required maxLength={240} value={reason} onChange={e => setReason(e.target.value)}/></label><div className="journey-actions"><Button type="submit">{t('Review ending access', 'مراجعة إنهاء الصلاحية')}</Button></div></form></section>}

 {visibilityTarget && visibilityTarget.link_id && !review && !unknown && <section className="journey-card apex-focus-card" aria-label={t('Per-child visibility grants', 'صلاحيات العرض لكل لاعب')}>
  <span className="apex-role-badge">{t('Training & progress visibility','صلاحية عرض التدريبات والتطور')}</span>
  <h2>{person?.display_name}</h2>
  <p><bdi dir="ltr">{visibilityTarget.recipient}</bdi></p>
  <form onSubmit={e => {
    e.preventDefault();
    setReview({ action: 'set-visibility', link: visibilityTarget.link_id, training_enabled: trainingGrant, development_enabled: developmentGrant });
  }}>
    <fieldset disabled={busy} style={{ display: 'grid', gap: 10 }}>
      <legend className="visually-hidden">{t('Visibility permissions','صلاحيات العرض')}</legend>
      <label className="checkbox-row">
        <input type="checkbox" checked={trainingGrant} onChange={e => setTrainingGrant(e.target.checked)} />
        <span><strong>{t('Training schedule & attendance', 'جدول التدريبات والحضور')}</strong><br/><small>{t('Allows this guardian to view published sessions and attendance marks for this player.', 'يتيح لولي الأمر عرض التدريبات المنشورة وسجل الحضور لهذا اللاعب.')}</small></span>
      </label>
      <label className="checkbox-row">
        <input type="checkbox" checked={developmentGrant} onChange={e => setDevelopmentGrant(e.target.checked)} />
        <span><strong>{t('Published progress & feedback', 'التطور والملاحظات المنشورة')}</strong><br/><small>{t('Allows this guardian to view coach-published development feedback for this player.', 'يتيح لولي الأمر عرض ملاحظات التطور المنشورة لهذا اللاعب.')}</small></span>
      </label>
      <p className="muted" style={{ margin: 0 }}>{t('Payer / billing authority is managed separately in Family Billing and is unaffected by these toggles.', 'صلاحية الدفع والفوترة تُدار بشكل منفصل في فواتير الأسر ولا تتأثر بهذه الخيارات.')}</p>
      <div className="journey-actions">
        <Button className="button" type="submit">{t('Review visibility change', 'مراجعة تغيير الصلاحيات')}</Button>
        <Button type="button" onClick={() => setVisibilityTarget(null)}>{t('Cancel', 'إلغاء')}</Button>
      </div>
    </fieldset>
  </form>
 </section>}

 {review && !unknown && !blocked && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Final review','المراجعة النهائية')}</span><h2>{t('Review the exact access', 'مراجعة الصلاحية المحددة')}</h2><p>{person?.display_name ?? invite?.display_name} · {person?.branch_name ?? invite?.branch_name}</p>{review.action === 'appoint' && <p><bdi dir="ltr">{String(review.email)}</bdi></p>}{selected && <p><bdi dir="ltr">{selected.recipient}</bdi></p>}{visibilityTarget && review.action === 'set-visibility' && <><p><bdi dir="ltr">{visibilityTarget.recipient}</bdi></p><p>{t('Training schedule & attendance', 'جدول التدريبات والحضور')}: <strong>{review.training_enabled ? t('Enabled', 'مفعّل') : t('Off', 'متوقف')}</strong> · {t('Published progress', 'التطور المنشور')}: <strong>{review.development_enabled ? t('Enabled', 'مفعّل') : t('Off', 'متوقف')}</strong></p><p className="muted">{t('Payer / billing authority remains separate and unchanged.', 'صلاحية الدفع والفوترة تبقى منفصلة ودون تغيير.')}</p></>}{review.action !== 'set-visibility' && <p>{review.action === 'end' ? t('All access through this player link will end, including any separately approved training and attendance view.', 'ستُنهى كل صلاحية عبر ارتباط هذا اللاعب، بما فيها أي عرض للتدريبات والحضور معتمد بشكل منفصل.') : scope}</p>}{['end', 'revoke'].includes(String(review.action)) && <p>{t('The next server request will lose this link’s access. History is preserved.', 'يفقد الطلب التالي للخادم صلاحية هذا الارتباط. يُحفظ السجل.')} {String(review.reason)}</p>}<div className="journey-actions"><Button className="button" disabled={busy} onClick={() => void commit()}>{busy ? t('Awaiting confirmation…', 'بانتظار التأكيد…') : review.action === 'accept' ? t('Accept guardian appointment', 'قبول دعوة ولي الأمر') : review.action === 'appoint' ? t('Confirm appointment', 'تأكيد الدعوة') : review.action === 'set-visibility' ? t('Confirm visibility update', 'تأكيد تحديث الصلاحيات') : t('Confirm this operation', 'تأكيد العملية')}</Button><Button disabled={busy} onClick={returnFromReview}>{t('Back to review', 'العودة للمراجعة')}</Button></div></section>}
      {!unknown && !selected && !visibilityTarget && !inspected && !review && !draftOpen && mode === 'owner' && <div className="apex-focus-card"><span className="apex-role-badge">{t('Appointment guide','دليل التعيينات')}</span><p>{t('Select an appointment to review its scope or end access. Exact recipient details load only when explicitly inspected.', 'اختر تعييناً لمراجعة نطاقه أو إنهاء الصلاحية. يُحمّل البريد المحدد عند طلب فحصه فقط.')}</p></div>}
      {mode !== 'owner' && !review && !unknown && <p>{scope}</p>}
    </>;
    return <WorkspaceShell role={mode==='guardian'?'guardian':mode==='owner'?'owner':'workspace'} module={mode==='guardian'?'family':'people'} locale={locale} context={mode === 'guardian' ? t('Guardian workspace', 'مساحة ولي الأمر') : t('Academy workspace', 'مساحة الأكاديمية')} title={title} homeHref={`/${locale}/workspace`} languageHref={`/${ar ? 'en' : 'ar'}/${path}`} onNavigate={navigate} account={<UserButton />} guardianLink={activeChild?.id} navigation={[...(mode === 'guardian' ? [{href:`/${locale}/workspace/${academy}/guardian/home`,label:t('Home','الرئيسية')},{href:`/${locale}/workspace/${academy}/guardian/calendar`,label:t('Calendar','التقويم')}] : []), { href: `/${locale}/workspace`, label: t('Your workspaces', 'مساحات العمل') }, ...(mode === 'owner' ? [{ href: `/${locale}/workspace/${academy}/players/${playerId}/guardians`, label: title, current: true }, { href: `/${locale}/workspace/${academy}/players`, label: t('Players', 'اللاعبون') }] : [])]}>
 <WorkspacePanes arabic={ar} title={draftOpen && !review ? t('New appointment','دعوة جديدة') : review ? t('Confirm appointment','تأكيد الدعوة') : visibilityTarget ? t('Visibility grants','صلاحيات العرض') : t('Appointment details','تفاصيل الدعوة')} inspector={inspector} selected={Boolean(unknown || review || selected || visibilityTarget || inspected || draftOpen)} onBack={closeInspector} selectionKey={review ? 'review' : visibilityTarget?.id ?? selected?.id ?? inspected?.id ?? (draftOpen ? 'draft' : '')} blocked={busy || unknown}>
 <header className={mode === 'owner' ? 'task-header people-directory-header guardian-owner-head' : 'task-header apex-studio-head'}>
    <div>
      <span className={mode === 'owner' ? 'eyebrow' : 'apex-role-badge'}>{mode === 'owner' ? t('Guardian access', 'صلاحية ولي الأمر') : mode === 'invitation' ? t('Invitation review', 'مراجعة الدعوة') : t('Family access', 'الوصول الأسري')}</span>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      {mode === 'owner' && person && <p><strong><bdi>{person.display_name}</bdi></strong> · <bdi>{person.branch_name}</bdi></p>}
    </div>
    {!unknown && <div className="read-toolbar">
      {mode === 'owner' && !busy && <Link className="button" prefetch={false} onClick={navigate}
        href={`/${locale}/workspace/${academy}/players?player=${playerId}`}>
        {t('Back to player profile', 'العودة لملف اللاعب')}
      </Link>}
      {isRefreshing && <span className="apex-role-badge" aria-live="polite">{t('Refreshing…', 'جارٍ التحديث…')}</span>}
      <Button disabled={busy || refreshing} onClick={() => {
        if (mode === 'owner' && (email || reason || review || visibilityDirty)) {
            setReview(null); setConfirmed(false);
            showToast(t('Draft retained. Recheck current state before confirming.', 'حُفظت المسودة في الذاكرة. أعد التحقق قبل التأكيد.'), 'info');
        }
        void load(undefined, undefined, undefined, '', true, true);
      }}>{t(error ? 'Try again' : 'Refresh', error ? 'حاول مجدداً' : 'تحديث')}</Button>
    </div>}
 </header>
 {mode !== 'owner' && !unknown && !review && error && <p role="alert" className="journey-error">{errorText[error] ?? errorText.unavailable}</p>} {initialLoading && <SkeletonPage variant="directory" delayMs={150} label={t('Loading…', 'جارٍ التحميل…')} />} {!initialLoading && !unknown && !blocked && !review && mode === 'invitation' && invite && <section className="journey-card apex-planning-card apex-guardian-card"><span className="apex-role-badge">{t('Pending review','قيد المراجعة')}</span><h2>{invite.display_name}</h2><p>{invite.branch_name}</p><p>{scope}</p>{invite.state === 'accepted' ? <Link className="button" href={`/${locale}/workspace/${invite.academy_id}/guardian`}>{t('Open linked players', 'فتح اللاعبين المرتبطين')}</Link> : <Button ref={appointmentOpener} onClick={() => setReview({ action: 'accept' })}>{t('Review acceptance', 'مراجعة القبول')}</Button>}</section>}
 {!initialLoading && !unknown && !blocked && !error && !review && mode === 'guardian' && <section className="journey-card apex-planning-card apex-guardian-card" style={{ display: 'grid', gap: 14 }}>
   <p>{scope}</p>
   {children.length > 1 && (
     <div className="apex-tabs" role="group" aria-label={t('Select child', 'اختر طفلاً')}>
       {children.map(c => (
         <button
           key={c.id ?? c.display_name}
           type="button"
           className={activeChild?.id === c.id ? 'tab active' : 'tab'}
           aria-pressed={activeChild?.id === c.id}
           onClick={() => c.id && setSelectedChild(c.id)}
         >
           {c.display_name}
         </button>
       ))}
     </div>
   )}
   <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
     <article className="apex-focus-card" style={{ display: 'grid', gap: 8 }}>
       <span className="apex-role-badge">{t('Schedule & attendance', 'الجدول والحضور')}</span>
       <h2>{t('Training & attendance', 'التدريبات والحضور')}</h2>
       <p className="muted">{t('Upcoming sessions, times, and recorded attendance.', 'التدريبات القادمة والمواعيد وسجل الحضور.')}</p>
       <Link className="button primary" href={`/${locale}/workspace/${academy}/guardian/training${childQuery}`}>{t('Open training & attendance', 'فتح التدريبات والحضور')}</Link>
     </article>
     <article className="apex-focus-card" style={{ display: 'grid', gap: 8 }}>
       <span className="apex-role-badge">{t('Progress', 'التطور')}</span>
       <h2>{t('Development feedback', 'ملاحظات التطور')}</h2>
       <p className="muted">{t('Strengths, focus areas, and next steps shared by coaches.', 'نقاط القوة ومحاور التحسين والخطوات القادمة.')}</p>
       <Link className="button" href={`/${locale}/workspace/${academy}/guardian/development${childQuery}`}>{t('View development feedback', 'عرض ملاحظات التطور')}</Link>
     </article>
     <article className="apex-focus-card" style={{ display: 'grid', gap: 8 }}>
       <span className="apex-role-badge">{t('Statements', 'الكشوف')}</span>
       <h2>{t('Billing & statements', 'الفواتير والكشوف')}</h2>
       <p className="muted">{t('Monthly fees, bills, verified receipts, and balance.', 'الرسوم الشهرية والفواتير والإيصالات والرصيد.')}</p>
       <Link className="button" href={`/${locale}/workspace/${academy}/guardian/billing`}>{t('Open billing', 'فتح الفواتير')}</Link>
     </article>
     <article className="apex-focus-card" style={{ display: 'grid', gap: 8 }}>
       <span className="apex-role-badge">{t('Week & month', 'الأسبوع والشهر')}</span>
       <h2>{t('Calendar', 'التقويم')}</h2>
       <p className="muted">{t('Full weekly and monthly schedule view.', 'عرض الجدول الأسبوعي والشهري بالكامل.')}</p>
       <Link className="button" href={`/${locale}/workspace/${academy}/guardian/calendar${childQuery}`}>{t('Open calendar', 'فتح التقويم')}</Link>
     </article>
   </div>
   {children.length === 0 && <p>{t('No active approved player links on this page. Contact your academy Owner if you expected access.', 'لا توجد ارتباطات معتمدة نشطة في هذه الصفحة. تواصل مع مالك الأكاديمية إذا توقعت صلاحية.')}</p>}
   <ul className="journey-list">{children.map(c => <li key={c.id} className="apex-focus-card"><h2>{c.display_name}</h2><p>{c.branch_name}</p><Button onClick={() => void load(undefined, undefined, c.id, '', true, true)}>{t('Refresh this player’s access', 'تحديث صلاحية هذا اللاعب')}</Button></li>)}</ul>
   {more && <Button onClick={() => void load(children.at(-1)?.id)}>{t('Next page', 'الصفحة التالية')}</Button>}
 </section>}
 {error && !unknown && !review && !selected && !draftOpen && mode === 'owner' && <p role="alert" className="notice error">{errorText[error] ?? errorText.unavailable}</p>}

 {!initialLoading && !unknown && !blocked && mode === 'owner' && person && <>

 <AppointmentDirectory ar={ar} trainer={false} items={appointments} more={more} hasPrevious={Boolean(pageAfter)}
    busy={busy || refreshing} editing={Boolean(selected || review || draftOpen)} error={Boolean(error)}
    onFilter={() => setInspected(null)} page={after => {setInspected(null); void load(after);}}
    invite={<Button ref={creationOpener} className="button" disabled={busy || refreshing || unknown || Boolean(review)} onClick={event=>{appointmentOpener.current=event.currentTarget;setSelected(null);setInspected(null);setDraftOpen(true);}}>{t('Invite guardian','دعوة ولي أمر')}</Button>}
    row={v => (
       <tr key={v.id} className={inspected?.id===v.id||selected?.id===v.id||visibilityTarget?.id===v.id?'selected':undefined}><th scope="row">
         <Button disabled={busy || refreshing || Boolean(review)} onClick={event=>{appointmentOpener.current=event.currentTarget;setDraftOpen(false);setVisibilityTarget(null);setInspected(v);setSelected(null);}}><bdi dir="ltr">{v.recipient.replace(/^(.).*@/,'$1***@')}</bdi></Button></th>

       <td>
         <p className="appointment-state">{state(v.state)}</p>
         {v.state === 'accepted' && v.link_id && (
           <p className="muted" style={{ fontSize: '0.8125rem' }}>
             {t('Training & attendance', 'التدريبات والحضور')}: <strong>{v.training_enabled ? t('On', 'مفعّل') : t('Off', 'متوقف')}</strong>
             {' · '}
             {t('Published progress', 'التطور المنشور')}: <strong>{v.development_enabled ? t('On', 'مفعّل') : t('Off', 'متوقف')}</strong>
           </p>
         )}
         <p>{delivery(v.delivery)}</p><p>{t('Invitation expiry','انتهاء الدعوة')} · <bdi>{new Date(v.expires_at).toLocaleString(ar?'ar-EG':'en-GB',{timeZone:'UTC'})} UTC</bdi></p></td>
       <td><div className="journey-actions">
         <Button disabled={busy || refreshing || Boolean(review)} onClick={event=>{appointmentOpener.current=event.currentTarget;setDraftOpen(false);setVisibilityTarget(null);setSelected(null);setInspected(null);void load(undefined,v.id);}}>{t('Inspect exact recipient', 'فحص المستلم المحدد')}</Button>
         {v.state === 'accepted' && v.link_id && <Button disabled={busy || refreshing || Boolean(review)} onClick={event=>{appointmentOpener.current=event.currentTarget;setDraftOpen(false);setSelected(null);setInspected(null);setTrainingGrant(Boolean(v.training_enabled));setDevelopmentGrant(Boolean(v.development_enabled));setVisibilityTarget(v);setReview(null);}}>{t('Manage visibility', 'إدارة الصلاحيات')}</Button>}
         {['pending', 'accepted'].includes(v.state) &&
         <Button disabled={busy || refreshing || Boolean(review)} onClick={event => { appointmentOpener.current = event.currentTarget; setDraftOpen(false);setVisibilityTarget(null);setInspected(null);setSelected(v); setReason(''); setReview(null); }}>{v.state === 'accepted' ? t('End link', 'إنهاء الارتباط') : t('Revoke invitation', 'إلغاء الدعوة')}</Button>}{v.state === 'pending' && ['queued', 'failed'].includes(v.delivery) &&
         <Button disabled={busy || refreshing || Boolean(review)} onClick={event => { appointmentOpener.current=event.currentTarget; setDraftOpen(false); setVisibilityTarget(null); setInspected(null); setSelected(v); setReview({ action: 'retry', invitation: v.id, version: v.version }); }}>{t('Review delivery retry', 'مراجعة إعادة الإرسال')}</Button>}</div></td></tr>
    )}/>


 </>}

 </WorkspacePanes></WorkspaceShell>;
}
