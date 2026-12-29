# Local AcademyOS Review Hub

The hub extends the existing `design/app-experience-review` material with live route discovery, real isolated browser contexts, interaction evidence, reviewer scorecards, a defect ledger, and dated exports. The existing experience review remains a static component replay; the new bundle labels itself as a live app capture.

## Start

Use the approved local app or staging origin. Production and unapproved hosts are refused.

```sh
npm run review:hub -- --base-url=http://localhost:3100
npm run review:hub -- --base-url=https://staging.academy.nahr.dev
```

The hub opens a headed Chromium browser and serves its local controller at `http://127.0.0.1:4317`. Each persona gets a separate in-memory browser context. Sign in through the app's normal Clerk UI. No credentials, cookies, or Playwright storage state are written to the repository. Close all sessions or stop the process to clear those contexts. Exports require a clean Git worktree and the running app's `/api/build-info` commit SHA must match `HEAD`; dirty previews and stale deployments cannot be presented as commit-tied evidence.

If the app uses a custom Clerk domain, allow that exact HTTPS origin:

```sh
npm run review:hub -- --base-url=https://staging.academy.nahr.dev --auth-origin=https://accounts.example.test
```

Other required resource origins, such as a staging media host, can be passed as a comma-separated exact origin list:

```sh
npm run review:hub -- --base-url=https://staging.academy.nahr.dev --allow-origins=https://media.example.test,https://fonts.example.test
```

The app origin, Clerk-owned hosts (`*.clerk.accounts.dev`, `*.clerk.com`, `*.clerk.dev`), and these exact origins form the browser request allowlist. Non-Clerk mutating requests are blocked, including app writes, payments, emails, and storage mutations. A workflow with a blocked write cannot be exported as passed. This is intentionally read-only while the repository's Phase 0 report has no authoritative backend-wide synthetic-data proof. The operator attestation is recorded as an attestation, not as backend verification.

## Review flow

1. Choose a persona, open its isolated context, and sign in normally if needed.
2. Visually verify its role in the app; select the role confirmation. Attest synthetic-only data only after checking the visible account and records.
3. Navigate using discovered page templates. For parameterized routes, first open a parent route and select a matching same-origin record link. The tool never invents record IDs.
4. Set locale, viewport, and theme through the real app control. Record the declared workflow, perform only safe read-only steps, then report the observed result. A screenshot alone remains `visual_only`.
5. Enter screen or workflow scores using the 100-point rubrics. Record issues with severity and separate observed evidence, reviewer judgment, and proposed fix.
6. Export a pass. The bundle is ignored by Git at `design/app-experience-review/bundles/` and contains route coverage, excluded API handlers, action inventory, screenshots, cleaned DOM summaries, scorecards, interaction outcomes, and the prioritized issue ledger.

Every current page template and API route handler is discovered from `apps/web/src/app` at runtime; counts are never hardcoded. Any page template without a manifest classification appears as uncovered in the Hub and every export. Dynamic route IDs are hashed for artifact filenames and template paths are used in exported records. DOM summaries strip executable content, hidden inputs, form values, query strings, common identifiers, and token-like values. Input and textarea regions are masked in screenshots. Screenshots can still contain visible page content, so inspect the bundle before sharing it outside the local review.

## Check the tooling

```sh
npm run review:routes
npm run review:test
```

The route check is inventory only. It does not claim any route, workflow, or action has been exercised. The local production runner exposes the commit SHA only for a clean worktree; it returns no revision when the source is dirty. Vercel production returns 404 from `/api/build-info`.
