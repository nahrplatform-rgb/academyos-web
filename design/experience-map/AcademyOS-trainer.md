# AcademyOS experience handoff

Source HEAD 4c8ba87e220cf97e77b2f43000b7d062eb31beaf · working product SHA256 42a6b450c33c0bc76a0c8928ea31ab4bb63d0205ec949efa5f9bec9f39bd085b
Review capture timestamp 2026-12-23T03:57:17.018Z. Capture inputs changed since then: 59. Treat prior captures as historical until freshness checks pass.
- apps/web/src/app/[locale]/platform/commerce/page.tsx
- apps/web/src/app/[locale]/platform/layout.tsx
- apps/web/src/app/[locale]/platform/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/attendance/corrections/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/attendance/scan/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/attendance/settings/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/billing/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/calendar/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/development/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/gallery/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/home/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/layout.tsx
- apps/web/src/app/[locale]/workspace/[academy]/platform-plan/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/players/[player]/card/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/players/[player]/guardians/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/players/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/change/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/plan/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/publish/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/staff/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/support/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/trainer-compensation/page.tsx
- apps/web/src/app/[locale]/workspace/page.tsx
- apps/web/src/app/globals.css
- apps/web/src/app/layout.tsx
- apps/web/src/components/admission-directory.tsx
- apps/web/src/components/attendance-workspace.tsx
- apps/web/src/components/billing-workspace.tsx
- apps/web/src/components/date-planning-workspace.tsx
- apps/web/src/components/experience-workspace.tsx
- apps/web/src/components/guardian-workspace.tsx
- apps/web/src/components/onboarding-workspace.tsx
- apps/web/src/components/platform-commerce-workspace.tsx
- apps/web/src/components/platform-commercial-catalog.tsx
- apps/web/src/components/platform-demo-lifecycle-actions.tsx
- apps/web/src/components/platform-owner-commercial-overview.tsx
- apps/web/src/components/platform-prepaid-billing.tsx
- apps/web/src/components/platform-receivables.tsx
- apps/web/src/components/schedule-briefing.tsx
- apps/web/src/components/ui/toast.tsx
- apps/web/src/components/workspace-navigation.ts
- apps/web/src/components/workspace-panes.tsx
- apps/web/src/components/workspace-runtime.tsx
- apps/web/src/components/workspace-shell-context.tsx
- apps/web/src/components/workspace-shell.tsx
- apps/web/src/lib/apex-appearance.ts
- apps/web/src/lib/onboarding-gateway.ts
- apps/web/src/lib/owner-session-navigation.ts
- apps/web/src/lib/workspace-read-owner.ts
- scripts/attendance/save_followup.mjs
- scripts/people/profile_continuity.mjs
- scripts/platform-commerce/test_prepaid_workspace.mjs
- scripts/working-day/owner_db.py
- scripts/working-day/owner_fixture.mjs
- scripts/working-day/test_platform_commerce.mjs
- scripts/workspace-layout/test_ui.mjs

Use screen IDs for coverage. Review real journeys in checkpoint order. Return the observed gap, target composition, interactions, role constraints, failure and return paths, and verification needed. Keep recommendations separate from observed facts. No authority to change permissions or approve release. This is a text inventory. Original HTML, screenshots, account data and runtime traces are excluded. Historical source links can differ from current routes. Source candidates do not prove visibility or execution. Register notes are scoped observations from earlier reviews.

52 page templates · 43 endpoints · 68 screen definitions · 30 action groups · 4168 JSX candidates. Pages and screens overlap.

The shared design system and real tasks govern. November and December examples are optional historical context. Use the live checkpoint for priority, beginning with the Academy Owner working day while open. Boundary examples and representative previews cannot certify a screen. Keep real role grants, authorized data and working flows. Exclude simulator links, placeholder records and implementation commentary from customer UI.


## Historical guidance only

# Trainer · the next assigned session

Read [role journeys](../phases/10-roles.md) and [operations](../phases/08-operations.md). Default to an agenda on phone. Group Today, Schedule, Players and More where supported. Keep trainer/home, trainer/schedule, trainer/calendar and trainer/compensation entry intent. Calendar and agenda can share navigation while retaining links. Restrict Players to current assigned rosters. A proposed destination without a handler stays off the menu.

Desktop keeps the agenda next to selected session detail. Phone shows academy, date, next session, location, time, group and expected players with Open session, followed by unfinished work. Use daylight-readable contrast, generous touch targets, short verbs, visible unsaved count and one reachable next step. Do not expose academy-wide billing, private family notes or full directories.

