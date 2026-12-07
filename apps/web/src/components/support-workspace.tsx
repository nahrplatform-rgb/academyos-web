'use client';

import Link from 'next/link';
import { UserButton, useUser } from '@clerk/nextjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import WorkspaceShell from './workspace-shell';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import { useToast } from './ui/toast';
import { Skeleton, SkeletonPage } from './ui/skeleton';
import { Button, Input } from './ui/controls';
import { WorkspaceReadFailure } from '@/lib/workspace-read-owner';

type Ticket = {
  id: string; subject: string; status: 'open' | 'resolved' | 'reopened'; version: number;
  created_at: string; updated_at: string; resolved_at: string | null;
};
type Message = { id: string; author_id: string; body: string; created_at: string };

type Pending =
  | { kind: 'create'; op: string; subject: string; message: string }
  | { kind: 'reply'; op: string; ticketId: string; message: string }
  | { kind: 'resolve' | 'reopen'; op: string; ticketId: string; version: number };

type ErrorKind = 'invalid' | 'refused' | 'conflict' | 'stale' | 'limited' | 'unknown' | 'uncommitted';

class ApiError extends Error {
  constructor(public code: string) { super(code); }
}

function newOperation(): string {
  const generator = globalThis.crypto?.randomUUID;
  if (typeof generator === 'function') return generator.call(globalThis.crypto);
  const bytes = new Uint8Array(16);
  globalThis.crypto?.getRandomValues?.(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function SupportWorkspace({ locale, academy }: { locale: string; academy: string }) {
  const serverSubject = useWorkspaceSubject();
  const { user } = useUser();
  const subject = serverSubject ?? user?.id ?? '';
  const readOwner = useWorkspaceReadOwner(subject || 'anonymous', academy);
  const { showToast } = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKind | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const replyRef = useRef<HTMLTextAreaElement | null>(null);
  const alive = useRef(true);
  const controllers = useRef(new Set<AbortController>());

  useEffect(() => {
    alive.current = true;
    const pendingControllers = controllers.current;
    return () => {
      alive.current = false;
      pendingControllers.forEach(controller => controller.abort());
      pendingControllers.clear();
    };
  }, []);

  const call = useCallback(async <T,>(body: Record<string, unknown>): Promise<T> => {
    const controller = new AbortController();
    controllers.current.add(controller);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ academy_id: academy, ...body }),
      });
      const payload = await res.json().catch(() => null);
      if (!alive.current || controller.signal.aborted) throw new ApiError('aborted');
      if (!res.ok) {
        const code = res.status === 401 || res.status === 403 ? 'denied' : (payload?.error ?? 'unavailable');
        throw new ApiError(code);
      }
      return payload?.data as T;
    } finally {
      clearTimeout(timeout);
      controllers.current.delete(controller);
    }
  }, [academy]);

  const ar = locale === 'ar';
  const t = (en: string, arText: string) => ar ? arText : en;
  const statusLabel = (status: Ticket['status']) =>
    status === 'open' ? t('Open', 'مفتوحة') : status === 'resolved' ? t('Resolved', 'محلولة') : t('Reopened', 'أعيد فتحها');
  const errorText: Record<ErrorKind, string> = {
    invalid: t('That input is not valid. Check the fields and try again.', 'هذا الإدخال غير صالح. تحقق من الحقول وحاول مرة أخرى.'),
    refused: t('Access is unavailable. Check your account and current permission.', 'الوصول غير متاح. تحقق من حسابك والصلاحية الحالية.'),
    conflict: t('This request conflicts with a saved result. Reload and try again.', 'يتعارض هذا الطلب مع نتيجة محفوظة. أعد التحميل وحاول مرة أخرى.'),
    stale: t('This ticket changed elsewhere. The latest state is shown.', 'تغيرت هذه التذكرة في مكان آخر. تُعرض أحدث حالة.'),
    limited: t('Too many requests. Wait a moment and try again.', 'طلبات كثيرة جدًا. انتظر قليلًا وحاول مرة أخرى.'),
    unknown: t('The outcome is unknown. Retry the same request or check the original operation.', 'النتيجة غير معروفة. أعد المحاولة بنفس الطلب أو تحقق من العملية الأصلية.'),
    uncommitted: t('No saved result was found for that request. You can retry it.', 'لم يتم العثور على نتيجة محفوظة لهذا الطلب. يمكنك إعادة المحاولة.'),
  };

  const clearPrivate = useCallback(() => {
    setTickets([]);
    setSelected(null);
    setMessages([]);
  }, []);

  const loadTickets = useCallback(async (forceFresh = false) => {
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const data = subject
        ? await readOwner.read<Ticket[]>(
            'owner',
            '/api/support',
            { action: 'list_tickets', academy_id: academy },
            controller.signal,
            {
              staleTime: 45_000,
              forceFresh,
              onAccessLost: () => {
                if (alive.current && !controller.signal.aborted) {
                  clearPrivate();
                  setError('refused');
                }
              },
              onRevalidated: (fresh) => {
                if (alive.current && !controller.signal.aborted) {
                  setTickets(Array.isArray(fresh) ? fresh : []);
                }
              },
            },
          )
        : await call<Ticket[]>({ action: 'list_tickets' });
      if (!alive.current || controller.signal.aborted) return;
      setTickets(Array.isArray(data) ? data : []);
    } catch (e) {
      if (!alive.current || controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return;
      const code = e instanceof WorkspaceReadFailure
        ? (e.status === 401 || e.status === 403 || e.code === 'denied' ? 'denied' : e.code)
        : e instanceof ApiError ? e.code : 'unavailable';
      if (code === 'denied') {
        clearPrivate();
        setError('refused');
      } else {
        setError('unknown');
      }
    } finally {
      controllers.current.delete(controller);
    }
  }, [academy, call, clearPrivate, readOwner, subject]);

  const loadMessages = useCallback(async (ticketId: string, forceFresh = false) => {
    const controller = new AbortController();
    controllers.current.add(controller);
    setMessagesLoading(true);
    try {
      const data = subject
        ? await readOwner.read<Message[]>(
            'owner',
            '/api/support',
            { action: 'list_messages', academy_id: academy, ticket_id: ticketId },
            controller.signal,
            {
              staleTime: 45_000,
              forceFresh,
              onAccessLost: () => {
                if (alive.current && !controller.signal.aborted) {
                  clearPrivate();
                  setError('refused');
                }
              },
              onRevalidated: (fresh) => {
                if (alive.current && !controller.signal.aborted) {
                  setMessages(Array.isArray(fresh) ? fresh : []);
                }
              },
            },
          )
        : await call<Message[]>({ action: 'list_messages', ticket_id: ticketId });
      if (!alive.current || controller.signal.aborted) return;
      setMessages(Array.isArray(data) ? data : []);
    } catch (e) {
      if (!alive.current || controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return;
      const code = e instanceof WorkspaceReadFailure
        ? (e.status === 401 || e.status === 403 || e.code === 'denied' ? 'denied' : e.code)
        : e instanceof ApiError ? e.code : 'unavailable';
      if (code === 'denied') {
        clearPrivate();
        setError('refused');
      } else {
        setError('unknown');
      }
    } finally {
      controllers.current.delete(controller);
      if (alive.current) setMessagesLoading(false);
    }
  }, [academy, call, clearPrivate, readOwner, subject]);

  useEffect(() => {
    let active = true;
    (async () => {
      await loadTickets();
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, [loadTickets]);

  const closePending = () => setPending(null);

  const fail = useCallback(async (e: unknown) => {
    const code = e instanceof ApiError ? e.code : 'unavailable';
    // Only a definitive answer retires the original operation. A transport or
    // provider failure keeps it so the caller can retry or reconcile it.
    if (['invalid', 'denied', 'not_found', 'conflict', 'stale'].includes(code)) setPending(null);
    if (code === 'stale') {
      readOwner.invalidatePath('/api/support');
      setError('stale');
      await loadTickets(true);
      return;
    }
    if (code === 'conflict') { setError('conflict'); return; }
    if (code === 'invalid') { setError('invalid'); return; }
    if (code === 'denied' || code === 'not_found') { clearPrivate(); setError('refused'); return; }
    if (code === 'limited') { setError('limited'); return; }
    setError('unknown');
  }, [clearPrivate, loadTickets, readOwner]);

  const applyOutcome = useCallback(async (p: Pending, data: Record<string, unknown> | null) => {
    setError(null);
    setPending(null);
    readOwner.invalidatePath('/api/support');
    if (p.kind === 'create') {
      setTicketSubject(''); setMessage('');
      showToast(ar ? 'تم إنشاء تذكرة الدعم.' : 'Support ticket created.', 'success');
      await loadTickets(true);
      const ticketId = typeof data?.ticket_id === 'string' ? data.ticket_id : null;
      if (ticketId) { setSelected(ticketId); await loadMessages(ticketId, true); }
      requestAnimationFrame(() => headingRef.current?.focus());
    } else if (p.kind === 'reply') {
      setReply('');
      showToast(ar ? 'تم إرسال الرد.' : 'Reply sent.', 'success');
      await loadMessages(p.ticketId, true);
      requestAnimationFrame(() => replyRef.current?.focus());
    } else {
      showToast(
        p.kind === 'resolve' ? (ar ? 'تم تحديد التذكرة كمحلولة.' : 'Ticket marked resolved.') : (ar ? 'تمت إعادة فتح التذكرة.' : 'Ticket reopened.'),
        'success',
      );
      await loadTickets(true);
    }
  }, [ar, loadMessages, loadTickets, readOwner, showToast]);

  const submit = useCallback(async (p: Pending) => {
    setBusy(true);
    setError(null);
    setPending(p);
    try {
      let data: Record<string, unknown> | null = null;
      if (p.kind === 'create') {
        data = await call({ action: 'create_ticket', subject: p.subject, message: p.message, op: p.op });
      } else if (p.kind === 'reply') {
        data = await call({ action: 'reply', ticket_id: p.ticketId, message: p.message, op: p.op });
      } else {
        data = await call({ action: p.kind, ticket_id: p.ticketId, version: p.version, op: p.op });
      }
      if (!alive.current) return;
      await applyOutcome(p, data);
    } catch (e) {
      if (alive.current) await fail(e);
    } finally {
      if (alive.current) setBusy(false);
    }
  }, [applyOutcome, call, fail]);

  const createTicket = () => {
    const cleanSubject = ticketSubject.trim();
    const cleanMessage = message.trim();
    if (!cleanSubject || !cleanMessage || busy) return;
    submit({ kind: 'create', op: newOperation(), subject: cleanSubject, message: cleanMessage });
  };

  const sendReply = () => {
    const clean = reply.trim();
    if (!selected || !clean || busy) return;
    submit({ kind: 'reply', op: newOperation(), ticketId: selected, message: clean });
  };

  const changeStatus = (kind: 'resolve' | 'reopen') => {
    const ticket = tickets.find(item => item.id === selected);
    if (!ticket || busy) return;
    submit({ kind, op: newOperation(), ticketId: ticket.id, version: ticket.version });
  };

  const retry = () => { if (pending && !busy) submit(pending); };

  const reconcile = async () => {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await call<Record<string, unknown>>({ action: 'reconcile', op: pending.op });
      if (!alive.current) return;
      if (data?.error === 'not_found') { setError('uncommitted'); return; }
      await applyOutcome(pending, data);
    } catch (e) {
      if (alive.current) await fail(e);
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const selectTicket = async (id: string) => {
    setSelected(id);
    setError(null);
    await loadMessages(id);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const selectedTicket = tickets.find(ticket => ticket.id === selected) ?? null;

  return (
    <WorkspaceShell
      role="owner"
      module="operations"
      locale={locale}
      context={t('Academy Owner workspace', 'مساحة مالك الأكاديمية')}
      title={t('Support', 'الدعم')}
      homeHref={`/${locale}/workspace`}
      languageHref={`/${ar ? 'en' : 'ar'}/workspace/${academy}/support`}
      navigation={[{ href: `/${locale}/workspace/${academy}/support`, label: t('Support', 'الدعم'), current: true }]}
      account={<UserButton />}
    >
      <section className="support-workspace" aria-busy={busy || undefined}>
        <header className="apex-studio-head">
          <div className="apex-studio-title">
            <span className="apex-role-badge">{t('Internal support', 'الدعم الداخلي')}</span>
            <h1>{t('Support', 'الدعم')}</h1>
            <p className="support-scope">
              {t('Send questions or report issues directly inside AcademyOS.',
                'أرسل الأسئلة أو البلاغات مباشرة داخل AcademyOS.')}
            </p>
          </div>
        </header>
        <nav className="apex-tabs" aria-label={t('Settings and support', 'الإعدادات والدعم')}>
          <Link href={`/${locale}/workspace/${academy}`} className="tab">
            {t('Workspace setup', 'إعداد مساحة العمل')}
          </Link>
          <Link href={`/${locale}/workspace/${academy}/support`} className="tab active" aria-current="page">
            {t('Support', 'الدعم')}
          </Link>
        </nav>

        {error && (
          <div role="alert" className="support-error apex-recovery-panel">
            <p>{errorText[error]}</p>
            {pending && (error === 'unknown' || error === 'uncommitted' || error === 'limited') && (
              <div className="support-recovery">
                <Button type="button" onClick={retry} disabled={busy}>{t('Retry same request', 'أعد المحاولة بنفس الطلب')}</Button>
                <Button type="button" onClick={reconcile} disabled={busy}>{t('Check original operation', 'تحقق من العملية الأصلية')}</Button>
                <Button type="button" className="ui-button-secondary" onClick={closePending} disabled={busy}>{t('Dismiss', 'تجاهل')}</Button>
              </div>
            )}
          </div>
        )}

        {loading && tickets.length === 0 && !error ? (
          <SkeletonPage variant="directory" delayMs={150} label={t('Loading support…', 'جارٍ تحميل الدعم…')} />
        ) : (
        <div className="support-columns">
          <div className="support-column">
            <section className="apex-focus-card apex-support-composer">
              <h2>{t('New ticket', 'تذكرة جديدة')}</h2>
              <label className="support-field">
                <span>{t('Subject', 'الموضوع')}</span>
                <Input value={ticketSubject} maxLength={200} onChange={e => setTicketSubject(e.target.value)} disabled={busy} />
              </label>
              <label className="support-field">
                <span>{t('Message', 'الرسالة')}</span>
                <textarea value={message} maxLength={4000} onChange={e => setMessage(e.target.value)} rows={3} disabled={busy} style={{ width: '100%' }} />
              </label>
              <div className="support-actions">
                <Button type="button" className="primary" onClick={createTicket} disabled={busy || !ticketSubject.trim() || !message.trim()}>
                  {busy && pending?.kind === 'create' ? t('Creating…', 'جارٍ الإنشاء…') : t('Create ticket', 'إنشاء تذكرة')}
                </Button>
              </div>
            </section>

            <section className="apex-planning-card apex-support-list-card">
              <h2>{t('Tickets', 'التذاكر')}</h2>
              {tickets.length === 0 ? (
                <p className="support-empty">{t('No support tickets yet.', 'لا توجد تذاكر دعم بعد.')}</p>
              ) : (
                <ul className="support-list apex-support-list">
                  {tickets.map(ticket => (
                    <li key={ticket.id}>
                      <button
                        type="button"
                        className={ticket.id === selected ? 'support-ticket apex-support-card support-ticket-selected' : 'support-ticket apex-support-card'}
                        aria-current={ticket.id === selected ? 'true' : undefined}
                        onClick={() => selectTicket(ticket.id)}
                      >
                        <span className="apex-support-card-subject">{ticket.subject}</span>
                        <small className={`apex-role-badge apex-support-status is-${ticket.status}`}>{statusLabel(ticket.status)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="support-column support-thread">
            <section className="apex-planning-card apex-support-thread-card">
              {selectedTicket ? (
                <>
                  <header className="apex-support-thread-head">
                    <h2 ref={headingRef} tabIndex={-1}>{selectedTicket.subject} — {statusLabel(selectedTicket.status)}</h2>
                  </header>
                  <div className="support-messages" role="log">
                    {messagesLoading && messages.length === 0
                      ? <div style={{ display: 'grid', gap: 8 }}><Skeleton height={44} radius={10} /><Skeleton height={44} radius={10} /></div>
                      : messages.length === 0
                        ? <p className="support-empty">{t('No messages in this ticket yet.', 'لا توجد رسائل في هذه التذكرة بعد.')}</p>
                        : messages.map(item => (
                        <article key={item.id} className="support-message apex-thread-item">
                          <small className="apex-thread-meta">{item.author_id} · {new Date(item.created_at).toLocaleString(ar ? 'ar' : 'en')}</small>
                          <p dir="auto">{item.body}</p>
                        </article>
                      ))}
                  </div>
                  <div className="apex-support-reply">
                    <label className="support-field">
                      <span>{t('Reply', 'الرد')}</span>
                      <textarea ref={replyRef} value={reply} maxLength={4000} onChange={e => setReply(e.target.value)} rows={2} disabled={busy} style={{ width: '100%' }} />
                    </label>
                    <div className="support-actions">
                      <Button type="button" className="primary" onClick={sendReply} disabled={busy || !reply.trim()}>
                        {t('Send reply', 'إرسال الرد')}
                      </Button>
                      {selectedTicket.status !== 'resolved'
                        ? <Button type="button" onClick={() => changeStatus('resolve')} disabled={busy}>{t('Resolve', 'حل')}</Button>
                        : <Button type="button" onClick={() => changeStatus('reopen')} disabled={busy}>{t('Reopen', 'إعادة فتح')}</Button>}
                    </div>
                  </div>
                </>
              ) : (
                <p className="support-empty">{t('Select a ticket to read and reply.', 'اختر تذكرة للقراءة والرد.')}</p>
              )}
            </section>
          </div>
        </div>
        )}
      </section>
    </WorkspaceShell>
  );
}
