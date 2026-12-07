import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_READ_GC_MS,
  DEFAULT_READ_STALE_MS,
  MAX_SETTLED_ENTRIES,
  WorkspaceReadFailure,
  WorkspaceReadOwner,
} from './workspace-read-owner';

function fixture(subject = 'subject-A', academy = 'academy-A', initialNow = 1_000_000) {
  let now = initialNow;
  const calls: { path: string; init: RequestInit; resolve: (value: Response) => void; reject: (reason: unknown) => void }[] = [];
  const transport: typeof fetch = (input, init) => new Promise((resolve, reject) => {
    calls.push({ path: String(input), init: init!, resolve, reject });
  });
  return {
    owner: new WorkspaceReadOwner(subject, academy, transport, () => now),
    calls,
    advance(ms: number) { now += ms; },
  };
}
const signal = () => new AbortController().signal;
const ok = (value: unknown) => Response.json({ data: value });
const home = { action: 'owner_home' };

test('one concurrent exact read; canonical parameters and isolated consumer values', async () => {
  const { owner, calls } = fixture();
  const a = owner.read<{ items: string[] }>('owner', '/api/experience', { ...home, cursor: { day: 'day', id: 'id' } }, signal());
  const b = owner.read<{ items: string[] }>('owner', '/api/experience', { cursor: { id: 'id', day: 'day' }, ...home }, signal());
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.cache, 'no-store');
  assert.equal(JSON.parse(String(calls[0].init.body)).academy, 'academy-A');
  calls[0].resolve(ok({ items: ['one'] }));
  const [x, y] = await Promise.all([a, b]);
  x.items.push('local edit');
  assert.deepEqual(y.items, ['one']);
});

test('fresh settled reads reuse cloned RAM cache within staleTime; forceFresh and staleTime: 0 bypass', async () => {
  const { owner, calls, advance } = fixture();
  const firstPromise = owner.read<{ items: string[]; revision: number }>('owner', '/api/experience', home, signal());
  calls[0].resolve(ok({ items: ['a'], revision: 1 }));
  const first = await firstPromise;
  first.items.push('mutated-by-consumer');

  advance(DEFAULT_READ_STALE_MS - 1);
  const cached = await owner.read<{ items: string[]; revision: number }>('owner', '/api/experience', home, signal());
  assert.equal(calls.length, 1);
  assert.deepEqual(cached, { items: ['a'], revision: 1 });
  cached.items.push('mutated-again');

  const third = await owner.read<{ items: string[]; revision: number }>('owner', '/api/experience', home, signal());
  assert.equal(calls.length, 1);
  assert.deepEqual(third, { items: ['a'], revision: 1 });

  const zeroStale = owner.read<{ items: string[]; revision: number }>('owner', '/api/experience', home, signal(), { staleTime: 0 });
  assert.equal(calls.length, 2);
  calls[1].resolve(ok({ items: ['b'], revision: 2 }));
  assert.deepEqual(await zeroStale, { items: ['b'], revision: 2 });

  const forced = owner.read<{ items: string[]; revision: number }>('owner', '/api/experience', home, signal(), { forceFresh: true });
  assert.equal(calls.length, 3);
  calls[2].resolve(ok({ items: ['c'], revision: 3 }));
  assert.deepEqual(await forced, { items: ['c'], revision: 3 });
});

test('stale hit within gcMs serves cloned stale value immediately and dedupes background revalidation', async () => {
  const { owner, calls, advance } = fixture();
  const initial = owner.read<{ revision: number }>('owner', '/api/experience', home, signal());
  calls[0].resolve(ok({ revision: 1 }));
  assert.deepEqual(await initial, { revision: 1 });

  advance(DEFAULT_READ_STALE_MS + 1);
  const revalidatedA: number[] = [];
  const revalidatedB: number[] = [];
  const controllerB = new AbortController();

  const staleA = await owner.read<{ revision: number }>('owner', '/api/experience', home, signal(), {
    onAccessLost: (error) => assert.fail(error.message),
    onRevalidated: (fresh) => {
      revalidatedA.push(fresh.revision);
      fresh.revision = 999;
    },
  });
  const staleB = await owner.read<{ revision: number }>('owner', '/api/experience', home, controllerB.signal, {
    onAccessLost: (error) => assert.fail(error.message),
    onRevalidated: (fresh) => revalidatedB.push(fresh.revision),
  });

  assert.deepEqual(staleA, { revision: 1 });
  assert.deepEqual(staleB, { revision: 1 });
  assert.equal(calls.length, 2);

  controllerB.abort();
  calls[1].resolve(ok({ revision: 2 }));
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(revalidatedA, [2]);
  assert.deepEqual(revalidatedB, []);
  const freshAfter = await owner.read<{ revision: number }>('owner', '/api/experience', home, signal());
  assert.equal(calls.length, 2);
  assert.deepEqual(freshAfter, { revision: 2 });
});

