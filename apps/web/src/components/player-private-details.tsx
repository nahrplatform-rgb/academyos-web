"use client";

import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from 'react';
import { Button, Input } from './ui/controls';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';

type Translate = (en: string, ar: string) => string;
type Request = <T>(body: Record<string, unknown>) => Promise<T>;
const fields = [
    ['legacyId', 'Existing academy ID', 'رقم العضوية السابق', 80],
    ['address', 'Address', 'العنوان', 300],
    ['schoolName', 'School name', 'اسم المدرسة', 160],
    ['medicalNotes', 'Medical notes', 'ملاحظات طبية', 500],
    ['nationalId', 'National ID', 'الرقم القومي', 80],
] as const;
const extendedFields = [
    ['dateOfBirth', 'Date of birth', 'تاريخ الميلاد', 10, 'date'],
    ['primaryPhone', 'Primary contact phone', 'هاتف جهة الاتصال الرئيسية', 40, 'tel'],
    ['emergencyName', 'Emergency contact name', 'اسم جهة اتصال الطوارئ', 160, 'text'],
    ['emergencyPhone', 'Emergency contact phone', 'هاتف جهة اتصال الطوارئ', 40, 'tel'],
] as const;
type Field = typeof fields[number][0] | typeof extendedFields[number][0];
type Details = Partial<Record<Field, string | null>> & { version: number; nationalIdPresent: boolean };
type Photo = { version: number; image: string | null };

