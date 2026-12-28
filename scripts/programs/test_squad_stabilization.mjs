import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium, expect } from '@playwright/test';

const root = resolve(import.meta.dirname, '../..');
const date = offset => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const [first, second, third, live] = [2, 9, 16, 23].map(date);
const program = {
  id: 'program', capacity: 18, upcoming_count: 4, definition: {
    name: 'Synthetic squad', from: first, to: live,
    rules: [{ day: new Date(first).getUTCDay(), start: '16:00', end: '17:00' }],
  },
};
const adapter = {
  name: 'synthetic-link',
  setup(bundle) {
    bundle.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'test' }));
    bundle.onLoad({ filter: /.*/, namespace: 'test' }, () => ({
      contents: 'export default function Link(props) { return <a {...props} />; }',
      loader: 'jsx', resolveDir: root,
    }));
  },
};
const bundle = await build({
  stdin: {
    contents: `
      import { createRoot } from 'react-dom/client';
      import Squad from './apps/web/src/components/owner/OwnerProgramSquadModal';
      import { ToastProvider } from './apps/web/src/components/ui/toast';
      createRoot(document.getElementById('root')).render(
        <ToastProvider locale="en"><Squad academy="academy" locale="en" program={${JSON.stringify(program)}}
          onChanged={async () => {}} onClose={() => { window.closedSquad = true; }} /></ToastProvider>);
    `,
    resolveDir: root, loader: 'tsx',
  },
  bundle: true, write: false, jsx: 'automatic', plugins: [adapter],
  define: { 'process.env.NODE_ENV': '"production"' },
});
const server = createServer((req, res) => {
  const script = req.url === '/bundle.js';
  res.setHeader('Content-Type', script ? 'text/javascript' : 'text/html');
  res.end(script ? bundle.outputFiles[0].text : '<div id="root"></div><script src="/bundle.js"></script>');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const plans = new Map([first, second, third, live].map(day => [day, {
    day, version: 1, schedule_version: 1, capacity: 18, trainer: { id: 'coach', name: 'Coach' },
    players: [], published: day === live,
  }]));
  const calls = [];
  const receipts = new Map();
  const jobs = new Map();
  let loseRosterReply = true;
  let failRosterReconcile = true;
  let rejectThird = true;
  let includeExtraDay = false;
  let loseActivation = false;
  let failPublicationReconcile = false;
  await page.route('**/api/*', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON();
    calls.push({ path, ...body });
    let data;
    if (path === '/api/programs') {
      data = body.action === 'update' ? {} : { program: { name: program.definition.name, active: true, defaultCapacity: 18 } };
    } else if (body.action === 'reconcile') {
      if (path === '/api/planning' ? failRosterReconcile : failPublicationReconcile) {
        await route.abort('failed');
        return;
      }
      data = receipts.get(body.op) ?? { cancelled: true };
    } else if (path === '/api/planning') {
      if (body.action === 'read') data = plans.get(body.day);
      if (body.action === 'candidates') data = { items: [] };
      if (body.action === 'save') {
        if (body.day === third && rejectThird) data = { error: 'stale' };
        else {
          const plan = plans.get(body.day);
          assert.equal(body.version, plan.version);
          assert.equal(body.schedule_version, plan.schedule_version);
          Object.assign(plan, { version: plan.version + 1, capacity: body.capacity });
          data = { day: body.day, version: plan.version };
          receipts.set(body.op, data);
          if (body.day === first && loseRosterReply) {
            loseRosterReply = false;
            await route.abort('failed');
            return;
          }
        }
      }
    } else if (body.action === 'dates') {
      data = { items: [...plans.values()].map(plan => ({
        ...plan, eligible: true, canceled: plan.day === second && plan.canceled,
        trainer: plan.trainer?.name, start: '16:00', finish: '17:00',
      })) };
    } else if (body.action === 'create') {
      const days = [...plans.keys()].filter(day => day >= body.from && day <= body.to);
      const job = { job: body.op, version: 1, state: 'preparing', kind: body.kind, blocked: 0,
        items: [...days, ...(includeExtraDay ? [date(1)] : [])].map(day => ({ day, changing: true })) };
      jobs.set(job.job, job);
      data = job;
    } else if (body.action === 'change') {
      const job = jobs.get(body.job);
      assert.equal(body.version, job.version);
      job.version++;
      job.state = body.act === 'prepare' ? 'ready' : 'committed';
      data = { job: job.job, version: job.version, state: job.state };
      receipts.set(body.op, data);
      if (body.act === 'activate') {
        job.items.forEach(({ day }) => { plans.get(day).published = job.kind === 'publish'; });
        if (loseActivation) {
          loseActivation = false;
          await route.abort('failed');
          return;
        }
      }
    } else if (body.action === 'read') {
      data = jobs.get(body.job);
    }
    assert.ok(data, JSON.stringify(body));
    await route.fulfill({ json: { data } });
  });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const button = name => page.getByRole('button', { name, exact: true });
  const row = day => page.getByRole('button').filter({ has: page.getByText(day, { exact: true }) });
  const capacity = page.getByLabel('Capacity', { exact: true });
  const publicationWrites = () => calls.filter(call => call.path === '/api/publication' && ['create', 'change'].includes(call.action));
  await expect(capacity).toHaveValue('18');
  await capacity.fill('24');
  await row(first).getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('You have unsaved changes.')).toBeVisible();
  await button('Keep editing').click();
  await expect(capacity).toHaveValue('24');

  await button('Edit details & target group').click();
  await page.getByLabel('Notes', { exact: true }).fill('Keep this draft');
  await button('Close editor').click();
  await row(live).getByRole('button', { name: 'Withdraw', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('You have unsaved changes.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('You have unsaved changes.')).toHaveCount(0);
  await button('Publish ready (3)').click();
  await expect(page.getByText('You have unsaved changes.')).toBeVisible();
  assert.equal(publicationWrites().length, 0);
  await button('Keep editing').click();

  await page.getByRole('checkbox', { name: 'Apply changes to all upcoming draft sessions (3)' }).check();
  // The second date becomes locked after the schedule and first editor were loaded.
  plans.get(second).published = true;
  await page.getByRole('button', { name: /^Save changes/ }).click();
  await expect(page.getByText(`${first} · Unknown`)).toBeVisible();
  await expect(page.getByText(`${second} · Skipped`, { exact: false })).toBeVisible();
  await expect(page.getByText(`${third} · Failed`, { exact: false })).toBeVisible();
  await expect(button('Done')).toBeDisabled();
  const original = calls.find(call => call.action === 'save' && call.day === first);
  failRosterReconcile = false;
  rejectThird = false;
  await button('Check and retry unfinished roster saves').click();
  await expect(button('Done')).toBeEnabled();
  assert.equal(calls.filter(call => call.action === 'save' && call.day === first).length, 1);
  assert.equal(calls.filter(call => call.action === 'save' && call.day === third).length, 2);
  assert.equal(calls.filter(call => call.action === 'save' && call.day === second).length, 0);
  assert.equal(calls.filter(call => call.action === 'reconcile' && call.op === original.op).length, 2);
  await button('Edit details & target group').click();
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Keep this draft');
  await button('Save details').click();

  includeExtraDay = true;
  await row(first).getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText(/These dates cannot be published together/)).toBeVisible();
  assert.equal(publicationWrites().filter(call => call.act === 'activate').length, 0);
  includeExtraDay = false;
  loseActivation = true;
  failPublicationReconcile = true;
  await capacity.fill('33');
  await button('Edit details & target group').click();
  await page.getByLabel('Notes', { exact: true }).fill('Discard me');
  await row(first).getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('You have unsaved changes.')).toBeVisible();
  await button('Discard changes').click();
  await expect(button('Check publication result')).toBeVisible();
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Keep this draft');
  await expect(capacity).toHaveValue('24');
  failPublicationReconcile = false;
  await button('Check publication result').click();
  await expect(row(first).getByRole('button', { name: 'Withdraw', exact: true })).toBeVisible();
  assert.equal(publicationWrites().filter(call => call.act === 'activate').length, 1);
  assert.deepEqual(errors, []);
  console.log('Squad modal dirty guards, exact dates, lost activation and unfinished roster recovery passed.');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