test('stale protected views receive the background access refusal and the denied value is evicted', async () => {
  const { owner, calls, advance } = fixture();
  const first = owner.read('owner', '/api/experience', home, signal());
  calls[0].resolve(ok({ revision: 1 }));
  await first;
  advance(DEFAULT_READ_STALE_MS + 1);

  const accessLost = Promise.withResolvers<WorkspaceReadFailure>();
  const stale = await owner.read('owner', '/api/experience', home, signal(), {
    onRevalidated: () => assert.fail('Access was refused'),
    onAccessLost: accessLost.resolve,
  });
  const blocking = owner.read('owner', '/api/experience', home, signal(), {
    onRevalidated: () => assert.fail('No background read without an access-loss handler'),
  });
  const rejected = assert.rejects(blocking, { code: 'denied', status: 403 });
  assert.deepEqual(stale, { revision: 1 });
  assert.equal(calls.length, 2);
  calls[1].resolve(Response.json({ error: 'denied' }, { status: 403 }));
  await rejected;
  assert.equal((await accessLost.promise).code, 'denied');

  const retry = owner.read('owner', '/api/experience', home, signal());
  assert.equal(calls.length, 3);
  calls[2].resolve(ok({ revision: 2 }));
  assert.deepEqual(await retry, { revision: 2 });
});

test('settled entries past gcMs are evicted and require a fresh network fetch', async () => {
  const { owner, calls, advance } = fixture();
  const first = owner.read<{ revision: number }>('owner', '/api/experience', home, signal());
  calls[0].resolve(ok({ revision: 1 }));
  await first;

  advance(DEFAULT_READ_GC_MS);
  const second = owner.read<{ revision: number }>('owner', '/api/experience', home, signal());
  assert.equal(calls.length, 2);
  calls[1].resolve(ok({ revision: 2 }));
  assert.deepEqual(await second, { revision: 2 });
});

test('invalidateCapability and invalidatePath drop settled entries and block stale in-flight caching', async () => {
  const { owner, calls } = fixture();
  const ownerHome = owner.read('owner', '/api/experience', home, signal());
  const ownerPlan = owner.read('owner', '/api/planning', { action: 'read', day: 'd' }, signal());
  const guardianLinks = owner.read('guardian', '/api/guardians', { action: 'links' }, signal());
  calls[0].resolve(ok({ home: 1 }));
  calls[1].resolve(ok({ plan: 1 }));
  calls[2].resolve(ok({ links: 1 }));
  await Promise.all([ownerHome, ownerPlan, guardianLinks]);

  owner.invalidatePath('/api/planning');
  assert.deepEqual(await owner.read('owner', '/api/experience', home, signal()), { home: 1 });
  assert.equal(calls.length, 3);
  const planRefresh = owner.read('owner', '/api/planning', { action: 'read', day: 'd' }, signal());
  assert.equal(calls.length, 4);
  calls[3].resolve(ok({ plan: 2 }));
  assert.deepEqual(await planRefresh, { plan: 2 });

  // An in-flight read started before mutation must not repopulate settled after invalidateCapability.
  const preMutationRead = owner.read('owner', '/api/people', { action: 'list' }, signal());
  assert.equal(calls.length, 5);
  owner.invalidateCapability('owner');
  calls[4].resolve(ok({ stale: true }));
  assert.deepEqual(await preMutationRead, { stale: true });

  // Guardian capability remains warm; owner reads must re-fetch.
  assert.deepEqual(await owner.read('guardian', '/api/guardians', { action: 'links' }, signal()), { links: 1 });
  assert.equal(calls.length, 5);

  const postMutation = owner.read('owner', '/api/people', { action: 'list' }, signal());
  assert.equal(calls.length, 6);
  calls[5].resolve(ok({ stale: false }));
  assert.deepEqual(await postMutation, { stale: false });
});

