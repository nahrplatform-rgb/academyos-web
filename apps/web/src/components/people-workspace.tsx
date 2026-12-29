"use client";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { UserButton, useUser } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import { ownerNavigation } from './owner-navigation';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { formatQuantity } from '@/lib/experience-format';
import Link from 'next/link';
import { Button, Input } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import { useOwnerWorkspaceDevice, WorkspaceDeviceTools } from './owner-workspace-device';
import { decodePeopleViewContext, type PeopleViewContext } from '@/lib/people-view-context';
import { PlayerMemberLookup, PlayerPrivateDetails } from './player-private-details';
import { PlayerNameCorrection } from './player-name-correction';
import PlayerLifecycle, { readPendingLifecycle } from './player-lifecycle';
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
type Player = {
    id: string;
    name: string;
    branch: string;
    contact?: string;
    alternateName?: string;
    academyMemberNumber?: string;
    version?: number;
    archived?: boolean;
};
type Row = {
    id: string;
    display_name: string;
    version?: number;
    archived?: boolean;
    branch_name: string;
    contact_email?: string;
    alternate_name?: string;
    academy_member_number?: string;
};
type Context = {
    academy_name: string;
    branch_id: string;
    branch_name: string;
};
type Page = {
    items: Row[];
    more: boolean;
    revision: number;
} & Context;
// Keep only return hints in the mounted subject/academy runtime. Unprepared
// visits always re-read the directory and profile before showing a selection.
type RelatedAction = 'guardians' | 'card';
type DirectoryReturn = {
    related?: RelatedAction;
    online?: boolean;
    search: string;
    after?: string;
    player?: string;
    section: ProfileTab;
    center: number;
    document: number;
};
function playerInitials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
}
const directoryReturns = new WeakMap<ReturnType<typeof useWorkspaceReadOwner>, DirectoryReturn>();
type ProfileTab = 'profile' | 'participation' | 'finance' | 'actions';
type Stage = 'directory' | 'form' | 'duplicates' | 'review' | 'saving' | 'unknown' | 'profile';
class RequestFailure extends Error {
    constructor(public code: string) { super(code); }
}
const playerRow = (p: Row): Player => ({
    id: p.id, name: p.display_name, branch: p.branch_name, contact: p.contact_email,
    alternateName: p.alternate_name, academyMemberNumber: p.academy_member_number, version:p.version, archived:p.archived,
});
export default function PeopleWorkspace(props: {
    locale: string;
    academy: string;
    prepared?: boolean;
    privateProfiles?: boolean;
    initialPlayer?: string;
    nameCorrections?: boolean;
    lifecycleTrial?: boolean;
}) {
    const workspaceSubject = useWorkspaceSubject();
    const session = useUser();
    const subject = workspaceSubject ?? (session.isLoaded ? session.user?.id ?? null : null);
    const ar = props.locale === 'ar';
    const t = (en: string, arabic: string) => (ar ? arabic : en);
    const nextLocale = ar ? 'en' : 'ar';
    const title = t('Players', 'اللاعبون');
    const langHref = `/${nextLocale}/workspace/${props.academy}/players`;

    if (!subject && !session.isLoaded)
        return <WorkspaceShell role="owner" module="people" locale={props.locale} context={t('Academy workspace', 'مساحة الأكاديمية')} title={title} homeHref={`/${props.locale}/workspace`} languageHref={langHref} navigation={ownerNavigation(props.locale, props.academy, 'people')} account={<UserButton />}><SkeletonPage variant="directory" delayMs={150} label={title} /></WorkspaceShell>;
    if (!subject)
        return <WorkspaceShell role="owner" module="people" locale={props.locale} context={t('Academy workspace', 'مساحة الأكاديمية')} title={title} homeHref={`/${props.locale}/workspace`} languageHref={langHref} navigation={ownerNavigation(props.locale, props.academy, 'people')} account={<UserButton />}><section className="journey-card apex-focus-card"><p role="alert">{t('Sign in to continue.', 'سجّل الدخول للمتابعة.')}</p><div className="journey-actions"><Link className="button primary" prefetch={false} href={`/${props.locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link></div></section></WorkspaceShell>;
    return <PeopleJourney key={`${subject}:${props.academy}`} {...props} subject={subject}/>;
}
export function PeopleJourney({ locale, academy, subject,prepared,publicOffline,privateProfiles,initialPlayer,nameCorrections,lifecycleTrial }: {
    locale: string;
    academy: string;
    subject: string;
    prepared?: boolean;
    publicOffline?: boolean;
    privateProfiles?: boolean;
    initialPlayer?: string;
    nameCorrections?: boolean;
    lifecycleTrial?: boolean;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const readOwner = useWorkspaceReadOwner(subject, academy);
    const { showToast } = useToast();
    const confirm = useConfirmDialog();
    const ar = locale === 'ar', nextLocale = ar ? 'en' : 'ar', t = (en: string, arabic: string) => ar ? arabic : en;
    const languageHref = pathname && /^\/(en|ar)(?=\/|$)/.test(pathname)
        ? pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${nextLocale}`)
        : `/${nextLocale}/workspace/${academy}/players`;
    const device=useOwnerWorkspaceDevice({subject,academy,priority:'people',prepared,publicOffline});
    const [localRows,setLocalRows]=useState(false), [summaryOnly,setSummaryOnly]=useState(false);
    const [localUpdating,setLocalUpdating]=useState(false),[registrationCommitted,setRegistrationCommitted]=useState(false);
    type LocalPosition=NonNullable<Awaited<ReturnType<typeof device.read>>>['next'];
    const localNext=useRef<LocalPosition>(null), localPosition=useRef<LocalPosition>(null), localSearch=useRef('');
    const [missing,setMissing]=useState(false);
    const [stage, setStage] = useState<Stage>('directory'), [context, setContext] = useState<Context | null>(null);
    const [players, setPlayers] = useState<Player[]>([]), [candidates, setCandidates] = useState<Player[]>([]);
    const [more, setMore] = useState(false), [candidateMore, setCandidateMore] = useState(false), [revision, setRevision] = useState(0);
    const [onlinePage,setOnlinePage] = useState<{query: string; after?: string} | null>(null);
    const [name, setName] = useState(''), [contact, setContact] = useState(''), [search, setSearch] = useState(''), [different, setDifferent] = useState(false);
    const [alternateName,setAlternateName]=useState('');
    const [searchOnline,setSearchOnline]=useState(false);
    const [archivedOnly,setArchivedOnly]=useState(false);
    const [searchMode,setSearchMode]=useState<'device'|'online'|null>(null);
    const searchPending=searchMode!==null;
    const searchQuery=search.normalize('NFKC').trim(), shortSearch=searchQuery.length===1;
    const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(true), [checking,setChecking]=useState(false), [blocked, setBlocked] = useState(false);
    const [profileBusy,setProfileBusy]=useState(false),[profileChecking,setProfileChecking]=useState(false);
    const [profileTab,setProfileTab]=useState<ProfileTab>('profile');
    const [privateEditorRevision,resetPrivateEditor]=useState(0);
    const [correctingNames,setCorrectingNames]=useState(false);
    const privateEditor=useRef<{canLeave:()=>Promise<boolean>;isDirty?:()=>boolean;isBlocked?:()=>boolean}>(null);
    const lifecycleRef=useRef<{canLeave:()=>boolean}>(null);
    const [profileId, setProfileId] = useState(''), [selected, setSelected] = useState<Player | null>(null), [saved, setSaved] = useState(false);
    const operation = useRef<string | null>(null), heading = useRef<HTMLHeadingElement>(null), nameInput = useRef<HTMLInputElement>(null);
    const profileOpeners = useRef(new Map<string, HTMLButtonElement>()), searchInput = useRef<HTMLInputElement>(null);
    const directoryFocus = useRef<{ticket:number; player:string}|null>(null);
    const lifecycleTicket = useRef(0), profileTicket = useRef(0);
    const profileController=useRef<AbortController|null>(null);
    const active = useRef(true), locked = useRef(false), controllers = useRef(new Set<AbortController>()), directoryTicket = useRef(0);
    const storageKey = `academyos:people:${subject}:${academy}`;
    const lifecycleKey = storageKey + ':lifecycle';
    const nameStorageKey = (player:string) => `${storageKey}:names:${player}`;
    const viewKey = `academyos:people-view:${subject}:${academy}:owner:v1`;
    const pendingView=useRef<PeopleViewContext|null>(null);
    const returning = useRef<DirectoryReturn | null>(null);
    const relatedFocus = useRef<{player: string; action: RelatedAction; section: ProfileTab} | null>(null);
    const restorePosition = useRef<DirectoryReturn | null>(null);
    const authenticationRequired=useRef(false);
    // A superseded read must never resurrect a mask that a newer authenticated read cleared.
    const authenticationEpoch=useRef(0);
    const accessDenied=useRef(false);
    const namesChanged=useRef(false);
    const [viewRestored,setViewRestored]=useState(false);
    const unavailable = blocked || device.phase==='denied';
    function errorText(code: string) {
        if(code==='unavailable')return stage==='unknown'
            ?t('The save is not confirmed. Check the original save before trying again.','لم يتأكد الحفظ. تحقّق من الحفظ الأصلي قبل المحاولة مجددًا.')
            :stage==='profile'&&saved
                ?t('Registration saved. The profile could not load. Try again.','حُفظ التسجيل. تعذّر تحميل الملف. أعد المحاولة.')
                :t('Could not load the current view. Try again.','تعذّر تحميل العرض الحالي. أعد المحاولة.');
        return ({authentication_required:t('Sign in again to check these players. Saved work stays protected.','سجّل الدخول مجددًا للتحقق من بيانات اللاعبين. يبقى العمل المحفوظ محميًا.'),denied:t('These player records are unavailable to this account. Choose an available workspace.','لا تتوفر سجلات اللاعبين لهذا الحساب. اختر مساحة عمل متاحة.'),setup_required:t('Complete initial academy setup before registering players.','أكمل الإعداد الأولي قبل تسجيل اللاعبين.'),plan_restricted:t('Player registration is paused. Check Academy plan to restore access.','تسجيل اللاعبين متوقف مؤقتًا. راجع خطة الأكاديمية لاستعادة الوصول.'),offline:t('Connect to complete this action.','اتصل بالإنترنت لإكمال هذا الإجراء.'),invalid:t('Check the name and fictional contact email.','تحقق من الاسم وبريد جهة الاتصال الخيالي.'),conflict:t('Operation changed or was cancelled. Check the original save.','تغيرت العملية أو أُلغيت. تحقق من الحفظ الأصلي.'),limited:t('Too many requests. Wait before trying again.','طلبات كثيرة. انتظر قبل المحاولة.')} as Record<string,string>)[code]??t('Could not complete the request.','تعذر إكمال الطلب.');
    }
    function forget() { try {
        sessionStorage.removeItem(storageKey);
    }
    catch { } operation.current = null; }
    function failure(e: unknown, epoch?: number) { if (!active.current)
        return; const code = e instanceof RequestFailure ? e.code : 'unavailable';
        if(code==='authentication_required'&&epoch!==undefined&&epoch!==authenticationEpoch.current)return; setError(code);
        if (['authentication_required', 'denied', 'setup_required'].includes(code)) {
            directoryReturns.delete(readOwner);
            relatedFocus.current = null;
            returning.current = restorePosition.current = null;
        }
        if(code==='authentication_required') {
            authenticationRequired.current=true;
            setBlocked(true);setContext(null);setPlayers([]);setCandidates([]);setSelected(null);
            setDifferent(false);
            if(!operation.current&&(stage==='duplicates'||stage==='review'))setStage('form');
            return;
        }
        if (['denied', 'setup_required'].includes(code)) {
        accessDenied.current=true;
        directoryTicket.current++;
        cancelProfileRead();
        if(searchPending)controllers.current.forEach(controller=>controller.abort());
        setSearchMode(null);setBusy(false);setChecking(false);
        pendingView.current=null;
        setOnlinePage(null);
        try {sessionStorage.removeItem(viewKey);} catch {}
        setBlocked(true);
        if(device.approved)void device.remove();
        setContext(null);
        setPlayers([]);
        setCandidates([]);
        setSelected(null);
        setSaved(false);
        setName('');
        setAlternateName('');
        setContact('');
    } }
    async function request<T>(body: Record<string, unknown>, profileRead=false): Promise<T> {
        if(device.offline)throw new RequestFailure('offline');
        const controller = new AbortController();
        if(profileRead)profileController.current=controller;
        controllers.current.add(controller);
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            const headers: Record<string,string> = { 'Content-Type': 'application/json' };
            if (body.action === 'savePrivatePhoto' && typeof body.image === 'string') headers['x-academyos-photo-upload'] = '1';
            const res = await fetch('/api/people', { method: 'POST', headers, cache: 'no-store', signal: controller.signal, body: JSON.stringify({ ...body, academy }) });
            if(!active.current||controller.signal.aborted)throw new RequestFailure('stale');
            if(res.status===401)throw new RequestFailure('authentication_required');
            const json = await res.json();
            if (!active.current || controller.signal.aborted)
                throw new RequestFailure('stale');
            if (!res.ok)
                throw new RequestFailure(json.error ?? 'unavailable');
            return json.data as T;
        }
        finally {
            clearTimeout(timeout);
            controllers.current.delete(controller);
            if(profileController.current===controller)profileController.current=null;
        }
    }
    function restoreDirectory(rows: Player[]) {
        const previous = returning.current;
        returning.current = null;
        if (!previous) return;
        setSearch(previous.search);
        restorePosition.current = previous;
        if (!previous.player) return;
        if (rows.some(row => row.id === previous.player)) {
            if (previous.related) relatedFocus.current = {player: previous.player, action: previous.related, section: previous.section};
            void openProfile(previous.player, false, false, previous.section);
        } else if (previous.related) {
            // A changed page must not silently substitute another player or revive an old profile.
            go('directory');
            directoryFocus.current = {ticket: directoryTicket.current, player: previous.player};
            setNotice(t('This player is no longer in these results.', 'لم يعد هذا اللاعب ضمن نتائج البحث.'));
        }
    }
    async function openRelated(related: RelatedAction, href: string) {
        if (profileBusy || busy || publicOffline || !(await canLeaveProfile()) || !active.current) return;
        if (!archivedOnly && players.some(p => p.id === profileId)) {
            const center = heading.current?.closest<HTMLElement>('.workspace-center');
            directoryReturns.set(readOwner, {search, after: onlinePage?.after, player: profileId,
                section: profileTab, related, online: searchOnline, center: center?.scrollTop ?? 0, document: window.scrollY});
        }
        router.push(href);
    }
    async function loadDirectory(after?:string, position:LocalPosition=null, quiet=false, recheck=false,
        source?: { online: boolean; query: string; archived?: boolean }, requestedPlayer?: string) {
        const archived=(source?.archived??archivedOnly)&&!device.offline;
        const online=(archived || (source?.online??searchOnline))&&!device.offline;
        if(quiet&&authenticationRequired.current)return;
        let ticket=quiet?directoryTicket.current:++directoryTicket.current;
        let applied=!quiet;
        const q=(source?.query??pendingView.current?.search??search).normalize('NFKC').trim();
        if(!quiet){
            controllers.current.forEach(c=>c.abort());
            setChecking(recheck&&Boolean(context)&&!blocked&&!missing&&!error&&(!saved||players.length>0));
            setBusy(true);setError(authenticationRequired.current?'authentication_required':'');
        }
        try {
            if(q.length===1&&context&&!authenticationRequired.current&&!requestedPlayer)return;
            if(device.active&&!online&&!after&&!authenticationRequired.current) {
                let cursor=position??pendingView.current?.position??null;
                const local=async()=>device.read('people',q.length===1?'':q,cursor??undefined);
                const contextTask=device.context();
                const pageTask=local().catch(async(error:unknown)=>{
                    if(error instanceof Error&&(error.message==='workspace_generation_changed'||
                        (cursor&&error.message==='workspace_invalid_position'))){
                        cursor=null;
                        return local();
                    }
                    throw error;
                });
                let localResult:Awaited<typeof pageTask>=null;
                let localContext:Awaited<typeof contextTask>=null;
                try {[localResult,localContext]=await Promise.all([pageTask,contextTask]);} catch { /* Use an authorized online read if storage is unavailable. */ }
                if(ticket!==directoryTicket.current||!active.current||authenticationRequired.current)return;
                if(localResult&&localContext) {
                    if(quiet){ticket=++directoryTicket.current;applied=true;}
                    setOnlinePage(null);
                    setContext(localContext);
                    namesChanged.current=false;
                    const rows=q.length===1?[]:localResult.rows.flatMap(row=>'display_name'in row?[playerRow(row)]:[]);
                    setPlayers(rows);
                    setMore(q.length!==1&&Boolean(localResult.next));localNext.current=q.length===1?null:localResult.next;
                    localPosition.current=cursor;localSearch.current=q;
                    setMissing(false);setBlocked(false);setLocalRows(true);setLocalUpdating(localResult.updating);
                    if(localResult.count>0)setRegistrationCommitted(false);
                    const restore=pendingView.current;
                    pendingView.current=null;
                    if(returning.current?.related && !device.offline){
                        restoreDirectory(rows);
                    } else if(requestedPlayer&&!device.offline){
                        void openProfile(requestedPlayer);
                    } else if(restore?.selection&&!operation.current){
                        const selected=rows.find(row=>row.id===restore.selection);
                        if(selected)selectPlayer(selected);
                    }
                    setViewRestored(true);
                    return;
                }
            }
            if(quiet&&!localRows)return;
            if(device.offline){
                if(ticket!==directoryTicket.current)return;
                applied=true;
                setLocalRows(false);setLocalUpdating(false);setMissing(true);setBlocked(false);setPlayers([]);setMore(false);setContext(null);
                return;
            }
            if(quiet)return;
            if(searchPending)setSearchMode('online');
            const cursor=recheck&&onlinePage?.query===q ? onlinePage.after : after;
            const result=await request<Page>({action:archived?'archivedList':'list',query:q.length===1?'':q,...(cursor?{after:cursor}:{})});
            if(ticket!==directoryTicket.current)return;
            setOnlinePage({query:q,after:cursor});
            authenticationRequired.current=false;authenticationEpoch.current++;setError('');
            namesChanged.current=false;
            const rows=q.length===1?[]:result.items.map(playerRow);
            setContext(result);setPlayers(rows);setMore(q.length!==1&&result.more);
            setMissing(false);setLocalRows(false);setLocalUpdating(false);setBlocked(false);
            if (requestedPlayer) void openProfile(requestedPlayer);
            else if (returning.current?.search.normalize('NFKC').trim() === q) restoreDirectory(rows);
        } catch(e) {
            if(!quiet&&ticket===directoryTicket.current){setContext(null);setPlayers([]);setMore(false);setBlocked(true);failure(e);}
        } finally {
            if(applied&&active.current&&ticket===directoryTicket.current&&(!quiet||stage==='directory')){
                setBusy(false);setChecking(false);setSearchMode(null);
            }
        }
    }
    async function reviewCandidates(after?: string) { setBusy(true); setError(''); setNotice(''); try {
        const result = await request<Page>({ action: 'candidates', name, ...(after ? { after } : {}) });
        if (after && result.revision !== revision) {
            setDifferent(false);
            await reviewCandidates();
            setNotice(t('Matching records changed. Review again from the first page.', 'تغيرت السجلات المطابقة. راجع من الصفحة الأولى.'));
            return;
        }
        setCandidates(result.items.map(playerRow));
        setCandidateMore(result.more);
        setRevision(result.revision);
        setDifferent(false);
        setStage(result.items.length > 0 ? 'duplicates' : 'review');
    }
    catch (e) {
        failure(e);
    }
    finally {
        if (active.current)
            setBusy(false);
    } }
    async function canLeaveProfile(): Promise<boolean> {
        if (lifecycleRef.current && !lifecycleRef.current.canLeave()) return false;
        return (await privateEditor.current?.canLeave()) ?? true;
    }
    function selectPlayer(player:Player) {
        void (async () => {
            if(!(await canLeaveProfile()))return;
            pendingView.current=null;
            if(!device.offline){void openProfile(player.id);return;}
            setProfileTab('profile');
            cancelProfileRead();
            setSaved(false);setProfileId(player.id);setSelected(player);setSummaryOnly(true);go('profile');
        })();
    }
    function cancelProfileRead() {
        profileTicket.current++;
        profileController.current?.abort();
        profileController.current=null;
        setProfileBusy(false);setProfileChecking(false);
    }
    async function openProfile(id: string, wasSaved = false, resume=false, section: ProfileTab = 'profile') {
        pendingView.current=null;
        setSummaryOnly(false);
        if(!resume){
            let recoverNames=false;
            if(nameCorrections){
                try {recoverNames=Boolean(sessionStorage.getItem(nameStorageKey(id)));} catch {}
            }
            const recoverLifecycle=lifecycleTrial&&readPendingLifecycle(lifecycleKey)?.player===id;
            setProfileTab(recoverLifecycle?'actions':recoverNames?'profile':section);
            setCorrectingNames(recoverNames&&!recoverLifecycle);
        }
        const keep=resume&&stage==='profile'&&selected?.id===id&&!blocked&&!error;
        const authEpoch=authenticationEpoch.current;
        profileController.current?.abort();
        const ticket = ++profileTicket.current;
        setProfileChecking(keep);setProfileBusy(true);setSaved(wasSaved);setProfileId(id);
        if(!keep)setSelected(null);
        setStage('profile');setError(authenticationRequired.current?'authentication_required':'');setNotice('');
        try {
        const p = await request<Row>({ action: 'profile', player: id },true);
        if (ticket !== profileTicket.current)
            return;
        authenticationRequired.current=false;authenticationEpoch.current++;setBlocked(false);setError('');
        setSelected(playerRow(p));
        setStage('profile');
    }
    catch (e) {
        if(active.current&&ticket===profileTicket.current){setSelected(null);failure(e,authEpoch);}
    }
    finally {
        if (active.current&&ticket===profileTicket.current){setProfileBusy(false);setProfileChecking(false);}
    } }
    function go(next: Stage) {
        if(next!=='profile'){cancelProfileRead();setCorrectingNames(false);}
        if(next==='directory'&&initialPlayer){
            const url=new URL(window.location.href);
            if(url.searchParams.has('player')){
                url.searchParams.delete('player');
                window.history.replaceState(null,'',url);
            }
        }
        pendingView.current=null;
        setError('');
        setNotice('');
        setStage(next);
    }
    async function confirmDiscardDraft(): Promise<boolean> {
        if (!['form', 'duplicates', 'review'].includes(stage)) return true;
        return confirm({
            title: t('Discard this unsaved draft?', 'تجاهل المسودة غير المحفوظة؟'),
            description: t('Your unsaved registration draft will be lost.', 'ستُفقد مسودة التسجيل غير المحفوظة.'),
            confirmLabel: t('Discard', 'تجاهل'),
            cancelLabel: t('Keep editing', 'متابعة التعديل'),
            tone: 'destructive',
        });
    }
    function guard(event: MouseEvent<HTMLAnchorElement>) {
        event.preventDefault();
        if (['saving', 'unknown'].includes(stage)) return;
        void (async () => {
            if (!(await canLeaveProfile())) return;
            if (!(await confirmDiscardDraft())) return;
            setName(''); setAlternateName(''); setContact(''); go('directory'); void loadDirectory();
        })();
    }
    async function continueDraft(event: FormEvent) { event.preventDefault(); if (!name.trim()) {
        setError('invalid');
        nameInput.current?.focus();
        return;
    } if (contact && !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@example\.invalid$/i.test(contact.trim())) {
        setError('invalid');
        return;
    } setSaved(false); await reviewCandidates(); }
    async function save() {
        if (locked.current || stage !== 'review' || !context)
            return;
        locked.current = true;
        setBusy(true);
        setStage('saving');
        setError('');
        setNotice('');
        const op = crypto.randomUUID();
        operation.current = op;
        try {
            sessionStorage.setItem(storageKey, op);
        }
        catch { }
        try {
            const r = await request<{
                player_id: string;
            }>({ action: 'create', branch: context.branch_id, op, name, contact, revision, different,
                ...(alternateName.trim()?{alternateName}: {}) });
            setSaved(true);
            setRegistrationCommitted(true);
            forget();
            readOwner.invalidatePath('/api/people');
            readOwner.invalidatePath('/api/planning');
            readOwner.invalidatePath('/api/experience');
            showToast(t('Registration saved', 'حُفظ التسجيل'), 'success');
            setName('');
            setAlternateName('');
            setContact('');
            if(device.approved)device.refresh();
            await openProfile(r.player_id, true);
        }
        catch (e) {
            if (!active.current)
                return;
            const code = e instanceof RequestFailure ? e.code : 'unavailable';
            if (code === 'review_required') {
                forget();
                setDifferent(false);
                await reviewCandidates();
                setNotice(t('A matching record changed. Review again before saving.', 'تغير سجل مطابق. راجع مجدداً قبل الحفظ.'));
            }
            else if (['invalid', 'limited', 'denied', 'setup_required', 'plan_restricted'].includes(code)) {
                forget();
                setStage('review');
                failure(e);
            }
            else {
                setStage('unknown');
                failure(e);
            }
        }
        finally {
            locked.current = false;
            if (active.current)
                setBusy(false);
        }
    }
    async function reconcile() { if (locked.current || !operation.current)
        return; locked.current = true; setBusy(true); setError(authenticationRequired.current?'authentication_required':''); setNotice(''); try {
        const r = await request<{
            player_id?: string;
            cancelled?: boolean;
        }>({ action: 'reconcile', op: operation.current });
        if (r.player_id) {
            forget();
            readOwner.invalidatePath('/api/people');
            readOwner.invalidatePath('/api/planning');
            readOwner.invalidatePath('/api/experience');
            setSaved(true);
            setRegistrationCommitted(true);
            showToast(t('Registration saved', 'حُفظ التسجيل'), 'success');
            setName('');
            setAlternateName('');
            setContact('');
            if(device.approved)device.refresh();
            await openProfile(r.player_id, true);
        }
        else if (r.cancelled) {
            forget();
            setStage(name ? 'form' : 'directory');
            showToast(t('The original save did not commit and is now cancelled.', 'لم يُحفظ الطلب الأصلي وأُلغي الآن.'), 'info');
            if (!name||!context)
                await loadDirectory();
            else {authenticationRequired.current=false;setBlocked(false);setError('');}
        }
    }
    catch (e) {
        failure(e);
    }
    finally {
        locked.current = false;
        if (active.current)
            setBusy(false);
    } }
    const initialize = useEffectEvent(() => { let pending: string | null = null; try {
        pending = sessionStorage.getItem(storageKey);
    }
    catch { } if (pending && uuidPattern.test(pending)) {
        operation.current = pending;
        setStage('unknown');
    } else if(prepared) {
        try {pendingView.current=decodePeopleViewContext(sessionStorage.getItem(viewKey));} catch {}
        const saved=pendingView.current;
        if(saved){setSearch(saved.search);localSearch.current=saved.search.normalize('NFKC').trim();localPosition.current=saved.position;}
    }
    const pendingLifecycle=lifecycleTrial?readPendingLifecycle(lifecycleKey):null;
    const requestedPlayer=operation.current?undefined:pendingLifecycle?.player??initialPlayer;
    const hint = !operation.current && !pendingLifecycle && !publicOffline ? directoryReturns.get(readOwner) : undefined;
    const related = hint?.related && !device.offline && (!initialPlayer || initialPlayer === hint.player);
    const previous = related || (!prepared && !requestedPlayer) ? hint : undefined;
    returning.current = previous ?? null;
    if (hint?.related) directoryReturns.delete(readOwner);
    if (previous?.online) setSearchOnline(true);
    void loadDirectory(previous?.after, null, false, false,
        previous ? {online: !prepared || Boolean(previous.online || previous.after), query: previous.search} : undefined,
        related ? undefined : requestedPlayer);
    });
    const searchDirectory=useEffectEvent(()=>{
        if(searchPending&&stage==='directory'&&!unavailable)void loadDirectory();
    });
    const queueSearch=useEffectEvent(()=>{
        if(localRows&&device.active&&!searchOnline){
            let live=true;
            queueMicrotask(()=>{if(live)searchDirectory();});
            return ()=>{live=false;};
        }
        const timer=setTimeout(searchDirectory,300);
        return ()=>clearTimeout(timer);
    });
    const refreshVisible = useEffectEvent(() => { if (accessDenied.current || busy || profileBusy || document.visibilityState !== 'visible')
        return; if (stage === 'directory' || stage === 'form') {
        if(!device.active||searchOnline)void loadDirectory(undefined,null,false,stage==='directory');
    }
    else if (stage === 'profile' && profileId && !summaryOnly && !device.offline)
        void openProfile(profileId,saved,true);
    else if (['duplicates', 'review'].includes(stage)) { setDifferent(false); setStage('form'); setNotice(t('Draft retained. Recheck matching records before confirming.', 'حُفظت المسودة في الذاكرة. أعد مراجعة السجلات المطابقة قبل التأكيد.')); } });
    useEffect(() => { active.current = true; const ticket = ++lifecycleTicket.current; const currentControllers = controllers.current; void Promise.resolve().then(() => { if (active.current && ticket === lifecycleTicket.current)
        initialize(); }); return () => { active.current = false; currentControllers.forEach(c => c.abort()); }; }, []);
    useLayoutEffect(() => {
        if (publicOffline) return;
        if (unavailable || archivedOnly || operation.current || (stage !== 'profile' && stage !== 'directory')) {
            directoryReturns.delete(readOwner);
            return;
        }
        if (!context || busy || searchPending) return;
        const center = heading.current?.closest<HTMLElement>('.workspace-center');
        if (!center) return;
        const saved = restorePosition.current;
        if (saved) {
            restorePosition.current = null;
            center.scrollTop = saved.center;
            window.scrollTo({top: saved.document, behavior: 'instant'});
        }
        if (prepared || !onlinePage) return;
        const remember = () => {
            if (accessDenied.current || authenticationRequired.current) return;
            directoryReturns.set(readOwner, {
                search, after: onlinePage.after, section: profileTab,
                player: stage === 'profile' && selected?.id === profileId ? profileId : undefined,
                center: center.scrollTop, document: window.scrollY,
            });
        };
        remember();
        center.addEventListener('scroll', remember, {passive: true});
        window.addEventListener('scroll', remember, {passive: true});
        return () => {
            center.removeEventListener('scroll', remember);
            window.removeEventListener('scroll', remember);
        };
    }, [readOwner, prepared, publicOffline, unavailable, archivedOnly, busy, context, stage,
        search, searchPending, onlinePage, profileTab, profileId, selected]);
    useEffect(()=>{if(searchPending)return queueSearch();},[searchQuery,searchPending]);
    useEffect(()=>{
        if(searchOnline||!prepared||!viewRestored||pendingView.current||!localRows||!device.active||blocked||operation.current||
            (stage!=='directory'&&stage!=='profile'))return;
        try {sessionStorage.setItem(viewKey,JSON.stringify({search,
            selection:stage==='profile'&&uuidPattern.test(profileId)?profileId:null,
            position:localSearch.current===search.normalize('NFKC').trim()?localPosition.current:null} satisfies PeopleViewContext));} catch {}
    },[searchOnline,prepared,viewRestored,localRows,device.active,blocked,stage,profileId,search,viewKey,players]);
    useEffect(() => listenForVisibleResume(() => refreshVisible()), []);
    const reloadLocal=useEffectEvent(()=>{
        if(!active.current)return;
        if(device.phase==='denied'){
            failure(new RequestFailure('denied'));
            return;
        }
        if(accessDenied.current)return;
        if(searchOnline||archivedOnly){
            if(device.offline){
                setArchivedOnly(false);
                setSearchOnline(false);
                setSearch('');
                if(stage==='directory'||stage==='profile'){
                    setPlayers([]);setContext(null);setMore(false);
                    if(stage==='profile'){setSelected(null);go('directory');}
                    void loadDirectory(undefined,null,false,false,{online:false,query:'',archived:false});
                }
            }
            return;
        }
        if(stage==='profile'&&summaryOnly&&profileId&&!device.offline){
            void openProfile(profileId,saved);
            return;
        }
        if(searchPending||(stage!=='directory'&&stage!=='profile'))return;
        if(localRows&&!device.active){
            setPlayers([]);setSelected(null);setContext(null);setLocalRows(false);
            if(device.offline)setMissing(true);
            else void loadDirectory();
            return;
        }
        if(device.active)void loadDirectory(undefined,localSearch.current===search.normalize('NFKC').trim()?localPosition.current:null,true);
    });
    useEffect(()=>{if(prepared||lifecycleTrial)queueMicrotask(reloadLocal);},[prepared,lifecycleTrial,device.active,device.coverage,device.phase,device.offline]);

    useEffect(() => { document.documentElement.lang = locale; document.documentElement.dir = ar ? 'rtl' : 'ltr'; }, [locale, ar]);
    useEffect(() => {
        if (!['profile','review','saving','unknown'].includes(stage)&&document.activeElement!==searchInput.current)
            heading.current?.focus();
    }, [stage]);
    useEffect(() => {
        const target = relatedFocus.current;
        if (!target || profileBusy) return;
        if (stage === 'profile' && profileId === target.player && !selected && !unavailable) return;
        relatedFocus.current = null;
        if (stage !== 'profile' || target.player !== selected?.id || profileTab !== target.section || unavailable) return;
        const link = document.getElementById('player-action-' + target.action);
        if (document.activeElement === document.body || document.activeElement?.matches('.inspector-heading h2')) {
            link?.focus();
        }
    }, [profileBusy, profileTab, profileId, selected, stage, unavailable]);
    useEffect(() => {
        const pending=directoryFocus.current;
        if(!pending)return;
        if(pending.ticket!==directoryTicket.current||stage!=='directory'){directoryFocus.current=null;return;}
        if(busy)return;
        directoryFocus.current=null;
        if(unavailable)return;
        // The read finishing does not mean React has committed its new rows.
        // Restore only after that commit, and respect a newer user focus choice.
        if(document.activeElement===heading.current||document.activeElement===document.body)
            (profileOpeners.current.get(pending.player)??searchInput.current)?.focus();
    }, [stage,busy,players,unavailable]);
    useEffect(() => { if (!['form', 'duplicates', 'review', 'saving', 'unknown'].includes(stage))
        return; const guard = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; }; window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard); }, [stage]);
    function reloadReturnedDirectory() {
        void loadDirectory(undefined,null,false,!localRows);
        directoryFocus.current={ticket:directoryTicket.current,player:profileId};
    }
    function closeProfile() {
        if (busy || stage === 'unknown' || stage === 'saving') return;
        if (stage === 'review' || stage === 'duplicates') { go('form'); return; }
        void (async () => {
            if (!(await canLeaveProfile())) return;
            if (stage === 'form' && !(await confirmDiscardDraft())) return;
            go('directory');
            if(saved||!context||namesChanged.current)reloadReturnedDirectory();
            else directoryFocus.current={ticket:directoryTicket.current,player:profileId};
        })();
    }
    function switchArchiveView() {
        const archived = !archivedOnly;
        setArchivedOnly(archived);
        setSearchOnline(archived);
        setOnlinePage(null);
        setPlayers([]);
        setMore(false);
        void loadDirectory(undefined,null,false,false,{online:archived,query:search,archived});
    }
    async function verifyLifecycle(id: string, archived: boolean) {
        setPlayers(rows => rows.filter(row => row.id !== id));
        namesChanged.current = true;
        readOwner.invalidatePath('/api/people');
        readOwner.invalidatePath('/api/planning');
        readOwner.invalidatePath('/api/experience');
        if (device.active) setSearchOnline(true);
        if (device.approved) device.refresh();
        const current = playerRow(await request<Row>({action:'profile',player:id}));
        if (current.id !== id || typeof current.archived !== 'boolean') throw Error('Missing player status');
        setSelected(current);
        if (current.archived !== archived) setNotice(t('The current player status changed again.','تغيّرت حالة اللاعب مجددًا.'));
    }
    function switchSearchSource() {
        const online=!searchOnline;
        const query=online?search:'';
        setSearchOnline(online);
        setSearch(query);
        pendingView.current=null;
        setOnlinePage(null);
        void loadDirectory(undefined,null,false,false,{online,query});
        searchInput.current?.focus();
    }
    function applySearchValue(value:string) {
        const nextQuery=value.normalize('NFKC').trim();
        setSearch(value);
        if(nextQuery===searchQuery)return;
        if(stage==='profile')go('directory');
        setOnlinePage(null);pendingView.current=null;directoryTicket.current++;
        controllers.current.forEach(controller=>controller.abort());
        const needsRead=nextQuery.length!==1||!context||authenticationRequired.current;
        setChecking(false);setSaved(false);setBusy(needsRead);
        setSearchMode(needsRead?(localRows&&device.active&&!searchOnline?'device':'online'):null);
    }
    function changeSearch(value:string) {
        if(stage==='profile'){
            if(privateEditor.current?.isBlocked?.()||(lifecycleRef.current&&!lifecycleRef.current.canLeave()))return;
            if(privateEditor.current?.isDirty?.()){
                void canLeaveProfile().then(ok=>{if(ok)applySearchValue(value);});
                return;
            }
        }
        applySearchValue(value);
    }
    function retryBlockedView() {
        accessDenied.current=false;
        if(error==='authentication_required'&&stage==='unknown')void reconcile();
        else if(error==='authentication_required'&&stage==='profile'&&profileId)void openProfile(profileId,saved);
        else if(stage==='directory'&&saved)reloadReturnedDirectory();
        else void loadDirectory(undefined,null,false,stage==='directory'&&!localRows);
    }
    const registrationTask = !['directory','profile'].includes(stage);
    const protectedViewGone=unavailable||(localRows&&!device.active);
    const fullProfile=!summaryOnly&&!device.offline;
    const tabs: {id:ProfileTab;label:string}[]=[
        {id:'profile',label:t('Profile','الملف')},
        {id:'participation',label:t('Participation','المشاركة')},
        {id:'finance',label:t('Finance','المالية')},
        {id:'actions',label:t('Actions','الإجراءات')},
    ];
    function switchProfileTab(tab:ProfileTab) {
        if(tab===profileTab)return;
        void (async () => {
            if(await canLeaveProfile()){setCorrectingNames(false);setProfileTab(tab);}
        })();
    }
    async function readCorrectedNames(id:string){
        const updated=playerRow(await request<Row>({action:'profile',player:id}));
        if(!Number.isInteger(updated.version)||updated.version===undefined||updated.id!==id)
            throw Error('Missing checked player name version');
        readOwner.invalidatePath('/api/people');
        readOwner.invalidatePath('/api/planning');
        readOwner.invalidatePath('/api/experience');
        setSelected(updated);
        if(localRows)void loadDirectory(undefined,localPosition.current,true);
        else setPlayers(rows=>rows.map(row=>row.id===id?{...row,name:updated.name}:row));
        return {...updated,version:updated.version};
    }
    function closePrivateDetails() {
        setProfileTab('profile');
        resetPrivateEditor(value=>value+1);
        requestAnimationFrame(()=>document.getElementById('player-profile-tab-profile')?.focus());
    }
    const onlineSearchDisconnected=(searchOnline||archivedOnly)&&device.offline;
    const alternateLabel=t('Alternate full name','الاسم الكامل البديل');
    const previousSearchRows=searchMode==='online'&&!shortSearch&&!protectedViewGone&&Boolean(context)&&players.length>0;
    const registrationSaved=t('Registration saved','حُفظ التسجيل');
    const showSavedResult=saved&&device.phase!=='denied'&&error!=='denied'&&error!=='setup_required'&&
        (stage==='directory'||(stage==='profile'&&error==='authentication_required'));
    const relatedLinks = selected && fullProfile && !publicOffline && !correctingNames && (
        <nav className="player-relationships" aria-label={t('Related records', 'السجلات المرتبطة')}>
            {(['guardians', 'card'] as const).map(action => {
                const href = `/${locale}/workspace/${academy}/players/${selected.id}/${action}`;
                const guardians = action === 'guardians';
                const label = guardians ? t('Guardian appointments', 'دعوات أولياء الأمور') : t('Player QR card', 'بطاقة QR للاعب');
                return <Link key={action} id={'player-action-' + action} href={href} prefetch={false}
                    aria-label={label} onNavigate={event => {event.preventDefault(); void openRelated(action, href);}}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                        {guardians ? <><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 6.5M18 14q4 1 4 6"/></>
                          : <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4M14 21h3M21 21h.1M21 14h.1"/>}
                    </svg>
                    <span><strong>{label}</strong><small>{guardians ? t('Family access and invitations', 'صلاحيات الأسرة والدعوات') : t('Attendance card', 'بطاقة الحضور')}</small></span>
                    <span aria-hidden="true">{ar ? '‹' : '›'}</span>
                </Link>;
            })}
        </nav>
    );
    const inspector = protectedViewGone?null:<>
      {stage==='profile'&&profileBusy&&<p role="status" className={profileChecking?'visually-hidden':'notice'}>{profileChecking?t('Checking current player…','جارٍ التحقق من بيانات اللاعب…'):t('Loading profile…','جارٍ تحميل الملف…')}</p>}


      {(stage === 'profile' || registrationTask) && error && <p className="journey-error" role="alert">{errorText(error)}</p>}
      {(stage === 'profile' || registrationTask) && notice && <p className="notice" role="status">{notice}</p>}
        {stage === 'form' && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Step 1 · Draft', 'الخطوة ١ · المسودة')}</span><h2>{t('New player draft', 'مسودة لاعب جديد')}</h2>
          <p>{t('Use fictional details only. Saving a contact sends no invitation and grants no access.', 'استخدم بيانات خيالية فقط. حفظ جهة اتصال لا يرسل دعوة ولا يمنح صلاحية.')}</p>
          <form onSubmit={continueDraft}><fieldset disabled={busy}><legend>{t('Fictional player details', 'بيانات اللاعب الخيالية')}</legend>
            <label htmlFor="player-name">{t('Player display name (required)', 'اسم عرض اللاعب (مطلوب)')}</label>
            <Input ref={nameInput} id="player-name" required maxLength={160} value={name} onChange={event => setName(event.target.value)}/>
            <label htmlFor="player-alternate-name">{t('Alternate full name (optional)', 'الاسم الكامل البديل (اختياري)')}</label>
            <Input id="player-alternate-name" dir="auto" maxLength={160} value={alternateName} onChange={event => setAlternateName(event.target.value)}/>
            <label htmlFor="contact-email">{t('Parent/guardian contact email (optional)', 'بريد جهة اتصال ولي الأمر (اختياري)')}</label>
            <Input id="contact-email" type="email" dir="ltr" maxLength={254} value={contact} onChange={event => setContact(event.target.value)} aria-describedby="contact-help"/>
            <small id="contact-help">{t('Unverified contact only. Use @example.invalid. No parent account, invitation or child access.', 'جهة اتصال غير موثقة فقط. استخدم @example.invalid. لا حساب لولي الأمر أو دعوة أو وصول لبيانات الطفل.')}</small>
            <div className="journey-actions"><Button disabled={busy} type="submit" className="button">{t('Continue to duplicate review', 'المتابعة لمراجعة التكرار')}</Button><Button type="button" onClick={() => { void (async () => { if (await confirmDiscardDraft()) {
                setName('');
                setAlternateName('');
                setContact('');
                go('directory');
                void loadDirectory();
            } })(); }}>{t('Discard draft', 'تجاهل المسودة')}</Button></div>
          </fieldset></form>
        </section>}
        {stage === 'duplicates' && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Step 2 · Duplicate review', 'الخطوة ٢ · مراجعة التكرار')}</span><h2>{t('Review possible duplicates', 'مراجعة السجلات المتشابهة')}</h2>
          <p>{t('Matching names do not establish identity. Open an existing record, or explicitly confirm a different person. No automatic merge.', 'تشابه الاسم لا يثبت الهوية. افتح سجلاً موجوداً أو أكد أنه شخص مختلف. لا دمج تلقائياً.')}</p>
          <div className="people-comparison"><section className="people-proposal apex-focus-card"><h3>{t('New registration','التسجيل الجديد')}</h3><strong>{name.trim()}</strong>{alternateName.trim()&&<p>{alternateLabel} · <bdi>{alternateName.trim()}</bdi></p>}<p>{context?.branch_name}</p><p><bdi dir="ltr">{contact || t('No contact supplied','لم تُضف جهة اتصال')}</bdi></p><span className="apex-role-badge">{t('Not saved','غير محفوظ')}</span></section><section className="apex-focus-card"><h3>{t('Possible existing players','لاعبون موجودون محتملون')}</h3><ul className="journey-list">{candidates.map(player => <li key={player.id}><strong>{player.name}</strong> · {player.branch} <Button disabled={busy&&(!localRows||checking)} onClick={() => selectPlayer(player)}>{t('Open existing profile', 'فتح الملف الموجود')}</Button></li>)}</ul></section></div>
          {candidateMore && <Button disabled={busy} onClick={() => void reviewCandidates(candidates.at(-1)?.id)}>{t('Next matching page (up to 25)', 'الصفحة المطابقة التالية (حتى 25)')}</Button>}<label className="people-check"><input type="checkbox" checked={different} onChange={event => setDifferent(event.target.checked)}/>{t('I reviewed these records. This is a different fictional person.', 'راجعت هذه السجلات. هذا شخص خيالي مختلف.')}</label>
          <div className="journey-actions"><Button disabled={!different || busy || candidateMore} className="button" onClick={() => go('review')}>{t('Review new registration', 'مراجعة التسجيل الجديد')}</Button><Button onClick={() => go('form')}>{t('Edit draft', 'تعديل المسودة')}</Button></div>
        </section>}
        {stage === 'review' && <section className="journey-card apex-planning-card"><span className="apex-role-badge">{t('Step 3 · Final review', 'الخطوة ٣ · التأكيد النهائي')}</span><h2>{t('Confirm player registration', 'تأكيد تسجيل اللاعب')}</h2>
          <dl className="admission-properties"><div><dt>{t('Player', 'اللاعب')}</dt><dd>{name.trim()}</dd></div>{alternateName.trim()&&<div><dt>{alternateLabel}</dt><dd><bdi>{alternateName.trim()}</bdi></dd></div>}<div><dt>{t('Branch', 'الفرع')}</dt><dd>{context?.branch_name}</dd></div><div><dt>{t('Optional unverified contact', 'جهة الاتصال الاختيارية غير الموثقة')}</dt><dd><bdi dir="ltr">{contact || t('Not provided', 'لم تُضف')}</bdi></dd></div></dl>
          <p>{t('Creates one player record and optional unverified contact. No login, guardian link, enrollment or activation.', 'ينشئ سجلًا للاعب وجهة اتصال اختيارية غير موثقة إن أُضيفت. لا تسجيل دخول أو ربط ولي أمر أو اشتراك أو تفعيل.')}</p>
          <div className="journey-actions"><Button className="button" disabled={busy} onClick={() => void save()}>{t('Save registration', 'حفظ التسجيل')}</Button><Button onClick={() => go('form')}>{t('Edit draft', 'تعديل المسودة')}</Button></div>
        </section>}
        {stage === 'saving' && <section className="journey-card apex-focus-card" role="status"><span className="apex-role-badge">{t('Submitting', 'جارٍ الإرسال')}</span><h2>{t('Saving… awaiting confirmation', 'جارٍ الحفظ… بانتظار التأكيد')}</h2><p>{t('Please wait while the registration is saved. Repeated submission is disabled.', 'يرجى الانتظار حتى يتم حفظ التسجيل. إعادة الإرسال معطلة.')}</p><Button disabled>{t('Saving…', 'جارٍ الحفظ…')}</Button></section>}
        {stage === 'unknown' && <section className="journey-card apex-focus-card"><span className="apex-role-badge">{t('Recovery required', 'يتطلب التحقق')}</span><h2>{t('Save outcome is uncertain', 'نتيجة الحفظ غير مؤكدة')}</h2><p>{t('We could not confirm whether the save completed. Check the original save before trying again.', 'تعذّر تأكيد إتمام الحفظ. تحقّق من الحفظ الأصلي قبل المحاولة مجددًا.')}</p><Button className="button" disabled={busy} onClick={() => void reconcile()}>{t('Check original save', 'التحقق من الحفظ الأصلي')}</Button></section>}

        {stage === 'profile' && saved && !selected && !busy && !profileBusy && !error && <p role="status">{t('Registration confirmed; current view unavailable. Retry loading the profile without saving again.','تأكد التسجيل؛ العرض الحالي غير متاح. أعد تحميل الملف دون الحفظ مجدداً.')}</p>}
        {stage === 'profile' && !selected && !busy && !profileBusy && <Button onClick={() => void openProfile(profileId, saved, false, relatedFocus.current?.section ?? profileTab)}>{t('Retry loading profile', 'إعادة تحميل الملف')}</Button>}
        {stage === 'profile' && selected && <section className="player-context">
          <div className="apex-profile-hero">
            <span className="player-initial" aria-hidden="true">{playerInitials(selected.name)}</span>
            <div>
              <h2><bdi>{selected.name}</bdi></h2>
              <p><bdi>{selected.branch}</bdi>{selected.archived !== undefined && <> · {selected.archived ? t('Archived record', 'سجل مؤرشف') : t('Active record', 'سجل نشط')}</>}</p>
            </div>
          </div>
          <p role="status" className={saved || !fullProfile ? 'notice' : 'visually-hidden'}>{saved ? registrationSaved : fullProfile?t('Saved player profile', 'ملف اللاعب المحفوظ'):t('Player summary on this device','ملخص اللاعب على هذا الجهاز')}</p>
          {fullProfile && <div role="tablist" aria-label={t('Player profile sections','أقسام ملف اللاعب')} className="player-profile-tabs"
            onKeyDown={event=>{
                const tabs=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]'));
                const index=tabs.indexOf(document.activeElement as HTMLButtonElement);
                let next: number;
                if(event.key==='Home')next=0;
                else if(event.key==='End')next=tabs.length-1;
                else if(event.key==='ArrowRight'||event.key==='ArrowLeft')
                    next=(index+(event.key===(ar?'ArrowLeft':'ArrowRight')?1:-1)+tabs.length)%tabs.length;
                else return;
                event.preventDefault();
                tabs[next]?.focus();
            }}>
            {tabs.map(tab=><Button key={tab.id} type="button" role="tab" id={'player-profile-tab-'+tab.id}
              aria-selected={profileTab===tab.id} aria-controls={'player-profile-panel-'+tab.id}
              tabIndex={profileTab===tab.id?0:-1} onClick={()=>switchProfileTab(tab.id)}>{tab.label}</Button>)}
          </div>}
          <div hidden={fullProfile&&profileTab!=='profile'} id="player-profile-panel-profile" role={fullProfile?'tabpanel':undefined} aria-labelledby={fullProfile?'player-profile-tab-profile':undefined}>
            {profileTab === 'profile' && relatedLinks}
            <section className="player-profile-section">
              <h3>{t('Identity', 'الهوية')}</h3>
              <dl className="admission-properties">
                <div><dt>{t('Display name', 'اسم العرض')}</dt><dd><bdi>{selected.name}</bdi></dd></div>
                <div><dt>{t('Branch', 'الفرع')}</dt><dd>{selected.branch}</dd></div>
                {fullProfile&&selected.alternateName&&<div><dt>{alternateLabel}</dt><dd><bdi>{selected.alternateName}</bdi></dd></div>}
                {fullProfile&&selected.academyMemberNumber&&<div><dt>{t('Academy member number', 'رقم العضوية في الأكاديمية')}</dt><dd><bdi dir="ltr">{selected.academyMemberNumber}</bdi></dd></div>}
                {fullProfile&&selected.archived&&<div><dt>{t('Status', 'الحالة')}</dt><dd>{t('Archived', 'مؤرشف')}</dd></div>}
              </dl>
            </section>
            <section className="player-profile-section">
              <h3>{t('Contact', 'جهة الاتصال')}</h3>
              <dl className="admission-properties">
                <div><dt>{t('Unverified contact', 'جهة اتصال غير موثقة')}</dt><dd>{!fullProfile?t('Not included in this summary','غير متاح في هذا الملخص'):selected.contact?<bdi dir="ltr">{selected.contact}</bdi>:t('Not provided', 'لم تُضف')}</dd></div>
              </dl>
            </section>
            {!fullProfile&&<p className="notice">{t('Connect to open the full profile.','اتصل بالإنترنت لفتح الملف الكامل.')}</p>}
            {fullProfile&&privateProfiles&&profileTab==='profile'&&!correctingNames&&<PlayerPrivateDetails key={selected.id+':'+privateEditorRevision} ref={privateEditor} player={selected.id}
              storageKey={`${storageKey}:private:${selected.id}`} extended={lifecycleTrial} request={request} onFailure={failure} onClose={closePrivateDetails} t={t}/>}
            {fullProfile&&nameCorrections&&selected.version!==undefined&&profileTab==='profile'&&(
              correctingNames
                ? <PlayerNameCorrection key={selected.id} ref={privateEditor} player={{...selected,version:selected.version}}
                    storageKey={nameStorageKey(selected.id)} request={request}
                    readCurrent={()=>readCorrectedNames(selected.id)}
                    onConfirmed={()=>{namesChanged.current=true;if(device.approved)device.refresh();}}
                    onFailure={failure} onClose={()=>setCorrectingNames(false)} t={t}/>
                : <Button type="button" disabled={profileBusy} onClick={()=>{void (async () => { if(await canLeaveProfile())setCorrectingNames(true); })();}}>
                    {t('Correct player names','تعديل أسماء اللاعب')}
                  </Button>
            )}
            {fullProfile&&name&&!saved&&<Button onClick={()=>{void (async () => { if(await canLeaveProfile())go('form'); })();}}>{t('Return to registration draft', 'العودة لمسودة التسجيل')}</Button>}
          </div>
          {fullProfile&&<div hidden={profileTab!=='participation'} id="player-profile-panel-participation" role="tabpanel" aria-labelledby="player-profile-tab-participation">
            <p>{t('Open a program to review its roster, or check the academy calendar for session times.','افتح البرنامج لمراجعة قائمة اللاعبين أو راجع تقويم الأكاديمية لمعرفة مواعيد الحصص.')}</p>
            <div className="journey-actions">
              <Link className="button" href={`/${locale}/workspace/${academy}/programs`}>{t('Open programs','فتح البرامج')}</Link>
              <Link className="button" href={`/${locale}/workspace/${academy}/calendar`}>{t('Open calendar','فتح التقويم')}</Link>
            </div>
          </div>}
          {fullProfile&&<div hidden={profileTab!=='finance'} id="player-profile-panel-finance" role="tabpanel" aria-labelledby="player-profile-tab-finance">
            {selected.archived ? <p>{t('Restore this player to open billing.', 'استعد اللاعب لفتح الفواتير.')}</p> :
              <Link className="button" href={`/${locale}/workspace/${academy}/billing?player=${selected.id}`}>{t('Open player billing','فتح فواتير اللاعب')}</Link>}
          </div>}
          {fullProfile&&<div hidden={profileTab!=='actions'} id="player-profile-panel-actions" role="tabpanel" aria-labelledby="player-profile-tab-actions">
          {profileTab === 'actions' && relatedLinks}
          {profileTab==='actions'&&lifecycleTrial&&typeof selected.archived==='boolean'&&selected.version!==undefined&&
            <PlayerLifecycle key={selected.id} player={selected.id} version={selected.version} archived={selected.archived}
              ref={lifecycleRef} storageKey={lifecycleKey} request={request} t={t} onFailure={failure}
              onConfirmed={archived=>verifyLifecycle(selected.id,archived)}/>}
          </div>}
          {stage === 'profile' && selected && fullProfile && profileTab!=='participation' && !correctingNames && <div className="read-toolbar"><Button disabled={busy||profileBusy} onClick={() => void openProfile(profileId, saved, false, profileTab)}>{profileChecking?t('Checking…','جارٍ التحقّق…'):t(error ? 'Retry current read' : 'Refresh view', error ? 'إعادة محاولة قراءة الحالة' : 'تحديث العرض')}</Button></div>}
        </section>}

      {stage === 'directory' && <section className="apex-focus-card"><span className="apex-role-badge">{t('Directory guide', 'دليل القائمة')}</span><h3>{t('Working with players','إدارة اللاعبين')}</h3><p>{t('Select a saved player to inspect their profile. New registration keeps duplicate review and confirmation separate.','اختر لاعباً محفوظاً لفحص ملفه. يظل التسجيل الجديد منفصلاً عن مراجعة التكرار والتأكيد.')}</p>{context && <p>{context.branch_name}</p>}</section>}
    </>;
    const directoryView = stage === 'directory' || stage === 'profile';
    const title = directoryView ? t('Players', 'اللاعبون') : t('Register a player', 'تسجيل لاعب');
    const initialLoading = !unavailable && busy && !context && !players.length && stage === 'directory' && !checking && !searchPending;
    return <>
    <WorkspaceShell prefetch={prepared?false:undefined} role="owner" module="people" locale={locale} context={(!protectedViewGone&&context?.academy_name)||t('Academy workspace', 'مساحة الأكاديمية')} title={title} homeHref={`/${locale}/workspace`} languageHref={languageHref} navigation={ownerNavigation(locale,academy,'people')} onNavigate={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        const href = event.currentTarget.getAttribute('href');
        if (!href) return;
        const isLang = event.currentTarget.hasAttribute('hreflang');
        const dest = isLang && typeof window !== 'undefined' && !href.includes('?') ? href + window.location.search : href;
        if (publicOffline) {
            const path = new URL(dest, window.location.origin);
            if (path.pathname.endsWith('/players') || path.pathname.endsWith('/calendar')) window.location.assign(path.href);
            return;
        }
        if (event.currentTarget.hash === '#directory') { guard(event); return; }
        if (['saving', 'unknown'].includes(stage)) return;
        void (async () => {
            if (!(await canLeaveProfile())) return;
            if (!(await confirmDiscardDraft())) return;
            router.push(dest);
        })();
    }} account={publicOffline?null:<UserButton />} tools={<WorkspaceDeviceTools device={device} locale={locale} verified={Boolean(context)&&!blocked}/>}>
      {initialLoading ? <SkeletonPage variant="directory" delayMs={150} label={title} /> : <WorkspacePanes task={registrationTask} arabic={ar} title={stage === 'profile' ? t('Player profile','ملف اللاعب') : t('Current task','المهمة الحالية')} inspector={inspector} selected={!protectedViewGone&&(stage === 'profile' || registrationTask)} blocked={busy || stage === 'unknown' || stage === 'saving'} onBack={closeProfile} selectionKey={stage + profileId} backLabel={stage === 'profile' ? t('Back to players','العودة للاعبين') : undefined}>
      <header className={directoryView?'task-header people-directory-header':'task-header apex-studio-head'}>
      {directoryView?<div>
        <span className="eyebrow">{t('People & relationships', 'الأشخاص والعلاقات')}</span>
        <h1 id="people-directory-title" ref={heading} tabIndex={-1}>{title}</h1>
        {context&&!protectedViewGone&&<p>{context.branch_name}</p>}
      </div>:<div><span className="apex-role-badge">{t('Registration workflow', 'مسار التسجيل')}</span><h1 ref={heading} tabIndex={-1}>{title}</h1></div>}
      {registrationTask && <ol className="people-steps" aria-label={t('Registration progress','مراحل التسجيل')}><li aria-current={stage==='form'?'step':undefined}>{t('Player details','بيانات اللاعب')}</li><li aria-current={stage==='duplicates'?'step':undefined}>{t('Duplicate check','فحص التكرار')}</li><li aria-current={['review','saving','unknown'].includes(stage)?'step':undefined}>{t('Review and save','المراجعة والحفظ')}</li></ol>}
      {!unavailable && stage !== 'profile' && stage !== 'unknown' && stage !== 'saving' && <div className="read-toolbar"><Button disabled={busy} onClick={() => { if (stage === 'directory' || stage === 'form') void loadDirectory(undefined,null,false,stage==='directory'&&!localRows); else { setDifferent(false); setStage('form'); void reviewCandidates(); } }}>{checking?t('Checking…','جارٍ التحقّق…'):t(error ? 'Retry current read' : stage === 'review' || stage === 'duplicates' ? 'Recheck current state' : 'Refresh view', error ? 'إعادة محاولة قراءة الحالة' : stage === 'review' || stage === 'duplicates' ? 'إعادة التحقق من الحالة' : 'تحديث العرض')}</Button></div>}</header>
      {directoryView && !publicOffline && <nav className="apex-tabs" aria-label={t('Players views', 'أقسام اللاعبين')}>
        <Link href={`/${locale}/workspace/${academy}/players`} className="btn primary" aria-current="page">{t('Players', 'اللاعبون')}</Link>
        <Link href={`/${locale}/workspace/${academy}/gallery`}>{t('Gallery', 'المعرض')}</Link>
      </nav>}
      {context && !protectedViewGone && !directoryView && <p className="notice">{`${context.academy_name} · ${context.branch_name}`}</p>}
      {showSavedResult && <p className="notice" role="status">{registrationSaved}</p>}
      {((!registrationTask&&stage!=='profile')||protectedViewGone) && error && !blocked && device.phase!=='denied' && <p className="journey-error" role="alert">{errorText(error)}</p>}
      {!registrationTask && stage !== 'profile' && notice && <p className="notice" role="status">{notice}</p>}
      {checking&&<p role="status" className="visually-hidden">{t('Checking current players…','جارٍ التحقق من بيانات اللاعبين…')}</p>}
      {busy && !checking && !searchPending && stage !== 'saving' && stage !== 'profile' && !(localRows&&device.active&&stage==='directory') && context && <p role="status">{t('Loading players…','جارٍ تحميل اللاعبين…')}</p>}
      {error === 'setup_required' && <a href={`/${locale}/workspace/${academy}`}>{t('Complete initial setup', 'أكمل الإعداد الأولي')}</a>}
      {unavailable ? <section className="journey-card apex-focus-card" role="alert">
        <span className="apex-role-badge">{t('Access status', 'حالة الوصول')}</span>
        <h2>{error==='authentication_required'?t('Sign-in required','تسجيل الدخول مطلوب'):error === 'denied' ? t('Access unavailable', 'الصلاحية غير متاحة') : t('Could not load players', 'تعذر تحميل اللاعبين')}</h2>
        <p>{errorText(error||'denied')}</p>
        <Button disabled={busy||profileBusy} onClick={retryBlockedView}>{error==='authentication_required'&&stage==='unknown'?t('Check original save','التحقق من الحفظ الأصلي'):error==='authentication_required'&&stage==='profile'?t('Retry loading profile','إعادة تحميل الملف'):t('Try again', 'إعادة المحاولة')}</Button>
      </section> : <>
        {directoryView && <section className="people-directory apex-directory-card" aria-labelledby="people-directory-title">
          <div className="people-directory-controls">
            <div className="people-directory-search">
              <div>
                <label htmlFor="player-search">{t('Find a player by name', 'البحث عن لاعب بالاسم')}</label>
                <Input ref={searchInput} id="player-search" maxLength={160} disabled={busy&&stage==='profile'&&!summaryOnly} value={onlineSearchDisconnected?'':search} onChange={event => changeSearch(event.target.value)}/>
              </div>
              {stage==='directory'&&!archivedOnly&&device.active&&!device.offline&&context&&
                <Button disabled={busy} onClick={switchSearchSource}>{searchOnline
                    ?t('Use downloaded directory','استخدم قائمة اللاعبين المنزّلة')
                    :t('Search all names online','ابحث بكل الأسماء عبر الإنترنت')}</Button>}
              {!onlineSearchDisconnected&&search.trim() && <Button disabled={busy&&!searchPending} onClick={()=>{changeSearch('');searchInput.current?.focus();}}>{t('Clear search','مسح البحث')}</Button>}
            </div>
            {lifecycleTrial&&stage==='directory'&&!device.offline&&context&&
              <Button disabled={busy} aria-pressed={archivedOnly} onClick={switchArchiveView}>
                {t('Archived players','اللاعبون المؤرشفون')}
              </Button>}
            <Button disabled={busy||device.offline||!context} className="button" onClick={() => { void (async () => { if(!(await canLeaveProfile()))return; setName(''); setAlternateName(''); setContact(''); setDifferent(false); setSaved(false); operation.current = null; go('form'); })(); }}>{t('Register player', 'تسجيل لاعب')}</Button>
          </div>
          {privateProfiles && !archivedOnly && stage==='directory' && context && !device.offline && <PlayerMemberLookup
            request={request} openProfile={openProfile} onFailure={failure} t={t}/>}
          {shortSearch && <p className="directory-search-status" role="status">{t('Enter at least two characters to search.','أدخل حرفين على الأقل للبحث.')}</p>}
          {searchMode==='online'&&!shortSearch && <p className="directory-search-status" role="status">{previousSearchRows
            ?t('Updating results… Showing previous results.','جارٍ تحديث النتائج… تُعرض النتائج السابقة.')
            :t('Updating results…','جارٍ تحديث النتائج…')}</p>}
          {missing&&<p role="status">{t('Players are not on this device yet.','قائمة اللاعبين غير متاحة على هذا الجهاز بعد.')}</p>}
          {localRows&&localUpdating&&<p role="status">{t('Showing the last downloaded directory. Recent changes are not available here yet.','تُعرض آخر نسخة منزّلة من قائمة اللاعبين. التغييرات الأخيرة غير متاحة هنا بعد.')}</p>}
          {!context&&!missing&&!busy&&stage==='profile'&&!profileBusy&&<p role="status">{t('Return to players to check the directory.','ارجع إلى قائمة اللاعبين للتحقّق منها.')}</p>}
          {context && !missing && !busy && !players.length && !shortSearch && <p>{localRows&&(localUpdating||registrationCommitted)
            ?t('The downloaded directory has not updated yet. Check for changes.','لم تتحدّث قائمة اللاعبين المنزّلة بعد. تحقّق من التغييرات.')
            :!localRows&&onlinePage?.after?t('No players on this page. Go to the first page.','لا يوجد لاعبون في هذه الصفحة. انتقل إلى الصفحة الأولى.')
            :archivedOnly&&!search.trim()?t('No archived players.','لا يوجد لاعبون مؤرشفون.')
            :search.trim()?t('No matching players. Try another name.','لا يوجد لاعبون مطابقون. جرّب اسماً آخر.'):t('No players registered yet. Register the first fictional player.','لا يوجد لاعبون مسجلون بعد. سجّل أول لاعب خيالي.')}</p>}
          {context && searchMode!=='online' && !shortSearch && (!busy||checking||(localRows&&device.active)) && <div className="directory-summary">
            <strong>{archivedOnly ? t('Archived list', 'قائمة الأرشيف') : searchOnline ? t('Online search', 'بحث عبر الإنترنت') : localRows ? t('On this device', 'على هذا الجهاز') : t('Active list', 'القائمة النشطة')}</strong>
            <p className="directory-page-summary">{formatQuantity(locale,players.length,'player')} {t('on this page','في هذه الصفحة')}{more?t(' · More players available',' · يتوفر مزيد من اللاعبين'):''}</p></div>}
          <table className="workspace-table" aria-busy={searchPending||undefined}><caption className="visually-hidden">{archivedOnly?t('Archived players','اللاعبون المؤرشفون'):t('Player directory','قائمة اللاعبين')}</caption><thead><tr><th>{t('Player','اللاعب')}</th><th>{t('Branch','الفرع')}</th></tr></thead><tbody>{!onlineSearchDisconnected&&!shortSearch && (!busy||checking||localRows||previousSearchRows) && (!localRows||device.active) && players.map(player => <tr key={player.id} className={profileId === player.id && stage === 'profile' ? 'selected' : undefined}><th scope="row"><Button ref={node => { if (node) profileOpeners.current.set(player.id,node); else profileOpeners.current.delete(player.id); }} disabled={busy&&(!localRows||checking||searchPending)} aria-pressed={profileId === player.id && stage === 'profile'} onClick={() => selectPlayer(player)}>
                  <span className="player-initial" aria-hidden="true">{playerInitials(player.name)}</span>
                  <bdi>{player.name}</bdi>
                </Button></th><td>{player.branch}</td></tr>)}</tbody></table>
          <div className="people-directory-footer">
            {context && !shortSearch && <div className="people-directory-pages"><Button disabled={busy} onClick={() => {void (async () => { if(!(await canLeaveProfile()))return;if(stage==='profile')go('directory');setSaved(false);void loadDirectory(); })();}}>{t('First page', 'الصفحة الأولى')}</Button>{more && <Button disabled={busy} onClick={() => {void (async () => { if(!(await canLeaveProfile()))return;if(stage==='profile')go('directory');setSaved(false);void (localRows?loadDirectory(undefined,localNext.current):loadDirectory(players.at(-1)?.id)); })();}}>{t('Next page', 'الصفحة التالية')}</Button>}</div>}
            <small>{t('Up to 25 players per page. Contact details appear only in profiles.', 'حتى 25 لاعباً في الصفحة. بيانات الاتصال في الملفات فقط.')}</small>
          </div>
        </section>}

      </>}
    </WorkspacePanes>}
    </WorkspaceShell>
  </>;
}
