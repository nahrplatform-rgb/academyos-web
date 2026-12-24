'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Input } from './ui/controls';

type Translator = (english: string, arabic: string) => string;
type Read = <T>(fields: Record<string, unknown>) => Promise<T>;
type Command = (action: string, fields: Record<string, unknown>, scope?: string, operation?: string) => Promise<boolean>;
const exportScopes = ['players', 'guardians', 'attendance', 'schedules', 'billing', 'staff', 'notes', 'media_manifest'] as const;
type ExportScope = (typeof exportScopes)[number];
type RetentionInfo = {
  state: 'active' | 'read_only' | 'retention_window' | 'archived' | 'deleted' | string;
  readOnlyStartsOn: string | null;
  retentionStartsOn: string | null;
  archiveStartsOn: string | null;
  deleteEligibleOn: string | null;
  financialRetainUntil: string | null;
  updatedAt?: string | null;
};
type ExportJob = {
  id: string;
  scopes: ExportScope[];
  status: string;
  expiresAt: string;
  createdAt: string;
};
type ExportStatus = {
  allowedScopes: ExportScope[];
  retention: RetentionInfo;
  exports: ExportJob[];
};
type Context = {
  profile: { billingName: string; billingEmail: string };
  preferences: { billingReminders: boolean };
  revision: number;
  cancellation: { paidThrough: string | null; canCancel: boolean; cancelledAt: string | null; effectiveOn: string | null };
  usage: { players: number; branches: number; staff: number; storageBytes: number | null;
    storageLimitBytes: number | null; storageMeasuredOn: string | null };
};
type Draft = { billingName: string; billingEmail: string; billingReminders: boolean };
type PlanChange = {
  id: string; status: string; changeType: string; effectiveOn: string; acceptedAt: string | null;
  fromVersion: number; toVersion: number; currentPrice: number; newPrice: number;
  currentProgramLimit: number; newProgramLimit: number;
};
type Props = { academy: string; t: Translator; allowed: boolean; refresh: number; read: Read; command: Command };

const byteCount = (value: number | null) => value === null ? null : Math.max(0, value);
const displayBytes = (value: number) => `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)} MB`;
const profileDraft = (value: Context): Draft => ({ ...value.profile, billingReminders: value.preferences.billingReminders });
const sameDraft = (left: Draft, right: Draft) => left.billingName.trim() === right.billingName.trim() &&
  left.billingEmail.trim() === right.billingEmail.trim() && left.billingReminders === right.billingReminders;