| Reference | Composition and behavior | Verification |
| --- | --- | --- |
| T01 Today | Next assigned event, changes and unresolved register. Distinguish no assignment from failure. | Verify two branches, midnight rollover, cancellation and stale data. |
| T02 Schedule | Agenda with date and calendar toggle. Show relevant resources and changes. | Reopen the selected day after details. Preserve timezone and localized dates. |
| T03 Preparation | Event, group, location, published roster and authorized instructions. | Missing roster or revoked assignment prevents unauthorized capture. |
| T04 Session | Lifecycle and eligible actions, roster, observations and summary. | Revalidate event and assignment before changing state. No automatic completion on navigation. |
| T05 Attendance | Search and explicit statuses with total, marked and remaining. Keep unmarked distinct. Review changes before consequential submission. | Check mixed marks, similar names, exception status and permitted bulk behavior. Keep hidden filtered players accounted for. |
| T06 Athlete | Authorized training identity and relevant history. Return to same roster row. | Direct link to an unassigned athlete and removed assignment must fail. |
| T07 Group assessment | Assigned template and period, athletes, incomplete count and review. Use existing supported editing only. | Prevent values crossing between athletes. Draft and submitted states remain distinct. |
| T08 Individual development | Athlete, rating meaning, goal when supported, observation, audience and draft status. | Validate range, compare only comparable scales, keep private notes out of family views. |
| T09 Completion | Unresolved marks, discrepancies, review and receipt. Show next allowed correction. | Verify current saved state after reload. Never settle unusual sessions outside S23 authority. |
| T10 Earnings | Period, eligible work, settled and outstanding amounts in correct currency. | No other trainer's pay or unsupported predicted settlement. |
| T11 Statement | Line-level event, coverage, applicable agreement, adjustment and payout. | Match the Academy Owner calculation, substitute and partial settlement. |
| T12 Recovery | Describe local edits, pending operation, confirmed result or conflict with distinct labels. | Reconcile original operation after lost reply. Avoid duplicate submission and cross-account drafts. |

## Primary acceptance scenario

Use an authorized synthetic published session with 18 eligible players. Start at Today on phone. Capture a mix of permitted statuses. Change a mark, search, clear and verify counts. Exercise ambiguous scan under the approved scan rules. Interrupt the acknowledgment after a confirmed save in an isolated test. Reopen, reconcile the same operation and compare all 18 entries and total. Correct an eligible mark through the supported correction path. Verify the authorized oversight view and permitted published family projection. Repeat denial with the wrong trainer. Keep actual offline-device testing separate from simulated connection faults.

Availability requests, coaching library, advanced analytics and new group editing remain proposals unless already approved. Never infer new bulk actions or offline writes from a visual reference.


## S27 · Trainer Today · trainer · open

Original Apex reference — B · application · home · Trainer > Today > next assigned event

Pattern and workflows — XP03 · W08 W12 W13 W14 W15 W16 W18

Historical mapping — apps/web/src/components/attendance-workspace.tsx · home · trainer

