import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routeUrl } from './review-manifest.mjs';
import { ISSUE_SEVERITIES, SCREEN_SCORECARD, WORKFLOW_SCORECARD } from './scorecards.mjs';
import { actionKey, sanitizeActionName } from './actions.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bundleRoot = path.join(repo, 'design/app-experience-review/bundles');
const locales = ['en', 'ar'];
const viewports = [{ id: 'desktop', width: 1440, height: 900 }, { id: 'mobile', width: 360, height: 844 }];
const themes = ['light', 'dark'];

function slug(value) {
  return value.replace(/^\/+|\/+$/g, '').replace(/[{}\[\]]/g, '').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'root';
}

export function cleanHtml(html) {
  return html
    .replace(/<!--([\s\S]*?)-->/g, '')
    .replace(/<(script|style|iframe|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<input\b[^>]*>/gi, (tag) => {
      if (/\btype\s*=\s*["']?hidden\b/i.test(tag)) return '';
      return tag.replace(/\s(value|data-token|data-secret|data-authorization)=("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    })
    .replace(/<textarea\b([^>]*)>[\s\S]*?<\/textarea>/gi, '<textarea$1></textarea>')
    .replace(/\s(value|content|data-token|data-secret|data-authorization)=("[^"]*"|'[^']*')/gi, (attribute, name) => /^(?:content)$/i.test(name) ? '' : ` ${name}="[redacted]"`)
    .replace(/\s(href|src)=("|')([^"']*)(\2)/gi, (attribute, name, quote, value) => {
      if (/^(?:data:|javascript:)/i.test(value) || /token|secret|invite|proof|signature/i.test(value)) return ` ${name}=${quote}[redacted]${quote}`;
      const safePath = value.split('?')[0].replace(/\/[a-f0-9]{8}-[a-f0-9-]{27,}(?=\/|$)/gi, '/[redacted-id]').replace(/\/[A-Za-z0-9_-]{40,}(?=\/|$)/g, '/[redacted-id]');
      return ` ${name}=${quote}${safePath}${quote}`;
    })
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .replace(/\b(?:\+?\d[\d ()-]{7,}\d)\b/g, '[redacted-number]')
    .replace(/\b[a-f0-9]{8}-[a-f0-9-]{27,}\b/gi, '[redacted-id]')
    .replace(/\b(?:Bearer\s+)?(?:sk|pk)_(?:live|test)_[A-Za-z0-9_-]+\b/gi, '[redacted-key]')
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g, '[redacted-token]')
    .replace(/\b[A-Za-z0-9_-]{48,}\b/g, '[redacted-long-token]');
}

export function scrubText(value) {
  return String(value ?? '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\b(?:\+?\d[\d ()-]{7,}\d)\b/g, '[redacted-number]')
    .replace(/\b[a-f0-9]{8}-[a-f0-9-]{27,}\b/gi, '[redacted-id]')
    .replace(/\b(?:Bearer\s+)?(?:sk|pk)_(?:live|test)_[A-Za-z0-9_-]+\b/gi, '[redacted-key]')
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g, '[redacted-token]')
    .replace(/((?:token|secret|cookie|authorization|signature)\s*[:=]\s*)[^\s,;]+/gi, '$1[redacted]');
}

export async function verifyCommitBinding({ base, expectedSha, statusOutput, fetchImpl = fetch }) {
  if (String(statusOutput ?? '').trim()) throw new Error('Commit or clear all worktree changes before exporting a commit-tied review bundle.');
  if (!/^[a-f0-9]{40}$/i.test(expectedSha ?? '')) throw new Error('The local Git commit could not be verified.');
  let response;
  try {
    response = await fetchImpl(new URL('/api/build-info', base), {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error('Could not verify the running app commit through /api/build-info.');
  }
  if (!response.ok) throw new Error('The running app does not expose a verified commit SHA; rebuild it from a clean worktree before exporting.');
  let payload;
  try { payload = await response.json(); }
  catch { throw new Error('The running app returned invalid commit metadata.'); }
  if (typeof payload?.commit_sha !== 'string' || payload.commit_sha.toLowerCase() !== expectedSha.toLowerCase()) {
    throw new Error('The running app commit does not match the clean local Git commit.');
  }
  return { commitSha: expectedSha.toLowerCase(), worktreeClean: true, runningAppVerified: true };
}

export function themeVariantForCapture(requestedTheme, themeResult) {
  const observedTheme = themeResult?.observed || 'unknown';
  return {
    observedTheme,
    capture: Boolean(themeResult?.applied || (observedTheme === 'unknown' && requestedTheme === 'light')),
  };
}

export function routeCoverageSummary({ allRoutes, selectedRoutes, apiRoutes, uncoveredRoutes }) {
  return {
    discovered: allRoutes.length,
    mapped: allRoutes.filter((route) => route.classification === 'reviewable_screen').length,
    selected_for_pass: selectedRoutes.length,
    uncovered_count: uncoveredRoutes.length,
    uncovered_routes: uncoveredRoutes.map(({ id, path: routePath, pageFile }) => ({ id, path: routePath, page_file: pageFile })),
    excluded_endpoints: apiRoutes,
  };
}

function routePattern(template) {
  const escaped = template.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{[^}]+\\\}/g, '[^/]+');
  return new RegExp(`^${escaped}/?$`);
}

async function visibleLinks(session, route) {
  const anchors = await session.page.locator('a[href]').evaluateAll((nodes) => nodes.map((node) => ({ href: node.href, text: (node.innerText || node.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 100) })));
  const matcher = routePattern(routeUrl(route.path, session.locale));
  return anchors.filter(({ href }) => {
    try { return new URL(href).origin === session.page.url().split('/').slice(0, 3).join('/') && matcher.test(new URL(href).pathname); }
    catch { return false; }
  });
}

async function setAppTheme(page, desired) {
  const current = await page.evaluate(() => document.documentElement.dataset.theme || null);
  if (!current) return { applied: false, observed: null };
  if (current === desired) return { applied: true, observed: current };
  const toggle = page.getByRole('button', { name: /Light mode|Dark mode|الوضع الفاتح|الوضع الداكن/ }).first();
  if (!(await toggle.count())) return { applied: false, observed: current };
  await toggle.click();
  await page.waitForTimeout(150);
  const observed = await page.evaluate(() => document.documentElement.dataset.theme || null);
  return { applied: observed === desired, observed };
}

export async function exportBundle({ base, routes, allRoutes = routes, uncoveredRoutes = [], apiRoutes = [], sessions, runs, scores = [], issues = [], actionReviews = new Map(), pass }) {
  const gitSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim();
  const gitStatus = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' });
  const sourceRevision = await verifyCommitBinding({ base, expectedSha: gitSha, statusOutput: gitStatus });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z').slice(0, 13);
  const folder = `review-bundle-${stamp}-${gitSha.slice(0, 8)}`;
  const output = path.join(bundleRoot, folder);
  await mkdir(path.join(output, 'screenshots'), { recursive: true });
  await mkdir(path.join(output, 'DOM_SUMMARY'), { recursive: true });
  await mkdir(path.join(output, 'workflow-evidence'), { recursive: true });

  const byPersona = new Map(sessions.map((session) => [session.persona, session]));
  const workflowEntries = routes.flatMap((route) => route.workflows.map((workflow) => ({
    key: `${route.id}:${workflow.id}`,
    routeId: route.id,
    path: route.path,
    portal: route.portal,
    workflow,
  })));
  const actionInventory = [];
  const routeCaptures = [];
  const skippedRoutes = [];
  const themeCoverage = [];
  let captureVariantsAttempted = 0;
  let captureCount = 0;

  for (const route of routes) {
    const session = byPersona.get(route.portal);
    if (!session) { skippedRoutes.push({ routeId: route.id, path: route.path, reason: `no confirmed ${route.portal} session` }); continue; }
    const discovered = await visibleLinks(session, route);
    const isDynamic = /\{[^}]+\}/.test(route.path);
    if (isDynamic && !discovered.length) {
      skippedRoutes.push({ routeId: route.id, path: route.path, reason: 'no matching same-origin link discovered in this signed-in persona context' });
      continue;
    }
    const targetPaths = isDynamic ? [...new Set(discovered.map((link) => link.href))] : [new URL(routeUrl(route.path, 'en'), base).href];
    for (const href of targetPaths) {
      if (/[?&](?:token|secret|invite|proof|signature|code)=/i.test(href)) {
        skippedRoutes.push({ routeId: route.id, path: route.path, reason: 'link contains a sensitive query parameter and was not captured' });
        continue;
      }
      for (const locale of locales) {
        const localeUrl = new URL(href);
        localeUrl.pathname = localeUrl.pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${locale}`);
        localeUrl.search = '';
        localeUrl.hash = '';
        session.locale = locale;
        let navigationError = null;
        await session.page.goto(localeUrl.href, { waitUntil: 'domcontentloaded' }).catch((error) => { navigationError = error; });
        if (navigationError) {
          skippedRoutes.push({ routeId: route.id, path: route.path, reason: `navigation failed: ${scrubText(navigationError.message).slice(0, 180)}` });
          continue;
        }
        const pageErrors = [];
        const onPageError = (error) => pageErrors.push(String(error.message).slice(0, 300));
        session.page.on('pageerror', onPageError);
        for (const viewport of viewports) {
          await session.page.setViewportSize({ width: viewport.width, height: viewport.height });
          for (const theme of themes) {
            captureVariantsAttempted++;
            const themeResult = await setAppTheme(session.page, theme);
            const themeVariant = themeVariantForCapture(theme, themeResult);
            const observedTheme = themeVariant.observedTheme;
            themeCoverage.push({ routeId: route.id, locale, viewport: viewport.id, requested: theme, ...themeResult });
            if (!themeVariant.capture) {
              skippedRoutes.push({ routeId: route.id, path: route.path, reason: `requested ${theme} theme unavailable; observed ${observedTheme}; variant not captured` });
              continue;
            }
            const observedDirection = await session.page.locator('html').getAttribute('dir').catch(() => null);
            const observedLang = await session.page.locator('html').getAttribute('lang').catch(() => null);
            const actualPath = new URL(session.page.url()).pathname;
            const instance = isDynamic ? `record-${createHash('sha256').update(new URL(href).pathname).digest('hex').slice(0, 10)}` : 'default';
            const fileName = `${slug(route.path)}_${instance}_${locale}_${viewport.id}_${observedTheme}.png`;
            const domName = `${slug(route.path)}_${instance}_${locale}_${viewport.id}_${observedTheme}.html`;
            const screenPath = path.join(output, 'screenshots', route.portal, fileName);
            const domPath = path.join(output, 'DOM_SUMMARY', route.portal, domName);
            await mkdir(path.dirname(screenPath), { recursive: true });
            await mkdir(path.dirname(domPath), { recursive: true });
            if (new URL(session.page.url()).origin === base.origin && routePattern(routeUrl(route.path, locale)).test(actualPath)) {
              await session.page.screenshot({ path: screenPath, fullPage: true, animations: 'disabled', mask: [session.page.locator('input'), session.page.locator('textarea')], maskColor: '#25314a' });
              const bodyHtml = await session.page.locator('body').evaluate((node) => node.outerHTML).catch(() => '');
              await writeFile(domPath, `<!doctype html><html lang="${observedLang ?? locale}" dir="${observedDirection ?? (locale === 'ar' ? 'rtl' : 'ltr')}"><body>${cleanHtml(bodyHtml)}</body></html>`);
              const inventory = await session.page.locator('button,a,input,select,textarea,[role="button"]').evaluateAll((nodes) => nodes
                .filter((node) => { const rect = node.getBoundingClientRect(); return rect.width > 0 && rect.height > 0 && getComputedStyle(node).visibility !== 'hidden'; })
                .map((node, index) => ({
                  index,
                  tag: node.tagName.toLowerCase(), role: node.getAttribute('role') || undefined,
                  name: (node.getAttribute('aria-label') || node.getAttribute('title') || node.innerText || node.getAttribute('placeholder') || node.getAttribute('name') || '').trim().replace(/\s+/g, ' ').slice(0, 160),
                  disabled: node.matches(':disabled') || node.getAttribute('aria-disabled') === 'true',
                }))).catch(() => []);
              actionInventory.push(...inventory.map((action) => {
                const actionName = sanitizeActionName(action.name).trim().toLocaleLowerCase();
                const tested = runs.some((run) => run.routeId === route.id && run.locale === locale && run.viewport === viewport.id && run.theme === observedTheme && run.events.some((event) => sanitizeActionName(event.name).trim().toLocaleLowerCase() === actionName && (event.role || '').toLowerCase() === (action.role || action.tag).toLowerCase()));
                const keyParts = { routeId: route.id, locale, viewport: viewport.id, theme: observedTheme, ...action };
                const key = actionKey(keyParts);
                const review = actionReviews.get(key);
                return { routeId: route.id, path: route.path, locale, viewport: viewport.id, theme: observedTheme, themeRequested: theme, ...action, actionKey: key, name: scrubText(action.name), reviewStatus: review?.status ?? (tested ? 'tested_live' : 'visual_only'), reviewBasis: review?.basis ?? (tested ? 'interaction_recorder' : 'capture_only'), reviewReference: scrubText(review?.checkReference ?? ''), reviewerNote: scrubText(review?.reviewerNote ?? '') };
              }));
              const localeApplied = typeof observedLang === 'string' && observedLang.toLowerCase().startsWith(locale) && observedDirection === (locale === 'ar' ? 'rtl' : 'ltr');
              routeCaptures.push({ routeId: route.id, path: route.path, portal: route.portal, auditPass: route.auditPass, locale, localeApplied, viewport: viewport.id, theme: observedTheme, themeRequested: theme, themeApplied: themeResult.applied, themeObserved: themeResult.observed, lang: observedLang, dir: observedDirection, screenshot: path.relative(output, screenPath), dom: path.relative(output, domPath), pageErrors: pageErrors.map(scrubText) });
              captureCount++;
            } else skippedRoutes.push({ routeId: route.id, path: route.path, reason: 'redirected or denied by real app guard; no screen snapshot emitted' });
          }
        }
        session.page.off('pageerror', onPageError);
      }
    }
  }

  const outcomes = new Map(runs.map((run) => [`${run.routeId}:${run.workflowId}`, run]));
  const interactionLog = workflowEntries.map(({ routeId, path: routePath, workflow }) => {
    const run = outcomes.get(`${routeId}:${workflow.id}`);
    return {
      route_id: routeId,
      route_path: routePath,
      workflow_id: workflow.id,
      label: workflow.label,
      locale: run?.locale ?? null,
      viewport: run?.viewport ?? null,
      theme: run?.theme ?? null,
      status: run?.reportedOutcome ?? 'visual_only',
      outcome_basis: run ? (run.outcomeReason ?? 'operator_observed_during_live_session') : 'route_capture_only',
      action_count: run?.events.length ?? 0,
      blocked_write_count: run?.blockedWriteCount ?? 0,
      outcome_reason: run?.outcomeReason ?? null,
      action_events: (run?.events ?? []).map((event) => ({ ...event, path: routePath })),
      notes: scrubText(run?.notes ?? 'No live interaction was recorded for this workflow.'),
    };
  });
  const safeScores = scores.map((score) => ({ ...score, reviewerJudgment: scrubText(score.reviewerJudgment) }));
  const screenScores = routes.map((route) => safeScores.find((score) => score.scope === 'screen' && score.routeId === route.id));
  const workflowScores = interactionLog.map((item) => safeScores.find((score) => score.scope === 'workflow' && score.routeId === item.route_id && score.workflowId === item.workflow_id));
  const normalizedIssues = issues.map((issue) => ({ ...issue, workflowId: issue.workflowId ? scrubText(issue.workflowId) : null, observedEvidence: scrubText(issue.observedEvidence), reviewerJudgment: scrubText(issue.reviewerJudgment), proposedFix: scrubText(issue.proposedFix) }));
  const severityRank = new Map(ISSUE_SEVERITIES.map((severity, index) => [severity.id, index]));
  const scaleRank = { low: 0, moderate: 1, high: 2, critical: 3 };
  const recurrenceRank = { single_screen: 0, multiple_screens: 1, systemic: 2 };
  const priorityOrder = (a, b) => severityRank.get(a.severity) - severityRank.get(b.severity)
    || (scaleRank[b.userRisk] ?? 0) - (scaleRank[a.userRisk] ?? 0)
    || (scaleRank[b.taskImpact] ?? 0) - (scaleRank[a.taskImpact] ?? 0)
    || (recurrenceRank[b.recurrence] ?? 0) - (recurrenceRank[a.recurrence] ?? 0);
  normalizedIssues.sort(priorityOrder);
  const criticalIssues = normalizedIssues.filter((issue) => issue.severity === 'S0' || issue.severity === 'S1');
  const actionCounts = {
    discovered_variant_entries: actionInventory.length,
    distinct_controls: new Set(actionInventory.map((action) => `${action.routeId}:${action.tag}:${action.role ?? ''}:${action.name}`)).size,
    tested_live_entries: actionInventory.filter((action) => action.reviewStatus === 'tested_live').length,
    visual_only_entries: actionInventory.filter((action) => action.reviewStatus === 'visual_only').length,
    covered_by_existing_verified_check_entries: actionInventory.filter((action) => action.reviewStatus === 'covered_by_existing_verified_check').length,
    not_safely_exercised_entries: actionInventory.filter((action) => action.reviewStatus === 'not_safely_exercised').length,
    exercised: new Set(runs.flatMap((run) => run.events.map((event) => `${event.role}:${event.name}`))).size,
    workflow_results_do_not_imply_every_action_was_exercised: true,
  };
  const routeCoverage = routeCoverageSummary({ allRoutes, selectedRoutes: routes, apiRoutes, uncoveredRoutes });
  const metadata = {
    snapshot_type: 'dated_capture_of_live_app',
    captured_at: new Date().toISOString(),
    git_sha: gitSha,
    source_revision_verified: sourceRevision.runningAppVerified,
    worktree_clean: sourceRevision.worktreeClean,
    base_origin: base.origin,
    pass,
    synthetic_status: 'operator_attested_not_backend_verified',
    session_personas: sessions.map((session) => session.persona),
    route_coverage: {
      ...routeCoverage,
      capture_variants_attempted: captureVariantsAttempted,
      captured_route_variants: routeCaptures.length,
      skipped_routes: skippedRoutes,
    },
    workflow_coverage: {
      exercised_passed: interactionLog.filter((item) => item.status === 'exercised_passed').length,
      exercised_failed: interactionLog.filter((item) => item.status === 'exercised_failed').length,
      visual_only: interactionLog.filter((item) => item.status === 'visual_only').length,
      blocked_write_attempts_during_recordings: interactionLog.reduce((sum, item) => sum + item.blocked_write_count, 0),
      total_declared: interactionLog.length,
    },
    interaction_log: interactionLog,
    action_inventory: actionCounts,
    scorecard_definitions: { screen: SCREEN_SCORECARD, workflow: WORKFLOW_SCORECARD },
    screen_scores: routes.map((route, index) => screenScores[index] ? ({ ...screenScores[index], route_path: route.path, status: 'scored' }) : ({ route_id: route.id, route_path: route.path, score: null, status: 'not_scored' })),
    workflow_scores: interactionLog.map((item, index) => workflowScores[index] ? ({ ...workflowScores[index], route_path: item.route_path, status: item.status }) : ({ route_id: item.route_id, workflow_id: item.workflow_id, score: null, status: item.status })),
    issue_count: normalizedIssues.length,
    critical_issue_count: criticalIssues.length,
    critical_issues: criticalIssues,
    write_policy: 'All non-Clerk mutating browser requests are blocked by the local review hub. A passed outcome is downgraded to exercised_failed if a write was blocked during that recording.',
    visual_variant_coverage: themeCoverage,
    export_hygiene: {
      scripts_styles_tokens_emails_phone_like_values_and_ids_redacted_from_dom: true,
      screenshots_may_contain_visible_content_and_require_human_review_before_external_sharing: true,
      raw_playwright_trace_exported: false,
    },
  };
  await writeFile(path.join(output, 'METADATA.json'), JSON.stringify(metadata, null, 2));
  await writeFile(path.join(output, 'APP_MAP.md'), makeAppMap({ routes, allRoutes, uncoveredRoutes, apiRoutes, routeCaptures, skippedRoutes, interactionLog, actionInventory, metadata, screenScores, workflowScores, normalizedIssues, criticalIssues }));
  await writeFile(path.join(output, 'SCORECARD.md'), makeScorecardGuide());
  await writeFile(path.join(output, 'ISSUE_LEDGER.md'), makeIssueLedger(normalizedIssues, criticalIssues));

  for (const run of runs) {
    const dir = path.join(output, 'workflow-evidence', slug(run.routeId), slug(run.workflowId));
    await mkdir(dir, { recursive: true });
    const screenshots = run.screenshots;
    for (let index = 0; index < screenshots.length; index++) {
      await writeFile(path.join(dir, `step-${String(index + 1).padStart(2, '0')}.png`), screenshots[index]);
    }
    if (run.finalScreenshot) await writeFile(path.join(dir, 'final.png'), run.finalScreenshot);
    await writeFile(path.join(dir, 'interaction.json'), JSON.stringify({
      route_id: run.routeId, route_path: routes.find((route) => route.id === run.routeId)?.path ?? 'unknown', workflow_id: run.workflowId, locale: run.locale, viewport: run.viewport, theme: run.theme, status: run.reportedOutcome,
      started_at: run.startedAt, stopped_at: run.stoppedAt, final_url: routes.find((route) => route.id === run.routeId)?.path ?? 'redacted',
      action_events: run.events.map((event) => ({ ...event, path: routes.find((route) => route.id === run.routeId)?.path ?? 'redacted' })), notes: scrubText(run.notes),
      blocked_write_count: run.blockedWriteCount ?? 0, outcome_reason: run.outcomeReason ?? 'operator_observed_during_live_session',
      status_is_operator_observation_not_automated_assertion: true,
    }, null, 2));
  }
  return { path: path.relative(repo, output), captures: captureCount, skipped: skippedRoutes.length, gitSha };
}

function md(value) {
  return scrubText(value).replaceAll('|', '\\|').replace(/[\r\n]+/g, ' ').trim();
}

function makeAppMap({ routes, allRoutes, uncoveredRoutes, apiRoutes, routeCaptures, skippedRoutes, interactionLog, actionInventory, metadata, screenScores, workflowScores, criticalIssues }) {
  const groups = ['platform_owner', 'academy_owner', 'trainer', 'guardian', 'public'];
  const lines = [
    '# AcademyOS live review bundle', '',
    `Dated snapshot: ${metadata.captured_at} · commit ${metadata.git_sha}`, '',
    'This bundle captures the live app. Each persona used its own normal-auth browser context.',
    'Synthetic status is operator-attested and was not backend-verified. Application writes were blocked by the hub.',
    'Review screenshots for visible personal data before sharing outside the local review.', '',
    `- Page templates discovered: ${allRoutes.length}; mapped: ${metadata.route_coverage.mapped}; uncovered: ${uncoveredRoutes.length}`,
    `- Route templates selected for this pass: ${routes.length}`,
    `- Visual variants captured: ${routeCaptures.length} / ${metadata.route_coverage.capture_variants_attempted} attempts`,
    `- Skipped routes or variants: ${skippedRoutes.length}`,
    `- Workflow checkpoints: ${interactionLog.length} declared; ${interactionLog.filter((item) => item.status !== 'visual_only').length} observed; ${interactionLog.filter((item) => item.status === 'visual_only').length} visual-only`,
    `- Blocked writes during recorded workflows: ${interactionLog.reduce((sum, item) => sum + item.blocked_write_count, 0)}`,
    `- Distinct visible controls: ${metadata.action_inventory.distinct_controls}; ${metadata.action_inventory.tested_live_entries} captured control-variant entries were activated during a recorded workflow.`,
    `- Critical issues: ${criticalIssues.length} (always shown below, regardless of score averages)`, '',
  ];

  lines.push('## Critical issues', '', '| ID | Severity | Task impact | User risk | Recurrence | Route / workflow | Observed evidence | Reviewer judgment | Proposed fix |', '|---|---|---|---|---|---|---|---|---|');
  if (criticalIssues.length) for (const issue of criticalIssues) lines.push(`| ${md(issue.id)} | ${md(issue.severity)} | ${md(issue.taskImpact)} | ${md(issue.userRisk)} | ${md(issue.recurrence)} | ${md(issue.routePath)} / ${md(issue.workflowId || 'screen')} | ${md(issue.observedEvidence)} | ${md(issue.reviewerJudgment)} | ${md(issue.proposedFix)} |`);
  else lines.push('| — | — | — | — | — | None logged yet | — | — | — |');

  lines.push('', '## Workflow evidence', '', '| Route | Workflow | Variant | Status | Actions observed | Writes blocked | Actual outcome / notes | Score |', '|---|---|---|---|---:|---:|---|---:|');
  for (const [index, item] of interactionLog.entries()) {
    const score = workflowScores[index];
    lines.push(`| ${md(item.route_path)} | ${md(item.label)} | ${md([item.locale, item.viewport, item.theme].filter(Boolean).join('/'))} | ${md(item.status)} | ${item.action_count} | ${item.blocked_write_count} | ${md(item.notes)} | ${score ? `${score.total}/100` : 'not scored'} |`);
  }

  lines.push('', '## Screen scorecards', '', '| Route | Score | Evidence variants | Scoring status |', '|---|---:|---:|---|');
  for (const [index, route] of routes.entries()) {
    const score = screenScores[index];
    lines.push(`| ${md(route.path)} | ${score ? `${score.total}/100` : '—'} | ${routeCaptures.filter((capture) => capture.routeId === route.id).length} | ${score ? 'reviewer-scored' : 'not-scored'} |`);
  }

  lines.push('', '## Route and portal coverage', '');
  for (const portal of groups) {
    const portalRoutes = routes.filter((route) => route.portal === portal);
    if (!portalRoutes.length) continue;
    lines.push(`### ${portal}`, '', '| Route template | Pass | Visual variants | Locale gaps | Theme gaps | Declared workflows |', '|---|---|---:|---:|---:|---|');
    for (const route of portalRoutes) {
      const captures = routeCaptures.filter((item) => item.routeId === route.id);
      const localeGaps = captures.filter((item) => !item.localeApplied).length;
      const themeGaps = captures.filter((item) => !item.themeApplied).length;
      lines.push(`| ${md(route.path)} | ${md(route.auditPass)} | ${captures.length} | ${localeGaps} | ${themeGaps} | ${md(route.workflows.map((workflow) => workflow.id).join(', ') || 'none declared')} |`);
    }
    lines.push('');
  }

  lines.push('## Uncovered page routes', '', '| Route template | Page file |', '|---|---|');
  if (uncoveredRoutes.length) {
    for (const route of uncoveredRoutes) lines.push(`| ${md(route.path)} | ${md(route.pageFile)} |`);
  } else lines.push('| — | None |');

  lines.push('## Captured visible actions', '', '| Route | Locale | Viewport | Theme | Control | Type | Disabled | Coverage status | Existing-check reference | Reviewer note / evidence basis |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const action of actionInventory) lines.push(`| ${md(action.path)} | ${action.locale} | ${action.viewport} | ${action.theme} | ${md(action.name || '(unnamed)')} | ${md(action.role || action.tag)} | ${action.disabled} | ${md(action.reviewStatus)} | ${md(action.reviewReference)} | ${md(action.reviewerNote || action.reviewBasis)} |`);
  lines.push('', 'Unactivated controls are `visual_only`; a live activation only records that the control was touched. The workflow outcome separately records the operator’s observed result.', '');
  lines.push('## Skipped routes or variants', '', '| Route template | Reason |', '|---|---|');
  if (skippedRoutes.length) for (const route of skippedRoutes) lines.push(`| ${md(route.path)} | ${md(route.reason)} |`);
  else lines.push('| — | None |');
  lines.push('', '## Excluded API and route handlers', '', '| Endpoint | Classification | Reason |', '|---|---|---|');
  for (const endpoint of apiRoutes) lines.push(`| ${md(endpoint.path)} | ${md(endpoint.classification)} | ${md(endpoint.reason)} |`);
  lines.push('', 'These handlers are listed separately from screens and are not represented by a screenshot score.', '', 'Score dimensions and severity definitions are in [SCORECARD.md](SCORECARD.md). Detailed issue notes are in [ISSUE_LEDGER.md](ISSUE_LEDGER.md).');
  return `${lines.join('\n')}\n`;
}

function makeScorecardGuide() {
  const format = (title, card) => [`## ${title}`, '', '| Dimension | Maximum |', '|---|---:|', ...card.map((dimension) => `| ${md(dimension.label)} | ${dimension.max} |`), ''];
  const lines = ['# Review scoring guide', '', 'Score only evidence a reviewer actually inspected. Add a separate reviewer judgment; do not treat screenshot presence or automated route discovery as a passing behavior result.', '', ...format('Screen score · 100 points', SCREEN_SCORECARD), ...format('Workflow score · 100 points', WORKFLOW_SCORECARD), '## Issue severity', '', '| Severity | Meaning |', '|---|---|', ...ISSUE_SEVERITIES.map((severity) => `| ${severity.id} · ${md(severity.label)} | ${md(severity.description)} |`), '', 'S0 and S1 issues are surfaced in the Critical issues section regardless of average screen or workflow scores.', ''];
  return lines.join('\n');
}

function makeIssueLedger(issues, criticalIssues) {
  const lines = [
    '# UI/UX issue ledger', '',
    `Critical and high impact issues: ${criticalIssues.length}. Findings are ordered by severity, user risk, task impact, and recurrence. They remain prominent independently of averages.`, '',
    '## Critical and high impact', '',
    '| ID | Severity | Task impact | User risk | Recurrence | Route / workflow | Observed evidence | Reviewer judgment | Proposed fix |', '|---|---|---|---|---|---|---|---|---|',
  ];
  if (criticalIssues.length) for (const issue of criticalIssues) lines.push(`| ${md(issue.id)} | ${md(issue.severity)} | ${md(issue.taskImpact)} | ${md(issue.userRisk)} | ${md(issue.recurrence)} | ${md(issue.routePath)} / ${md(issue.workflowId || 'screen')} | ${md(issue.observedEvidence)} | ${md(issue.reviewerJudgment)} | ${md(issue.proposedFix)} |`);
  else lines.push('| — | — | — | — | — | None logged yet | — | — | — |');
  lines.push('', '## All issues', '', '| ID | Severity | Task impact | User risk | Recurrence | Route / workflow | Observed evidence | Reviewer judgment | Proposed fix |', '|---|---|---|---|---|---|---|---|---|');
  if (issues.length) for (const issue of issues) lines.push(`| ${md(issue.id)} | ${md(issue.severity)} | ${md(issue.taskImpact)} | ${md(issue.userRisk)} | ${md(issue.recurrence)} | ${md(issue.routePath)} / ${md(issue.workflowId || 'screen')} | ${md(issue.observedEvidence)} | ${md(issue.reviewerJudgment)} | ${md(issue.proposedFix)} |`);
  else lines.push('| — | — | — | — | — | No findings have been logged | — | — | — |');
  lines.push('', 'Observed evidence, reviewer judgment, and the proposed fix are separate fields. Blank ledger means no issue has been entered, not that the app has no defects.', '');
  return lines.join('\n');
}