export default function PlatformAcademyBillingSettings({ academy, t, allowed, refresh, read, command }: Props) {
  const [snapshot, setSnapshot] = useState<{ academy: string; value: Context } | null>(null);
  const snapshotRef = useRef<typeof snapshot>(null);
  const context = snapshot?.academy === academy ? snapshot.value : null;
  const [draft, setDraft] = useState<Draft>({ billingName: '', billingEmail: '', billingReminders: true });
  const draftRef = useRef(draft);
  const [needsReview, setNeedsReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showChanges, setShowChanges] = useState(false);
  const [changes, setChanges] = useState<{ academy: string; refresh: number; items: PlanChange[] } | null>(null);
  const [changesLoading, setChangesLoading] = useState(false);
  const [changesError, setChangesError] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [exportRefresh, setExportRefresh] = useState(0);
  const exportKey = `${academy}:${refresh}:${exportRefresh}`;
  const [exportSnapshot, setExportSnapshot] = useState<{ key: string; value?: ExportStatus }>({ key: '' });
  const [selectedScopes, setSelectedScopes] = useState<ExportScope[]>([...exportScopes]);
  const [requestingExport, setRequestingExport] = useState(false);
  const [downloadingExportId, setDownloadingExportId] = useState<string | null>(null);
  const [exportDownloadError, setExportDownloadError] = useState('');

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) { setLoading(true); setError(false); setConfirmCancel(false); } });
    void read<Context>({ action: 'owner_settings_context', academy }).then(value => {
      if (!active) return;
      if (!value || !Number.isSafeInteger(value.revision) || !value.profile || !value.preferences ||
          !value.cancellation || !value.usage) throw new Error('invalid_context');
      const previous = snapshotRef.current?.academy === academy ? snapshotRef.current.value : null;
      const incoming = profileDraft(value);
      if (!previous || sameDraft(draftRef.current, profileDraft(previous)) || sameDraft(draftRef.current, incoming)) {
        draftRef.current = incoming;
        setDraft(incoming);
        setNeedsReview(false);
      } else if (!sameDraft(profileDraft(previous), incoming)) {
        setNeedsReview(true);
      }
      const next = { academy, value };
      snapshotRef.current = next;
      setSnapshot(next);
    }).catch(() => { if (active) { setSnapshot(null); setError(true); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [academy, read, refresh, retry]);

  useEffect(() => {
    if (!showChanges) return;
    let active = true;
    queueMicrotask(() => { if (active) { setChanges(null); setChangesLoading(true); setChangesError(false); } });
    void read<{ academyId: string; requests: PlanChange[] }>({ action: 'plan_change_context', academy }).then(value => {
      if (!active) return;
      if (value?.academyId !== academy || !Array.isArray(value.requests)) throw new Error('invalid_context');
      setChanges({ academy, refresh, items: value.requests });
    }).catch(() => { if (active) { setChanges(null); setChangesError(true); } })
      .finally(() => { if (active) setChangesLoading(false); });
    return () => { active = false; };
  }, [academy, read, refresh, showChanges]);

  useEffect(() => {
    if (!showExport) return;
    let active = true;
    void read<ExportStatus>({ action: 'owner_export_status', academy }).then(
      value => {
        if (!active) return;
        if (!value || !value.retention || !Array.isArray(value.exports)) {
          setExportSnapshot({ key: exportKey });
          return;
        }
        setExportSnapshot({ key: exportKey, value });
      },
      () => { if (active) setExportSnapshot({ key: exportKey }); },
    );
    return () => { active = false; };
  }, [academy, exportKey, read, showExport]);

  function updateDraft(update: Partial<Draft>) {
    const next = { ...draftRef.current, ...update };
    draftRef.current = next;
    setDraft(next);
    if (context && sameDraft(next, profileDraft(context))) setNeedsReview(false);
  }

  async function save() {
    if (!context || !allowed || loading || saving || needsReview) return;
    setSaving(true);
    try {
      await command('owner_settings_save', {
        revision: context.revision,
        profile: { billingName: draft.billingName.trim(), billingEmail: draft.billingEmail.trim() },
        preferences: { billingReminders: draft.billingReminders },
      });
    } finally { setSaving(false); }
  }

  async function cancel() {
    if (!context || !allowed || loading || !context.cancellation.canCancel || saving) return;
    setSaving(true);
    try {
      if (await command('owner_cancel_renewal', { revision: context.revision })) setConfirmCancel(false);
    } finally { setSaving(false); }
  }

  async function requestExport() {
    if (!allowed || requestingExport || selectedScopes.length === 0) return;
    setRequestingExport(true);
    try {
      if (await command('owner_request_export', { scopes: selectedScopes }, academy, crypto.randomUUID())) {
        setExportRefresh(value => value + 1);
      }
    } finally { setRequestingExport(false); }
  }

  async function downloadExport(exportId: string) {
    if (!allowed || downloadingExportId !== null) return;
    setDownloadingExportId(exportId);
    setExportDownloadError('');
    try {
      const response = await fetch('/api/platform-commerce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          action: 'owner_download_export',
          academy,
          operation: crypto.randomUUID(),
          exportId,
        }),
      });
      if (!response.ok) {
        setExportDownloadError(t('Could not download the export file.', 'تعذر تنزيل ملف التصدير.'));
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `academy-export-${exportId}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
      setExportRefresh(value => value + 1);
    } catch {
      setExportDownloadError(t('Could not download the export file.', 'تعذر تنزيل ملف التصدير.'));
    } finally {
      setDownloadingExportId(null);
    }
  }

  function toggleScope(scope: ExportScope) {
    setSelectedScopes(current => current.includes(scope)
      ? current.filter(item => item !== scope)
      : [...current, scope]);
  }

  const usage = context?.usage;
  const storage = byteCount(usage?.storageBytes ?? null);
  const controlsDisabled = !allowed || loading || saving;
  const dirty = context ? !sameDraft(draft, profileDraft(context)) : false;
  const changeLabels: Record<string, string> = {
    pending: t('Awaiting your decision', 'بانتظار قرارك'), accepted: t('Accepted', 'مقبول'),
    declined: t('Declined', 'مرفوض'), cancelled: t('Cancelled', 'ملغى'),
  };
  const retentionLabels: Record<string, string> = {
    active: t('Active', 'نشط'),
    read_only: t('Read-only', 'للقراءة فقط'),
    retention_window: t('Retention window', 'فترة الاحتفاظ'),
    archived: t('Archived', 'مؤرشف'),
    deleted: t('Deleted', 'محذوف'),
  };
  const scopeLabels: Record<ExportScope, string> = {
    players: t('Players', 'اللاعبون'),
    guardians: t('Guardians', 'أولياء الأمور'),
    attendance: t('Attendance', 'الحضور'),
    schedules: t('Schedules', 'الجداول'),
    billing: t('Billing', 'الفوترة'),
    staff: t('Staff', 'الموظفون'),
    notes: t('Notes', 'الملاحظات'),
    media_manifest: t('Media manifest', 'بيان الوسائط'),
  };
  const exportStatusLabels: Record<string, string> = {
    queued: t('Queued', 'في الانتظار'),
    ready: t('Ready', 'جاهز'),
    expired: t('Expired', 'منتهي الصلاحية'),
    failed: t('Failed', 'تعذر التصدير'),
  };
  const exportData = exportSnapshot.key === exportKey ? exportSnapshot.value : undefined;

  return <section aria-labelledby="academy-billing-settings-title" className="apex-planning-card billing-profile">
    <div className="apex-studio-title">
      <span className="apex-role-badge">{t('Billing settings', 'إعدادات الفوترة')}</span>
      <h2 tabIndex={-1} id="academy-billing-settings-title" style={{ margin: 0 }}>{t('Billing profile and renewal', 'ملف الفوترة والتجديد')}</h2>
    </div>
    {loading && <p role="status">{t('Loading billing settings…', 'جارٍ تحميل إعدادات الفوترة…')}</p>}
    {error && <div role="alert" className="apex-recovery-panel">
      <p style={{ margin: 0 }}>{t('Could not load current billing settings. Retry before making changes.', 'تعذر تحميل إعدادات الفوترة الحالية. أعد المحاولة قبل إجراء أي تغييرات.')}</p>
      <Button onClick={() => setRetry(value => value + 1)}>{t('Retry billing settings', 'إعادة تحميل إعدادات الفوترة')}</Button>
    </div>}
    {context && <>
      <div className="profile-grid">
      <form className="apex-focus-card" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label>{t('Billing name', 'اسم الفوترة')} <Input required maxLength={120} autoComplete="organization"
          value={draft.billingName} disabled={controlsDisabled} onChange={event => updateDraft({ billingName: event.target.value })} /></label>
        <label>{t('Billing email', 'البريد الإلكتروني للفوترة')} <Input required type="email" maxLength={200}
          autoComplete="email" value={draft.billingEmail} disabled={controlsDisabled}
          onChange={event => updateDraft({ billingEmail: event.target.value })} /></label>
        <label className="reminder-choice"><input type="checkbox" aria-describedby="reminder-help" checked={draft.billingReminders} disabled={controlsDisabled}
          onChange={event => updateDraft({ billingReminders: event.target.checked })} /> {t('Receive non-critical billing reminders', 'تلقي تذكيرات الفوترة غير الأساسية')}</label>
        <p id="reminder-help" style={{ margin: 0, color: 'var(--muted)' }}>{t('Saving this preference does not confirm delivery or change critical notices.', 'حفظ هذا التفضيل لا يؤكد التسليم ولا يغيّر الإشعارات الأساسية.')}</p>
        {needsReview && <div role="alert" className="apex-recovery-panel">
          <p style={{ margin: 0 }}>{t('Billing settings changed elsewhere. Your edits are retained. Review the saved settings before choosing which details to keep.', 'تغيرت إعدادات الفوترة في مكان آخر. احتُفظ بتعديلاتك. راجع الإعدادات المحفوظة قبل اختيار البيانات التي تريد الاحتفاظ بها.')}</p>
          <p style={{ margin: 0 }}>{t('Saved billing name', 'اسم الفوترة المحفوظ')}: <bdi>{context.profile.billingName}</bdi></p>
          <p style={{ margin: 0 }}>{t('Saved billing email', 'بريد الفوترة المحفوظ')}: <bdi>{context.profile.billingEmail}</bdi></p>
          <p style={{ margin: 0 }}>{t('Saved reminders', 'التذكيرات المحفوظة')}: {context.preferences.billingReminders ? t('On', 'مفعّلة') : t('Off', 'متوقفة')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Button type="button" disabled={controlsDisabled} onClick={() => setNeedsReview(false)}>{t('Keep my edits', 'الاحتفاظ بتعديلاتي')}</Button>
            <Button type="button" disabled={controlsDisabled} onClick={() => { updateDraft(profileDraft(context)); setNeedsReview(false); }}>
              {t('Use saved settings', 'استخدام الإعدادات المحفوظة')}
            </Button>
          </div>
          <p style={{ margin: 0 }}>{t('Keeping your edits does not save them. Saving will replace the current billing settings with the values above.', 'الاحتفاظ بتعديلاتك لا يحفظها. سيستبدل الحفظ إعدادات الفوترة الحالية بالقيم الموضحة أعلاه.')}</p>
        </div>}
        {(!draft.billingName.trim() || !draft.billingEmail.trim()) && <p>{t('Enter a billing name and email to save.', 'أدخل اسم الفوترة والبريد الإلكتروني للحفظ.')}</p>}
        <Button type="submit" disabled={controlsDisabled || needsReview || !draft.billingName.trim() || !draft.billingEmail.trim() || !dirty}>
          {saving ? t('Saving…', 'جارٍ الحفظ…') : t('Save billing settings', 'حفظ إعدادات الفوترة')}
        </Button>
      </form>

      <div className="profile-facts">
      <section className="apex-plan-card" aria-labelledby="academy-usage-title">
        <h3 id="academy-usage-title">{t('Plan usage', 'استخدام الخطة')}</h3>
        <dl className="apex-kpi-strip" style={{ marginBlock: 0 }}>
          <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Players', 'اللاعبون')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}>{usage?.players ?? '—'}</dd></div>
          <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Branches', 'الفروع')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}>{usage?.branches ?? '—'}</dd></div>
          <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Staff', 'الموظفون')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}>{usage?.staff ?? '—'}</dd></div>
          <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Storage', 'التخزين')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}>{storage === null
            ? t('Measurement unavailable', 'بيانات القياس غير متاحة')
            : usage?.storageLimitBytes == null ? displayBytes(storage)
              : `${displayBytes(storage)} / ${displayBytes(usage.storageLimitBytes)}`}</dd></div>
        </dl>
        {usage?.storageMeasuredOn && <p>{t('Storage measured', 'تاريخ قياس التخزين')}: <bdi>{usage.storageMeasuredOn}</bdi></p>}
      </section>

      <section className="apex-settlement-card" aria-labelledby="academy-renewal-title">
        <h3 id="academy-renewal-title">{t('Renewal', 'التجديد')}</h3>
        {context.cancellation.cancelledAt
          ? <p role="status">{t('Renewal is cancelled. Access continues through', 'تم إلغاء التجديد. يستمر الوصول حتى')} <bdi>{context.cancellation.paidThrough ?? '—'}</bdi>.</p>
          : <p>{t('Paid through', 'مدفوع حتى')}: <bdi>{context.cancellation.paidThrough ?? '—'}</bdi></p>}
        {context.cancellation.cancelledAt && context.cancellation.effectiveOn && <p>{t('Cancellation effective on', 'تاريخ سريان الإلغاء')}: <bdi>{context.cancellation.effectiveOn}</bdi></p>}
        {context.cancellation.canCancel && !context.cancellation.cancelledAt && !confirmCancel && <>
          <p>{t('Cancel renewal to stop future invoices. Your paid access continues through the date above.', 'ألغِ التجديد لإيقاف الفواتير المستقبلية. يستمر وصولك المدفوع حتى التاريخ أعلاه.')}</p>
          <Button disabled={controlsDisabled} onClick={() => setConfirmCancel(true)}>{t('Cancel renewal', 'إلغاء التجديد')}</Button>
        </>}
        {confirmCancel && context.cancellation.canCancel && <div role="group" className="apex-recovery-panel" aria-label={t('Confirm renewal cancellation', 'تأكيد إلغاء التجديد')}>
          <p style={{ margin: 0 }}>{t('No further manual renewal invoice will be issued. Your paid access remains through', 'لن تصدر فواتير تجديد يدوية أخرى. يظل وصولك المدفوع سارياً حتى')} <bdi>{context.cancellation.paidThrough ?? '—'}</bdi>.</p>
          <p style={{ margin: 0 }}>{t('Invoices and payment history remain available. This action does not determine or issue a refund.', 'تبقى الفواتير وسجل المدفوعات متاحين. لا يحدد هذا الإجراء استرداداً ولا يصرفه.')}</p>
          {dirty && <p style={{ margin: 0 }}>{t('Your unsaved billing settings will not be saved by this action.', 'لن يحفظ هذا الإجراء إعدادات الفوترة غير المحفوظة.')}</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Button disabled={controlsDisabled} onClick={() => void cancel()}>{t('Confirm cancellation', 'تأكيد الإلغاء')}</Button>
            <Button disabled={saving} onClick={() => setConfirmCancel(false)}>{t('Keep renewal', 'الإبقاء على التجديد')}</Button>
          </div>
        </div>}
        {!context.cancellation.canCancel && !context.cancellation.cancelledAt &&
          <p>{t('Cancellation requires active paid coverage and no outstanding invoice or payment claim.', 'يتطلب الإلغاء تغطية مدفوعة سارية وعدم وجود فاتورة أو مطالبة دفع معلقة.')}</p>}
      </section>
      </div>
      </div>

      <section className="apex-planning-card" aria-labelledby="academy-plan-change-terms-title">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <h3 id="academy-plan-change-terms-title" style={{ margin: 0 }}>{t('Plan change terms', 'تفاصيل تغييرات الخطة')}</h3>
          <Button type="button" aria-expanded={showChanges} onClick={() => { setChanges(null); setShowChanges(value => !value); }}>
            {showChanges ? t('Hide plan change terms', 'إخفاء تفاصيل تغييرات الخطة') : t('Review plan change terms', 'مراجعة تفاصيل تغييرات الخطة')}
          </Button>
        </div>
        {showChanges && <>
          <p style={{ margin: 0 }}>{t('Review the terms here, then accept or decline a pending change in Plan changes. Acceptance does not confirm that the change has taken effect.', 'راجع التفاصيل هنا، ثم اقبل التغيير المعلق أو ارفضه في قسم تغييرات الخطة. لا يعني القبول تأكيد سريان التغيير.')}</p>
          {changesLoading && <p role="status">{t('Loading plan change terms…', 'جارٍ تحميل تفاصيل تغييرات الخطة…')}</p>}
          {changesError && <p role="alert" className="apex-recovery-panel">{t('Could not load plan change terms. Close and reopen this section to retry.', 'تعذر تحميل تفاصيل تغييرات الخطة. أغلق هذا القسم وأعد فتحه للمحاولة مجدداً.')}</p>}
          {changes?.academy === academy && changes.refresh === refresh && (changes.items.length === 0
            ? <p>{t('No plan changes.', 'لا توجد تغييرات على الخطة.')}</p>
            : <div className="apex-commercial-grid" style={{ display: 'grid', gap: '0.75rem' }}>
              {changes.items.map(change => <article key={change.id} className="apex-plan-card">
                <p>{t('Status', 'الحالة')}: {changeLabels[change.status] ?? change.status}</p>
                <p>{t('Plan version', 'إصدار الخطة')}: {change.fromVersion} → {change.toVersion} · {t('Effective date', 'تاريخ السريان')}: <bdi>{change.effectiveOn}</bdi></p>
                <p>{t('Monthly price', 'السعر الشهري')}: {(change.currentPrice / 100).toFixed(2)} → {(change.newPrice / 100).toFixed(2)} · {t('Programs', 'البرامج')}: {change.currentProgramLimit} → {change.newProgramLimit}</p>
                {change.acceptedAt && <p>{t('Accepted on', 'تاريخ القبول')}: <bdi>{change.acceptedAt}</bdi></p>}
              </article>)}
            </div>)}
        </>}
      </section>
    </>}

    <details id="commercial-export-retention" className="apex-settlement-card" onToggle={event => setShowExport(event.currentTarget.open)}>
      <summary>{t('Data export and retention', 'تصدير البيانات والاحتفاظ')}</summary>
      {showExport && (exportSnapshot.key !== exportKey
        ? <p role="status">{t('Loading export and retention status…', 'جارٍ تحميل حالة التصدير والاحتفاظ…')}</p>
        : !exportData
          ? <p role="alert" className="apex-recovery-panel">{t('Could not load data export and retention status.', 'تعذر تحميل حالة تصدير البيانات والاحتفاظ.')}</p>
          : <div style={{ display: 'grid', gap: '1rem', paddingBlockStart: '0.5rem' }}>
            <div className="apex-plan-card">
              <h3>{t('Retention schedule', 'جدول الاحتفاظ بالبيانات')}</h3>
              <p>{t('Current state', 'الحالة الحالية')}: <strong>{retentionLabels[exportData.retention.state] ?? exportData.retention.state}</strong></p>
              <dl className="apex-kpi-strip" style={{ marginBlock: 0 }}>
                {exportData.retention.readOnlyStartsOn && <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Read-only starts on', 'بداية القراءة فقط')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{exportData.retention.readOnlyStartsOn}</bdi></dd></div>}
                {exportData.retention.retentionStartsOn && <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Retention window starts on', 'بداية فترة الاحتفاظ')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{exportData.retention.retentionStartsOn}</bdi></dd></div>}
                {exportData.retention.archiveStartsOn && <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Archive starts on', 'بداية الأرشفة')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{exportData.retention.archiveStartsOn}</bdi></dd></div>}
                {exportData.retention.deleteEligibleOn && <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Eligible for deletion on', 'تاريخ إتاحة الحذف')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{exportData.retention.deleteEligibleOn}</bdi></dd></div>}
                {exportData.retention.financialRetainUntil && <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Financial records retained until', 'الاحتفاظ بالسجلات المالية حتى')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{exportData.retention.financialRetainUntil}</bdi></dd></div>}
              </dl>
            </div>

            <form className="apex-focus-card" onSubmit={event => { event.preventDefault(); void requestExport(); }} style={{ display: 'grid', gap: '0.5rem', maxWidth: '34rem', width: '100%' }}>
              <fieldset style={{ display: 'grid', gap: '0.35rem', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--line)', width: '100%' }}>
                <legend>{t('Export scopes', 'نطاقات التصدير')}</legend>
                {exportScopes.map(scope => <label key={scope}>
                  <input type="checkbox" checked={selectedScopes.includes(scope)}
                    disabled={!allowed || requestingExport}
                    onChange={() => toggleScope(scope)} />{' '}
                  {scopeLabels[scope]}
                </label>)}
              </fieldset>
              <Button type="submit" disabled={!allowed || requestingExport || selectedScopes.length === 0}>
                {requestingExport ? t('Requesting export…', 'جارٍ طلب التصدير…') : t('Request data export', 'طلب تصدير البيانات')}
              </Button>
            </form>

            <div>
              <h3>{t('Recent export jobs', 'طلبات التصدير الأخيرة')}</h3>
              {exportDownloadError && <p role="alert" className="apex-recovery-panel">{exportDownloadError}</p>}
              {exportData.exports.length === 0
                ? <p>{t('No export requests yet.', 'لا توجد طلبات تصدير بعد.')}</p>
                : <ul className="apex-checklist">
                  {exportData.exports.map(job => <li key={job.id} className="apex-checklist-row" style={{ flexWrap: 'wrap' }}>
                    <span className="apex-checklist-label">
                      <strong>{exportStatusLabels[job.status] ?? job.status}</strong>
                      {' · '}<span>{job.scopes.map(scope => scopeLabels[scope] ?? scope).join(', ')}</span>
                      {' · '}<span>{t('Expires', 'ينتهي')}: <bdi>{new Intl.DateTimeFormat(t('en', 'ar'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(job.expiresAt))}</bdi></span>
                    </span>
                    {job.status !== 'expired' && (
                      <Button type="button" disabled={!allowed || downloadingExportId !== null} onClick={() => void downloadExport(job.id)}>
                        {downloadingExportId === job.id ? t('Downloading…', 'جارٍ التنزيل…') : t('Download export', 'تنزيل التصدير')}
                      </Button>
                    )}
                  </li>)}
                </ul>}
            </div>
          </div>)}
    </details>
  </section>;
}
