'use client';

import { useEffect, useState } from 'react';
import { Button, Input } from './ui/controls';

type Translator = (english: string, arabic: string) => string;
type Read = <T>(fields: Record<string, unknown>) => Promise<T>;
type Command = (action: string, fields: Record<string, unknown>) => Promise<boolean>;
type Context = {
  profile: { billingName: string; billingEmail: string };
  preferences: { billingReminders: boolean };
  revision: number;
  cancellation: { paidThrough: string | null; canCancel: boolean; cancelledAt: string | null };
  usage: { players: number; branches: number; staff: number; storageBytes: number | null;
    storageLimitBytes: number | null; storageMeasuredOn: string | null };
};
type Props = { academy: string; t: Translator; allowed: boolean; refresh: number; read: Read; command: Command };

const byteCount = (value: number | null) => value === null ? null : Math.max(0, value);
const displayBytes = (value: number) => `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)} MB`;

export default function PlatformAcademyBillingSettings({ academy, t, allowed, refresh, read, command }: Props) {
  const [context, setContext] = useState<Context | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [reminders, setReminders] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) { setLoading(true); setError(false); setConfirmCancel(false); } });
    void read<Context>({ action: 'owner_settings_context', academy }).then(value => {
      if (!active) return;
      if (!value || !Number.isSafeInteger(value.revision) || !value.profile || !value.preferences ||
          !value.cancellation || !value.usage) throw new Error('invalid_context');
      setContext(value); setName(value.profile.billingName); setEmail(value.profile.billingEmail);
      setReminders(value.preferences.billingReminders);
    }).catch(() => { if (active) { setContext(null); setError(true); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [academy, read, refresh]);

  async function save() {
    if (!context || !allowed || saving) return;
    setSaving(true); setError(false);
    try {
      const ok = await command('owner_settings_save', {
        revision: context.revision,
        profile: { billingName: name.trim(), billingEmail: email.trim() },
        preferences: { billingReminders: reminders },
      });
      if (!ok) setError(true);
    } finally { setSaving(false); }
  }

  async function cancel() {
    if (!context || !allowed || !context.cancellation.canCancel || saving) return;
    setSaving(true); setError(false);
    try {
      const ok = await command('owner_cancel_renewal', { revision: context.revision });
      if (ok) setConfirmCancel(false); else setError(true);
    } finally { setSaving(false); }
  }

  const usage = context?.usage;
  const players = usage?.players;
  const branches = usage?.branches;
  const staff = usage?.staff;
  const storage = byteCount(usage?.storageBytes ?? null);

  return <section aria-labelledby="academy-billing-settings-title">
    <h2 id="academy-billing-settings-title">{t('Billing profile and renewal', 'ملف الفوترة والتجديد')}</h2>
    {loading && <p role="status">{t('Loading billing settings…', 'جارٍ تحميل إعدادات الفوترة…')}</p>}
    {error && <p role="alert">{t('Could not load or save billing settings. Reload and review the current details.', 'تعذر تحميل إعدادات الفوترة أو حفظها. أعد التحميل وراجع البيانات الحالية.')}</p>}
    {context && <>
      <form onSubmit={event => { event.preventDefault(); void save(); }} style={{ display: 'grid', gap: '0.5rem', maxWidth: '34rem' }}>
        <label>{t('Billing name', 'اسم الفوترة')} <Input required maxLength={120} autoComplete="organization"
          value={name} disabled={!allowed || saving} onChange={event => setName(event.target.value)} /></label>
        <label>{t('Billing email', 'البريد الإلكتروني للفوترة')} <Input required type="email" maxLength={200}
          autoComplete="email" value={email} disabled={!allowed || saving}
          onChange={event => setEmail(event.target.value)} /></label>
        <label><input type="checkbox" checked={reminders} disabled={!allowed || saving}
          onChange={event => setReminders(event.target.checked)} /> {t('Receive non-critical billing reminders', 'تلقي تذكيرات الفوترة غير الأساسية')}</label>
        <p>{t('Payment failure, access restriction and cancellation notices remain enabled.', 'تظل إشعارات فشل الدفع وتقييد الوصول والإلغاء مفعّلة.')}</p>
        <Button type="submit" disabled={!allowed || saving || !name.trim() || !email.trim() ||
          (name.trim() === context.profile.billingName && email.trim() === context.profile.billingEmail && reminders === context.preferences.billingReminders)}>
          {saving ? t('Saving…', 'جارٍ الحفظ…') : t('Save billing settings', 'حفظ إعدادات الفوترة')}
        </Button>
      </form>

      <section aria-labelledby="academy-usage-title">
        <h3 id="academy-usage-title">{t('Plan usage', 'استخدام الخطة')}</h3>
        <dl>
          <div><dt>{t('Players', 'اللاعبون')}</dt><dd>{players ?? '—'}</dd></div>
          <div><dt>{t('Branches', 'الفروع')}</dt><dd>{branches ?? '—'}</dd></div>
          <div><dt>{t('Staff', 'الموظفون')}</dt><dd>{staff ?? '—'}</dd></div>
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
        {context.cancellation.canCancel && !context.cancellation.cancelledAt && !confirmCancel &&
          <Button disabled={!allowed || saving} onClick={() => setConfirmCancel(true)}>{t('Cancel renewal', 'إلغاء التجديد')}</Button>}
        {confirmCancel && context.cancellation.canCancel && <div role="group" aria-label={t('Confirm renewal cancellation', 'تأكيد إلغاء التجديد')}>
          <p>{t('No further manual renewal invoice will be issued. Your paid access remains through', 'لن تصدر فواتير تجديد يدوية أخرى. يظل وصولك المدفوع سارياً حتى')} <bdi>{context.cancellation.paidThrough ?? '—'}</bdi>. {t('Outstanding invoices or payment claims prevent cancellation.', 'تمنع الفواتير أو مطالبات الدفع المعلقة إلغاء التجديد.')}</p>
          <Button disabled={!allowed || saving} onClick={() => void cancel()}>{t('Confirm cancellation', 'تأكيد الإلغاء')}</Button>{' '}
          <Button disabled={saving} onClick={() => setConfirmCancel(false)}>{t('Keep renewal', 'الإبقاء على التجديد')}</Button>
        </div>}
        {!context.cancellation.canCancel && !context.cancellation.cancelledAt &&
          <p>{t('Cancellation requires active paid coverage and no outstanding invoice or payment claim.', 'يتطلب الإلغاء تغطية مدفوعة سارية وعدم وجود فاتورة أو مطالبة دفع معلقة.')}</p>}
      </section>
    </>}
  </section>;
}
