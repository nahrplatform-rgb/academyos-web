'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useRecoveryState } from './use-recovery-state';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import QrCamera from '../qr-camera';
import QrPrintCard from '../qr-print-card';
import { sessionTime } from '@/lib/experience-format';
import { newQrCode, qrCodePattern, staffQrPattern, type QrContext, type QrMatch, type QrSession } from '@/lib/qr-attendance';
import type { CorrectionDetail, CorrectionHistory, CorrectionRow } from '@/lib/corrections';
import OwnerDrawer from './OwnerDrawer';

type AttendanceTab = 'scan' | 'corrections' | 'settings';
type StaffSlot = { id: string; name: string; starts_at: string; ends_at: string; coverageVersion?: number; actual?: string };
type StaffPerson = { id: string; name: string; card: string | null };
type StaffArrival = { id: string; staff: string; capturedAt: string; cardActive: boolean; candidates: StaffSlot[] };
type StaffContext = { staff: StaffPerson[]; arrivals: StaffArrival[]; now: string };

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

function subscribeConnection(update: () => void) {
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
  };
}


type AttendanceHubProps = { locale: string; academy: string; initialTab: AttendanceTab; initialDay?: string };
export default function OwnerAttendanceHubApp(props: AttendanceHubProps) {
  const subject = useWorkspaceSubject() ?? 'owner';
  return <AttendanceWorkspace key={JSON.stringify([subject, props.academy])} {...props} subject={subject} />;
}
function AttendanceWorkspace({ locale, academy, initialTab, initialDay, subject }: AttendanceHubProps & { subject: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine, () => true);
  const coachHeading = useId();
  const base = `/${locale}/workspace/${academy}`;

  const [ctx, setCtx] = useState<QrContext | null>(null);
  const [day, setDay] = useState(initialDay || new Date().toISOString().slice(0, 10));
  const [sessions, setSessions] = useState<QrSession[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRow[]>([]);
  const [corrScope, setCorrScope] = useState<'pending' | 'all'>('pending');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Player QR check-in state
  const [playerQr, setPlayerQr] = useState('');
  const [qrMatches, setQrMatches] = useState<QrMatch[]>([]);
  const [cameraOn, setCameraOn] = useState(false);

  // Native Apex Coach Attendance state
  const [coachTab, setCoachTab] = useState<'checkin' | 'cards' | 'verify'>('checkin');
  const [staffCtx, setStaffCtx] = useState<StaffContext | null>(null);
  const [staffQr, setStaffQr] = useState('');
  const [staffChoices, setStaffChoices] = useState<StaffSlot[]>([]);
  const [staffScanToken, setStaffScanToken] = useState('');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [manualEventId, setManualEventId] = useState('');
  const [manualReason, setManualReason] = useState('');
  const [issuedCoachCard, setIssuedCoachCard] = useState<{ name: string; code: string } | null>(null);
  const [selectedArrivalId, setSelectedArrivalId] = useState('');
  const [coverageMap, setCoverageMap] = useState<Record<string, string>>({});
  const [verifyReason, setVerifyReason] = useState('');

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
  type PendingAttendance = { kind: 'settings' | 'correction'; context: string; event?: string; op: string };
  const [pendingOp, setPendingOp] = useRecoveryState<PendingAttendance | null>(opStorageKey, raw => {
    try { const op = JSON.parse(raw ?? 'null'); return op?.op ? op : null; } catch { return null; }
  });

  const hubRequest = useRef(0);
  const fetchHub = useCallback(async (targetDay: string, targetCorrScope: 'pending' | 'all') => {
    const qCtx = await postJson<QrContext>('/api/qr', { action: 'context', academy });
    const [sessRes, corrRes, staffRes] = await Promise.allSettled([
      postJson<{ items: QrSession[] }>('/api/qr', { action: 'sessions', academy, branch: qCtx.branch, day: targetDay, after_at: null, after_id: null }),
      postJson<{ items: CorrectionRow[] }>('/api/attendance', { action: 'correction_list', academy, event: null, scope: targetCorrScope, after_at: null, after_id: null }),
      postJson<StaffContext>('/api/trainer-compensation', { action: 'staff_context', academy, branch: qCtx.branch }),
    ]);
    return { qCtx, sessRes, corrRes, staffRes };
  }, [academy]);
  const applyHub = useCallback((result: Awaited<ReturnType<typeof fetchHub>>) => {
    const { qCtx, sessRes, corrRes, staffRes } = result;
    setError('');
    setCtx(qCtx);
    setWinBefore(String(qCtx.settings.before));
    setWinAfter(String(qCtx.settings.after));
    if (sessRes.status === 'fulfilled') setSessions(sessRes.value.items ?? []);
    if (corrRes.status === 'fulfilled') setCorrections(corrRes.value.items ?? []);
    if (staffRes.status === 'fulfilled') setStaffCtx(staffRes.value);
    setLoading(false);
  }, []);
  const loadHub = useCallback(async (targetDay: string, targetCorrScope: 'pending' | 'all') => {
    const request = ++hubRequest.current;
    try {
      const result = await fetchHub(targetDay, targetCorrScope);
      if (request === hubRequest.current) applyHub(result);
    } catch (err) {
      if (request === hubRequest.current) { setError(err instanceof Error ? err.message : 'unavailable'); setLoading(false); }
    }
  }, [applyHub, fetchHub]);
  useEffect(() => {
    const requests = hubRequest;
    const request = ++requests.current;
    void fetchHub(day, corrScope).then(result => {
      if (request === requests.current) applyHub(result);
    }, err => {
      if (request === requests.current) { setError(err instanceof Error ? err.message : 'unavailable'); setLoading(false); }
    });
    return () => { ++requests.current; };
  }, [fetchHub, applyHub, day, corrScope]);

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

  const handleCoachQrScan = async (codeOverride?: string, chosenEvent?: string) => {
    const code = (codeOverride ?? staffQr).trim();
    if (!ctx || !navigator.onLine || !staffQrPattern.test(code) || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await postJson<{ arrival?: string; choices?: StaffSlot[] }>('/api/trainer-compensation', {
        action: 'staff_arrival',
        academy,
        operation: crypto.randomUUID(),
        branch: ctx.branch,
        code,
        ...(chosenEvent ? { event: chosenEvent } : {}),
      });
      if (res.choices && res.choices.length > 0) {
        setStaffScanToken(code);
        setStaffChoices(res.choices);
        setCoachTab('checkin');
      } else {
        if (!res.arrival) throw new Error('unavailable');
        setStaffQr('');
        setStaffChoices([]);
        setStaffScanToken('');
        setSelectedArrivalId(res.arrival);
        showToast(t('Coach arrival recorded.', 'تم تسجيل وصول المدرب.'), 'success');
        setLoading(true); await loadHub(day, corrScope);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleManualCoachArrival = async () => {
    if (!ctx || !navigator.onLine || !selectedStaffId || !manualEventId || !manualReason.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await postJson<{ arrival?: string }>('/api/trainer-compensation', {
        action: 'staff_arrival',
        academy,
        operation: crypto.randomUUID(),
        branch: ctx.branch,
        staff: selectedStaffId,
        event: manualEventId,
        reason: manualReason.trim(),
      });
      setManualReason('');
      if (res.arrival) setSelectedArrivalId(res.arrival);
      showToast(t('Manual coach arrival recorded.', 'تم تسجيل وصول المدرب يدوياً.'), 'success');
      setLoading(true); await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleCoachCardAction = async (staff: StaffPerson, revoke = false) => {
    if (!ctx || busy) return;
    setBusy(true);
    setError('');
    const freshCode = revoke ? null : newQrCode().replace('aos:qr:', 'aos:staff:');
    try {
      await postJson('/api/trainer-compensation', {
        action: 'staff_card',
        academy,
        operation: crypto.randomUUID(),
        branch: ctx.branch,
        staff: staff.id,
        expected: staff.card,
        code: freshCode,
      });
      setIssuedCoachCard(freshCode ? { name: staff.name, code: freshCode } : null);
      showToast(
        revoke ? t('Coach QR card revoked.', 'تم إلغاء بطاقة المدرب.') : t('Coach QR card issued.', 'تم إصدار بطاقة QR للمدرب.'),
        'success',
      );
      setLoading(true); await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCoverage = async (arrival: StaffArrival) => {
    if (!ctx || busy) return;
    const selectedSlots = arrival.candidates.filter(slot => coverageMap[slot.id]);
    if (selectedSlots.length === 0) return;
    setBusy(true);
    setError('');
    try {
      await postJson('/api/trainer-compensation', {
        action: 'staff_verify',
        academy,
        operation: crypto.randomUUID(),
        branch: ctx.branch,
        arrival: arrival.id,
        reason: verifyReason.trim(),
        coverage: selectedSlots.map(slot => ({
          event: slot.id,
          staff: coverageMap[slot.id],
          version: slot.coverageVersion ?? 0,
        })),
      });
      setCoverageMap({});
      setVerifyReason('');
      showToast(t('Coach payroll coverage verified.', 'تم تأكيد تغطية المدرب للمستحقات.'), 'success');
      setLoading(true); await loadHub(day, corrScope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleCameraCode = (scanned: string) => {
    const clean = scanned.trim();
    if (staffQrPattern.test(clean)) {
      setStaffQr(clean);
      void handleCoachQrScan(clean);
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
      setLoading(true); await loadHub(day, corrScope);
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
      setLoading(true); await loadHub(day, corrScope);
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
      setLoading(true); await loadHub(day, corrScope);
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
            onChange={e => { if (e.target.value !== day) { setLoading(true); setDay(e.target.value); } }}
            aria-label={t('Session date', 'تاريخ الحصة')}
          />
          <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => { setLoading(true); void loadHub(day, corrScope); }}>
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
                setLoading(true); await loadHub(day, corrScope);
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
                      paused={busy || staffChoices.length > 0 || qrMatches.length > 0}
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

          {/* RIGHT: 100% Native Apex Coach Check-in, QR Cards & Coverage */}
          <section className="ao-panel" aria-labelledby={coachHeading}>
            <div className="ao-panel-head">
              <div>
                <h2 id={coachHeading}>{t('Coach attendance & QR', 'حضور المدربين وبطاقات QR')}</h2>
                <p>{t('Check in coaches, issue printable QR cards, and verify session coverage.', 'سجّل حضور المدربين، أصدر بطاقات QR، وتأكد من تغطية الحصص.')}</p>
              </div>
            </div>
            <div className="ao-panel-body">
              <div className="ao-tabs" role="tablist">
                <button type="button" role="tab" className="ao-tab" aria-selected={coachTab === 'checkin'} onClick={() => setCoachTab('checkin')}>
                  {t('Check-in', 'الحضور')}
                </button>
                <button type="button" role="tab" className="ao-tab" aria-selected={coachTab === 'cards'} onClick={() => setCoachTab('cards')}>
                  {t('QR Cards', 'البطاقات')} ({staffCtx?.staff.length ?? 0})
                </button>
                <button type="button" role="tab" className="ao-tab" aria-selected={coachTab === 'verify'} onClick={() => setCoachTab('verify')}>
                  {t('Verify', 'التحقق')} ({staffCtx?.arrivals.length ?? 0})
                </button>
              </div>

              {coachTab === 'checkin' ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  {!online && (
                    <p role="status">{t('Coach arrival is unavailable offline.', 'تسجيل وصول المدرب غير متاح دون اتصال.')}</p>
                  )}
                  <div className="ao-field">
                    <label htmlFor={`${coachHeading}-token`}>{t('Coach QR token', 'رمز QR للمدرب')}</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="ao-input"
                        style={{ flex: 1 }}
                        id={`${coachHeading}-token`}
                        placeholder="aos:staff:1:..."
                        value={staffQr}
                        onChange={e => setStaffQr(e.target.value)}
                      />
                      <button
                        type="button"
                        className="ao-btn ao-btn--primary ao-btn--sm"
                        disabled={busy || !ctx || !online || !staffQrPattern.test(staffQr.trim())}
                        onClick={() => void handleCoachQrScan()}
                      >
                        {t('Check in', 'تسجيل')}
                      </button>
                    </div>
                  </div>

                  {staffChoices.length > 0 && (
                    <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                      <div className="ao-kv-k">{t('Choose starting session', 'اختر جلسة البداية')}</div>
                      {staffChoices.map(slot => (
                        <button
                          key={slot.id}
                          type="button"
                          className="ao-btn ao-btn--sm"
                          style={{ justifyContent: 'space-between' }}
                          disabled={busy || !online}
                          onClick={() => void handleCoachQrScan(staffScanToken, slot.id)}
                        >
                          <span>{slot.name}</span>
                          <span>{t('Select', 'اختيار')}</span>
                        </button>
                      ))}
                      <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => { setStaffChoices([]); setStaffScanToken(''); }}>
                        {t('Cancel', 'إلغاء')}
                      </button>
                    </div>
                  )}

                  <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
                    <div className="ao-kv-k">{t('Manual coach arrival', 'تسجيل وصول يدوي')}</div>
                    {(staffCtx?.staff.length ?? 0) === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                        {t('No active coaches in this branch yet.', 'لا يوجد مدربون نشطون في هذا الفرع بعد.')}
                      </div>
                    ) : (
                      <>
                        <select className="ao-select" value={selectedStaffId} onChange={e => setSelectedStaffId(e.target.value)}>
                          <option value="">{t('Select coach…', 'اختر مدرباً…')}</option>
                          {(staffCtx?.staff ?? []).map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
                        </select>
                        <select className="ao-select" value={manualEventId} onChange={e => setManualEventId(e.target.value)}>
                          <option value="">{t('Select session…', 'اختر حصة…')}</option>
                          {sessions.map(s => <option key={s.id} value={s.id}>{s.projection.name}</option>)}
                        </select>
                        <input
                          className="ao-input"
                          placeholder={t('Reason (required)…', 'السبب (مطلوب)…')}
                          maxLength={300}
                          value={manualReason}
                          onChange={e => setManualReason(e.target.value)}
                        />
                        <button
                          type="button"
                          className="ao-btn ao-btn--primary ao-btn--sm"
                          disabled={busy || !online || !selectedStaffId || !manualEventId || !manualReason.trim()}
                          onClick={() => void handleManualCoachArrival()}
                        >
                          {t('Record manual arrival', 'حفظ الوصول اليدوي')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : coachTab === 'cards' ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  {(staffCtx?.staff.length ?? 0) === 0 ? (
                    <div className="ao-empty" style={{ padding: 14 }}>
                      {t('Appoint coaches in Staff & Trainers to issue QR cards.', 'عيّن المدربين في قسم المدربين لإصدار بطاقات QR.')}
                    </div>
                  ) : (
                    <>
                      <select className="ao-select" value={selectedStaffId} onChange={e => { setSelectedStaffId(e.target.value); setIssuedCoachCard(null); }}>
                        <option value="">{t('Select coach…', 'اختر مدرباً…')}</option>
                        {(staffCtx?.staff ?? []).map(st => (
                          <option key={st.id} value={st.id}>
                            {st.name} {st.card ? `(${t('Active card', 'بطاقة نشطة')})` : `(${t('No card', 'بدون بطاقة')})`}
                          </option>
                        ))}
                      </select>
                      {(() => {
                        const chosen = staffCtx?.staff.find(s => s.id === selectedStaffId);
                        if (!chosen) return null;
                        return (
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void handleCoachCardAction(chosen, false)}>
                              {chosen.card ? t('Replace QR card', 'استبدال البطاقة') : t('Issue QR card', 'إصدار بطاقة QR')}
                            </button>
                            {chosen.card && (
                              <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void handleCoachCardAction(chosen, true)}>
                                {t('Revoke card', 'إلغاء البطاقة')}
                              </button>
                            )}
                          </div>
                        );
                      })()}
                      {issuedCoachCard && ctx && (
                        <div className="ao-kv">
                          <QrPrintCard code={issuedCoachCard.code} name={issuedCoachCard.name} branch={ctx.branch_name} arabic={ar} />
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {(staffCtx?.arrivals.length ?? 0) === 0 ? (
                    <div className="ao-empty" style={{ padding: 14 }}>
                      {t('No saved coach arrivals to verify yet.', 'لا توجد وصولات مدربين محفوظة للتحقق منها بعد.')}
                    </div>
                  ) : (
                    <>
                      <select className="ao-select" value={selectedArrivalId} onChange={e => { setSelectedArrivalId(e.target.value); setCoverageMap({}); }}>
                        <option value="">{t('Select a saved arrival…', 'اختر وصولاً محفوظاً…')}</option>
                        {(staffCtx?.arrivals ?? []).map(arr => {
                          const who = staffCtx?.staff.find(s => s.id === arr.staff)?.name ?? t('Coach', 'مدرب');
                          return <option key={arr.id} value={arr.id}>{who} · {arr.capturedAt.slice(0, 16).replace('T', ' ')}</option>;
                        })}
                      </select>
                      {(() => {
                        const arr = staffCtx?.arrivals.find(a => a.id === selectedArrivalId);
                        if (!arr) return null;
                        const picked = arr.candidates.filter(c => coverageMap[c.id]);
                        const needsReason = picked.some(c => c.coverageVersion || coverageMap[c.id] !== arr.staff);
                        return (
                          <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
                            <div className="ao-kv-k">{t('Confirm completed sessions', 'تأكيد الحصص المكتملة')}</div>
                            {arr.candidates.map(slot => (
                              <label key={slot.id} className="ao-field">
                                <span>{slot.name}</span>
                                <select
                                  className="ao-select"
                                  disabled={busy || !arr.cardActive || (staffCtx ? Date.parse(slot.ends_at) > Date.parse(staffCtx.now) : false)}
                                  value={coverageMap[slot.id] ?? ''}
                                  onChange={e => setCoverageMap(prev => ({ ...prev, [slot.id]: e.target.value }))}
                                >
                                  <option value="">{t('Leave unchanged', 'دون تعديل')}</option>
                                  {(staffCtx?.staff ?? []).map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
                                </select>
                              </label>
                            ))}
                            <input
                              className="ao-input"
                              placeholder={t('Substitution or correction reason…', 'سبب الاستبدال أو التصحيح…')}
                              maxLength={300}
                              value={verifyReason}
                              onChange={e => setVerifyReason(e.target.value)}
                            />
                            <button
                              type="button"
                              className="ao-btn ao-btn--primary ao-btn--sm"
                              disabled={busy || !arr.cardActive || picked.length === 0 || (needsReason && !verifyReason.trim())}
                              onClick={() => void handleVerifyCoverage(arr)}
                            >
                              {t('Confirm coverage', 'تأكيد التغطية')}
                            </button>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : initialTab === 'corrections' ? (
        <section className="ao-panel">
          <div className="ao-toolbar">
            <div className="ao-filters">
              <button type="button" className="ao-fpill" aria-pressed={corrScope === 'pending'} onClick={() => { if (corrScope !== 'pending') { setLoading(true); setCorrScope('pending'); } }}>
                {t('Pending', 'معلّقة')} ({pendingCorrCount})
              </button>
              <button type="button" className="ao-fpill" aria-pressed={corrScope === 'all'} onClick={() => { if (corrScope !== 'all') { setLoading(true); setCorrScope('all'); } }}>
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