test('401, 403, denied and setup_required purge matching capability settled cache immediately', async () => {
  for (const failure of [
    Response.json({ error: 'authentication_required' }, { status: 401 }),
    Response.json({ error: 'forbidden' }, { status: 403 }),
    Response.json({ error: 'denied' }, { status: 403 }),
    ok({ error: 'setup_required' }),
  ]) {
    const { owner, calls } = fixture();
    const cachedOwner = owner.read('owner', '/api/experience', home, signal());
    const cachedGuardian = owner.read('guardian', '/api/guardians', { action: 'links' }, signal());
    calls[0].resolve(ok({ cached: 'owner' }));
    calls[1].resolve(ok({ cached: 'guardian' }));
    await Promise.all([cachedOwner, cachedGuardian]);

    const deniedRead = owner.read('owner', '/api/planning', { action: 'read', day: 'd' }, signal());
    const rejected = assert.rejects(deniedRead, WorkspaceReadFailure);
    calls[2].resolve(failure);
    await rejected;

    // Guardian remains cached; owner settled entry was purged.
    assert.deepEqual(await owner.read('guardian', '/api/guardians', { action: 'links' }, signal()), { cached: 'guardian' });
    assert.equal(calls.length, 3);
    const recheck = owner.read('owner', '/api/experience', home, signal());
    assert.equal(calls.length, 4);
    calls[3].resolve(ok({ fresh: true }));
    assert.deepEqual(await recheck, { fresh: true });
  }
});

test('settled cache enforces MAX_SETTLED_ENTRIES with LRU eviction', async () => {
  const { owner, calls, advance } = fixture();
  for (let i = 0; i < MAX_SETTLED_ENTRIES; i++) {
    const req = owner.read('owner', '/api/planning', { action: 'read', day: `d-${i}` }, signal());
    calls[i].resolve(ok({ i }));
    await req;
    advance(1);
  }
  // Touch d-0 so d-1 becomes least recently used.
  assert.deepEqual(await owner.read('owner', '/api/planning', { action: 'read', day: 'd-0' }, signal()), { i: 0 });
  assert.equal(calls.length, MAX_SETTLED_ENTRIES);

  const extra = owner.read('owner', '/api/planning', { action: 'read', day: 'd-extra' }, signal());
  calls[MAX_SETTLED_ENTRIES].resolve(ok({ i: 'extra' }));
  await extra;

  // d-0 is still cached, d-1 was evicted.
  assert.deepEqual(await owner.read('owner', '/api/planning', { action: 'read', day: 'd-0' }, signal()), { i: 0 });
  assert.equal(calls.length, MAX_SETTLED_ENTRIES + 1);

  const refetched = owner.read('owner', '/api/planning', { action: 'read', day: 'd-1' }, signal());
  assert.equal(calls.length, MAX_SETTLED_ENTRIES + 2);
  calls.at(-1)!.resolve(ok({ i: 1, refreshed: true }));
  assert.deepEqual(await refetched, { i: 1, refreshed: true });
});

test('a departing consumer cannot abort another consumer required read', async () => {
  const { owner, calls } = fixture();
  const controller = new AbortController();
  const a = owner.read('owner', '/api/experience', home, controller.signal);
  const rejected = assert.rejects(a, { name: 'AbortError' });
  const b = owner.read('owner', '/api/experience', home, signal());
  controller.abort();
  await rejected;
  assert.equal(calls[0].init.signal!.aborted, false);
  calls[0].resolve(ok({ current: true }));
  assert.deepEqual(await b, { current: true });
});

