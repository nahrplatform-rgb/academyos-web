'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import OwnerDrawer from './OwnerDrawer';

type PlayerRow = {
  id: string;
  display_name: string;
  version?: number;
  archived?: boolean;
  branch_name: string;
  contact_email?: string;
  alternate_name?: string;
  academy_member_number?: string;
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
};

type Props = {
  locale: string;
  academy: string;
  initialPlayer?: string;
  privateProfiles?: boolean;
  lifecycleTrial?: boolean;
  nameCorrections?: boolean;
};

async function peopleApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/people', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PlayerRow[]>([]);
  const [meta, setMeta] = useState<{ academy_name: string; branch_id: string; branch_name: string; revision: number } | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(initialPlayer ?? null);
  const [inspectorTab, setInspectorTab] = useState<'overview' | 'guardians' | 'actions'>('overview');
  const [editName, setEditName] = useState('');
  const [editAltName, setEditAltName] = useState('');
  const [privateDetails, setPrivateDetails] = useState<PrivateProfile | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [guardians, setGuardians] = useState<LinkedGuardian[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Register drawer (2-step with duplicate candidate check)
  const [createOpen, setCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [newName, setNewName] = useState('');
  const [newAltName, setNewAltName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [candidates, setCandidates] = useState<PlayerRow[]>([]);
  const [confirmDifferent, setConfirmDifferent] = useState(false);

  const [pendingOp, setPendingOp] = useState<string | null>(null);

  const load = useCallback(async (append = false, searchOverride?: string, modeOverride?: 'active' | 'archived', forceFresh = false) => {
    const activeMode = modeOverride ?? listMode;
    const activeQuery = (searchOverride ?? query).trim();
    if (activeQuery.length === 1) return; // server validator rejects 1-char NFKC query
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
      if (data.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: data.academy_name }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [items, listMode, query, readOwner]);

  const inspectPlayer = useCallback(async (p: PlayerRow) => {
    setSelectedId(p.id);
    setInspectorTab('overview');
    setEditName(p.display_name);
    setEditAltName(p.alternate_name ?? '');
    setPrivateDetails(null);
    setPhotoUrl(null);
    setGuardians([]);
    setDetailLoading(true);
    try {
      const ac = new AbortController();
      const [privRes, photoRes, guardRes] = await Promise.allSettled([
        privateProfiles
          ? peopleApi<{ fields?: PrivateProfile } & PrivateProfile>({
              action: lifecycleTrial ? 'extendedPrivateProfile' : 'privateProfile',
              academy,
              player: p.id,
            })
          : Promise.resolve(null),
        privateProfiles
          ? peopleApi<{ image?: string | null; photo_base64?: string | null }>({
              action: 'privatePhoto',
              academy,
              player: p.id,
            })
          : Promise.resolve(null),
        readOwner.read<{ items?: LinkedGuardian[] }>(
          'owner',
          '/api/guardians',
          { action: 'owner-list', player: p.id },
          ac.signal,
        ),
      ]);
      if (privRes.status === 'fulfilled' && privRes.value) {
        setPrivateDetails((privRes.value.fields ?? privRes.value) as PrivateProfile);
      }
      if (photoRes.status === 'fulfilled' && photoRes.value) {
        const img = photoRes.value.image ?? photoRes.value.photo_base64 ?? null;
        if (img) setPhotoUrl(img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`);
      }
      if (guardRes.status === 'fulfilled' && Array.isArray(guardRes.value?.items)) {
        setGuardians(guardRes.value.items);
      }
    } finally {
      setDetailLoading(false);
    }
  }, [academy, lifecycleTrial, privateProfiles, readOwner]);

  useEffect(() => {
    void load(false, '', listMode);
    try {
      const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
      if (raw && typeof raw.op === 'string') setPendingOp(raw.op);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, listMode]);

  const reconcile = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      await peopleApi({ action: 'reconcile', academy, op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تم التحقق من العملية الأصلية.'), 'success');
      await load(false);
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
      const res = await peopleApi<{ items?: PlayerRow[] }>({ action: 'candidates', academy, name: newName.trim() });
      setCandidates(Array.isArray(res.items) ? res.items : []);
      setConfirmDifferent(false);
      setCreateStep(2);
    } catch {
      setCandidates([]);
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
      await peopleApi({
        action: 'create',
        academy,
        branch: meta.branch_id,
        op,
        name: newName.trim(),
        alternateName: newAltName.trim(),
        contact: newContact.trim().toLowerCase(),
        revision: meta.revision,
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
      await load(false);
    } catch {
      showToast(t('Registration did not confirm — check original operation.', 'لم يتأكد التسجيل — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleArchive = async (player: PlayerRow) => {
    if (!player.version) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await peopleApi({
        action: 'setArchived',
        academy,
        player: player.id,
        op,
        version: player.version,
        archived: !player.archived,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setSelectedId(null);
      showToast(player.archived ? t('Player restored.', 'تمت استعادة اللاعب.') : t('Player archived.', 'تمت أرشفة اللاعب.'), 'success');
      await load(false);
    } catch {
      showToast(t('Could not confirm archive change — check original operation.', 'تعذر تأكيد التغيير — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveNames = async (player: PlayerRow) => {
    if (!player.version || !meta || !editName.trim()) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await peopleApi({
        action: 'correctNames',
        academy,
        player: player.id,
        op,
        version: player.version,
        name: editName.trim(),
        alternateName: editAltName.trim(),
        revision: meta.revision,
        different: true,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Player name updated.', 'تم تحديث اسم اللاعب.'), 'success');
      await load(false);
    } catch {
      showToast(t('Name update did not confirm — check original operation.', 'لم يتأكد التحديث — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const selected = selectedId ? items.find(p => p.id === selectedId) ?? null : null;

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{meta?.branch_name ?? t('Academy roster', 'سجل الأكاديمية')}</span>
          <h1 className="ao-title">{t('Players', 'اللاعبون')}</h1>
          <p className="ao-subtitle">
            {t('Search players, inspect profiles, manage guardian visibility and register new members.', 'ابحث في اللاعبين، افحص الملفات، أدِر صلاحيات أولياء الأمور وسجّل أعضاء جدد.')}
          </p>
        </div>
        <div className="ao-actions">
          <button type="button" className="ao-btn" disabled={loading} onClick={() => void load(false)}>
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
          {error !== 'denied' && <button type="button" className="ao-btn ao-btn--sm" onClick={() => void load(false)}>{t('Try again', 'حاول مجدداً')}</button>}
        </div>
      )}

      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Loaded players', 'اللاعبون المحمّلون')}</span>
          <div className="ao-kpi-val"><bdi>{items.length}</bdi></div>
          <span className="ao-kpi-sub">{listMode === 'active' ? t('Active roster', 'القائمة النشطة') : t('Archived roster', 'القائمة المؤرشفة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Branch', 'الفرع')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.15rem' }}>{meta?.branch_name ?? '—'}</div>
          <span className="ao-kpi-sub">{meta?.academy_name ?? '—'}</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading players…', 'جارٍ تحميل اللاعبين…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar">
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
            <form
              style={{ display: 'flex', gap: 6 }}
              onSubmit={e => { e.preventDefault(); void load(false, query); }}
            >
              <input
                type="search"
                className="ao-input"
                style={{ width: 230 }}
                placeholder={t('Search name (2+ chars)…', 'بحث بالاسم (حرفان أو أكثر)…')}
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
              <button type="submit" className="ao-btn ao-btn--sm" disabled={query.trim().length === 1}>
                {t('Search', 'بحث')}
              </button>
            </form>
          </div>

          {items.length === 0 ? (
            <div className="ao-empty">{t('No players found in this list.', 'لا يوجد لاعبون في هذه القائمة.')}</div>
          ) : (
            <div className="ao-list">
              {items.map((p, idx) => {
                const initials = p.display_name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'PL';
                const tones = ['sky', 'indigo', 'emerald', 'amber', 'violet'] as const;
                return (
                <button
                  key={p.id}
                  type="button"
                  className="ao-row"
                  onClick={() => void inspectPlayer(p)}
                >
                  <div className="ao-row-left">
                    <span className={`ao-avatar ao-avatar--${tones[idx % tones.length]}`} aria-hidden="true">{initials}</span>
                    <div>
                      <div className="ao-row-title">
                        <bdi>{p.display_name}</bdi>
                        {p.alternate_name ? <span style={{ color: 'var(--ao-muted)', fontWeight: 400 }}> · <bdi>{p.alternate_name}</bdi></span> : null}
                      </div>
                      <div className="ao-row-sub">
                        {p.branch_name}
                        {p.academy_member_number ? <> · #<bdi>{p.academy_member_number}</bdi></> : null}
                        {p.contact_email ? <> · <bdi>{p.contact_email}</bdi></> : null}
                      </div>
                    </div>
                  </div>
                  <span className={`ao-pill ao-pill--${p.archived ? 'neutral' : 'ok'}`}>
                    {p.archived ? t('Archived', 'مؤرشف') : t('Active', 'نشط')}
                  </span>
                </button>
                );
              })}
            </div>
          )}

          {more && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void load(true)}>
                {t('Load more players', 'تحميل المزيد من اللاعبين')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* RIGHT DRAWER: PLAYER INSPECTOR */}
      <OwnerDrawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        eyebrow={t('Player inspector', 'معاينة اللاعب')}
        title={selected?.display_name ?? ''}
        subtitle={selected ? `${selected.branch_name}${selected.academy_member_number ? ` · #${selected.academy_member_number}` : ''}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={selected ? (
          <>
            <Link href={`${base}/players/${selected.id}/guardians`} className="ao-btn ao-btn--primary" style={{ width: '100%' }}>
              {t('Manage guardians & visibility →', 'إدارة أولياء الأمور والصلاحيات ←')}
            </Link>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Link href={`${base}/players/${selected.id}`} className="ao-btn">{t('Full profile', 'الملف الكامل')}</Link>
              <Link href={`${base}/players/${selected.id}/card`} className="ao-btn">{t('Member card', 'بطاقة العضو')}</Link>
            </div>
          </>
        ) : undefined}
      >
        {selected && (
          <>
            <div className="ao-tabs" role="tablist">
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'overview'} onClick={() => setInspectorTab('overview')}>
                {t('Profile', 'الملف')}
              </button>
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'guardians'} onClick={() => setInspectorTab('guardians')}>
                {t('Guardians', 'أولياء الأمور')} ({guardians.length})
              </button>
              <button type="button" role="tab" className="ao-tab" aria-selected={inspectorTab === 'actions'} onClick={() => setInspectorTab('actions')}>
                {t('Actions', 'إجراءات')}
              </button>
            </div>

            {inspectorTab === 'overview' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                {photoUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img src={photoUrl} alt={selected.display_name} style={{ width: 56, height: 56, borderRadius: 14, objectFit: 'cover', border: '1px solid var(--ao-border)' }} />
                    <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>{t('Verified academy member photo', 'صورة العضو المعتمدة')}</div>
                  </div>
                )}
                <div className="ao-kv-grid">
                  <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{selected.archived ? t('Archived', 'مؤرشف') : t('Active', 'نشط')}</div></div>
                  <div className="ao-kv"><div className="ao-kv-k">{t('Member #', 'رقم العضو')}</div><div className="ao-kv-v"><bdi>{selected.academy_member_number ?? '—'}</bdi></div></div>
                  <div className="ao-kv"><div className="ao-kv-k">{t('Alternate name', 'الاسم البديل')}</div><div className="ao-kv-v"><bdi>{selected.alternate_name || '—'}</bdi></div></div>
                  <div className="ao-kv"><div className="ao-kv-k">{t('Contact', 'التواصل')}</div><div className="ao-kv-v"><bdi>{selected.contact_email || '—'}</bdi></div></div>
                </div>
                {detailLoading ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div className="ao-skel" style={{ height: 48 }} />
                    <div className="ao-skel" style={{ height: 48 }} />
                  </div>
                ) : privateDetails && (
                  <div className="ao-kv-grid">
                    {privateDetails.dateOfBirth && <div className="ao-kv"><div className="ao-kv-k">{t('Date of birth', 'تاريخ الميلاد')}</div><div className="ao-kv-v"><bdi>{privateDetails.dateOfBirth}</bdi></div></div>}
                    {privateDetails.primaryPhone && <div className="ao-kv"><div className="ao-kv-k">{t('Phone', 'الهاتف')}</div><div className="ao-kv-v"><bdi>{privateDetails.primaryPhone}</bdi></div></div>}
                    {privateDetails.schoolName && <div className="ao-kv"><div className="ao-kv-k">{t('School', 'المدرسة')}</div><div className="ao-kv-v">{privateDetails.schoolName}</div></div>}
                    {privateDetails.emergencyName && <div className="ao-kv"><div className="ao-kv-k">{t('Emergency', 'الطوارئ')}</div><div className="ao-kv-v">{privateDetails.emergencyName}{privateDetails.emergencyPhone ? ` · ${privateDetails.emergencyPhone}` : ''}</div></div>}
                    {privateDetails.medicalNotes && <div className="ao-kv" style={{ gridColumn: '1 / -1' }}><div className="ao-kv-k">{t('Medical notes', 'ملاحظات طبية')}</div><div style={{ fontSize: 12.5, marginTop: 4 }}>{privateDetails.medicalNotes}</div></div>}
                  </div>
                )}
              </div>
            ) : inspectorTab === 'guardians' ? (
              <div style={{ display: 'grid', gap: 10 }}>
                {detailLoading ? (
                  <div className="ao-skel" style={{ height: 64 }} />
                ) : guardians.length === 0 ? (
                  <div className="ao-empty" style={{ padding: 14 }}>{t('No guardians linked to this player yet.', 'لا يوجد أولياء أمور مرتبطون بهذا اللاعب بعد.')}</div>
                ) : (
                  guardians.map(g => (
                    <div key={g.id} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}><bdi>{g.recipient}</bdi></div>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)', marginTop: 2 }}>
                          {t('Training', 'التدريب')}: {g.training_enabled ? t('On', 'مفعّل') : t('Off', 'متوقف')} · {t('Progress', 'التطور')}: {g.development_enabled ? t('On', 'مفعّل') : t('Off', 'متوقف')}
                        </div>
                      </div>
                      <span className={`ao-pill ${g.state === 'active' || g.state === 'accepted' ? 'ao-pill--ok' : 'ao-pill--warn'}`}>{g.state}</span>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {nameCorrections && selected.version && (
                  <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
                    <div className="ao-kv-k">{t('Correct player names', 'تصحيح أسماء اللاعب')}</div>
                    <input className="ao-input" value={editName} maxLength={160} onChange={e => setEditName(e.target.value)} placeholder={t('Display name', 'الاسم المعروض')} />
                    <input className="ao-input" value={editAltName} maxLength={160} onChange={e => setEditAltName(e.target.value)} placeholder={t('Alternate name (optional)', 'الاسم البديل (اختياري)')} />
                    <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !editName.trim()} onClick={() => void saveNames(selected)}>
                      {t('Save name correction', 'حفظ التصحيح')}
                    </button>
                  </div>
                )}
                {lifecycleTrial && selected.version && (
                  <button type="button" className="ao-btn" disabled={busy} onClick={() => void toggleArchive(selected)}>
                    {selected.archived ? t('Restore player to active roster', 'استعادة اللاعب للقائمة النشطة') : t('Archive player', 'أرشفة اللاعب')}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </OwnerDrawer>

      {/* RIGHT DRAWER: 2-STEP REGISTER PLAYER WITH DUPLICATE CHECK */}
      <OwnerDrawer
        open={createOpen}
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
