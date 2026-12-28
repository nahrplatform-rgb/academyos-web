'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import QrPrintCard from '../qr-print-card';
import { newQrCode, type QrCard } from '@/lib/qr-attendance';
import OwnerDrawer from './OwnerDrawer';
import { buildWhatsAppReminderUrl, type DeskContext } from './OwnerBillingDeskPanel';

type PlayerRow = {
  id: string;
  display_name: string;
  version?: number;
  archived?: boolean;
  branch_id?: string;
  branch_name: string;
  contact_email?: string;
  alternate_name?: string;
  academy_member_number?: string;
  date_of_birth?: string | null;
  age?: number | null;
  gender?: 'male' | 'female' | null;
  sport_id?: string | null;
  sport_name?: string | null;
  sport_name_ar?: string | null;
  skill_level?: 'beginner' | 'intermediate' | 'advanced' | 'competitive' | null;
};

type PrivateProfile = {
  legacyId?: string | null;
  address?: string | null;
  schoolName?: string | null;
  nationalId?: string | null;
  medicalNotes?: string | null;
  dateOfBirth?: string | null;
  primaryPhone?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
};

type LinkedGuardian = {
  id: string;
  recipient: string;
  state: string;
  delivery?: string;
  version?: number;
  link_id?: string | null;
  training_enabled?: boolean;
  development_enabled?: boolean;
};

type PeoplePage = {
  items: PlayerRow[];
  more: boolean;
  revision: number;
  academy_name: string;
  branch_id: string;
  branch_name: string;
  sports?: Array<{ id: string; label_en: string; label_ar: string }>;
  branches?: Array<{ id: string; name: string }>;
};

type Props = {
  locale: string;
  academy: string;
  initialPlayer?: string;
  privateProfiles?: boolean;
  lifecycleTrial?: boolean;
  nameCorrections?: boolean;
};

async function postJson<T>(url: string, body: Record<string, unknown>, extraHeaders?: Record<string, string>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    throw new Error(res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable');
  }
  return json.data as T;
}

