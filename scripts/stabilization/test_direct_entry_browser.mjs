// Exercise the actual Owner billing component in a disposable Chromium origin.
// The controllable transport models a committed write whose HTTP reply is lost.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '../..');
const academy = '10000000-0000-4000-8000-000000000001';
const snapshot = process.argv.includes('--signed-snapshot') ? JSON.parse(readFileSync(0,'utf8')) : null;
const player = snapshot?.id ?? '10000000-0000-4000-8000-000000000004';
const name = 'Synthetic Direct Player';
const doubles = new Map([
  ['next/link', 'export default function Link({children,...props}) { return <a {...props}>{children}</a> }'],
  ['next/navigation', 'const router={replace(){}}; export const useRouter=()=>router'],
  ['@clerk/nextjs', "export const useUser=()=>({ user:{id:'user_synthetic'} })"],
  ['../workspace-runtime', `const owner={read:async()=>({items:[{id:'${player}',name:'${name}'},{id:'10000000-0000-4000-8000-000000000005',name:'Zed Player'}],more:false})};
    export const useWorkspaceSubject=()=>'user_synthetic'; export const useWorkspaceReadOwner=()=>owner`],
  ['@/lib/workspace-read-owner', 'export class WorkspaceReadFailure extends Error {}'],
  ['../ui/toast', 'const toast={showToast(){}}; export const useToast=()=>toast'],
]);

const bundle = await build({
  stdin: {
    contents: `import {createRoot} from 'react-dom/client';
      import OwnerBillingApp from './apps/web/src/components/owner/OwnerBillingApp';
      createRoot(document.getElementById('root')).render(<OwnerBillingApp locale="en" academy="${academy}"/>);`,
    resolveDir: root,
    loader: 'tsx',
  },
  bundle: true,
  write: false,
  jsx: 'automatic',
  plugins: [{
    name: 'billing-transport-fixture',
    setup(builder) {
      builder.onResolve({ filter: /.*/ }, ({ path }) => doubles.has(path) ? { path, namespace: 'fixture' } : undefined);
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: doubles.get(path), loader: 'tsx', resolveDir: root }));
    },
  }],
});

const receipts = new Map();
const requests = [];
let loseReply = false;
let unavailable = true;
const server = createServer(async (req, res) => {
  if (req.url === '/bundle.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(bundle.outputFiles[0].text);
    return;
  }
  if (req.url === '/api/billing-desk') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks));
    requests.push(body);
    let data;
    if (body.action === 'direct_entry_checked') {
      data = receipts.get(body.op);
      if (!data) {
        data = { id: body.op, player_id: player, amount_minor: body.amount, kind: body.kind, method: body.method,
          note: body.note, reference: body.reference, posted_on: '2026-12-26' };
        receipts.set(body.op, data);
      }
      if (loseReply) {
        loseReply = false;
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unavailable' }));
        return;
      }
    } else if (body.action === 'direct_operation') {
      const receipt = receipts.get(body.op);
      data = receipt ? { state: 'committed', receipt } : { state: 'unconfirmed' };
    } else {
      if (unavailable) {
        res.writeHead(503);
        res.end('{}');
        return;
      }
      data = { players: [snapshot ?? {id: player, due_minor: 200000},{id:'10000000-0000-4000-8000-000000000005',due_minor:0}], subscriptions: [], plans: [], offers: [], proofs: [], overdue: [] };
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ data }));
    return;
  }
  res.setHeader('Content-Type', 'text/html');
  res.end('<!doctype html><html><div id="root"></div><script src="/bundle.js"></script></html>');
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.R1_CHROME_BINARY });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const button = name => page.getByRole('button', { name, exact: true });
  const editor = () => page.getByText('Quick Entry — Synthetic Direct Player', { exact: true });
  const recovery = page.getByRole('region', { name: 'Direct entry recovery' });

  const record = button('Record direct payment');
  await expect(page.getByText('Balances unavailable. Refresh to try again.')).toBeVisible();
  await expect(record).toHaveCount(0);
  await expect(page.getByRole('row').filter({hasText:name})).toContainText('Balance unavailable');
  unavailable = false;
  await button('Refresh').click();
  await expect(record).toHaveCount(2);
  if (snapshot) {
    const row = page.getByRole('row').filter({hasText:name});
    await expect(row).toContainText('500.00');
    await expect(row).toContainText('2026-03-01');
    console.log('Signed snapshot rendered with the family balance and original due date.');
  }
  await record.first().click();
  const field = name => page.getByLabel(name, { exact: true });
  const warns = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  assert.equal(await warns(), false);
  await expect(field('Amount')).toHaveValue('');
  await field('Note').fill('Private');
  await field('Reference (optional)').fill('First');
  await page.getByRole('combobox', {name:'Method'}).selectOption('instapay');
  assert.equal(await warns(), true);
  for (const target of [button('Close'), record.last()]) {
    page.once('dialog', dialog => dialog.dismiss());
    await target.click();
    await expect(editor()).toBeVisible();
    await expect(field('Note')).toHaveValue('Private');
  }
  page.once('dialog', dialog => dialog.accept());
  await record.last().click();
  await expect(page.getByText('Quick Entry — Zed Player')).toBeVisible();
  await expect(field('Reference (optional)')).toHaveValue('');
  await expect(field('Note')).toHaveValue('');
  await expect(page.getByRole('combobox', {name:'Method'})).toHaveValue('cash');
  assert.equal(await warns(), false);
  await button('Close').click();

  async function lostReceipt(reference) {
    await button('Record direct payment').first().click();
    await expect(editor()).toBeVisible();
    await page.getByLabel('Amount', { exact: true }).fill('1000');
    await page.getByLabel('Reference (optional)', { exact: true }).fill(reference);
    await page.getByLabel('Note', { exact: true }).fill('Private synthetic note');
    loseReply = true;
    await button('Save & Print Receipt').evaluate(node => { node.click(); node.click(); });
    await expect(recovery).toContainText('could not be confirmed');
  }

  const posts = () => requests.filter(request => request.action === 'direct_entry_checked');
  await lostReceipt('R1-RETRY');
  assert.equal(posts().length, 1);
  await expect(button('Record direct payment').first()).toBeDisabled();
  await button('Retry original entry').click();
  await expect(recovery).toHaveCount(0);
  assert.equal(posts().length, 2);
  assert.deepEqual(posts()[0], posts()[1]);
  assert.equal(receipts.size, 1);

  await lostReceipt('R1-RELOAD');
  const operation = posts().at(-1).op;
  const stored = await page.evaluate(() => Object.values(sessionStorage));
  assert.deepEqual(stored, [operation]);
  await page.reload();
  await expect(recovery).toBeVisible();
  await expect(button('Record direct payment').first()).toBeDisabled();
  await expect(button('Retry original entry')).toHaveCount(0);
  await button('Check original entry').click();
  await expect(button('Print recorded receipt')).toBeVisible();
  await expect(recovery).toHaveCount(0);
  assert.equal(posts().length, 3);
  assert.equal(receipts.size, 2);
  assert.equal(requests.findLast(request => request.action === 'direct_operation').op, operation);
  assert.deepEqual(errors, []);
  console.log('Owner component passed duplicate click, exact retry, UUID-only reload recovery and recovered receipt.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
