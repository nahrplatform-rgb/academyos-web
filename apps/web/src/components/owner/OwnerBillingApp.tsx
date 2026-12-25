'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { WorkspaceReadFailure } from '@/lib/workspace-read-owner';
import { useToast } from '../ui/toast';
import OwnerDrawer from './OwnerDrawer';
import OwnerBillingDeskPanel, {
  buildWhatsAppReminderUrl,
  deskApi,
  openPrintableReceipt,
  type DeskContext,
} from './OwnerBillingDeskPanel';

type Person = { id: string; name: string; granted?: boolean; account?: boolean };
type BillingSection = 'fees' | 'bills' | 'receipts' | 'corrections' | 'reconcile';
type Entry = {
  seq: string;
  id: string;
  kind: 'bill' | 'receipt' | 'allocation' | 'credit' | 'unapply';
  amount: number;
  date: string;
  bill?: string | null;
  source?: string | null;
  period?: string | null;
  detail?: string | null;
  start?: string | null;
  end?: string | null;
  due?: string | null;
  method?: string | null;
};
type Statement = {
  name: string;
  player: string;
  snapshot: string;
  next: string | null;
  total: number;
  totals: { due: number; unapplied: number; net: number };
  items: Entry[];
};
type PreviewResult = {
  month: string;
  review: string;
  amount: number;
  start?: string;
  end?: string;
  due?: string;
  plan?: string;
};
type GenerationScopeMember = { player: string; link: string; name: string; payer: string };
type GenerationPreviewItem = {
  ordinal: number;
  player: string;
  link: string;
  state: 'ready' | 'blocked';
  code: string | null;
  amount?: number;
  start?: string;
  end?: string;
  due?: string;
  plan?: string;
};
type GenerationPreview = {
  month: string;
  review: string;
  expected: number;
  ready: number;
  unresolved: number;
  items: GenerationPreviewItem[];
};
type GenerationRunItem = Omit<GenerationPreviewItem, 'state'> & {
  state: 'ready' | 'blocked' | 'retryable' | 'issued';
  bill: string | null;
  snapshot: GenerationPreviewItem;
};
type GenerationRun = {
  id: string;
  month: string;
  state: 'complete' | 'partial' | 'ready' | 'needs_attention';
  expected: number;
  completed: number;
  failed: number;
  items: GenerationRunItem[];
};
type Original = { player: string; link: string; operation: string };

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const money = (v: number) => (v / 100).toFixed(2);
function minor(value: string): number {
  const decimal = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) - (d <= '٩' ? 0x660 : 0x6f0)))
    .replace('٫', '.');
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(decimal)) return NaN;
  const [whole, fraction = ''] = decimal.split('.');
  const amt = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return amt > 0 && amt <= 1_000_000_000 ? amt : NaN;
}

async function billingApi<T>(academy: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/billing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ academy, ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !Object.hasOwn(json, 'data')) {
    const code = res.status === 401 ? 'sign_in_required' : typeof json.error === 'string' ? json.error : 'unavailable';
    throw new Error(code);
  }
  return json.data as T;
}

