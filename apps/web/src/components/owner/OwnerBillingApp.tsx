'use client';

import { useConfirmDialog } from '../ui/confirm-dialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRecoveryState } from './use-recovery-state';
import './owner-portal.css';
import WorkspaceShell from '../workspace-shell';
import { UserButton, useUser } from '@clerk/nextjs';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { WorkspaceReadFailure } from '@/lib/workspace-read-owner';
import { useToast } from '../ui/toast';
import OwnerDrawer from './OwnerDrawer';
import programStyles from './PlayerBilling.module.css';
import OwnerBillingDeskPanel, {
  buildWhatsAppReminderUrl,
  deskApi,
  subscriptionWrite,
  openPrintableReceipt,
  type DeskContext,
  type DeskDirectEntry,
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
type DirectRequest = {
  action: 'direct_entry_checked';
  op: string;
  player: string;
  kind: 'receipt' | 'charge' | 'credit';
  amount: number;
  method: string;
  reference: string;
  note: string;
};
type DirectRecovery =
  | { state: 'committed'; receipt: DeskDirectEntry }
  | { state: 'cancelled' | 'unconfirmed' };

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


type BillingProps = { initialPlayer?: string; locale: string; academy: string; section?: BillingSection };
export default function OwnerBillingApp(props: BillingProps) {
  const serverSubject = useWorkspaceSubject();
  const { user } = useUser();
  const subject = serverSubject ?? user?.id ?? 'anonymous';
  const { locale, academy } = props;
  const path = '/workspace/' + academy + '/billing';
  const title = locale === 'ar' ? 'فواتير الأسر' : 'Family billing';
  return (
    <WorkspaceShell locale={locale} role="owner" module="operations"
      title={title} context={locale === 'ar' ? 'مساحة مالك الأكاديمية' : 'Academy Owner workspace'}
      homeHref={'/' + locale + '/workspace'}
      languageHref={'/' + (locale === 'ar' ? 'en' : 'ar') + path}
      navigation={[{ href: '/' + locale + path, label: title, current: true }]}
      account={<UserButton />}>
      <div className="ao-shell" style={{ display: 'block', minHeight: 0, padding: 16 }}>
        <BillingWorkspace key={JSON.stringify([subject, academy, props.initialPlayer])} {...props} subject={subject} />
      </div>
    </WorkspaceShell>
  );
}
function BillingWorkspace({ initialPlayer, locale, academy, section: initialSection = 'fees', subject }: BillingProps & { subject: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const router = useRouter();
  const { showToast } = useToast();
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const storageKey = `academyos:billing:op:${subject}:${academy}`;
  const directStorageKey = `academyos:billing:direct-op:${subject}:${academy}`;

  const [section, setSection] = useState<BillingSection>(initialSection);
  const [deskTab, setDeskTab] = useState<'accounts' | 'proofs' | 'catalog' | 'reconcile'>(
    initialSection === 'reconcile' ? 'reconcile' : 'accounts',
  );
  const [accountFilter, setAccountFilter] = useState<'all' | 'overdue' | 'delayed' | 'paid' | 'selfpay' | 'noplan'>('all');
  const [deskFailed, setDeskFailed] = useState(false);
  const deskRead = useRef(0);
  const [deskCtx, setDeskCtx] = useState<DeskContext | null>(null);
  const [players, setPlayers] = useState<Person[]>([]);
  const [subscriptionsOpen, setSubscriptionsOpen] = useState(false);
  const openedLink = useRef<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<Person | null>(null);
  const [payers, setPayers] = useState<Person[]>([]);
  const [selectedPayer, setSelectedPayer] = useState<Person | null>(null);
  const [statement, setStatement] = useState<Statement | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useRecoveryState<Original | null>(storageKey, raw => {
    try {
      const op = JSON.parse(raw ?? 'null');
      return op && uuidPattern.test(op.player) && uuidPattern.test(op.link) && uuidPattern.test(op.operation) ? op : null;
    } catch { return null; }
  });

  // Drawer mode
  const [drawer, setDrawer] = useState<'none' | 'statement' | 'assign' | 'issue' | 'receipt' | 'credit' | 'unapply' | 'batch'>('none');
  const [ledgerView, setLedgerView] = useState<'family' | 'direct'>('family');

  // Form states
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [feeStart, setFeeStart] = useState(today);
  const [feeEnd, setFeeEnd] = useState('');
  const [feeAmount, setFeeAmount] = useState('');

  const [issueMonth, setIssueMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [issuePreview, setIssuePreview] = useState<PreviewResult | null>(null);

  const [rcDate, setRcDate] = useState(today);
  const [fundsVerified, setFundsVerified] = useState(false);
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
  const [directPending, setDirectPending] = useRecoveryState<{ key: string; op: string } | null>(directStorageKey,
    raw => raw && uuidPattern.test(raw) ? { key: directStorageKey, op: raw } : null);
  const [directRecoveryState, setDirectRecoveryState] = useState('');
  const [directReceipt, setDirectReceipt] = useState<{ key: string; entry: DeskDirectEntry } | null>(null);
  const [directRequest, setDirectRequest] = useState<{ key: string; body: DirectRequest } | null>(null);
  const directInFlight = useRef(false);
  const directScope = useRef(directStorageKey);
  const directOperation = directPending?.key === directStorageKey ? directPending.op : null;

  const confirmDiscard = useConfirmDialog();
  const directDirty = Boolean(directPlayer && !directOperation && (directAmount ||
    directKind !== 'receipt' || directMethod !== 'cash' || directRef || directNote));
  useEffect(() => {
    if (!directDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [directDirty]);

  function resetDirect(player: Person | null) {
    setDirectPlayer(player);
    setDirectAmount('');
    setDirectKind('receipt');
    setDirectMethod('cash');
    setDirectRef('');
    setDirectNote('');
  }

  const amountInput = useRef<HTMLInputElement>(null);
  async function changeDirect(player: Person | null, balance = 0) {
    if (busy || directOperation || directInFlight.current) return;
    if (player && player.id === directPlayer?.id) {
      amountInput.current?.focus();
      return;
    }
    if (directDirty && !await confirmDiscard({
      title: t('Discard this entry?', 'تجاهل هذا القيد؟'),
      description: t('Your unsaved payment details will be lost.', 'ستفقد تفاصيل الدفع غير المحفوظة.'),
      confirmLabel: t('Discard', 'تجاهل'), cancelLabel: t('Keep editing', 'متابعة التعديل'),
      tone: 'destructive',
    })) return;
    if (directInFlight.current || directScope.current !== directStorageKey) return;
    resetDirect(player);
    if (player && balance > 0) setDirectAmount(money(balance));
  }

  // Batch generation states
  const [batchMonth, setBatchMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [batchScope, setBatchScope] = useState<GenerationScopeMember[]>([]);
  const [batchPreview, setBatchPreview] = useState<GenerationPreview | null>(null);
  const [batchRun, setBatchRun] = useState<GenerationRun | null>(null);
  const batchStorageKey = `academyos:billing:batch:${subject}:${academy}`;
  const [savedBatchId, setSavedBatchId] = useRecoveryState<string | null>(batchStorageKey, raw => raw && uuidPattern.test(raw) ? raw : null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    directScope.current = directStorageKey;
    return () => { mounted.current = false; directScope.current = ''; };
  }, [directStorageKey]);

  const fetchPlayers = useCallback(async (forceFresh = false) => {
    const ac = new AbortController();
    const items: Person[] = [];
    let after: string | undefined;
    for (let i = 0; i < 20; i++) {
      const page = await readOwner.read<{ items: Person[]; more: boolean }>(
        'owner', '/api/billing', { action: 'players', ...(after ? { after } : {}) },
        ac.signal, { forceFresh: forceFresh || i > 0 },
      );
      items.push(...(page.items ?? []));
      if (!page.more) break;
      after = page.items.at(-1)?.id;
      if (!after) break;
    }
    return items;
  }, [readOwner]);
  const loadPlayers = useCallback(async (forceFresh = false) => {
    try {
      const items = await fetchPlayers(forceFresh);
      if (mounted.current) { setError(''); setPlayers(items); }
    } catch (err) {
      if (mounted.current) setError(err instanceof WorkspaceReadFailure ? err.code : err instanceof Error ? err.message : 'unavailable');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [fetchPlayers]);
  useEffect(() => {
    let active = true;
    void fetchPlayers().then(items => {
      if (active) { setError(''); setPlayers(items); setLoading(false); }
    }, err => {
      if (active) { setError(err instanceof WorkspaceReadFailure ? err.code : err instanceof Error ? err.message : 'unavailable'); setLoading(false); }
    });
    return () => { active = false; };
  }, [fetchPlayers]);

  const familyDirty = Boolean(feeAmount || feeEnd || feeStart !== today || issuePreview || rcAmount ||
    rcRef || rcMethod !== 'cash' || rcDate !== today || Object.values(rcAllocations).some(Boolean) ||
    corrTargetId || corrAmount || corrReason || fundsVerified);
  function clearFamilyDraft() {
    setFeeAmount(''); setFeeEnd(''); setFeeStart(today);
    setIssuePreview(null); setIssueMonth(today.slice(0, 7));
    setRcAmount(''); setRcRef(''); setRcMethod('cash'); setRcDate(today);
    setRcAllocations({}); setFundsVerified(false);
    setCorrTargetId(''); setCorrAmount(''); setCorrReason('');
  }

  const detailRead = useRef(0);
  const loadStatement = useCallback(async (linkId: string) => {
    const request = ++detailRead.current;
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
      if (!mounted.current || request !== detailRead.current) return;
      setStatement(first ? { ...first, items: allItems } : null);
    } catch (err) {
      if (!mounted.current || request !== detailRead.current) return;
      setStatement(null);
      setError(err instanceof WorkspaceReadFailure ? err.code : 'unavailable');
    } finally {
      if (mounted.current && request === detailRead.current) setDetailLoading(false);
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
    const request = ++detailRead.current;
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
      if (!mounted.current || request !== detailRead.current) return;
      const list = page.items ?? [];
      setPayers(list);
      const granted = list.find(p => p.granted) ?? list.find(p => p.account) ?? null;
      if (granted) {
        setSelectedPayer(granted);
        await loadStatement(granted.id);
      } else {
        setDetailLoading(false);
      }
    } catch (err) {
      if (!mounted.current || request !== detailRead.current) return;
      setError(err instanceof WorkspaceReadFailure ? err.code : 'unavailable');
      setDetailLoading(false);
    }
  }, [readOwner, loadStatement, section]);

  useEffect(() => {
    if (!initialPlayer || openedLink.current === initialPlayer || !deskCtx) return;
    const player = players.find(p => p.id === initialPlayer);
    if (!player) return;
    const meta = deskCtx.players.find(p => p.id === player.id);
    const programTerm = deskCtx.subscriptions.find(s => s.player_id === player.id && s.program_quote && s.program_due);
    const isFamilyAccount = programTerm
      ? programTerm.payer_kind === 'guardian'
      : Boolean(meta?.guardian_label && (!meta.self_pay_enabled || deskCtx.overdue?.some(item => item.player_id === player.id && item.due_minor > 0)));
    const frame = requestAnimationFrame(() => {
      openedLink.current = initialPlayer;
      setLedgerView(isFamilyAccount ? 'family' : 'direct');
      void openPlayer(player);
      const url = new URL(window.location.href);
      url.searchParams.delete('player');
      window.history.replaceState(window.history.state, '', url);
    });
    return () => cancelAnimationFrame(frame);
  }, [initialPlayer, deskCtx, players, openPlayer]);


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
      await Promise.all([loadStatement(selectedPayer.id), loadDesk()]);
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
      await loadDesk();
      if (selectedPayer) await loadStatement(selectedPayer.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGrant = async (payer: Person, enabled: boolean) => {
    if (!selectedPlayer || busy || pendingOp) return;
    if (familyDirty && !window.confirm(t('Discard unsaved billing changes?', 'تجاهل تعديلات الفوترة غير المحفوظة؟'))) return;
    clearFamilyDraft();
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
      await Promise.all([openPlayer(selectedPlayer), loadDesk()]);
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
      const res = await subscriptionWrite<{ renewed_count: number; total_charged: number }>(subject, academy, {
        action: 'bulk_renew_due',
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
  const billRemaining = useMemo(() => {
    const rem: Record<string, number> = {};
    for (const b of bills) rem[b.id] = b.amount;
    for (const item of statement?.items ?? []) {
      if (!item.bill || !(item.bill in rem)) continue;
      if (item.kind === 'allocation' || item.kind === 'credit') rem[item.bill] -= item.amount;
      else if (item.kind === 'unapply') rem[item.bill] += item.amount;
    }
    for (const id of Object.keys(rem)) rem[id] = Math.max(0, rem[id]);
    return rem;
  }, [bills, statement]);

  const computeAutoAllocations = useCallback(
    (amountStr: string) => {
      const amt = minor(amountStr);
      if (Number.isNaN(amt) || amt <= 0) return {};
      let left = amt;
      const next: Record<string, string> = {};
      for (const b of bills) {
        const dueOnBill = billRemaining[b.id] ?? 0;
        if (dueOnBill <= 0 || left <= 0) continue;
        const apply = Math.min(dueOnBill, left);
        next[b.id] = money(apply);
        left -= apply;
      }
      return next;
    },
    [bills, billRemaining],
  );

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
    const read = ++deskRead.current;
    setDeskFailed(false);
    try {
      const data = await deskApi<DeskContext>(academy, { action: 'desk_context' });
      if (!mounted.current || read !== deskRead.current) return;
      setDeskCtx(data);
      setDeskFailed(false);
    } catch {
      if (!mounted.current || read !== deskRead.current) return;
      setDeskCtx(null);
      setDeskFailed(true);
    }
  }, [academy]);

  useEffect(() => {
    void loadDesk();
  }, [loadDesk]);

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
        if (typeof meta?.due_minor !== 'number' || !Number.isSafeInteger(meta.due_minor)) return accountFilter === 'all';
        if (accountFilter === 'overdue') return (meta?.due_minor ?? 0) > 0;
        if (accountFilter === 'delayed') return (meta?.days_late ?? 0) > 0;
        if (accountFilter === 'paid') return Boolean(meta.active_plan_name) && meta.due_minor === 0 && (!meta.payment_status || meta.payment_status === 'paid');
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

  const printDirectReceipt = (entry: DeskDirectEntry, playerName: string) => {
    openPrintableReceipt({
      locale,
      playerName,
      amountMinor: entry.amount_minor,
      method: entry.method,
      reference: entry.reference || entry.id,
      date: entry.posted_on,
      note: entry.note,
    });
  };

  const finishDirect = async (entry: DeskDirectEntry | null, autoPrint = false) => {
    if (directScope.current !== directStorageKey) return;
    sessionStorage.removeItem(directStorageKey);
    setDirectRequest(null);
    setDirectPending(null);
    setDirectRecoveryState('');
    resetDirect(null);
    if (entry) {
      if (entry.kind === 'receipt') {
        setDirectReceipt({ key: directStorageKey, entry });
        const player = players.find(item => item.id === entry.player_id);
        if (autoPrint && player) printDirectReceipt(entry, player.name);
      }
      showToast(t('Billing entry recorded.', 'تم تسجيل القيد المالي.'), 'success');
      await loadDesk();
    } else {
      showToast(t('The interrupted entry was cancelled.', 'تم إلغاء القيد المقطوع.'), 'success');
    }
  };

  const runDirect = async (work: () => Promise<void>) => {
    if (directInFlight.current || subject === 'anonymous') return;
    directInFlight.current = true;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      if (directScope.current === directStorageKey) {
        const code = error instanceof Error ? error.message : '';
        if (code === 'conflict' || code === 'denied' || code === 'sign_in_required' || code === 'invalid') {
          setDirectRecoveryState(errText(code));
        } else {
          setDirectRecoveryState(t(
            'The entry could not be confirmed. Check the original before recording another entry.',
            'لم يتم تأكيد القيد. تحقق من القيد الأصلي قبل تسجيل قيد آخر.',
          ));
        }
      }
    } finally {
      directInFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const submitDirectEntry = (targetPlayer: Person) => void runDirect(async () => {
    const amount = minor(directAmount);
    if (!Number.isFinite(amount)) return;
    const existing = sessionStorage.getItem(directStorageKey);
    if (existing) {
      setDirectPending({ key: directStorageKey, op: existing });
      return;
    }
    setDirectReceipt(null);
    setDirectRecoveryState('');
    const body: DirectRequest = {
      action: 'direct_entry_checked',
      op: crypto.randomUUID(),
      player: targetPlayer.id,
      kind: directKind,
      amount,
      method: directKind === 'receipt' ? directMethod : 'ledger',
      reference: directRef.trim(),
      note: directNote.trim(),
    };
    sessionStorage.setItem(directStorageKey, body.op);
    setDirectRequest({ key: directStorageKey, body });
    setDirectPending({ key: directStorageKey, op: body.op });
    try {
      await finishDirect(await deskApi<DeskDirectEntry>(academy, body), true);
    } catch (err) {
      if (err instanceof Error && err.message === 'unavailable') {
        await finishDirect(await deskApi<DeskDirectEntry>(academy, { ...body, action: 'direct_entry' }), true);
        return;
      }
      throw err;
    }
  });

  const reconcileDirect = (cancel: boolean) => void runDirect(async () => {
    if (!directOperation) return;
    try {
      const result = await deskApi<DirectRecovery>(academy, { action: 'direct_operation', op: directOperation, cancel });
      if (directScope.current !== directStorageKey) return;
      if (result.state === 'committed') await finishDirect(result.receipt);
      else if (result.state === 'cancelled' || cancel) await finishDirect(null);
      else setDirectRecoveryState(t(
        'No saved receipt found yet. Retry the original entry or cancel it before starting a new one.',
        'لم يتم العثور على إيصال محفوظ بعد. أعد محاولة القيد الأصلي أو ألغِه قبل بدء قيد جديد.',
      ));
    } catch (err) {
      if (cancel && directScope.current === directStorageKey) {
        await finishDirect(null);
        return;
      }
      throw err;
    }
  });

  const retryDirect = () => void runDirect(async () => {
    const saved = directRequest;
    if (!saved || saved.key !== directStorageKey || saved.body.op !== directOperation) return;
    await finishDirect(await deskApi<DeskDirectEntry>(academy, saved.body));
  });

  const confirmedReceipt = directReceipt?.key === directStorageKey ? directReceipt.entry : null;
  const entered = Number.isNaN(minor(rcAmount)) ? 0 : minor(rcAmount);
  const currentDue = statement?.totals.due ?? 0;
  const remaining = Math.max(0, currentDue - entered);
  const excess = Math.max(0, entered - currentDue);
  const receiptPlayer = confirmedReceipt && players.find(player => player.id === confirmedReceipt.player_id);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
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
            ['accounts', t(`Accounts & Overdue (${deskCtx?.totals?.overdue_count ?? '—'})`, `الحسابات والمتأخرات (${deskCtx?.totals?.overdue_count ?? '—'})`)],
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

      {deskFailed && <div className="ao-alert" role="alert">{t('Balances unavailable. Refresh to try again.', 'الأرصدة غير متاحة. اضغط تحديث للمحاولة مجدداً.')}</div>}
      {deskTab === 'accounts' && deskCtx?.totals && (
        <div
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}
          aria-label={t('Billing totals', 'مجاميع الفوترة')}
        >
          <div className="ao-kpi" style={{ borderBlockEnd: '3px solid #ef4444', display: 'grid', gap: 6 }}>
            <div className="ao-kpi-label">{t('Total balance due', 'إجمالي المستحق')}</div>
            <div className="ao-kpi-val"><bdi>{money(deskCtx.totals.total_due_minor)}</bdi></div>
            <button
              type="button"
              className="ao-btn"
              style={{ justifySelf: 'start', padding: '4px 10px', fontSize: 12 }}
              onClick={() => { setDeskTab('accounts'); setAccountFilter('overdue'); }}
            >
              {t(`View overdue (${deskCtx.totals.overdue_count})`, `عرض المتأخرات (${deskCtx.totals.overdue_count})`)}
            </button>
          </div>

          <div className="ao-kpi" style={{ borderBlockEnd: '3px solid #22c55e', display: 'grid', gap: 6 }}>
            <div className="ao-kpi-label">{t('Collected this month', 'المحصل هذا الشهر')}</div>
            <div className="ao-kpi-val"><bdi>{money(deskCtx.totals.collected_month_minor)}</bdi></div>
            <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
              {t('Confirmed family & direct receipts', 'مقبوضات الأسر والدفع المباشر المؤكدة')}
            </div>
          </div>

          <div className="ao-kpi" style={{ borderBlockEnd: '3px solid #f59e0b', display: 'grid', gap: 6 }}>
            <div className="ao-kpi-label">{t('Pending payment proofs', 'إثباتات بانتظار المراجعة')}</div>
            <div className="ao-kpi-val"><bdi>{deskCtx.proofs.filter(proof => proof.status === 'pending').length}</bdi></div>
            <button
              type="button"
              className="ao-btn"
              style={{ justifySelf: 'start', padding: '4px 10px', fontSize: 12 }}
              onClick={() => setDeskTab('proofs')}
            >
              {t('Review proofs', 'مراجعة الإثباتات')}
            </button>
          </div>

          <div className="ao-kpi" style={{ borderBlockEnd: '3px solid var(--ao-accent, #84cc16)', display: 'grid', gap: 6 }}>
            <div className="ao-kpi-label">{t('Active subscriptions', 'الاشتراكات النشطة')}</div>
            <div className="ao-kpi-val">
              <bdi>{deskCtx.subscriptions.filter(subscription => subscription.status === 'active' || subscription.status === 'frozen').length}</bdi>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                {(deskCtx.totals.expiring_count ?? 0) > 0
                  ? t(`Expiring soon: ${deskCtx.totals.expiring_count}`, `تنتهي قريباً: ${deskCtx.totals.expiring_count}`)
                  : t(`${deskCtx.plans.filter(plan => plan.active).length} active plans`, `${deskCtx.plans.filter(plan => plan.active).length} باقة نشطة`)}
              </span>
              <button
                type="button"
                className="ao-btn"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setDeskTab('catalog')}
              >
                {t('Plans & packs', 'الباقات والحزم')}
              </button>
            </div>
          </div>
        </div>
      )}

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

      {(directOperation || directRecoveryState) && (
        <section className="ao-card" aria-label={t('Direct entry recovery', 'استعادة القيد المباشر')}>
          <p role="status">{directRecoveryState || t('This direct entry is awaiting confirmation.', 'هذا القيد المباشر بانتظار التأكيد.')}</p>
          {directOperation && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="ao-btn" disabled={busy} onClick={() => reconcileDirect(false)}>
                {t('Check original entry', 'تحقق من القيد الأصلي')}
              </button>
              {directRequest?.body.op === directOperation && (
                <button type="button" className="ao-btn" disabled={busy} onClick={retryDirect}>
                  {t('Retry original entry', 'أعد محاولة القيد الأصلي')}
                </button>
              )}
              <button type="button" className="ao-btn" disabled={busy} onClick={() => reconcileDirect(true)}>
                {t('Cancel if unposted', 'ألغِه إن لم يُسجّل')}
              </button>
            </div>
          )}
        </section>
      )}

      {confirmedReceipt && receiptPlayer && (
        <div role="status">
          <button type="button" className="ao-btn" onClick={() => printDirectReceipt(confirmedReceipt, receiptPlayer.name)}>
            {t('Print recorded receipt', 'طباعة الإيصال المسجل')}
          </button>
        </div>
      )}

      {deskTab === 'proofs' ? (
        <OwnerBillingDeskPanel subject={subject}
          locale={locale}
          academy={academy}
          mode="proofs"
          ctx={deskCtx}
          onReload={loadDesk}
          onGoToCatalog={() => setDeskTab('catalog')}
          onStatementChange={() => void loadPlayers(true)}
        />
      ) : deskTab === 'catalog' ? (
        <OwnerBillingDeskPanel subject={subject}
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
              'If your connection drops, check whether the payment was saved before trying again.',
              'إذا انقطع الاتصال، تحقّق من حفظ الدفعة قبل المحاولة مجددًا.',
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
                      ['overdue', t(`Balance Due (${deskCtx?.totals?.overdue_count ?? '—'})`, `عليه رصيد (${deskCtx?.totals?.overdue_count ?? '—'})`)],
                      ['delayed', t(`Delayed (${deskCtx?.totals?.delayed_count ?? '—'})`, `متأخر (${deskCtx?.totals?.delayed_count ?? '—'})`)],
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
                      onClick={() => {setAccountFilter(id);}}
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
                onChange={e => {setSearch(e.target.value);}}
                placeholder={t('Player, plan or payer', 'بحث فوري باللاعب أو الباقة أو الدافع…')}
              />
            </div>

            {/* The roster can arrive before balances. Only expose rows once both reads settle. */}
            {loading || !deskCtx ? (
              deskFailed ? null : <div role="status" aria-label={t('Loading player accounts', 'جارٍ تحميل حسابات اللاعبين')} style={{ display: 'grid', gap: 10 }}>
                <div className="ao-skel" style={{ height: 48 }} />
                <div className="ao-skel" style={{ height: 48 }} />
                <div className="ao-skel" style={{ height: 48 }} />
              </div>
            ) : visiblePlayers.length === 0 ? (
              <div className="ao-empty">
                {t('No matching player accounts.', 'لا توجد حسابات لاعبين مطابقة.')}
              </div>
            ) : (
              <div className="ao-table-wrap" tabIndex={0} role="region" aria-label={t('Player accounts', 'حسابات اللاعبين')}>
                <table className="ao-table">
                  <thead>
                    <tr>
                      <th>{t('Account / Player', 'الحساب / اللاعب')}</th>
                      <th>{t('Plan & Period', 'الباقة والفترة')}</th>
                      <th>{t('Status & Due Date', 'الحالة والاستحقاق')}</th>
                      <th>{t('Outstanding', 'المستحق')}</th>
                      <th>{t('Next action', 'الإجراء')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePlayers.map(({ pl, meta }) => {
                      if (typeof meta?.due_minor !== 'number' || !Number.isSafeInteger(meta.due_minor)) {
                        return (
                          <tr key={pl.id}>
                            <td>{pl.name}</td>
                            <td colSpan={4}>{t('Balance unavailable', 'الرصيد غير متاح')}</td>
                          </tr>
                        );
                      }
                      const due = meta.due_minor;
                      const daysLate = meta?.days_late ?? 0;
                      const status = meta?.payment_status ?? (due > 0 ? 'due_today' : 'paid');
                      const programCoverage = deskCtx?.subscriptions.find(s=>s.player_id===pl.id && s.program_quote && s.status==='active' && s.ends_on===meta.period_end);
                      const programTerm = deskCtx?.subscriptions.find(s=>s.player_id===pl.id && s.program_quote && s.program_due);
                      const isFamilyAccount = programTerm ? programTerm.payer_kind==='guardian' : Boolean(meta.guardian_label && (!meta.self_pay_enabled || deskCtx?.overdue?.some(item=>item.player_id===pl.id && item.due_minor>0)));
                      const payerBadge = !isFamilyAccount && meta?.self_pay_enabled
                        ? t('Direct / Self-pay', 'حساب مباشر / دفع ذاتي')
                        : meta?.guardian_label
                          ? `${t('Family account', 'حساب أسري')} · ${meta.guardian_label}`
                          : t('Direct player account', 'حساب لاعب مباشر');

                      const badgeStyle: Record<string, { bg: string; fg: string; label: string }> = {
                        overdue: {
                          bg: 'rgba(220, 38, 38, 0.12)',
                          fg: '#b91c1c',
                          label: t(`Overdue ${daysLate}d`, `متأخر ${daysLate} يوم`),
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
                      const pill = programTerm
                        ? {bg:'transparent',fg:'inherit',label:t('Payment required','مطلوب السداد')}
                        : !due && !meta.active_plan_name && status==='paid'
                        ? {bg:'transparent',fg:'inherit',label:t('No plan','بدون خطة')}
                        : badgeStyle[status] ?? { bg: 'transparent', fg: 'inherit', label: t('Unknown', 'غير معروف') };
                      return (
                        <tr key={pl.id} onClick={() => { setLedgerView(isFamilyAccount ? 'family' : 'direct'); void openPlayer(pl); }} style={{ cursor: 'pointer' }}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{pl.name}</div>
                            {programTerm && <small>{t('Training on hold','التدريب معلق')}</small>}
                            <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{payerBadge}</div>
                          </td>
                          <td>
                            <div style={{ display: 'grid', gap: 2, fontSize: 12.5 }}>
                              <span style={{ fontWeight: meta?.active_plan_name ? 600 : 400 }}>
                                {meta?.active_plan_name
                                  ? `${meta.active_plan_name}${meta.plan_amount_minor ? ` · ${money(meta.plan_amount_minor)}` : ''}`
                                  : t('No active plan', 'بلا باقة نشطة')}
                              </span>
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
                                  : programCoverage && !due
                                    ? t('Renew manually','تجديد يدوي')
                                  : meta?.due_on
                                    ? `${t('Next due', 'القادم')}: ${meta.due_on}`
                                    : '—'}
                              </div>
                            </div>
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            <strong style={{ color: due > 0 ? '#dc2626' : 'inherit' }}>{money(due)}</strong>
                          </td>
                          <td onClick={e => e.stopPropagation()}>
                            <button
                              type="button"
                              className={`ao-btn ${due > 0 ? 'ao-btn-primary' : ''}`}
                              style={{ padding: '5px 12px', fontSize: 12 }}
                              disabled={busy}
                              onClick={event => {
                                event.stopPropagation();
                                setLedgerView(isFamilyAccount ? 'family' : 'direct');
                                void openPlayer(pl);
                                if (due > 0 && isFamilyAccount) {
                                  setRcAmount(money(due));
                                  setDrawer('receipt');
                                } else if (due > 0) {
                                  void changeDirect(pl, due);
                                }
                              }}
                            >
                              {due > 0 ? t('Record payment', 'تسجيل دفعة') : t('Open account', 'فتح الحساب')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

        </>
      )}

      {/* Statement & Actions Right Drawer */}
      <OwnerDrawer
        open={drawer !== 'none' && drawer !== 'batch'}
        dirty={familyDirty || Boolean(directDirty && directPlayer?.id === selectedPlayer?.id)}
        onClose={() => {
          if (busy) return;
          detailRead.current++;
          clearFamilyDraft();
          if (directPlayer?.id === selectedPlayer?.id) resetDirect(null);
          setSubscriptionsOpen(false);
          setLedgerView('family');
          setDrawer('none');
        }}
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
            <div className={programStyles.switcher}>
              <button type="button" aria-pressed={!subscriptionsOpen} onClick={() => setSubscriptionsOpen(false)}>
                {t('Payments & history', 'الدفعات والسجل')}
              </button>
              <button type="button" aria-pressed={subscriptionsOpen} onClick={() => setSubscriptionsOpen(true)}>
                {t('Subscriptions', 'الاشتراكات')}
              </button>
            </div>
            {selectedPlayer && <div hidden={!subscriptionsOpen} className={programStyles.plans}>
              <OwnerBillingDeskPanel key={selectedPlayer.id} subject={subject} locale={locale}
                academy={academy} initialPlayer={selectedPlayer.id} mode="subscriptions" ctx={deskCtx}
                onReload={loadDesk}
                onGoToCatalog={() => {
                  if ((familyDirty || directDirty) && !window.confirm(t('Discard unsaved billing changes?', 'تجاهل تعديلات الفوترة غير المحفوظة؟'))) return;
                  clearFamilyDraft();
                  resetDirect(null);
                  setSubscriptionsOpen(false);
                  setDrawer('none');
                  setDeskTab('catalog');
                }}
                onStatementChange={() => {
                  void loadPlayers(true);
                  if (selectedPayer) void loadStatement(selectedPayer.id);
                }}
              />
            </div>}
            <div style={{ display: subscriptionsOpen ? 'none' : 'contents' }}>
            {/* Unmistakable Ledger Switcher (Family vs Direct) + Inline Recovery when blocked */}
            {selectedPlayer && (() => {
              const playerMeta = deskCtx?.players.find(p => p.id === selectedPlayer.id);
              const hasFamily = Boolean(selectedPayer);
              const activeLedger: 'family' | 'direct' = hasFamily ? ledgerView : 'direct';
              const term = deskCtx?.subscriptions.filter(s=>s.program_quote && s.player_id===selectedPlayer.id &&
                (activeLedger==='family'?s.guardian_link_id===selectedPayer?.id:s.payer_kind==='self'))
                .sort((a,b)=>Number(Boolean(b.program_due))-Number(Boolean(a.program_due)) || b.starts_on.localeCompare(a.starts_on))[0];
              const totalDue = activeLedger === 'family' && statement ? statement.totals.due : selectedPlayerDirectTotals.balance;
              return (
                <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--ao-border)', background: 'var(--ao-bg-subtle)', display: 'grid', gap: 10 }}>
                  {term?.program_quote && <div className={programStyles.summary}>
                    <div>{term.plan_name} · {deskCtx?.programs?.find(p=>p.id===term.program_quote?.program)?.name}
                      <small>{term.starts_on} → {term.ends_on}</small>
                    </div>
                    <div><strong>{money(term.program_due ?? 0)} {t('EGP','ج.م')}</strong>
                      <small>{term.program_due ? t('Training on hold','التدريب معلق'):t('Membership paid','الاشتراك مدفوع')}</small>
                    </div>
                    <details><summary>{term.program_quote.dates.length} {t('scheduled','مجدولة')} · {term.program_quote.extra} {t('extra','إضافية')}</summary>
                      <p>{money(term.program_quote.base)} + {money(term.program_quote.supplement)} = {money(term.program_quote.total)}</p>
                      {term.program_quote.dates.join(' · ')}
                    </details>
                  </div>}
                  {hasFamily && (
                    <div role="tablist" aria-label={t('Choose ledger', 'اختر الدفتر')} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeLedger === 'family'}
                        className={`ao-btn ${activeLedger === 'family' ? 'ao-btn-primary' : ''}`}
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => setLedgerView('family')}
                      >
                        {t('Family Ledger (Guardian)', 'دفتر الأسرة (ولي الأمر)')}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeLedger === 'direct'}
                        className={`ao-btn ${activeLedger === 'direct' ? 'ao-btn-primary' : ''}`}
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => setLedgerView('direct')}
                      >
                        {t('Direct Player Ledger', 'دفتر اللاعب المباشر')}
                      </button>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: activeLedger === 'family' ? 'rgba(37,99,235,0.12)' : 'rgba(132,204,22,0.18)', color: activeLedger === 'family' ? '#1d4ed8' : 'var(--ao-ink)' }}>
                      {activeLedger === 'family' && selectedPayer
                        ? `${t('Viewing: Family Ledger', 'تعرض الآن: دفتر الأسرة')} · ${selectedPayer.name}`
                        : t('Viewing: Direct Player Ledger (Self-Pay)', 'تعرض الآن: دفتر اللاعب المباشر (دفع ذاتي)')}
                    </span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {totalDue > 0 && (
                        <a
                          href={buildWhatsAppReminderUrl({
                            locale,
                            playerName: selectedPlayer.name,
                            amountMinor: totalDue,
                            paymentSettings: deskCtx?.paymentSettings,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ao-btn"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                        >
                          {t('WhatsApp reminder', 'تذكير واتساب')}
                        </a>
                      )}
                      <button
                        type="button"
                        className="ao-btn ao-btn-primary"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        hidden={activeLedger === 'family' && drawer === 'receipt'}
                        disabled={busy || (activeLedger === 'direct' && Boolean(directOperation))}
                        onClick={() => {
                          if (activeLedger === 'family' && selectedPayer) {
                            const amtStr = rcAmount || (statement && statement.totals.due > 0 ? money(statement.totals.due) : '');
                            if (amtStr) {
                              setRcAmount(amtStr);
                              setRcAllocations(computeAutoAllocations(amtStr));
                            }
                            setDrawer('receipt');
                          } else {
                            void changeDirect(selectedPlayer, selectedPlayerDirectTotals.balance);
                          }
                        }}
                      >
                        {activeLedger === 'family' ? t('Collect family payment', 'تحصيل دفعة أسرة') : t('Record direct payment', 'تسجيل دفعة مباشرة')}
                      </button>
                    </div>
                  </div>

                  {directOperation && (
                    <div style={{ padding: 10, borderRadius: 10, border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.1)', display: 'grid', gap: 8, fontSize: 12 }}>
                      <strong>{t('A previous direct entry is awaiting confirmation (blocking new direct payments).', 'هناك قيد مباشر سابق بانتظار التأكيد (يمنع تسجيل دفعات مباشرة جديدة).')}</strong>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => void reconcileDirect(false)}>
                          {t('Check original entry', 'تحقق من القيد الأصلي')}
                        </button>
                        <button type="button" className="ao-btn ao-btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy} onClick={() => void reconcileDirect(true)}>
                          {t('Cancel if unposted', 'ألغِه إن لم يُسجّل')}
                        </button>
                      </div>
                    </div>
                  )}

                  {activeLedger === 'direct' && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--ao-muted)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={Boolean(playerMeta?.self_pay_enabled)}
                        onChange={e => void toggleSelfPayQuick(selectedPlayer.id, e.target.checked)}
                      />
                      <span>
                        {t(
                          'Self-pay mode enabled (direct entries & subscriptions post to this player’s direct ledger, separate from family bills)',
                          'وضع الدفع الذاتي مفعل (القيود المباشرة والاشتراكات تُرحّل لدفتر اللاعب المباشر بشكل منفصل عن فواتير الأسرة)',
                        )}
                      </span>
                    </label>
                  )}
                </div>
              );
            })()}

            {/* Inline Direct Payment / Charge Form inside Drawer with Before -> After Preview */}
            {selectedPlayer && directPlayer?.id === selectedPlayer.id && !directOperation && (() => {
              const enteredMinor = Number.isNaN(minor(directAmount)) ? 0 : minor(directAmount);
              const beforeBal = selectedPlayerDirectTotals.balance;
              const afterBal =
                directKind === 'charge'
                  ? beforeBal + enteredMinor
                  : Math.max(0, beforeBal - enteredMinor);
              const excessCredit =
                directKind !== 'charge' && enteredMinor > beforeBal
                  ? enteredMinor - beforeBal
                  : 0;
              return (
                <div style={{ padding: 14, borderRadius: 12, border: '1.5px solid var(--ao-accent, #84cc16)', background: 'var(--ao-bg-subtle)', display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13.5 }}>{t('Record direct payment / entry', 'تسجيل دفعة / قيد مباشر')}</strong>
                    <button type="button" className="ao-btn" style={{ padding: '3px 8px', fontSize: 12 }} disabled={busy} onClick={() => void changeDirect(null)}>
                      {t('Close', 'إغلاق')}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label className="ao-field" style={{ margin: 0 }}>
                      <span>{t('Entry type', 'النوع')}</span>
                      <select className="ao-input" value={directKind} onChange={e => setDirectKind(e.target.value as 'receipt' | 'charge' | 'credit')}>
                        <option value="receipt">{t('Payment received', 'سداد مستلم')}</option>
                        <option value="charge">{t('Add charge / fee', 'إضافة رسوم')}</option>
                        <option value="credit">{t('Discount / credit', 'خصم / رصيد')}</option>
                      </select>
                    </label>
                    {directKind === 'receipt' && (
                      <label className="ao-field" style={{ margin: 0 }}>
                        <span>{t('Method', 'الطريقة')}</span>
                        <select className="ao-input" value={directMethod} onChange={e => setDirectMethod(e.target.value as 'cash' | 'instapay' | 'vodafone_cash' | 'bank_transfer')}>
                          <option value="cash">{t('Cash', 'كاش')}</option>
                          <option value="instapay">InstaPay</option>
                          <option value="vodafone_cash">Vodafone Cash</option>
                          <option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option>
                        </select>
                      </label>
                    )}
                    <label className="ao-field" style={{ margin: 0 }}>
                      <span>{t('Amount', 'المبلغ')}</span>
                      <input ref={amountInput} autoFocus className="ao-input" type="number" step="0.01" placeholder="600.00" value={directAmount} onChange={e => setDirectAmount(e.target.value)} />
                    </label>
                    <label className="ao-field" style={{ margin: 0 }}>
                      <span>{t('Reference (optional)', 'مرجع (اختياري)')}</span>
                      <input className="ao-input" placeholder="Cash / IPN" value={directRef} onChange={e => setDirectRef(e.target.value)} />
                    </label>
                  </div>
                  <label className="ao-field" style={{ margin: 0 }}>
                    <span>{t('Note (optional)', 'ملاحظة (اختياري)')}</span>
                    <input className="ao-input" value={directNote} onChange={e => setDirectNote(e.target.value)} />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, padding: 10, borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 12 }}>
                    <div>
                      <div style={{ color: 'var(--ao-muted)' }}>{t('Current balance', 'الرصيد الحالي')}</div>
                      <strong><bdi>{money(beforeBal)}</bdi></strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--ao-muted)' }}>{directKind === 'charge' ? t('Charge added', 'الرسوم المضافة') : t('Applied', 'المبلغ المطبق')}</div>
                      <strong><bdi>{directKind === 'charge' ? '+' : '-'}{money(enteredMinor)}</bdi></strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--ao-muted)' }}>{excessCredit > 0 ? t('Surplus credit', 'رصيد فائض') : t('Remaining', 'المتبقي')}</div>
                      <strong style={{ color: excessCredit > 0 ? '#15803d' : afterBal > 0 ? '#dc2626' : '#15803d' }}>
                        <bdi>{money(excessCredit > 0 ? excessCredit : afterBal)}</bdi>
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ao-btn ao-btn-primary"
                    disabled={busy || Boolean(directOperation) || !directAmount || Number.isNaN(minor(directAmount))}
                    onClick={() => void submitDirectEntry(selectedPlayer)}
                  >
                    {directKind === 'receipt'
                      ? t(`Confirm payment · ${directAmount || '0.00'} & Print Receipt`, `تأكيد الدفع · ${directAmount || '0.00'} وطباعة الإيصال`)
                      : t('Confirm & save entry', 'تأكيد وحفظ القيد')}
                  </button>
                </div>
              );
            })()}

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
                          disabled={busy || Boolean(directOperation)}
                          onClick={() => {
                            void changeDirect(selectedPlayer, selectedPlayerDirectTotals.balance);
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
                          if (p.id === selectedPayer?.id || busy || (!p.granted && !p.account)) return;
                          if (familyDirty && !window.confirm(t('Discard unsaved billing changes?', 'تجاهل تعديلات الفوترة غير المحفوظة؟'))) return;
                          clearFamilyDraft();
                          setStatement(null);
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

            {selectedPlayer && (!selectedPayer || ledgerView === 'direct') && (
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
                            <strong style={{ color: isPayment ? '#22c55e' : 'var(--ao-ink)' }}>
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

            {selectedPayer && ledgerView === 'family' && (
              <>
                {/* Statement summary — plain language labels */}
                {statement && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    <div className="ao-kpi champagne" style={{ padding: 12 }}>
                      <div className="ao-kpi-label">{t('OWED NOW', 'المستحق الآن')}</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: statement.totals.due > 0 ? '#dc2626' : '#15803d' }}><bdi>{money(statement.totals.due)}</bdi></div>
                    </div>
                    <div className="ao-kpi mint" style={{ padding: 12 }}>
                      <div className="ao-kpi-label">{t('ACCOUNT CREDIT', 'رصيد دائن متاح')}</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}><bdi>{money(statement.totals.unapplied)}</bdi></div>
                    </div>
                    <div className="ao-kpi glacier" style={{ padding: 12 }}>
                      <div className="ao-kpi-label">{t('TOTAL PAID', 'إجمالي المدفوع')}</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}><bdi>{money(statement.totals.net)}</bdi></div>
                    </div>
                  </div>
                )}

                {/* Single-row primary tabs + secondary tools disclosure */}
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', overflowX: 'auto' }}>
                    <button type="button" className={`ao-pill-tab ${drawer === 'statement' ? 'active' : ''}`} style={{ flex: 'none' }} onClick={() => setDrawer('statement')}>
                      {t('History', 'السجل')}
                    </button>
                    <button
                      type="button"
                      className={`ao-pill-tab ${drawer === 'receipt' ? 'active' : ''}`}
                      style={{ flex: 'none' }}
                      onClick={() => {
                        const amtStr = rcAmount || (statement && statement.totals.due > 0 ? money(statement.totals.due) : '');
                        if (amtStr) {
                          setRcAmount(amtStr);
                          setRcAllocations(computeAutoAllocations(amtStr));
                        }
                        setDrawer('receipt');
                      }}
                    >
                      {t('Collect payment', 'تحصيل دفعة')}
                    </button>
                    <button type="button" className={`ao-pill-tab ${drawer === 'issue' ? 'active' : ''}`} style={{ flex: 'none' }} onClick={() => { setIssuePreview(null); setDrawer('issue'); }}>
                      {t('Issue bill', 'إصدار فاتورة')}
                    </button>
                  </div>
                  <details open={drawer === 'assign' || drawer === 'credit' || drawer === 'unapply'}>
                    <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--ao-muted)', fontWeight: 600 }}>
                      {t('More billing actions (monthly fee, discount, undo)', 'إجراءات فوترة إضافية (رسم شهري، خصم، إلغاء تخصيص)')}
                    </summary>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      <button type="button" className={`ao-pill-tab ${drawer === 'assign' ? 'active' : ''}`} onClick={() => setDrawer('assign')}>
                        {t('Set monthly fee', 'تعيين رسم شهري')}
                      </button>
                      <button type="button" className={`ao-pill-tab ${drawer === 'credit' ? 'active' : ''}`} onClick={() => setDrawer('credit')}>
                        {t('Discount / credit', 'خصم / ائتمان')}
                      </button>
                      <button type="button" className={`ao-pill-tab ${drawer === 'unapply' ? 'active' : ''}`} onClick={() => setDrawer('unapply')}>
                        {t('Undo allocation', 'إلغاء تخصيص')}
                      </button>
                    </div>
                  </details>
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
                          () => { setFeeAmount(''); setFeeStart(today); setFeeEnd(''); setDrawer('statement'); },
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
                  <div onChangeCapture={() => setFundsVerified(false)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label className="ao-field">
                      <span>{t('Amount received', 'المبلغ المستلم')}</span>
                      <input
                        className="ao-input"
                        autoFocus
                        value={rcAmount}
                        onChange={e => {
                          const val = e.target.value;
                          setRcAmount(val);
                          setRcAllocations(computeAutoAllocations(val));
                        }}
                        placeholder={money(currentDue) || '500.00'}
                      />
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, padding: 10, borderRadius: 10, border: '1px solid var(--ao-border)', background: 'var(--ao-bg-subtle)', fontSize: 12 }}>
                      <div>
                        <div style={{ color: 'var(--ao-muted)' }}>{t('Previous balance', 'الرصيد السابق')}</div>
                        <strong><bdi>{money(currentDue)}</bdi></strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--ao-muted)' }}>{t('Payment received', 'المدفوع')}</div>
                        <strong><bdi>-{money(entered)}</bdi></strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--ao-muted)' }}>{excess > 0 ? t('Unapplied credit', 'رصيد غير مخصص') : t('Remaining', 'المتبقي')}</div>
                        <strong style={{ color: excess > 0 ? '#15803d' : remaining > 0 ? '#dc2626' : '#15803d' }}>
                          <bdi>{money(excess > 0 ? excess : remaining)}</bdi>
                        </strong>
                      </div>
                    </div>
                    {excess > 0 && (
                      <div style={{ fontSize: 12, color: '#15803d' }}>
                        {t(
                          `Overpayment of ${money(excess)} will be kept on this family account as unapplied credit.`,
                          `سيتم حفظ مبلغ الفائض (${money(excess)}) كرصيد دائن غير مخصص على حساب الأسرة.`,
                        )}
                      </div>
                    )}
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
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div className="ao-kpi-label">{t('APPLIED TO OPEN BILLS (AUTO-FILLED)', 'مخصص للفواتير المفتوحة (تلقائياً)')}</div>
                          <button
                            type="button"
                            className="ao-btn"
                            style={{ padding: '2px 8px', fontSize: 11.5 }}
                            onClick={() => setRcAllocations(computeAutoAllocations(rcAmount))}
                          >
                            {t('Auto-fill', 'توزيع تلقائي')}
                          </button>
                        </div>
                        <div style={{ display: 'grid', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                          {bills.map(b => {
                            const rem = billRemaining[b.id] ?? b.amount;
                            return (
                              <div key={b.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 10, border: '1px solid var(--ao-border)', background: 'var(--ao-bg-subtle)' }}>
                                <div style={{ fontSize: 12.5 }}>
                                  <strong><bdi>{b.period ?? b.date}</bdi></strong>
                                  <span style={{ color: rem > 0 ? '#dc2626' : '#15803d', marginInlineStart: 6, fontWeight: 600 }}>
                                    {rem > 0
                                      ? t(`${money(rem)} owed of ${money(b.amount)}`, `متبقي ${money(rem)} من ${money(b.amount)}`)
                                      : t('Paid', 'مسددة')}
                                  </span>
                                </div>
                                <input
                                  className="ao-input"
                                  style={{ width: 96, height: 30, fontSize: 12 }}
                                  placeholder="0.00"
                                  value={rcAllocations[b.id] ?? ''}
                                  onChange={e => setRcAllocations(prev => ({ ...prev, [b.id]: e.target.value }))}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {rcMethod === 'bank' && !rcRef.trim() && (
                      <div className="ao-hint ao-hint--warn">{t('Bank transfers require a reference number.', 'التحويل البنكي يتطلب رقم مرجع.')}</div>
                    )}
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                      <input type="checkbox" checked={fundsVerified} onChange={e => setFundsVerified(e.target.checked)} />
                      {t('I verified receipt of these funds', 'تحققت من استلام هذه الأموال')}
                    </label>
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={!fundsVerified || busy || Boolean(pendingOp) || Number.isNaN(minor(rcAmount)) || (rcMethod === 'bank' && !rcRef.trim())}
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
                          () => { setFundsVerified(false); setRcMethod('cash'); setRcDate(today); setRcAmount(''); setRcRef(''); setRcAllocations({}); setDrawer('statement'); },
                        );
                      }}
                    >
                      {entered > 0 ? t(`Confirm payment · ${money(entered)}`, `تأكيد الدفع · ${money(entered)}`) : t('Record receipt', 'تسجيل الإيصال')}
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
    </div>
  );
}
