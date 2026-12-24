import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRoute, discoverApiRoutes, discoverPages, routeFromPage, routeUrl, workflowsForRoute } from './review-manifest.mjs';

test('discovers current Next page templates and classifies every route', () => {
  const pages = discoverPages();
  assert.ok(pages.length > 0);
  assert.equal(pages.filter((route) => route.classification === 'uncovered_route').length, 0);
  assert.ok(pages.some((route) => route.path === '/{locale}/platform/commerce' && route.portal === 'platform_owner'));
  assert.ok(pages.some((route) => route.path === '/{locale}/workspace/{academy}/guardian/billing' && route.portal === 'guardian'));
  assert.ok(pages.some((route) => route.path === '/{locale}/workspace' && route.requiredPersona === 'academy_owner' && route.auditPass === 'pass_3_entry_other'));
  assert.ok(pages.every((route) => Array.isArray(route.routeParameters)));
});

test('discovers API handlers as exclusions with an explicit reason', () => {
  const apis = discoverApiRoutes();
  assert.ok(apis.length > 0);
  assert.ok(apis.every((route) => route.classification === 'excluded_route' && route.reason === 'api_endpoint'));
});

test('normalizes dynamic and optional catch-all route segments', () => {
  assert.equal(routeFromPage('[locale]/sign-in/[[...sign-in]]/page.tsx'), '/{locale}/sign-in/[[...sign-in]]');
  assert.equal(routeUrl('/{locale}/workspace/{academy}', 'ar'), '/ar/workspace/{academy}');
  assert.equal(routeUrl('/{locale}/sign-in/[[...sign-in]]', 'ar'), '/ar/sign-in');
});

test('commercial route classification and workflow references remain explicit', () => {
  assert.equal(classifyRoute('/{locale}/workspace/{academy}/platform-plan')?.auditPass, 'pass_1_commercial');
  assert.ok(workflowsForRoute('/{locale}/platform/commerce').some((workflow) => workflow.id === 'platform-commerce'));
  assert.ok(workflowsForRoute('/{locale}/workspace/{academy}/attendance/{event}').some((workflow) => workflow.id === 'attendance'));
});

