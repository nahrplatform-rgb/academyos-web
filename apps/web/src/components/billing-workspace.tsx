'use client';
import Link from 'next/link';
import { useUser, UserButton } from '@clerk/nextjs';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import WorkspaceShell from './workspace-shell';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import { useToast } from './ui/toast';
import { useConfirmDialog } from './ui/confirm-dialog';
import { SkeletonPage } from './ui/skeleton';
import { Button, Input, Select } from './ui/controls';
import { WorkspaceReadFailure, type WorkspaceCapability, type WorkspaceReadOwner } from '@/lib/workspace-read-owner';
import GuardianPaymentProofPanel from './guardian-payment-proof-panel';

type Person = {
  id: string;
  name: string;
  granted?: boolean;
  account?: boolean;
};
type BillingAction = 'grant' | 'assign' | 'issue' | 'receipt' | 'credit' | 'unapply';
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
type Original = { player: string; link: string; operation: string };
type GenerationScopeMember = { player: string; link: string; name: string; payer: string };
type GenerationInput = { player: string; link: string };
type GenerationIntent = {
  operation: string;
  month: string;
  scope: GenerationInput[];
  review: string;
  run?: string;
};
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
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function minor(value: string) {
  const decimal = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)),
    )
    .replace('٫', '.');
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(decimal)) return NaN;
  const [whole, fraction = ''] = decimal.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return amount > 0 && amount <= 1_000_000_000 ? amount : NaN;
}
const money = (v: number) => (v / 100).toFixed(2);
class Failure extends Error {
  constructor(public code: string, public status?: number) {
    super(code);
  }
}
async function api<T>(
  academy: string,
  body: Record<string, unknown>,
): Promise<T> {
  const response = await fetch('/api/billing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ academy, ...body }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || !Object.hasOwn(json, 'data')) {
    const code =
      response.status === 401
        ? 'sign_in_required'
        : response.status === 403 && typeof json.error !== 'string'
          ? 'denied'
          : typeof json.error === 'string'
            ? json.error
            : 'unavailable';
    throw new Failure(code, response.status);
  }
  return json.data as T;
}
function mapReadError(e: unknown): Failure {
  if (e instanceof Failure) return e;
  if (e instanceof WorkspaceReadFailure) {
    if (e.status === 401) return new Failure('sign_in_required', 401);
    if (e.status === 403 || e.code === 'denied') return new Failure('denied', 403);
    return new Failure(e.code, e.status);
  }
  return new Failure('unavailable');
}
function readOriginal(key: string): Original | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (
      Object.keys(v).sort().join(',') !== 'link,operation,player' ||
      ![v.player, v.link, v.operation].every(
        (x: unknown) => typeof x === 'string' && uuid.test(x),
      )
    )
      throw Error();
    return v;
  } catch {
    throw new Failure('recovery');
  }
}
function readGenerationIntent(key: string): GenerationIntent | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    const keys = Object.keys(value).sort().join(',');
    if (keys !== 'month,operation,review,scope' && keys !== 'month,operation,review,run,scope') throw Error();
    if (typeof value.operation !== 'string' || !uuid.test(value.operation) ||
        typeof value.review !== 'string' || !/^[a-f0-9]{64}$/.test(value.review) ||
        typeof value.month !== 'string' || !/^\d{4}-\d{2}$/.test(value.month) ||
        !Array.isArray(value.scope) || value.scope.length < 1 || value.scope.length > 50 ||
        (value.run !== undefined && (typeof value.run !== 'string' || !uuid.test(value.run)))) throw Error();
    const seen = new Set<string>();
    for (const item of value.scope) {
      if (!item || Object.keys(item).sort().join(',') !== 'link,player' ||
          typeof item.player !== 'string' || !uuid.test(item.player) ||
          typeof item.link !== 'string' || !uuid.test(item.link) || seen.has(item.player.toLowerCase())) throw Error();
      seen.add(item.player.toLowerCase());
    }
    return value as GenerationIntent;
  } catch {
    throw new Failure('recovery');
  }
}
const MAX_AUTO_PAGES = 25;
async function allPeople(
  readOwner: WorkspaceReadOwner,
  capability: WorkspaceCapability,
  action: string,
  extra: Record<string, unknown> = {},
  signal: AbortSignal,
  options?: { forceFresh?: boolean; onRevalidated?: () => void },
): Promise<Person[]> {
  const items: Person[] = [];
  let after: string | undefined;
  const seen = new Set<string>();
  for (let i = 0; i < MAX_AUTO_PAGES; i++) {
    const page = await readOwner
      .read<{ items: Person[]; more: boolean }>(
        capability,
        '/api/billing',
        {
          action,
          ...extra,
          ...(after ? { after } : {}),
        },
        signal,
        i === 0
          ? {
              staleTime: 45_000,
              forceFresh: options?.forceFresh,
              onRevalidated: options?.onRevalidated ? () => options.onRevalidated?.() : undefined,
            }
          : { staleTime: 45_000, forceFresh: options?.forceFresh },
      )
      .catch((e) => {
        throw mapReadError(e);
      });
    if (!Array.isArray(page.items)) throw new Failure('unavailable');
    items.push(...page.items);
    if (!page.more) return items;
    const last = page.items.at(-1)?.id;
    if (!last || seen.has(last)) throw new Failure('unavailable');
    seen.add(last);
    after = last;
  }
  throw new Failure('unavailable');
}
async function fullStatement(
  readOwner: WorkspaceReadOwner,
  capability: WorkspaceCapability,
  link: string,
  signal: AbortSignal,
  pinned?: string,
  options?: { forceFresh?: boolean; onRevalidated?: (freshFirstPage: Statement) => void },
): Promise<Statement> {
  let after: string | undefined,
    snapshot: string | undefined = pinned,
    first: Statement | undefined;
  const items: Entry[] = [];
  const cursors = new Set<string>(),
    ids = new Set<string>();
  for (let i = 0; i < MAX_AUTO_PAGES; i++) {
    const page = await readOwner
      .read<Statement>(
        capability,
        '/api/billing',
        {
          action: 'statement',
          link,
          ...(after ? { after } : {}),
          ...(snapshot ? { snapshot } : {}),
        },
        signal,
        i === 0
          ? {
              staleTime: 45_000,
              forceFresh: options?.forceFresh || Boolean(pinned),
              onRevalidated: options?.onRevalidated,
            }
          : { staleTime: 45_000, forceFresh: options?.forceFresh || Boolean(pinned) },
      )
      .catch((e) => {
        throw mapReadError(e);
      });
    if (
      !page ||
      !Array.isArray(page.items) ||
      !page.snapshot ||
      !Number.isSafeInteger(page.total) ||
      page.total < 0 ||
      !page.player ||
      !page.totals
    )
      throw new Failure('unavailable');
    if (!first) {
      if (snapshot && page.snapshot !== snapshot)
        throw new Failure('unavailable');
      first = page;
      snapshot = page.snapshot;
    } else if (
      page.snapshot !== snapshot ||
      page.player !== first.player ||
      page.total !== first.total ||
      page.name !== first.name ||
      JSON.stringify(page.totals) !== JSON.stringify(first.totals)
    )
      throw new Failure('unavailable');
    for (const row of page.items) {
      if (ids.has(row.seq)) throw new Failure('unavailable');
      ids.add(row.seq);
      items.push(row);
    }
    if (items.length > page.total) throw new Failure('unavailable');
    if (!page.next) {
      if (items.length !== page.total) throw new Failure('unavailable');
      return { ...first, items, next: null };
    }
    if (cursors.has(page.next)) throw new Failure('unavailable');
    cursors.add(page.next);
    after = page.next;
  }
  throw new Failure('unavailable');
}
function csvCell(v: unknown) {
  let s = String(v ?? '');
  if (/^[\s]*[=+@\-\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
export default function BillingWorkspace(props: {
  locale: string;
  academy: string;
  family?: boolean;
  section?: BillingSection;
}) {
  const serverSubject = useWorkspaceSubject();
  const { isLoaded, user } = useUser();
  const subject = serverSubject ?? user?.id ?? null;
  const ar = props.locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const basePath = `/${props.locale}/workspace/${props.academy}/${props.family ? 'guardian/' : ''}billing`;
  const languageHref = `/${ar ? 'en' : 'ar'}/workspace/${props.academy}/${props.family ? 'guardian/' : ''}billing`;

  if (!subject) {
    return (
      <WorkspaceShell
        role={props.family ? 'guardian' : 'owner'}
        module={props.family ? 'family' : 'operations'}
        locale={props.locale}
        context={
          props.family
            ? t('Guardian workspace', 'مساحة ولي الأمر')
            : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')
        }
        title={t('Family billing', 'فواتير الأسر')}
        homeHref={`/${props.locale}/workspace`}
        languageHref={languageHref}
        navigation={[
          {
            href: basePath,
            label: t('Family billing', 'فواتير الأسر'),
            current: true,
          },
        ]}
        account={<UserButton />}
      >
        {!isLoaded ? (
          <SkeletonPage
            variant="table"
            delayMs={150}
            label={t('Loading billing…', 'جارٍ تحميل الفواتير…')}
          />
        ) : (
          <main className="journey-card apex-billing-workspace">
            <div className="apex-recovery-panel">
              <p role="alert">
                {t('Please sign in to view billing.', 'يرجى تسجيل الدخول لعرض الفواتير.')}
              </p>
              <div className="journey-actions">
                <Link className="button primary" href={`/${props.locale}/sign-in`}>
                  {t('Sign in', 'تسجيل الدخول')}
                </Link>
              </div>
            </div>
          </main>
        )}
      </WorkspaceShell>
    );
  }
  return (
    <Billing
      key={`${subject}:${props.academy}:${props.family}`}
      {...props}
      subject={subject}
    />
  );
}
function Billing({
  locale,
  academy,
  family = false,
  section = 'fees',
  subject,
}: {
  locale: string;
  academy: string;
  family?: boolean;
  section?: BillingSection;
  subject: string;
}) {
  const ar = locale === 'ar',
    t = (en: string, arabic: string) => (ar ? arabic : en),
    key = `academyos:billing:${subject}:${academy}`;
  const basePath = `/${locale}/workspace/${academy}/${family ? 'guardian/' : ''}billing`;
  const familySelectionKey = `${key}:family-selection`;
  const capability: WorkspaceCapability = family ? 'guardian' : 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const readVersion = useRef(0);
  const controllers = useRef(new Set<AbortController>());
  const [people, setPeople] = useState<Person[]>([]),
    [payers, setPayers] = useState<Person[]>([]),
    [player, setPlayer] = useState(''),
    [link, setLink] = useState(''),
    [ledger, setLedger] = useState<Statement | null>(null),
    [busy, setBusy] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState(''),
    [pending, setPending] = useState<Original | null>(null);
  const [start, setStart] = useState(''),
    [end, setEnd] = useState(''),
    [fee, setFee] = useState(''),
    [month, setMonth] = useState(''),
    [preview, setPreview] = useState<{
      month: string;
      start: string;
      end: string;
      due: string;
      amount: number;
      plan: string;
      review: string;
    } | null>(null);
  const [generationScope, setGenerationScope] = useState<GenerationScopeMember[]>([]);
  const [generationPreview, setGenerationPreview] = useState<GenerationPreview | null>(null);
  const [generationRun, setGenerationRun] = useState<GenerationRun | null>(null);
  const [generationPending, setGenerationPending] = useState<GenerationIntent | null>(null);
  const [generationBusy, setGenerationBusy] = useState(false);
  const [generationError, setGenerationError] = useState('');
  const generationStorageKey = `${key}:monthly-run`;
  const [received, setReceived] = useState(''),
    [method, setMethod] = useState<'cash' | 'bank'>('cash'),
    [reference, setReference] = useState(''),
    [amount, setAmount] = useState(''),
    [allocations, setAllocations] = useState<
      { bill: string; amount: string }[]
    >([]),
    [verified, setVerified] = useState(false),
    [reviewReceipt, setReviewReceipt] = useState(false);
  const [bill, setBill] = useState(''),
    [allocation, setAllocation] = useState(''),
    [adjustment, setAdjustment] = useState(''),
    [reason, setReason] = useState('');
  const message = (code: string) =>
    ({
      sign_in_required: t(
        'Your session expired. Sign in again to continue.',
        'انتهت جلستك. سجّل الدخول مجدداً للمتابعة.',
      ),
      denied: t(
        'Access is unavailable. Check your account and current permission.',
        'الصلاحية غير متاحة. تحقق من حسابك والصلاحية الحالية.',
      ),
      review_required: t(
        'The reviewed charge changed. Preview the bill again.',
        'تغيرت الرسوم التي راجعتها. أعد معاينة الفاتورة.',
      ),
      limited: t(
        'Too many requests. Wait briefly and try again.',
        'طلبات كثيرة. انتظر قليلاً وحاول مجدداً.',
      ),
      invalid: t(
        'Check the entered values and try again.',
        'تحقق من البيانات وحاول مجدداً.',
      ),
      conflict: t(
        'The records changed. Reload the statement and review before trying again.',
        'تغيرت السجلات. أعد تحميل الكشف وراجعه قبل المحاولة.',
      ),
      recovery: t(
        'The recovery reference cannot be read. Keep this tab open and contact support.',
        'تعذرت قراءة مرجع الاستعادة. أبقِ الصفحة مفتوحة واتصل بالدعم.',
      ),
      storage: t(
        'A recovery reference could not be saved. Nothing was submitted.',
        'تعذر حفظ مرجع الاستعادة. لم يُرسل شيء.',
      ),
    })[code] ??
    t(
      'Could not load or confirm the operation. Try again.',
      'تعذر تحميل العملية أو تأكيدها. حاول مجدداً.',
    );
  useEffect(() => {
    const activeControllers = controllers.current;
    return () => {
      activeControllers.forEach((c) => c.abort());
      activeControllers.clear();
    };
  }, []);
  useEffect(() => {
    if (family) return;
    let intent: GenerationIntent | null;
    try {
      intent = readGenerationIntent(generationStorageKey);
    } catch (e) {
      setGenerationError(e instanceof Failure ? e.code : 'recovery');
      return;
    }
    if (!intent) return;
    setGenerationPending(intent);
    if (!intent.run) return;
    let active = true;
    void api<GenerationRun>(academy, { action: 'generationRun', run: intent.run })
      .then((run) => {
        if (!active) return;
        setGenerationRun(run);
        if (run.state === 'complete') {
          sessionStorage.removeItem(generationStorageKey);
          setGenerationPending(null);
        } else {
          setGenerationPending({ ...intent, run: run.id });
        }
      })
      .catch((e) => {
        if (active) setGenerationError(mapReadError(e).code);
      });
    return () => { active = false; };
  }, [academy, family, generationStorageKey]);
  const clearPrivateState = useCallback(() => {
    setPeople([]);
    setPayers([]);
    setLedger(null);
    setPreview(null);
  }, []);
  const load = useCallback(async (forceFresh = false) => {
    const controller = new AbortController();
    controllers.current.add(controller);
    const hasData = people.length > 0;
    if (hasData) setRefreshing(true);
    else setBusy(true);
    setError('');
    try {
      if (!family) setPending(readOriginal(key));
      const next = await allPeople(
        readOwner,
        capability,
        family ? 'grants' : 'players',
        {},
        controller.signal,
        {
          forceFresh,
          onRevalidated: () => {
            void allPeople(
              readOwner,
              capability,
              family ? 'grants' : 'players',
              {},
              controller.signal,
            )
              .then((fresh) => {
                if (!controller.signal.aborted) setPeople(fresh);
              })
              .catch(() => {});
          },
        },
      );
      if (!controller.signal.aborted) setPeople(next);
    } catch (e) {
      if (controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return;
      const mapped = mapReadError(e);
      if (mapped.code === 'denied' || mapped.code === 'sign_in_required') {
        clearPrivateState();
      } else {
        setPeople([]);
      }
      setError(mapped.code);
    } finally {
      controllers.current.delete(controller);
      setBusy(false);
      setRefreshing(false);
    }
  }, [capability, clearPrivateState, family, key, people.length, readOwner]);
  useEffect(() => {
    void load();
    // Initial load per mounted subject/academy/role.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, family, key]);
  useEffect(() => {
    if (!family || people.length === 0) return;
    try {
      const remembered = sessionStorage.getItem(familySelectionKey);
      if (!remembered) return;
      if (!people.some((person) => person.id === remembered)) {
        sessionStorage.removeItem(familySelectionKey);
        if (link === remembered) {
          setLink('');
          setLedger(null);
        }
        return;
      }
      if (!link) setLink(remembered);
    } catch {
      // Selection continuity is optional; current server authorization remains authoritative.
    }
  }, [family, familySelectionKey, link, people]);
  const selectFamilyChild = (value: string) => {
    setLink(value);
    if (!family) return;
    try {
      if (value && people.some((person) => person.id === value)) {
        sessionStorage.setItem(familySelectionKey, value);
      } else {
        sessionStorage.removeItem(familySelectionKey);
      }
    } catch {
      // Failure to remember a selection must not block the statement or weaken access checks.
    }
  };
  useEffect(() => {
    setPayers([]);
    setLink('');
    setLedger(null);
    setPreview(null);
    if (!player || family) return;
    const activeControllers = controllers.current;
    const controller = new AbortController();
    activeControllers.add(controller);
    setRefreshing(true);
    allPeople(readOwner, capability, 'payers', { player }, controller.signal, {
      onRevalidated: () => {
        void allPeople(readOwner, capability, 'payers', { player }, controller.signal)
          .then((fresh) => {
            if (!controller.signal.aborted) setPayers(fresh);
          })
          .catch(() => {});
      },
    })
      .then((v) => {
        if (!controller.signal.aborted) setPayers(v);
      })
      .catch((e) => {
        if (controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return;
        const mapped = mapReadError(e);
        if (mapped.code === 'denied' || mapped.code === 'sign_in_required') {
          clearPrivateState();
        }
        setError(mapped.code);
      })
      .finally(() => {
        activeControllers.delete(controller);
        setRefreshing(false);
      });
    return () => {
      controller.abort();
      activeControllers.delete(controller);
    };
  }, [academy, capability, clearPrivateState, family, player, readOwner]);
  const refresh = useCallback(
    async (target: string, expectedPlayer?: string, forceFresh = false) => {
      const version = ++readVersion.current;
      if (!target) return;
      const controller = new AbortController();
      controllers.current.add(controller);
      setRefreshing(true);
      setError('');
      try {
        const result = await fullStatement(
          readOwner,
          capability,
          target,
          controller.signal,
          undefined,
          {
            forceFresh,
            onRevalidated: (freshFirstPage) => {
              if (version !== readVersion.current || controller.signal.aborted) return;
              if (!freshFirstPage.next && (!expectedPlayer || freshFirstPage.player === expectedPlayer)) {
                setLedger(freshFirstPage);
                return;
              }
              void fullStatement(readOwner, capability, target, controller.signal)
                .then((full) => {
                  if (version === readVersion.current && !controller.signal.aborted && (!expectedPlayer || full.player === expectedPlayer)) {
                    setLedger(full);
                  }
                })
                .catch(() => {});
            },
          },
        );
        if (expectedPlayer && result.player !== expectedPlayer)
          throw new Failure('unavailable');
        if (version === readVersion.current && !controller.signal.aborted) setLedger(result);
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        if (version === readVersion.current) {
          const mapped = mapReadError(e);
          if (mapped.code === 'denied' || mapped.code === 'sign_in_required') clearPrivateState();
          setError(mapped.code);
        }
      } finally {
        controllers.current.delete(controller);
        if (version === readVersion.current) {
          setBusy(false);
          setRefreshing(false);
        }
      }
    },
    [capability, clearPrivateState, readOwner],
  );
  useEffect(() => {
    setLedger(null);
    setPreview(null);
    setError('');
    setStart('');
    setEnd('');
    setFee('');
    setMonth('');
    setReceived('');
    setMethod('cash');
    setReference('');
    setAmount('');
    setAllocations([]);
    setVerified(false);
    setReviewReceipt(false);
    setBill('');
    setAllocation('');
    setAdjustment('');
    setReason('');
  }, [link, player]);
  const shouldLoadStatement =
    family || payers.some((payer) => payer.id === link && payer.account);
  useEffect(() => {
    const versionRef = readVersion;
    if (link && shouldLoadStatement)
      void refresh(link, family ? undefined : player);
    return () => {
      versionRef.current++;
    };
  }, [link, player, family, refresh, shouldLoadStatement]);
  const resumeRefresh = useEffectEvent(() => {
    if (!busy && !refreshing) void refresh(link, undefined, true);
  });
  useEffect(() => {
    if (!family || !link) return;
    return listenForVisibleResume(() => resumeRefresh());
  }, [family, link]);
  async function mutate(action: BillingAction, fields: Record<string, unknown>) {
    if (busy || pending || !player || !link) return;
    const original = { player, link, operation: crypto.randomUUID() };
    try {
      const saved = JSON.stringify(original);
      sessionStorage.setItem(key, saved);
      if (sessionStorage.getItem(key) !== saved) throw Error();
    } catch {
      setError('storage');
      return;
    }
    setPending(original);
    setBusy(true);
    setError('');
    try {
      await api(academy, { action, ...original, ...fields });
    } catch (error) {
      const code = error instanceof Failure ? error.code : 'unavailable';
      if (
        [
          'sign_in_required',
          'denied',
          'invalid',
          'conflict',
          'review_required',
          'limited',
          'setup_required',
        ].includes(code)
      ) {
        sessionStorage.removeItem(key);
        setPending(null);
        if (code === 'denied' || code === 'sign_in_required') clearPrivateState();
        if (code === 'review_required') setPreview(null);
        setError(code);
      } else {
        setError('unknown');
      }
      setBusy(false);
      return;
    }
    sessionStorage.removeItem(key);
    setPending(null);
    readOwner.invalidatePath('/api/billing');
    const confirmation = action === 'grant'
      ? fields.enabled === true
        ? t('Billing access enabled.', 'تم تفعيل صلاحية الفواتير.')
        : t('Billing access revoked.', 'أُلغيت صلاحية الفواتير.')
      : action === 'assign'
        ? t('Monthly fee assigned.', 'تم تعيين الرسوم الشهرية.')
        : action === 'issue'
          ? t('Family invoice issued.', 'تم إصدار فاتورة الأسرة.')
          : action === 'receipt'
            ? t('Receipt recorded.', 'تم تسجيل الإيصال.')
            : action === 'credit'
              ? t('Credit applied.', 'تم تطبيق الرصيد.')
              : t('Receipt allocation reversed.', 'تم إلغاء تخصيص الإيصال.');
    showToast(confirmation, 'success', { replaceGroup: 'billing-confirmation' });
    setPreview(null);
    setReviewReceipt(false);
    if (action === 'receipt') {
      setAmount('');
      setReference('');
      setAllocations([]);
      setVerified(false);
    }
    try {
      const controller = new AbortController();
      controllers.current.add(controller);
      if (action === 'grant') {
        setPayers(await allPeople(readOwner, capability, 'payers', { player }, controller.signal, { forceFresh: true }));
      } else {
        await refresh(link, player, true);
      }
      controllers.current.delete(controller);
    } catch (error) {
      const mapped = mapReadError(error);
      if (mapped.code === 'denied' || mapped.code === 'sign_in_required') clearPrivateState();
      setError(mapped.code);
    } finally {
      setBusy(false);
    }
  }
  async function reconcile() {
    if (!pending || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<{
        id?: string;
        action?: string;
        cancelled?: boolean;
      }>(academy, { action: 'operation', ...pending });
      if (!result.cancelled && (!result.id || !result.action))
        throw new Failure('unavailable');
      sessionStorage.removeItem(key);
      setPending(null);
      readOwner.invalidatePath('/api/billing');
      showToast(
        result.cancelled
          ? t(
              'The original operation was cancelled. Review your entries before submitting again.',
              'أُلغيت العملية الأصلية. راجع البيانات قبل إعادة الإرسال.',
            )
          : t('Original operation confirmed.', 'تم تأكيد العملية الأصلية.'),
        result.cancelled ? 'info' : 'success',
      );
      if (link === pending.link && player === pending.player) {
        const controller = new AbortController();
        controllers.current.add(controller);
        if (result.action === 'grant')
          setPayers(await allPeople(readOwner, capability, 'payers', { player }, controller.signal, { forceFresh: true }));
        else await refresh(link, player, true);
        controllers.current.delete(controller);
      }
    } catch (e) {
      const mapped = mapReadError(e);
      if (mapped.code === 'denied' || mapped.code === 'sign_in_required') clearPrivateState();
      setError(mapped.code);
    } finally {
      setBusy(false);
    }
  }
  function addGenerationMember() {
    if (!player || !link || generationScope.some((item) => item.player === player)) return;
    const person = people.find((item) => item.id === player);
    const payer = payers.find((item) => item.id === link);
    setGenerationScope((current) => [...current, {
      player,
      link,
      name: person?.name ?? t('Selected child', 'الطفل المحدد'),
      payer: payer?.name ?? t('Selected payer', 'الدافع المحدد'),
    }]);
    setGenerationPreview(null);
    setGenerationRun(null);
    setGenerationError('');
  }
  async function reviewGeneration() {
    if (!month || generationScope.length === 0 || busy || generationBusy || pending || generationPending) return;
    setGenerationBusy(true);
    setGenerationError('');
    try {
      const result = await api<GenerationPreview>(academy, {
        action: 'generationPreview', month,
        scope: generationScope.map(({ player: selectedPlayer, link: selectedLink }) => ({ player: selectedPlayer, link: selectedLink })),
      });
      setGenerationPreview(result);
      setGenerationRun(null);
    } catch (e) {
      setGenerationError(mapReadError(e).code);
    } finally {
      setGenerationBusy(false);
    }
  }
  async function freezeGeneration(intent?: GenerationIntent) {
    if (busy || generationBusy || pending) return;
    const original = intent ?? (generationPreview ? {
      operation: crypto.randomUUID(),
      month: generationPreview.month,
      scope: generationScope.map(({ player: selectedPlayer, link: selectedLink }) => ({ player: selectedPlayer, link: selectedLink })),
      review: generationPreview.review,
    } : null);
    if (!original) return;
    try {
      sessionStorage.setItem(generationStorageKey, JSON.stringify(original));
      if (sessionStorage.getItem(generationStorageKey) !== JSON.stringify(original)) throw Error();
    } catch {
      setGenerationError('storage');
      return;
    }
    setGenerationPending(original);
    setGenerationBusy(true);
    setGenerationError('');
    try {
      const run = await api<GenerationRun>(academy, {
        action: 'generationStart', month: original.month, scope: original.scope,
        review: original.review, operation: original.operation,
      });
      const saved = { ...original, run: run.id };
      setGenerationRun(run);
      setGenerationPending(saved);
      try {
        sessionStorage.setItem(generationStorageKey, JSON.stringify(saved));
      } catch {
        setGenerationError('storage');
      }
    } catch (e) {
      const code = mapReadError(e).code;
      setGenerationError(code);
      if (['sign_in_required', 'denied', 'invalid', 'conflict', 'review_required'].includes(code)) {
        sessionStorage.removeItem(generationStorageKey);
        setGenerationPending(null);
        if (code === 'review_required') setGenerationPreview(null);
      }
    } finally {
      setGenerationBusy(false);
    }
  }
  async function recoverGeneration() {
    if (!generationPending || generationBusy || busy) return;
    if (generationPending.run) {
      setGenerationBusy(true);
      setGenerationError('');
      try {
        const run = await api<GenerationRun>(academy, { action: 'generationRun', run: generationPending.run });
        setGenerationRun(run);
        if (run.state === 'complete') {
          sessionStorage.removeItem(generationStorageKey);
          setGenerationPending(null);
        } else {
          setGenerationPending({ ...generationPending, run: run.id });
        }
      } catch (e) {
        setGenerationError(mapReadError(e).code);
      } finally {
        setGenerationBusy(false);
      }
      return;
    }
    await freezeGeneration(generationPending);
  }
  async function processGeneration(runId: string) {
    if (generationBusy || busy || pending) return;
    setGenerationBusy(true);
    setGenerationError('');
    try {
      const run = await api<GenerationRun>(academy, { action: 'generationProcess', run: runId });
      setGenerationRun(run);
      const intent = readGenerationIntent(generationStorageKey);
      if (run.state === 'complete') {
        sessionStorage.removeItem(generationStorageKey);
        setGenerationPending(null);
      } else if (intent) {
        const saved = { ...intent, run: run.id };
        sessionStorage.setItem(generationStorageKey, JSON.stringify(saved));
        setGenerationPending(saved);
      }
      readOwner.invalidatePath('/api/billing');
      if (link) await refresh(link, player, true);
    } catch (e) {
      setGenerationError(mapReadError(e).code);
    } finally {
      setGenerationBusy(false);
    }
  }
  const balances = new Map<string, number>();
  for (const row of ledger?.items ?? []) {
    if (row.kind === 'bill') balances.set(row.id, row.amount);
    else if (row.bill && balances.has(row.bill)) {
      const current = balances.get(row.bill)!;
      if (row.kind === 'allocation' || row.kind === 'credit')
        balances.set(row.bill, current - row.amount);
      if (row.kind === 'unapply') balances.set(row.bill, current + row.amount);
    }
  }
  const bills = (ledger?.items ?? []).filter((x) => x.kind === 'bill');
  const allocationRows = (ledger?.items ?? []).filter(
    (x) => x.kind === 'allocation',
  );
  const download = async () => {
    if (!ledger || busy) return;
    const original = ledger,
      version = readVersion.current;
    setRefreshing(true);
    setError('');
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const checked = await fullStatement(
        readOwner,
        capability,
        link,
        controller.signal,
        original.snapshot,
        { forceFresh: true },
      );
      if (version !== readVersion.current) return;
      if (
        checked.player !== original.player ||
        checked.total !== original.total ||
        checked.snapshot !== original.snapshot
      )
        throw new Failure('unavailable');
      const rows = family
        ? [
            [
              'Date',
              'Type',
              'Period',
              'Coverage from',
              'Coverage through',
              'Due date',
              'Method',
              'Amount',
            ],
            ...checked.items.map((x) => [
              x.date,
              x.kind,
              x.period ??
                checked.items.find((b) => b.id === x.bill)?.period ??
                '',
              x.start ?? '',
              x.end ?? '',
              x.due ?? '',
              x.method ?? '',
              money(x.amount),
            ]),
          ]
        : [
            [
              'Date',
              'Type',
              'Period',
              'Amount',
              'Reference',
              'Related bill',
              'Source',
              'Detail',
            ],
            ...checked.items.map((x) => [
              x.date,
              x.kind,
              x.period ?? '',
              money(x.amount),
              x.id,
              x.bill ?? '',
              x.source ?? '',
              x.detail ?? '',
            ]),
          ];
      const blob = new Blob(
        ['\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')],
        { type: 'text/csv;charset=utf-8' },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'billing-statement.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      if (version === readVersion.current) {
        const mapped = mapReadError(e);
        if (mapped.code === 'denied' || mapped.code === 'sign_in_required') clearPrivateState();
        else setLedger(null);
        setError(mapped.code);
      }
    } finally {
      controllers.current.delete(controller);
      if (version === readVersion.current) setRefreshing(false);
    }
  };
  const label = (text: string, child: React.ReactNode, checkbox = false) => (
    <label className={checkbox ? 'apex-field-label-check' : 'apex-field-label'}>
      {checkbox ? (
        <>
          {child}
          <span>{text}</span>
        </>
      ) : (
        <>
          <span>{text}</span>
          {child}
        </>
      )}
    </label>
  );
  const selectedPayer = payers.find((p) => p.id === link);
  const initialLoading = busy && people.length === 0 && !error && !pending;
  const isRefreshing = (busy || refreshing) && !initialLoading;
  return (
    <WorkspaceShell
      role={family ? 'guardian' : 'owner'}
      module={family ? 'family' : 'operations'}
      locale={locale}
      context={
        family
          ? t('Guardian workspace', 'مساحة ولي الأمر')
          : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')
      }
      title={t('Family billing', 'فواتير الأسر')}
      homeHref={`/${locale}/workspace`}
      languageHref={`/${ar ? 'en' : 'ar'}/workspace/${academy}/${family ? 'guardian/' : ''}billing`}
      navigation={[
        {
          href: `/${locale}/workspace/${academy}/${family ? 'guardian/' : ''}billing`,
          label: t('Family billing', 'فواتير الأسر'),
          current: true,
        },
      ]}
      account={<UserButton />}
    >
      <main className="journey-card apex-billing-workspace">
        <header className="apex-studio-head">
          <div className="apex-studio-title">
            <span className="apex-role-badge">
              {family
                ? t('Guardian statement', 'كشف ولي الأمر')
                : t('Family ledger', 'دفتر أسر الأكاديمية')}
            </span>
            <h1>{t('Family billing', 'فواتير الأسر')}</h1>
            <p>
              {family
                ? t(
                    'View fees, bills, receipts, and balance for your linked children.',
                    'اعرض الرسوم والفواتير والإيصالات والرصيد للأبناء المرتبطين.',
                  )
                : t(
                    'Manage player fees, monthly bills, verified receipts, and family statements.',
                    'إدارة رسوم اللاعبين والفواتير الشهرية والإيصالات المعتمدة وكشوف الأسر.',
                  )}
            </p>
          </div>
          {isRefreshing && (
            <span className="apex-role-badge" aria-live="polite">
              {t('Refreshing…', 'جارٍ التحديث…')}
            </span>
          )}
        </header>
        {!family && (
          <nav
            className="apex-tabs"
            aria-label={t('Finance sections', 'أقسام المالية')}
          >
            <Link
              href={`/${locale}/workspace/${academy}/billing`}
              className="tab active"
              aria-current="page"
            >
              {t('Academy billing', 'فواتير الأكاديمية')}
            </Link>
            <Link
              href={`/${locale}/workspace/${academy}/trainer-compensation`}
              className="tab"
            >
              {t('Trainer earnings', 'مستحقات المدربين')}
            </Link>
            <Link
              href={`/${locale}/workspace/${academy}/platform-plan`}
              className="tab"
            >
              {t('Platform plan', 'خطة المنصة')}
            </Link>
          </nav>
        )}
        {error && (
          <div role="alert" className="apex-recovery-panel">
            <p>
              {error === 'unknown'
                ? t(
                    'The outcome is unknown. Check the original operation before submitting another.',
                    'النتيجة غير معروفة. تحقق من العملية الأصلية قبل إرسال عملية أخرى.',
                  )
                : message(error)}
            </p>
            {error === 'sign_in_required' ? (
              <div className="journey-actions">
                <Link className="button primary" href={`/${locale}/sign-in`}>
                  {t('Sign in', 'تسجيل الدخول')}
                </Link>
              </div>
            ) : !pending && error !== 'storage' ? (
              <div className="journey-actions">
                <Button
                  disabled={busy}
                  onClick={() => {
                    if (link && shouldLoadStatement)
                      void refresh(link, family ? undefined : player, true);
                    else void load(true);
                  }}
                >
                  {t('Try again', 'حاول مجدداً')}
                </Button>
              </div>
            ) : null}
          </div>
        )}
        {pending && (
          <section role="status" className="apex-focus-card apex-recovery-panel">
            <p>
              {t(
                'An original operation needs confirmation. Do not submit it again.',
                'تحتاج العملية الأصلية إلى تأكيد. لا ترسلها مرة أخرى.',
              )}
            </p>
            <div className="journey-actions">
              <Button disabled={busy} onClick={() => void reconcile()}>
                {t('Check original operation', 'تحقق من العملية الأصلية')}
              </Button>
            </div>
          </section>
        )}
        {initialLoading ? (
          <SkeletonPage
            variant="table"
            delayMs={150}
            label={t('Loading billing…', 'جارٍ تحميل الفواتير…')}
          />
        ) : (
          <>
        <section className="apex-planning-card">
          {family ? (
            people.length > 1 ? (
              <div
                className="apex-tabs"
                role="group"
                aria-label={t('Select child', 'اختر طفلاً')}
              >
                {people.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={link === p.id ? 'tab active' : 'tab'}
                    aria-pressed={link === p.id}
                    onClick={() => selectFamilyChild(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            ) : (
              label(
                t('Child', 'الطفل'),
                <Select value={link} onChange={(e) => selectFamilyChild(e.target.value)}>
                  <option value="">{t('Select a child', 'اختر طفلاً')}</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>,
              )
            )
          ) : (
            <div className="apex-compare">
              <div>
                {label(
                  t('Player', 'اللاعب'),
                  <Select
                    value={player}
                    disabled={busy || !!pending}
                    onChange={(e) => setPlayer(e.target.value)}
                  >
                    <option value="">
                      {t('Select a player', 'اختر لاعباً')}
                    </option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>,
                )}
              </div>
              {player && (
                <div>
                  {label(
                    t('Verified guardian', 'ولي الأمر المتحقق منه'),
                    <Select
                      value={link}
                      disabled={busy || !!pending}
                      onChange={(e) => setLink(e.target.value)}
                    >
                      <option value="">
                        {t('Select a guardian', 'اختر ولي الأمر')}
                      </option>
                      {payers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>,
                  )}
                </div>
              )}
            </div>
          )}
        </section>
        {!family && (
          <nav className="apex-tabs" aria-label={t('Billing tasks', 'مهام الفوترة')}>
            {([
              ['fees', t('Fee plans', 'خطط الرسوم')],
              ['bills', t('Bill generation', 'إصدار الفواتير')],
              ['receipts', t('Receipts', 'الإيصالات')],
              ['corrections', t('Corrections', 'التصحيحات')],
              ['reconcile', t('Reconcile', 'التسوية')],
            ] as const).map(([id, label]) => (
              <Link
                key={id}
                href={`${basePath}?section=${id}`}
                className={section === id ? 'tab active' : 'tab'}
                aria-current={section === id ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        {!family && section === 'bills' && (
          <section className="apex-planning-card" aria-labelledby="billing-generation-title">
            <div>
              <span className="apex-role-badge">{t('Monthly billing', 'الفوترة الشهرية')}</span>
              <h2 id="billing-generation-title">{t('Bill generation review', 'مراجعة إصدار الفواتير')}</h2>
              <p>{t(
                'Choose each child and verified payer above. Review the exact period and amounts before freezing the run.',
                'اختر كل طفل والدافع المتحقق منه أعلاه. راجع الفترة والمبالغ قبل تثبيت الدفعة.',
              )}</p>
            </div>
            {label(
              t('Month', 'الشهر'),
              <Input
                type="month"
                value={month}
                disabled={generationBusy || !!generationPending}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setPreview(null);
                  setGenerationPreview(null);
                  setGenerationRun(null);
                }}
              />,
            )}
            <div className="journey-actions">
              <Button
                disabled={busy || generationBusy || !!pending || !!generationPending || !player || !link || generationScope.length >= 50 || generationScope.some((item) => item.player === player)}
                onClick={addGenerationMember}
              >
                {t('Add selected child', 'إضافة الطفل المحدد')}
              </Button>
              <Button
                variant="primary"
                disabled={busy || generationBusy || !!pending || !!generationPending || !month || generationScope.length === 0}
                onClick={() => void reviewGeneration()}
              >
                {t('Review monthly run', 'مراجعة الدفعة الشهرية')}
              </Button>
            </div>
            {generationScope.length > 0 && (
              <ul className="apex-checklist" aria-label={t('Selected billing scope', 'نطاق الفوترة المحدد')}>
                {generationScope.map((member) => (
                  <li className="apex-checklist-row" key={member.player}>
                    <span><strong>{member.name}</strong><br /><small>{member.payer}</small></span>
                    <Button
                      size="small"
                      disabled={generationBusy || !!generationPending}
                      onClick={() => {
                        setGenerationScope((current) => current.filter((item) => item.player !== member.player));
                        setGenerationPreview(null);
                        setGenerationRun(null);
                      }}
                    >
                      {t('Remove', 'إزالة')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {generationPreview && (
              <div className="apex-focus-card" role="region" aria-label={t('Reviewed bill run', 'دفعة الفواتير التي تمت مراجعتها')}>
                <h3>{t('Review for', 'مراجعة شهر')} {generationPreview.month}</h3>
                <p>{t('Ready', 'جاهزة')}: {generationPreview.ready} · {t('Needs attention', 'تحتاج إلى معالجة')}: {generationPreview.unresolved}</p>
                <ul className="apex-checklist">
                  {generationPreview.items.map((item) => {
                    const member = generationScope.find((row) => row.player === item.player);
                    return (
                      <li className="apex-checklist-row" key={item.player}>
                        <span>
                          <strong>{member?.name ?? item.player}</strong>
                          <br />
                          <small>{item.state === 'ready'
                            ? `${item.start} – ${item.end} · ${t('Due', 'الاستحقاق')} ${item.due} · ${money(item.amount ?? 0)}`
                            : item.code === 'already_issued'
                              ? t('An invoice already exists for this period.', 'توجد فاتورة لهذا الشهر بالفعل.')
                              : item.code === 'fee_unavailable'
                                ? t('No active fee plan covers this period.', 'لا توجد خطة رسوم سارية لهذه الفترة.')
                                : t('Payer access needs attention.', 'تحتاج صلاحية الدافع إلى معالجة.')}</small>
                        </span>
                        <span className={`badge ${item.state === 'ready' ? 'green' : 'amber'}`}>
                          {item.state === 'ready' ? t('Ready', 'جاهزة') : t('Review', 'مراجعة')}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <div className="journey-actions">
                  <Button
                    variant="primary"
                    disabled={generationBusy || !!pending || !!generationPending}
                    onClick={() => void freezeGeneration()}
                  >
                    {t('Freeze reviewed run', 'تثبيت الدفعة التي تمت مراجعتها')}
                  </Button>
                </div>
              </div>
            )}
            {generationPending && !generationRun && (
              <div role="status" className="apex-recovery-panel">
                <p>{t('Saved request:', 'الطلب المحفوظ:')} {generationPending.month} · {generationPending.scope.length} {t('children', 'أطفال')}</p>
                <p>{generationPending.run
                  ? t('A bill run may already be saved. Check that same run before retrying.', 'قد تكون الدفعة محفوظة. تحقق من الدفعة نفسها قبل إعادة المحاولة.')
                  : t('The original bill-run result is unknown. Check the same operation before starting another.', 'نتيجة دفعة الفواتير الأصلية غير معروفة. تحقق من العملية نفسها قبل بدء دفعة أخرى.')}</p>
                <Button disabled={generationBusy || busy} onClick={() => void recoverGeneration()}>
                  {t('Check original bill run', 'تحقق من دفعة الفواتير الأصلية')}
                </Button>
              </div>
            )}
            {generationRun && (
              <div className="apex-focus-card" role="region" aria-label={t('Bill run status', 'حالة دفعة الفواتير')}>
                <h3>{t('Run status', 'حالة الدفعة')}: {generationRun.state === 'complete'
                  ? t('Complete', 'مكتملة')
                  : generationRun.state === 'partial'
                    ? t('Partial', 'جزئية')
                    : generationRun.state === 'ready'
                      ? t('Ready to issue', 'جاهزة للإصدار')
                      : t('Needs attention', 'تحتاج إلى معالجة')}</h3>
                <p>{generationRun.month} · {t('Issued', 'صدرت')}: {generationRun.completed} / {generationRun.expected} · {t('Remaining', 'المتبقية')}: {generationRun.failed}</p>
                <ul className="apex-checklist">
                  {generationRun.items.map((item) => {
                    const member = generationScope.find((row) => row.player === item.player);
                    const memberName = member?.name ?? people.find((row) => row.id === item.player)?.name ?? t('Selected child', 'الطفل المحدد');
                    const detail = item.state === 'issued'
                      ? t('Invoice issued', 'صدرت الفاتورة')
                      : item.code === 'access_changed'
                        ? t('Payer access changed. Restore it, then resume this run.', 'تغيرت صلاحية الدافع. أعد تفعيلها ثم استأنف الدفعة نفسها.')
                        : item.code === 'already_issued'
                          ? t('An invoice exists. Check the statement before a new run.', 'توجد فاتورة. تحقق من الكشف قبل بدء دفعة جديدة.')
                          : item.code === 'fee_unavailable'
                            ? t('No fee plan covers this period. Correct it and review a new run.', 'لا توجد خطة رسوم لهذه الفترة. صححها وراجع دفعة جديدة.')
                            : item.code === 'payer_unavailable'
                              ? t('The selected payer is unavailable. Review the payer access.', 'الدافع المحدد غير متاح. راجع صلاحية الدافع.')
                              : t('This item needs review before it can be issued.', 'يحتاج هذا البند إلى مراجعة قبل إصداره.');
                    return (
                      <li className="apex-checklist-row" key={item.player}>
                        <span><strong>{memberName}</strong><br /><small>{detail}</small></span>
                        <span className={`badge ${item.state === 'issued' ? 'green' : 'amber'}`}>
                          {item.state === 'issued' ? t('Issued', 'صدرت') : t('Open', 'مفتوح')}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <div className="journey-actions">
                  <Button disabled={generationBusy || busy} onClick={() => void processGeneration(generationRun.id)}>
                    {generationRun.state === 'ready'
                      ? t('Issue reviewed bills', 'إصدار الفواتير التي تمت مراجعتها')
                      : generationRun.failed > 0
                        ? t('Resume this exact run', 'استئناف الدفعة نفسها')
                        : t('Verify run status', 'التحقق من حالة الدفعة')}
                  </Button>
                  <Button disabled={generationBusy || busy} onClick={() => void recoverGeneration()}>
                    {t('Refresh status', 'تحديث الحالة')}
                  </Button>
                </div>
              </div>
            )}
            {generationError && (
              <div role="alert" className="apex-recovery-panel">
                <p>{message(generationError)}</p>
                {generationError === 'sign_in_required' && (
                  <Link className="button primary" href={`/${locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link>
                )}
              </div>
            )}
          </section>
        )}
        {!family && link && (
          <div className="apex-finance-grid">
            {section === 'fees' && <section className="apex-focus-card">
              <span className="apex-role-badge">
                {selectedPayer?.granted
                  ? t('Billing access enabled', 'صلاحية الفواتير مفعّلة')
                  : t(
                      'Billing access not enabled',
                      'صلاحية الفواتير غير مفعّلة',
                    )}
              </span>
              <h2>{t('Statement access', 'صلاحية الكشف')}</h2>
              <div className="journey-actions">
                <Button
                  variant={selectedPayer?.granted ? 'default' : 'primary'}
                  disabled={busy || !!pending}
                  onClick={() => {
                    if (selectedPayer?.granted) {
                      void confirm({
                        title: t('Revoke billing access?', 'إلغاء صلاحية الفواتير؟'),
                        description: t(
                          'This guardian will no longer view this player’s billing statement until re-enabled.',
                          'لن يتمكن ولي الأمر من عرض كشف فواتير هذا اللاعب حتى تتم إعادة التفعيل.',
                        ),
                        confirmLabel: t('Revoke access', 'إلغاء الصلاحية'),
                        cancelLabel: t('Cancel', 'إلغاء'),
                        tone: 'destructive',
                      }).then((ok) => {
                        if (ok) void mutate('grant', { enabled: false });
                      });
                    } else {
                      void mutate('grant', { enabled: true });
                    }
                  }}
                >
                  {selectedPayer?.granted
                    ? t('Revoke billing access', 'إلغاء صلاحية الفواتير')
                    : t('Enable billing access', 'تفعيل صلاحية الفواتير')}
                </Button>
              </div>
            </section>}
            {section === 'fees' && <section className="apex-planning-card">
              <h2>{t('Assign monthly fee', 'تعيين الرسوم الشهرية')}</h2>
              {label(
                t('Effective from', 'ساري من'),
                <Input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />,
              )}
              {label(
                t('Effective through (optional)', 'ساري حتى (اختياري)'),
                <Input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />,
              )}
              {label(
                t('Monthly fee', 'الرسوم الشهرية'),
                <Input
                  inputMode="decimal"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />,
              )}
              <div className="journey-actions">
                <Button
                  variant="primary"
                  disabled={
                    busy ||
                    !!pending ||
                    !start ||
                    !Number.isSafeInteger(minor(fee))
                  }
                  onClick={() =>
                    void mutate('assign', {
                      start,
                      ...(end ? { end } : {}),
                      amount: minor(fee),
                    })
                  }
                >
                  {t('Assign fee', 'تعيين الرسوم')}
                </Button>
              </div>
            </section>}
            {section === 'bills' && <section className="apex-planning-card">
              <h2>{t('Issue one bill', 'إصدار فاتورة واحدة')}</h2>
              <p>{month
                ? t(`Selected period: ${month}`, `الفترة المحددة: ${month}`)
                : t('Choose a month in Bill generation review above.', 'اختر الشهر في مراجعة إصدار الفواتير أعلاه.')}</p>
              <div className="journey-actions">
                <Button
                  disabled={busy || !!pending || !month}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      setPreview(
                        await api(academy, {
                          action: 'preview',
                          player,
                          link,
                          month,
                        }),
                      );
                    } catch (e) {
                      setError(e instanceof Failure ? e.code : 'unavailable');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t('Preview bill', 'معاينة الفاتورة')}
                </Button>
              </div>
              {preview && (
                <div className="apex-focus-card">
                  <p>
                    {preview.month}: {preview.start} – {preview.end} ·{' '}
                    {t('Due date', 'تاريخ الاستحقاق')}: {preview.due} ·{' '}
                    {t('Bill amount', 'مبلغ الفاتورة')}: {money(preview.amount)}
                  </p>
                  <div className="journey-actions">
                    <Button
                      variant="primary"
                      disabled={busy || !!pending}
                      onClick={() =>
                        void mutate('issue', {
                          month: preview.month,
                          review: preview.review,
                        })
                      }
                    >
                      {t('Issue bill', 'إصدار الفاتورة')}
                    </Button>
                  </div>
                </div>
              )}
            </section>}
            {section === 'receipts' && <section className="apex-planning-card">
              <h2>{t('Record verified receipt', 'تسجيل إيصال متحقق منه')}</h2>
              {label(
                t('Date received', 'تاريخ الاستلام'),
                <Input
                  type="date"
                  value={received}
                  onChange={(e) => {
                    setReceived(e.target.value);
                    setReviewReceipt(false);
                  }}
                />,
              )}
              {label(
                t('Method', 'الطريقة'),
                <Select
                  value={method}
                  onChange={(e) => {
                    setMethod(e.target.value as 'cash' | 'bank');
                    setReviewReceipt(false);
                  }}
                >
                  <option value="cash">{t('Cash', 'نقداً')}</option>
                  <option value="bank">
                    {t('Bank transfer', 'تحويل بنكي')}
                  </option>
                </Select>,
              )}
              {label(
                t('Reference', 'المرجع'),
                <Input
                  value={reference}
                  onChange={(e) => {
                    setReference(e.target.value);
                    setReviewReceipt(false);
                  }}
                />,
              )}
              {label(
                t('Receipt amount', 'مبلغ الإيصال'),
                <Input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setReviewReceipt(false);
                  }}
                />,
              )}
              <h3>{t('Explicit allocations', 'التوزيعات المحددة')}</h3>
              {allocations.map((a, i) => (
                <div key={i} className="apex-allocation-row">
                  {label(
                    t('Bill', 'الفاتورة'),
                    <Select
                      value={a.bill}
                      onChange={(e) => {
                        setAllocations(
                          allocations.map((v, n) =>
                            n === i ? { ...v, bill: e.target.value } : v,
                          ),
                        );
                        setReviewReceipt(false);
                      }}
                    >
                      <option value="">
                        {t('Select a bill', 'اختر فاتورة')}
                      </option>
                      {bills.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.period ?? b.date} · {b.id} ·{' '}
                          {t('Balance', 'الرصيد')}{' '}
                          {money(balances.get(b.id) ?? 0)}
                        </option>
                      ))}
                    </Select>,
                  )}
                  {label(
                    t('Allocated amount', 'المبلغ الموزع'),
                    <Input
                      inputMode="decimal"
                      value={a.amount}
                      onChange={(e) => {
                        setAllocations(
                          allocations.map((v, n) =>
                            n === i ? { ...v, amount: e.target.value } : v,
                          ),
                        );
                        setReviewReceipt(false);
                      }}
                    />,
                  )}
                  <div className="journey-actions">
                    <Button
                      onClick={() => {
                        setAllocations(allocations.filter((_, n) => n !== i));
                        setReviewReceipt(false);
                      }}
                    >
                      {t('Remove allocation', 'إزالة التوزيع')}
                    </Button>
                  </div>
                </div>
              ))}
              <div className="journey-actions">
                <Button
                  onClick={() => {
                    setAllocations([...allocations, { bill: '', amount: '' }]);
                    setReviewReceipt(false);
                  }}
                >
                  {t('Add allocation', 'إضافة توزيع')}
                </Button>
              </div>
              <p>
                {t('Unapplied amount', 'المبلغ غير الموزع')}:{' '}
                {Number.isFinite(minor(amount))
                  ? money(
                      minor(amount) -
                        allocations.reduce(
                          (sum, a) =>
                            sum +
                            (Number.isFinite(minor(a.amount))
                              ? minor(a.amount)
                              : 0),
                          0,
                        ),
                    )
                  : '—'}
              </p>
              {label(
                t(
                  'I verified receipt of these funds',
                  'تحققت من استلام هذه الأموال',
                ),
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => {
                    setVerified(e.target.checked);
                    setReviewReceipt(false);
                  }}
                />,
                true,
              )}
              <div className="journey-actions">
                <Button
                  disabled={
                    busy ||
                    !!pending ||
                    !ledger ||
                    !verified ||
                    !received ||
                    !Number.isSafeInteger(minor(amount)) ||
                    minor(amount) <= 0 ||
                    (method === 'bank' && !reference.trim()) ||
                    allocations.some(
                      (a) =>
                        !a.bill ||
                        !Number.isSafeInteger(minor(a.amount)) ||
                        minor(a.amount) <= 0,
                    ) ||
                    new Set(allocations.map((a) => a.bill)).size !==
                      allocations.length ||
                    allocations.reduce((s, a) => s + (minor(a.amount) || 0), 0) >
                      minor(amount)
                  }
                  onClick={() => setReviewReceipt(true)}
                >
                  {t('Review receipt', 'مراجعة الإيصال')}
                </Button>
              </div>
              {reviewReceipt && (
                <div className="apex-focus-card">
                  <p>
                    {received} ·{' '}
                    {method === 'cash'
                      ? t('Cash', 'نقداً')
                      : t('Bank transfer', 'تحويل بنكي')}{' '}
                    · {reference} · {money(minor(amount))}
                  </p>
                  <ul>
                    {allocations.map((a) => (
                      <li key={a.bill}>
                        {a.bill}: {money(minor(a.amount))}
                      </li>
                    ))}
                  </ul>
                  <div className="journey-actions">
                    <Button
                      variant="primary"
                      disabled={busy || !!pending}
                      onClick={() =>
                        void mutate('receipt', {
                          received,
                          method,
                          reference,
                          amount: minor(amount),
                          allocations: allocations.map((a) => ({
                            bill: a.bill,
                            amount: minor(a.amount),
                          })),
                        })
                      }
                    >
                      {t('Post receipt', 'ترحيل الإيصال')}
                    </Button>
                  </div>
                </div>
              )}
            </section>}
            {section === 'corrections' && <section className="apex-planning-card">
              <h2>{t('Credit or unapply', 'رصيد دائن أو إلغاء توزيع')}</h2>
              {label(
                t('Amount', 'المبلغ'),
                <Input
                  inputMode="decimal"
                  value={adjustment}
                  onChange={(e) => setAdjustment(e.target.value)}
                />,
              )}
              {label(
                t('Reason', 'السبب'),
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />,
              )}
              <div className="apex-compare">
                <div>
                  {label(
                    t('Bill to credit', 'الفاتورة المراد إضافة رصيد لها'),
                    <Select
                      value={bill}
                      onChange={(e) => setBill(e.target.value)}
                    >
                      <option value="">
                        {t('Select a bill', 'اختر فاتورة')}
                      </option>
                      {bills.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.period ?? b.date} · {b.id}
                        </option>
                      ))}
                    </Select>,
                  )}
                  <div className="journey-actions">
                    <Button
                      disabled={
                        busy ||
                        !!pending ||
                        !bill ||
                        !reason.trim() ||
                        !Number.isSafeInteger(minor(adjustment)) ||
                        minor(adjustment) <= 0
                      }
                      onClick={() =>
                        void mutate('credit', {
                          bill,
                          amount: minor(adjustment),
                          reason,
                        })
                      }
                    >
                      {t('Post credit', 'ترحيل الرصيد الدائن')}
                    </Button>
                  </div>
                </div>
                <div>
                  {label(
                    t('Allocation to unapply', 'التوزيع المراد إلغاؤه'),
                    <Select
                      value={allocation}
                      onChange={(e) => setAllocation(e.target.value)}
                    >
                      <option value="">
                        {t('Select an allocation', 'اختر توزيعاً')}
                      </option>
                      {allocationRows.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.id} · {money(a.amount)} · {a.bill}
                        </option>
                      ))}
                    </Select>,
                  )}
                  <div className="journey-actions">
                    <Button
                      disabled={
                        busy ||
                        !!pending ||
                        !allocation ||
                        !reason.trim() ||
                        !Number.isSafeInteger(minor(adjustment)) ||
                        minor(adjustment) <= 0
                      }
                      onClick={() =>
                        void mutate('unapply', {
                          allocation,
                          amount: minor(adjustment),
                          reason,
                        })
                      }
                    >
                      {t('Unapply allocation', 'إلغاء التوزيع')}
                    </Button>
                  </div>
                </div>
              </div>
            </section>}
          </div>
        )}
        {ledger && (family || section === 'reconcile') && (
          <section className="apex-ledger-card">
            <div className="apex-money-hero">
              <div className="apex-money-hero-head">
                <div className="apex-studio-title">
                  <span className="apex-role-badge">
                    {family
                      ? t('Verified statement', 'الكشف المعتمد')
                      : t('Posted ledger', 'دفتر الأستاذ المرحّل')}
                  </span>
                  <h2>
                    {t('Posted statement', 'الكشف المرحّل')}: {ledger.name}
                  </h2>
                </div>
                <Button
                  variant="soft"
                  disabled={busy || refreshing}
                  onClick={() => void download()}
                >
                  {t('Download CSV', 'تنزيل CSV')}
                </Button>
              </div>
              <div className="apex-money-hero-metrics">
                <div>
                  <span>{t('Due', 'المستحق')}</span>
                  <strong>
                    <bdi>{money(ledger.totals.due)}</bdi>
                  </strong>
                </div>
                <div>
                  <span>{t('Unapplied', 'غير الموزع')}</span>
                  <strong>
                    <bdi>{money(ledger.totals.unapplied)}</bdi>
                  </strong>
                </div>
                <div>
                  <span>{t('Net', 'الصافي')}</span>
                  <strong>
                    <bdi>{money(ledger.totals.net)}</bdi>
                  </strong>
                </div>
                <div>
                  <span>{t('Entries', 'السجلات')}</span>
                  <strong>{ledger.items.length}</strong>
                </div>
              </div>
            </div>
            <div
              className="apex-ledger-scroll"
              role="region"
              aria-label={t('Statement entries', 'سجلات الكشف')}
              tabIndex={0}
            >
              <table
                className={
                  family
                    ? 'apex-ledger-table apex-ledger-table-family'
                    : 'apex-ledger-table'
                }
              >
                <thead>
                  <tr>
                    {[
                      t('Date', 'التاريخ'),
                      t('Type', 'النوع'),
                      t('Period', 'الفترة'),
                      t('Coverage', 'الفترة المشمولة'),
                      t('Due date', 'تاريخ الاستحقاق'),
                      t('Method', 'الطريقة'),
                      t('Amount', 'المبلغ'),
                      ...(!family ? [t('Reference', 'المرجع')] : []),
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ledger.items.map((x) => (
                    <tr key={x.seq}>
                      <td>{x.date}</td>
                      <td>
                        {
                          {
                            bill: t('Bill', 'فاتورة'),
                            receipt: t('Receipt', 'إيصال'),
                            allocation: t('Allocation', 'توزيع'),
                            credit: t('Credit', 'رصيد دائن'),
                            unapply: t('Unapplied', 'إلغاء توزيع'),
                          }[x.kind]
                        }
                      </td>
                      <td>
                        {x.period ??
                          ledger.items.find((b) => b.id === x.bill)?.period ??
                          '—'}
                      </td>
                      <td>
                        {x.start && x.end ? `${x.start} – ${x.end}` : '—'}
                      </td>
                      <td>{x.due ?? '—'}</td>
                      <td>
                        {x.method === 'cash'
                          ? t('Cash', 'نقداً')
                          : x.method === 'bank'
                            ? t('Bank transfer', 'تحويل بنكي')
                            : '—'}
                      </td>
                      <td>{money(x.amount)}</td>
                      {!family && <td>{x.id}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {family && (
          <GuardianPaymentProofPanel
            key={link}
            subject={subject}
            locale={locale}
            academy={academy}
            playerId={ledger?.player}
            linkId={link || undefined}
          />
        )}
          </>
        )}
      </main>
    </WorkspaceShell>
  );
}
