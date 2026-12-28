'use client';

import { afterCommit } from '../../lib/after-commit';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { FeedbackDetail, FeedbackHistory, FeedbackSummary } from '@/lib/development';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import OwnerDrawer from './OwnerDrawer';

type QueuePayload = {
  items: FeedbackSummary[];
  more: boolean;
};

type Props = {
  locale: string;
  academy: string;
  initialEvent?: string;
  initialPlayer?: string;
};

async function devApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/development', {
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

export default function OwnerDevelopmentApp({ locale, academy, initialEvent, initialPlayer }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();
  const subject = useWorkspaceSubject() ?? 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const storageKey = `academyos:owner-dev:${subject}:${academy}`;

  const [scope, setScope] = useState<'submitted' | 'all'>('submitted');
  const [items, setItems] = useState<FeedbackSummary[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState<FeedbackDetail | null>(null);
  const [history, setHistory] = useState<FeedbackHistory[]>([]);
  const [reason, setReason] = useState('');
  const [actionKind, setActionKind] = useState<'return' | 'withdraw' | null>(null);
  const [pendingOp, setPendingOp] = useState<{ event: string; player: string; operation: string } | null>(null);

  const loadQueue = useCallback(async (append = false, nextScope?: 'submitted' | 'all', forceFresh = false) => {
    const activeScope = nextScope ?? scope;
    if (!append && items.length === 0) setLoading(true);
    setError('');
    try {
      const after = append ? items.at(-1)?.id : undefined;
      const ac = new AbortController();
      const data = await readOwner.read<QueuePayload>(
        'owner',
        '/api/development',
        { action: 'queue', scope: activeScope, ...(after ? { after } : {}) },
        ac.signal,
        { forceFresh: forceFresh || append },
      );
      setItems(prev => (append ? [...prev, ...data.items] : data.items));
      setMore(Boolean(data.more));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [items, readOwner, scope]);

  const openDetail = useCallback(async (event: string, player: string) => {
    setBusy(true);
    setActionKind(null);
    setReason('');
    setHistory([]);
    try {
      const [d, h] = await Promise.allSettled([
        devApi<FeedbackDetail>({ action: 'detail', academy, event, player }),
        devApi<{ items?: FeedbackHistory[] }>({ action: 'history', academy, event, player }),
      ]);
      if (d.status !== 'fulfilled') throw new Error('unavailable');
      setDetail(d.value);
      if (h.status === 'fulfilled' && Array.isArray(h.value?.items)) {
        setHistory(h.value.items);
      }
    } catch {
      showToast(t('Could not load feedback details.', 'تعذر تحميل تفاصيل التقييم.'), 'error');
    } finally {
      setBusy(false);
    }
  }, [academy, showToast, t]);

  useEffect(() => {
    return afterCommit(() => {
      void loadQueue(false, scope);
      try {
        const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
        if (raw && typeof raw.operation === 'string' && typeof raw.event === 'string' && typeof raw.player === 'string') {
          setPendingOp(raw);
        }
      } catch { /* ignore */ }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, scope, storageKey]);

  const reconcile = async () => {
    if (!pendingOp || busy) return;
    setBusy(true);
    try {
      await devApi({ action: 'operation', academy, event: pendingOp.event, player: pendingOp.player, operation: pendingOp.operation });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original decision reconciled.', 'تم التحقق من القرار الأصلي.'), 'success');
      await loadQueue(false, scope);
    } catch {
      showToast(t('Still checking original operation — do not duplicate.', 'لا يزال التحقق جارياً — لا تكرر العملية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    return afterCommit(() => {
      if (initialEvent && initialPlayer) {
        void openDetail(initialEvent, initialPlayer);
      }
    });
  }, [initialEvent, initialPlayer, openDetail]);

  const runDecision = async (command: 'publish' | 'return' | 'withdraw') => {
    if (!detail || pendingOp) return;
    setBusy(true);
    const opRecord = { event: detail.event, player: detail.player, operation: crypto.randomUUID() };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(opRecord));
      setPendingOp(opRecord);
      await devApi({
        action: 'command',
        academy,
        event: detail.event,
        player: detail.player,
        command,
        version: detail.version,
        fields: {},
        language: detail.language ?? (ar ? 'ar' : 'en'),
        reason: command === 'publish' ? '' : reason.trim(),
        operation: opRecord.operation,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(
        command === 'publish'
          ? t('Feedback published to family.', 'تم نشر التقييم لولي الأمر.')
          : command === 'return'
            ? t('Feedback returned to trainer.', 'تمت إعادة التقييم للمدرب.')
            : t('Published feedback withdrawn.', 'تم سحب التقييم المنشور.'),
        'success',
      );
      setDetail(null);
      setActionKind(null);
      setReason('');
      await loadQueue(false, scope);
    } catch {
      showToast(t('Decision did not confirm — check original operation.', 'لم يتأكد القرار — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{t('Player progress', 'تطور اللاعبين')}</span>
          <h1 className="ao-title">{t('Development & feedback', 'التطور والتقييمات')}</h1>
          <p className="ao-subtitle">
            {t('Review trainer-submitted player feedback before publishing to authorized guardians.', 'راجع تقييمات المدربين قبل نشرها لأولياء الأمور المصرح لهم.')}
          </p>
        </div>
        <div className="ao-actions">
          <button type="button" className="ao-btn" disabled={loading} onClick={() => void loadQueue(false)}>
            {t('Refresh', 'تحديث')}
          </button>
        </div>
      </header>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <div>
            <strong>{t('Check the original operation', 'التحقق من العملية الأصلية')}</strong>
            <div style={{ fontSize: 12 }}><bdi>{pendingOp.operation}</bdi></div>
          </div>
          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void reconcile()}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          {error === 'denied' ? t('You do not have permission to review development feedback.', 'ليس لديك صلاحية لمراجعة تقييمات التطور.') : t('Could not load development queue.', 'تعذر تحميل قائمة التقييمات.')}
        </div>
      )}

      {loading && items.length === 0 ? (
        <SkeletonPage variant="directory" delayMs={100} label={t('Loading development queue…', 'جارٍ تحميل قائمة التطور…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar">
            <div className="ao-tabs" role="tablist">
              <button type="button" role="tab" className="ao-tab" aria-selected={scope === 'submitted'} onClick={() => setScope('submitted')}>
                {t('Submitted for review', 'مقدّمة للمراجعة')}
              </button>
              <button type="button" role="tab" className="ao-tab" aria-selected={scope === 'all'} onClick={() => setScope('all')}>
                {t('All records', 'كل السجلات')}
              </button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="ao-empty">{t('No development feedback items in this queue.', 'لا توجد تقييمات في هذه القائمة.')}</div>
          ) : (
            <div className="ao-list">
              {items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="ao-row"
                  onClick={() => {
                    if (item.event_id && item.player_id) void openDetail(item.event_id, item.player_id);
                  }}
                >
                  <div>
                    <div className="ao-row-title"><bdi>{item.name ?? item.id}</bdi></div>
                    <div className="ao-row-sub">
                      {item.title ?? ''}{item.branch ? ` · ${item.branch}` : ''}
                    </div>
                  </div>
                  <span className={`ao-pill ao-pill--${item.state === 'published' ? 'ok' : item.state === 'submitted' ? 'warn' : 'neutral'}`}>
                    {item.state ?? '—'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {more && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void loadQueue(true)}>
                {t('Load more', 'تحميل المزيد')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* RIGHT DRAWER: REVIEW & PUBLISH FEEDBACK */}
      <OwnerDrawer
        open={Boolean(detail)}
        onClose={() => { setActionKind(null); setDetail(null); }}
        eyebrow={t('Development review', 'مراجعة التقييم')}
        title={detail?.name ?? ''}
        subtitle={detail ? `${detail.title} · ${detail.branch}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={detail && detail.owner ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {detail.state === 'submitted' && (
              <>
                <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy} onClick={() => void runDecision('publish')}>
                  {t('Publish to family', 'نشر لولي الأمر')}
                </button>
                <button type="button" className="ao-btn" disabled={busy} onClick={() => setActionKind('return')}>
                  {t('Return', 'إعادة للمدرب')}
                </button>
              </>
            )}
            {detail.state === 'published' && (
              <button type="button" className="ao-btn" style={{ width: '100%' }} disabled={busy} onClick={() => setActionKind('withdraw')}>
                {t('Withdraw published feedback', 'سحب التقييم المنشور')}
              </button>
            )}
          </div>
        ) : undefined}
      >
        {detail && (
          <>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{detail.state ?? '—'}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Sport', 'الرياضة')}</div><div className="ao-kv-v">{detail.sport}</div></div>
            </div>

            {detail.fields && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="ao-kv"><div className="ao-kv-k">{t('Strengths', 'نقاط القوة')}</div><div style={{ fontSize: 13, marginTop: 4 }}>{detail.fields.strengths || '—'}</div></div>
                <div className="ao-kv"><div className="ao-kv-k">{t('Focus areas', 'مجالات التركيز')}</div><div style={{ fontSize: 13, marginTop: 4 }}>{detail.fields.focus || '—'}</div></div>
                <div className="ao-kv"><div className="ao-kv-k">{t('Next steps', 'الخطوات التالية')}</div><div style={{ fontSize: 13, marginTop: 4 }}>{detail.fields.next || '—'}</div></div>
                {detail.fields.private && (
                  <div className="ao-alert">
                    <strong>{t('Private internal note (never shown to family)', 'ملاحظة داخلية خاصة (لا تظهر للأسرة)')}</strong>
                    <div style={{ marginTop: 4 }}>{detail.fields.private}</div>
                  </div>
                )}
              </div>
            )}

            {actionKind && (
              <div className="ao-alert" style={{ display: 'grid', gap: 10 }}>
                <strong>{actionKind === 'return' ? t('Return reason (required)', 'سبب الإعادة (مطلوب)') : t('Withdrawal reason (required)', 'سبب السحب (مطلوب)')}</strong>
                <input className="ao-input" value={reason} maxLength={1000} onChange={e => setReason(e.target.value)} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !reason.trim()} onClick={() => void runDecision(actionKind)}>
                    {t('Confirm', 'تأكيد')}
                  </button>
                  <button type="button" className="ao-btn ao-btn--sm" onClick={() => setActionKind(null)}>{t('Cancel', 'إلغاء')}</button>
                </div>
              </div>
            )}

            {history.length > 0 && (
              <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
                <div className="ao-kpi-label">{t('REVISION HISTORY', 'سجل المراجعات')}</div>
                {history.map(h => (
                  <div key={`${h.version}-${h.revision}`} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 12.5 }}>
                    <div style={{ fontWeight: 700 }}>{h.kind} · v{h.version}</div>
                    <div style={{ color: 'var(--ao-muted)', marginTop: 2 }}><bdi>{h.created_at.slice(0, 16).replace('T', ' ')}</bdi></div>
                    {h.reason && <div style={{ marginTop: 4 }}>{h.reason}</div>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </OwnerDrawer>
    </div>
  );
}
