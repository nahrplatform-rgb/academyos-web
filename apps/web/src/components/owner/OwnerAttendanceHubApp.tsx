'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import QrCamera from '../qr-camera';
import TrainerArrivalPanel, { type TrainerArrivalHandle } from '../trainer-arrival-panel';
import { sessionTime } from '@/lib/experience-format';
import { qrCodePattern, staffQrPattern, type QrContext, type QrMatch, type QrSession } from '@/lib/qr-attendance';
import type { CorrectionDetail, CorrectionHistory, CorrectionRow } from '@/lib/corrections';
import OwnerDrawer from './OwnerDrawer';

type AttendanceTab = 'scan' | 'corrections' | 'settings';
type StaffMember = { id: string; name: string; card?: string | null };
type StaffArrival = { id: string; staff: string; staffName?: string; arrivedAt?: string; status?: string };
type StaffContext = { staff?: StaffMember[]; arrivals?: StaffArrival[]; events?: Array<{ id: string; name: string; day: string }> };

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    const code = res.status === 401 ? 'sign_in_required' : res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable';
    throw new Error(code);
  }
  return json.data as T;
}

export default function OwnerAttendanceHubApp({
  locale,
  academy,
  initialTab,
  initialDay,
}: {
  locale: string;
  academy: string;
  initialTab: AttendanceTab;
  initialDay?: string;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;

  const [ctx, setCtx] = useState<QrContext | null>(null);
  const [day, setDay] = useState(initialDay || new Date().toISOString().slice(0, 10));
  const [sessions, setSessions] = useState<QrSession[]>([]);
  const [staffCtx, setStaffCtx] = useState<StaffContext | null>(null);
  const [corrections, setCorrections] = useState<CorrectionRow[]>([]);
  const [corrScope, setCorrScope] = useState<'pending' | 'all'>('pending');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Player QR check-in state
  const [playerQr, setPlayerQr] = useState('');
  const [qrMatches, setQrMatches] = useState<QrMatch[]>([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [trainerBlocked, setTrainerBlocked] = useState(false);
  const trainerRef = useRef<TrainerArrivalHandle | null>(null);

  // Staff QR check-in state
  const [staffQr, setStaffQr] = useState('');
  const [manualStaffId, setManualStaffId] = useState('');
  const [manualEventId, setManualEventId] = useState('');
  const [manualReason, setManualReason] = useState('');

  // Settings form state
  const [winTargetEvent, setWinTargetEvent] = useState('');
  const [winBefore, setWinBefore] = useState('30');
  const [winAfter, setWinAfter] = useState('30');

  // Correction review drawer
  const [selectedCorr, setSelectedCorr] = useState<CorrectionDetail | null>(null);
  const [corrHistory, setCorrHistory] = useState<CorrectionHistory['items']>([]);
  const [decisionReason, setDecisionReason] = useState('');

  // Pending operation recovery
  const opStorageKey = `academyos:att-hub-op:${subject}:${academy}`;
  const [pendingOp, setPendingOp] = useState<{ kind: 'settings' | 'correction'; context: string; event?: string; op: string } | null>(null);

  const loadHub = useCallback(async (targetDay = day, targetCorrScope = corrScope) => {
    setLoading(true);
    setError('');
    try {
      const qCtx = await postJson<QrContext>('/api/qr', { action: 'context', academy });
      setCtx(qCtx);
      setWinBefore(String(qCtx.settings.before));
      setWinAfter(String(qCtx.settings.after));

      const [sessRes, corrRes, stRes] = await Promise.allSettled([
        postJson<{ items: QrSession[] }>('/api/qr', {
          action: 'sessions',
          academy,
          branch: qCtx.branch,
          day: targetDay,
          after_at: null,
          after_id: null,
        }),
        postJson<{ items: CorrectionRow[] }>('/api/attendance', {
          action: 'correction_list',
          academy,
          event: null,
          scope: targetCorrScope,
          after_at: null,
          after_id: null,
        }),
        postJson<StaffContext>('/api/trainer-compensation', {
          action: 'staff_context',
          academy,
          branch: qCtx.branch,
        }),
      ]);

      if (sessRes.status === 'fulfilled') setSessions(sessRes.value.items ?? []);
      if (corrRes.status === 'fulfilled') setCorrections(corrRes.value.items ?? []);
      if (stRes.status === 'fulfilled') setStaffCtx(stRes.value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [academy, corrScope, day]);

  useEffect(() => {
    void loadHub(day, corrScope);
    try {
      const raw = JSON.parse(sessionStorage.getItem(opStorageKey) ?? 'null');
      if (raw?.op) setPendingOp(raw);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, day, corrScope]);

  const handleResolvePlayerQr = async (codeOverride?: string) => {
    const code = (codeOverride ?? playerQr).trim();
    if (!ctx || !qrCodePattern.test(code) || sessions.length === 0 || busy) return;
    setBusy(true);
    setError('');
    try {
      const matches = await postJson<QrMatch[]>('/api/qr', {
        action: 'resolve',
        academy,
        branch: ctx.branch,
        events: sessions.slice(0, 25).map(s => s.id),
        code,
      });
      setQrMatches(Array.isArray(matches) ? matches : []);
      if (!Array.isArray(matches) || matches.length === 0) {
        showToast(t('No matching player found in selected sessions.', 'لم يُعثر على لاعب مطابق في حصص هذا اليوم.'), 'info');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleCameraCode = (scanned: string) => {
    const clean = scanned.trim();
    if (staffQrPattern.test(clean)) {
      trainerRef.current?.scan(clean);
      return;
    }
    if (qrCodePattern.test(clean)) {
      setPlayerQr(clean);
      void handleResolvePlayerQr(clean);
    }
  };

  const handleCapturePlayerQr = async (match: QrMatch) => {
    if (!ctx || busy) return;
    setBusy(true);
    setError('');
    try {
      await postJson('/api/qr', {
        action: 'capture',
        academy,
        branch: ctx.branch,
        events: sessions.slice(0, 25).map(s => s.id),
        code: playerQr.trim(),
        chosen: match.event,
        op: crypto.randomUUID(),
      });
      showToast(t(`Marked ${match.name} present.`, `تم تسجيل حضور ${match.name}.`), 'success');
      setPlayerQr('');
      setQrMatches([]);
      await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleStaffQrArrival = async () => {
    if (!ctx || !staffQrPattern.test(staffQr.trim()) || busy) return;
    setBusy(true);
    setError('');
    try {
      await postJson('/api/trainer-compensation', {
        action: 'staff_arrival',
        academy,
        operation: crypto.randomUUID(),
        branch: ctx.branch,
        code: staffQr.trim(),
        event: null,
      });
      showToast(t('Trainer arrival recorded.', 'تم تسجيل حضور المدرب.'), 'success');
      setStaffQr('');
      await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleManualStaffArrival = async () => {
    if (!ctx || !manualStaffId || !manualEventId || !manualReason.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await postJson('/api/trainer-compensation', {
        action: 'staff_arrival',
        academy,
        operation: crypto.randomUUID(),
        branch: ctx.branch,
        staff: manualStaffId,
        event: manualEventId,
        reason: manualReason.trim(),
      });
      showToast(t('Manual trainer arrival recorded.', 'تم تسجيل وصول المدرب يدوياً.'), 'success');
      setManualReason('');
      await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const openCorrection = async (row: CorrectionRow) => {
    setBusy(true);
    setDecisionReason('');
    setCorrHistory([]);
    try {
      const [detRes, histRes] = await Promise.allSettled([
        postJson<CorrectionDetail>('/api/attendance', {
          action: 'correction_detail',
          academy,
          event: row.event,
          request: row.id,
        }),
        postJson<CorrectionHistory>('/api/attendance', {
          action: 'correction_history',
          academy,
          event: row.event,
          request: row.id,
          after_at: null,
          after_id: null,
        }),
      ]);
      if (detRes.status === 'fulfilled') setSelectedCorr(detRes.value);
      if (histRes.status === 'fulfilled') setCorrHistory(histRes.value.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const decideCorrection = async (choice: 'approved' | 'rejected') => {
    if (!selectedCorr || !decisionReason.trim() || busy) return;
    const op = crypto.randomUUID();
    const rec = { kind: 'correction' as const, context: 'correction', event: selectedCorr.event, op };
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(opStorageKey, JSON.stringify(rec));
      setPendingOp(rec);
      await postJson('/api/attendance', {
        action: 'correction_decide',
        academy,
        event: selectedCorr.event,
        request: selectedCorr.id,
        choice,
        reason: decisionReason.trim(),
        op,
      });
      sessionStorage.removeItem(opStorageKey);
      setPendingOp(null);
      setSelectedCorr(null);
      setDecisionReason('');
      showToast(
        choice === 'approved' ? t('Correction approved.', 'تمت الموافقة على التصحيح.') : t('Correction rejected.', 'تم رفض طلب التصحيح.'),
        'success',
      );
      await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const saveWindowSettings = async () => {
    if (!ctx || busy) return;
    const b = Number(winBefore);
    const a = Number(winAfter);
    if (!Number.isSafeInteger(b) || b < 0 || b > 180 || !Number.isSafeInteger(a) || a < 0 || a > 180) {
      setError('invalid');
      return;
    }
    const targetSession = winTargetEvent ? sessions.find(s => s.id === winTargetEvent) : null;
    const op = crypto.randomUUID();
    const rec = { kind: 'settings' as const, context: 'settings', op };
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(opStorageKey, JSON.stringify(rec));
      setPendingOp(rec);
      await postJson('/api/qr', {
        action: 'window_change',
        academy,
        event: targetSession ? targetSession.id : null,
        version: targetSession ? targetSession.window.version : ctx.settings.version,
        before: b,
        after: a,
        op,
      });
      sessionStorage.removeItem(opStorageKey);
      setPendingOp(null);
      showToast(t('Check-in window saved.', 'تم حفظ نافذة تسجيل الحضور.'), 'success');
      await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const errText = (code: string) => ({
    denied: t('Attendance access is unavailable.', 'الوصول إلى الحضور غير متاح.'),
    invalid: t('Check the entered QR code, minutes (0–180), or reason.', 'تحقق من رمز QR أو الدقائق (0–180) أو السبب.'),
    conflict: t('This record changed elsewhere. Refresh and review.', 'تغير السجل في مكان آخر. حدّث للمراجعة.'),
  })[code] ?? t('Could not complete attendance action. Try again.', 'تعذر إتمام إجراء الحضور. حاول مجدداً.');

  const totalMarked = sessions.reduce((sum, s) => sum + (s.present ?? 0), 0);
  const totalRoster = sessions.reduce((sum, s) => sum + (s.roster_count ?? 0), 0);
  const pendingCorrCount = corrections.filter(c => c.state === 'pending').length;

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{ctx?.branch_name ?? t('Field attendance', 'الحضور الميداني')}</span>
          <h1 className="ao-title">{t('Attendance & QR', 'الحضور ورموز QR')}</h1>
          <p className="ao-subtitle">
            {t('Open live session registers, scan player & coach QR cards, approve corrections, and configure check-in windows.', 'افتح سجلات الحضور الحية، امسح بطاقات QR للاعبين والمدربين، اعتمد التصحيحات واضبط نوافذ التسجيل.')}
          </p>
        </div>
        <div className="ao-actions">
          <input
            type="date"
            className="ao-input"
            value={day}
            onChange={e => setDay(e.target.value)}
            aria-label={t('Session date', 'تاريخ الحصة')}
          />
          <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void loadHub(day, corrScope)}>
            {t('Refresh', 'تحديث')}
          </button>
          <Link href={`${base}/calendar`} className="ao-btn ao-btn--primary ao-btn--sm">
            {t('Calendar →', 'التقويم ←')}
          </Link>
        </div>
      </header>

      {/* Clean 3-tab Attendance Hub */}
      <nav className="ao-pill-tabs" aria-label={t('Attendance sections', 'أقسام الحضور')}>
        <Link href={`${base}/attendance/scan`} className={`ao-pill-tab${initialTab === 'scan' ? ' active' : ''}`} style={{ textDecoration: 'none' }}>
          {t('Live Registers & QR', 'السجلات والماسح')} ({sessions.length})
        </Link>
        <Link href={`${base}/attendance/corrections`} className={`ao-pill-tab${initialTab === 'corrections' ? ' active' : ''}`} style={{ textDecoration: 'none' }}>
          {t('Corrections', 'التصحيحات')} ({pendingCorrCount})
        </Link>
        <Link href={`${base}/attendance/settings`} className={`ao-pill-tab${initialTab === 'settings' ? ' active' : ''}`} style={{ textDecoration: 'none' }}>
          {t('Window Settings', 'نوافذ التسجيل')}
        </Link>
      </nav>

      {/* Luminous 4-KPI Strip */}
      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Sessions on date', 'حصص هذا اليوم')}</span>
          <div className="ao-kpi-val"><bdi>{sessions.length}</bdi></div>
          <span className="ao-kpi-sub"><bdi>{day}</bdi></span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Marked present', 'الحاضرون المسجلون')}</span>
          <div className="ao-kpi-val"><bdi>{totalMarked} / {totalRoster}</bdi></div>
          <span className="ao-kpi-sub">{t('Across published sessions', 'عبر الحصص المنشورة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Pending corrections', 'تصحيحات معلّقة')}</span>
          <div className="ao-kpi-val"><bdi>{pendingCorrCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Awaiting owner decision', 'بانتظار قرار المالك')}</span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Check-in window', 'نافذة التسجيل')}</span>
          <div className="ao-kpi-val"><bdi>-{ctx?.settings.before ?? 30}m / +{ctx?.settings.after ?? 30}m</bdi></div>
          <span className="ao-kpi-sub">{ctx?.timezone ?? '—'}</span>
        </div>
      </div>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed attendance update needs verification.', 'توجد عملية حضور غير مؤكدة بانتظار التحقق.')}</span>
          <button
            type="button"
            className="ao-btn ao-btn--primary ao-btn--sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                if (pendingOp.kind === 'settings') {
                  await postJson('/api/qr', { action: 'reconcile', academy, context: 'settings', op: pendingOp.op });
                } else if (pendingOp.event) {
                  await postJson('/api/attendance', { action: 'correction_reconcile', academy, event: pendingOp.event, op: pendingOp.op });
                }
                sessionStorage.removeItem(opStorageKey);
                setPendingOp(null);
                await loadHub(day, corrScope);
              } finally { setBusy(false); }
            }}
          >
            {t('Verify operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{errText(error)}</span>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      {loading && !ctx ? (
        <SkeletonPage variant="table" delayMs={100} label={t('Loading attendance hub…', 'جارٍ تحميل مركز الحضور…')} />
      ) : initialTab === 'scan' ? (
        <div className="ao-split">
          {/* LEFT: Published Sessions & Player QR */}
          <div style={{ display: 'grid', gap: 16 }}>
            <section className="ao-panel">
              <div className="ao-panel-head">
                <div>
                  <h2>{t('Published sessions', 'الحصص المنشورة')} · <bdi>{day}</bdi></h2>
                  <p>{t('Open any session to mark players Present/Absent (offline-ready) or scan player QR codes.', 'افتح أي حصة لتسجيل حضور اللاعبين أو مسح بطاقات QR.')}</p>
                </div>
              </div>
              {sessions.length === 0 ? (
                <div className="ao-empty">
                  {t('No published sessions scheduled for this date. Pick another date above or publish a program first.', 'لا توجد حصص منشورة في هذا التاريخ. اختر تاريخاً آخر من الأعلى أو انشر برنامجاً أولاً.')}
                </div>
              ) : (
                <div className="ao-list">
                  {sessions.map(s => (
                    <div key={s.id} className="ao-row" style={{ cursor: 'default' }}>
                      <div className="ao-row-left">
                        <div className="ao-time-box">
                          <div className="ao-time-main"><bdi>{sessionTime(locale, s.projection.timezone, s.starts_at, s.ends_at).time}</bdi></div>
                          <div className="ao-time-sub">{ar ? s.projection.sport_ar : s.projection.sport}</div>
                        </div>
                        <div>
                          <div className="ao-row-title"><bdi>{s.projection.name}</bdi></div>
                          <div className="ao-row-sub">
                            {s.projection.branch} · <bdi>{s.present}/{s.roster_count}</bdi> {t('present', 'حاضر')}
                          </div>
                        </div>
                      </div>
                      <Link href={`${base}/attendance/${s.id}`} className="ao-btn ao-btn--primary ao-btn--sm">
                        {t('Open register →', 'فتح السجل ←')}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Player QR Check-in + Live Camera */}
            <section className="ao-panel">
              <div className="ao-panel-head">
                <div>
                  <h2>{t('Player & coach QR scanner', 'ماسح QR للاعبين والمدربين')}</h2>
                  <p>{t('Use the device camera or paste a QR token (aos:qr:1:…) to check in instantly.', 'استخدم كاميرا الجهاز أو الصق رمز QR لتسجيل الحضور فوراً.')}</p>
                </div>
                <button
                  type="button"
                  className={`ao-btn ao-btn--sm ${cameraOn ? '' : 'ao-btn--primary'}`}
                  onClick={() => setCameraOn(v => !v)}
                >
                  {cameraOn ? t('Stop camera', 'إيقاف الكاميرا') : t('Open camera scanner', 'فتح كاميرا المسح')}
                </button>
              </div>
              <div className="ao-panel-body">
                {cameraOn && (
                  <div className="ao-kv">
                    <QrCamera
                      enabled={cameraOn}
                      paused={busy || trainerBlocked || qrMatches.length > 0}
                      context={`${academy}:${day}`}
                      arabic={ar}
                      onCode={handleCameraCode}
                      onStop={() => setCameraOn(false)}
                    />
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="ao-input"
                    style={{ flex: 1, minWidth: 220 }}
                    placeholder="aos:qr:1:..."
                    value={playerQr}
                    onChange={e => setPlayerQr(e.target.value)}
                  />
                  <button
                    type="button"
                    className="ao-btn ao-btn--primary"
                    disabled={busy || sessions.length === 0 || !qrCodePattern.test(playerQr.trim())}
                    onClick={() => void handleResolvePlayerQr()}
                  >
                    {t('Check QR code', 'فحص الرمز')}
                  </button>
                </div>
                {qrMatches.length > 0 && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {qrMatches.map(m => (
                      <div key={`${m.event}:${m.player}`} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div>
                          <strong>{m.name}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{m.projection.name} · {m.status ?? t('Unmarked', 'غير مسجل')}</div>
                        </div>
                        <button type="button" className="ao-btn ao-btn--lime ao-btn--sm" disabled={busy} onClick={() => void handleCapturePlayerQr(m)}>
                          {t('Mark present', 'تسجيل حاضر')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT: Trainer Check-in & Arrivals */}
          <section className="ao-panel">
            <div className="ao-panel-head">
              <div>
                <h2>{t('Coach check-in', 'حضور المدربين')}</h2>
                <p>{t('Scan a coach QR card or record a manual arrival for payroll coverage.', 'امسح بطاقة المدرب أو سجل وصوله يدوياً لتغطية المستحقات.')}</p>
              </div>
            </div>
            <div className="ao-panel-body">
              <label className="ao-field">
                <span>{t('Coach QR card', 'بطاقة QR للمدرب')}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="ao-input"
                    style={{ flex: 1 }}
                    placeholder="aos:staff:1:..."
                    value={staffQr}
                    onChange={e => setStaffQr(e.target.value)}
                  />
                  <button
                    type="button"
                    className="ao-btn ao-btn--primary ao-btn--sm"
                    disabled={busy || !staffQrPattern.test(staffQr.trim())}
                    onClick={() => void handleStaffQrArrival()}
                  >
                    {t('Check in', 'تسجيل')}
                  </button>
                </div>
              </label>

              {(staffCtx?.staff?.length ?? 0) > 0 && (
                <details style={{ border: '1px solid var(--ao-border)', borderRadius: 12, padding: '10px 12px', background: 'var(--ao-subtle)' }}>
                  <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}>
                    {t('Manual coach arrival', 'تسجيل وصول يدوي للمدرب')}
                  </summary>
                  <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                    <select className="ao-input" value={manualStaffId} onChange={e => setManualStaffId(e.target.value)}>
                      <option value="">{t('Select coach…', 'اختر مدرباً…')}</option>
                      {(staffCtx?.staff ?? []).map(st => (
                        <option key={st.id} value={st.id}>{st.name}</option>
                      ))}
                    </select>
                    <select className="ao-input" value={manualEventId} onChange={e => setManualEventId(e.target.value)}>
                      <option value="">{t('Select session…', 'اختر حصة…')}</option>
                      {sessions.map(s => (
                        <option key={s.id} value={s.id}>{s.projection.name}</option>
                      ))}
                    </select>
                    <input className="ao-input" placeholder={t('Reason (required)', 'السبب (مطلوب)')} value={manualReason} onChange={e => setManualReason(e.target.value)} />
                    <button
                      type="button"
                      className="ao-btn ao-btn--primary ao-btn--sm"
                      disabled={busy || !manualStaffId || !manualEventId || !manualReason.trim()}
                      onClick={() => void handleManualStaffArrival()}
                    >
                      {t('Record arrival', 'حفظ الوصول')}
                    </button>
                  </div>
                </details>
              )}

              {(staffCtx?.arrivals?.length ?? 0) > 0 && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="ao-kpi-label">{t('RECENT COACH ARRIVALS', 'وصولات المدربين الأخيرة')}</div>
                  {(staffCtx?.arrivals ?? []).slice(0, 6).map(a => (
                    <div key={a.id} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>{a.staffName ?? a.staff.slice(0, 8)}</strong>
                      <span className="ao-pill ao-pill--ok">{a.status ?? t('Checked in', 'تم الوصول')}</span>
                    </div>
                  ))}
                </div>
              )}

              {ctx && (
                <details style={{ border: '1px solid var(--ao-border)', borderRadius: 12, padding: '10px 12px', background: 'var(--ao-subtle)' }}>
                  <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}>
                    {t('Coach QR cards & payroll coverage verification', 'بطاقات QR للمدربين وتأكيد تغطية الحصص')}
                  </summary>
                  <div style={{ marginTop: 10 }}>
                    <TrainerArrivalPanel
                      ref={trainerRef}
                      academy={academy}
                      branch={ctx.branch}
                      branchName={ctx.branch_name}
                      timezone={ctx.timezone}
                      subject={subject}
                      arabic={ar}
                      events={sessions.map(s => ({
                        id: s.id,
                        name: s.projection.name,
                        starts_at: s.starts_at,
                        ends_at: s.ends_at,
                      }))}
                      onBlocked={setTrainerBlocked}
                    />
                  </div>
                </details>
              )}
            </div>
          </section>
        </div>
      ) : initialTab === 'corrections' ? (
        <section className="ao-panel">
          <div className="ao-toolbar">
            <div className="ao-filters">
              <button type="button" className="ao-fpill" aria-pressed={corrScope === 'pending'} onClick={() => setCorrScope('pending')}>
                {t('Pending', 'معلّقة')} ({pendingCorrCount})
              </button>
              <button type="button" className="ao-fpill" aria-pressed={corrScope === 'all'} onClick={() => setCorrScope('all')}>
                {t('All requests', 'كل الطلبات')} ({corrections.length})
              </button>
            </div>
          </div>
          {corrections.length === 0 ? (
            <div className="ao-empty">
              {t('No attendance correction requests in this view.', 'لا توجد طلبات تصحيح حضور في هذا العرض.')}
            </div>
          ) : (
            <div className="ao-table-wrap">
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Player', 'اللاعب')}</th>
                    <th>{t('Change', 'التغيير')}</th>
                    <th>{t('Status', 'الحالة')}</th>
                    <th>{t('Requested', 'التاريخ')}</th>
                    <th>{t('Action', 'الإجراء')}</th>
                  </tr>
                </thead>
                <tbody>
                  {corrections.map(c => (
                    <tr key={c.id} onClick={() => void openCorrection(c)} style={{ cursor: 'pointer' }}>
                      <td><strong>{c.name}</strong></td>
                      <td>{c.before_status} → <strong>{c.proposed}</strong></td>
                      <td>
                        <span className={`ao-pill ao-pill--${c.state === 'approved' ? 'ok' : c.state === 'rejected' ? 'bad' : 'warn'}`}>
                          {c.state}
                        </span>
                      </td>
                      <td><bdi>{c.created_at.slice(0, 10)}</bdi></td>
                      <td>
                        <button type="button" className="ao-btn ao-btn--sm" onClick={e => { e.stopPropagation(); void openCorrection(c); }}>
                          {t('Review', 'مراجعة')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="ao-panel" style={{ maxWidth: 640 }}>
          <div className="ao-panel-head">
            <div>
              <h2>{t('Check-in window settings', 'إعدادات نافذة الحضور')}</h2>
              <p>{t('Control how many minutes before start and after end coaches can scan or mark attendance (0–180 min).', 'حدد عدد الدقائق قبل بداية الحصة وبعد نهايتها المسموح فيها بتسجيل الحضور (0–180 دقيقة).')}</p>
            </div>
          </div>
          <div className="ao-panel-body">
            <label className="ao-field">
              <span>{t('Apply window to', 'تطبيق النافذة على')}</span>
              <select
                className="ao-input"
                value={winTargetEvent}
                onChange={e => {
                  const evId = e.target.value;
                  setWinTargetEvent(evId);
                  const found = sessions.find(s => s.id === evId);
                  if (found) {
                    setWinBefore(String(found.window.before));
                    setWinAfter(String(found.window.after));
                  } else if (ctx) {
                    setWinBefore(String(ctx.settings.before));
                    setWinAfter(String(ctx.settings.after));
                  }
                }}
              >
                <option value="">{t('Academy default (all sessions)', 'الافتراضي للأكاديمية (كل الحصص)')}</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>{s.projection.name} ({day})</option>
                ))}
              </select>
            </label>
            <div className="ao-kv-grid">
              <label className="ao-field">
                <span>{t('Minutes before start', 'دقائق قبل البداية')}</span>
                <input type="number" min={0} max={180} className="ao-input" value={winBefore} onChange={e => setWinBefore(e.target.value)} />
              </label>
              <label className="ao-field">
                <span>{t('Minutes after end', 'دقائق بعد النهاية')}</span>
                <input type="number" min={0} max={180} className="ao-input" value={winAfter} onChange={e => setWinAfter(e.target.value)} />
              </label>
            </div>
            <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void saveWindowSettings()}>
              {busy ? <><span className="ao-spin" /> {t('Saving…', 'جارٍ الحفظ…')}</> : t('Save check-in window', 'حفظ نافذة الحضور')}
            </button>
          </div>
        </section>
      )}

      {/* Correction Review Right Drawer */}
      <OwnerDrawer
        open={Boolean(selectedCorr)}
        onClose={() => setSelectedCorr(null)}
        locale={locale}
        eyebrow={t('Attendance correction', 'تصحيح الحضور')}
        title={selectedCorr?.name ?? ''}
        subtitle={selectedCorr ? `${selectedCorr.projection.name} · ${selectedCorr.state}` : undefined}
        footer={selectedCorr && selectedCorr.state === 'pending' && selectedCorr.owner ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy || !decisionReason.trim()} onClick={() => void decideCorrection('approved')}>
              {t('Approve', 'موافقة')}
            </button>
            <button type="button" className="ao-btn" style={{ flex: 1 }} disabled={busy || !decisionReason.trim()} onClick={() => void decideCorrection('rejected')}>
              {t('Reject', 'رفض')}
            </button>
          </div>
        ) : undefined}
      >
        {selectedCorr && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Previous', 'السابق')}</div><div className="ao-kv-v">{selectedCorr.before}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Proposed', 'المقترح')}</div><div className="ao-kv-v">{selectedCorr.proposed}</div></div>
            </div>
            <div className="ao-kv">
              <div className="ao-kv-k">{t('Request reason', 'سبب الطلب')}</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>{selectedCorr.reason}</div>
            </div>
            {selectedCorr.state === 'pending' && selectedCorr.owner && (
              <label className="ao-field">
                <span>{t('Decision note (required)', 'ملاحظة القرار (مطلوبة)')}</span>
                <input className="ao-input" maxLength={500} value={decisionReason} onChange={e => setDecisionReason(e.target.value)} />
              </label>
            )}
            {corrHistory.length > 0 && (
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="ao-kpi-label">{t('HISTORY', 'السجل')}</div>
                {corrHistory.map(h => (
                  <div key={h.id} className="ao-kv" style={{ fontSize: 12 }}>
                    <strong>{h.kind}</strong> · <bdi>{h.created_at.slice(0, 16).replace('T', ' ')}</bdi>
                    {h.reason && <div style={{ color: 'var(--ao-muted)', marginTop: 2 }}>{h.reason}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
