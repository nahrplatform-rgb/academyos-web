'use client';

import { useEffect, useState } from 'react';
import { Button, Input } from './ui/controls';

type Totals = {
  invoiced: number;
  applied: number;
  confirmedCash: number;
  unappliedCredit: number;
  unpaidOutstanding: number;
  pendingClaims: number;
};

type Props = {
  t: (en: string, ar: string) => string;
  refresh: number;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
};

export default function PlatformReceivables({ t, refresh, read }: Props) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<{ refresh: number; totals?: Totals }>({ refresh: -1 });
  useEffect(() => {
    if (!open) return;
    let active = true;
    void read<Totals>({ action: 'platform_receivables' }).then(
      totals => { if (active) setSnapshot({ refresh, totals }); },
      () => { if (active) setSnapshot({ refresh }); },
    );
    return () => { active = false; };
  }, [open, read, refresh]);
  const rows: [keyof Totals, string][] = [
    ['invoiced', t('Invoiced', 'المفوتر')],
    ['confirmedCash', t('Confirmed cash', 'النقد المؤكد')],
    ['applied', t('Applied to invoices', 'المخصص للفواتير')],
    ['unappliedCredit', t('Unapplied credit', 'الرصيد غير المخصص')],
    ['unpaidOutstanding', t('Unpaid invoices', 'الفواتير غير المسددة')],
    ['pendingClaims', t('Claims awaiting review', 'المطالبات قيد المراجعة')],
  ];
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('Commercial reconciliation', 'تسوية الحسابات التجارية')}</summary>
    {open && (snapshot.refresh !== refresh
      ? <p role="status">{t('Loading reconciliation…', 'جارٍ تحميل التسوية…')}</p>
      : snapshot.totals
        ? <dl>{rows.map(([key, label]) => <div key={key}><dt>{label}</dt>
          <dd><bdi>{key === 'pendingClaims' ? snapshot.totals![key] : (snapshot.totals![key] / 100).toFixed(2)}</bdi></dd></div>)}</dl>
        : <p role="alert">{t('Reconciliation is unavailable.', 'التسوية غير متاحة.')}</p>)}
  </details>;
}

export function ProgramException({ t, limit, allowed, command }: {
  t: Props['t']; limit: number; allowed: boolean;
  command: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
}) {
  const [capacity, setCapacity] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [reason, setReason] = useState('');
  return <details>
    <summary>{t('Temporary program capacity', 'سعة البرامج المؤقتة')}</summary>
    <p>{t('Current program limit', 'الحد الحالي للبرامج')} <bdi>{limit}</bdi></p>
    <form onSubmit={async event => {
      event.preventDefault();
      if (!allowed || Number(capacity) <= limit || !expiresOn || !reason.trim()) return;
      if (await command('platform_grant_program_exception', { programLimit: Number(capacity), expiresOn, reason: reason.trim() })) {
        setCapacity(''); setExpiresOn(''); setReason('');
      }
    }} style={{ display: 'grid', gap: '0.5rem', maxWidth: '34rem' }}>
      <label>{t('New total program limit', 'الحد الإجمالي الجديد للبرامج')} <Input type="number" required
        min={limit + 1} max={999999999} value={capacity} disabled={!allowed} onChange={event => setCapacity(event.target.value)} /></label>
      <label>{t('Last day the limit applies', 'آخر يوم يسري فيه الحد')} <Input type="date" required
        value={expiresOn} disabled={!allowed} onChange={event => setExpiresOn(event.target.value)} /></label>
      <label>{t('Reason for the exception', 'سبب الاستثناء')} <Input required maxLength={300}
        value={reason} disabled={!allowed} onChange={event => setReason(event.target.value)} /></label>
      <Button type="submit" disabled={!allowed || Number(capacity) <= limit || !expiresOn || !reason.trim()}>
        {t('Grant temporary limit', 'منح حد مؤقت')}
      </Button>
    </form>
  </details>;
}
