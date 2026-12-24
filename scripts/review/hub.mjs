#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { discoverApiRoutes, discoverPages, routeUrl } from './review-manifest.mjs';
import { ISSUE_SEVERITIES, SCREEN_SCORECARD, WORKFLOW_SCORECARD, validateScore } from './scorecards.mjs';
import { ACTION_REVIEW_STATUSES, actionKey, sanitizeActionName } from './actions.mjs';
import { isAllowedBrowserOrigin, isClerkAuthOrigin } from './hub-security.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const roles = ['public', 'platform_owner', 'academy_owner', 'trainer', 'guardian'];
const localOrigins = new Set(['http://localhost:3000', 'http://localhost:3100', 'http://127.0.0.1:3000', 'http://127.0.0.1:3100']);
const allowedRemote = 'https://staging.academy.nahr.dev';
const arg = (name, fallback) => {
  const entry = process.argv.find((value) => value.startsWith(`--${name}=`));
  return entry ? entry.slice(name.length + 3) : fallback;
};
const base = new URL(arg('base-url', 'http://localhost:3100'));
if (base.origin !== arg('base-url', 'http://localhost:3100') || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('--base-url must be an exact allowed origin without a path, query, or fragment.');
}
if (!localOrigins.has(base.origin) && base.origin !== allowedRemote) {
  throw new Error('Review Hub only allows local AcademyOS or https://staging.academy.nahr.dev. Production origins are refused.');
}
const authOriginArgument = arg('auth-origin', '');
const configuredAuthOrigin = authOriginArgument ? new URL(authOriginArgument).origin : '';
if (configuredAuthOrigin && (new URL(configuredAuthOrigin).protocol !== 'https:' || configuredAuthOrigin === base.origin || configuredAuthOrigin !== authOriginArgument)) {
  throw new Error('--auth-origin must be one exact HTTPS identity-provider origin, separate from the app origin.');
}
const allowedResourceOrigins = new Set(arg('allow-origins', '').split(',').map((origin) => origin.trim()).filter(Boolean).map((origin) => {
  const parsed = new URL(origin);
  if (parsed.protocol !== 'https:' || parsed.origin !== origin || parsed.origin === base.origin) throw new Error('--allow-origins accepts exact HTTPS resource origins only; the app origin is already allowed.');
  return parsed.origin;
}));
const hubPort = Number(arg('port', '4317'));
const routes = discoverPages();
const apiRoutes = discoverApiRoutes();
const sessions = new Map();
const runs = [];
const scores = new Map();
const issues = [];
const actionReviews = new Map();
let browser;
let server;
const headless = process.argv.includes('--headless');

function reply(response, status, body, type = 'application/json; charset=utf-8') {
  response.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  });
  response.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

function localRequest(request, response) {
  const host = request.headers.host;
  const origin = request.headers.origin;
  if (host !== `127.0.0.1:${hubPort}` && host !== `localhost:${hubPort}`) {
    reply(response, 403, { error: 'Invalid local Host header.' });
    return false;
  }
  if (request.method !== 'GET' && origin !== `http://${host}`) {
    reply(response, 403, { error: 'Mutations are accepted only from this local Review Hub.' });
    return false;
  }
  return true;
}

async function body(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (Buffer.concat(chunks).length > 16_384) throw new Error('Request too large.');
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function sessionById(id) {
  const session = sessions.get(id);
  if (!session) throw new Error('Unknown session.');
  return session;
}

function regexForTemplate(template) {
  const escaped = template.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\{[^}]+\\\}/g, '[^/]+')
    .replace(/\\\[\\\[\.\.\.[^\]]+\\\]\\\]/g, '.*');
  return new RegExp(`^${escaped}/?$`);
}

async function sameOriginVisibleLinks(session, routeId) {
  const page = session.page;
  const currentOrigin = new URL(page.url()).origin;
  const anchors = await page.locator('a[href]').evaluateAll((nodes) => nodes.map((node) => ({
    label: (node.innerText || node.getAttribute('aria-label') || node.title || '').trim().replace(/\s+/g, ' ').slice(0, 120),
    href: node.href,
  })));
  const target = routes.find((route) => route.id === routeId);
  if (!target) throw new Error('Unknown route id.');
  const matcher = regexForTemplate(routeUrl(target.path, session.locale));
  return anchors.filter((item) => {
    try {
      const link = new URL(item.href);
      if (link.origin !== currentOrigin || [...link.searchParams.keys()].some((key) => /token|secret|invite|proof|signature|code/i.test(key))) return false;
      return matcher.test(link.pathname);
    }
    catch { return false; }
  });
}

