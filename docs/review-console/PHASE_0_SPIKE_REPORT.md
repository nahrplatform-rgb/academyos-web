# Live Review Console — Phase 0 Feasibility Report

Date: 2026-12-16  
Repository: `/Users/moamenghareeb/AcademyOS`  
Branch and revision: `main`, `894c43bc`  
Working tree: clean at inspection start

## Executive decision

PR #33 is merged. The repository is ready for a feasibility report, but **Phase 1 is not yet cleared to build**. Current source establishes Clerk as the identity/session provider and PostgreSQL/Supabase as the authority for roles and tenant scope. It does not establish a safe operator-to-persona session handoff, nor a database-level proof that all data a review persona can reach is synthetic. Those are hard blockers for a persona-switch endpoint.

The iframe option is already ruled out by the global `X-Frame-Options: DENY` header in `apps/web/next.config.ts:10-18`. A gated in-app review drawer/top bar is the better hosting direction, subject to checking its interaction with the existing shell. This avoids adding an exception to the app’s frame protection.

This report uses repository source and documentation only. I did not inspect live Vercel settings, connect to the staging database, sign into staging, or read local environment secrets. Therefore, staging account composition, provider settings, and the actual deploy-time environment remain unverified.

## Prerequisite and repository state

- `git status --short --branch`: `## main...origin/main` (clean).
- `git rev-parse --short HEAD`: `894c43bc`.
- Git history contains merge commit `3c39da12` (`Merge pull request #33 from nahrplatform-rgb/feat/performance-ux-convergence`). The PR #33 prerequisite is met in the checked-out history.
- The former `/Users/moamenghareeb/AcademyOS-perf-convergence` directory is absent; no cleanup was needed.

## 1. Authentication and persona-switching feasibility

### Findings

- The app uses Clerk for identity and sessions. `apps/web/src/proxy.ts:1-22` uses `clerkMiddleware`; protected workspace, platform, and setup paths call `auth.protect()`.
- Server code gets the active Clerk `userId` and Clerk token in `apps/web/src/lib/onboarding-server.ts:57-65`, then uses that identity when creating the Supabase client. `apps/web/src/lib/onboarding-server.ts:29-53` pins that server data path to the configured Supabase project and forwards the Clerk token; it does not implement persona impersonation.
- Business memberships and permissions are database-owned, not inferred from a client persona selector. See `docs/AI_DECISIONS.md:10-13` and current authorization/RPC patterns in the Supabase migrations. Platform access is separately checked by database functions (for example `academy.platform_grants` in `supabase/migrations/20261205120000_ex30_plan_changes_demo_workspace.sql:41`).
- The source contains no review-operator session, review persona endpoint, or declared synthetic user allowlist. `clerkClient` is used for user lookup in `onboarding-server.ts:96-104`, but no code path here issues a Clerk session for another user.
- Existing account cleanup/sign-out behavior in `apps/web/src/components/register-account-boundary.tsx:18-65` is for the offline register boundary; it is not a review-operator mechanism.

### Assessment and decision

The proposed two-cookie design is **not validated**. The current app has a Clerk-managed application session; there is no existing independent operator cookie or server-side session handoff contract. A server endpoint that creates or activates another user’s Clerk session would be a privileged impersonation facility and must not be inferred from the fact that Clerk server APIs are available.

**Phase 1 decision:** do not implement `/api/review/switch-persona` yet. Phase 0 has not found a safe, existing handoff. First establish, using the current Clerk configuration and supported APIs, an explicit operator authorization mechanism, an audit trail, allowlisted persona identities, session revocation/expiry behavior, and a way to reject real-user sessions. If the selected mechanism cannot keep operator authorization separate from persona authentication without unsafe privilege escalation, use separate isolated browser contexts with normal sign-in for role comparisons and defer one-click persona switching. This limitation should be visible in the product scope.

The source check establishes which identity is active (`auth().userId`), but not a reliable synthetic identity marker. A 409 guard cannot be implemented safely until synthetic identities are authoritatively registered and distinguishable from ordinary users.

## 2. Synthetic-data boundary

### Findings

- `apps/web/src/lib/config.ts:16-58` requires `APP_ENV=staging`, pins an optional `SUPABASE_PROJECT_REF` to the staging project ref, checks the Clerk issuer, requires test Clerk keys, and restricts the public app URL. This is useful environment configuration validation.
- `apps/web/src/lib/onboarding-server.ts:29-52` also pins its data client to the staging Supabase URL and requires a publishable key.
- Repository search did not find a canonical `environment_class === 'synthetic'` marker or equivalent database metadata contract that proves every row reachable by a review identity is synthetic. Synthetic workflow fixtures and migration comments exist, but they do not prove that the entire connected database/tenant graph is synthetic.
- The project instructions record standing authority for synthetic staging trials, but that is not itself a runtime database assertion. See `AGENTS.md` in the AcademyOS repository, “Standing synthetic staging trial authority — 4 November 2026.”