test('last consumer departure aborts transport; late completion cannot settle newer exact read', async () => {
  const { owner, calls } = fixture();
  const controller = new AbortController();
  const first = owner.read('owner', '/api/experience', home, controller.signal);
  const rejected = assert.rejects(first, { name: 'AbortError' });
  controller.abort();
  await rejected;
  assert.equal(calls[0].init.signal!.aborted, true);
  const current = owner.read('owner', '/api/experience', home, signal());
  calls[0].resolve(ok({ revision: 'obsolete' }));
  calls[1].resolve(ok({ revision: 'current' }));
  assert.deepEqual(await current, { revision: 'current' });
});

test('scope departure cancels every pending projection, clears settled cache and rejects ignored transport aborts', async () => {
  const { owner, calls } = fixture();
  const settledRead = owner.read('owner', '/api/planning', { action: 'dates', program: 'p' }, signal());
  calls[0].resolve(ok({ dates: ['2026-11-01'] }));
  await settledRead;

  const a = owner.read('owner', '/api/experience', home, signal());
  const b = owner.read('owner', '/api/planning', { action: 'read', program: 'p', day: 'd' }, signal());
  const rejects = [assert.rejects(a, { name: 'AbortError' }), assert.rejects(b, { name: 'AbortError' })];
  owner.cancelAll();
  assert.ok(calls.slice(1).every(c => c.init.signal!.aborted));
  calls.slice(1).forEach(c => c.resolve(ok({ private: 'late' })));
  await Promise.all(rejects);
  // React StrictMode may set up this same clean, payload-free owner again; settled cache was cleared too.
  const fresh = owner.read('owner', '/api/planning', { action: 'dates', program: 'p' }, signal());
  assert.equal(calls.length, 4);
  calls.at(-1)!.resolve(ok({ fresh: true }));
  assert.deepEqual(await fresh, { fresh: true });
});

test('known denial invalidates capability peers without revoking a separate capability', async () => {
  const { owner, calls } = fixture();
  const a = owner.read('owner', '/api/experience', home, signal());
  const b = owner.read('owner', '/api/planning', { action: 'read', day: 'd' }, signal());
  const guardian = owner.read('guardian', '/api/guardians', { action: 'links' }, signal());
  const rejects = [a, b].map(p => assert.rejects(p, (e: unknown) => e instanceof WorkspaceReadFailure && e.code === 'denied'));
  calls[0].resolve(Response.json({ error: 'denied' }, { status: 403 }));
  await Promise.all(rejects);
  assert.equal(calls[1].init.signal!.aborted, true);
  assert.equal(calls[2].init.signal!.aborted, false);
  calls[1].resolve(ok({ private: 'obsolete owner row' }));
  calls[2].resolve(ok({ items: [] }));
  assert.deepEqual(await guardian, { items: [] });
});

test('setup denial and nested domain denial preserve their original failure codes', async () => {
  for (const code of ['denied', 'setup_required']) {
    const { owner, calls } = fixture();
    const result = owner.read('owner', '/api/experience', home, signal());
    const rejected = assert.rejects(result, (e: unknown) => e instanceof WorkspaceReadFailure && e.code === code);
    calls[0].resolve(ok({ error: code }));
    await rejected;
  }
});

test('failed reads do not retry; deliberate retry creates one new transport', async () => {
  const { owner, calls } = fixture();
  const first = owner.read('owner', '/api/experience', home, signal());
  const rejected = assert.rejects(first, (e: unknown) => e instanceof WorkspaceReadFailure && e.code === 'unavailable');
  calls[0].resolve(Response.json({ error: 'unavailable' }, { status: 503 }));
  await rejected;
  assert.equal(calls.length, 1);
  const retry = owner.read('owner', '/api/experience', home, signal());
  assert.equal(calls.length, 2);
  calls[1].resolve(ok({ ready: true }));
  await retry;
});

test('link, role, exact period and cursor remain separate read identities', async () => {
  const { owner, calls } = fixture();
  const bodies = [
    { action: 'guardian_calendar', link: 'child-A', from: 'a', to: 'b' },
    { action: 'guardian_calendar', link: 'child-B', from: 'a', to: 'b' },
    { action: 'guardian_calendar', link: 'child-A', from: 'c', to: 'd' },
    { action: 'guardian_calendar', link: 'child-A', from: 'a', to: 'b', cursor: { id: 'next' } },
  ];
  const results = bodies.map(body => owner.read('guardian', '/api/experience', body, signal()));
  results.push(owner.read('trainer', '/api/experience', { action: 'trainer_calendar', from: 'a', to: 'b' }, signal()));
  assert.equal(calls.length, 5);
  calls.forEach((c, i) => c.resolve(ok({ partition: i })));
  assert.deepEqual(await Promise.all(results), [0, 1, 2, 3, 4].map(partition => ({ partition })));
});

