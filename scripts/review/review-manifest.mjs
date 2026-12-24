import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import journeys from '../../design/app-experience-review/journeys.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const APP_ROOT = path.join(root, 'apps/web/src/app');
export const JOURNEYS = journeys;

const ENTRY = [
  /^\/$/,
  /^\/{locale}$/,
  /^\/{locale}\/(?:sign-in|invitation|guardian-invitation|trainer-invitation|service-setup)(?:\/|$)/,
  /^\/(?:prepared-register|prepared-workspace)$/,
];
const COMMERCIAL = [
  /^\/{locale}\/platform(?:\/|$)/,
  /\/(?:platform-plan|commercial|billing|trainer-compensation)$/,
];
const OPS = /\/(?:home|calendar|programs|players|staff|attendance|development|support|gallery|class-media)(?:\/|$)/;

function readTree(dir, prefix = '') {
  const rows = [];
  for (const name of readdirSync(dir).sort()) {
    const absolute = path.join(dir, name);
    const relative = path.posix.join(prefix, name);
    if (statSync(absolute).isDirectory()) rows.push(...readTree(absolute, relative));
    else if (name === 'page.tsx') rows.push({ relative, absolute });
  }
  return rows;
}

export function routeFromPage(relative) {
  const segments = relative.split('/').slice(0, -1).filter(Boolean).map((segment) => {
    const optional = segment.match(/^\[\[\.\.\.(.+)\]\]$/);
    if (optional) return `[[...${optional[1]}]]`;
    const dynamic = segment.match(/^\[(.+)\]$/);
    return dynamic ? `{${dynamic[1]}}` : segment;
  });
  return segments.length ? `/${segments.join('/')}` : '/';
}

export function classifyRoute(route) {
  if (ENTRY.some((pattern) => pattern.test(route))) {
    return { portal: 'public', auditPass: 'pass_3_entry_other', classification: 'reviewable_screen' };
  }
  if (/^\/{locale}\/platform(?:\/|$)/.test(route)) {
    return { portal: 'platform_owner', auditPass: 'pass_1_commercial', classification: 'reviewable_screen' };
  }
  if (/^\/{locale}\/workspace(?:\/\{academy\})?$/.test(route)) {
    return { portal: 'academy_owner', auditPass: 'pass_3_entry_other', classification: 'reviewable_screen' };
  }
  if (route.includes('/guardian')) {
    return { portal: 'guardian', auditPass: 'pass_3_entry_other', classification: 'reviewable_screen' };
  }
  if (route.includes('/trainer')) {
    const academyOwnerCommercial = /\/(?:trainer-compensation)$/.test(route);
    return {
      portal: academyOwnerCommercial ? 'academy_owner' : 'trainer',
      auditPass: academyOwnerCommercial ? 'pass_1_commercial' : 'pass_3_entry_other',
      classification: 'reviewable_screen',
    };
  }
  if (COMMERCIAL.some((pattern) => pattern.test(route))) {
    return { portal: 'academy_owner', auditPass: 'pass_1_commercial', classification: 'reviewable_screen' };
  }
  if (OPS.test(route)) {
    return { portal: 'academy_owner', auditPass: 'pass_2_operations', classification: 'reviewable_screen' };
  }
  if (/^\/{locale}\/workspace(?:\/|$)/.test(route)) {
    return { portal: 'academy_owner', auditPass: 'pass_2_operations', classification: 'reviewable_screen' };
  }
  return null;
}

const JOURNEY_ROUTE_RULES = [
  ['platform-commerce', /\/(?:platform(?:\/commerce)?|platform-plan|commercial)$/],
  ['billing', /\/billing$/],
  ['trainer-compensation', /\/trainer(?:-compensation|\/compensation)$/],
  ['onboarding', /\/(?:invitation|service-setup|workspace)$/],
  ['people', /\/(?:players|staff)(?:\/|$)/],
  ['guardians', /\/guardians$/],
  ['trainers', /\/trainer(?:\/|$)/],
  ['programs', /\/programs(?:\/|$)/],
  ['planning', /\/programs\/\{program\}\/\{day\}$/],
  ['program-planning', /\/programs\/\{program\}\/plan$/],
  ['publication', /\/programs\/\{program\}\/publish$/],
  ['session-changes', /\/change$/],
  ['attendance', /\/attendance(?:\/|$)/],
  ['guardian-training', /\/guardian\/training$/],
  ['corrections', /\/attendance\/corrections$/],
  ['qr-attendance', /\/(?:attendance\/scan|attendance\/settings|players\/\{player\}\/card)$/],
  ['development', /\/development$/],
  ['experience-projections', /\/(?:home|calendar)$/],
  ['workspace-layout', /\/(?:workspace|workspace\/\{academy\})$/],
  ['class-media', /\/(?:gallery|class-media\/\{event\})$/],
];

export function workflowsForRoute(route) {
  const matches = JOURNEY_ROUTE_RULES.filter(([, pattern]) => pattern.test(route)).map(([id]) => id);
  if (route === '/' || route === '/{locale}' || route.endsWith('/sign-in/[[...sign-in]]')) matches.push('entry');
  return [...new Set(matches)].map((id) => JOURNEYS.find((journey) => journey.id === id)).filter(Boolean).map((journey) => ({
    id: journey.id,
    label: journey.title.replace(/^\d+\s*·\s*/, ''),
    personas: journey.roles,
    scenario: journey.sequence,
    reference: journey.reference,
    initialStatus: 'visual_only',
  }));
}

export function discoverPages(appRoot = APP_ROOT) {
  return readTree(appRoot).map(({ relative, absolute }) => {
    const route = routeFromPage(relative);
    const classification = classifyRoute(route);
    return {
      id: route === '/' ? 'root' : route.replaceAll('/', '.').replace(/[{}[\]]/g, '').replaceAll('.', '-').replace(/^-|-$/g, ''),
      path: route,
      pageFile: path.relative(root, absolute),
      routeParameters: [...route.matchAll(/\{([^}]+)\}|\[\[\.\.\.([^\]]+)\]\]/g)].map((match) => match[1] ?? `...${match[2]}`),
      ...(classification ?? { portal: null, auditPass: null, classification: 'uncovered_route' }),
      requiredPersona: classification?.portal ?? null,
      workflows: workflowsForRoute(route),
    };
  });
}

export function discoverApiRoutes(appRoot = APP_ROOT) {
  const rows = [];
  function visit(dir, prefix = '') {
    for (const name of readdirSync(dir).sort()) {
      const absolute = path.join(dir, name);
      const relative = path.posix.join(prefix, name);
      if (statSync(absolute).isDirectory()) visit(absolute, relative);
      else if (name === 'route.ts') rows.push({
        path: `/${relative.replace(/\/route\.ts$/, '')}`,
        file: path.relative(root, absolute),
        classification: relative.startsWith('api/') ? 'excluded_route' : 'unclassified_handler',
        reason: relative.startsWith('api/') ? 'api_endpoint' : 'non_page_route_handler',
      });
    }
  }
  visit(appRoot);
  return rows;
}

export function routeUrl(template, locale = 'en') {
  return template
    .replace(/^\/{locale}(?=\/|$)/, `/${locale}`)
    // An optional catch-all with no value is represented by its parent route.
    .replace(/\/\[\[\.\.\.[^\]]+\]\]$/, '');
}

