import { combineSignals, timeoutSignal } from './abort-signal';

export type WorkspaceCapability = 'owner' | 'trainer' | 'guardian';

export type WorkspaceReadOptions<T = unknown> = {
  forceFresh?: boolean;
  staleTime?: number;
  onRevalidated?: (value: T) => void;
  onAccessLost?: (error: WorkspaceReadFailure) => void;
};

export const DEFAULT_READ_STALE_MS = 45_000;
export const DEFAULT_READ_GC_MS = 300_000;
export const MAX_SETTLED_ENTRIES = 64;

export class WorkspaceReadFailure extends Error {
  constructor(public code: string, public status?: number) { super(code); }
}

function isAccessFailure(error: unknown): error is WorkspaceReadFailure {
  return error instanceof WorkspaceReadFailure &&
    (error.status === 401 || error.status === 403 || error.code === 'denied' || error.code === 'setup_required');
}

type Subscriber = {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  detach: () => void;
};
type PendingRead = {
  key: string;
  capability: WorkspaceCapability;
  path: string;
  controller: AbortController;
  subscribers: Set<Subscriber>;
  cacheable: boolean;
};
type SettledRead = {
  value: unknown;
  fetchedAt: number;
  capability: WorkspaceCapability;
  path: string;
};

const READ_ACTIONS: Record<string, Partial<Record<WorkspaceCapability, ReadonlySet<string>>>> = {
  '/api/guardians': {
    guardian: new Set(['links']),
    owner: new Set(['owner-list']),
  },
  '/api/planning': {
    owner: new Set(['read', 'dates', 'candidates']),
  },
  '/api/people': {
    owner: new Set(['list', 'archivedList', 'profile']),
  },
  '/api/programs': {
    owner: new Set(['list', 'read', 'dates']),
  },
  '/api/development': {
    owner: new Set(['context', 'queue', 'sessions', 'roster', 'detail', 'history']),
    trainer: new Set(['context', 'queue', 'sessions', 'roster', 'detail', 'history']),
    guardian: new Set(['links', 'family_list', 'family_detail']),
  },
  '/api/billing': {
    owner: new Set(['players', 'payers', 'statement']),
    guardian: new Set(['grants', 'statement']),
  },
  '/api/trainers': {
    owner: new Set(['owner-list']),
    trainer: new Set(['profile']),
  },
  '/api/support': {
    owner: new Set(['list_tickets', 'list_messages']),
  },
};

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]),
  );
  return value;
}

function isRead(capability: WorkspaceCapability, path: string, action: unknown): boolean {
  if (typeof action !== 'string') return false;
  if (path === '/api/experience') {
    return (
      action === `${capability}_home` ||
      action === `${capability}_calendar` ||
      (capability === 'owner' && action === 'owner_current_calendar')
    );
  }
  return READ_ACTIONS[path]?.[capability]?.has(action) ?? false;
}

const aborted = () => new DOMException('The read consumer left its scope.', 'AbortError');

/** Scoped in-flight dedupe + RAM-only SWR read cache. No credentials, authorization, disk or commands. */
export class WorkspaceReadOwner {
  private pending = new Map<string, PendingRead>();
  private settled = new Map<string, SettledRead>();

  constructor(
    private subject: string,
    private academy: string,
    private transport: typeof fetch = (...args) => fetch(...args),
    private clock: () => number = Date.now,
  ) {}

  matches(subject: string, academy: string) {
    return subject === this.subject && academy === this.academy;
  }

  async read<T>(
    capability: WorkspaceCapability,
    path: string,
    body: Record<string, unknown>,
    signal: AbortSignal,
    options?: WorkspaceReadOptions<T>,
  ): Promise<T> {
    if (signal.aborted) throw aborted();
    if (!isRead(capability, path, body.action) || body.academy !== undefined && body.academy !== this.academy) {
      throw new WorkspaceReadFailure('invalid');
    }
    const packet = JSON.stringify(canonical({ ...body, academy: this.academy }));
    // Exact parameters (including child/window/cursor) are private in-memory keys,
    // never diagnostics. Separate owners partition principal/academy/origin lifetime.
    const key = JSON.stringify([capability, path, packet]);
    const cached = this.settled.get(key);
    if (cached) {
      const age = this.clock() - cached.fetchedAt;
      if (age >= DEFAULT_READ_GC_MS) {
        this.settled.delete(key);
      } else if (!options?.forceFresh) {
        this.settled.delete(key);
        this.settled.set(key, cached);
        const staleTime = options?.staleTime ?? DEFAULT_READ_STALE_MS;
        if (age < staleTime) {
          return structuredClone(cached.value) as T;
        }
        // Once a result is stale, a background check is safe only when the
        // caller can remove it immediately if the server refuses access.
        if (options?.onRevalidated && options.onAccessLost) {
          const { onRevalidated, onAccessLost } = options;
          void this.startFetch<T>(capability, path, packet, key, signal).then(
            (fresh) => {
              if (!signal.aborted) onRevalidated(fresh);
            },
            (error) => {
              if (!signal.aborted && isAccessFailure(error)) onAccessLost(error);
            },
          );
          return structuredClone(cached.value) as T;
        }
      }
    }
    return await this.startFetch<T>(capability, path, packet, key, signal);
  }