### Assessment and decision

The current environment checks prove a configured staging target and test-auth configuration when invoked. They **do not prove that all reachable tenant, person, finance, media, or audit data is synthetic**. No exact `verifySyntheticEnvironment()` can be specified from source alone without inventing a marker or querying live staging.

**Phase 1 decision:** fail closed and keep the console/persona endpoints disabled until an authoritative synthetic boundary is defined. That boundary must cover the identities, tenant memberships, all related data, and any storage/download paths those identities can reach. Missing or unreadable evidence must deny access. A staging hostname, `APP_ENV`, test Clerk keys, absent payment secrets, or a single tenant flag are insufficient on their own.

## 3. Deployment and production kill switch

### Findings

- The root build command is `npm run build` → `node scripts/verification/web-build.mjs --build` (`package.json:12-24`). The app is deployed through Vercel from `apps/web`; `apps/web/vercel.json` defines a cron but no production review-console assertion.
- `.github/workflows/verify.yml` runs foundation checks for pushes to `main`, pull requests, and manual dispatch (`.github/workflows/verify.yml:1-16`). It is a CI verification workflow, not proof that every Vercel production build waits for it.
- `docs/05-services/03-vercel.md:29-35` explicitly says a Git-connected production deployment may start without waiting for GitHub CI and requires a proven enforced release mechanism. It also separates deployment from Owner promotion.
- The current proxy forces the hosted app to staging configuration: `apps/web/src/proxy.ts:24-48`; `apps/web/src/lib/config.ts:16-58` validates the staging environment. This does not establish the Vercel environment-variable mapping for every build target.

### Assessment and decision

There is no review-console kill switch yet, and the live Vercel configuration was not inspected. A CI-only assertion would not be enough if Vercel can build/deploy production independently. Do not add a claim that production is protected until the exact Vercel deployment-check or build hook is verified.

**Phase 1 decision:** use the exact production path established by live provider inspection. The assertion must evaluate the target environment’s `ENABLE_REVIEW_CONSOLE` value before a production deployment can become active. Keep Owner-only production promotion policy intact. No production deployment or promotion was performed for this spike.

## 4. Hosting mode: iframe versus in-app review drawer

### Findings

- `apps/web/next.config.ts:10-18` applies `X-Frame-Options: DENY` to `/:path*`, which includes authenticated routes. The current app therefore cannot be embedded in a same-origin iframe without changing the global security policy.
- No `frame-ancestors` Content Security Policy was found in the inspected app source. The explicit `X-Frame-Options: DENY` is sufficient to make the proposed iframe shell unsuitable as-is.
- Clerk middleware and protected page routes use the normal app origin and URL routing (`apps/web/src/proxy.ts:13-22`; e.g. `apps/web/src/app/[locale]/workspace/[academy]/layout.tsx`). A top-level in-app drawer avoids the iframe framing conflict.
- The response header is set in Next config; cookie SameSite behavior and real authenticated downloads were not tested in a browser during this read-only spike.

### Decision

Prefer **Option B: a server-gated in-app review drawer/top bar**, integrated with the actual app shell. Do not relax `X-Frame-Options` solely for this tool. Before implementation, verify drawer placement across public and authenticated layouts, route transitions, responsive behavior, and sign-out/session handling. Because persona switching itself remains unresolved, the drawer decision does not authorize implementing session impersonation.

## 5. Route classification and existing experience-review harness

### Discovered page routes

The source tree contains 49 `page.tsx` files under `apps/web/src/app`. These are route templates (dynamic segments shown in braces), not 49 independently seeded or browser-verified screens.

**Public and entry routes (11):**

- `/`
- `/{locale}`
- `/{locale}/sign-in/[[...sign-in]]`
- `/{locale}/invitation`
- `/{locale}/guardian-invitation`
- `/{locale}/trainer-invitation`
- `/{locale}/service-setup`
- `/prepared-register`
- `/prepared-workspace`
- `/{locale}/workspace`
- `/{locale}/workspace/{academy}` (authenticated workspace landing)

**Platform Owner routes (2):**

- `/{locale}/platform`
- `/{locale}/platform/commerce`

**Academy Owner and shared academy operations routes (25):**

