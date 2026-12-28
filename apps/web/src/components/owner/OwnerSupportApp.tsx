'use client';

import { afterCommit } from '../../lib/after-commit';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { WorkspaceReadFailure } from '@/lib/workspace-read-owner';
import { useToast } from '../ui/toast';
import OwnerDrawer from './OwnerDrawer';

type Ticket = {
  id: string;
  subject: string;
  status: 'open' | 'resolved' | 'reopened';
  version: number;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};
type Message = { id: string; author_id: string; body: string; created_at: string };

async function supportApi<T>(academy: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/support', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ academy_id: academy, ...body }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const code = res.status === 401 || res.status === 403 ? 'denied' : json?.error ?? 'unavailable';
    throw new Error(code);
  }
  return json?.data as T;
}

export default function OwnerSupportApp({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();
  const serverSubject = useWorkspaceSubject();
  const { user } = useUser();
  const subject = serverSubject ?? user?.id ?? 'anonymous';
  const readOwner = useWorkspaceReadOwner(subject, academy);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useState<string | null>(null);

  const [drawer, setDrawer] = useState<'none' | 'create' | 'thread'>('none');
  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [replyBody, setReplyBody] = useState('');

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const errText = (code: string) => ({
    denied: t('Support access is unavailable.', 'الوصول إلى الدعم غير متاح.'),
    invalid: t('Check the subject and message and try again.', 'تحقق من الموضوع والرسالة وحاول مجدداً.'),
    conflict: t('This ticket changed elsewhere. Refresh and review.', 'تغيرت التذكرة في مكان آخر. حدّث للمراجعة.'),
    stale: t('This ticket was updated elsewhere. Reloaded latest state.', 'تُحدّثت التذكرة في مكان آخر.'),
  })[code] ?? t('Could not complete support request. Try again.', 'تعذر إتمام طلب الدعم. حاول مجدداً.');

  return () => { mounted.current = false; };
  }, []);

  const loadTickets = useCallback(async (forceFresh = false) => {
    if (tickets.length === 0) setLoading(true);
    setError('');
    try {
      const ac = new AbortController();
      const data = await readOwner.read<Ticket[]>(
        'owner',
        '/api/support',
        { action: 'list_tickets', academy_id: academy },
        ac.signal,
        { forceFresh },
      );
      if (!mounted.current) return;
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!mounted.current) return;
      setError(err instanceof WorkspaceReadFailure ? err.code : 'unavailable');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [academy, readOwner, tickets.length]);

  useEffect(() => {
    return afterCommit(() => {
      void loadTickets(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy]);

  const openThread = useCallback(async (ticket: Ticket) => {
    setSelected(ticket);
    setMessages([]);
    setDrawer('thread');
    setThreadLoading(true);
    setError('');
    try {
      const ac = new AbortController();
      const data = await readOwner.read<Message[]>(
        'owner',
        '/api/support',
        { action: 'list_messages', academy_id: academy, ticket_id: ticket.id },
        ac.signal,
        { forceFresh: true },
      );
      if (!mounted.current) return;
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!mounted.current) return;
      setError(err instanceof WorkspaceReadFailure ? err.code : 'unavailable');
    } finally {
      if (mounted.current) setThreadLoading(false);
    }
  }, [academy, readOwner]);

  const createTicket = async () => {
    if (!newSubject.trim() || !newMessage.trim() || busy) return;
    const op = crypto.randomUUID();
    setPendingOp(op);
    setBusy(true);
    setError('');
    try {
      await supportApi(academy, { action: 'create_ticket', subject: newSubject.trim(), message: newMessage.trim(), op });
      setPendingOp(null);
      setNewSubject('');
      setNewMessage('');
      setDrawer('none');
      showToast(t('Support ticket created.', 'تم إنشاء تذكرة الدعم.'), 'success');
      await loadTickets();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['denied', 'invalid', 'conflict'].includes(code)) setPendingOp(null);
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async () => {
    if (!selected || !replyBody.trim() || busy) return;
    const op = crypto.randomUUID();
    setPendingOp(op);
    setBusy(true);
    setError('');
    try {
      await supportApi(academy, { action: 'reply', ticket_id: selected.id, message: replyBody.trim(), op });
      setPendingOp(null);
      setReplyBody('');
      showToast(t('Reply sent.', 'تم إرسال الرد.'), 'success');
      await openThread(selected);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['denied', 'invalid', 'conflict'].includes(code)) setPendingOp(null);
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (action: 'resolve' | 'reopen') => {
    if (!selected || busy) return;
    const op = crypto.randomUUID();
    setPendingOp(op);
    setBusy(true);
    setError('');
    try {
      await supportApi(academy, { action, ticket_id: selected.id, version: selected.version, op });
      setPendingOp(null);
      showToast(action === 'resolve' ? t('Ticket resolved.', 'تم إغلاق التذكرة.') : t('Ticket reopened.', 'تم إعادة فتح التذكرة.'), 'success');
      await loadTickets();
      setDrawer('none');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['denied', 'invalid', 'conflict', 'stale'].includes(code)) setPendingOp(null);
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  const reconcile = async () => {
    if (!pendingOp || busy) return;
    setBusy(true);
    try {
      await supportApi(academy, { action: 'reconcile', op: pendingOp });
      setPendingOp(null);
      showToast(t('Support request verified.', 'تم التحقق من طلب الدعم.'), 'success');
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const openCount = tickets.filter(x => x.status !== 'resolved').length;
  const resolvedCount = tickets.filter(x => x.status === 'resolved').length;
  const visible = tickets.filter(x => (filter === 'all' ? true : filter === 'resolved' ? x.status === 'resolved' : x.status !== 'resolved'));

  const errText = (code: string) => ({
    denied: t('Support access is unavailable.', 'الوصول إلى الدعم غير متاح.'),
    invalid: t('Check the subject and message and try again.', 'تحقق من الموضوع والرسالة وحاول مجدداً.'),
    conflict: t('This ticket changed elsewhere. Refresh and review.', 'تغيرت التذكرة في مكان آخر. حدّث للمراجعة.'),
    stale: t('This ticket was updated elsewhere. Reloaded latest state.', 'تُحدّثت التذكرة في مكان آخر.'),
  })[code] ?? t('Could not complete support request. Try again.', 'تعذر إتمام طلب الدعم. حاول مجدداً.');

  return (
    <>
      <div className="ao-page-head">
        <div>
          <p className="ao-eyebrow">{t('ACADEMY HELP DESK', 'مكتب المساعدة')}</p>
          <h1>{t('Support', 'الدعم')}</h1>
          <p className="ao-subtitle">
            {t('Open private support threads with AcademyOS operations and track resolution.', 'افتح تذاكر دعم خاصة مع فريق المنصة وتابع حلها.')}
          </p>
        </div>
        <div className="ao-head-actions">
          <button type="button" className="ao-btn" onClick={() => void loadTickets(true)} disabled={loading}>
            {t('Refresh', 'تحديث')}
          </button>
          <button type="button" className="ao-btn ao-btn-primary" onClick={() => setDrawer('create')}>
            {t('New ticket', 'تذكرة جديدة')}
          </button>
        </div>
      </div>

      <section className="ao-bento">
        <div className="ao-hero-card">
          <div className="ao-kpi-label" style={{ color: 'rgba(255,255,255,0.68)' }}>{t('OPEN TICKETS', 'التذاكر المفتوحة')}</div>
          <div className="ao-hero-val">{openCount}</div>
          <div className="ao-kpi-sub" style={{ color: 'rgba(255,255,255,0.68)' }}>{t('Active conversations', 'محادثات نشطة')}</div>
        </div>
        <div className="ao-kpi mint">
          <div className="ao-kpi-label">{t('RESOLVED', 'محلولة')}</div>
          <div className="ao-kpi-val">{resolvedCount}</div>
          <div className="ao-kpi-sub">{t('Closed threads', 'تذاكر مغلقة')}</div>
        </div>
        <div className="ao-kpi lilac">
          <div className="ao-kpi-label">{t('TOTAL THREADS', 'إجمالي التذاكر')}</div>
          <div className="ao-kpi-val">{tickets.length}</div>
          <div className="ao-kpi-sub">{t('Academy support history', 'سجل دعم الأكاديمية')}</div>
        </div>
      </section>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('A support request needs verification.', 'يوجد طلب دعم يحتاج إلى تحقق.')}</span>
          <button type="button" className="ao-btn ao-btn-primary" onClick={() => void reconcile()} disabled={busy}>
            {t('Verify operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{errText(error)}</span>
          <button type="button" className="ao-btn" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      <section className="ao-card">
        <div className="ao-card-head">
          <div className="ao-pill-tabs">
            <button type="button" className={`ao-pill-tab ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
              {t('All', 'الكل')} ({tickets.length})
            </button>
            <button type="button" className={`ao-pill-tab ${filter === 'open' ? 'active' : ''}`} onClick={() => setFilter('open')}>
              {t('Open', 'مفتوحة')} ({openCount})
            </button>
            <button type="button" className={`ao-pill-tab ${filter === 'resolved' ? 'active' : ''}`} onClick={() => setFilter('resolved')}>
              {t('Resolved', 'محلولة')} ({resolvedCount})
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ao-skel" style={{ height: 48 }} />
            <div className="ao-skel" style={{ height: 48 }} />
          </div>
        ) : visible.length === 0 ? (
          <div className="ao-empty">{t('No support tickets in this view.', 'لا توجد تذاكر دعم في هذا العرض.')}</div>
        ) : (
          <div className="ao-table-wrap">
            <table className="ao-table">
              <thead>
                <tr>
                  <th>{t('Subject', 'الموضوع')}</th>
                  <th>{t('Status', 'الحالة')}</th>
                  <th>{t('Updated', 'آخر تحديث')}</th>
                  <th>{t('Action', 'الإجراء')}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(tk => (
                  <tr key={tk.id} onClick={() => void openThread(tk)} style={{ cursor: 'pointer' }}>
                    <td><strong>{tk.subject}</strong></td>
                    <td>
                      <span className={`ao-badge ${tk.status === 'resolved' ? 'ok' : 'warn'}`}>
                        {tk.status}
                      </span>
                    </td>
                    <td><bdi>{tk.updated_at.slice(0, 10)}</bdi></td>
                    <td>
                      <button type="button" className="ao-btn" onClick={e => { e.stopPropagation(); void openThread(tk); }}>
                        {t('Open thread', 'فتح المحادثة')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create Ticket Drawer */}
      <OwnerDrawer open={drawer === 'create'} onClose={() => setDrawer('none')} locale={locale} title={t('New support ticket', 'تذكرة دعم جديدة')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Subject', 'الموضوع')}</span>
            <input className="ao-input" maxLength={200} value={newSubject} onChange={e => setNewSubject(e.target.value)} />
          </label>
          <label className="ao-field">
            <span>{t('Message', 'الرسالة')}</span>
            <textarea className="ao-input" rows={5} maxLength={4000} value={newMessage} onChange={e => setNewMessage(e.target.value)} />
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || !newSubject.trim() || !newMessage.trim()}
            onClick={() => void createTicket()}
          >
            {t('Submit ticket', 'إرسال التذكرة')}
          </button>
        </div>
      </OwnerDrawer>

      {/* Ticket Thread Drawer */}
      <OwnerDrawer
        open={drawer === 'thread' && Boolean(selected)}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={selected?.subject ?? ''}
        subtitle={selected ? `${t('Status', 'الحالة')}: ${selected.status}` : undefined}
      >
        {threadLoading ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ao-skel" style={{ height: 64 }} />
            <div className="ao-skel" style={{ height: 64 }} />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {messages.map(m => (
                <div key={m.id} style={{ padding: 12, borderRadius: 12, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
                  <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{m.body}</div>
                  <div style={{ fontSize: 11, color: 'var(--ao-muted)', marginTop: 6 }}><bdi>{m.created_at.slice(0, 16).replace('T', ' ')}</bdi></div>
                </div>
              ))}
            </div>

            {selected?.status !== 'resolved' ? (
              <>
                <label className="ao-field">
                  <span>{t('Add reply', 'إضافة رد')}</span>
                  <textarea className="ao-input" rows={3} maxLength={4000} value={replyBody} onChange={e => setReplyBody(e.target.value)} />
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="ao-btn ao-btn-primary" style={{ flex: 1 }} disabled={busy || !replyBody.trim()} onClick={() => void sendReply()}>
                    {t('Send reply', 'إرسال الرد')}
                  </button>
                  <button type="button" className="ao-btn" disabled={busy} onClick={() => void toggleStatus('resolve')}>
                    {t('Resolve', 'إغلاق')}
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className="ao-btn" disabled={busy} onClick={() => void toggleStatus('reopen')}>
                {t('Reopen ticket', 'إعادة فتح التذكرة')}
              </button>
            )}
          </div>
        )}
      </OwnerDrawer>
    </>
  );
}