  private async startFetch<T>(
    capability: WorkspaceCapability,
    path: string,
    packet: string,
    key: string,
    signal: AbortSignal,
  ): Promise<T> {
    let entry = this.pending.get(key);
    const start = !entry;
    if (!entry) {
      entry = { key, capability, path, controller: new AbortController(), subscribers: new Set(), cacheable: true };
      this.pending.set(key, entry);
    }
    const current = entry;
    const result = new Promise<unknown>((resolve, reject) => {
      const leave = () => {
        current.subscribers.delete(subscriber);
        subscriber.detach();
        reject(aborted());
        if (!current.subscribers.size && this.pending.get(key) === current) {
          this.pending.delete(key);
          current.controller.abort();
        }
      };
      const subscriber: Subscriber = { resolve, reject, detach: () => signal.removeEventListener('abort', leave) };
      current.subscribers.add(subscriber);
      signal.addEventListener('abort', leave, { once: true });
    });
    if (start) void this.execute(current, path, packet);
    return await result as T;
  }

  cancelAll() {
    this.settled.clear();
    for (const entry of this.pending.values()) {
      this.finish(entry, { error: aborted() });
      entry.controller.abort();
    }
  }

  invalidateCapability(capability: WorkspaceCapability) {
    for (const [key, entry] of this.settled.entries()) {
      if (entry.capability === capability) this.settled.delete(key);
    }
    for (const entry of this.pending.values()) {
      if (entry.capability === capability) entry.cacheable = false;
    }
  }

  invalidatePath(path: string) {
    for (const [key, entry] of this.settled.entries()) {
      if (entry.path === path) this.settled.delete(key);
    }
    for (const entry of this.pending.values()) {
      if (entry.path === path) entry.cacheable = false;
    }
  }

  private invalidate(capability: WorkspaceCapability, reason: unknown) {
    for (const [key, entry] of this.settled.entries()) {
      if (entry.capability === capability) this.settled.delete(key);
    }
    for (const entry of this.pending.values()) {
      if (entry.capability !== capability) continue;
      this.finish(entry, { error: reason });
      entry.controller.abort();
    }
  }

  private storeSettled(key: string, capability: WorkspaceCapability, path: string, value: unknown) {
    this.settled.delete(key);
    while (this.settled.size >= MAX_SETTLED_ENTRIES) {
      const oldest = this.settled.keys().next().value;
      if (oldest === undefined) break;
      this.settled.delete(oldest);
    }
    this.settled.set(key, { value, fetchedAt: this.clock(), capability, path });
  }

  private finish(entry: PendingRead, result: { value: unknown } | { error: unknown }) {
    if (this.pending.get(entry.key) !== entry) return;
    this.pending.delete(entry.key);
    if ('value' in result && entry.cacheable && !entry.controller.signal.aborted) {
      try { this.storeSettled(entry.key, entry.capability, entry.path, structuredClone(result.value)); }
      catch { /* Non-cloneable payload is handled per subscriber below. */ }
    }
    for (const subscriber of entry.subscribers) {
      subscriber.detach();
      if ('error' in result) subscriber.reject(result.error);
      else {
        // A consumer cannot mutate a second task's shared response object.
        try { subscriber.resolve(structuredClone(result.value)); }
        catch { subscriber.reject(new WorkspaceReadFailure('unavailable')); }
      }
    }
    entry.subscribers.clear();
  }

  private async execute(entry: PendingRead, path: string, packet: string) {
    try {
      const response = await this.transport(path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: packet,
        signal: combineSignals([entry.controller.signal, timeoutSignal(15000)]),
      });
      const value = response.ok ? await response.json() : await response.json().catch(() => ({}));
      if (entry.controller.signal.aborted) throw aborted();
      if (!response.ok || value.error || value.data?.error) {
        throw new WorkspaceReadFailure(value.error ?? value.data?.error ?? 'unavailable', response.status);
      }
      this.finish(entry, { value: value.data });
    } catch (error) {
      if (isAccessFailure(error)) {
        this.invalidate(entry.capability, error);
      } else this.finish(entry, { error });
    }
  }
}