test('different academy and subject owners never share requests or values', async () => {
  const a = fixture('subject-A', 'academy-A'), b = fixture('subject-B', 'academy-A'), c = fixture('subject-A', 'academy-B');
  assert.equal(a.owner.matches('subject-A', 'academy-A'), true);
  assert.equal(a.owner.matches('subject-B', 'academy-A'), false);
  assert.equal(a.owner.matches('subject-A', 'academy-B'), false);
  const results = [a, b, c].map(({ owner }) => owner.read('owner', '/api/experience', home, signal()));
  [a, b, c].forEach((f, i) => { assert.equal(f.calls.length, 1); f.calls[0].resolve(ok({ namespace: i })); });
  assert.deepEqual(await Promise.all(results), [0, 1, 2].map(namespace => ({ namespace })));
});

test('expanded read allowlist permits bounded reads and rejects mutations or capability mismatches', async () => {
  const { owner, calls } = fixture();
  const allowed: Array<[Parameters<WorkspaceReadOwner['read']>[0], string, string]> = [
    ['owner', '/api/guardians', 'owner-list'],
    ['owner', '/api/people', 'list'],
    ['owner', '/api/programs', 'dates'],
    ['trainer', '/api/development', 'sessions'],
    ['guardian', '/api/development', 'family_list'],
    ['owner', '/api/billing', 'players'],
    ['guardian', '/api/billing', 'grants'],
    ['trainer', '/api/trainers', 'profile'],
    ['owner', '/api/support', 'list_tickets'],
  ];
  const reads = allowed.map(([cap, path, action]) => owner.read(cap, path, { action }, signal()));
  assert.equal(calls.length, allowed.length);
  calls.forEach((c, i) => c.resolve(ok({ idx: i })));
  await Promise.all(reads);

  await assert.rejects(owner.read('owner', '/api/support', { action: 'create_ticket' }, signal()), WorkspaceReadFailure);
  await assert.rejects(owner.read('owner', '/api/support', { action: 'reply' }, signal()), WorkspaceReadFailure);
  await assert.rejects(owner.read('trainer', '/api/people', { action: 'list' }, signal()), WorkspaceReadFailure);
  await assert.rejects(owner.read('guardian', '/api/billing', { action: 'players' }, signal()), WorkspaceReadFailure);
  await assert.rejects(owner.read('guardian', '/api/programs', { action: 'list' }, signal()), WorkspaceReadFailure);
  assert.equal(calls.length, allowed.length);
});

test('writes, reviews, reconciliation, foreign routes and capability mismatches never reach shared transport', async () => {
  const { owner, calls } = fixture();
  for (const action of ['save', 'review', 'reconcile', 'publish', 'grant', 'scan', 'create']) {
    await assert.rejects(owner.read('owner', '/api/planning', { action }, signal()), WorkspaceReadFailure);
  }
  await assert.rejects(owner.read('trainer', '/api/experience', home, signal()), WorkspaceReadFailure);
  await assert.rejects(owner.read('owner', 'https://foreign.invalid/api/experience', home, signal()), WorkspaceReadFailure);
  await assert.rejects(owner.read('owner', '/api/experience', { ...home, academy: 'academy-B' }, signal()), WorkspaceReadFailure);
  assert.equal(calls.length, 0);
});

test('already aborted reads never start; malformed response fails with no retry', async () => {
  const { owner, calls } = fixture();
  const c = new AbortController(); c.abort();
  await assert.rejects(owner.read('owner', '/api/experience', home, c.signal), { name: 'AbortError' });
  assert.equal(calls.length, 0);
  const result = owner.read('owner', '/api/experience', home, signal());
  const rejected = assert.rejects(result);
  calls[0].resolve(new Response('not JSON'));
  await rejected;
  assert.equal(calls.length, 1);
});