export function PlayerPrivateDetails({ player, storageKey, extended, request, onFailure, onClose, t, ref }: {
    player: string; storageKey: string; extended?: boolean; request: Request; onFailure: (error: unknown) => void; onClose: () => void; t: Translate; ref?: Ref<{canLeave: () => Promise<boolean>; isDirty?: () => boolean; isBlocked?: () => boolean}>;
}) {
    const { showToast } = useToast();
    const confirmDialog = useConfirmDialog();
    const mounted = useRef(true);
    const locked = useRef(false);
    const [busy, setBusy] = useState(false);
    const [current, setCurrent] = useState<Details | null>(null);
    const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
    const [pending, setPending] = useState<string | null>(null);
    const [photo, setPhoto] = useState<Photo | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [conflict, setConflict] = useState(false);
    const [notice, setNotice] = useState<'saved' | 'cancelled' | 'unavailable' | 'invalid' | 'photo_conflict' | null>(null);
    const dirty = Object.keys(draft).length > 0;
    const incompleteEmergency = extended && Boolean((draft.emergencyName ?? current?.emergencyName)?.trim()) !==
        Boolean((draft.emergencyPhone ?? current?.emergencyPhone)?.trim());
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    const initialRead = useRef(false);
    const loadingInitialDetails = useRef(false);
    useEffect(() => {
        if (!dirty && !file && !pending && !busy) return;
        const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); };
        window.addEventListener('beforeunload', guard);
        return () => window.removeEventListener('beforeunload', guard);
    }, [dirty, file, pending, busy]);

    async function run(action: () => Promise<void>) {
        if (locked.current) return;
        locked.current = true;
        setBusy(true);
        setNotice(null);
        try { await action(); }
        catch (error) {
            if (!mounted.current) return;
            const code = (error as { code?: string })?.code ?? '';
            if (['denied', 'authentication_required', 'setup_required'].includes(code)) {
                setCurrent(null);
                setDraft({});
                onFailure(error);
            } else setNotice(code === 'invalid' ? 'invalid' : 'unavailable');
        } finally {
            locked.current = false;
            if (mounted.current) setBusy(false);
        }
    }
    async function read(reveal = false) {
        const details = await request<Details>({ action: extended ? 'extendedPrivateProfile' : 'privateProfile', player, revealId: reveal });
        if (mounted.current) setCurrent(details);
        return details;
    }
    const start = useEffectEvent(() => {
        void run(async () => {
            const original = sessionStorage.getItem(storageKey);
            if (original) setPending(original);
            else {
                // A read-only first load can safely finish after the user switches tabs.
                loadingInitialDetails.current = true;
                try { await read(); } finally { loadingInitialDetails.current = false; }
            }
        });
    });
    useEffect(() => {
        if (initialRead.current) return;
        initialRead.current = true;
        start();
    }, []);
    async function canLeave(): Promise<boolean> {
        if (pending || (locked.current && !loadingInitialDetails.current)) return false;
        if (!(dirty || file)) return true;
        return confirmDialog({
            title: t('Discard unsaved changes?', 'تجاهل التغييرات غير المحفوظة؟'),
            description: t('Your unsaved private details will be lost.', 'ستُفقد البيانات الخاصة غير المحفوظة.'),
            confirmLabel: t('Discard', 'تجاهل'),
            cancelLabel: t('Keep editing', 'متابعة التعديل'),
            tone: 'destructive',
        });
    }
    useImperativeHandle(ref, () => ({canLeave, isDirty: () => dirty || Boolean(file), isBlocked: () => Boolean(pending) || (locked.current && !loadingInitialDetails.current)}));
    function finish() {
        void (async () => {
            if (await canLeave()) onClose();
        })();
    }
    function forget() {
        sessionStorage.removeItem(storageKey);
        if (mounted.current) setPending(null);
    }
    async function confirmed() {
        forget();
        if (!mounted.current) return;
        setDraft({});
        setCurrent(null);
        setNotice('saved');
        showToast(t('Private details saved.', 'حُفظت البيانات الخاصة.'), 'success');
        try { await read(); }
        catch (error) {
            if (['denied', 'authentication_required', 'setup_required'].includes((error as { code?: string })?.code ?? '')) throw error;
        }
    }
    function save(event: FormEvent) {
        event.preventDefault();
        if (!current || !dirty || pending || conflict || incompleteEmergency) return;
        void run(async () => {
            const op = crypto.randomUUID();
            sessionStorage.setItem(storageKey, op);
            setPending(op);
            try {
                await request({ action: extended ? 'saveExtendedPrivateProfile' : 'savePrivateProfile', player, op, version: current.version, changes: draft });
            } catch (error) {
                const code = (error as { code?: string })?.code;
                if (code === 'conflict' || code === 'invalid' || code === 'limited') {
                    forget();
                    if (mounted.current && code === 'conflict') setConflict(true);
                    if (code === 'conflict') return;
                }
                throw error;
            }
            await confirmed();
        });
    }
    function recover() {
        if (!pending) return;
        void run(async () => {
            const result = await request<{ cancelled?: boolean; player_id?: string; private_profile_version?: number; private_photo_version?: number }>({ action: 'reconcile', op: pending });
            if (!mounted.current) return;
            if (result.player_id === player && typeof result.private_profile_version === 'number') await confirmed();
            else if (result.player_id === player && typeof result.private_photo_version === 'number') {
                await confirmPhoto();
                if (!current) await read();
            }
            else if (result.cancelled) {
                forget();
                if (!current) await read();
                setNotice('cancelled');
                showToast(t('The original save did not commit.', 'لم يكتمل الحفظ الأصلي.'), 'info');
            } else setNotice('unavailable');
        });
    }
    async function readPhoto() {
        const data = await request<Photo>({ action: 'privatePhoto', player });
        if (mounted.current) setPhoto(data);
    }
    async function confirmPhoto() {
        forget();
        if (!mounted.current) return;
        setFile(null);
        setPhoto(null);
        setNotice('saved');
        showToast(t('Profile photo updated.', 'تم تحديث صورة الملف.'), 'success');
        try { await readPhoto(); }
        catch (error) {
            if (['denied', 'authentication_required', 'setup_required'].includes((error as { code?: string })?.code ?? '')) throw error;
        }
    }
    function savePhoto(remove: boolean) {
        if (!photo || pending || (!remove && (!file || file.size > 512 * 1024))) return;
        void run(async () => {
            const image = remove ? null : btoa(Array.from(new Uint8Array(await file!.arrayBuffer()), n => String.fromCharCode(n)).join(''));
            if (!mounted.current) return;
            const op = crypto.randomUUID();
            sessionStorage.setItem(storageKey, op);
            // Pending UI unmounts the file input. Never retry an invisible selection
            // against a newer photo version after a conflict or rejected upload.
            setFile(null);
            setPending(op);
            try {
                await request({ action: 'savePrivatePhoto', player, op, version: photo.version, image });
            } catch (error) {
                if (['conflict', 'invalid', 'limited'].includes((error as { code?: string })?.code ?? '')) {
                    forget();
                    if ((error as { code?: string }).code === 'conflict') {
                        if (mounted.current) {
                            setPhoto(null);
                            setNotice('photo_conflict');
                        }
                        return;
                    }
                }
                throw error;
            }
            await confirmPhoto();
        });
    }
    const update = (key: Field, value: string) => setDraft(previous => ({ ...previous, [key]: value }));

    return <section className="journey-card player-private-details apex-planning-card" aria-busy={busy || undefined}>
                <span className="apex-role-badge">{t('Protected record', 'سجل خاص')}</span>
                {notice === 'saved' && !current && <p role="status">{t('Private details saved. Reload to view them.', 'حُفظت البيانات الخاصة. أعد التحميل لعرضها.')}</p>}
                {notice === 'invalid' && <p role="alert">{t('Check the entered details. Use a valid phone number, past date of birth, or supported JPEG, PNG, or WebP photo.', 'تحقّق من البيانات المدخلة. استخدم رقم هاتف صالحًا وتاريخ ميلاد سابقًا أو صورة مدعومة بصيغة JPEG أو PNG أو WebP.')}</p>}
                {notice === 'photo_conflict' && <p role="alert">{t('The profile photo changed elsewhere. Load the current photo and try again.', 'تغيّرت صورة الملف في مكان آخر. حمّل الصورة الحالية وأعد المحاولة.')}</p>}
                {notice === 'unavailable' && <p role="alert">{t('Could not complete the request.', 'تعذّر إكمال الطلب.')}</p>}
                {conflict && <p role="alert">{t('The profile changed or the existing ID belongs to another player. Reload current details and review your draft.', 'تغيّر الملف أو أن رقم العضوية السابق يخص لاعبًا آخر. أعد تحميل البيانات الحالية وراجع المسودة.')}</p>}
                {pending ? <Button type="button" disabled={busy} onClick={recover}>{t('Check original profile save', 'تحقّق من حفظ الملف الأصلي')}</Button>
                    : !current ? <Button type="button" disabled={busy} onClick={() => void run(() => read().then(() => {}))}>{t('Reload private details', 'أعد تحميل البيانات الخاصة')}</Button>
                    : <form className="journey-form" onSubmit={save}>
                        {(extended ? [...fields, ...extendedFields] : fields).map(([key, en, ar, max, type]) => {
                            const masked = key === 'nationalId' && current.nationalIdPresent && current.nationalId === undefined;
                            return <div key={key}>
                                <label htmlFor={'player-private-' + key}>{t(en, ar)}</label>
                                {masked ? <div>
                                    <span>{t('Hidden', 'مخفي')}</span>{' '}
                                    <Button type="button" disabled={busy || conflict} onClick={() => void run(async () => {
                                        const version = current.version;
                                        const next = await read(true);
                                        if (next.version !== version && dirty && mounted.current) setConflict(true);
                                    })}>{t('Reveal national ID', 'إظهار الرقم القومي')}</Button>
                                </div> : <Input id={'player-private-' + key} type={type} dir={type === 'tel' ? 'ltr' : 'auto'} autoComplete="off" maxLength={max}
                                    disabled={busy || conflict} value={draft[key] ?? current[key] ?? ''} onChange={event => update(key, event.target.value)} />}
                                {key in draft && <small>{t('Last loaded:', 'آخر قيمة محمّلة:')} {key === 'nationalId' ? t('Hidden', 'مخفي') : current[key] || t('Not provided', 'غير متوفر')}</small>}
                            </div>;
                        })}
                        {incompleteEmergency && <p role="status">{t('Enter both emergency contact fields, or clear both.', 'أدخل اسم جهة اتصال الطوارئ وهاتفها أو امسحهما معًا.')}</p>}
                        {conflict && <Button type="button" disabled={busy} onClick={() => void run(async () => {
                            await read();
                            if (mounted.current) {
                                setDraft(previous => {
                                    const next = { ...previous };
                                    delete next.nationalId;
                                    return next;
                                });
                                setConflict(false);
                            }
                        })}>{t('Reload current details', 'أعد تحميل البيانات الحالية')}</Button>}
                        <Button className="button" disabled={busy || !dirty || conflict || incompleteEmergency}>{t('Save private details', 'حفظ البيانات الخاصة')}</Button>
                    </form>}
                {!pending && current && <section className="apex-focus-card" aria-label={t('Profile photo','صورة الملف')}>
                    <span className="apex-role-badge">{t('Photo record', 'ملف الصورة')}</span>
                    <h3>{t('Profile photo','صورة الملف')}</h3>
                    {!photo ? <Button type="button" disabled={busy} onClick={() => void run(readPhoto)}>{t('Load profile photo','تحميل صورة الملف')}</Button>
                        : <>
                            {/* Private data URLs must not go through the shared image optimizer. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {photo.image ? <img width={96} height={96} style={{objectFit:'contain'}}
                                src={'data:image/jpeg;base64,'+photo.image.replace(/\s/g,'')} alt={t('Current profile photo','صورة الملف الحالية')}/>
                                : <p>{t('No profile photo saved yet.','لا توجد صورة ملف محفوظة بعد.')}</p>}
                            <label htmlFor="private-player-photo">{t('Choose photo','اختر صورة')}</label>
                            <Input id="private-player-photo" key={photo.version} type="file" accept="image/jpeg,image/png,image/webp"
                                disabled={busy} onChange={event=>setFile(event.target.files?.[0] ?? null)}/>
                            {file && file.size > 512 * 1024 && <p role="alert">{t('Choose a photo under 512 KB.','اختر صورة بحجم أقل من 512 كيلوبايت.')}</p>}
                            <div className="journey-actions">
                                <Button type="button" disabled={busy || !file || file.size > 512 * 1024} onClick={()=>savePhoto(false)}>{t('Save photo','حفظ الصورة')}</Button>
                                {photo.image && <Button type="button" disabled={busy} onClick={()=>savePhoto(true)}>{t('Remove photo','إزالة الصورة')}</Button>}
                            </div>
                        </>}
                </section>}
                <Button type="button" disabled={busy || Boolean(pending)} onClick={finish}>{t('Close private details', 'إغلاق البيانات الخاصة')}</Button>
            </section>;
}

export function PlayerMemberLookup({ request, openProfile, onFailure, t }: {
    request: Request; openProfile: (id: string) => Promise<void>; onFailure: (error: unknown) => void; t: Translate;
}) {
    const [kind, setKind] = useState('generated');
    const [reference, setReference] = useState('');
    const [status, setStatus] = useState<'idle' | 'busy' | 'missing' | 'failed'>('idle');
    const active = useRef(true);
    const locked = useRef(false);
    useEffect(() => {
        active.current = true;
        return () => { active.current = false; };
    }, []);
    async function find(event: FormEvent) {
        event.preventDefault();
        if (locked.current) return;
        locked.current = true;
        setStatus('busy');
        try {
            const result = await request<{ player_id: string | null }>({ action: 'findMember', kind, reference });
            if (!active.current) return;
            if (result.player_id) {
                setStatus('idle');
                await openProfile(result.player_id);
            }
            else setStatus('missing');
        } catch (error) {
            if (!active.current) return;
            if (['denied', 'authentication_required', 'setup_required'].includes((error as { code?: string })?.code ?? '')) onFailure(error);
            else setStatus('failed');
        } finally { locked.current = false; }
    }
    return <details className="apex-planning-card">
        <summary>{t('Find by member ID', 'البحث برقم العضوية')}</summary>
        <form className="journey-form" onSubmit={find}>
            <label htmlFor="member-id-kind">{t('ID type', 'نوع الرقم')}</label>
            <select id="member-id-kind" className="ui-select" disabled={status === 'busy'} value={kind} onChange={event => { setKind(event.target.value); setStatus('idle'); }}>
                <option value="generated">{t('Academy member number', 'رقم العضوية في الأكاديمية')}</option>
                <option value="existing">{t('Existing academy ID', 'رقم العضوية السابق')}</option>
            </select>
            <label htmlFor="member-id-reference">{t('Member ID', 'رقم العضوية')}</label>
            <Input id="member-id-reference" dir="auto" autoComplete="off" required maxLength={80} disabled={status === 'busy'} value={reference}
                onChange={event => { setReference(event.target.value); setStatus('idle'); }}/>
            <Button disabled={status === 'busy'}>{t('Find player', 'البحث عن اللاعب')}</Button>
            {status === 'missing' && <p role="status">{t('No player matches this ID.', 'لا يوجد لاعب مطابق لهذا الرقم.')}</p>}
            {status === 'failed' && <p role="alert">{t('Could not look up this ID.', 'تعذّر البحث عن هذا الرقم.')}</p>}
        </form>
    </details>;
}