async function navigate(session, route, locale, discoveredHref) {
  const targetLocale = locale === 'ar' ? 'ar' : 'en';
  if (/[{}]/.test(route.path)) {
    if (!discoveredHref) throw new Error('This route needs real record IDs. Open its parent screen and choose a same-origin link discovered from the signed-in app.');
    const permitted = await sameOriginVisibleLinks(session, route.id);
    if (!permitted.some((link) => link.href === discoveredHref)) throw new Error('Dynamic route URL was not discovered as a visible link in this signed-in session.');
    const link = new URL(discoveredHref);
    link.pathname = link.pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${targetLocale}`);
    await session.page.goto(link.href, { waitUntil: 'domcontentloaded' });
  } else {
    await session.page.goto(new URL(routeUrl(route.path, targetLocale), base).href, { waitUntil: 'domcontentloaded' });
  }
  session.locale = targetLocale;
  session.currentRouteId = route.id;
  await session.page.bringToFront();
}

function sessionSummary(session) {
  const current = new URL(session.page.url());
  current.pathname = current.pathname.replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '[id]');
  current.search = '';
  current.hash = '';
  return {
    id: session.id,
    persona: session.persona,
    personaConfirmed: session.personaConfirmed,
    roleVerificationBasis: session.roleVerificationBasis ?? null,
    syntheticAttested: session.syntheticAttested,
    locale: session.locale,
    currentRouteId: session.currentRouteId,
    blockedWriteAttempts: session.blockedWrites.length,
    url: current.href,
  };
}

function html(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

async function visibleActions(session) {
  const currentUrl = new URL(session.page.url());
  const localeMatch = currentUrl.pathname.match(/^\/(en|ar)(?=\/|$)/);
  if (localeMatch) session.locale = localeMatch[1];
  const route = routes.find((entry) => regexForTemplate(routeUrl(entry.path, session.locale)).test(currentUrl.pathname));
  if (route) session.currentRouteId = route.id;
  if (!route) throw new Error('Open a route from the manifest before inventorying its visible actions.');
  const size = session.page.viewportSize();
  const viewport = size.width <= 600 ? 'mobile' : 'desktop';
  const theme = await session.page.evaluate(() => document.documentElement.dataset.theme || 'unknown');
  const actions = await session.page.locator('button,a,input,select,textarea,[role="button"]').evaluateAll((nodes) => nodes
    .filter((node) => { const rect = node.getBoundingClientRect(); return rect.width > 0 && rect.height > 0 && getComputedStyle(node).visibility !== 'hidden'; })
    .map((node, index) => ({
      index,
      tag: node.tagName.toLowerCase(),
      role: node.getAttribute('role') || undefined,
      name: (node.getAttribute('aria-label') || node.getAttribute('title') || node.innerText || node.getAttribute('placeholder') || node.getAttribute('name') || '').trim().replace(/\s+/g, ' ').slice(0, 160),
      disabled: node.matches(':disabled') || node.getAttribute('aria-disabled') === 'true',
    })));
  return actions.map((action) => {
    const identified = { routeId: route.id, locale: session.locale, viewport, theme, ...action, name: sanitizeActionName(action.name) };
    const key = actionKey(identified);
    const tested = runs.some((run) => run.routeId === route.id && run.locale === session.locale && run.viewport === viewport && run.theme === theme && run.events.some((event) => sanitizeActionName(event.name).trim().toLocaleLowerCase() === identified.name.trim().toLocaleLowerCase() && (event.role || '').toLowerCase() === (action.role || action.tag).toLowerCase()));
    return { ...identified, key, observedStatus: tested ? 'tested_live' : 'visual_only', review: actionReviews.get(key) ?? null };
  });
}

async function handle(request, response) {
  if (!localRequest(request, response)) return;
  const url = new URL(request.url, `http://${request.headers.host}`);
  try {
    if (request.method === 'GET' && url.pathname === '/') {
      reply(response, 200, await readFile(path.join(here, 'hub.html'), 'utf8'), 'text/html; charset=utf-8');
    } else if (request.method === 'GET' && url.pathname === '/api/routes') {
      reply(response, 200, { routes, apiRoutes, passes: ['pass_1_commercial', 'pass_2_operations', 'pass_3_entry_other'] });
    } else if (request.method === 'GET' && url.pathname === '/api/scoring') {
      reply(response, 200, { screen: SCREEN_SCORECARD, workflow: WORKFLOW_SCORECARD, severities: ISSUE_SEVERITIES });
    } else if (request.method === 'GET' && url.pathname === '/api/sessions') {
      reply(response, 200, [...sessions.values()].map(sessionSummary));
    } else if (request.method === 'POST' && url.pathname === '/api/sessions') {
      const input = await body(request);
      if (!roles.includes(input.persona)) throw new Error('Select a supported persona.');
      const locale = input.locale === 'ar' ? 'ar' : 'en';
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      const blockedWrites = [];
      await context.route('**/*', async (routeRequest) => {
        const appRequest = routeRequest.request();
        const requestUrl = new URL(appRequest.url());
        const isClerk = isClerkAuthOrigin(requestUrl.origin, configuredAuthOrigin);
        const isAllowedOrigin = isAllowedBrowserOrigin(requestUrl.origin, { appOrigin: base.origin, authOrigin: configuredAuthOrigin, resourceOrigins: allowedResourceOrigins });
        const method = appRequest.method().toUpperCase();
        if (!isAllowedOrigin) {
          if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) blockedWrites.push({ at: new Date().toISOString(), method, source: 'external_service' });
          await routeRequest.abort('blockedbyclient');
          return;
        }
        if (appRequest.isNavigationRequest() && appRequest.resourceType() === 'document' && requestUrl.origin !== base.origin && !isClerk) {
          await routeRequest.abort('blockedbyclient');
          return;
        }
        if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !isClerk) {
          blockedWrites.push({ at: new Date().toISOString(), method, source: requestUrl.origin === base.origin ? 'app' : 'external_service' });
          await routeRequest.abort('blockedbyclient');
          return;
        }
        await routeRequest.continue();
      });
      const page = await context.newPage();
      const session = {
        id: crypto.randomUUID(), persona: input.persona, locale, context, page,
        personaConfirmed: input.persona === 'public', syntheticAttested: false,
        currentRouteId: null, recording: null, blockedWrites,
      };
      await page.exposeFunction('__reviewRecordAction', async (event) => {
        const active = session.recording;
        if (!active) return;
        const safeName = sanitizeActionName(event.name);
        const current = new URL(session.page.url());
        current.search = '';
        current.hash = '';
        active.events.push({ at: new Date().toISOString(), type: String(event.type).slice(0, 30), role: String(event.role ?? '').slice(0, 30), name: safeName, path: current.pathname.replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '[id]') });
        if (active.screenshots.length < 40) active.screenshots.push(await session.page.screenshot({ fullPage: false, animations: 'disabled', mask: [session.page.locator('input'), session.page.locator('textarea')], maskColor: '#25314a' }));
      });
      await context.addInitScript(() => {
        const record = (event, type) => {
          if (!window.__reviewRecorderActive) return;
          const target = type === 'submit' && event.target instanceof HTMLFormElement
            ? event.target
            : event.target instanceof Element ? event.target.closest('button,a,input,select,textarea,[role="button"]') : null;
          if (!target) return;
          const role = target.getAttribute('role') || target.tagName.toLowerCase();
          const name = target.getAttribute('aria-label') || target.getAttribute('title') || target.textContent || target.getAttribute('placeholder') || target.getAttribute('name') || '';
          setTimeout(() => window.__reviewRecordAction?.({ type, role, name }), 180);
        };
        document.addEventListener('click', (event) => record(event, 'activate'), true);
        document.addEventListener('submit', (event) => record(event, 'submit'), true);
        document.addEventListener('change', (event) => record(event, 'change'), true);
      });
      const startPath = input.persona === 'public' ? `/${locale}` : `/${locale}/sign-in`;
      try {
        await page.goto(new URL(startPath, base).href, { waitUntil: 'domcontentloaded' });
      } catch (error) {
        await context.close();
        throw new Error(`Could not open the target app in this isolated context: ${error instanceof Error ? error.message : 'navigation failed'}`);
      }
      sessions.set(session.id, session);
      await page.bringToFront();
      reply(response, 201, sessionSummary(session));
    } else if (request.method === 'POST' && url.pathname === '/api/session/confirm') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      if (session.persona !== 'public' && input.personaConfirmed !== true) throw new Error('Confirm the visible signed-in account and role first.');
      session.personaConfirmed = input.personaConfirmed === true || session.persona === 'public';
      session.syntheticAttested = Boolean(input.syntheticAttested);
      session.roleVerificationBasis = session.personaConfirmed ? 'operator_visually_confirmed' : 'public_route';
      reply(response, 200, sessionSummary(session));
    } else if (request.method === 'POST' && url.pathname === '/api/focus') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      await session.page.bringToFront();
      reply(response, 200, sessionSummary(session));
    } else if (request.method === 'POST' && url.pathname === '/api/navigate') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      if (!session.personaConfirmed) throw new Error('Verify the visible signed-in role before navigating with this session.');
      const route = routes.find((entry) => entry.id === input.routeId);
      if (!route || route.classification !== 'reviewable_screen') throw new Error('Select a classified reviewable route from the discovered manifest.');
      await navigate(session, route, input.locale, input.discoveredHref);
      reply(response, 200, sessionSummary(session));
    } else if (request.method === 'GET' && url.pathname === '/api/links') {
      const session = sessionById(url.searchParams.get('sessionId'));
      const routeId = url.searchParams.get('routeId');
      reply(response, 200, await sameOriginVisibleLinks(session, routeId));
    } else if (request.method === 'GET' && url.pathname === '/api/actions') {
      const session = sessionById(url.searchParams.get('sessionId'));
      reply(response, 200, await visibleActions(session));
    } else if (request.method === 'POST' && url.pathname === '/api/action-review') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      const actions = await visibleActions(session);
      const action = actions.find((entry) => entry.key === input.actionKey);
      if (!action) throw new Error('Refresh the current action inventory and select a visible action.');
      if (!ACTION_REVIEW_STATUSES.includes(input.status)) throw new Error('Choose visual-only, an existing-check reference, or not safely exercised.');
      const review = {
        status: input.status,
        checkReference: String(input.checkReference ?? '').trim().slice(0, 300),
        reviewerNote: String(input.reviewerNote ?? '').trim().slice(0, 1000),
        basis: 'operator_marked_in_review_hub',
        updatedAt: new Date().toISOString(),
      };
      if (review.status === 'covered_by_existing_verified_check' && !review.checkReference) throw new Error('Add the reference to the existing check. The hub does not re-run it.');
      if (review.status === 'not_safely_exercised' && !review.reviewerNote) throw new Error('Explain why this action was not safely exercised.');
      actionReviews.set(action.key, review);
      reply(response, 201, { key: action.key, review });
    } else if (request.method === 'POST' && url.pathname === '/api/viewport') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      const width = input.viewport === 'mobile' ? 360 : 1440;
      const height = input.viewport === 'mobile' ? 844 : 900;
      await session.page.setViewportSize({ width, height });
      reply(response, 200, sessionSummary(session));
    } else if (request.method === 'POST' && url.pathname === '/api/theme') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      const desired = input.theme === 'dark' ? 'dark' : 'light';
      const button = session.page.getByRole('button', { name: /Light mode|Dark mode|الوضع الفاتح|الوضع الداكن/ }).first();
      if (await button.count() === 0) throw new Error('The current screen has no real app theme toggle. Open the app Appearance controls and retry.');
      const name = (await button.getAttribute('aria-label')) ?? '';
      const needsToggle = desired === 'light' ? /Light mode|الوضع الفاتح/.test(name) : /Dark mode|الوضع الداكن/.test(name);
      if (needsToggle) await button.click();
      await session.page.waitForTimeout(250);
      reply(response, 200, { ...sessionSummary(session), requestedTheme: desired });
    } else if (request.method === 'POST' && url.pathname === '/api/workflow/start') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      if (!session.personaConfirmed) throw new Error('Confirm the signed-in persona first.');
      const route = routes.find((entry) => entry.id === session.currentRouteId);
      const workflow = route?.workflows.find((item) => item.id === input.workflowId);
      if (!workflow) throw new Error('Choose a declared workflow associated with the current route.');
      if (session.recording) throw new Error('Stop the current recording before starting another.');
      const size = session.page.viewportSize();
      const theme = await session.page.evaluate(() => document.documentElement.dataset.theme || 'unknown');
      session.recording = { workflowId: workflow.id, routeId: route.id, locale: session.locale, viewport: size.width <= 600 ? 'mobile' : 'desktop', theme, startedAt: new Date().toISOString(), blockedWritesAtStart: session.blockedWrites.length, events: [], screenshots: [] };
      await session.page.evaluate(() => { window.__reviewRecorderActive = true; });
      reply(response, 200, { workflowId: workflow.id, routeId: route.id });
    } else if (request.method === 'POST' && url.pathname === '/api/workflow/stop') {
      const input = await body(request);
      const session = sessionById(input.sessionId);
      const recording = session.recording;
      if (!recording) throw new Error('No workflow recording is active.');
      await session.page.waitForTimeout(220);
      const requestedOutcome = ['exercised_passed', 'exercised_failed', 'visual_only'].includes(input.outcome) ? input.outcome : 'visual_only';
      if (requestedOutcome !== 'visual_only' && recording.events.length === 0) throw new Error('Record at least one live interaction before reporting a passed or failed workflow.');
      if (requestedOutcome !== 'visual_only' && !String(input.notes ?? '').trim()) throw new Error('Describe the observed result before reporting a passed or failed workflow.');
      recording.stoppedAt = new Date().toISOString();
      recording.notes = String(input.notes ?? '').slice(0, 3000);
      recording.blockedWriteCount = session.blockedWrites.length - recording.blockedWritesAtStart;
      recording.outcomeReason = recording.blockedWriteCount > 0 ? 'review_hub_blocked_mutating_requests' : 'operator_observed_during_live_session';
      recording.reportedOutcome = recording.blockedWriteCount > 0 && requestedOutcome === 'exercised_passed' ? 'exercised_failed' : requestedOutcome;
      await session.page.evaluate(() => { window.__reviewRecorderActive = false; }).catch(() => {});
      recording.finalScreenshot = await session.page.screenshot({ fullPage: false, animations: 'disabled', mask: [session.page.locator('input'), session.page.locator('textarea')], maskColor: '#25314a' });
      const finalUrl = new URL(session.page.url());
      finalUrl.search = '';
      finalUrl.hash = '';
      recording.finalUrl = finalUrl.origin + finalUrl.pathname.replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '[id]');
      runs.push(recording);
      session.recording = null;
      reply(response, 200, { workflowId: recording.workflowId, actionCount: recording.events.length, outcome: recording.reportedOutcome, blockedWriteCount: recording.blockedWriteCount, outcomeReason: recording.outcomeReason });
    } else if (request.method === 'POST' && url.pathname === '/api/score') {
      const input = await body(request);
      const route = routes.find((entry) => entry.id === input.routeId);
      if (!route || route.classification !== 'reviewable_screen') throw new Error('Select a classified reviewable route before scoring.');
      const isWorkflow = input.scope === 'workflow';
      if (isWorkflow && !route.workflows.some((workflow) => workflow.id === input.workflowId)) throw new Error('Select a declared workflow for this route.');
      if (!isWorkflow && input.scope !== 'screen') throw new Error('Select screen or workflow scoring.');
      const card = isWorkflow ? WORKFLOW_SCORECARD : SCREEN_SCORECARD;
      const result = validateScore(card, input.values);
      if (!result.ok) throw new Error(result.error);
      const score = {
        scope: input.scope,
        routeId: route.id,
        workflowId: isWorkflow ? input.workflowId : null,
        values: result.values,
        total: result.total,
        reviewerJudgment: String(input.reviewerJudgment ?? '').slice(0, 2000),
        scoredAt: new Date().toISOString(),
      };
      scores.set(`${score.scope}:${score.routeId}:${score.workflowId ?? ''}`, score);
      reply(response, 201, score);
    } else if (request.method === 'POST' && url.pathname === '/api/issues') {
      const input = await body(request);
      const route = input.routeId ? routes.find((entry) => entry.id === input.routeId) : null;
      if (input.routeId && (!route || route.classification !== 'reviewable_screen')) throw new Error('Select a classified reviewable route for this issue.');
      if (!ISSUE_SEVERITIES.some((entry) => entry.id === input.severity)) throw new Error('Select a supported issue severity.');
      if (input.workflowId && !route?.workflows.some((workflow) => workflow.id === input.workflowId)) throw new Error('Select a workflow declared for the chosen route.');
      if (!['low', 'moderate', 'high', 'critical'].includes(input.taskImpact)) throw new Error('Select the task impact.');
      if (!['low', 'moderate', 'high', 'critical'].includes(input.userRisk)) throw new Error('Select the user risk.');
      if (!['single_screen', 'multiple_screens', 'systemic'].includes(input.recurrence)) throw new Error('Select the issue recurrence.');
      const issue = {
        id: `REV-${String(issues.length + 1).padStart(3, '0')}`,
        severity: input.severity,
        taskImpact: input.taskImpact,
        userRisk: input.userRisk,
        recurrence: input.recurrence,
        routeId: route?.id ?? null,
        routePath: route?.path ?? 'app-wide',
        workflowId: input.workflowId ? String(input.workflowId).slice(0, 100) : null,
        observedEvidence: String(input.observedEvidence ?? '').trim().slice(0, 2000),
        reviewerJudgment: String(input.reviewerJudgment ?? '').trim().slice(0, 2000),
        proposedFix: String(input.proposedFix ?? '').trim().slice(0, 2000),
        createdAt: new Date().toISOString(),
      };
      if (!issue.observedEvidence || !issue.reviewerJudgment || !issue.proposedFix) throw new Error('Enter observed evidence, reviewer judgment, and proposed fix separately.');
      issues.push(issue);
      reply(response, 201, issue);
    } else if (request.method === 'POST' && url.pathname === '/api/export') {
      const input = await body(request);
      const pass = input.pass;
      if (!['pass_1_commercial', 'pass_2_operations', 'pass_3_entry_other', 'all'].includes(pass)) throw new Error('Select a supported audit pass.');
      const targetRoutes = routes.filter((route) => route.classification === 'reviewable_screen' && (pass === 'all' || route.auditPass === pass));
      const uncoveredRoutes = routes.filter((route) => route.classification === 'uncovered_route');
      const usedPersonas = [...new Set(targetRoutes.map((route) => route.portal))];
      const active = [...sessions.values()].filter((session) => usedPersonas.includes(session.persona) && session.personaConfirmed);
      const missing = usedPersonas.filter((persona) => !active.some((session) => session.persona === persona));
      if (missing.length) throw new Error(`Create and confirm sessions for: ${missing.join(', ')}.`);
      if (active.some((session) => !session.syntheticAttested)) throw new Error('Before export, attest in the Hub that each selected account and visible record is synthetic. The bundle will label this as operator attestation, not backend verification.');
      const { exportBundle } = await import('./export-bundle.mjs');
      const routeIds = new Set(targetRoutes.map((route) => route.id));
      const result = await exportBundle({
        base,
        routes: targetRoutes,
        allRoutes: routes,
        uncoveredRoutes,
        apiRoutes,
        sessions: active,
        runs: runs.filter((run) => routeIds.has(run.routeId)),
        scores: [...scores.values()].filter((score) => routeIds.has(score.routeId)),
        issues: issues.filter((issue) => !issue.routeId || routeIds.has(issue.routeId)),
        actionReviews,
        pass,
      });
      reply(response, 201, result);
    } else if (request.method === 'POST' && url.pathname === '/api/close') {
      for (const session of sessions.values()) await session.context.close();
      sessions.clear();
      runs.length = 0;
      scores.clear();
      issues.length = 0;
      actionReviews.clear();
      reply(response, 200, { closed: true, reviewMemoryCleared: true });
    } else reply(response, 404, { error: 'Not found.' });
  } catch (error) {
    reply(response, 400, { error: error instanceof Error ? error.message : 'Review Hub request failed.' });
  }
}

browser = await chromium.launch({ headless });
server = createServer((request, response) => { void handle(request, response); });
server.listen(hubPort, '127.0.0.1', () => {
  console.log(`AcademyOS Review Hub: http://127.0.0.1:${hubPort}`);
  console.log(`App target: ${base.origin} (production origins are blocked)`);
  console.log('Role sessions use separate in-memory browser contexts and normal Clerk sign-in.');
});

async function stop() {
  for (const session of sessions.values()) await session.context.close().catch(() => {});
  await browser?.close().catch(() => {});
  server?.close();
  process.exit(0);
}
process.on('SIGINT', () => { void stop(); });
process.on('SIGTERM', () => { void stop(); });