Requirements — P1; P1/R1; R1; proposed placement pending D-018; prototype availability separate · AO-023; AO-024; AO-025; AO-027; AO-034 · SEC-J10; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current Trainer Today evidence is partial. The route `apps/web/src/app/[locale]/workspace/[academy]/trainer/home/page.tsx` applies `auth.protect()`, validates the academy UUID and renders the Trainer role; the route itself was not exercised with a real hosted identity. The unchanged `scripts/experience-projections/test_ui.mjs` passed in the 21 Dec 22-group integrated run and covers Trainer home in EN/AR at 320, 390, 768 and 1440 px, plus Dark mode, unavailable and revoked states; its current SHA matches the integrated receipt. `scripts/experience-projections/test_api.mjs` passed against the actual handler/gateway with synthetic providers (24 budget failures, 3 invalid bodies and cross-origin refusal). `scripts/experience-projections/test_boundary.py` passed 10 disposable PostgreSQL 17 projection cases, including Trainer published-only results, ended-assignment denial, current counts, role/academy isolation and ACL. The connected local-production Next fixture `scripts/working-day/test_family_development_day.mjs` passed 22 EN/AR checks with synthetic actors and a disposable database: Trainer Today opened the exact assigned event, an unassigned Trainer was refused, the 18-player attendance roster handled long/similar names, the interrupted save recovered, and the same result returned to the linked synthetic Guardian. Its 360 px phone run had no overflow and kept the fixed action dock visible; 3 full actionable rows fit in English and 2 in Arabic. Screens and logs are under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/trainer-day/`. The Guardian path requires a separate seeded test grant; invitation alone does not grant training access. Hosted identity, physical device/human timing, all row variants and complete Owner acceptance remain open. Keep S27 open.

23 Dec current-source recheck: `scripts/working-day/test_family_development_day.mjs` SHA256 `7e1db13900d4dde4311bfb49d5f753b24526dbcd7388bde1368a56e784490883` passed 22 connected EN/AR checks on the disposable local production fixture. It captured Trainer Today, the 18-player register at 390 and 360 px, Light/Dark phone and return states; both widths had no horizontal overflow, dock visible and at least two full rows. Lost-reply reload/reconcile reused the original operation and browser Back returned to the selected Trainer event. Exact current evidence is `docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md` and `current/receipt.json`; current Next route source SHA256 is `551ed5cf6ae6d6f1cb634ca84ff2c792c8bbcca75bdfb33ef0544e8613953297`. This remains synthetic local evidence, not hosted identity, physical-device or human acceptance; S27 stays open.

23 Dec shared pane retest: the 26-check connected current-production workflow reran Trainer Today after the shared empty-inspector presentation change. With no session selected the empty inspector is collapsed; selecting the assigned event still exposes the real register action. Trainer attendance denial, 18-player layout, same-operation lost-reply recovery and return remain passing in this run. Current test SHA256 f77d06041ca30c78c7b4a7edfca42141a4350fa77f0f41d7395c0f5609e31c66; receipt `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/receipt.json`; rendered Trainer Today screenshot `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/trainer-home-desktop-en.png`. Local synthetic only; hosted identity, physical-device/human, variants and Owner acceptance remain open.

Correction review — Compared the selected Trainer session in the November 30 prototype with current Trainer Today and register return. The prototype has seven example sessions; the connected current fixture uses one assigned synthetic event. Keep event selection and exact return behavior; do not copy prototype data. The 23 Dec shared pane retest collapses the empty inspector only until a Trainer selects a session, then preserves the register action. See docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md and docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/receipt.json. Hosted identity, device and Owner evidence remain open.

Action contract — IMP-J10-A01 · J10-A01; J11-A01 · Current Academy Owner; private synthetic dated planning only · empty; enrolled; full; duplicate; dated assignment · AT-023; AT-024; AT-025; AT-027; AT-034 · Scheduling/fee policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J11, J12, J14

Composition — Trainer Today is an agenda, not an academy dashboard: next assigned session, date/location/group, published roster count, unresolved authorized work and changes to own schedule.

Interactions — Open own next session, attendance register, assigned players and own earnings/statement only through allowed paths; refresh and return to same agenda date.

Roles — Active Trainer membership plus current assignment. No full academy directory, family private notes, academy-wide billing or peer compensation.

Failure — No assignment differs from failed read. Reassignment/revocation clears session access; stale and cancelled events are explicit; no old assignment returns.

Verify — Hosted identity later; assigned/unassigned/removed; two branches; midnight; cancellation; stale; EN/AR 320–1440; open session and exact return.

## S28 · Attendance capture · trainer · open

Original Apex reference — B · application · attendance · Register queue > eligible session > marks and review

Pattern and workflows — XP11 · W16 W17

Historical mapping — apps/web/src/components/qr-workspace.tsx · attendance · register

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-035; AO-036; AO-042; AO-045 · SEC-J12 · D-011; D-012

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — S28 has current local end-to-end and server-boundary evidence, but remains open. The owning `scripts/working-day/test_normal_attendance.mjs --record` suite passed 29 connected checks under Node v24.14.0; its receipt was refreshed after `--check` found stale hashes for current shared CSS and the disposable DB fixture. `--check` now passes. The local production Next/Chromium/IndexedDB/signed-API/PostgreSQL fixture confirms 18 marks under one original, refusal and return, stale/denied scopes, session expiry, lost-reply same-original recovery, retry without duplicate, bilingual/RTL routes and public-worker restart. It is not installed-device or hosted-provider proof. `scripts/attendance/test_api.mjs` passed against the actual route/gateway with synthetic providers (15 budget refusals, 3 invalid requests, cross-origin refusal; `evidence/apex-phase11-attendance-2026-12-21/api.log`). `scripts/attendance/test_boundary.py` passed 7 disposable PostgreSQL 17 cases for mark/reopen/history/replay, eligibility and scope denials, atomicity, concurrency, correction races/revocation, withdrawal ordering, and bounded large-roster/history reads (`boundary.log`). The current integrated real-component Attendance test also passed and its source hash still matches the 21 Dec receipt. Hosted identity, installed-device/human validation, full Signature row variants and Owner acceptance remain open. Keep S28 open. The 360 px action controls were also checked after the shared layout correction: Present, Absent and Unmarked stay distinct and single-line in EN/AR, with no horizontal overflow; see `docs/07-handoff/evidence/apex-phase11-attendance-layout-2026-12-21/ui/`. The 29 connected check receipt was refreshed for the changed CSS. Keep S28 open.

23 Dec matched-reference replay: `docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md` separates the November prototype subset from the current authorized roster. `scripts/working-day/test_family_development_day.mjs` SHA256 `7e1db13900d4dde4311bfb49d5f753b24526dbcd7388bde1368a56e784490883` passed 22 connected EN/AR checks under Node 24.14.0. Current route source `apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx` SHA256 `551ed5cf6ae6d6f1cb634ca84ff2c792c8bbcca75bdfb33ef0544e8613953297`. It verifies selected mark, lost-reply reload/reconcile with the same operation, wrong Trainer and Guardian refusal, allowed Guardian result, 390/360 px EN/AR layout and return to Trainer Today. Exact receipt, log and 24 images are under `docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/current/`. This is local synthetic proof, not hosted, device or human acceptance. Keep S28 open.

23 Dec composite current-production route replay: the same connected workflow passed its Trainer attendance submission/reload reconciliation, 18-player EN/AR phone layout, permission denial and Guardian return checks after the shared ExperienceWorkspace presentation change. Test SHA256 f77d06041ca30c78c7b4a7edfca42141a4350fa77f0f41d7395c0f5609e31c66 and run log `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/workflow.log`. This supplements the separate 29-check attendance receipt and does not replace its boundary tests. Hosted/device/human, row variants and Owner acceptance remain open.

Correction review — The November 30 attendance details show an illustrative 28-capacity subset and prototype-only no-write commentary. The current product loads the authorized 18-player synthetic roster with real mark/review/save, pending recovery and correction. The comparison and 22-check EN/AR local production replay are in docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md; no product behavior was changed in this evidence batch. Preserve the real roster and server guards. Hosted identity, full row variants, device and human acceptance remain open.

Action contract — IMP-J12-A01 · J12-A01; J12-A02; J12-A03 · Current Owner or exact active assigned Trainer; Owner-only direct correction; synthetic published occurrence · complete roster; draft; confirmed; unknown; reconciled; incomplete; closed · AT-035; AT-036; AT-042; AT-045 · D-012; D-011 offline unavailable · docs/06-delivery/attendance-refresh-design-contract.md

Loading and recovery — L08 · Next assigned session then usable roster · Session open; own commit; declared resume; controlled concurrent update · Current online pending/unknown/version/deadline/correction rules retained. Prepared Owner path commits approved local originals atomically;unknown retries the original;confirmed read failure remains confirmed and masks stale mark counts;known loss masks rows. Unsupported commands/roles remain online-only.

December 22 · representative preview · 

Composition — Focused attendance register: session identity and roster count, searchable eligible roster, explicit Present/Absent/Unmarked states, marked/remaining totals, sticky progress and review/commit. Avoid ambiguous icon-only toggles.

Interactions — Scan/manual mark under approved rules, inspect ambiguous match, adjust status, review all marks, commit once, reopen receipt and owner oversight.

Roles — Assigned Trainer; authorized Manager if contract permits; Owner corrections separate. Guardian/Player views are read-only published projections; no write through their portal.

Failure — Repeated scan, ambiguous scan, expired session, removed assignment, stale register and lost acknowledgement must not duplicate or misreport. Uncertain operation reconciles same original.

Verify — 18-row scenario, all status mixtures, duplicate/ambiguous QR, assignment denial, expired membership, lost reply, reload/persisted total, current/foreign actor, mobile and device separately.

## S31 · Evaluation draft/review · trainer · open

Original Apex reference — B · application · development · Coach draft > review before publication

Pattern and workflows — XP12 · W18 W19

Historical mapping — development · draft

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-085; AO-086; AO-087; AO-088; AO-089; AO-090; AO-091; AO-092 · SEC-J16 · D-013

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — The actual production-mode React UI suite passed 13 cases with synthetic identity/HTTP adapters for Trainer draft/review, assignment, Guardian denial and unpublished-draft privacy in EN/AR. The actual API route/gateway passed 33 synthetic budget refusals, 3 invalid requests and cross-origin refusal. The disposable PostgreSQL 17 boundary suite passed 11 role, scope, opt-in, replay, version, pagination and rollback cases. The connected local Next/Chromium workflow passed 22 EN/AR checks with a disposable database, covering draft save, review, privacy, Guardian result, publication/revision/withdrawal and return/recovery. Logs and screenshots: `docs/07-handoff/evidence/apex-phase11-s31-development-2026-12-21/`. This is local synthetic evidence only; hosted identity, physical-device/human behavior, formal Owner acceptance and full row variants remain open. Keep S31 open. After the shared Attendance phone-layout CSS change, the connected local-production `scripts/working-day/test_family_development_day.mjs` rerun passed all 22 EN/AR checks under Node v24.14.0 with a disposable PostgreSQL 17 fixture. At 360 px the 18-player register shows two full actionable rows above the fixed dock with no overflow. Dark phone captures are under `docs/07-handoff/evidence/apex-phase11-s31-development-2026-12-21/connected-layout-retest/`. Hosted identity, installed-device/human behavior, formal Owner acceptance and full row variants remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J16-A01 · J16-A01–A06 · Author reviewer publisher family fixtures · draft; submitted; returned; approved; snapshot; revision; withdrawal · AT-085; AT-086; AT-087; AT-088; AT-089; AT-090; AT-091; AT-092 · D-013; D-004 · docs/06-delivery/i5a-development-feedback-design-contract.md

Loading and recovery — L10 · Personal next session and published goal · Publication; selected period; manual refresh · Unpublished; unavailable; withdrawn access; no profile inference

December 22 · representative preview · 

Composition — One athlete/template/period at a time with category scale definitions, observation fields, draft status, reviewer, publication audience and history. Separate private coach notes from publishable feedback.

Interactions — Trainer drafts/submits; reviewer returns or approves according to current contract; publish exact snapshot; withdraw and inspect history.

Roles — Assigned Trainer can submit within current assignment; only authorized reviewer decides. Guardian sees published permitted snapshot; player access remains gated by S47 policy.

Failure — Incomparable scales, no baseline, private draft, withdrawn sharing, stale template and lost reply remain explicit. Do not expose draft via direct URL/cache.

Verify — Scale validation, per-athlete isolation, revision/snapshot, reviewer authority, Guardian denial/published view, withdrawal, EN/AR, API/DB budget and route checks.

## S44 · Trainer statement · trainer · open

Original Apex reference — B · application · compensation · Own statement > covered session

Pattern and workflows — XP16 · W23

Historical mapping — apps/web/src/components/trainer-compensation-workspace.tsx · compensation · statement

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-063; AO-064; AO-065; AO-066; AO-067; AO-068; AO-069; AO-070; AO-071; AO-072 · SEC-J19 · D-008

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Trainer reads only their approved lines, payouts and payable balance, and requests an own-line correction.

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J19-A01 · J19-A01 · Academy Owner prepares and explicitly approves. Trainer sees only their own approved statement. · missing terms, unverified coverage, review, stale, approved, payout, recovery, correction, scope refusal · AT-063; AT-064; AT-065; AT-066; AT-067; AT-068; AT-069; AT-070; AT-071; AT-072 · D-008; D-007 · docs/02-workflows/trainer-compensation.md

Loading and recovery — L12 · Permitted statement or approval task · Calculation completion; approval/payout; statement open · Calculation pending; stale approval; private field restriction

December 22 · representative preview · 

Composition — Personal earnings statement with period, applicable agreement version, covered sessions, exclusions, adjustments, settled and outstanding amounts and immutable PDF. Drill from each line to own eligible session.

Interactions — Filter period, open a coverage line, view correction history, download own statement and return to statement list.

Roles — Trainer sees own records only; Academy Owner has separate oversight; no peer pay, family billing or other academy financial data.

Failure — Unavailable/stale calculation must not show zero; PDF denial and session removal are explicit; Back restores period and focus.

Verify — Match S43 calculations, substitution/partial payout, correction linkage, foreign Trainer denial, direct URL, private PDF, EN/AR and phone.
