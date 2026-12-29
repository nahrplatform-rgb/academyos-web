'use client';

import { useEffect, useRef, useState } from 'react';
import { combineSignals, timeoutSignal } from '@/lib/abort-signal';
import { Button } from './ui/controls';

type View = 'owner' | 'platform';
type Translator = (english: string, arabic: string) => string;
type Read = <T>(fields: Record<string, unknown>) => Promise<T>;
type Invoice = { id: string; start: string; end: string; amount: number; state: string };
type Audit = { id: string; event: string; at: string; operation: string; target: string | null };
type History = { items: (Invoice | Audit)[]; nextCursor: string | null };
type DocumentKind = 'invoice' | 'receipt';

export function PrepaidHistory({ t, read, view, section, refresh, allowed, stateLabels, onInvoice }: {
  t: Translator; read: Read; view: View; section: 'invoices' | 'audit'; refresh: number; allowed: boolean;
  stateLabels: Record<string, string>; onInvoice: (id: string, trigger: HTMLButtonElement) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ cursor: string | undefined; refresh: number; attempt: number; data: History | null }>();
  const cursor = pages.at(-1);
  const current = result?.cursor === cursor && result?.refresh === refresh && result.attempt === attempt ? result : null;

  useEffect(() => {
    if (!open) return;
    let live = true;
    void read<History>({ action: 'prepaid_history', view, section, ...(cursor === undefined ? {} : { cursor }) })
      .then(data => { if (live) setResult({ cursor, refresh, attempt, data }); })
      .catch(() => { if (live) setResult({ cursor, refresh, attempt, data: null }); });
    return () => { live = false; };
  }, [attempt, cursor, open, read, refresh, section, view]);

  const auditLabels: Record<string, string> = {
    issue: t('Invoice issued', 'إصدار الفاتورة'), cycle: t('Next invoice issued', 'إصدار الفاتورة التالية'),
    claim: t('Claim submitted', 'تقديم طلب الدفع'), accepted: t('Payment approved and settled', 'اعتماد الدفع وتسويته'),
    rejected: t('Payment rejected', 'رفض الدفع'), proof_viewed: t('Proof viewed', 'عرض الإثبات'),
    purge_proof: t('Expired proof deleted', 'حذف الإثبات منتهي الصلاحية'), replay: t('Operation replayed', 'إعادة طلب العملية'),
    recovery: t('Original operation recovered', 'استعادة العملية الأصلية'),
  };

  return <details className="apex-settlement-card" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{section === 'invoices' ? t('Browse all prepaid invoices', 'تصفح جميع فواتير الدفع المسبق')
      : t('Prepaid billing audit', 'تدقيق الفوترة مسبقة الدفع')}</summary>
    {open && <div style={{ display: 'grid', gap: '0.75rem', paddingBlockStart: '0.5rem' }}>
      {!current && <p role="status">{t('Loading history…', 'جارٍ تحميل السجل…')}</p>}
      {current && !current.data && <div className="apex-recovery-panel" role="alert">
        <p style={{ margin: 0 }}>{t('History could not be loaded.', 'تعذر تحميل السجل.')}</p>
        <Button onClick={() => setAttempt(value => value + 1)}>{t('Retry history', 'إعادة تحميل السجل')}</Button>
      </div>}
      {current?.data?.items.length === 0 && <p>{t('No records on this page.', 'لا توجد سجلات في هذه الصفحة.')}</p>}
      {current?.data && <ul className="apex-checklist">
        {current.data.items.map(item => 'event' in item ? <li key={item.id} className="apex-checklist-row" style={{ flexWrap: 'wrap' }}>
          <span className="apex-checklist-label">
            {auditLabels[item.event.replace('platform_prepaid.', '')] ?? item.event} ·{' '}
            <time dateTime={item.at}><bdi>{new Date(item.at).toISOString().replace('T', ' ').slice(0, 19)} UTC</bdi></time>
          </span>
          <span className="apex-checklist-meta">
            <bdi>{item.operation}</bdi>{item.target && <> · <bdi>{item.target}</bdi></>}
          </span>
        </li> : <li key={item.id} className="apex-checklist-row" style={{ flexWrap: 'wrap' }}>
          <span className="apex-checklist-label">
            <bdi>{item.start} – {item.end}</bdi> · {stateLabels[item.state] ?? item.state} · <bdi>{(item.amount / 100).toFixed(2)}</bdi> {t('fictional units', 'وحدة افتراضية')}
          </span>
          <Button disabled={!allowed} aria-label={`${t('Open invoice', 'فتح الفاتورة')} ${item.id}`}
            onClick={event => onInvoice(item.id, event.currentTarget)}>{t('Open invoice', 'فتح الفاتورة')}</Button>
        </li>)}
      </ul>}
      {(pages.length > 0 || current?.data?.nextCursor) && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Button disabled={pages.length === 0 || !current}
          onClick={() => setPages(previous => previous.slice(0, -1))}>{t('Newer records', 'سجلات أحدث')}</Button>
        <Button disabled={!current?.data?.nextCursor} onClick={() => {
          const next = current?.data?.nextCursor;
          if (next) setPages(previous => [...previous, next]);
        }}>{t('Older records', 'سجلات أقدم')}</Button>
      </div>}
    </div>}
  </details>;
}

export function PrepaidDocuments({ t, view, academy, locale, invoice, receipt, allowed }: {
  t: Translator; view: View; academy: string; locale: 'en' | 'ar'; invoice: string; receipt: boolean; allowed: boolean;
}) {
  const request = useRef<AbortController | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => () => request.current?.abort(), []);

  async function download(kind: DocumentKind) {
    if (request.current || !allowed) return;
    const controller = new AbortController();
    request.current = controller;
    setActive(true);
    setError(false);
    try {
      const response = await fetch('/api/platform-commerce', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ action: 'prepaid_document', kind, view, academy, locale, invoice }),
        signal: combineSignals([controller.signal, timeoutSignal(15000)]),
      });
      if (!response.ok || response.headers.get('content-type') !== 'application/pdf') throw new Error('document_unavailable');
      const file = await response.blob();
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `prepaid-${kind}-${invoice}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setActive(false);
    }
  }

  return <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
    <Button disabled={!allowed || active} onClick={() => void download('invoice')}>{t('Download invoice', 'تنزيل الفاتورة')}</Button>
    {receipt && <Button disabled={!allowed || active} onClick={() => void download('receipt')}>
      {t('Download settlement receipt', 'تنزيل إيصال التسوية')}</Button>}
    {active && <span role="status">{t('Preparing PDF…', 'جارٍ إعداد ملف PDF…')}</span>}
    {error && <span role="alert">{t('The document could not be downloaded.', 'تعذر تنزيل المستند.')}</span>}
  </div>;
}