export default function OwnerPlayersApp({
  locale,
  academy,
  initialPlayer,
  privateProfiles = false,
  lifecycleTrial = false,
  nameCorrections = false,
}: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const storageKey = `academyos:owner-people:${subject}:${academy}`;

  const [listMode, setListMode] = useState<'active' | 'archived'>('active');
  const [playerFilter, setPlayerFilter] = useState<'all' | 'due' | 'delayed' | 'selfpay' | 'noplan'>('all');
  const [ageFilter, setAgeFilter] = useState<string>('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [sports, setSports] = useState<Array<{ id: string; label_en: string; label_ar: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PlayerRow[]>([]);
  const [deskCtx, setDeskCtx] = useState<DeskContext | null>(null);
  const [meta, setMeta] = useState<{ academy_name: string; branch_id: string; branch_name: string; revision: number } | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // All-in-One Player Inspector state
  const [selectedId, setSelectedId] = useState<string | null>(initialPlayer ?? null);
  const [deepLinkPlayer, setDeepLinkPlayer] = useState<PlayerRow | null>(null);
  const [profileRecord, setProfileRecord] = useState<PlayerRow | null>(null);
  const [privateVersion, setPrivateVersion] = useState<number>(0);
  const [inspectorTab, setInspectorTab] = useState<'profile' | 'guardians' | 'qr' | 'billing'>('profile');
  const [editName, setEditName] = useState('');
  const [editAltName, setEditAltName] = useState('');
  const [demoForm, setDemoForm] = useState({
    gender: '' as '' | 'male' | 'female',
    sport_id: '',
    skill_level: '' as '' | 'beginner' | 'intermediate' | 'advanced' | 'competitive',
    date_of_birth: '',
  });
  const [demoSaving, setDemoSaving] = useState(false);
  const [privateDetails, setPrivateDetails] = useState<PrivateProfile | null>(null);
  const [privForm, setPrivForm] = useState({
    primaryPhone: '',
    dateOfBirth: '',
    schoolName: '',
    address: '',
    emergencyName: '',
    emergencyPhone: '',
    medicalNotes: '',
    legacyId: '',
    nationalId: '',
  });
  const [nationalIdPresent, setNationalIdPresent] = useState(false);
  const [nationalIdRevealed, setNationalIdRevealed] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoVersion, setPhotoVersion] = useState<number>(0);
  const [guardians, setGuardians] = useState<LinkedGuardian[]>([]);
  const [qrCard, setQrCard] = useState<QrCard | null>(null);
  const [issuedQrCode, setIssuedQrCode] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Inline Guardian invite & lifecycle state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [visEdits, setVisEdits] = useState<Record<string, { training: boolean; dev: boolean }>>({});
  const [endReasonFor, setEndReasonFor] = useState<{ id: string; kind: 'revoke' | 'end' } | null>(null);
  const [endReason, setEndReason] = useState('');

  // Register drawer (2-step with duplicate candidate check)
  const [createOpen, setCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [newName, setNewName] = useState('');
  const [newAltName, setNewAltName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [candidates, setCandidates] = useState<PlayerRow[]>([]);
  const [candidateRevision, setCandidateRevision] = useState<number>(0);
  const [confirmDifferent, setConfirmDifferent] = useState(false);

  const [pendingOp, setPendingOp] = useState<string | null>(null);
  const autoOpened = useRef(false);

  const load = useCallback(async (append = false, searchOverride?: string, modeOverride?: 'active' | 'archived', forceFresh = false) => {
    const activeMode = modeOverride ?? listMode;
    const activeQuery = (searchOverride ?? query).trim();
    if (activeQuery.length === 1) return;
    if (!append && items.length === 0) setLoading(true);
    setError('');
    try {
      const after = append ? items.at(-1)?.id : undefined;
      const ac = new AbortController();
      const data = await readOwner.read<PeoplePage>(
        'owner',
        '/api/people',
        {
          action: activeMode === 'archived' ? 'archivedList' : 'list',
          query: activeQuery,
          ...(after ? { after } : {}),
        },
        ac.signal,
        { forceFresh: forceFresh || append },
      );
      setItems(prev => (append ? [...prev, ...data.items] : data.items));
      setMore(Boolean(data.more));
      setMeta({ academy_name: data.academy_name, branch_id: data.branch_id, branch_name: data.branch_name, revision: data.revision });
      if (Array.isArray(data.sports)) setSports(data.sports);
      if (Array.isArray(data.branches)) setBranches(data.branches);
      if (data.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: data.academy_name }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [items, listMode, query, readOwner]);

  const loadPlayerDetails = useCallback(async (p: PlayerRow, resetTab = true) => {
    setSelectedId(p.id);
    if (resetTab) setInspectorTab('profile');
    setProfileRecord(null);
    setEditName(p.display_name);
    setEditAltName(p.alternate_name ?? '');
    setDemoForm({
      gender: (p.gender ?? '') as '' | 'male' | 'female',
      sport_id: p.sport_id ?? '',
      skill_level: (p.skill_level ?? '') as '' | 'beginner' | 'intermediate' | 'advanced' | 'competitive',
      date_of_birth: p.date_of_birth ?? '',
    });
    setPrivateDetails(null);
    setPrivateVersion(0);
    setPrivForm({
      primaryPhone: '',
      dateOfBirth: '',
      schoolName: '',
      address: '',
      emergencyName: '',
      emergencyPhone: '',
      medicalNotes: '',
      legacyId: '',
      nationalId: '',
    });
    setNationalIdPresent(false);
    setNationalIdRevealed(false);
    setPhotoUrl(null);
    setPhotoVersion(0);
    setGuardians([]);
    setQrCard(null);
    if (resetTab) {
      setIssuedQrCode(null);
      setInviteOpen(false);
      setInviteEmail('');
      setEndReasonFor(null);
      setEndReason('');
    }
    setDetailLoading(true);
    try {
      const [profRes, privRes, photoRes, guardRes, cardRes] = await Promise.allSettled([
        postJson<PlayerRow>('/api/people', {
          action: 'profile',
          academy,
          player: p.id,
        }),
        privateProfiles || lifecycleTrial ? postJson<{ fields?: PrivateProfile; version?: number; nationalIdPresent?: boolean } & PrivateProfile>('/api/people', {
          action: lifecycleTrial ? 'extendedPrivateProfile' : 'privateProfile',
          academy,
          player: p.id,
        }) : Promise.resolve(null),
        privateProfiles
          ? postJson<{ image?: string | null; photo_base64?: string | null; version?: number }>('/api/people', {
              action: 'privatePhoto',
              academy,
              player: p.id,
            })
          : Promise.resolve(null),
        postJson<{ items?: LinkedGuardian[] }>('/api/guardians', {
          action: 'owner-list',
          academy,
          player: p.id,
        }),
        postJson<QrCard>('/api/qr', {
          action: 'card',
          academy,
          player: p.id,
        }),
      ]);
      if (profRes.status === 'fulfilled' && profRes.value) {
        setProfileRecord(profRes.value);
        setEditName(profRes.value.display_name ?? p.display_name);
        setEditAltName(profRes.value.alternate_name ?? '');
      }
      if (privRes.status === 'fulfilled' && privRes.value) {
        const fields = (privRes.value.fields ?? privRes.value) as PrivateProfile;
        setPrivateDetails(fields);
        setPrivateVersion(typeof privRes.value.version === 'number' ? privRes.value.version : 0);
        setNationalIdPresent(Boolean(privRes.value.nationalIdPresent));
        setPrivForm({
          primaryPhone: fields.primaryPhone ?? '',
          dateOfBirth: fields.dateOfBirth ?? '',
          schoolName: fields.schoolName ?? '',
          address: fields.address ?? '',
          emergencyName: fields.emergencyName ?? '',
          emergencyPhone: fields.emergencyPhone ?? '',
          medicalNotes: fields.medicalNotes ?? '',
          legacyId: fields.legacyId ?? '',
          nationalId: fields.nationalId ?? '',
        });
      }
      if (photoRes.status === 'fulfilled' && photoRes.value) {
        setPhotoVersion(typeof photoRes.value.version === 'number' ? photoRes.value.version : 0);
        const img = photoRes.value.image ?? photoRes.value.photo_base64 ?? null;
        if (img) setPhotoUrl(img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`);
      }
      if (guardRes.status === 'fulfilled' && Array.isArray(guardRes.value?.items)) {
        const list = guardRes.value.items;
        setGuardians(list);
        const nextVis: Record<string, { training: boolean; dev: boolean }> = {};
        for (const g of list) {
          nextVis[g.id] = { training: Boolean(g.training_enabled), dev: Boolean(g.development_enabled) };
        }
        setVisEdits(nextVis);
      }
      if (cardRes.status === 'fulfilled' && cardRes.value) {
        setQrCard(cardRes.value);
      }
    } finally {
      setDetailLoading(false);
    }
  }, [academy, lifecycleTrial, privateProfiles]);

  useEffect(() => {
    // Cancel superseded mount work before reading this academy's pending operation.
    const task = window.setTimeout(() => {
      void load(false, '', listMode);
      try {
        const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
        if (raw && typeof raw.op === 'string') setPendingOp(raw.op);
      } catch { /* ignore */ }
    }, 0);
    return () => window.clearTimeout(task);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, listMode]);

  useEffect(() => {
    let active = true;
    fetch('/api/billing-desk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'desk_context', academy }),
    })
      .then(r => r.json().catch(() => null))
      .then(json => {
        if (active && json?.data) setDeskCtx(json.data as DeskContext);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [academy]);

  // Auto-open inspector if deep-linked via ?player=<id> (even if player is beyond page 1)
  useEffect(() => {
    if (!initialPlayer || autoOpened.current || loading) return;
    const match = items.find(p => p.id === initialPlayer);
    if (match) {
      const task = window.setTimeout(() => {
        autoOpened.current = true;
        void loadPlayerDetails(match, true);
      }, 0);
      return () => window.clearTimeout(task);
    }
    autoOpened.current = true;
    // Player is beyond page 1 — resolve name/branch from QR card endpoint and open drawer directly
    void postJson<QrCard>('/api/qr', { action: 'card', academy, player: initialPlayer })
      .then(card => {
        const stub: PlayerRow = {
          id: initialPlayer,
          display_name: card.name,
          branch_name: card.branch,
        };
        setDeepLinkPlayer(stub);
        void loadPlayerDetails(stub, true);
      })
      .catch(() => { /* invalid or out-of-scope player id */ });
  }, [academy, initialPlayer, items, loadPlayerDetails, loading]);

  const reconcile = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      await postJson('/api/people', { action: 'reconcile', academy, op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
      await load(false, undefined, undefined, true);
    } catch {
      showToast(t('Still checking original operation — do not duplicate.', 'لا يزال التحقق جارياً — لا تكرر العملية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const checkCandidates = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const res = await postJson<{ items?: PlayerRow[]; revision?: number }>('/api/people', { action: 'candidates', academy, name: newName.trim() });
      setCandidates(Array.isArray(res.items) ? res.items : []);
      setCandidateRevision(typeof res.revision === 'number' ? res.revision : 0);
      setConfirmDifferent(false);
      setCreateStep(2);
    } catch {
      setCandidates([]);
      setCandidateRevision(0);
      setCreateStep(2);
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async () => {
    if (!meta) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await postJson('/api/people', {
        action: 'create',
        academy,
        branch: meta.branch_id,
        op,
        name: newName.trim(),
        alternateName: newAltName.trim(),
        contact: newContact.trim().toLowerCase(),
        revision: candidateRevision,
        different: candidates.length > 0 ? confirmDifferent : true,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setCreateOpen(false);
      setCreateStep(1);
      setNewName('');
      setNewAltName('');
      setNewContact('');
      setCandidates([]);
      showToast(t('Player registered.', 'تم تسجيل اللاعب.'), 'success');
      readOwner.invalidatePath('/api/people');
      await load(false, undefined, undefined, true);
    } catch {
      showToast(t('Registration did not confirm — check original operation.', 'لم يتأكد التسجيل — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const revealNationalId = async (player: PlayerRow) => {
    setBusy(true);
    try {
      const res = await postJson<{ nationalId?: string | null; version?: number }>('/api/people', {
        action: lifecycleTrial ? 'extendedPrivateProfile' : 'privateProfile',
        academy,
        player: player.id,
        revealId: true,
      });
      setNationalIdRevealed(true);
      setPrivForm(f => ({ ...f, nationalId: res.nationalId ?? '' }));
      if (typeof res.version === 'number') setPrivateVersion(res.version);
    } catch {
      showToast(t('Could not reveal national ID.', 'تعذر عرض الرقم القومي.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const uploadOrRemovePhoto = async (player: PlayerRow, file: File | null) => {
    setBusy(true);
    try {
      let base64: string | null = null;
      if (file) {
        if (file.size > 512 * 1024) {
          showToast(t('Photo must be 512 KB or smaller (JPEG, PNG, or WebP).', 'يجب أن يكون حجم الصورة 512 كيلوبايت أو أقل.'), 'error');
          setBusy(false);
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('read_failed'));
          reader.readAsDataURL(file);
        });
        base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      }
      await postJson(
        '/api/people',
        {
          action: 'savePrivatePhoto',
          academy,
          player: player.id,
          op: crypto.randomUUID(),
          version: photoVersion,
          image: base64,
        },
        { 'x-academyos-photo-upload': '1' },
      );
      showToast(file ? t('Player photo saved.', 'تم حفظ صورة اللاعب.') : t('Player photo removed.', 'تمت إزالة صورة اللاعب.'), 'success');
      await loadPlayerDetails(player, false);
    } catch {
      showToast(t('Could not update player photo. Use JPEG, PNG, or WebP under 512 KB.', 'تعذر تحديث الصورة. استخدم JPEG أو PNG أو WebP أقل من 512 كيلوبايت.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveDemographics = async (player: PlayerRow) => {
    setDemoSaving(true);
    try {
      await postJson('/api/people', {
        action: 'saveDemographics',
        academy,
        player: player.id,
        op: crypto.randomUUID(),
        gender: demoForm.gender || null,
        sport_id: demoForm.sport_id || null,
        skill_level: demoForm.skill_level || null,
        date_of_birth: demoForm.date_of_birth || null,
      });
      showToast(t('Player group & demographics saved.', 'تم حفظ بيانات العمر والفئة والرياضة.'), 'success');
      readOwner.invalidatePath('/api/people');
      await load(false, undefined, undefined, true);
    } catch {
      showToast(t('Could not save player group details.', 'تعذر حفظ بيانات الفئة والرياضة.'), 'error');
    } finally {
      setDemoSaving(false);
    }
  };

  const savePrivateDetails = async (player: PlayerRow) => {
    setBusy(true);
    try {
      const changes: Record<string, string | null> = lifecycleTrial
        ? {
            primaryPhone: privForm.primaryPhone.trim() || null,
            dateOfBirth: privForm.dateOfBirth.trim() || null,
            schoolName: privForm.schoolName.trim() || null,
            address: privForm.address.trim() || null,
            emergencyName: privForm.emergencyName.trim() || null,
            emergencyPhone: privForm.emergencyPhone.trim() || null,
            medicalNotes: privForm.medicalNotes.trim() || null,
            legacyId: privForm.legacyId.trim() || null,
            ...(nationalIdRevealed || privForm.nationalId.trim() ? { nationalId: privForm.nationalId.trim() || null } : {}),
          }
        : {
            schoolName: privForm.schoolName.trim() || null,
            address: privForm.address.trim() || null,
            medicalNotes: privForm.medicalNotes.trim() || null,
            legacyId: privForm.legacyId.trim() || null,
            ...(nationalIdRevealed || privForm.nationalId.trim() ? { nationalId: privForm.nationalId.trim() || null } : {}),
          };
      await postJson('/api/people', {
        action: lifecycleTrial ? 'saveExtendedPrivateProfile' : 'savePrivateProfile',
        academy,
        player: player.id,
        op: crypto.randomUUID(),
        version: privateVersion,
        changes,
      });
      showToast(t('Player profile details saved.', 'تم حفظ بيانات ملف اللاعب.'), 'success');
      await loadPlayerDetails(player, false);
    } catch {
      showToast(t('Could not save private profile details.', 'تعذر حفظ بيانات الملف الخاص.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleArchive = async (player: PlayerRow) => {
    const version = profileRecord?.version ?? player.version;
    if (!version) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await postJson('/api/people', {
        action: 'setArchived',
        academy,
        player: player.id,
        op,
        version,
        archived: !(profileRecord?.archived ?? player.archived),
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setSelectedId(null);
      showToast((profileRecord?.archived ?? player.archived) ? t('Player restored to active.', 'تم تفعيل واستعادة اللاعب.') : t('Player archived.', 'تمت أرشفة اللاعب.'), 'success');
      readOwner.invalidatePath('/api/people');
      await load(false, undefined, undefined, true);
    } catch {
      showToast(t('Could not confirm archive change — check original operation.', 'تعذر تأكيد التغيير — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveNames = async (player: PlayerRow) => {
    const version = profileRecord?.version ?? player.version;
    if (!version || !editName.trim()) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      // Fetch the exact per-name revision required by i2_correct_player_names_v1
      const cand = await postJson<{ revision?: number }>('/api/people', {
        action: 'candidates',
        academy,
        name: editName.trim(),
      });
      const nameRevision = typeof cand.revision === 'number' ? cand.revision : 0;
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await postJson('/api/people', {
        action: 'correctNames',
        academy,
        player: player.id,
        op,
        version,
        name: editName.trim(),
        alternateName: editAltName.trim(),
        revision: nameRevision,
        different: true,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Player name updated.', 'تم تحديث اسم اللاعب.'), 'success');
      readOwner.invalidatePath('/api/people');
      await load(false, undefined, undefined, true);
      await loadPlayerDetails({ ...player, display_name: editName.trim(), alternate_name: editAltName.trim() }, false);
    } catch {
      showToast(t('Name update did not confirm — check original operation.', 'لم يتأكد التحديث — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // Inline Guardian actions
  const inviteGuardian = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !inviteEmail.trim() || busy) return;
    setBusy(true);
    try {
      await postJson('/api/guardians', {
        action: 'appoint',
        academy,
        player: selected.id,
        invitation: crypto.randomUUID(),
        op: crypto.randomUUID(),
        email: inviteEmail.trim().toLowerCase(),
        confirmed: true,
      });
      setInviteEmail('');
      setInviteOpen(false);
      showToast(t('Guardian invitation sent.', 'تم إرسال دعوة ولي الأمر.'), 'success');
      await loadPlayerDetails(selected, false);
    } catch {
      showToast(t('Could not send guardian invitation. Check email and try again.', 'تعذر إرسال الدعوة. تحقق من البريد وحاول مجدداً.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveGuardianVisibility = async (g: LinkedGuardian) => {
    if (!selected || !g.link_id || busy) return;
    const ed = visEdits[g.id] ?? { training: Boolean(g.training_enabled), dev: Boolean(g.development_enabled) };
    setBusy(true);
    try {
      await postJson('/api/guardians', {
        action: 'set-visibility',
        academy,
        link: g.link_id,
        op: crypto.randomUUID(),
        training_enabled: ed.training,
        development_enabled: ed.dev,
      });
      showToast(t('Guardian visibility saved.', 'تم حفظ صلاحيات العرض لولي الأمر.'), 'success');
      await loadPlayerDetails(selected, false);
    } catch {
      showToast(t('Could not save visibility settings.', 'تعذر حفظ صلاحيات العرض.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const runGuardianLifecycle = async (kind: 'retry' | 'revoke' | 'end', g: LinkedGuardian) => {
    if (!selected || g.version == null || busy) return;
    if (kind !== 'retry' && !endReason.trim()) return;
    setBusy(true);
    try {
      await postJson('/api/guardians', {
        action: kind,
        academy,
        invitation: g.id,
        op: crypto.randomUUID(),
        version: g.version,
        ...(kind === 'retry' ? {} : { reason: endReason.trim() }),
      });
      setEndReasonFor(null);
      setEndReason('');
      showToast(t('Guardian link updated.', 'تم تحديث علاقة ولي الأمر.'), 'success');
      await loadPlayerDetails(selected, false);
    } catch {
      showToast(t('Could not update guardian link.', 'تعذر تحديث علاقة ولي الأمر.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // Inline QR Card actions
  const changePlayerCard = async (choice: 'issue' | 'replace' | 'revoke') => {
    if (!selected || !qrCard || busy) return;
    setBusy(true);
    const freshCode = choice === 'revoke' ? null : newQrCode();
    try {
      await postJson('/api/qr', {
        action: 'card_change',
        academy,
        player: selected.id,
        choice,
        version: qrCard.version,
        code: freshCode,
        op: crypto.randomUUID(),
      });
      setIssuedQrCode(freshCode);
      showToast(
        choice === 'revoke'
          ? t('Member QR card revoked.', 'تم إلغاء بطاقة QR.')
          : choice === 'replace'
            ? t('New QR card issued (previous card revoked).', 'تم إصدار بطاقة QR جديدة وإلغاء السابقة.')
            : t('Member QR card issued.', 'تم إصدار بطاقة QR للاعب.'),
        'success',
      );
      const updated = await postJson<QrCard>('/api/qr', { action: 'card', academy, player: selected.id });
      setQrCard(updated);
    } catch {
      showToast(t('Could not update QR card. Try again.', 'تعذر تحديث بطاقة QR. حاول مجدداً.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const selected = selectedId
    ? items.find(p => p.id === selectedId) ?? (deepLinkPlayer?.id === selectedId ? deepLinkPlayer : null)
    : null;

  const billing = deskCtx?.players.find(player => player.id === selectedId);
  const held = deskCtx?.subscriptions.some(sub => sub.player_id === selectedId && sub.program_quote && sub.program_due);
  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{meta?.branch_name ?? t('Academy roster', 'سجل الأكاديمية')}</span>
          <h1 className="ao-title">{t('Players', 'اللاعبون')}</h1>
          <p className="ao-subtitle">
            {t('Manage player profiles, guardians, QR cards and billing from one workspace.', 'أدِر ملفات اللاعبين وأولياء الأمور وبطاقات QR والفواتير من مكان واحد.')}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/players?view=records`} className="ao-btn">
            {t('Player records', 'سجلات اللاعبين')}
          </Link>
          <button type="button" className="ao-btn" disabled={loading} onClick={() => void load(false, undefined, undefined, true)}>
            {t('Refresh', 'تحديث')}
          </button>
          <button
            type="button"
            className="ao-btn ao-btn--primary"
            disabled={busy || Boolean(pendingOp) || !meta}
            onClick={() => { setCreateStep(1); setCandidates([]); setCreateOpen(true); }}
          >
            {t('+ Register player', '+ تسجيل لاعب')}
          </button>
        </div>
      </header>

      {pendingOp && (
        <div className="ao-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <strong>{t('Check the original operation', 'التحقق من العملية الأصلية')}</strong>
            <div style={{ fontSize: 12 }}>{t('Reference:', 'المرجع:')} <bdi>{pendingOp}</bdi></div>
          </div>
          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void reconcile()}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error === 'denied' ? t('You do not have permission to view players.', 'ليس لديك صلاحية لعرض اللاعبين.') : t('Could not load players directory.', 'تعذر تحميل دليل اللاعبين.')}</span>
          {error !== 'denied' && <button type="button" className="ao-btn ao-btn--sm" onClick={() => void load(false, undefined, undefined, true)}>{t('Try again', 'حاول مجدداً')}</button>}
        </div>
      )}

      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Loaded players', 'اللاعبون المحمّلون')}</span>
          <div className="ao-kpi-val"><bdi>{items.length}</bdi></div>
          <span className="ao-kpi-sub">{listMode === 'active' ? t('Active roster', 'القائمة النشطة') : t('Archived roster', 'القائمة المؤرشفة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Active plans', 'الاشتراكات النشطة')}</span>
          <div className="ao-kpi-val"><bdi>{(deskCtx?.players ?? []).filter(p => Boolean(p.active_plan_name)).length}</bdi></div>
          <span className="ao-kpi-sub">{t('Players on a monthly plan or pack', 'لاعبون على باقة نشطة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Balance due', 'حسابات مستحقة')}</span>
          <div className="ao-kpi-val"><bdi>{deskCtx?.totals?.overdue_count ?? 0}</bdi></div>
          <span className="ao-kpi-sub">
            {deskCtx?.totals?.delayed_count
              ? t(`${deskCtx.totals.delayed_count} delayed`, `${deskCtx.totals.delayed_count} متأخر`)
              : t('All up to date', 'الكل منتظم')}
          </span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Branch', 'الفرع')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.15rem' }}>{meta?.branch_name ?? '—'}</div>
          <span className="ao-kpi-sub">{meta?.academy_name ?? '—'}</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading players…', 'جارٍ تحميل اللاعبين…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="ao-tabs" role="tablist">
                <button type="button" role="tab" className="ao-tab" aria-selected={listMode === 'active'} onClick={() => setListMode('active')}>
                  {t('Active', 'نشط')}
                </button>
                {lifecycleTrial && (
                  <button type="button" role="tab" className="ao-tab" aria-selected={listMode === 'archived'} onClick={() => setListMode('archived')}>
                    {t('Archived', 'مؤرشف')}
                  </button>
                )}
              </div>
              {listMode === 'active' && (
                <div className="ao-filters" role="group" aria-label={t('Filter players', 'تصفية اللاعبين')}>
                  {([
                    ['all', t('All', 'الكل')],
                    ['due', t(`Balance Due (${deskCtx?.totals?.overdue_count ?? 0})`, `عليه رصيد (${deskCtx?.totals?.overdue_count ?? 0})`)],
                    ['delayed', t(`Delayed (${deskCtx?.totals?.delayed_count ?? 0})`, `متأخر (${deskCtx?.totals?.delayed_count ?? 0})`)],
                    ['selfpay', t('Self-Pay', 'دفع ذاتي')],
                    ['noplan', t('No Plan', 'بلا باقة')],
                  ] as const).map(([k, lbl]) => (
                    <button key={k} type="button" className="ao-fpill" aria-pressed={playerFilter === k} onClick={() => setPlayerFilter(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              type="search"
              className="ao-input"
              style={{ width: 240 }}
              placeholder={t('Instant search name, plan, #ID…', 'بحث فوري بالاسم أو الباقة أو الرقم…')}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          {/* Age, Gender, Sport, Level & Branch filter bar */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '0 16px 12px', alignItems: 'center' }}>
            <input
              type="text"
              className="ao-input"
              style={{ width: 112, fontSize: 12.5, padding: '5px 10px' }}
              placeholder={t('Age (e.g. 7)', 'العمر (7)')}
              value={/^\d+$/.test(ageFilter) ? ageFilter : ''}
              onChange={e => setAgeFilter(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
            />
            <select
              className="ao-select"
              style={{ width: 'auto', minWidth: 115, fontSize: 12.5, padding: '5px 10px' }}
              value={/^\d+$/.test(ageFilter) ? '' : ageFilter}
              onChange={e => setAgeFilter(e.target.value)}
            >
              <option value="">{t('All ages', 'كل الأعمار')}</option>
              <option value="u8">U8 (≤8)</option>
              <option value="u10">U10 (9–10)</option>
              <option value="u12">U12 (11–12)</option>
              <option value="u14">U14 (13–14)</option>
              <option value="15+">15+</option>
            </select>
            <select className="ao-select" style={{ width: 'auto', minWidth: 120, fontSize: 12.5, padding: '5px 10px' }} value={genderFilter} onChange={e => setGenderFilter(e.target.value as typeof genderFilter)}>
              <option value="all">{t('All genders', 'بنين / بنات')}</option>
              <option value="male">{t('Boys', 'بنين')}</option>
              <option value="female">{t('Girls', 'بنات')}</option>
            </select>
            {sports.length > 0 && (
              <select className="ao-select" style={{ width: 'auto', minWidth: 130, fontSize: 12.5, padding: '5px 10px' }} value={sportFilter} onChange={e => setSportFilter(e.target.value)}>
                <option value="all">{t('All sports', 'كل الرياضات')}</option>
                {sports.map(sp => (
                  <option key={sp.id} value={sp.id}>{ar ? sp.label_ar : sp.label_en}</option>
                ))}
              </select>
            )}
            <select className="ao-select" style={{ width: 'auto', minWidth: 125, fontSize: 12.5, padding: '5px 10px' }} value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
              <option value="all">{t('All levels', 'كل المستويات')}</option>
              <option value="beginner">{t('Beginner', 'مبتدئ')}</option>
              <option value="intermediate">{t('Intermediate', 'متوسط')}</option>
              <option value="advanced">{t('Advanced', 'متقدم')}</option>
              <option value="competitive">{t('Competitive', 'تنافسي')}</option>
            </select>
            {branches.length > 1 && (
              <select className="ao-select" style={{ width: 'auto', minWidth: 130, fontSize: 12.5, padding: '5px 10px' }} value={branchFilter} onChange={e => setBranchFilter(e.target.value)}>
                <option value="all">{t('All branches', 'كل الفروع')}</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            {(ageFilter !== '' || genderFilter !== 'all' || sportFilter !== 'all' || levelFilter !== 'all' || branchFilter !== 'all') && (
              <button
                type="button"
                className="ao-btn ao-btn--ghost ao-btn--sm"
                onClick={() => { setAgeFilter(''); setGenderFilter('all'); setSportFilter('all'); setLevelFilter('all'); setBranchFilter('all'); }}
              >
                {t('Reset filters', 'إعادة التصفية')}
              </button>
            )}
          </div>

          {(() => {
            const q = query.trim().toLowerCase();
            const exactAge = /^\d+$/.test(ageFilter.trim()) ? Number(ageFilter.trim()) : null;
            const deskById = new Map((deskCtx?.players ?? []).map(dp => [dp.id, dp]));
            const visibleItems = items.filter(p => {
              const bInfo = deskById.get(p.id);
              if (q) {
                const hay = `${p.display_name} ${p.alternate_name ?? ''} ${p.academy_member_number ?? ''} ${p.contact_email ?? ''} ${p.sport_name ?? ''} ${p.sport_name_ar ?? ''} ${bInfo?.active_plan_name ?? ''} ${bInfo?.guardian_label ?? ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
              }
              if (listMode === 'active') {
                if (playerFilter === 'due' && (bInfo?.due_minor ?? 0) <= 0) return false;
                if (playerFilter === 'delayed' && (bInfo?.days_late ?? 0) <= 0) return false;
                if (playerFilter === 'selfpay' && !bInfo?.self_pay_enabled) return false;
                if (playerFilter === 'noplan' && Boolean(bInfo?.active_plan_name)) return false;
              }
              if (genderFilter !== 'all' && p.gender !== genderFilter) return false;
              if (sportFilter !== 'all' && p.sport_id !== sportFilter) return false;
              if (levelFilter !== 'all' && p.skill_level !== levelFilter) return false;
              if (branchFilter !== 'all' && p.branch_id !== branchFilter) return false;
              if (exactAge !== null) {
                if (p.age !== exactAge) return false;
              } else if (ageFilter === 'u8') {
                if (p.age == null || p.age > 8) return false;
              } else if (ageFilter === 'u10') {
                if (p.age == null || p.age < 9 || p.age > 10) return false;
              } else if (ageFilter === 'u12') {
                if (p.age == null || p.age < 11 || p.age > 12) return false;
              } else if (ageFilter === 'u14') {
                if (p.age == null || p.age < 13 || p.age > 14) return false;
              } else if (ageFilter === '15+') {
                if (p.age == null || p.age < 15) return false;
              }
              return true;
            });
            if (visibleItems.length === 0) {
              return <div className="ao-empty">{t('No players match this search or filter.', 'لا يوجد لاعبون مطابقون للبحث أو التصفية.')}</div>;
            }
            return (
            <div className="ao-list">
              {visibleItems.map((p, idx) => {
                const initials = p.display_name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'PL';
                const tones = ['sky', 'indigo', 'emerald', 'amber', 'violet'] as const;
                const bInfo = deskById.get(p.id);
                const due = bInfo?.due_minor ?? 0;
                const daysLate = bInfo?.days_late ?? 0;
                const payStatus = !due && !bInfo?.active_plan_name && (!bInfo?.payment_status || bInfo.payment_status==='paid') ? 'none' : bInfo?.payment_status ?? (due > 0 ? 'due_today' : 'paid');
                const payerTag = bInfo?.self_pay_enabled
                  ? t('Self-pay', 'دفع ذاتي')
                  : bInfo?.guardian_label
                    ? `${t('Parent', 'ولي الأمر')}: ${bInfo.guardian_label}`
                    : t('Direct', 'مباشر');
                const payPillTone =
                  payStatus === 'overdue' ? 'bad'
                  : payStatus === 'grace_late' || payStatus === 'due_today' ? 'warn'
                  : payStatus === 'paid' ? 'ok'
                  : 'neutral';
                const payPillLabel = payStatus === 'none' ? t('No plan','بدون خطة') :
                  payStatus === 'overdue' ? t(`Delayed ${daysLate}d`, `متأخر ${daysLate}ي`)
                  : payStatus === 'grace_late' ? t(`Late ${daysLate}d`, `سماح ${daysLate}ي`)
                  : payStatus === 'due_today' ? t('Due today', 'مستحق اليوم')
                  : payStatus === 'frozen' ? t('Frozen', 'مجمد')
                  : t('Paid', 'مدفوع');
                const openTab = (tab: 'profile' | 'guardians' | 'qr' | 'billing') => {
                  void loadPlayerDetails(p, false);
                  setInspectorTab(tab);
                };
                return (
                  <div
                    key={p.id}
                    className="ao-row"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: 'pointer' }}
                    onClick={() => void loadPlayerDetails(p, true)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void loadPlayerDetails(p, true); } }}
                  >
                    <div className="ao-row-left">
                      <span className={`ao-avatar ao-avatar--${tones[idx % tones.length]}`} aria-hidden="true">{initials}</span>
                      <div>
                        <div className="ao-row-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <bdi>{p.display_name}</bdi>
                          {p.alternate_name ? <span style={{ color: 'var(--ao-muted)', fontWeight: 400 }}> · <bdi>{p.alternate_name}</bdi></span> : null}
                          {p.age != null && <span className="ao-pill ao-pill--neutral">{p.age}{ar ? 'س' : 'y'}</span>}
                          {p.gender && <span className="ao-pill ao-pill--neutral">{p.gender === 'male' ? t('Boys', 'بنين') : t('Girls', 'بنات')}</span>}
                          {p.sport_name && <span className="ao-pill ao-pill--info">{ar ? (p.sport_name_ar ?? p.sport_name) : p.sport_name}</span>}
                          <span className={`ao-pill ao-pill--${p.archived ? 'neutral' : 'ok'}`}>
                            {p.archived ? t('Archived', 'مؤرشف') : t('Active', 'نشط')}
                          </span>
                          {!p.archived && bInfo && (
                            <span className={`ao-pill ao-pill--${payPillTone}`}>
                              {payPillLabel}{due > 0 ? ` · ${(due / 100).toFixed(2)}` : ''}
                            </span>
                          )}
                        </div>
                        <div className="ao-row-sub">
                          {payerTag}
                          {' · '}
                          {bInfo?.active_plan_name
                            ? `${bInfo.active_plan_name}${bInfo.plan_amount_minor ? ` (${(bInfo.plan_amount_minor / 100).toFixed(2)})` : ''}`
                            : t('No plan', 'بلا باقة')}
                          {p.academy_member_number ? <> · #<bdi>{p.academy_member_number}</bdi></> : null}
                          {bInfo?.due_on ? <> · {due > 0 ? t('Due', 'استحقاق') : t('Next', 'القادم')}: {bInfo.due_on}</> : null}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                      <button type="button" className="ao-btn ao-btn--sm" onClick={() => openTab('profile')}>
                        {t('Profile', 'الملف')}
                      </button>
                      <button type="button" className="ao-btn ao-btn--sm" onClick={() => openTab('guardians')}>
                        {t('Guardians', 'أولياء الأمور')}
                      </button>
                      <button type="button" className="ao-btn ao-btn--sm" onClick={() => openTab('qr')}>
                        QR
                      </button>
                      <Link href={`${base}/billing?player=${p.id}`} className="ao-btn ao-btn--sm">
                        {t('Billing', 'الفواتير')}
                      </Link>
                      {due > 0 && (
                        <a
                          href={buildWhatsAppReminderUrl({
                            locale,
                            playerName: p.display_name,
                            amountMinor: due,
                            paymentSettings: deskCtx?.paymentSettings,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ao-btn ao-btn--sm"
                        >
                          {t('WhatsApp', 'واتساب')}
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            );
          })()}

          {more && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void load(true)}>
                {t('Load more players', 'تحميل المزيد من اللاعبين')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* ALL-IN-ONE 4-TAB PLAYER COMMAND PANEL */}
      <OwnerDrawer
        open={Boolean(selected)}
        onClose={() => { setSelectedId(null); setIssuedQrCode(null); }}
        eyebrow={t('Player command panel', 'لوحة إدارة اللاعب')}
        title={selected?.display_name ?? ''}
        subtitle={selected ? `${selected.branch_name}${selected.academy_member_number ? ` · #${selected.academy_member_number}` : ''}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
      >
        {selected && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="ao-tabs" role="tablist">
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'profile'} onClick={() => setInspectorTab('profile')}>
                {t('Profile', 'الملف')}
              </button>
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'guardians'} onClick={() => setInspectorTab('guardians')}>
                {t('Guardians', 'أولياء الأمور')} ({guardians.length})
              </button>
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'qr'} onClick={() => setInspectorTab('qr')}>
                {t('QR Card', 'بطاقة QR')}
              </button>
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'billing'} onClick={() => setInspectorTab('billing')}>
                {t('Billing', 'الفواتير')}
              </button>
            </div>

            {inspectorTab === 'profile' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                {privateProfiles && (
                  <div className="ao-kv" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {photoUrl ? (
                        <img src={photoUrl} alt={selected.display_name} style={{ width: 52, height: 52, borderRadius: 14, objectFit: 'cover', border: '1px solid var(--ao-border)' }} />
                      ) : (
                        <span className="ao-avatar ao-avatar--indigo" style={{ width: 52, height: 52, fontSize: 16 }} aria-hidden="true">
                          {selected.display_name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'PL'}
                        </span>
                      )}
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{t('Member photo', 'صورة العضو')}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{t('JPEG, PNG or WebP · max 512 KB', 'JPEG أو PNG أو WebP · حد أقصى 512 ك.ب')}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <label className="ao-btn ao-btn--sm" style={{ cursor: busy ? 'not-allowed' : 'pointer' }}>
                        {photoUrl ? t('Replace photo', 'تغيير الصورة') : t('Upload photo', 'رفع صورة')}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={busy}
                          style={{ display: 'none' }}
                          onChange={e => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void uploadOrRemovePhoto(selected, f);
                          }}
                        />
                      </label>
                      {photoUrl && (
                        <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" disabled={busy} onClick={() => void uploadOrRemovePhoto(selected, null)}>
                          {t('Remove', 'حذف')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="ao-kv-grid">
                  <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{(profileRecord?.archived ?? selected.archived) ? t('Archived', 'مؤرشف') : t('Active', 'نشط')}</div></div>
                  <div className="ao-kv"><div className="ao-kv-k">{t('Member #', 'رقم العضو')}</div><div className="ao-kv-v"><bdi>{profileRecord?.academy_member_number ?? selected.academy_member_number ?? '—'}</bdi></div></div>
                  <div className="ao-kv"><div className="ao-kv-k">{t('Alternate name', 'الاسم البديل')}</div><div className="ao-kv-v"><bdi>{profileRecord?.alternate_name || selected.alternate_name || '—'}</bdi></div></div>
                  <div className="ao-kv"><div className="ao-kv-k">{t('Contact', 'التواصل')}</div><div className="ao-kv-v"><bdi>{profileRecord?.contact_email || selected.contact_email || '—'}</bdi></div></div>
                </div>
                {detailLoading ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div className="ao-skel" style={{ height: 48 }} />
                    <div className="ao-skel" style={{ height: 48 }} />
                  </div>
                ) : (
                  <>
                    {/* Age, Gender, Sport & Skill Level (always available for group filtering) */}
                    <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                      <div className="ao-kv-k">{t('Age, Gender & Sport Group', 'العمر والفئة والرياضة')}</div>
                      <div className="ao-kv-grid">
                        <label className="ao-field">
                          <span>{t('Date of birth', 'تاريخ الميلاد')}</span>
                          <input
                            className="ao-input"
                            type="date"
                            value={demoForm.date_of_birth}
                            onChange={e => setDemoForm(f => ({ ...f, date_of_birth: e.target.value }))}
                          />
                        </label>
                        <label className="ao-field">
                          <span>{t('Gender', 'النوع')}</span>
                          <select
                            className="ao-select"
                            value={demoForm.gender}
                            onChange={e => setDemoForm(f => ({ ...f, gender: e.target.value as '' | 'male' | 'female' }))}
                          >
                            <option value="">{t('Not set', 'غير محدد')}</option>
                            <option value="male">{t('Boy / Male', 'بنين / ذكر')}</option>
                            <option value="female">{t('Girl / Female', 'بنات / أنثى')}</option>
                          </select>
                        </label>
                      </div>
                      <div className="ao-kv-grid">
                        <label className="ao-field">
                          <span>{t('Primary sport', 'الرياضة الأساسية')}</span>
                          <select
                            className="ao-select"
                            value={demoForm.sport_id}
                            onChange={e => setDemoForm(f => ({ ...f, sport_id: e.target.value }))}
                          >
                            <option value="">{t('Not set', 'غير محدد')}</option>
                            {sports.map(sp => (
                              <option key={sp.id} value={sp.id}>{ar ? sp.label_ar : sp.label_en}</option>
                            ))}
                          </select>
                        </label>
                        <label className="ao-field">
                          <span>{t('Skill level', 'المستوى')}</span>
                          <select
                            className="ao-select"
                            value={demoForm.skill_level}
                            onChange={e => setDemoForm(f => ({ ...f, skill_level: e.target.value as typeof demoForm.skill_level }))}
                          >
                            <option value="">{t('Not set', 'غير محدد')}</option>
                            <option value="beginner">{t('Beginner', 'مبتدئ')}</option>
                            <option value="intermediate">{t('Intermediate', 'متوسط')}</option>
                            <option value="advanced">{t('Advanced', 'متقدم')}</option>
                            <option value="competitive">{t('Competitive', 'تنافسي')}</option>
                          </select>
                        </label>
                      </div>
                      <div>
                        <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={demoSaving} onClick={() => void saveDemographics(selected)}>
                          {demoSaving ? t('Saving…', 'جارٍ الحفظ…') : t('Save age, gender & sport', 'حفظ العمر والفئة والرياضة')}
                        </button>
                      </div>
                    </div>

                    {/* Edit Player Names */}
                    {(nameCorrections || Boolean(profileRecord?.version ?? selected.version)) && (
                      <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                        <div className="ao-kv-k">{t('Edit player names', 'تعديل أسماء اللاعب')}</div>
                        <input className="ao-input" value={editName} maxLength={160} onChange={e => setEditName(e.target.value)} placeholder={t('Display name', 'الاسم المعروض')} />
                        <input className="ao-input" value={editAltName} maxLength={160} onChange={e => setEditAltName(e.target.value)} placeholder={t('Alternate / Arabic name (optional)', 'الاسم البديل (اختياري)')} />
                        <div>
                          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !editName.trim() || !(profileRecord?.version ?? selected.version)} onClick={() => void saveNames(selected)}>
                            {t('Save name', 'حفظ الاسم')}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Edit Private Profile Details */}
                    {(privateProfiles || privateDetails !== null) && (
                      <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                        <div className="ao-kv-k">{t('Personal & emergency details', 'البيانات الشخصية والطوارئ')}</div>
                        {lifecycleTrial && (
                          <div className="ao-kv-grid">
                            <label className="ao-field">
                              <span>{t('Phone', 'الهاتف')}</span>
                              <input className="ao-input" maxLength={40} value={privForm.primaryPhone} onChange={e => setPrivForm(f => ({ ...f, primaryPhone: e.target.value }))} />
                            </label>
                            <label className="ao-field">
                              <span>{t('Date of birth', 'تاريخ الميلاد')}</span>
                              <input className="ao-input" type="date" value={privForm.dateOfBirth} onChange={e => setPrivForm(f => ({ ...f, dateOfBirth: e.target.value }))} />
                            </label>
                          </div>
                        )}
                        <div className="ao-kv-grid">
                          <label className="ao-field">
                            <span>{t('School', 'المدرسة')}</span>
                            <input className="ao-input" maxLength={160} value={privForm.schoolName} onChange={e => setPrivForm(f => ({ ...f, schoolName: e.target.value }))} />
                          </label>
                          <label className="ao-field">
                            <span>{t('Academy / legacy ID', 'الرقم المرجعي')}</span>
                            <input className="ao-input" maxLength={80} value={privForm.legacyId} onChange={e => setPrivForm(f => ({ ...f, legacyId: e.target.value }))} />
                          </label>
                        </div>
                        {lifecycleTrial && (
                          <div className="ao-kv-grid">
                            <label className="ao-field">
                              <span>{t('Emergency contact', 'جهة الطوارئ')}</span>
                              <input className="ao-input" maxLength={160} value={privForm.emergencyName} onChange={e => setPrivForm(f => ({ ...f, emergencyName: e.target.value }))} />
                            </label>
                            <label className="ao-field">
                              <span>{t('Emergency phone', 'هاتف الطوارئ')}</span>
                              <input className="ao-input" maxLength={40} value={privForm.emergencyPhone} onChange={e => setPrivForm(f => ({ ...f, emergencyPhone: e.target.value }))} />
                            </label>
                          </div>
                        )}
                        <label className="ao-field">
                          <span>{t('Address', 'العنوان')}</span>
                          <input className="ao-input" maxLength={300} value={privForm.address} onChange={e => setPrivForm(f => ({ ...f, address: e.target.value }))} />
                        </label>
                        <div className="ao-field">
                          <span>{t('National ID', 'الرقم القومي')}</span>
                          {nationalIdPresent && !nationalIdRevealed ? (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                              <span style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>{t('Saved (masked for privacy)', 'محفوظ (مخفي للخصوصية)')}</span>
                              <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void revealNationalId(selected)}>
                                {t('Reveal / edit', 'إظهار / تعديل')}
                              </button>
                            </div>
                          ) : (
                            <input className="ao-input" maxLength={80} placeholder={t('Enter national ID (optional)…', 'أدخل الرقم القومي (اختياري)…')} value={privForm.nationalId} onChange={e => setPrivForm(f => ({ ...f, nationalId: e.target.value }))} />
                          )}
                        </div>
                        <label className="ao-field">
                          <span>{t('Medical notes', 'ملاحظات طبية')}</span>
                          <textarea className="ao-input" rows={2} maxLength={500} value={privForm.medicalNotes} onChange={e => setPrivForm(f => ({ ...f, medicalNotes: e.target.value }))} />
                        </label>
                        <div>
                          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void savePrivateDetails(selected)}>
                            {t('Save profile details', 'حفظ بيانات الملف')}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Activate / Archive Player */}
                    {Boolean(profileRecord?.version ?? selected.version) && (
                      <div className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div>
                          <div className="ao-kv-k">{t('Membership status', 'حالة العضوية')}</div>
                          <div style={{ fontSize: 12, color: 'var(--ao-muted)', marginTop: 2 }}>
                            {(profileRecord?.archived ?? selected.archived)
                              ? t('This player is archived. Restore to make them active again.', 'هذا اللاعب مؤرشف. استعده لتفعيله مجدداً.')
                              : t('Archive this player to pause enrollment without deleting history.', 'أرشف هذا اللاعب لإيقاف التسجيل دون حذف السجل.')}
                          </div>
                        </div>
                        <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void toggleArchive(selected)}>
                          {(profileRecord?.archived ?? selected.archived) ? t('Restore / Activate', 'تفعيل واستعادة') : t('Archive player', 'أرشفة اللاعب')}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : inspectorTab === 'guardians' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                    {t('Training & progress visibility is granted per child.', 'تُمنح صلاحيات عرض التدريب والتطور لكل طفل على حدة.')}
                  </span>
                  <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={() => setInviteOpen(v => !v)}>
                    {inviteOpen ? t('Cancel', 'إلغاء') : t('+ Invite guardian', '+ دعوة ولي أمر')}
                  </button>
                </div>

                {inviteOpen && (
                  <form onSubmit={e => void inviteGuardian(e)} className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                    <div className="ao-kv-k">{t('Invite guardian by email', 'دعوة ولي أمر بالبريد الإلكتروني')}</div>
                    <input
                      className="ao-input"
                      type="email"
                      required
                      maxLength={254}
                      placeholder="guardian@example.invalid"
                      value={inviteEmail}
                      onChange={e => setInviteEmail(e.target.value)}
                    />
                    <button type="submit" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !inviteEmail.trim()}>
                      {busy ? <><span className="ao-spin" /> {t('Sending…', 'جارٍ الإرسال…')}</> : t('Send guardian invitation', 'إرسال الدعوة')}
                    </button>
                  </form>
                )}

                {detailLoading ? (
                  <div className="ao-skel" style={{ height: 64 }} />
                ) : guardians.length === 0 ? (
                  <div className="ao-empty" style={{ padding: 14 }}>
                    {t('No guardians linked to this player yet.', 'لا يوجد أولياء أمور مرتبطون بهذا اللاعب بعد.')}
                  </div>
                ) : (
                  guardians.map(g => {
                    const ed = visEdits[g.id] ?? { training: Boolean(g.training_enabled), dev: Boolean(g.development_enabled) };
                    const active = g.state === 'active' || g.state === 'accepted';
                    const pending = g.state === 'pending' || g.state === 'invited';
                    return (
                      <div key={g.id} className="ao-kv" style={{ display: 'grid', gap: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: 13 }}><bdi>{g.recipient}</bdi></strong>
                          <span className={`ao-pill ${active ? 'ao-pill--ok' : pending ? 'ao-pill--warn' : 'ao-pill--neutral'}`}>{g.state}</span>
                        </div>

                        {g.link_id && active && (
                          <div style={{ display: 'grid', gap: 6, paddingTop: 6, borderTop: '1px solid var(--ao-border)' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                              <input
                                type="checkbox"
                                checked={ed.training}
                                onChange={e => setVisEdits(prev => ({ ...prev, [g.id]: { ...ed, training: e.target.checked } }))}
                              />
                              {t('Show training schedule & attendance', 'عرض جدول التدريب والحضور')}
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                              <input
                                type="checkbox"
                                checked={ed.dev}
                                onChange={e => setVisEdits(prev => ({ ...prev, [g.id]: { ...ed, dev: e.target.checked } }))}
                              />
                              {t('Show development & progress notes', 'عرض ملاحظات التطور والأداء')}
                            </label>
                            <div>
                              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void saveGuardianVisibility(g)}>
                                {t('Save visibility', 'حفظ الصلاحيات')}
                              </button>
                            </div>
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {pending && (
                            <>
                              <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void runGuardianLifecycle('retry', g)}>
                                {t('Resend invite', 'إعادة الإرسال')}
                              </button>
                              <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => { setEndReasonFor({ id: g.id, kind: 'revoke' }); setEndReason(''); }}>
                                {t('Revoke', 'إلغاء الدعوة')}
                              </button>
                            </>
                          )}
                          {active && (
                            <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => { setEndReasonFor({ id: g.id, kind: 'end' }); setEndReason(''); }}>
                              {t('End access', 'إنهاء الوصول')}
                            </button>
                          )}
                        </div>

                        {endReasonFor?.id === g.id && (
                          <div style={{ display: 'grid', gap: 6, paddingTop: 6, borderTop: '1px solid var(--ao-border)' }}>
                            <input
                              className="ao-input"
                              placeholder={t('Reason (required)…', 'السبب (مطلوب)…')}
                              value={endReason}
                              onChange={e => setEndReason(e.target.value)}
                            />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="ao-btn ao-btn--primary ao-btn--sm"
                                disabled={busy || !endReason.trim()}
                                onClick={() => void runGuardianLifecycle(endReasonFor.kind, g)}
                              >
                                {t('Confirm', 'تأكيد')}
                              </button>
                              <button type="button" className="ao-btn ao-btn--sm" onClick={() => setEndReasonFor(null)}>
                                {t('Cancel', 'إلغاء')}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : inspectorTab === 'qr' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                {detailLoading && !qrCard ? (
                  <div className="ao-skel" style={{ height: 120 }} />
                ) : (
                  <>
                    <div className="ao-kv-grid">
                      <div className="ao-kv">
                        <div className="ao-kv-k">{t('QR Card Status', 'حالة بطاقة QR')}</div>
                        <div className="ao-kv-v">{qrCard?.active ? t('Active', 'نشطة') : t('Not issued', 'غير صادرة')}</div>
                      </div>
                      <div className="ao-kv">
                        <div className="ao-kv-k">{t('Version', 'الإصدار')}</div>
                        <div className="ao-kv-v"><bdi>v{qrCard?.version ?? 0}</bdi></div>
                      </div>
                    </div>

                    {issuedQrCode && (
                      <div className="ao-kv">
                        <QrPrintCard
                          code={issuedQrCode}
                          name={selected.display_name}
                          branch={selected.branch_name}
                          arabic={ar}
                        />
                      </div>
                    )}

                    {qrCard?.active && !issuedQrCode && (
                      <div className="ao-kv" style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                        {t('An active QR card is already issued. For security, issued codes are shown only once at creation. If the player lost their card, click Replace to issue a fresh scannable QR.', 'توجد بطاقة QR نشطة بالفعل. لأسباب أمنية يُعرض الرمز مرة واحدة عند الإصدار. عند فقدان البطاقة اضغط استبدال لإصدار بطاقة جديدة قابلة للطباعة.')}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {!qrCard?.active ? (
                        <button type="button" className="ao-btn ao-btn--primary" disabled={busy || !qrCard} onClick={() => void changePlayerCard('issue')}>
                          {busy ? <><span className="ao-spin" /> {t('Issuing…', 'جارٍ الإصدار…')}</> : t('Issue QR card', 'إصدار بطاقة QR')}
                        </button>
                      ) : (
                        <>
                          <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void changePlayerCard('replace')}>
                            {t('Replace QR card', 'استبدال البطاقة')}
                          </button>
                          <button type="button" className="ao-btn" disabled={busy} onClick={() => void changePlayerCard('revoke')}>
                            {t('Revoke card', 'إلغاء البطاقة')}
                          </button>
                        </>
                      )}
                      <Link href={`${base}/players/${selected.id}/card`} className="ao-btn ao-btn--sm">
                        {t('Full print view ↗', 'عرض الطباعة الكامل ↗')}
                      </Link>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                  <div className="ao-kv-k">{t('Player billing', 'فواتير اللاعب')}</div>
                  {billing && typeof billing.due_minor === 'number' ? (
                    <>
                      <strong style={{fontSize:22}}><bdi>{(billing.due_minor / 100).toFixed(2)}</bdi> {t('EGP due','ج.م مستحق')}</strong>
                      <span>{billing.active_plan_name || t('No active plan','لا توجد خطة نشطة')}</span>
                      {held && <strong>{t('Training on hold','التدريب معلّق')}</strong>}
                      <small>{t('Guardian access and permission to pay are managed separately.', 'صلاحية الدفع مستقلة عن متابعة التدريب.')}</small>
                    </>
                  ) : <span>{t('Open the account to check the balance.', 'افتح الحساب لمعرفة الرصيد.')}</span>}
                  <div>
                    <Link href={`${base}/players?view=records&player=${selected.id}`} className="ao-btn ao-btn--sm">
                      {t('Full player record', 'سجل اللاعب الكامل')}
                    </Link>
                    <Link href={`${base}/billing?player=${selected.id}`} className="ao-btn ao-btn--primary ao-btn--sm">
                      {t('Open Family billing →', 'فتح فواتير الأسرة ←')}
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </OwnerDrawer>

      {/* RIGHT DRAWER: 2-STEP REGISTER PLAYER WITH DUPLICATE CHECK */}
      <OwnerDrawer
        open={createOpen}
        dirty={!busy && Boolean(newName || newAltName || newContact || confirmDifferent)}
        onClose={() => { if (!busy) setCreateOpen(false); }}
        eyebrow={createStep === 1 ? t('Step 1 of 2 · Player details', 'الخطوة 1 من 2 · بيانات اللاعب') : t('Step 2 of 2 · Duplicate review', 'الخطوة 2 من 2 · مراجعة التكرار')}
        title={t('Register player', 'تسجيل لاعب')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          createStep === 1 ? (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" onClick={() => setCreateOpen(false)}>{t('Cancel', 'إلغاء')}</button>
              <button type="submit" form="ao-register-player-form" className="ao-btn ao-btn--primary" disabled={busy}>
                {t('Check & continue →', 'تحقق ومتابعة ←')}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ao-btn" disabled={busy} onClick={() => setCreateStep(1)}>{t('← Edit', '→ تعديل')}</button>
              <button
                type="button"
                className="ao-btn ao-btn--primary"
                disabled={busy || (candidates.length > 0 && !confirmDifferent)}
                onClick={() => void submitCreate()}
              >
                {t('Confirm registration', 'تأكيد التسجيل')}
              </button>
            </div>
          )
        }
      >
        {createStep === 1 ? (
          <form id="ao-register-player-form" onSubmit={e => void checkCandidates(e)} style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Player full name', 'اسم اللاعب الكامل')}
              <input className="ao-input" required maxLength={160} value={newName} onChange={e => setNewName(e.target.value)} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Alternate / Arabic name (optional)', 'الاسم البديل (اختياري)')}
              <input className="ao-input" maxLength={160} value={newAltName} onChange={e => setNewAltName(e.target.value)} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 600 }}>
              {t('Synthetic contact email (optional, @example.invalid)', 'البريد الاختباري (اختياري)')}
              <input className="ao-input" type="email" maxLength={254} value={newContact} onChange={e => setNewContact(e.target.value)} placeholder="player@example.invalid" />
            </label>
          </form>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Name', 'الاسم')}</div><div className="ao-kv-v"><bdi>{newName.trim()}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Branch', 'الفرع')}</div><div className="ao-kv-v">{meta?.branch_name ?? '—'}</div></div>
            </div>
            {candidates.length > 0 && (
              <div className="ao-alert" style={{ display: 'grid', gap: 8 }}>
                <strong>{t('Possible existing matches found', 'تم العثور على أسماء مشابهة')}</strong>
                {candidates.map(c => (
                  <div key={c.id} style={{ fontSize: 12 }}><bdi>{c.display_name}</bdi> · {c.branch_name}</div>
                ))}
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                  <input type="checkbox" checked={confirmDifferent} onChange={e => setConfirmDifferent(e.target.checked)} />
                  {t('Confirm this is a different person', 'أؤكد أن هذا شخص مختلف')}
                </label>
              </div>
            )}
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
