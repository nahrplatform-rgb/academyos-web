#!/usr/bin/env node
import { discoverApiRoutes, discoverPages } from './review-manifest.mjs';

const pages = discoverPages();
const apiRoutes = discoverApiRoutes();
const mapped = pages.filter((route) => route.classification === 'reviewable_screen');
const uncovered = pages.filter((route) => route.classification === 'uncovered_route');
const excluded = apiRoutes.filter((route) => route.classification === 'excluded_route');
const unclassifiedHandlers = apiRoutes.filter((route) => route.classification !== 'excluded_route');
const result = {
  mapped_routes: mapped.length,
  discovered_page_routes: pages.length,
  uncovered_routes: uncovered.map(({ path, pageFile }) => ({ path, pageFile })),
  excluded_routes: excluded,
  unclassified_handlers: unclassifiedHandlers,
  workflow_coverage: {
    declared_workflows: [...new Set(pages.flatMap((route) => route.workflows.map((workflow) => workflow.id)))].length,
    exercised_passed: 0,
    note: 'Route discovery does not claim any workflow was exercised.',
  },
  routes: pages,
};

if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`Reviewable page routes: ${result.mapped_routes}/${result.discovered_page_routes}`);
  console.log(`API endpoints excluded: ${excluded.length}`);
  console.log(`Declared workflow groups: ${result.workflow_coverage.declared_workflows}; exercised here: 0`);
  if (uncovered.length) {
    console.log('\nUncovered page routes:');
    for (const route of uncovered) console.log(`- ${route.path} (${route.pageFile})`);
  } else console.log('Uncovered page routes: none');
  if (unclassifiedHandlers.length) {
    console.log('\nUnclassified route handlers:');
    for (const route of unclassifiedHandlers) console.log(`- ${route.path} (${route.file})`);
  }
}

if (uncovered.length || unclassifiedHandlers.length) process.exitCode = 1;

