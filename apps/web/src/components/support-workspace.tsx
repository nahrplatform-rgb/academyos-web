'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import WorkspacePanes from './workspace-panes';
import { useConfirmDialog } from './ui/confirm-dialog';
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
  return <SupportThread key={`${academy}:${subject}`} academy={academy} locale={locale} subject={subject} />;
}

function SupportThread({academy, locale, subject}: {academy: string; locale: string; subject: string}) {
  const readOwner = useWorkspaceReadOwner(subject || 'anonymous', academy);
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const router = useRouter();
  const [composing, setComposing] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const subjectField = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [message, setMessage] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const reply = selected ? drafts[selected] ?? '' : '';
  const messageRead = useRef<AbortController | null>(null);
  const [readError, setReadError] = useState<'list' | 'thread' | null>(null);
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
    messageRead.current?.abort();
    setDrafts({});
    setReadError(null);
    setTickets([]);
    setSelected(null);
    setMessages([]);
  }, []);

  const loadTickets = useCallback(async () => {
    setReadError(null);
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const data = subject
        ? await readOwner.read<Ticket[]>(
            'owner',
            '/api/support',
            { action: 'list_tickets', academy_id: academy },
            controller.signal,
            {forceFresh: true},
          )
        : await call<Ticket[]>({ action: 'list_tickets' });
      if (!alive.current || controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new ApiError('unavailable');
      setTickets(data);
      return data;
    } catch (e) {
      if (!alive.current || controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return;
      const code = e instanceof WorkspaceReadFailure
        ? (e.status === 401 || e.status === 403 || e.code === 'denied' ? 'denied' : e.code)
        : e instanceof ApiError ? e.code : 'unavailable';
      if (code === 'denied') {
        clearPrivate();
        setError('refused');
      } else {
        setReadError('list');
      }
    } finally {
      controllers.current.delete(controller);
    }
  }, [academy, call, clearPrivate, readOwner, subject]);

  const loadMessages = useCallback(async (ticketId: string) => {
    messageRead.current?.abort();
    setReadError(null);
    setMessages([]);
    const controller = new AbortController();
    controllers.current.add(controller);
    messageRead.current = controller;
    setMessagesLoading(true);
    try {
      const data = subject
        ? await readOwner.read<Message[]>(
            'owner',
            '/api/support',
            { action: 'list_messages', academy_id: academy, ticket_id: ticketId },
            controller.signal,
            {forceFresh: true},
          )
        : await call<Message[]>({ action: 'list_messages', ticket_id: ticketId });
      if (!alive.current || controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new ApiError('unavailable');
      // Every ticket is created with a first message. An empty protected read
      // also represents lost scope, so don't enable a reply or expose a draft.
      if (!data.length) { clearPrivate(); setError('refused'); return false; }
      setMessages(data);
      return true;
    } catch (e) {
      if (!alive.current || controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return;
      const code = e instanceof WorkspaceReadFailure
        ? (e.status === 401 || e.status === 403 || e.code === 'denied' ? 'denied' : e.code)
        : e instanceof ApiError ? e.code : 'unavailable';
      if (code === 'denied') {
        clearPrivate();
        setError('refused');
      } else {
        setReadError('thread');
      }
    } finally {
      controllers.current.delete(controller);
      if (alive.current && messageRead.current === controller) setMessagesLoading(false);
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

  const locked = busy || Boolean(pending);
  const dirty = Boolean(ticketSubject || message || Object.values(drafts).some(Boolean));
  useEffect(() => {
    if (!dirty && !locked) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, locked]);

  function guardNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (locked) { event.preventDefault(); return; }
    if (!dirty) return;
    event.preventDefault();
    const href = event.currentTarget.getAttribute('href');
    if (!href) return;
    void confirm({
      title: t('Leave support?', 'مغادرة الدعم؟'),
      description: t('Unsent ticket and reply drafts will be discarded.', 'ستفقد مسودات التذاكر والردود غير المرسلة.'),
      confirmLabel: t('Discard drafts', 'تجاهل المسودات'), cancelLabel: t('Keep editing', 'متابعة التحرير'),
      tone: 'destructive',
    }).then(discard => { if (discard && alive.current) router.push(href); });
  }

  const threadLocked = locked || loading || messagesLoading || Boolean(readError);
  const closePending = () => {
    if (error === 'uncommitted') { setPending(null); setError(null); }
  };

  const fail = useCallback(async (e: unknown) => {
    const code = e instanceof ApiError ? e.code : 'unavailable';
    // Only a definitive answer retires the original operation. A transport or
    // provider failure keeps it so the caller can retry or reconcile it.
    if (['invalid', 'denied', 'not_found', 'conflict', 'stale'].includes(code)) setPending(null);
    if (code === 'stale') {
      readOwner.invalidatePath('/api/support');
      setError('stale');
      await loadTickets();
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
      setComposing(false);
      setTicketSubject(''); setMessage('');
      showToast(ar ? 'تم إنشاء تذكرة الدعم.' : 'Support ticket created.', 'success');
      const ticketId = typeof data?.ticket_id === 'string' ? data.ticket_id : null;
      setSelected(ticketId);
      setMessages([]);
      const saved = await loadTickets();
      if (ticketId && saved?.some(ticket => ticket.id === ticketId) && await loadMessages(ticketId)) {
        requestAnimationFrame(() => headingRef.current?.focus());
      }
    } else if (p.kind === 'reply') {
      setDrafts(previous => ({...previous, [p.ticketId]: ''}));
      showToast(ar ? 'تم إرسال الرد.' : 'Reply sent.', 'success');
      if (await loadMessages(p.ticketId)) requestAnimationFrame(() => replyRef.current?.focus());
    } else {
      showToast(
        p.kind === 'resolve' ? (ar ? 'تم تحديد التذكرة كمحلولة.' : 'Ticket marked resolved.') : (ar ? 'تمت إعادة فتح التذكرة.' : 'Ticket reopened.'),
        'success',
      );
      await loadTickets();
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
    if (!cleanSubject || !cleanMessage || threadLocked) return;
    submit({ kind: 'create', op: newOperation(), subject: cleanSubject, message: cleanMessage });
  };

  const sendReply = () => {
    const clean = reply.trim();
    if (!selected || !clean || threadLocked) return;
    submit({ kind: 'reply', op: newOperation(), ticketId: selected, message: clean });
  };

  const changeStatus = (kind: 'resolve' | 'reopen') => {
    const ticket = tickets.find(item => item.id === selected);
    if (!ticket || threadLocked) return;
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
      await applyOutcome(pending, data);
    } catch (e) {
      if (alive.current && e instanceof ApiError && e.code === 'not_found') {
        setError('uncommitted');
        return;
      }
      if (alive.current) await fail(e);
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const selectTicket = async (id: string) => {
    if (locked || loading) return;
    setComposing(false);
    setSelected(id);
    setError(null);
    if (await loadMessages(id)) requestAnimationFrame(() => headingRef.current?.focus());
  };

  const retryRead = async () => {
    if (readError === 'list') {
      setLoading(true);
      const list = await loadTickets();
      setLoading(false);
      if (!selected || !list?.some(ticket => ticket.id === selected)) return;
    }
    if (selected) await selectTicket(selected);
  };
  const selectedTicket = tickets.find(ticket => ticket.id === selected) ?? null;

  const otherAuthors = [...new Set(messages.map(row => row.author_id).filter(id => id !== subject))];
  const author = (id: string) => id === subject ? t('You', 'أنت') :
    `${t('Academy member', 'عضو الأكاديمية')} ${new Intl.NumberFormat(ar ? 'ar-EG' : 'en').format(otherAuthors.indexOf(id)+1)}`;

  function closeThread() {
    if (locked) return;
    const source = selected;
    messageRead.current?.abort();
    setMessagesLoading(false);
    setSelected(null);
    setMessages([]);
    if (readError === 'thread') setReadError(null);
    requestAnimationFrame(() => {
      const row = Array.from(list.current?.querySelectorAll('button') ?? []).find(item => item.dataset.ticket === source);
      (row ?? createButton.current)?.focus();
    });
  }
  function compose() {
    if (locked) return;
    closeThread();
    setComposing(true);
    requestAnimationFrame(() => subjectField.current?.focus());
  }
  const notices = <>
        {error && (
          <div role="alert" className="support-error apex-recovery-panel">
            <p>{errorText[error]}</p>
            {pending && (error === 'unknown' || error === 'uncommitted' || error === 'limited') && (
              <div className="support-recovery">
                <Button type="button" onClick={retry} disabled={busy}>{t('Retry same request', 'أعد المحاولة بنفس الطلب')}</Button>
                <Button type="button" onClick={reconcile} disabled={busy}>{t('Check original operation', 'تحقق من العملية الأصلية')}</Button>
                {error === 'uncommitted' && <Button type="button" className="ui-button-secondary" onClick={closePending} disabled={busy}>{t('Dismiss', 'تجاهل')}</Button>}
              </div>
            )}
          </div>
        )}

        {readError && <div role="alert" className="support-error apex-recovery-panel">
          <p>{readError === 'list' ? t('Tickets could not be loaded.', 'تعذّر تحميل التذاكر.') : t('Messages could not be loaded.', 'تعذّر تحميل الرسائل.')}</p>
          <Button type="button" onClick={retryRead} disabled={locked || loading}>{t('Retry loading', 'إعادة التحميل')}</Button>
        </div>}
  </>;
  const thread = <section className="support-conversation" aria-busy={busy || undefined}>
    {selected && notices}
    {readError === 'list' ? null : selectedTicket ? (
                <>
                  <header className="apex-support-thread-head">
                    <h2 ref={headingRef} tabIndex={-1} dir="auto">{selectedTicket.subject} — {statusLabel(selectedTicket.status)}</h2>
                  </header>
                  <div className="support-messages" role="log" aria-busy={messagesLoading}>
                    {messagesLoading && messages.length === 0
                      ? <div style={{ display: 'grid', gap: 8 }}><Skeleton height={44} radius={10} /><Skeleton height={44} radius={10} /></div>
                      : readError ? null : messages.length === 0
                        ? <p className="support-empty">{t('No messages in this ticket yet.', 'لا توجد رسائل في هذه التذكرة بعد.')}</p>
                        : messages.map(item => (
                        <article key={item.id} className="support-message apex-thread-item">
                          <small className="apex-thread-meta">{author(item.author_id)} · {new Date(item.created_at).toLocaleString(ar ? 'ar' : 'en')}</small>
                          <p dir="auto">{item.body}</p>
                        </article>
                      ))}
                  </div>
                  <div className="apex-support-reply">
                    <label className="support-field">
                      <span>{t('Reply', 'الرد')}</span>
                      <textarea ref={replyRef} value={messagesLoading || readError ? '' : reply} maxLength={4000} onChange={e => {
                        const value = e.target.value;
                        setDrafts(previous => ({...previous, [selectedTicket.id]: value}));
                      }} rows={2} disabled={threadLocked} style={{ width: '100%' }} />
                    </label>
                    <div className="support-actions">
                      <Button type="button" className="primary" onClick={sendReply} disabled={threadLocked || !reply.trim()}>
                        {t('Send reply', 'إرسال الرد')}
                      </Button>
                      {selectedTicket.status !== 'resolved'
                        ? <Button type="button" onClick={() => changeStatus('resolve')} disabled={threadLocked}>{t('Resolve', 'حل')}</Button>
                        : <Button type="button" onClick={() => changeStatus('reopen')} disabled={threadLocked}>{t('Reopen', 'إعادة فتح')}</Button>}
                    </div>
                  </div>
                </>
              ) : (
                <p className="support-empty">{t('Select a ticket to read and reply.', 'اختر تذكرة للقراءة والرد.')}</p>
              )}
  </section>;

  return (
    <WorkspaceShell
      role="owner"
      module="operations"
      locale={locale}
      context={t('Academy workspace', 'مساحة الأكاديمية')}
      title={t('Support', 'الدعم')}
      homeHref={`/${locale}/workspace`}
      languageHref={`/${ar ? 'en' : 'ar'}/workspace/${academy}/support`}
      onNavigate={guardNavigation}
      navigation={[{ href: `/${locale}/workspace/${academy}/support`, label: t('Support', 'الدعم'), current: true }]}
      account={<UserButton />}
    >
      <WorkspacePanes arabic={ar} title={t('Ticket', 'التذكرة')} inspector={thread}
        selected={Boolean(selected)} selectionKey={selected ?? ''} blocked={locked} onBack={closeThread}>
        <section className="support-workspace" aria-busy={busy || undefined}>
          <header className="task-header">
            <div>
              <span className="eyebrow">{t('Academy service', 'خدمة الأكاديمية')}</span>
              <h1>{t('Support', 'الدعم')}</h1>
              <p className="support-scope">
                {t('Active members of this academy can read and reply to these tickets.',
                  'يمكن للأعضاء النشطين في هذه الأكاديمية قراءة التذاكر والرد عليها.')}
              </p>
            </div>
            <Button type="button" ref={createButton} className="primary" disabled={locked || loading || readError === 'list'} onClick={compose}>
              {ticketSubject || message ? t('Continue ticket', 'متابعة التذكرة') : t('New ticket', 'تذكرة جديدة')}
            </Button>
          </header>
          {!selected && notices}
          {loading && tickets.length === 0 && !error ? (
            <>
              <p role="status">{t('Loading…', 'جارٍ التحميل…')}</p>
              <SkeletonPage variant="directory" delayMs={150} label={t('Loading support…', 'جارٍ تحميل الدعم…')} />
            </>
          ) : readError !== 'list' && <>
            {(composing || !tickets.length) && (
              <section className="apex-focus-card apex-support-composer">
              <h2>{t('New ticket', 'تذكرة جديدة')}</h2>
              <label className="support-field">
                <span>{t('Subject', 'الموضوع')}</span>
                <Input ref={subjectField} value={ticketSubject} maxLength={200} onChange={e => setTicketSubject(e.target.value)} disabled={locked} />
              </label>
              <label className="support-field">
                <span>{t('Message', 'الرسالة')}</span>
                <textarea value={message} maxLength={4000} onChange={e => setMessage(e.target.value)} rows={3} disabled={locked} style={{ width: '100%' }} />
              </label>
              <div className="support-actions">
                <Button type="button" className="primary" onClick={createTicket} disabled={threadLocked || !ticketSubject.trim() || !message.trim()}>
                  {busy && pending?.kind === 'create' ? t('Creating…', 'جارٍ الإنشاء…') : t('Create ticket', 'إنشاء تذكرة')}
                </Button>
                {tickets.length > 0 && <Button type="button" disabled={locked} onClick={() => {
                  setComposing(false);
                  createButton.current?.focus();
                }}>{t('Back to tickets', 'العودة إلى التذاكر')}</Button>}
              </div>
            </section>
            )}
            <section className="apex-planning-card apex-support-list-card">
              <h2 className="visually-hidden">{t('Tickets', 'التذاكر')}</h2>
              {error === 'refused' ? null : tickets.length === 0 ? (
                <p className="support-empty">{t('No support tickets yet.', 'لا توجد تذاكر دعم بعد.')}</p>
              ) : (
                <ul ref={list} className="support-list apex-support-list">
                  {tickets.map(ticket => (
                    <li key={ticket.id}>
                      <button type="button" data-ticket={ticket.id} className="support-ticket apex-support-card"
                        aria-current={ticket.id === selected ? 'true' : undefined} disabled={locked || loading}
                        onClick={() => selectTicket(ticket.id)}>
                        <span className="apex-support-card-subject" dir="auto">{ticket.subject}</span>
                        <small>
                          {drafts[ticket.id] && <span>{t('Unsent reply', 'رد غير مرسل')} · </span>}
                          <span className={`apex-role-badge apex-support-status is-${ticket.status}`}>{statusLabel(ticket.status)}</span>
                        </small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>}
          <Link href={`/${locale}/workspace/${academy}`} onClick={guardNavigation} className="btn">
            {t('Workspace setup', 'إعداد مساحة العمل')}
          </Link>
        </section>
      </WorkspacePanes>
    </WorkspaceShell>
  );
}