- `/{locale}/workspace/{academy}/home`
- `/{locale}/workspace/{academy}/calendar`
- `/{locale}/workspace/{academy}/programs`
- `/{locale}/workspace/{academy}/programs/{program}`
- `/{locale}/workspace/{academy}/programs/{program}/plan`
- `/{locale}/workspace/{academy}/programs/{program}/publish`
- `/{locale}/workspace/{academy}/programs/{program}/{day}`
- `/{locale}/workspace/{academy}/programs/{program}/{day}/change`
- `/{locale}/workspace/{academy}/players`
- `/{locale}/workspace/{academy}/players/{player}`
- `/{locale}/workspace/{academy}/players/{player}/card`
- `/{locale}/workspace/{academy}/players/{player}/guardians`
- `/{locale}/workspace/{academy}/staff`
- `/{locale}/workspace/{academy}/attendance/{event}`
- `/{locale}/workspace/{academy}/attendance/corrections`
- `/{locale}/workspace/{academy}/attendance/scan`
- `/{locale}/workspace/{academy}/attendance/settings`
- `/{locale}/workspace/{academy}/development`
- `/{locale}/workspace/{academy}/support`
- `/{locale}/workspace/{academy}/gallery`
- `/{locale}/workspace/{academy}/class-media/{event}`
- `/{locale}/workspace/{academy}/billing`
- `/{locale}/workspace/{academy}/trainer-compensation`
- `/{locale}/workspace/{academy}/commercial`
- `/{locale}/workspace/{academy}/platform-plan`

**Trainer routes (5):**

- `/{locale}/workspace/{academy}/trainer`
- `/{locale}/workspace/{academy}/trainer/home`
- `/{locale}/workspace/{academy}/trainer/calendar`
- `/{locale}/workspace/{academy}/trainer/schedule`
- `/{locale}/workspace/{academy}/trainer/compensation`

**Guardian routes (6):**

- `/{locale}/workspace/{academy}/guardian`
- `/{locale}/workspace/{academy}/guardian/home`
- `/{locale}/workspace/{academy}/guardian/calendar`
- `/{locale}/workspace/{academy}/guardian/training`
- `/{locale}/workspace/{academy}/guardian/development`
- `/{locale}/workspace/{academy}/guardian/billing`

The route totals above sum to 49. Routes shared across roles (such as academy workspace pages) still require role-specific workflow and authorization coverage; this static classification does not determine effective access. **Reviewable screens:** all 49 page routes are candidates for review, subject to authentication, fixture availability, and actual product ownership. **Excluded from screen coverage:** API handlers under `apps/web/src/app/api/**/route.ts` (38 route files) are endpoints, not screens; record them as excluded with reason `api_endpoint`. Route groups, layouts, loading/error UI, dialogs, tabs, and conditional branches need separate workflow/state checkpoints and are not counted as page routes by this inventory.

### Existing review harness

- The existing artifact is `design/app-experience-review/AcademyOS-experience-review.html`, built from a compressed capture pack and metadata. `design/app-experience-review/README.md:1-25` describes real-component captures and limitations; lines 30 onward specify the maintenance workflow and distinguish captured UI from hosted behavior.
- `scripts/experience-review/collect.mjs`, `static.mjs`, `build.mjs`, `capture.mjs`, and `test.mjs` support collecting component evidence, static inventory, building the single-file review, capture handling, and integrity checks.
- `npm run review:bundle` does not currently exist in the root scripts. The current review artifact is a local factual replay/capture set, not a live authenticated app explorer or a sanitized cross-persona export.
- Extension work would need to preserve the current source/capture freshness contract, add a route/workflow manifest and route classification, capture from an actual running app for the live bundle, and define safe artifact scrubbing and synthetic-only checks. Existing static/component captures must not be relabeled as live app captures.

## Phase 0 decisions and blockers for Phase 1

| Area | Phase 0 finding | Decision / blocker |
|---|---|---|
| PR #33 prerequisite | Merge commit `3c39da12` is an ancestor of `main`; clean checkout at `894c43bc` | Met |
| Auth/session handoff | Clerk owns the active app session; no review operator or persona handoff exists in source | Block one-click persona switching pending validated design |
| Real-user protection | Active Clerk user ID is available, but no authoritative synthetic marker/allowlist exists | Cannot safely implement 409 check yet |
| Synthetic data | Staging config is pinned, but no database-wide reachable-data proof was found | Block console and API until authoritative boundary is designed and verified |
| Hosting | Global `X-Frame-Options: DENY` blocks iframe approach | Choose gated in-app drawer/top bar; verify shell integration |
| Production gate | CI runs, but Vercel path/settings are not verified; project docs warn deployment can bypass CI | Inspect live deployment checks before claiming the kill switch is enforced |
| Route inventory | 49 pages, 38 API route files, plus layouts and conditional UI | Manifest scanner should classify pages versus excluded endpoints and workflow coverage separately |

### Recommended next checkpoint

Do not start Phase 1 implementation until the Owner/reviewer gate and synthetic-data proof are concrete. The next read-only architecture checkpoint should inspect the Vercel project’s actual environment and deployment protections and establish the identity/data boundary from an authoritative staging source, without exposing secret values. Then document the supported Clerk handoff (or explicitly defer one-click switching). No staging mutation, production deployment, account creation, or application-code change is authorized by this Phase 0 report.
