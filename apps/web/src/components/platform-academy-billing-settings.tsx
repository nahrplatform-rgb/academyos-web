'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Input } from './ui/controls';

type Translator = (english: string, arabic: string) => string;
type Read = <T>(fields: Record<string, unknown>) => Promise<T>;
type Command = (action: string, fields: Record<string, unknown>) => Promise<boolean>;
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

  const usage = context?.usage;
  const storage = byteCount(usage?.storageBytes ?? null);
  const controlsDisabled = !allowed || loading || saving;
  const dirty = context ? !sameDraft(draft, profileDraft(context)) : false;
  const changeLabels: Record<string, string> = {
    pending: t('Awaiting your decision', 'بانتظار قرارك'), accepted: t('Accepted', 'مقبول'),
    declined: t('Declined', 'مرفوض'), cancelled: t('Cancelled', 'ملغى'),
  };

  return <section aria-labelledby="academy-billing-settings-title">
    <h2 id="academy-billing-settings-title">{t('Billing profile and renewal', 'ملف الفوترة والتجديد')}</h2>
    {loading && <p role="status">{t('Loading billing settings…', 'جارٍ تحميل إعدادات الفوترة…')}</p>}
    {error && <div role="alert">
      <p>{t('Could not load current billing settings. Retry before making changes.', 'تعذر تحميل إعدادات الفوترة الحالية. أعد المحاولة قبل إجراء أي تغييرات.')}</p>
      <Button onClick={() => setRetry(value => value + 1)}>{t('Retry billing settings', 'إعادة تحميل إعدادات الفوترة')}</Button>
    </div>}
    {context && <>
      <form onSubmit={event => { event.preventDefault(); void save(); }} style={{ display: 'grid', gap: '0.5rem', maxWidth: '34rem' }}>
        <label>{t('Billing name', 'اسم الفوترة')} <Input required maxLength={120} autoComplete="organization"
          value={draft.billingName} disabled={controlsDisabled} onChange={event => updateDraft({ billingName: event.target.value })} /></label>
        <label>{t('Billing email', 'البريد الإلكتروني للفوترة')} <Input required type="email" maxLength={200}
          autoComplete="email" value={draft.billingEmail} disabled={controlsDisabled}
          onChange={event => updateDraft({ billingEmail: event.target.value })} /></label>
        <label><input type="checkbox" checked={draft.billingReminders} disabled={controlsDisabled}
          onChange={event => updateDraft({ billingReminders: event.target.checked })} /> {t('Receive non-critical billing reminders', 'تلقي تذكيرات الفوترة غير الأساسية')}</label>
        <p>{t('This preference can be saved, but automatic notification delivery is not yet available. It does not control critical notices.', 'يمكن حفظ هذا التفضيل، لكن إرسال الإشعارات تلقائياً غير متاح بعد. لا يتحكم هذا الخيار في الإشعارات الأساسية.')}</p>
        {needsReview && <div role="alert">
          <p>{t('Billing settings changed elsewhere. Your edits are retained. Review the saved settings before choosing which details to keep.', 'تغيرت إعدادات الفوترة في مكان آخر. احتُفظ بتعديلاتك. راجع الإعدادات المحفوظة قبل اختيار البيانات التي تريد الاحتفاظ بها.')}</p>
          <p>{t('Saved billing name', 'اسم الفوترة المحفوظ')}: <bdi>{context.profile.billingName}</bdi></p>
          <p>{t('Saved billing email', 'بريد الفوترة المحفوظ')}: <bdi>{context.profile.billingEmail}</bdi></p>
          <p>{t('Saved reminders', 'التذكيرات المحفوظة')}: {context.preferences.billingReminders ? t('On', 'مفعّلة') : t('Off', 'متوقفة')}</p>
          <Button type="button" disabled={controlsDisabled} onClick={() => setNeedsReview(false)}>{t('Keep my edits', 'الاحتفاظ بتعديلاتي')}</Button>{' '}
          <Button type="button" disabled={controlsDisabled} onClick={() => { updateDraft(profileDraft(context)); setNeedsReview(false); }}>
            {t('Use saved settings', 'استخدام الإعدادات المحفوظة')}
          </Button>
          <p>{t('Keeping your edits does not save them. Saving will replace the current billing settings with the values above.', 'الاحتفاظ بتعديلاتك لا يحفظها. سيستبدل الحفظ إعدادات الفوترة الحالية بالقيم الموضحة أعلاه.')}</p>
        </div>}
        <Button type="submit" disabled={controlsDisabled || needsReview || !draft.billingName.trim() || !draft.billingEmail.trim() || !dirty}>
          {saving ? t('Saving…', 'جارٍ الحفظ…') : t('Save billing settings', 'حفظ إعدادات الفوترة')}
        </Button>
      </form>

      <section aria-labelledby="academy-usage-title">
        <h3 id="academy-usage-title">{t('Plan usage', 'استخدام الخطة')}</h3>
        <dl>
          <div><dt>{t('Players', 'اللاعبون')}</dt><dd>{usage?.players ?? '—'}</dd></div>
          <div><dt>{t('Branches', 'الفروع')}</dt><dd>{usage?.branches ?? '—'}</dd></div>
          <div><dt>{t('Staff', 'الموظفون')}</dt><dd>{usage?.staff ?? '—'}</dd></div>
          <div><dt>{t('Storage', 'التخزين')}</dt><dd>{storage === null
            ? t('Measurement unavailable', 'بيانات القياس غير متاحة')
            : usage?.storageLimitBytes == null ? displayBytes(storage)
              : `${displayBytes(storage)} / ${displayBytes(usage.storageLimitBytes)}`}</dd></div>
        </dl>
        {usage?.storageMeasuredOn && <p>{t('Storage measured', 'تاريخ قياس التخزين')}: <bdi>{usage.storageMeasuredOn}</bdi></p>}
      </section>

      <section aria-labelledby="academy-renewal-title">
        <h3 id="academy-renewal-title">{t('Renewal', 'التجديد')}</h3>
        {context.cancellation.cancelledAt
          ? <p role="status">{t('Renewal is cancelled. Access continues through', 'تم إلغاء التجديد. يستمر الوصول حتى')} <bdi>{context.cancellation.paidThrough ?? '—'}</bdi>.</p>
          : <p>{t('Paid through', 'مدفوع حتى')}: <bdi>{context.cancellation.paidThrough ?? '—'}</bdi></p>}
        {context.cancellation.cancelledAt && context.cancellation.effectiveOn && <p>{t('Cancellation effective on', 'تاريخ سريان الإلغاء')}: <bdi>{context.cancellation.effectiveOn}</bdi></p>}
        {context.cancellation.canCancel && !context.cancellation.cancelledAt && !confirmCancel &&
          <Button disabled={controlsDisabled} onClick={() => setConfirmCancel(true)}>{t('Cancel renewal', 'إلغاء التجديد')}</Button>}
        {confirmCancel && context.cancellation.canCancel && <div role="group" aria-label={t('Confirm renewal cancellation', 'تأكيد إلغاء التجديد')}>
          <p>{t('No further manual renewal invoice will be issued. Your paid access remains through', 'لن تصدر فواتير تجديد يدوية أخرى. يظل وصولك المدفوع سارياً حتى')} <bdi>{context.cancellation.paidThrough ?? '—'}</bdi>.</p>
          <p>{t('Invoices and payment history remain available. This action does not determine or issue a refund.', 'تبقى الفواتير وسجل المدفوعات متاحين. لا يحدد هذا الإجراء استرداداً ولا يصرفه.')}</p>
          {dirty && <p>{t('Your unsaved billing settings will not be saved by this action.', 'لن يحفظ هذا الإجراء إعدادات الفوترة غير المحفوظة.')}</p>}
          <Button disabled={controlsDisabled} onClick={() => void cancel()}>{t('Confirm cancellation', 'تأكيد الإلغاء')}</Button>{' '}
          <Button disabled={saving} onClick={() => setConfirmCancel(false)}>{t('Keep renewal', 'الإبقاء على التجديد')}</Button>
        </div>}
        {!context.cancellation.canCancel && !context.cancellation.cancelledAt &&
          <p>{t('Cancellation requires active paid coverage and no outstanding invoice or payment claim.', 'يتطلب الإلغاء تغطية مدفوعة سارية وعدم وجود فاتورة أو مطالبة دفع معلقة.')}</p>}
      </section>

      <section aria-labelledby="academy-plan-change-terms-title">
        <h3 id="academy-plan-change-terms-title">{t('Plan change terms', 'تفاصيل تغييرات الخطة')}</h3>
        <Button type="button" aria-expanded={showChanges} onClick={() => { setChanges(null); setShowChanges(value => !value); }}>
          {showChanges ? t('Hide plan change terms', 'إخفاء تفاصيل تغييرات الخطة') : t('Review plan change terms', 'مراجعة تفاصيل تغييرات الخطة')}
        </Button>
        {showChanges && <>
          <p>{t('Review the terms here, then accept or decline a pending change in Plan changes. Acceptance does not confirm that the change has taken effect.', 'راجع التفاصيل هنا، ثم اقبل التغيير المعلق أو ارفضه في قسم تغييرات الخطة. لا يعني القبول تأكيد سريان التغيير.')}</p>
          {changesLoading && <p role="status">{t('Loading plan change terms…', 'جارٍ تحميل تفاصيل تغييرات الخطة…')}</p>}
          {changesError && <p role="alert">{t('Could not load plan change terms. Close and reopen this section to retry.', 'تعذر تحميل تفاصيل تغييرات الخطة. أغلق هذا القسم وأعد فتحه للمحاولة مجدداً.')}</p>}
          {changes?.academy === academy && changes.refresh === refresh && (changes.items.length === 0
            ? <p>{t('No plan changes.', 'لا توجد تغييرات على الخطة.')}</p>
            : changes.items.map(change => <article key={change.id}>
              <p>{t('Status', 'الحالة')}: {changeLabels[change.status] ?? change.status}</p>
              <p>{t('Plan version', 'إصدار الخطة')}: {change.fromVersion} → {change.toVersion} · {t('Effective date', 'تاريخ السريان')}: <bdi>{change.effectiveOn}</bdi></p>
              <p>{t('Monthly price', 'السعر الشهري')}: {(change.currentPrice / 100).toFixed(2)} → {(change.newPrice / 100).toFixed(2)} · {t('Programs', 'البرامج')}: {change.currentProgramLimit} → {change.newProgramLimit}</p>
              {change.acceptedAt && <p>{t('Accepted on', 'تاريخ القبول')}: <bdi>{change.acceptedAt}</bdi></p>}
            </article>))}
        </>}
      </section>
    </>}
  </section>;
}