export default function OwnerBillingApp({
  locale,
  academy,
  section: initialSection = 'fees',
}: {
  locale: string;
  academy: string;
  section?: BillingSection;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const router = useRouter();
  const { showToast } = useToast();
  const serverSubject = useWorkspaceSubject();
  const { user } = useUser();
  const subject = serverSubject ?? user?.id ?? 'anonymous';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const storageKey = `academyos:billing:op:${subject}:${academy}`;

  const [section, setSection] = useState<BillingSection>(initialSection);
  const [deskTab, setDeskTab] = useState<'accounts' | 'proofs' | 'catalog' | 'reconcile'>(
    initialSection === 'reconcile' ? 'reconcile' : 'accounts',
  );
  const [accountFilter, setAccountFilter] = useState<'all' | 'overdue' | 'delayed' | 'paid' | 'selfpay' | 'noplan'>('all');
  const [deskCtx, setDeskCtx] = useState<DeskContext | null>(null);
  const [players, setPlayers] = useState<Person[]>([]);
  const [search, setSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<Person | null>(null);
  const [payers, setPayers] = useState<Person[]>([]);
  const [selectedPayer, setSelectedPayer] = useState<Person | null>(null);
  const [statement, setStatement] = useState<Statement | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useState<Original | null>(null);

  // Drawer mode
  const [drawer, setDrawer] = useState<'none' | 'statement' | 'assign' | 'issue' | 'receipt' | 'credit' | 'unapply' | 'batch'>('none');

  // Form states
  const [feeStart, setFeeStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [feeEnd, setFeeEnd] = useState('');
  const [feeAmount, setFeeAmount] = useState('');

  const [issueMonth, setIssueMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [issuePreview, setIssuePreview] = useState<PreviewResult | null>(null);

  const [rcDate, setRcDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rcMethod, setRcMethod] = useState<'cash' | 'bank'>('cash');
  const [rcRef, setRcRef] = useState('');
  const [rcAmount, setRcAmount] = useState('');
  const [rcAllocations, setRcAllocations] = useState<Record<string, string>>({});

  const [corrTargetId, setCorrTargetId] = useState('');
  const [corrAmount, setCorrAmount] = useState('');
  const [corrReason, setCorrReason] = useState('');

  // Direct player-first payment/charge form (works with or without a Guardian linked)
  const [directPlayer, setDirectPlayer] = useState<Person | null>(null);
  const [directKind, setDirectKind] = useState<'receipt' | 'charge' | 'credit'>('receipt');
  const [directMethod, setDirectMethod] = useState<'cash' | 'instapay' | 'vodafone_cash' | 'bank_transfer'>('cash');
  const [directAmount, setDirectAmount] = useState('');
  const [directRef, setDirectRef] = useState('');
  const [directNote, setDirectNote] = useState('');

  // Batch generation states
  const [batchMonth, setBatchMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [batchScope, setBatchScope] = useState<GenerationScopeMember[]>([]);
  const [batchPreview, setBatchPreview] = useState<GenerationPreview | null>(null);
  const [batchRun, setBatchRun] = useState<GenerationRun | null>(null);
  const [savedBatchId, setSavedBatchId] = useState<string | null>(null);
  const batchStorageKey = `academyos:billing:batch:${subject}:${academy}`;

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && uuidPattern.test(parsed.player) && uuidPattern.test(parsed.link) && uuidPattern.test(parsed.operation)) {
          setPendingOp(parsed);
        }
      }
      const bId = sessionStorage.getItem(batchStorageKey);
      if (bId && uuidPattern.test(bId)) setSavedBatchId(bId);
    } catch { /* ignore */ }
    return () => { mounted.current = false; };
  }, [batchStorageKey, storageKey]);

  const loadPlayers = useCallback(async (forceFresh = false) => {
    if (players.length === 0) setLoading(true);
    setError('');
    try {
      const ac = new AbortController();
      const items: Person[] = [];
      let after: string | undefined;
      for (let i = 0; i < 20; i++) {
        const page = await readOwner.read<{ items: Person[]; more: boolean }>(
          'owner',
          '/api/billing',
          { action: 'players', ...(after ? { after } : {}) },
          ac.signal,
          { forceFresh: forceFresh || i > 0 },
        );
        items.push(...(page.items ?? []));
        if (!page.more) break;
        after = page.items.at(-1)?.id;
        if (!after) break;
      }
      if (!mounted.current) return;
      setPlayers(items);
    } catch (err) {
      if (!mounted.current) return;
      const code = err instanceof WorkspaceReadFailure ? err.code : err instanceof Error ? err.message : 'unavailable';
      setError(code);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [players.length, readOwner]);

  useEffect(() => {
    void loadPlayers(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy]);

  const loadStatement = useCallback(async (linkId: string) => {
    setDetailLoading(true);
    try {
      const ac = new AbortController();
      let after: string | undefined;
      let snapshot: string | undefined;
      let first: Statement | null = null;
      const allItems: Entry[] = [];
      for (let i = 0; i < 15; i++) {
        const page = await readOwner.read<Statement>(
          'owner',
          '/api/billing',
          {
            action: 'statement',
            link: linkId,
            ...(after ? { after } : {}),
            ...(snapshot ? { snapshot } : {}),
          },
          ac.signal,
          { forceFresh: true },
        );
        if (!first) {
          first = page;
          snapshot = page.snapshot;
        }
        allItems.push(...(page.items ?? []));
        if (!page.next) break;
        after = page.next;
      }
      if (!mounted.current) return;
      setStatement(first ? { ...first, items: allItems } : null);
    } catch (err) {
      if (!mounted.current) return;
      setStatement(null);
      setError(err instanceof WorkspaceReadFailure ? err.code : 'unavailable');
    } finally {
      if (mounted.current) setDetailLoading(false);
    }
  }, [readOwner]);

  const openPlayer = useCallback(async (player: Person) => {
    setSelectedPlayer(player);
    setSelectedPayer(null);
    setStatement(null);
    setPayers([]);
    const targetTab: 'statement' | 'assign' | 'issue' | 'receipt' | 'credit' =
      section === 'bills' ? 'issue'
      : section === 'receipts' ? 'receipt'
      : section === 'corrections' ? 'credit'
      : 'statement';
    setDrawer(targetTab);
    setDetailLoading(true);
    setError('');
    try {
      const ac = new AbortController();
      const page = await readOwner.read<{ items: Person[]; more: boolean }>(
        'owner',
        '/api/billing',
        { action: 'payers', player: player.id },
        ac.signal,
        { forceFresh: true },
      );
      if (!mounted.current) return;
      const list = page.items ?? [];
      setPayers(list);
      const granted = list.find(p => p.granted) ?? list[0] ?? null;
      if (granted) {
        setSelectedPayer(granted);
        await loadStatement(granted.id);
      } else {
        setDetailLoading(false);
      }
    } catch (err) {
      if (!mounted.current) return;
      setError(err instanceof WorkspaceReadFailure ? err.code : 'unavailable');
      setDetailLoading(false);
    }
  }, [readOwner, loadStatement, section]);

  const exportStatementCsv = () => {
    if (!statement || !selectedPlayer) return;
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['Date', 'Kind', 'Period', 'Method', 'Detail', 'Amount'].map(esc).join(',');
    const rows = statement.items.map(item =>
      [item.date, item.kind, item.period ?? '', item.method ?? '', item.detail ?? '', money(item.amount)].map(esc).join(','),
    );
    const blob = new Blob([`${header}\n${rows.join('\n')}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `statement-${selectedPlayer.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runMutation = async (
    action: string,
    payload: Record<string, unknown>,
    onSuccess?: () => void,
  ) => {
    if (!selectedPlayer || !selectedPayer || busy || pendingOp) return;
    const op: Original = { player: selectedPlayer.id, link: selectedPayer.id, operation: crypto.randomUUID() };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(op));
    } catch { /* ignore */ }
    setPendingOp(op);
    setBusy(true);
    setError('');
    try {
      await billingApi(academy, { action, player: op.player, link: op.link, operation: op.operation, ...payload });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Billing update saved.', 'تم حفظ تحديث الفواتير.'), 'success');
      await loadStatement(selectedPayer.id);
      if (onSuccess) onSuccess();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['sign_in_required', 'denied', 'invalid', 'conflict', 'review_required', 'limited'].includes(code)) {
        sessionStorage.removeItem(storageKey);
        setPendingOp(null);
        setError(code);
      } else {
        setError('unknown');
      }
    } finally {
      setBusy(false);
    }
  };

  const reconcileOp = async () => {
    if (!pendingOp || busy) return;
    setBusy(true);
    setError('');
    try {
      await billingApi(academy, {
        action: 'operation',
        player: pendingOp.player,
        link: pendingOp.link,
        operation: pendingOp.operation,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Original operation reconciled.', 'تمت مطابقة العملية الأصلية.'), 'success');
      if (selectedPayer) await loadStatement(selectedPayer.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGrant = async (payer: Person, enabled: boolean) => {
    if (!selectedPlayer || busy || pendingOp) return;
    setSelectedPayer(payer);
    const op: Original = { player: selectedPlayer.id, link: payer.id, operation: crypto.randomUUID() };
    try { sessionStorage.setItem(storageKey, JSON.stringify(op)); } catch { /* ignore */ }
    setPendingOp(op);
    setBusy(true);
    setError('');
    try {
      await billingApi(academy, { action: 'grant', player: op.player, link: op.link, operation: op.operation, enabled });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(enabled ? t('Payer authority enabled.', 'تم تفعيل صلاحية الدافع.') : t('Payer authority paused.', 'تم إيقاف صلاحية الدافع.'), 'success');
      await openPlayer(selectedPlayer);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['sign_in_required', 'denied', 'invalid', 'conflict'].includes(code)) {
        sessionStorage.removeItem(storageKey);
        setPendingOp(null);
        setError(code);
      } else {
        setError('unknown');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewBill = async () => {
    if (!selectedPlayer || !selectedPayer) return;
    setBusy(true);
    setError('');
    try {
      const data = await billingApi<PreviewResult>(academy, {
        action: 'preview',
        player: selectedPlayer.id,
        link: selectedPayer.id,
        month: issueMonth,
      });
      setIssuePreview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkAutoRenew = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await deskApi<{ renewed_count: number; total_charged: number }>(academy, {
        action: 'bulk_renew_due',
        op: crypto.randomUUID(),
      });
      await loadDesk();
      showToast(
        res.renewed_count > 0
          ? t(
              `Renewed ${res.renewed_count} due subscription(s) (${money(res.total_charged)} charged).`,
              `تم تجديد ${res.renewed_count} اشتراك مستحق (بإجمالي ${money(res.total_charged)}).`,
            )
          : t('No auto-renew subscriptions are due yet.', 'لا توجد اشتراكات تجديد تلقائي مستحقة حالياً.'),
        'success',
      );
    } catch {
      showToast(t('Could not run bulk auto-renew.', 'تعذر تشغيل التجديد التلقائي الجماعي.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePrepareBatchScope = async () => {
    setBusy(true);
    setError('');
    setBatchPreview(null);
    setBatchRun(null);
    try {
      const scope: GenerationScopeMember[] = [];
      const slice = players.slice(0, 50);
      // Bounded parallel batches of 6 instead of sequential 50-request waterfall
      for (let i = 0; i < slice.length; i += 6) {
        const chunk = slice.slice(i, i + 6);
        const results = await Promise.all(
          chunk.map(pl =>
            billingApi<{ items: Person[] }>(academy, { action: 'payers', player: pl.id })
              .then(res => ({ pl, granted: (res.items ?? []).find(p => p.granted) }))
              .catch(() => ({ pl, granted: undefined })),
          ),
        );
        for (const r of results) {
          if (r.granted) scope.push({ player: r.pl.id, link: r.granted.id, name: r.pl.name, payer: r.granted.name });
        }
      }
      setBatchScope(scope);
      if (scope.length > 0) {
        const preview = await billingApi<GenerationPreview>(academy, {
          action: 'generationPreview',
          month: batchMonth,
          scope: scope.map(s => ({ player: s.player, link: s.link })),
        });
        setBatchPreview(preview);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleStartBatch = async () => {
    if (!batchPreview || batchScope.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const run = await billingApi<GenerationRun>(academy, {
        action: 'generationStart',
        month: batchPreview.month,
        scope: batchScope.map(s => ({ player: s.player, link: s.link })),
        review: batchPreview.review,
        operation: crypto.randomUUID(),
      });
      try { sessionStorage.setItem(batchStorageKey, run.id); } catch { /* ignore */ }
      setSavedBatchId(run.id);
      setBatchRun(run);
      const processed = await billingApi<GenerationRun>(academy, {
        action: 'generationProcess',
        run: run.id,
      });
      setBatchRun(processed);
      if (processed.state === 'complete') {
        try { sessionStorage.removeItem(batchStorageKey); } catch { /* ignore */ }
        setSavedBatchId(null);
      }
      showToast(t('Monthly batch bills processed.', 'تمت معالجة دفعة الفواتير الشهرية.'), 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleResumeBatch = async (runId: string) => {
    setBusy(true);
    setError('');
    try {
      const current = await billingApi<GenerationRun>(academy, { action: 'generationRun', run: runId });
      setBatchRun(current);
      if (current.state !== 'complete') {
        const processed = await billingApi<GenerationRun>(academy, { action: 'generationProcess', run: runId });
        setBatchRun(processed);
        if (processed.state === 'complete') {
          try { sessionStorage.removeItem(batchStorageKey); } catch { /* ignore */ }
          setSavedBatchId(null);
        }
      } else {
        try { sessionStorage.removeItem(batchStorageKey); } catch { /* ignore */ }
        setSavedBatchId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter(p => p.name.toLowerCase().includes(q));
  }, [players, search]);

  const selectedPlayerDirectEntries = useMemo(
    () => (selectedPlayer ? (deskCtx?.directEntries ?? []).filter(e => e.player_id === selectedPlayer.id) : []),
    [deskCtx, selectedPlayer],
  );

  const selectedPlayerDirectTotals = useMemo(() => {
    let charged = 0;
    let paid = 0;
    for (const e of selectedPlayerDirectEntries) {
      if (e.kind === 'charge' || e.kind === 'refund') charged += e.amount_minor;
      else paid += e.amount_minor;
    }
    return { charged, paid, balance: Math.max(0, charged - paid) };
  }, [selectedPlayerDirectEntries]);

  const exportDirectHistoryCsv = useCallback(() => {
    if (!selectedPlayer || selectedPlayerDirectEntries.length === 0) return;
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['Date', 'Type', 'Method', 'Reference', 'Note', 'Amount'].map(esc).join(',');
    const rows = selectedPlayerDirectEntries.map(item =>
      [item.posted_on, item.kind, item.method, item.reference, item.note, money(item.amount_minor)].map(esc).join(','),
    );
    const blob = new Blob([`\uFEFF${header}\n${rows.join('\n')}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payment-history-${selectedPlayer.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [selectedPlayer, selectedPlayerDirectEntries]);

  const bills = useMemo(() => (statement?.items ?? []).filter(i => i.kind === 'bill'), [statement]);
  const allocations = useMemo(() => (statement?.items ?? []).filter(i => i.kind === 'allocation'), [statement]);

  const switchSection = (next: BillingSection) => {
    setSection(next);
    router.replace(`/${locale}/workspace/${academy}/billing?section=${next}`, { scroll: false });
  };

  const errText = (code: string) => ({
    sign_in_required: t('Session expired. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجدداً.'),
    denied: t('Billing access is unavailable.', 'الوصول إلى الفواتير غير متاح.'),
    invalid: t('Check the entered amount, date, or reference.', 'تحقق من المبلغ أو التاريخ أو المرجع.'),
    conflict: t('This record changed elsewhere. Reload and review.', 'تغير السجل في مكان آخر. أعد التحميل للمراجعة.'),
    review_required: t('Preview expired because billing data changed. Preview again.', 'انتهت صلاحية المعاينة. أعد المعاينة.'),
    unknown: t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية قبل الإعادة.'),
  })[code] ?? t('Could not complete billing request. Try again.', 'تعذر إتمام طلب الفوترة. حاول مجدداً.');

  const loadDesk = useCallback(async () => {
    try {
      const data = await deskApi<DeskContext>(academy, { action: 'desk_context' });
      if (mounted.current) setDeskCtx(data);
    } catch {
      // Non-blocking fallback.
    }
  }, [academy]);

  useEffect(() => {
    let active = true;
    deskApi<DeskContext>(academy, { action: 'desk_context' })
      .then(data => {
        if (active) setDeskCtx(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [academy]);

  const visiblePlayers = useMemo(() => {
    const deskById = new Map((deskCtx?.players ?? []).map(p => [p.id, p]));
    const q = search.trim().toLowerCase();
    return players
      .map(pl => ({ pl, meta: deskById.get(pl.id) }))
      .filter(({ pl, meta }) => {
        if (q) {
          const hay = `${pl.name} ${meta?.active_plan_name ?? ''} ${meta?.guardian_label ?? ''} ${meta?.payment_status ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (accountFilter === 'overdue') return (meta?.due_minor ?? 0) > 0;
        if (accountFilter === 'delayed') return (meta?.days_late ?? 0) > 0;
        if (accountFilter === 'paid') return (meta?.due_minor ?? 0) === 0;
        if (accountFilter === 'selfpay') return Boolean(meta?.self_pay_enabled);
        if (accountFilter === 'noplan') return !meta?.active_plan_name;
        return true;
      })
      .sort((a, b) => (b.meta?.days_late ?? 0) - (a.meta?.days_late ?? 0) || (b.meta?.due_minor ?? 0) - (a.meta?.due_minor ?? 0));
  }, [accountFilter, deskCtx, players, search]);

  const toggleSelfPayQuick = useCallback(
    async (playerId: string, enabled: boolean) => {
      setBusy(true);
      try {
        await deskApi(academy, { action: 'set_self_pay', op: crypto.randomUUID(), player: playerId, enabled });
        await loadDesk();
        showToast(
          enabled ? t('Self-pay enabled for player.', 'تم تفعيل الدفع الذاتي للاعب.') : t('Self-pay disabled.', 'تم إيقاف الدفع الذاتي.'),
          'success',
        );
      } catch {
        showToast(t('Could not update self-pay setting.', 'تعذر تحديث إعداد الدفع الذاتي.'), 'error');
      } finally {
        setBusy(false);
      }
    },
    [academy, loadDesk, showToast, t],
  );

  const submitDirectEntry = useCallback(
    async (targetPlayer: Person) => {
      const amt = minor(directAmount);
      if (!Number.isFinite(amt) || amt < 1) return;
      setBusy(true);
      try {
        await deskApi(academy, {
          action: 'direct_entry',
          op: crypto.randomUUID(),
          player: targetPlayer.id,
          kind: directKind,
          amount: amt,
          method: directKind === 'receipt' ? directMethod : 'ledger',
          reference: directRef.trim(),
          note: directNote.trim(),
        });
        if (directKind === 'receipt') {
          openPrintableReceipt({
            locale,
            playerName: targetPlayer.name,
            amountMinor: amt,
            method: directMethod,
            reference: directRef.trim() || 'DESK',
            date: new Date().toISOString().slice(0, 16).replace('T', ' '),
            note: directNote.trim(),
          });
        }
        setDirectAmount('');
        setDirectRef('');
        setDirectNote('');
        setDirectPlayer(null);
        await loadDesk();
        showToast(
          directKind === 'receipt'
            ? t('Payment recorded and balance updated.', 'تم تسجيل الدفع وتحديث الرصيد.')
            : directKind === 'charge'
              ? t('Charge added to player balance.', 'تمت إضافة الرسوم إلى رصيد اللاعب.')
              : t('Credit applied to player balance.', 'تمت إضافة الخصم إلى رصيد اللاعب.'),
          'success',
        );
      } catch {
        showToast(t('Could not save billing entry.', 'تعذر حفظ القيد المالي.'), 'error');
      } finally {
        setBusy(false);
      }
    },
    [academy, directAmount, directKind, directMethod, directNote, directRef, loadDesk, locale, showToast, t],
  );

  return (
    <>
      <div className="ao-page-head">
        <div>
          <p className="ao-eyebrow">{t('MONEY & ACCOUNTS', 'المالية والحسابات')}</p>
          <h1>{t('Billing & Subscriptions', 'الفوترة والاشتراكات')}</h1>
          <p className="ao-subtitle">
            {t(
              'Manage family & self-pay accounts, monthly plans, session packs, InstaPay/Cash proofs, and statements.',
              'إدارة حسابات الأسر والدفع الذاتي والباقات الشهرية وحزم الحصص وإثباتات إنستاباي والكاش وكشوف الحساب.',
            )}
          </p>
        </div>
        <div className="ao-head-actions">
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            onClick={() => {
              setBatchPreview(null);
              setBatchRun(null);
              setDrawer('batch');
            }}
          >
            {t('Monthly batch bills', 'دفعة الفواتير الشهرية')}
          </button>
          <button type="button" className="ao-btn" onClick={() => { void loadPlayers(true); void loadDesk(); }} disabled={loading}>
            {t('Refresh', 'تحديث')}
          </button>
        </div>
      </div>

      {/* Single unified 4-tab bar */}
      <div className="ao-pill-tabs" style={{ marginBottom: 18 }}>
        {(
          [
            ['accounts', t(`Accounts & Overdue (${deskCtx?.totals?.overdue_count ?? 0})`, `الحسابات والمتأخرات (${deskCtx?.totals?.overdue_count ?? 0})`)],
            ['proofs', t(`Payment Proofs (${(deskCtx?.proofs ?? []).filter(p => p.status === 'pending').length})`, `إثباتات الدفع (${(deskCtx?.proofs ?? []).filter(p => p.status === 'pending').length})`)],
            ['catalog', t('Plans, Packs & Discounts', 'الباقات والحزم والخصومات')],
            ['reconcile', t('Recovery', 'الاستعادة')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`ao-pill-tab ${deskTab === id ? 'active' : ''}`}
            onClick={() => {
              setDeskTab(id);
              if (id === 'reconcile') switchSection('reconcile');
              else if (section === 'reconcile') switchSection('fees');
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Real Money KPI strip */}
      <section className="ao-bento">
        <div className="ao-hero-card" style={{ cursor: 'pointer' }} onClick={() => { setDeskTab('accounts'); setAccountFilter('overdue'); }}>
          <div className="ao-kpi-label" style={{ color: 'rgba(255,255,255,0.68)' }}>
            {t('TOTAL BALANCE DUE', 'إجمالي المستحق')}
          </div>
          <div className="ao-hero-val">{money(deskCtx?.totals?.total_due_minor ?? 0)}</div>
          <div className="ao-kpi-sub" style={{ color: 'rgba(255,255,255,0.68)' }}>
            {t(`${deskCtx?.totals?.overdue_count ?? 0} account(s) with balance due`, `${deskCtx?.totals?.overdue_count ?? 0} حساب مستحق`)}
          </div>
        </div>
        <div className="ao-kpi mint">
          <div className="ao-kpi-label">{t('COLLECTED THIS MONTH', 'المحصل هذا الشهر')}</div>
          <div className="ao-kpi-val">{money(deskCtx?.totals?.collected_month_minor ?? 0)}</div>
          <div className="ao-kpi-sub">{t('Confirmed family & self-pay receipts', 'إيصالات مؤكدة هذا الشهر')}</div>
        </div>
        <div className="ao-kpi lilac" style={{ cursor: 'pointer' }} onClick={() => setDeskTab('proofs')}>
          <div className="ao-kpi-label">{t('PENDING PROOFS', 'إثباتات بانتظار المراجعة')}</div>
          <div className="ao-kpi-val">{(deskCtx?.proofs ?? []).filter(p => p.status === 'pending').length}</div>
          <div className="ao-kpi-sub">{t('InstaPay, Vodafone Cash & Cash', 'إنستاباي، فودافون كاش وكاش')}</div>
        </div>
        <div className="ao-kpi glacier" style={{ cursor: 'pointer' }} onClick={() => setDeskTab('catalog')}>
          <div className="ao-kpi-label">{t('ACTIVE SUBSCRIPTIONS', 'الاشتراكات النشطة')}</div>
          <div className="ao-kpi-val">{(deskCtx?.subscriptions ?? []).filter(s => s.status === 'active' || s.status === 'frozen').length}</div>
          <div className="ao-kpi-sub">
            {(deskCtx?.totals?.expiring_count ?? 0) > 0
              ? t(`${deskCtx?.totals?.expiring_count} expiring soon`, `${deskCtx?.totals?.expiring_count} ينتهي قريباً`)
              : t(`${(deskCtx?.plans ?? []).filter(p => p.active).length} active plan(s)`, `${(deskCtx?.plans ?? []).filter(p => p.active).length} باقة نشطة`)}
          </div>
        </div>
      </section>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <div>
            <strong>{t('Unconfirmed billing operation', 'عملية فوترة غير مؤكدة')}</strong>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              <bdi>{pendingOp.operation}</bdi>
            </div>
          </div>
          <button type="button" className="ao-btn ao-btn-primary" onClick={() => void reconcileOp()} disabled={busy}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{errText(error)}</span>
          <button type="button" className="ao-btn" onClick={() => setError('')}>
            {t('Dismiss', 'إغلاق')}
          </button>
        </div>
      )}

      {deskTab === 'proofs' ? (
        <OwnerBillingDeskPanel
          locale={locale}
          academy={academy}
          mode="proofs"
          ctx={deskCtx}
          onReload={loadDesk}
          onGoToCatalog={() => setDeskTab('catalog')}
          onStatementChange={() => void loadPlayers(true)}
        />
      ) : deskTab === 'catalog' ? (
        <OwnerBillingDeskPanel
          locale={locale}
          academy={academy}
          mode="catalog"
          ctx={deskCtx}
          onReload={loadDesk}
          onGoToCatalog={() => setDeskTab('catalog')}
          onStatementChange={() => void loadPlayers(true)}
        />
      ) : deskTab === 'reconcile' ? (
        <section className="ao-card">
          <h2 className="ao-card-title">{t('Operation recovery', 'استعادة العمليات')}</h2>
          <p className="ao-subtitle" style={{ marginBottom: 14 }}>
            {t(
              'If a billing write was interrupted by a network drop, AcademyOS holds its idempotency key so you can verify whether it committed without double-charging.',
              'إذا انقطعت عملية فوترة بسبب الشبكة، يحتفظ النظام بمفتاح العملية للتحقق دون تكرار الخصم.',
            )}
          </p>
          {pendingOp ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <code style={{ fontSize: 12 }}><bdi>{pendingOp.operation}</bdi></code>
              <button type="button" className="ao-btn ao-btn-primary" onClick={() => void reconcileOp()} disabled={busy}>
                {t('Reconcile now', 'مطابقة الآن')}
              </button>
            </div>
          ) : (
            <div className="ao-empty">{t('No interrupted billing operations on this device.', 'لا توجد عمليات فوترة مقطوعة على هذا الجهاز.')}</div>
          )}
        </section>
      ) : (
        <>
          <section className="ao-card">
            <div className="ao-card-head">
              <div>
                <h2 className="ao-card-title">{t('Player accounts', 'حسابات اللاعبين')}</h2>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {(
                    [
                      ['all', t(`All (${players.length})`, `الكل (${players.length})`)],
                      ['overdue', t(`Balance Due (${deskCtx?.totals?.overdue_count ?? 0})`, `عليه رصيد (${deskCtx?.totals?.overdue_count ?? 0})`)],
                      ['delayed', t(`Delayed (${deskCtx?.totals?.delayed_count ?? 0})`, `متأخر (${deskCtx?.totals?.delayed_count ?? 0})`)],
                      ['paid', t('Paid', 'مدفوع')],
                      ['selfpay', t('Self-Pay', 'دفع ذاتي')],
                      ['noplan', t('No Plan', 'بلا باقة')],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`ao-btn ${accountFilter === id ? 'ao-btn-primary' : ''}`}
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => setAccountFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="search"
                className="ao-input"
                style={{ maxWidth: 260 }}
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t('Instant search player, plan, payer…', 'بحث فوري باللاعب أو الباقة أو الدافع…')}
              />
            </div>

            {loading ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="ao-skel" style={{ height: 48 }} />
                <div className="ao-skel" style={{ height: 48 }} />
                <div className="ao-skel" style={{ height: 48 }} />
              </div>
            ) : visiblePlayers.length === 0 ? (
              <div className="ao-empty">
                {t('No matching player accounts.', 'لا توجد حسابات لاعبين مطابقة.')}
              </div>
            ) : (
              <div className="ao-table-wrap">
                <table className="ao-table">
                  <thead>
                    <tr>
                      <th>{t('Player', 'اللاعب')}</th>
                      <th>{t('Plan & Period', 'الباقة والفترة')}</th>
                      <th>{t('Due Date & Status', 'موعد الاستحقاق والحالة')}</th>
                      <th>{t('Balance Due', 'المستحق')}</th>
                      <th>{t('Actions', 'الإجراءات')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePlayers.map(({ pl, meta }) => {
                      const due = meta?.due_minor ?? 0;
                      const daysLate = meta?.days_late ?? 0;
                      const status = meta?.payment_status ?? (due > 0 ? 'due_today' : 'paid');
                      const payerBadge = meta?.self_pay_enabled
                        ? t('Self-pay', 'دفع ذاتي')
                        : meta?.guardian_label
                          ? `${t('Parent', 'ولي الأمر')}: ${meta.guardian_label}`
                          : t('Direct / Desk', 'حساب مباشر');

                      const badgeStyle: Record<string, { bg: string; fg: string; label: string }> = {
                        overdue: {
                          bg: 'rgba(220, 38, 38, 0.12)',
                          fg: '#b91c1c',
                          label: t(`Delayed ${daysLate}d`, `متأخر ${daysLate} يوم`),
                        },
                        grace_late: {
                          bg: 'rgba(217, 119, 6, 0.14)',
                          fg: '#b45309',
                          label: t(`Late ${daysLate}d (grace)`, `متأخر ${daysLate} يوم (سماح)`),
                        },
                        due_today: {
                          bg: 'rgba(234, 88, 12, 0.12)',
                          fg: '#c2410c',
                          label: t('Due today', 'مستحق اليوم'),
                        },
                        due_soon: {
                          bg: 'rgba(37, 99, 235, 0.1)',
                          fg: '#1d4ed8',
                          label: t('Upcoming', 'قريباً'),
                        },
                        frozen: {
                          bg: 'rgba(100, 116, 139, 0.14)',
                          fg: '#475569',
                          label: t('Frozen', 'مجمد'),
                        },
                        paid: {
                          bg: 'rgba(22, 163, 74, 0.12)',
                          fg: '#15803d',
                          label: t('Paid', 'مدفوع'),
                        },
                      };
                      const pill = badgeStyle[status] ?? badgeStyle.paid;
                      return (
                        <tr key={pl.id} onClick={() => void openPlayer(pl)} style={{ cursor: 'pointer' }}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{pl.name}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{payerBadge}</div>
                          </td>
                          <td onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'grid', gap: 3, fontSize: 12.5 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: meta?.active_plan_name ? 600 : 400 }}>
                                  {meta?.active_plan_name
                                    ? `${meta.active_plan_name}${meta.plan_amount_minor ? ` · ${money(meta.plan_amount_minor)}` : ''}`
                                    : t('No plan', 'بلا باقة')}
                                </span>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, cursor: 'pointer', color: 'var(--ao-muted)' }}>
                                  <input
                                    type="checkbox"
                                    disabled={busy}
                                    checked={Boolean(meta?.self_pay_enabled)}
                                    onChange={e => void toggleSelfPayQuick(pl.id, e.target.checked)}
                                  />
                                  <span>{t('Self-pay', 'دفع ذاتي')}</span>
                                </label>
                              </div>
                              {meta?.period_start && (
                                <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                                  {meta.sessions_total
                                    ? `${meta.sessions_used ?? 0}/${meta.sessions_total} ${t('sessions', 'حصة')}`
                                    : meta.period_end
                                      ? `${meta.period_start} → ${meta.period_end}`
                                      : `${t('From', 'من')} ${meta.period_start}`}
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'grid', gap: 3 }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  width: 'fit-content',
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  background: pill.bg,
                                  color: pill.fg,
                                }}
                              >
                                {pill.label}
                              </span>
                              <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                                {due > 0 && meta?.due_on
                                  ? `${t('Due', 'استحقاق')}: ${meta.due_on}`
                                  : meta?.due_on
                                    ? `${t('Next due', 'القادم')}: ${meta.due_on}`
                                    : '—'}
                              </div>
                            </div>
                          </td>
                          <td>
                            <strong style={{ color: due > 0 ? '#dc2626' : 'inherit' }}>{money(due)}</strong>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} onClick={e => e.stopPropagation()}>
                              <button
                                type="button"
                                className="ao-btn ao-btn-primary"
                                style={{ padding: '5px 10px', fontSize: 12 }}
                                onClick={() => {
                                  setDirectPlayer(directPlayer?.id === pl.id ? null : pl);
                                  setDirectKind('receipt');
                                  setDirectAmount(due > 0 ? money(due) : '');
                                }}
                              >
                                {t('Record payment', 'تسجيل دفع')}
                              </button>
                              {due > 0 && (
                                <a
                                  href={buildWhatsAppReminderUrl({
                                    locale,
                                    playerName: pl.name,
                                    amountMinor: due,
                                    paymentSettings: deskCtx?.paymentSettings,
                                  })}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ao-btn"
                                  style={{ padding: '5px 10px', fontSize: 12 }}
                                >
                                  {t('WhatsApp', 'واتساب')}
                                </a>
                              )}
                              <button type="button" className="ao-btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => void openPlayer(pl)}>
                                {t('Open statement', 'فتح الكشف')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {directPlayer && (
              <div style={{ marginTop: 14, padding: 14, borderRadius: 12, border: '1px solid var(--ao-border)', background: 'var(--ao-bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong>{t(`Quick Entry — ${directPlayer.name}`, `قيد سريع — ${directPlayer.name}`)}</strong>
                  <button type="button" className="ao-btn" style={{ padding: '3px 8px', fontSize: 12 }} onClick={() => setDirectPlayer(null)}>
                    {t('Close', 'إغلاق')}
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Type', 'النوع')}</span>
                    <select className="ao-input" value={directKind} onChange={e => setDirectKind(e.target.value as 'receipt' | 'charge' | 'credit')}>
                      <option value="receipt">{t('Payment received', 'سداد مستلم')}</option>
                      <option value="charge">{t('Add charge / fee', 'إضافة رسوم')}</option>
                      <option value="credit">{t('Discount / credit', 'خصم / رصيد')}</option>
                    </select>
                  </label>
                  {directKind === 'receipt' && (
                    <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                      <span>{t('Method', 'الطريقة')}</span>
                      <select className="ao-input" value={directMethod} onChange={e => setDirectMethod(e.target.value as 'cash' | 'instapay' | 'vodafone_cash' | 'bank_transfer')}>
                        <option value="cash">{t('Cash', 'كاش')}</option>
                        <option value="instapay">InstaPay</option>
                        <option value="vodafone_cash">Vodafone Cash</option>
                        <option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option>
                      </select>
                    </label>
                  )}
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Amount', 'المبلغ')}</span>
                    <input className="ao-input" style={{ width: 110 }} type="number" step="0.01" placeholder="600.00" value={directAmount} onChange={e => setDirectAmount(e.target.value)} />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Reference (optional)', 'مرجع (اختياري)')}</span>
                    <input className="ao-input" style={{ width: 140 }} placeholder="Cash / IPN" value={directRef} onChange={e => setDirectRef(e.target.value)} />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                    <span>{t('Note', 'ملاحظة')}</span>
                    <input className="ao-input" style={{ width: 150 }} value={directNote} onChange={e => setDirectNote(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="ao-btn ao-btn-primary"
                    disabled={busy || !directAmount}
                    onClick={() => void submitDirectEntry(directPlayer)}
                  >
                    {directKind === 'receipt' ? t('Save & Print Receipt', 'حفظ وطباعة الإيصال') : t('Save entry', 'حفظ القيد')}
                  </button>
                </div>
              </div>
            )}
          </section>

          <OwnerBillingDeskPanel
            locale={locale}
            academy={academy}
            mode="subscriptions"
            ctx={deskCtx}
            onReload={loadDesk}
            onGoToCatalog={() => setDeskTab('catalog')}
            onStatementChange={() => void loadPlayers(true)}
          />
        </>
      )}

      {/* Statement & Actions Right Drawer */}
      <OwnerDrawer
        open={drawer !== 'none' && drawer !== 'batch'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={selectedPlayer?.name ?? t('Player billing', 'فواتير اللاعب')}
        subtitle={
          selectedPayer
            ? `${t('Payer', 'الدافع')}: ${selectedPayer.name}`
            : t('Direct / Self-Pay Billing History', 'سجل الفوترة والدفع المباشر')
        }
      >
        {detailLoading ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ao-skel" style={{ height: 64 }} />
            <div className="ao-skel" style={{ height: 52 }} />
            <div className="ao-skel" style={{ height: 52 }} />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Payers selector & grant */}
            <div>
              <div className="ao-kpi-label" style={{ marginBottom: 8 }}>{t('GUARDIANS & PAYER AUTHORITY', 'أولياء الأمور وصلاحية الدافع')}</div>
              {payers.length === 0 ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div className="ao-empty" style={{ padding: 12, textAlign: 'start' }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>
                      {t('Direct / Self-Pay Billing Account', 'حساب فوترة مباشر / دفع ذاتي')}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)', marginBottom: 8 }}>
                      {t(
                        'No guardian is required. Record cash/InstaPay payments or charges directly, or optionally link a parent.',
                        'لا يشترط ربط ولي أمر. يمكنك تسجيل الدفعات أو الرسوم مباشرة، أو ربط ولي أمر اختيارياً.',
                      )}
                    </div>
                    {selectedPlayer && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="ao-btn ao-btn-primary"
                          onClick={() => {
                            setDirectPlayer(selectedPlayer);
                            setDirectKind('receipt');
                            setDrawer('none');
                          }}
                        >
                          {t('Record payment / charge', 'تسجيل دفع أو رسوم')}
                        </button>
                        <Link
                          href={`/${locale}/workspace/${academy}/players/${selectedPlayer.id}/guardians`}
                          className="ao-btn"
                        >
                          {t('Link a guardian →', 'ربط ولي أمر →')}
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {payers.map(p => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: selectedPayer?.id === p.id ? '1.5px solid var(--ao-accent)' : '1px solid var(--ao-border)',
                        background: 'var(--ao-bg-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPayer(p);
                          void loadStatement(p.id);
                        }}
                        style={{ background: 'none', border: 'none', textAlign: 'start', cursor: 'pointer', flex: 1, color: 'inherit' }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{p.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                          {p.granted ? t('Authorized payer', 'دافع مصرح له') : t('Not authorized as payer', 'غير مصرح كدافع')}
                        </div>
                      </button>
                      <button
                        type="button"
                        className={`ao-btn ${p.granted ? '' : 'ao-btn-primary'}`}
                        disabled={busy || Boolean(pendingOp)}
                        onClick={() => void handleToggleGrant(p, !p.granted)}
                      >
                        {p.granted ? t('Pause payer', 'إيقاف') : t('Grant payer', 'تفعيل كدافع')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedPlayer && (selectedPlayerDirectEntries.length > 0 || payers.length === 0) && (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div className="ao-kpi-label">{t('PAYMENT & CHARGE HISTORY', 'سجل المدفوعات والرسوم')}</div>
                  {selectedPlayerDirectEntries.length > 0 && (
                    <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={exportDirectHistoryCsv}>
                      {t('Export CSV', 'تصدير CSV')}
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  <div className="ao-kpi champagne" style={{ padding: 12 }}>
                    <div className="ao-kpi-label">{t('CHARGED', 'الرسوم')}</div>
                    <div style={{ fontSize: 17, fontWeight: 800 }}><bdi>{money(selectedPlayerDirectTotals.charged)}</bdi></div>
                  </div>
                  <div className="ao-kpi mint" style={{ padding: 12 }}>
                    <div className="ao-kpi-label">{t('PAID', 'المدفوع')}</div>
                    <div style={{ fontSize: 17, fontWeight: 800 }}><bdi>{money(selectedPlayerDirectTotals.paid)}</bdi></div>
                  </div>
                  <div className="ao-kpi glacier" style={{ padding: 12 }}>
                    <div className="ao-kpi-label">{t('BALANCE', 'المتبقي')}</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: selectedPlayerDirectTotals.balance > 0 ? '#dc2626' : 'inherit' }}>
                      <bdi>{money(selectedPlayerDirectTotals.balance)}</bdi>
                    </div>
                  </div>
                </div>

                {selectedPlayerDirectEntries.length === 0 ? (
                  <div className="ao-empty" style={{ padding: 12 }}>
                    {t('No charges or payments recorded yet for this player.', 'لا توجد رسوم أو مدفوعات مسجلة لهذا اللاعب بعد.')}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {selectedPlayerDirectEntries.map(entry => {
                      const isPayment = entry.kind === 'receipt' || entry.kind === 'credit';
                      const label =
                        entry.kind === 'receipt'
                          ? t('Payment received', 'سداد مستلم')
                          : entry.kind === 'charge'
                            ? t('Plan / Fee charge', 'رسوم / اشتراك')
                            : entry.kind === 'credit'
                              ? t('Discount / credit', 'خصم / رصيد')
                              : t('Refund', 'استرداد');
                      return (
                        <div
                          key={entry.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 10,
                            border: '1px solid var(--ao-border)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 10,
                            fontSize: 13,
                          }}
                        >
                          <div style={{ display: 'grid', gap: 2 }}>
                            <div style={{ fontWeight: 700 }}>{label}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                              {entry.posted_on}
                              {entry.method && entry.method !== 'ledger' ? ` · ${entry.method}` : ''}
                              {entry.reference ? ` · ${entry.reference}` : ''}
                              {entry.note ? ` · ${entry.note}` : ''}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong style={{ color: isPayment ? '#15803d' : '#0f172a' }}>
                              <bdi>{isPayment ? '-' : '+'}{money(entry.amount_minor)}</bdi>
                            </strong>
                            {entry.kind === 'receipt' && (
                              <button
                                type="button"
                                className="ao-btn"
                                style={{ padding: '3px 8px', fontSize: 11.5 }}
                                onClick={() =>
                                  openPrintableReceipt({
                                    locale,
                                    playerName: selectedPlayer.name,
                                    amountMinor: entry.amount_minor,
                                    method: entry.method,
                                    reference: entry.reference || 'DESK',
                                    date: entry.posted_on,
                                    note: entry.note,
                                  })
                                }
                              >
                                {t('Receipt', 'إيصال')}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {selectedPayer && (
              <>
                {/* Statement summary */}
                {statement && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    <div className="ao-kpi champagne" style={{ padding: 12 }}>
                      <div className="ao-kpi-label">{t('DUE', 'المستحق')}</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}><bdi>{money(statement.totals.due)}</bdi></div>
                    </div>
                    <div className="ao-kpi mint" style={{ padding: 12 }}>
                      <div className="ao-kpi-label">{t('UNAPPLIED', 'غير مخصص')}</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}><bdi>{money(statement.totals.unapplied)}</bdi></div>
                    </div>
                    <div className="ao-kpi glacier" style={{ padding: 12 }}>
                      <div className="ao-kpi-label">{t('NET', 'الصافي')}</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}><bdi>{money(statement.totals.net)}</bdi></div>
                    </div>
                  </div>
                )}

                {/* Action switchers inside drawer */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className={`ao-pill-tab ${drawer === 'statement' ? 'active' : ''}`} onClick={() => setDrawer('statement')}>
                    {t('Ledger', 'السجل')}
                  </button>
                  <button type="button" className={`ao-pill-tab ${drawer === 'assign' ? 'active' : ''}`} onClick={() => setDrawer('assign')}>
                    {t('Set fee', 'تعيين رسم')}
                  </button>
                  <button type="button" className={`ao-pill-tab ${drawer === 'issue' ? 'active' : ''}`} onClick={() => { setIssuePreview(null); setDrawer('issue'); }}>
                    {t('Issue bill', 'إصدار فاتورة')}
                  </button>
                  <button type="button" className={`ao-pill-tab ${drawer === 'receipt' ? 'active' : ''}`} onClick={() => setDrawer('receipt')}>
                    {t('Record receipt', 'تسجيل إيصال')}
                  </button>
                  <button type="button" className={`ao-pill-tab ${drawer === 'credit' ? 'active' : ''}`} onClick={() => setDrawer('credit')}>
                    {t('Credit', 'ائتمان')}
                  </button>
                  <button type="button" className={`ao-pill-tab ${drawer === 'unapply' ? 'active' : ''}`} onClick={() => setDrawer('unapply')}>
                    {t('Unapply', 'إلغاء تخصيص')}
                  </button>
                </div>

                {drawer === 'statement' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {statement && statement.items.length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button type="button" className="ao-btn ao-btn--sm" onClick={exportStatementCsv}>
                          {t('Export CSV', 'تصدير CSV')}
                        </button>
                      </div>
                    )}
                    {!statement || statement.items.length === 0 ? (
                      <div className="ao-empty">{t('No billing entries yet.', 'لا توجد قيود فواتير بعد.')}</div>
                    ) : (
                      statement.items.map(item => (
                        <div
                          key={`${item.seq}-${item.id}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '10px 12px',
                            borderRadius: 12,
                            border: '1px solid var(--ao-border)',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>
                              {item.kind.toUpperCase()} {item.period ? `· ${item.period}` : ''}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                              <bdi>{item.date}</bdi> {item.detail ? `· ${item.detail}` : ''} {item.method ? `· ${item.method}` : ''}
                            </div>
                          </div>
                          <div style={{ fontWeight: 800, fontSize: 14 }}>
                            <bdi>{money(item.amount)}</bdi>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {drawer === 'assign' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label className="ao-field">
                      <span>{t('Monthly fee amount', 'قيمة الرسم الشهري')}</span>
                      <input className="ao-input" value={feeAmount} onChange={e => setFeeAmount(e.target.value)} placeholder="500.00" />
                    </label>
                    <label className="ao-field">
                      <span>{t('Effective start date', 'تاريخ البدء')}</span>
                      <input type="date" className="ao-input" value={feeStart} onChange={e => setFeeStart(e.target.value)} />
                    </label>
                    <label className="ao-field">
                      <span>{t('Optional end date', 'تاريخ الانتهاء (اختياري)')}</span>
                      <input type="date" className="ao-input" value={feeEnd} onChange={e => setFeeEnd(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={busy || Number.isNaN(minor(feeAmount))}
                      onClick={() =>
                        void runMutation(
                          'assign',
                          { start: feeStart, end: feeEnd || null, amount: minor(feeAmount) },
                          () => { setFeeAmount(''); setDrawer('statement'); },
                        )
                      }
                    >
                      {t('Save fee assignment', 'حفظ الرسم')}
                    </button>
                  </div>
                )}

                {drawer === 'issue' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label className="ao-field">
                      <span>{t('Billing month', 'شهر الفاتورة')}</span>
                      <input type="month" className="ao-input" value={issueMonth} onChange={e => { setIssueMonth(e.target.value); setIssuePreview(null); }} />
                    </label>
                    <button type="button" className="ao-btn" disabled={busy} onClick={() => void handlePreviewBill()}>
                      {t('Preview bill', 'معاينة الفاتورة')}
                    </button>
                    {issuePreview && (
                      <div className="ao-card" style={{ padding: 14 }}>
                        <div style={{ fontWeight: 700 }}>{t('Preview ready', 'المعاينة جاهزة')}</div>
                        <div style={{ fontSize: 13, marginTop: 6 }}>
                          {t('Amount', 'المبلغ')}: <strong><bdi>{money(issuePreview.amount)}</bdi></strong>
                        </div>
                        {issuePreview.due && (
                          <div style={{ fontSize: 12, color: 'var(--ao-muted)', marginTop: 2 }}>
                            {t('Due', 'الاستحقاق')}: <bdi>{issuePreview.due}</bdi>
                          </div>
                        )}
                        <button
                          type="button"
                          className="ao-btn ao-btn-primary"
                          style={{ marginTop: 12, width: '100%' }}
                          disabled={busy}
                          onClick={() =>
                            void runMutation(
                              'issue',
                              { month: issueMonth, review: issuePreview.review },
                              () => { setIssuePreview(null); setDrawer('statement'); },
                            )
                          }
                        >
                          {t('Confirm & issue bill', 'تأكيد وإصدار الفاتورة')}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {drawer === 'receipt' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label className="ao-field">
                      <span>{t('Amount received', 'المبلغ المستلم')}</span>
                      <input className="ao-input" value={rcAmount} onChange={e => setRcAmount(e.target.value)} placeholder="500.00" />
                    </label>
                    <label className="ao-field">
                      <span>{t('Received date', 'تاريخ الاستلام')}</span>
                      <input type="date" className="ao-input" value={rcDate} onChange={e => setRcDate(e.target.value)} />
                    </label>
                    <label className="ao-field">
                      <span>{t('Payment method', 'طريقة الدفع')}</span>
                      <select className="ao-input" value={rcMethod} onChange={e => setRcMethod(e.target.value as 'cash' | 'bank')}>
                        <option value="cash">{t('Cash', 'نقدي')}</option>
                        <option value="bank">{t('Bank transfer', 'تحويل بنكي')}</option>
                      </select>
                    </label>
                    <label className="ao-field">
                      <span>{rcMethod === 'bank' ? t('Transfer reference (required)', 'مرجع التحويل (مطلوب)') : t('Reference (optional)', 'المرجع (اختياري)')}</span>
                      <input className="ao-input" value={rcRef} onChange={e => setRcRef(e.target.value)} />
                    </label>
                    {bills.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div className="ao-kpi-label">{t('ALLOCATE TO BILLS (OPTIONAL · MULTI-BILL SPLIT)', 'تخصيص للفواتير (اختياري · تقسيم متعدد)')}</div>
                        <div style={{ display: 'grid', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                          {bills.map(b => (
                            <div key={b.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 10, border: '1px solid var(--ao-border)', background: 'var(--ao-bg-subtle)' }}>
                              <div style={{ fontSize: 12.5 }}>
                                <strong><bdi>{b.period ?? b.date}</bdi></strong>
                                <span style={{ color: 'var(--ao-muted)', marginInlineStart: 6 }}><bdi>{money(b.amount)}</bdi></span>
                              </div>
                              <input
                                className="ao-input"
                                style={{ width: 96, height: 30, fontSize: 12 }}
                                placeholder="0.00"
                                value={rcAllocations[b.id] ?? ''}
                                onChange={e => setRcAllocations(prev => ({ ...prev, [b.id]: e.target.value }))}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {rcMethod === 'bank' && !rcRef.trim() && (
                      <div className="ao-hint ao-hint--warn">{t('Bank transfers require a reference number.', 'التحويل البنكي يتطلب رقم مرجع.')}</div>
                    )}
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={busy || Number.isNaN(minor(rcAmount)) || (rcMethod === 'bank' && !rcRef.trim())}
                      onClick={() => {
                        const amt = minor(rcAmount);
                        const allocationsPayload = Object.entries(rcAllocations)
                          .map(([bill, val]) => ({ bill, amount: minor(val) }))
                          .filter(x => !Number.isNaN(x.amount) && x.amount > 0);
                        const allocTotal = allocationsPayload.reduce((s, x) => s + x.amount, 0);
                        if (allocTotal > amt) {
                          setError('invalid');
                          return;
                        }
                        void runMutation(
                          'receipt',
                          { received: rcDate, method: rcMethod, reference: rcRef.trim(), amount: amt, allocations: allocationsPayload },
                          () => { setRcAmount(''); setRcRef(''); setRcAllocations({}); setDrawer('statement'); },
                        );
                      }}
                    >
                      {t('Record receipt', 'تسجيل الإيصال')}
                    </button>
                  </div>
                )}

                {drawer === 'credit' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label className="ao-field">
                      <span>{t('Bill to credit', 'الفاتورة')}</span>
                      <select className="ao-input" value={corrTargetId} onChange={e => setCorrTargetId(e.target.value)}>
                        <option value="">{t('Select bill…', 'اختر فاتورة…')}</option>
                        {bills.map(b => (
                          <option key={b.id} value={b.id}>{b.period ?? b.date} · {money(b.amount)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="ao-field">
                      <span>{t('Credit amount', 'مبلغ الائتمان')}</span>
                      <input className="ao-input" value={corrAmount} onChange={e => setCorrAmount(e.target.value)} placeholder="100.00" />
                    </label>
                    <label className="ao-field">
                      <span>{t('Reason (required)', 'السبب (مطلوب)')}</span>
                      <input className="ao-input" value={corrReason} onChange={e => setCorrReason(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={busy || !corrTargetId || Number.isNaN(minor(corrAmount)) || !corrReason.trim()}
                      onClick={() =>
                        void runMutation(
                          'credit',
                          { bill: corrTargetId, amount: minor(corrAmount), reason: corrReason.trim() },
                          () => { setCorrAmount(''); setCorrReason(''); setCorrTargetId(''); setDrawer('statement'); },
                        )
                      }
                    >
                      {t('Apply credit', 'تطبيق الائتمان')}
                    </button>
                  </div>
                )}

                {drawer === 'unapply' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label className="ao-field">
                      <span>{t('Allocation to unapply', 'التخصيص المراد إلغاؤه')}</span>
                      <select className="ao-input" value={corrTargetId} onChange={e => setCorrTargetId(e.target.value)}>
                        <option value="">{t('Select allocation…', 'اختر تخصيصاً…')}</option>
                        {allocations.map(a => (
                          <option key={a.id} value={a.id}>{a.date} · {money(a.amount)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="ao-field">
                      <span>{t('Amount to unapply', 'المبلغ')}</span>
                      <input className="ao-input" value={corrAmount} onChange={e => setCorrAmount(e.target.value)} placeholder="100.00" />
                    </label>
                    <label className="ao-field">
                      <span>{t('Reason (required)', 'السبب (مطلوب)')}</span>
                      <input className="ao-input" value={corrReason} onChange={e => setCorrReason(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={busy || !corrTargetId || Number.isNaN(minor(corrAmount)) || !corrReason.trim()}
                      onClick={() =>
                        void runMutation(
                          'unapply',
                          { allocation: corrTargetId, amount: minor(corrAmount), reason: corrReason.trim() },
                          () => { setCorrAmount(''); setCorrReason(''); setCorrTargetId(''); setDrawer('statement'); },
                        )
                      }
                    >
                      {t('Unapply allocation', 'إلغاء التخصيص')}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </OwnerDrawer>

      {/* Monthly Batch Generation Right Drawer */}
      <OwnerDrawer
        open={drawer === 'batch'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={t('Monthly batch billing', 'دفعة الفواتير الشهرية')}
        subtitle={t('Preview and issue monthly bills for authorized payers.', 'معاينة وإصدار الفواتير الشهرية للدافعين المصرح لهم.')}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ao-card" style={{ padding: 14, display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
              {t('Auto-Renew Subscriptions (Direct & Self-Pay)', 'التجديد التلقائي للاشتراكات (المباشر والذاتي)')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
              {t(
                'Renew all active auto-renew plans whose period ended or session pack finished, and post their opening prepaid charge in one click.',
                'جدّد جميع الاشتراكات المنتهية المفعّل بها التجديد التلقائي ورحّل رسوم الفترة الجديدة بضغطة واحدة.',
              )}
            </div>
            <div>
              <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={() => void handleBulkAutoRenew()}>
                {busy ? t('Renewing…', 'جارٍ التجديد…') : t('Renew all due auto-renew plans', 'تجديد جميع الاشتراكات المستحقة')}
              </button>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--ao-border)', margin: '2px 0' }} />

          <label className="ao-field">
            <span>{t('Target billing month', 'شهر الفوترة')}</span>
            <input type="month" className="ao-input" value={batchMonth} onChange={e => { setBatchMonth(e.target.value); setBatchPreview(null); setBatchRun(null); }} />
          </label>
          <button type="button" className="ao-btn ao-btn-primary" disabled={busy || players.length === 0} onClick={() => void handlePrepareBatchScope()}>
            {busy ? t('Preparing preview…', 'جارٍ التجهيز…') : t('Preview eligible accounts', 'معاينة الحسابات المؤهلة')}
          </button>

          {batchPreview && (
            <div className="ao-card" style={{ padding: 14 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>
                {t('Preview summary', 'ملخص المعاينة')} · <bdi>{batchPreview.month}</bdi>
              </div>
              <div style={{ fontSize: 13, color: 'var(--ao-muted)' }}>
                {t('Ready', 'جاهز')}: <strong>{batchPreview.ready}</strong> · {t('Blocked', 'محظور')}: <strong>{batchPreview.unresolved}</strong> · {t('Total', 'الإجمالي')}: <strong>{batchPreview.expected}</strong>
              </div>
              {batchPreview.ready > 0 && !batchRun && (
                <button
                  type="button"
                  className="ao-btn ao-btn-primary"
                  style={{ marginTop: 12, width: '100%' }}
                  disabled={busy}
                  onClick={() => void handleStartBatch()}
                >
                  {t('Start & process batch', 'بدء ومعالجة الدفعة')}
                </button>
              )}
            </div>
          )}

          {savedBatchId && !batchRun && (
            <div className="ao-alert" style={{ marginBottom: 0 }}>
              <span>{t('An unfinished batch run was found.', 'توجد دفعة فواتير غير مكتملة.')}</span>
              <button type="button" className="ao-btn ao-btn-primary ao-btn--sm" disabled={busy} onClick={() => void handleResumeBatch(savedBatchId)}>
                {t('Resume batch', 'استئناف الدفعة')}
              </button>
            </div>
          )}

          {batchRun && (
            <div className="ao-card" style={{ padding: 14 }}>
              <div style={{ fontWeight: 700 }}>{t('Batch result', 'نتيجة الدفعة')}: {batchRun.state}</div>
              <div style={{ fontSize: 13, color: 'var(--ao-muted)', marginTop: 4 }}>
                {t('Issued', 'تم الإصدار')}: {batchRun.completed} / {batchRun.expected} · {t('Failed', 'فشل')}: {batchRun.failed}
              </div>
              {batchRun.state !== 'complete' && (
                <button
                  type="button"
                  className="ao-btn ao-btn-primary ao-btn--sm"
                  style={{ marginTop: 10 }}
                  disabled={busy}
                  onClick={() => void handleResumeBatch(batchRun.id)}
                >
                  {t('Continue processing', 'متابعة المعالجة')}
                </button>
              )}
            </div>
          )}
        </div>
      </OwnerDrawer>
    </>
  );
}
