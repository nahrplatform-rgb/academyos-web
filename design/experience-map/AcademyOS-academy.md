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

# Academy Owner and Academy Manager

Use the existing [people](../phases/07-people.md), [operations](../phases/08-operations.md), [domain](../phases/09-domains.md) and [commercial](../phases/05-commercial.md) contracts. Paths below are relative to /[locale]/workspace/[academy]. Match actual source before changing routes. A page concept can be a view or section. Never infer a permission, approval threshold or fee from a design.

## Navigation and composition

Owner daily destinations are Today and Calendar. People groups Players, family relationships and Staff. Training groups Programs, Attendance and Development. Business groups Finance, Compensation and authorized Reports. Operations groups Inventory when delivered, Communications and Support. Management groups Academy settings and AcademyOS subscription. Contextualize media and documents on the relevant authorized record. Show a single current branch when only one is valid. Expose a switch when more are permitted. Do not hide scope on financial or bulk actions.

Desktop Today has date, authorized branch and quick create above summary figures. Place today's timeline in the broad column and actionable exceptions in the trailing column. Put history below. Phone Today starts with the next session or the most consequential interruption, then remaining agenda, attention and actions. Keep quick creation scoped to the visible context. Avoid duplicate dashboard and tasks pages.

## Owner screen recipes

| Screen and entry | First decision and layout | Required action, recovery and return |
| --- | --- | --- |
| A01 Today · home | Date and branch, scheduled sessions, expected players, permitted collection facts and unresolved count. Define whether repeat attendance is counted per event or person. | Open the right event, complete one allowed action, return to same day with updated state. A failed branch read must not produce an empty day. |
| A02 Attention · Today | Rank unresolved schedule, attendance, access, payment and capacity exceptions by impact and time. Each item links to one domain record. | Resolve at source, reconcile list and counts. A filter or dismissal cannot resolve an operational defect. |
| A03 Calendar · calendar | Date navigation, day/week/agenda where supported, program, resource and trainer filters. Inspector shows event, headcount and next allowed change. | Preserve date and scroll. Check conflicts before commit. Show recurrence scope and publication consequences. Keep S23 unresolved exceptions visible under existing policy. |
| A04 Players · players | Search by permitted identifiers, filter group and lifecycle, show result scope, stable rows and inspector. Keep Create adjacent to title. | Page, select, open profile and restore exact query. Test same names, no result and stale membership. Distinguish loaded subset from complete search. |
| A05 Player · players/[player] | Name, permitted identifier, active enrollment, next event, family links, attendance, progress, permitted finance, private documents and history by section. Card is a contextual identity action. | Open the relevant program or player card and return. Avoid unrelated medical or payer detail. Protect QR material. Test archived and out-of-branch access. |
| A06 Add or edit · Players | Identity first, required academy fields next, duplicate candidates before creation. Family link and enrollment are separate recoverable steps. | Save once and reopen the same record. Preserve valid fields on errors. Import preview when authorized separates invalid rows and collisions before any write. |
| A07 Family · players/[player]/guardians | Relationship, invitation, access state, child scope, training opt-in and payer grant are distinct facts. | Verify correct person and child before change. Revoke one relationship and retest sibling, payer and direct links. Never infer consent from acceptance. |
| A08 Programs · programs/[program] | Program identity and sport, season where supported, current roster, capacity, assignment, plan and schedule. | Open plan → review → publish through approved synthetic path. Invalid combinations preserve draft. Return from day change to same program and date. |
| A09 Groups and enrollment · Program | Roster, group, effective dates, eligibility, occupied places and remaining capacity. | Check duplicate enrollment, full capacity and concurrent change. Confirm the same published athlete on assigned roster. Waitlists and transfers require an existing contract. |
| A10 Session · programs/[program]/[day] | Event identity, location, trainer, publication, roster and next permitted operation. Handle multiple events on the same date explicitly. | Use the event ID for attendance. Show change impact. Correctly handle replacement, cancellation and existing attendance. Do not equate a day and a session. |
| A11 Attendance · attendance/[event] | Eligible register and totals. Expose corrections, scan and settings only by authority. | Review pending marks, ambiguous scan and correction history. Confirm the persisted total on reopen. Never auto-resolve an uncertain operation. |
| A12 Development · development | Select athlete and comparable template, period, trainer observation, draft, review and publication state. | Only approved publishable fields reach a permitted relationship. Withhold drafts, internal notes and incomparable trends. Test withdrawal. |
| A13 Finance · billing | Period, currency, invoiced, collected, allocated, outstanding and unapplied amounts. Link each total to its population. | Reconcile all pages. Distinguish missing data, credit and zero. Test another branch and unauthorized account. |
| A14 Family account · billing | Fee assignment → bill generation review → invoice lines → receipts → allocation → remaining balance. | Explain calculation. Test partial receipt, wrong bill, reversal and authorized refund history. Confirm the payer statement without leaking siblings. |
| A15 Compensation · trainer-compensation | Agreement version, applicable dates, actual coverage, effective rate, exclusions, adjustments, approval, settlement and statements. | Explain each rate and total from source sessions. Reconcile substitute and partial payout to own-statement view. Guard duplicate settlement. |
| A16 Staff · staff | Directory, capability, branch, assignments, invitation and access status. Separate employment record from account. | Check expired invite, role and branch changes, revocation, protected ownership and stale tabs. Pay details require separate authority. |
| A17 Subscription · platform-plan | Plan name, current price with currency, paid-through date, renewal method, next action and capacity. Group invoices, claim history, add-ons and billing profile below. | Preserve commercial redirect. Distinguish automatic renewal from manual coverage. At limit explain resolution. Never offer an invalid cancellation. |
| A18 Mobile Today | Branch and date above urgent action, chronological sessions, compact counts and More. No simultaneous empty inspector. | Open an event, switch language, return and recover after interruption. Check long Arabic program and facility names with keyboard visible. |

## Academy operations and settings

- Setup S13–S15. Show required setup as resumable steps. Academy profile, branch, sport, resources, operating rules and season follow the actual sport model. A football pitch is an example, not a universal required field. Protect historical program terms when defaults change.
- Media S33 and privacy S49. Enter through the class event or gallery. Confirm audience, purpose and current consent before display. Recheck access after withdrawal, including direct URLs, thumbnails and caches. No automatic family access to other children.
- Communications S65 and support S35. Preview the effective recipient set privately. Preserve failed delivery versus unread. Restrict ticket context and attachments to authorized viewers. No live sends.
- Reports S48 and privacy operations belong to EX-26. Preserve dimensions, totals, date scope, complete export, holds, request status and access recheck at download. Inventory S34 belongs to EX-27. Preserve branch, unit, movement identity, quantity, correction, concurrency, retry and audit. Do not infer accounting entries.

## Manager S12

Use the same components with server-authorized capabilities. This is a delegated operational view. Confirm actual actor and action links first. If unresolved, document the missing mapping and exercise independent Owner outcomes. Do not create a new grant.

| Surface | Adaptation and negative control |
| --- | --- |
| Today and Calendar | Start in assigned scope. Check branch restrictions on counts, filters, search and deep links. No leakage through All branches. |
| People and staff | Limit fields and edits to delegated responsibilities. Do not expose compensation or sensitive documents through inspector previews. |
| Training | Preserve actual assignment and publication rules. Verify attempts outside scope fail even with a bookmarked event. |
| Finance | Render only explicitly delegated operations. Separate view, record, approve, refund and export permissions. Never inherit ownership or subscription control. |
| Settings and access | Protect sole owner, grants and threshold decisions. Test removal while a form is open, zero scope and return to allowed landing. |

Use Owner and scoped Manager against the same synthetic records. Compare authorized fields, disabled reasons, server response and resulting audit. No new accountant, receptionist or branch administrator roles by implication.


## S11 · Owner workspace · academy · open

Original Apex reference — A · application · home · Academy Owner > Today > scoped sessions and briefing

Pattern and workflows — XP03

Historical mapping — home

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — The refreshed experience-projections and Owner Today evidence includes current rendered EN/AR states; the 21 Dec integrated receipt records the final shared-capture repair and hashes. Evidence: docs/07-handoff/evidence/apex-phase11-integrated-recheck-2026-12-21/receipt.json and owner-home-en-1440.png / owner-home-ar-390.png. This broad Owner workspace screen has no direct action ID, and its exact task denominator and required variants are not reconciled. Keep open.
Current-source matched Owner Today check (22 Dec 2026): compared the rendered Nov 30 home with current EN desktop 1440x1000 and AR RTL phone 390x844. The current projection shows synthetic sessions and actionable task counts; scheduled-place and occupancy values remain unknown because the authorized projection does not supply them. Corrected the unselected preview pane heading to Next published session. Evidence and hashes: docs/07-handoff/evidence/apex-phase11-s11-owner-today-2026-12-22/receipt.json and comparison.md. The current local synthetic Owner Today-to-Attendance suite passed 29 cases and --check, including return, denial, storage failure and original-operation recovery. The refreshed 22-group review, 12 static entry variants, 88 theme checks, experience-map generation/check and whitespace check passed. This does not close S11: complete action/variant denominator, matching data, hosted/device/human/Owner evidence remain open. S23 remains deferred and EX remains held.
23 Dec current-source refresh: the prior S11 component receipt fingerprinted stale experience-workspace.tsx and globals.css. A new pinned Node v24.14.0 run of scripts/experience-projections/test_ui.mjs passed against the current component and CSS; current Owner Today EN desktop/AR phone, role-home, theme and Calendar captures plus source/screenshot hashes are in docs/07-handoff/evidence/apex-phase11-s11-current-2026-12-23/. The 29-check connected Owner Today-to-Attendance route suite was also rerun and its --check passes against current hashes. This is local synthetic evidence only. S11 remains open for complete action/variant denominator, unsupported projections, hosted/device/human and Owner acceptance.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · focused proposal · 

Composition — Apex daily workspace: date + authorized branch + quick create, supported summary signals, broad chronological session timeline and trailing actionable attention. History below. Avoid repeated cards and duplicate Today/Tasks destinations.

Interactions — Open a session/attention item to its source, complete one permitted action, refresh authoritative counts and return to same day/branch/scroll.

Roles — Academy Owner; any Manager view must be explicitly scoped and server-authorized. Branch selector only when multiple authorized branches exist.

Failure — Failed branch read is not an empty day. Partial widgets fail independently. Midnight, branch change and reschedule preserve correct date/timezone and safe return.

Verify — Exact task denominator; EN/AR and full width/theme/phone matrix; branch scoping; failed read vs empty; date rollover; drill-to-source and return; keyboard and focus.

## S12 · Manager workspace · academy · open

Original Apex reference — C · application · resources · Manager concept plus scoped Owner home. Existing manager access is task-scoped in class media; no general workspace and no inherited Owner permissions

Pattern and workflows — XP03 · W24

Historical mapping — resources · manager

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Current-source audit 2026-12-23: the product accepts manager membership and has task-scoped Manager behavior in class-media and gallery routes. There is no dedicated Manager workspace/home route, no S12 action mapping, and the existing route checks do not define a general workspace or imply Owner authority. November marks the Manager concept as not an enabled production capability; December says Manager concept plus scoped Owner home with no inherited permissions. Evidence: docs/07-handoff/evidence/apex-phase11-s12-manager-scope-2026-12-23.json. Keep S12 open pending a bounded approved workflow, policy, data operation and server-side capability.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · representative preview · 

Composition — Keep S12 blocked from normal navigation until a delegated Manager contract is accepted. Once approved, reuse Owner components but show only server-authorized assigned scope and a capability-driven landing page.

Interactions — Only explicitly assigned tasks/actions; scope-aware lists and filters; no generic role switcher that fabricates powers.

Roles — No inherited Owner permissions. Do not create accountant/receptionist/branch-admin roles by implication. Existing grants and D-003/D-021 remain authoritative.

Failure — Revoked scope clears open tabs, saved filters and direct links. Dirty forms stop safely; return to permitted landing. Zero scope is distinct from failed lookup.

Verify — Permission matrix before UI; same synthetic records as Owner; denied server response, count/search/deep-link leakage, role change while open, last-owner and self-escalation controls.

## S13 · Setup checklist · academy · open

Original Apex reference — B · application · admin · Setup checklist and first incomplete step

Pattern and workflows — XP08 · W02

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · setup

Requirements — F0; P1; proposed placement pending D-018; prototype availability separate · AO-003; AO-004; AO-011; AO-012; AO-019 · SEC-J04 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Compared the November 30 interactive checklist and December 22 setup contract with current Academy Owner source. Fixed and replayed crowded progress labels and inline form fields. Current evidence links exact reference/current images, focused Node 24 synthetic UI recovery test and the 22-group review at current product-source fingerprints. S13 remains open for complete screen/action/role variants, branch and timezone/DST cases, hosted identity/RLS, installed device, screen-reader, human and Owner acceptance. See docs/07-handoff/evidence/apex-phase11-s13-setup-2026-12-23/run-04/current-source-evidence.json.

Correction review — The saved setup summary previously repeated long values in the progress row and branch/timezone field labels shared a line with controls. Current Node 24 replay separates step status, keeps values in the saved summary, and stacks fields. See docs/07-handoff/evidence/apex-phase11-s13-setup-2026-12-23/run-04/comparison.md. Full route/state/role, timezone boundary, hosted, device, screen-reader, human and Owner proof remain open.

Action contract — IMP-J04-A01 · J04-A01 · Academy Owner · draft; validation; saved; stale; restricted · AT-003; AT-004; AT-011; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A02 · J04-A02 · Academy Owner · draft; validation; saved; restricted · AT-003; AT-004; AT-012; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A03 · J04-A03 · Academy Owner · incomplete prerequisites; review; initial complete · AT-011; AT-019 · M1-S · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

December 22 · representative preview · J02, J04

Composition — Resumable setup checklist with persisted completion state, current academy identity and ordered required steps. Separate profile, branches/sports, timezone and optional details. Show why a step is required.

Interactions — Save each step, continue, leave and resume from first incomplete persisted item, review before final completion.

Roles — Academy Owner controls setup. Invitee accepts only their own invitation. Do not let setup imply a new Manager grant or auto-create unapproved branches/sports.

Failure — Partial save retains valid fields. Lost reply reopens the original operation; timezone changes protect existing dated records. Failed downstream steps do not erase completed steps.

Verify — EN/AR, phone/desktop, reload/resume, partial failure, duplicate create, timezone and branch references, invitation wrong identity, focus and authorized setup completion.

## S14 · Academy settings · academy · open

Original Apex reference — B · application · admin · Academy settings > permitted edit

Pattern and workflows — XP23

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · settings

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-003; AO-004; AO-011; AO-019 · SEC-J04 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Source/route reconciliation found no general Academy settings route or settings mode. The academy root route renders the authorized initial setup flow. `/attendance/settings` is a separate attendance control surface. Existing M1 action contracts support the bounded Academy Owner initial branch/timezone, bilingual sport and completion actions; they do not authorize general profile, locale, operating-rule or Manager-delegated writes. See docs/07-handoff/evidence/apex-phase11-s14-settings-source-2026-12-23.json. Keep S14 open and gated; do not add fields/actions without accepted schema and permission contracts.

Correction review — No general Academy settings route or settings mode exists in current source. The bounded initial setup actions do not authorize profile, locale, operating-rule or Manager-delegated settings. Keep S14 open and gated; see docs/07-handoff/evidence/apex-phase11-s14-settings-source-2026-12-23.json.

Action contract — IMP-J04-A01 · J04-A01 · Academy Owner · draft; validation; saved; stale; restricted · AT-003; AT-004; AT-011; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

December 22 · representative preview · J04

Composition — Grouped academy settings: identity/profile, locale/timezone/operating rules, authorized branch/sport configuration. Use paired forms only where fields are independent; preserve compact Apex form density.

Interactions — Edit, validate dependencies, preview impact, save once, cancel/reset and inspect last saved state.

Roles — Academy Owner; Manager only for explicitly delegated fields. Platform settings are separate. Do not introduce season, resource or contact writes without schema/contract evidence.

Failure — Dirty close guard, stale conflict, failed save and 403 clear unauthorized edits; retain safe drafts only within the same identity/context.

Verify — Field/permission inventory; EN/AR and 320–1440; validation and dependency cases; conflict/retry; denied context; reload persistence and historical schedule stability.

## S15 · Branches and sports · academy · open

Original Apex reference — B · application · admin · Branches and sports > selected resource

Pattern and workflows — XP23

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · branches

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-003; AO-004; AO-011; AO-012; AO-019 · SEC-J04 · M1 accepted; full sports catalog/archive later

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Compared the November 30 illustrative/read-only two-branch table and December 22 contract with the current Academy Owner setup and enabled-sports view. Local Node 24 component replay confirmed enable of the supported second sport and persistence after reload; disposable PostgreSQL EX-17 and M1 boundary tests passed supported-key/idempotency, historical-program, wrong-role, wrong-academy, conflict and recovery checks. Current source lacks a general branch directory/selection and archive workflow, so those remain open. No Manager grant or broader branch action was inferred. See docs/07-handoff/evidence/apex-phase11-s15-branches-2026-12-23/run-01/comparison.md and current-source-evidence.json.

Correction review — November shows illustrative branch rows and sports. Current source supports one initial branch/timezone plus enabled football/swimming in the Academy Owner setup path, not the requested multi-branch selected-resource directory or archive flow. Keep this open until accepted actions/data/permissions exist. See docs/07-handoff/evidence/apex-phase11-s15-branches-2026-12-23/run-01/comparison.md.

Action contract — IMP-J04-A01 · J04-A01 · Academy Owner · draft; validation; saved; stale; restricted · AT-003; AT-004; AT-011; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A02 · J04-A02 · Academy Owner · draft; validation; saved; restricted · AT-003; AT-004; AT-012; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A03 · J04-A03 · Academy Owner · incomplete prerequisites; review; initial complete · AT-011; AT-019 · M1-S · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

December 22 · representative preview · J04

Composition — Sport and branch directory with selected resource inspector. Model facilities by enabled sport (e.g. pitch or pool/lane only where supported by the product model), not a football-only fixed form.

Interactions — Enable an existing supported sport, create/select branch or resource only where contracted, inspect dependencies, archive only after affected programs/records are reviewed.

Roles — Academy Owner; delegated Manager only with explicit permission. Current sport/branch changes must not rewrite historical programs or infer inventory permissions.

Failure — Referenced resource cannot be silently removed. Failed save retains selection; stale branch/sport change shows dependency conflict and returns to selected resource.

Verify — Actual schema/field adoption first; multi-sport/multi-branch limits, historical data, archive dependencies, role denial, EN/AR/RTL and mobile form.

## S16 · People directory · academy · open

Original Apex reference — A · application · directory · Players > first of 16 > Profile > Close panel

Pattern and workflows — XP05 · W09

Historical mapping — apps/web/src/components/people-workspace.tsx · players

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-013; AO-016; AO-020 · SEC-J06 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current people group uses `scripts/people/test_ui.mjs` (SHA256 58ae2b830cd2d65bc94327a8a2c0901455981c7f1e863105debef8f58faf4078) and covers the player directory, pagination, profile open/close, focus return, search, refresh, denial and retry in a synthetic React/transport harness. The 21 Dec integrated receipt confirms this exact group passed and the shared capture helper fingerprint. The whole S16 route/action denominator and all eight visual variants are not reconciled; keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A01 · J06-A01 · Operator fixture · validation; possible duplicate; saved unverified contact · AT-013; AT-016 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J06-A02 · J06-A02 · Operator fixture · import preview; eligible/duplicate/invalid; partial; reconcile; archive/restore · AT-013; AT-020 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J06

Composition — XP05 directory: heading/create, scoped search and filters, population/result count, stable rows, status and compact trailing inspector. Clearly label current page vs complete results.

Interactions — Search, filter, page, select profile, close/back and restore exact query/row/focus. Keep registration separate from duplicate resolution and enrollment.

Roles — Owner and any explicitly scoped Manager; only permitted identifiers. Hide payer/medical/private fields in list previews.

Failure — No matches differs from failed query. 401 masks private result; obsolete selection aborts; current 403 clears old data; retry preserves query and confirmed create.

Verify — Same-name duplicates, pagination, stable sort, loaded-subset label, selection A→B race, no result, denied/revoked, retry, focus return and EN/AR phone/desktop.

## S17 · Player profile · academy · open

Original Apex reference — B · application · panelContent · Players > selected athlete > Profile > return to same row

Pattern and workflows — XP07 · W09 W12

Historical mapping — apps/web/src/components/people-workspace.tsx · players · profile

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-013; AO-016 · SEC-J06 · D-004; D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current people group exercises selected-player profile entry and return to the same directory context, including current-read and denial/retry cases; `scripts/people/test_ui.mjs` and the integrated 21 Dec receipt are the evidence. The UI harness uses fictional identity/transport and is not the actual route/API authorization boundary. Full profile task scope, direct-link and all eight visual variants are not packeted. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A01 · J06-A01 · Operator fixture · validation; possible duplicate; saved unverified contact · AT-013; AT-016 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J06, J07

Composition — Durable player identity header with enrollment and lifecycle summary; contextual tabs for permitted profile, guardian links, attendance, published development, permitted finance/documents and history. No decorative overview overload.

Interactions — Open event/program/guardian relation from context and return to identical directory row/filter. Use stable player ID and separate subflows.

Roles — Owner/authorized Manager. Expose only allowed child and payer fields. Protect QR; no unrelated medical or sibling detail.

Failure — Archived/out-of-branch and revoked-link deny direct URL; stale panel clears; partial tab failure does not imply empty profile; Back restores directory state.

Verify — Direct-link and cross-branch denial; exact selected row/query after return; fields by role; archive; guardian/payer separation; reload; EN/AR responsive focus.

## S18 · Add/edit player · academy · open

Original Apex reference — B · application · admin · Player edit and validation using existing form controls

Pattern and workflows — XP08 · W09

Historical mapping — apps/web/src/components/people-workspace.tsx · admin · player-edit

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-013; AO-016; AO-020 · SEC-J06 · D-004; D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current people UI group covers bilingual alternate-name/name-correction flows, original-operation recovery and selected lifecycle actions. Source exposes name correction and archive controls, not a general player-edit form covering all S18 fields. Evidence: scripts/people/test_ui.mjs and the `people` result in docs/07-handoff/evidence/apex-phase11-integrated-recheck-2026-12-21/receipt.json. Full edit scope, current server permission/validation and all row variants remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A01 · J06-A01 · Operator fixture · validation; possible duplicate; saved unverified contact · AT-013; AT-016 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J06-A02 · J06-A02 · Operator fixture · import preview; eligible/duplicate/invalid; partial; reconcile; archive/restore · AT-013; AT-020 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J06, J07

Composition — Identity-first guided edit: required academy fields, validation and duplicate candidates before creation; separate sections for family relationship and enrollment. Only fields present in accepted field contracts.

Interactions — Create or correct once, inspect possible duplicates, save and reopen same record. Family link and enrollment are independent recoverable steps.

Roles — Owner and authorized Manager only for allowed fields. No inferred medical, guardian consent, payer or protected identifier editing.

Failure — Duplicate collision, invalid row, timeout and unknown save preserve safe fields and reconcile same original operation. Do not create duplicate after lost reply.

Verify — Field adoption trace; duplicate and same-name cases; role validation; API denial; lost reply; preserved valid values; reopen persisted record; import separate from create.

## S20 · Staff directory/profile · academy · open

Original Apex reference — B · application · directory · Staff list > staff context and assignment

Pattern and workflows — XP05 · W07 W08 W23 W24

Historical mapping — apps/web/src/components/trainer-workspace.tsx · staff

Requirements — F0/P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-017; AO-018 · SEC-J05; SEC-J08 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Current route source maps `/workspace/[academy]/staff` to `TrainerWorkspace` in Owner mode. The 21 Dec trainers group test (scripts/trainers/test_ui.mjs, SHA256 f9c4fecc7fa113bd3c64dbca6ec5e37f1472dc1554358d9b40c95648381b3ce9) exercises a narrow Trainer appointment directory, recipient acceptance, staff profile and end-access recovery through synthetic session/HTTP adapters. This is not the full staff list, assignments or permission matrix. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J05-A01 · J05-A01; J08-A01 · Operator / platform recovery fixture · pending staff; branch transfer; revoked; ownership case · AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-017; AT-018 · D-003 beyond M1; D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

December 22 · representative preview · J05, J08

Composition — Staff directory distinguishes employment/staff record from account identity. Show branch, sport/capability, assignment, invitation and access status; compensation appears only in its own authorized workspace.

Interactions — Search staff, open profile, assign branch/sessions under existing rules, invite/revoke and return to same directory selection.

Roles — Owner; Manager only with explicit delegated staff scope. Trainer may access only own appointment and assigned work, never full staff or peer pay.

Failure — Pending/expired invite, branch transfer, revoked access and stale tabs remain distinct; old trainer loses assignment-based access; return clears unauthorized detail.

Verify — Full staff population and source mapping; Owner/Manager denial matrix; branch change; invitation/revocation; stale open tabs; peer compensation denial; EN/AR responsive.

## S21 · Roles and invitations · academy · open

Original Apex reference — B · application · admin · Roles and invitations > review scope

Pattern and workflows — XP08 · W07 W24

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · roles

Requirements — F0/P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-017; AO-018 · SEC-J03; SEC-J05; SEC-J08 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current trainers component test exercises explicit fictional Trainer appointment review/acceptance, recipient scope, end/revoke and recovery. It does not provide the broader roles/invitations scope in IMP-J05-A01: D-003 beyond M1 and D-021 remain unresolved. Evidence: the `trainers` group in docs/07-handoff/evidence/apex-phase11-integrated-recheck-2026-12-21/receipt.json and scripts/trainers/test_ui.mjs. No role grant was added. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J03-A03 · J03-A03 · Platform Owner · queued; failed; unknown; revoked; reissue · AT-005; AT-006; AT-008 · M1-I · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J05-A01 · J05-A01; J08-A01 · Operator / platform recovery fixture · pending staff; branch transfer; revoked; ownership case · AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-017; AT-018 · D-003 beyond M1; D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

December 22 · representative preview · J03, J05, J08

Composition — Roles and invitations table with person, current membership, role, academy/branch scope, invitation lifecycle and grant history. Put permission explanation before confirmation.

Interactions — Invite, inspect recipient and requested scope, resend/revoke/expire; change only existing supported role/scope; show affected active sessions and return.

Roles — Owner can manage accepted grant boundaries only where authorized. No self-escalation, no last-owner removal, no Manager authority inferred, no role change via visual control alone.

Failure — Wrong identity, expired/consumed invite, delivery pending, last Owner and stale session each get distinct handling; re-open same invite or return to list retaining filters.

Verify — Permission contract first; last-owner/self-escalation tests; stale session; wrong recipient; invite lifecycle; branch-level denial; delivery truth; history and audit.

## S22 · Programs · academy · open

Original Apex reference — B · application · programsView · Programs > selected program > dated session

Pattern and workflows — XP05 · W12 W13

Historical mapping — programs

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-027; AO-029 · SEC-J09 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — The current Programs real-React component run (`scripts/programs/test_ui.mjs`, SHA256 6d535a985bd42d91898fff8063862f7183db28e88609b07ddb513947d7fe786b) passes in the 21 Dec integrated receipt and focused rerun under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/programs/production/`. It covers the 40-date synthetic draft, review, save, date list, direct selected-program entry, EN/AR Back-to-Today hrefs, stale preview, denial, retry and lost-operation recovery. Identity/HTTP are synthetic; this is not Next route/API/database/hosted authority proof, nor all required row variants. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J09-A01 · J09-A01 · Current Academy Owner; synthetic initial branch/sport only · draft; two-date preview; confirmation; generated · AT-021; AT-022; AT-027; AT-029 · Scheduling policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J09

Composition — Program directory with sport/season (only where supported), state, branch/resource, coach and roster summary. Program detail separates plan/recurrence, generated dates, enrollment, publication and history.

Interactions — Create draft → preview full period → review generated dates/capacity → save/publish through supported contract → open dated session and return to same program/date.

Roles — Owner; Manager only with existing approved action. Trainer sees assigned published program schedule, not program administration. Sport type must not imply unsupported resource fields.

Failure — Timezone/date-generation failure retains draft; duplicate dates and capacity conflicts are visible; published history is retained; return to exact program/date.

Verify — 40-date scenarios, varying weekday/time, timezone/DST, failure and pause/resume, direct session identity, role denial, EN/AR and phone/desktop.

## S23 · Calendar · academy · open

Original Apex reference — A · application · calendar · Calendar > weekGrid > dated session > return to same week

Pattern and workflows — XP09 · W13 W14 W15

Historical mapping — calendar

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-023; AO-024; AO-025; AO-026; AO-027; AO-028; AO-029; AO-030; AO-031; AO-032; AO-033; AO-034 · SEC-J09; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Matched November 30 original and current Calendar renders and replay: `docs/07-handoff/evidence/apex-phase11-calendar-2026-12-22/comparison.md`. The original standalone app showed 29 session records; its first published session was opened in EN desktop and RTL phone, with normal motion, detail, actual Back semantics and return to weekly briefing. `original/receipt.json` records source/capture hashes and no browser errors. Current React component test `scripts/experience-projections/test_operations_calendar.mjs` (SHA256 37a5812788f7c0b43460fd5d16444f0e595a2e2bce092784f564b8b63f4811e0) passed 32 EN/AR × Light/Dark × 320, 360, 390, 768, 1024, 1280, 1440 and 1600 layouts, with normal motion, keyboard/pointer selection, focus-preserving Back, bounded period reads, empty/unavailable/denied/partial and moved/cancelled cases, long Arabic and touch targets. It uses a synthetic component transport; it does not navigate the actual localized Next date route under a signed-in Owner or establish production data/permission. Desktop link repetition was corrected by keeping Calendar in the workspace rail and moving Programs to the existing header actions; both links remain in the mobile row. Owner's 19 Dec deferral of calendar-wide exception/completion indicators remains in force; do not add/infer a broader projection or exception authority. Keep S23 deferred and open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J09-A01 · J09-A01 · Current Academy Owner; synthetic initial branch/sport only · draft; two-date preview; confirmation; generated · AT-021; AT-022; AT-027; AT-029 · Scheduling policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J11-A02 · J11-A02 · Operator fixture · scope preview; substitution; cancellation; unresolved reschedule · AT-021; AT-022; AT-023; AT-024; AT-025; AT-026; AT-027; AT-028; AT-029; AT-030; AT-031; AT-032; AT-033; AT-034 · D-006; D-012 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · focused proposal · J09, J11

Composition — Apex Scheduling Studio: period controls, resource/trainer/program filters, calendar canvas and adaptive contextual inspector. Use day/week/month/agenda only where supported; preserve current owner projection and do not add deferred aggregate signals.

Interactions — Navigate date, select occurrence, open session and return same date/scroll/focus. Filters are explicit and scope-preserving; drag actions remain preview/confirm only if approved.

Roles — Owner calendar scope, current authorized branch; Trainer sees assigned resources; Guardian only approved child schedule. No cross-role projection leakage.

Failure — Moved/cancelled/unavailable/partial states differ. Keep stale revision from committing; preserve selected occurrence; no invented “all clear” or exceptions summary.

Verify — Current 24-case matrix; selection/return; timezone; RTL; 320–1600; Light/Dark; conflicts and state labels; confirm deferred S23 indicators remain absent.

## S24 · Session detail · academy · open

Original Apex reference — B · application · panelContent · Calendar > session detail > return to date

Pattern and workflows — XP10 · W08 W13 W14 W15 W16 W23

Historical mapping — calendar · session

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-023; AO-024; AO-025; AO-026; AO-027; AO-028; AO-029; AO-030; AO-031; AO-032; AO-033; AO-034 · SEC-J10; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — The 21 Dec isolated real-Next continuity run in `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/next-continuity-final/` exercised the localized date-planning route from Calendar and Back for EN/AR desktop/phone, retained the selected occurrence/group, and reopened after reload. The route uses a fictional identity/API adapter; an earlier Arabic Appearance keyboard run failed once, then diagnostic and clean runs passed all four cases; the first failure remains preserved under `next-continuity/` and its cause is unconfirmed. The focused Calendar component evidence is linked under S23. Full authenticated identity, all row variants and complete visual/reference comparison remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J10-A01 · J10-A01; J11-A01 · Current Academy Owner; private synthetic dated planning only · empty; enrolled; full; duplicate; dated assignment · AT-023; AT-024; AT-025; AT-027; AT-034 · Scheduling/fee policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J11-A02 · J11-A02 · Operator fixture · scope preview; substitution; cancellation; unresolved reschedule · AT-021; AT-022; AT-023; AT-024; AT-025; AT-026; AT-027; AT-028; AT-029; AT-030; AT-031; AT-032; AT-033; AT-034 · D-006; D-012 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J09, J10, J11, J12

Composition — Session detail is occurrence-centric: event ID, program, sport, date/time/timezone, branch/resource, assigned trainer, publication/lifecycle, eligible roster and next permitted action. A day is not a session.

Interactions — Open exact occurrence from calendar/program/trainer view; inspect roster; jump to attendance or change review only if authorized; return to originating date and filter.

Roles — Owner/authorized Manager for management; Trainer only active assigned occurrence; Guardian/Player only published permitted fields. No roster-wide family exposure.

Failure — Cancelled, moved, replaced, unpublished, revoked assignment and duplicate same-day sessions are distinct. Stale data blocks writes; return retains occurrence and origin.

Verify — Stable event IDs; multiple sessions same date; timezone/midnight; direct route; EN/AR; phone; assignment change; reload; focus and exact opener return.

## S25 · Schedule/change review · academy · open

Original Apex reference — B · application · planning · Planning > change > impact review

Pattern and workflows — XP15 · W13 W14 W15

Historical mapping — planning · change

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-023; AO-024; AO-025; AO-026; AO-027; AO-028; AO-029; AO-030; AO-031; AO-032; AO-033; AO-034 · SEC-J09; SEC-J11 · D-006; D-012

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current `scripts/session-changes/test_ui.mjs` (SHA256 0102a34e72c2e32e6760fd7a27e1566296cfca25729249effc1436092aada0c2) passed in the integrated receipt and focused production run; saved captures/JSON are under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/session-change/`. It covers move/cancel impact review, stale, denied, published-lock and domain refusal, original-operation recovery, failed read, EN/AR and 320/360/926/1440 widths. The connected browser workflow passed both locales using the disposable local PG fixture; see `connected-schedule-browser.txt`. These are synthetic/component or local-fixture checks, not this change route's hosted authority or the complete row variants. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J09-A01 · J09-A01 · Current Academy Owner; synthetic initial branch/sport only · draft; two-date preview; confirmation; generated · AT-021; AT-022; AT-027; AT-029 · Scheduling policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J11-A02 · J11-A02 · Operator fixture · scope preview; substitution; cancellation; unresolved reschedule · AT-021; AT-022; AT-023; AT-024; AT-025; AT-026; AT-027; AT-028; AT-029; AT-030; AT-031; AT-032; AT-033; AT-034 · D-006; D-012 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J09, J11

Composition — Decision review with old vs proposed time/resource/coach, affected roster and downstream impact, reason and clear confirmation. Keep impact summary compact and evidence directly beside the change.

Interactions — Choose one occurrence or explicitly contracted series scope; preview conflicts; enter reason; confirm once; review receipt/history; return to same date/session.

Roles — Owner and only authorized Manager. Trainer requests or views changes only within current assignment contract; no inferred ability to move sessions.

Failure — Stale preview, concurrent change, published lock, conflict, timezone/coverage collision and lost reply preserve original event. Cancel review without mutating.

Verify — Impact calculations, exact series scope, overlap, overnight, published-lock, duplicate request, same-original recovery, denial and selected-date return.

## S26 · Roster editor · academy · open

Original Apex reference — B · application · planning · Planning > roster and eligibility

Pattern and workflows — XP05 · W08 W12 W16

Historical mapping — planning · roster

Requirements — P1/R1; proposed placement pending D-018; prototype availability separate · AO-023; AO-024; AO-025; AO-027; AO-034 · SEC-J10; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current S26 evidence is partial. `scripts/planning/test_ui.mjs` passed in production React mode with synthetic identity/HTTP adapters; its receipt and EN/AR desktop/phone captures are under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/planning-ui/production/`. It covers roster add/remove, review, capacity and staff eligibility, stale/denied/published states, candidate-read errors, lost-reply and same-original recovery, plus return and identity-change guards. `scripts/planning/test_api.mjs` passed against the actual planning API route/gateway with synthetic providers (18 budget failures, 3 invalid bodies and cross-origin refusal); output is in `planning-api.log`. `scripts/planning/test_boundary.py` passed 50 disposable PostgreSQL 17 cases on a clean rerun, including atomicity, capacity/duplicate and last-place race, overlap, role/scope denial, eligibility, bounded reads, SQL budgets, ACL and save/cancel/staff-ending races; the first run's process result was inconsistent with its captured all-pass log, so it was rerun and exited 0. The date-planning route calls `auth.protect()` and validates academy/program UUIDs, but no authenticated real Next route session was exercised here. All row variants, full original-screen comparison, hosted identity and complete Owner acceptance remain open. Keep S26 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J10-A01 · J10-A01; J11-A01 · Current Academy Owner; private synthetic dated planning only · empty; enrolled; full; duplicate; dated assignment · AT-023; AT-024; AT-025; AT-027; AT-034 · Scheduling/fee policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J10, J11

Composition — Roster table with athlete identity, group/eligibility, effective dates, place occupancy, trainer eligibility and capacity summary. Show candidate and selected lists separately; keep last-place availability explicit.

Interactions — Search/select athlete, add/remove with review, preserve draft, inspect impact and reopen persisted roster. No automatic waitlist/transfer feature without contract.

Roles — Owner; Manager only with actual scope. Trainer views own published roster; Guardian/Player see own eligibility/schedule only.

Failure — Duplicate, full capacity, concurrent last place, ineligible trainer, stale program and lost reply are handled before commit; return to same session/program.

Verify — Atomicity and race tests, duplicate, last seat, branch scope, published lock, roster identity after reload, EN/AR, phone, selected-row/focus return.

## S29 · Corrections queue/detail · academy · open

Original Apex reference — B · application · attendance · Corrections > original mark and requested change

Pattern and workflows — XP15 · W17

Historical mapping — apps/web/src/components/correction-workspace.tsx · attendance · corrections

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-037; AO-038 · SEC-J13 · D-012

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current S29 evidence is partial and does not replace the separately scoped 28 October Owner acceptance or reopen ended Trainer access. `scripts/corrections/test_ui.mjs` passed against production React with synthetic identity/HTTP, required reason, cancellation, Owner accept/reject history, duplicate/superseded requests, same-original recovery after lost reply, denial/stale handling, deep-link validation, return/focus and EN/AR 320/360/926/1440 px; captures and receipt are under `docs/07-handoff/evidence/apex-phase11-corrections-2026-12-21/ui/`. `scripts/corrections/test_api.mjs` passed the actual current route/gateway with synthetic providers (21 budget refusals, 3 invalid bodies and cross-origin refusal; `api.log`). `scripts/corrections/test_boundary.py` passed 11 disposable PostgreSQL 17 cases for replay, current authority/fences, races and atomicity, self-review/window closure, direct-correction race, queue bounds and receipt rollback (`boundary.log`). `scripts/working-day/test_family_development_day.mjs` passed all 22 connected local-production Next/Chromium/PG EN/AR checks under Node v24.14.0 with synthetic actors; 360 px phone evidence in the log records 18 players, no overflow, fully visible dock and 3 EN/2 AR actionable rows (`connected.log`). This does not establish hosted identity/API behavior, installed-device or human use, all route-row variants, independent review or formal Owner acceptance. No access was restored and no product source changed. Keep S29 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J13-A01 · J13-A01; J13-A02; J13-A03 · Current Owner or exact active assigned Trainer; Owner-only direct correction; synthetic published occurrence · pending; stale; approve; reject; updated register; expired; requester-ineligible; unknown/reconciled · AT-037; AT-038 · D-003 beyond M1; D-012 · docs/06-delivery/i4c-attendance-correction-design-contract.md

Loading and recovery — L08 · Next assigned session then usable roster · Session open; own commit; declared resume; controlled concurrent update · Current online pending/unknown/version/deadline/correction rules retained. Prepared Owner path commits approved local originals atomically;unknown retries the original;confirmed read failure remains confirmed and masks stale mark counts;known loss masks rows. Unsupported commands/roles remain online-only.

December 22 · representative preview · 

Composition — Correction queue with request age/status, affected session/player, original mark and proposed change. Detail shows trainer reason, current authoritative value, reviewer decision and immutable history.

Interactions — Trainer submits reasoned request; Owner or explicitly authorized reviewer accepts/rejects; return to filtered queue; both roles see permitted outcome.

Roles — Requester cannot approve own request. Guardian sees only the permitted resulting attendance view; no internal request details unless contract says so.

Failure — Stale register, duplicate/superseded request, changed authority and lost decision reply reconcile original. Pending must not change saved attendance.

Verify — Two-account approval, denied self-approval, duplicate, concurrent update, audit result, exact original recovery, revocation, direct link, EN/AR and focus return.

## S34 · Inventory · academy · open

Original Apex reference — B · application · resources · Inventory concept > scoped stock list

Pattern and workflows — XP05

Historical mapping — resources · inventory

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-101; AO-102; AO-103; AO-104 · SEC-J24 · D-017

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Blocked by MP-Q18 / D-017 Product Owner rules for negative stock, adjustment, transfer, units, valuation and purchasing. Current source has no inventory route or authorized movement model; the B/design reference does not authorize a writer. No product or inventory data changed. Keep open and resume after the exact rules are recorded.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J24-A01 · J24-A01 · Inventory capability fixture · known zero; receive; transfer; insufficient; count movement; history · AT-101; AT-102; AT-103; AT-104 · D-017 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L15 · First permitted list then selected record · Record open; reply/movement commit; bounded refresh · Failed stock read not zero; private thread not sent externally

December 22 · representative preview · 

Composition — Keep inventory out of normal navigation until business rules and movement schema are approved. Design later around branch-scoped item directory and immutable movement ledger, not an editable stock total.

Interactions — When authorized: receive/move/adjust with quantity/unit/reason and movement preview; current UI must not expose writes.

Roles — Only an explicitly authorized branch operator/Owner scope. Inventory access does not imply finance/accounting write or purchasing powers.

Failure — Concurrent movement, insufficient balance, wrong unit/branch, duplicate request and reversal need exact contracts before UI. No stock value inferred.

Verify — Close D-017/MP-Q18; approve unit/valuation/purchasing and negative stock; API/DB atomicity; branch denial; idempotency; audit and reconciliation.

## S36 · Fee plans and assignments · academy · open

Original Apex reference — B · application · billingOps · Fee rules and assignments

Pattern and workflows — XP08 · W20

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · fees

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-005

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current-source local synthetic evidence: `scripts/working-day/test_family_billing_day.mjs` passed EN/AR Owner billing and payer workflows on local Next routes with disposable PostgreSQL. It checked effective fee/date proration, invoice generation and duplicate refusal, receipt commit/lost-response recovery using the original operation, statement totals, allocations/credit/unapply, payer grants and foreign/sibling denials, audit and CSV. Rendered variants are separately represented in the unchanged-source 11.7 review capture pack and C1–C5 EN desktop/AR phone Light/Dark evidence. The suite itself uses 1440px desktop only. Row remains open for exact route-matrix evidence, independent/full financial reconciliation, hosted identity, physical device, human usability and Owner acceptance. Receipt: `docs/07-handoff/evidence/apex-phase11-s36-family-billing-2026-12-21/receipt.json`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Academy billing operations as a five-area workbench: Fees, Generate, Receipts, Corrections, Reconciliation. Show scope, period, currency and payer population once; link every summary to source ledger.

Interactions — Set effective fee, review assignments, preview generated bills, issue once, navigate to receipt/allocation and return to same billing context.

Roles — Owner/explicit finance grant; payer-facing Guardian is separate. Fee authority and refund/approval thresholds stay under D-007.

Failure — Proration/rounding, post-freeze payer revocation, duplicate generation and lost reply preserve the original operation; wrong branch/payer denied.

Verify — Full route matrix EN/AR phone/desktop, all fee effective-date cases, duplicate, revoked payer, ledger reconciliation, CSV paging, role denial, hosted/device/Owner.

## S37 · Bill generation review · academy · open

Original Apex reference — B · application · billingOps · Generate bills > review

Pattern and workflows — XP15 · W20

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · generate

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-005

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current local synthetic S37 evidence: the actual Next/API workflow passed EN/AR with disposable PostgreSQL. It froze an explicit child/payer scope, preserved April fee proration against a later May version, enforced Owner-only access, handled post-freeze payer revocation as one issued and one open item, recovered lost freeze and process replies across reload with the same original run, then resumed without duplicates after access restoration. Eight rendered EN/AR 1440/360 Light/Dark screenshots are in `docs/07-handoff/evidence/apex-phase11-s37-bill-generation-2026-12-21/run-1797822335728/`. This is local synthetic evidence only. The matched original finance visual comparison and complete row variants remain open, as do hosted identity, physical device, human usability, full 11.7 reconciliation and Owner acceptance. Receipt: `docs/07-handoff/evidence/apex-phase11-s37-bill-generation-2026-12-21/run-1797822335728/receipt.json`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Bill generation as a staged batch review: selected period, frozen target population, payer scope, preview lines/totals, exceptions and one explicit issue action. Make freeze and issue separate concepts.

Interactions — Freeze eligible population, inspect each exclusion/adjustment, confirm issue once, track progress and open exact generated invoice population.

Roles — Owner only under current billing authority; payer scope is snapshotted and revocation effects follow existing rule. Never allow family role to generate bills.

Failure — Freeze/issue timeout reconciles same run; post-freeze revocation is visible; duplicate processing is prevented; return to same period and batch.

Verify — EN/AR, 1440/360, Light/Dark, exact population, fee version effective dates, revoked payer, duplicate, lost operation/reload, ledger reconciliation, hosted and Owner.

## S39 · Receipt entry / detail · academy · open

Original Apex reference — B · application · billingOps · Receipt entry and allocation

Pattern and workflows — XP14 · W21 W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · receipts

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-007; D-010

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Node 24 local synthetic route test passed in EN/AR for verified manual cash/bank receipts, explicit bill allocation, same-original lost-reply recovery, correction/unapply, exact ledger arithmetic, foreign-write denial, payer scope and CSV; the AR phone layout assertion found no horizontal overflow or fixed-nav overlap. The original B state is a design-only Receipts tab; the current actual receipt form is compared in `docs/07-handoff/evidence/apex-phase11-s39-receipt-entry-2026-12-21/run-01/receipt.json`. Its broader Academy billing work area leaves an information-architecture discrepancy open, so no visual pass is claimed. Hosted, device, human and Owner acceptance also remain open. Test: `scripts/working-day/test_family_billing_day.mjs`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Keep Receipts as a clear section of the unified billing workbench with receipt list, status, source method, payer, currency, date and allocation summary; open selected receipt in contextual inspector. Do not leave it as a disconnected form.

Interactions — Record permitted manual receipt, explicitly allocate to invoice(s), inspect unapplied remainder, correct/unapply with reason, download permitted CSV, return to original billing context.

Roles — Authorized Owner/finance operator only; payment allocation does not grant refund or provider reversal authority. Payer sees only permitted statement.

Failure — Duplicate receipt/lost reply uses same operation; wrong bill/foreign scope denied; unapply leaves audit and correct balance; unknown settlement remains unknown.

Verify — Fix information architecture against real route, EN/AR 320–1440, ledger arithmetic, partial allocation, unapply, duplicates, same-original recovery, role denial, CSV.

## S40 · Correction / refund · academy · open

Original Apex reference — B · application · billingOps · Correction and refund review

Pattern and workflows — XP15 · W21 W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · corrections

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-007; D-010

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current-source S40 inspection on 21 Dec 2026 compared `billingOps` → Corrections in the original HTML with the real billing workspace and route. The original calls this linked charge/allocation correction review and explicitly says it does not implement refunds or the financial engine. Current signed billing actions are grant, assign, issue, receipt, credit and unapply; there is no family refund action. The current component and owning test hashes match the S39 local route receipt exactly; that synthetic route test verifies a reasoned charge credit, explicit allocation unapply, resulting totals, one-time behavior and payer/foreign-scope boundaries. Evidence: docs/07-handoff/evidence/apex-phase11-s39-receipt-entry-2026-12-21/run-01/receipt.json. D-007 authority, thresholds, refund destination, partial-refund and accounting-document policy remain open; refund and payment reversal cases are not implemented or passed. Keep open. Current-source run-13 reran the synthetic family billing workflow through credit/unapply and reconciliation; EN/AR passed. Combined S41/P6 receipt: docs/07-handoff/evidence/apex-phase11-s40-s41-correction-reconciliation-2026-12-21/run-15/receipt.json. This still does not implement refunds or payment reversals; D-007 and D-010 remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Separate charge correction/credit and allocation unapply from refunds/payment reversals. Show original charge, related invoice, reason, affected balances and resulting credit; label “refund” only after policy and provider flow exist.

Interactions — Review correction, enter reason, unapply allocation or apply authorized credit; future refund requires separate approval and provider/accounting receipt.

Roles — Only current authorized finance actor. No threshold or refund power from UI; Academy Manager not assumed. Guardian view is read-only with separate payer permission.

Failure — Wrong payer, stale amount, duplicate correction, partial refund and unknown provider outcome stay blocked until D-007/ D-010; return to original invoice/receipt with history.

Verify — D-007 policy, partial refund/provider reversal, ledger postings, approval thresholds, one-time recovery, reconciliation and separate credit vs cash refund tests.

## S41 · Finance reconciliation · academy · open

Original Apex reference — B · application · billingOps · Reconciliation totals and source records

Pattern and workflows — XP13 · W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · reconcile

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-007

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current local synthetic statement evidence verifies posted bill/receipt/credit/unapply row arithmetic and totals after those operations; see docs/07-handoff/evidence/apex-phase11-s39-receipt-entry-2026-12-21/run-01/receipt.json (component and owning test hashes match current source). It does not establish net-cash reconciliation across confirmed refunds or payment reversals, provider-reference reconciliation, every screen/variant or the whole S41 route. D-007 / D-010 dependent cases remain open; keep open. Current-source run-13 passed the focused five-section billing route in EN/AR with totals, receipt recovery, payer/foreign-scope denials, Back/Forward and keyboard phone ledger. Dark selected-tab and Appearance controls passed >=4.5:1 contrast and no-transition assertions. Screenshots and details: docs/07-handoff/evidence/apex-phase11-s40-s41-correction-reconciliation-2026-12-21/run-15/receipt.json. Refund/reversal and provider reconciliation remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Finance reconciliation with period/currency/branch, invoiced, receipts received, allocated cash, unapplied receipts, credits and outstanding balance as separate columns. Every total links to its population and ledger entries.

Interactions — Filter by period/payer/method, inspect discrepancy, drill to bill/receipt/correction, export complete permitted snapshot and return to same filters.

Roles — Owner/explicit finance role only. Do not expose family data or platform subscription cash here. Refund totals remain absent until authorized data exists.

Failure — Partial page totals cannot masquerade as grand totals; failed cursor retry preserves scope; stale period and currency mix are explicit.

Verify — Cross-page reconciliation, pagination, rounding, multi-currency policy, credits, provider references/refunds later, EN/AR Light/Dark, denial, CSV and audit.

## S42 · Trainer contract · academy · prior verification, recheck candidate

Original Apex reference — B · application · compensation · Trainer terms and effective rates

Pattern and workflows — XP16 · W23

Historical mapping — apps/web/src/components/trainer-compensation-workspace.tsx · compensation · terms

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-063; AO-064; AO-065; AO-066; AO-067; AO-068; AO-069; AO-070; AO-071; AO-072 · SEC-J19 · D-008

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Owner verifies coverage and assigns versioned synthetic per-session terms.

Review note — Local S42 acceptance is verified against the original compensation Terms state. The connected disposable database workflow passed EN/AR, role and foreign-scope denials, versioned effective terms, four URL-selected tasks, history/focus recovery and the desktop/phone Light/Dark matrix. Final captures also verify Arabic task labels and Save terms above fixed phone navigation. The original illustrative EGP amounts were not copied. This closes only S42 local screen evidence. S43, S44, both compensation route rows and all hosted, device, human, independent and Owner acceptance gates remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J19-A01 · J19-A01 · Academy Owner prepares and explicitly approves. Trainer sees only their own approved statement. · missing terms, unverified coverage, review, stale, approved, payout, recovery, correction, scope refusal · AT-063; AT-064; AT-065; AT-066; AT-067; AT-068; AT-069; AT-070; AT-071; AT-072 · D-008; D-007 · docs/02-workflows/trainer-compensation.md

Loading and recovery — L12 · Permitted statement or approval task · Calculation completion; approval/payout; statement open · Calculation pending; stale approval; private field restriction

December 22 · representative preview · 

Composition — Versioned Trainer agreement: scope, effective dates, rate type/currency, eligible coverage, exclusions, adjustments and history. Never copy the original illustrative EGP figures.

Interactions — Create/review new terms using current accepted operations, compare versions, schedule effective date, save and inspect impact before pay run.

Roles — Academy Owner only to set terms; Trainer reads own applicable agreement. No peer terms or retroactive change unless contract permits.

Failure — Stale term, overlapping effective periods, assignment change and lost save retain old terms and reconcile same original; return to terms list.

Verify — Rate/date version cases, four task URLs, trainer/owner denial, history, focus, EN/AR phone/desktop Light/Dark, current source hashes and hosted/Owner separately.

## S43 · Compensation run · academy · prior verification, recheck candidate

Original Apex reference — B · application · compensation · Compensation run > approval

Pattern and workflows — XP16 · W23

Historical mapping — apps/web/src/components/trainer-compensation-workspace.tsx · compensation · run

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-063; AO-064; AO-065; AO-066; AO-067; AO-068; AO-069; AO-070; AO-071; AO-072 · SEC-J19 · D-008

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Owner prepares, explicitly approves, corrects and reconciles a fictional partial payout.

Review note — Local S43 Pay run screen evidence is verified against the original and current-source EN/AR, desktop/phone, Light/Dark matrix. The connected fictional workflow passed terms, coverage, stale refusal, approval, payout, correction, statement arithmetic, exact-original recovery, private PDF and role/scope denials. This closes only the S43 local screen row. The compensation route rows, S44, hosted/device/human/independent/Owner gates, broader Phase 11.7 and deferred S23 remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J19-A01 · J19-A01 · Academy Owner prepares and explicitly approves. Trainer sees only their own approved statement. · missing terms, unverified coverage, review, stale, approved, payout, recovery, correction, scope refusal · AT-063; AT-064; AT-065; AT-066; AT-067; AT-068; AT-069; AT-070; AT-071; AT-072 · D-008; D-007 · docs/02-workflows/trainer-compensation.md

Loading and recovery — L12 · Permitted statement or approval task · Calculation completion; approval/payout; statement open · Calculation pending; stale approval; private field restriction

December 22 · representative preview · 

Composition — Pay run workbench: pay period, covered sessions, applied term version, exclusions, adjustments, totals, approval, payout and immutable result. Show every total back to actual source sessions.

Interactions — Prepare, review, approve, record payout under current rules, issue private statement/PDF, correct through linked action and return to run/period.

Roles — Owner manages; Trainer sees only own statement and may use only accepted correction flow. Do not show another Trainer payout or imply self-approval.

Failure — Stale coverage/terms block run; partial payout, duplicate approval and lost response reconcile same original; corrections preserve original paid history.

Verify — Substitute/partial coverage, retroactive term, rounding, partial payout, correction, duplicate, private PDF access, EN/AR five widths/themes and domain/hosted/Owner.

## S45 · Academy subscription · academy · open

Original Apex reference — A · commercial · ownerOverview · Academy Owner > Northfield > Overview and ownerPanel > Invoices & receipts > View INV-1001 > close

Pattern and workflows — XP17 · W03 W04 W05 W06

Historical mapping — apps/web/src/app/[locale]/workspace/[academy]/platform-plan/page.tsx · subscription

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-073; AO-074; AO-075; AO-076; AO-077; AO-078; AO-079; AO-080; AO-081; AO-082; AO-083; AO-084 · SEC-J20 · D-009; D-010

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J20-A01 · J20-A01 · Academy Owner issues a prepaid invoice, submits a private claim and reads historical records. Platform Owner reviews proof, reconciles settlement and finance and inspects the scoped audit. · unassigned, trial, due, grace, restricted, active, pending, rejected, settled, expired, superseded, expired proof, unapplied credit, uncertain outcome · AT-073; AT-074; AT-075; AT-076; AT-077; AT-078; AT-079; AT-080; AT-081; AT-082; AT-083; AT-084 · D-009; D-010 · docs/02-workflows/platform-billing.md

Loading and recovery — L13 · Current permitted plan/invoice and actionable status · Settlement; assignment; trial transition; explicit refresh · Pending proof; incompatible downgrade; unknown payment

December 22 · focused proposal · 

Composition — Owner subscription overview: plan/version, currency/price, paid-through date, manual/automatic renewal mode, status, capacity and immediate next action. Group invoices, proof, add-ons and history below. Keep cancellation separate from deletion.

Interactions — View current agreement, compare allowed offers, propose/accept changes via existing flow, issue prepaid invoice, submit private proof, inspect claim/settlement and return to academy context.

Roles — Academy Owner only for own academy. Platform Owner manages catalogue/review on platform side. Do not imply auto-renewal or payment provider capability where manual prepaid coverage applies.

Failure — Pending proof is not paid; rejected proof has reason/resubmit; unknown payment reconciles same original; at-limit/downgrade cannot silently remove records. Preserve commercial origin on return.

Verify — EN/AR, five widths, Light/Dark, role denial, proposal/acceptance, agreement version, manual vs automatic renewal wording, proof/recovery, capacity, invoice and private PDF.

## S48 · Reports / export jobs · academy · open

Original Apex reference — B · application · resources · Reports > authorized result and export status

Pattern and workflows — XP13 · W24

Historical mapping — resources · reports

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-109; AO-110; AO-111; AO-112 · SEC-J25 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J25-A01 · J25-A01 · Scoped export capability fixture · freeze manifest; queue; progress; failed; resume; ready; complete local CSV; expired · AT-109; AT-110; AT-111; AT-112 · Metric/retention policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L16 · Defined summary or acknowledged export job · Filter; source update/version; job progress · Incomplete export not success; job retry or expired download

December 22 · representative preview · 

Composition — Future report builder with authorized dimensions/period/branch, population definition, source freshness, totals, preview and export job status. A report result must not imply complete dataset until job receipt says so.

Interactions — Choose permitted report, inspect filters/population, request export, track queued/running/complete/failed/expired, download complete snapshot and return to filters.

Roles — Owner or explicitly authorized Manager; Platform Owner only platform-scoped aggregates. Family export limited to own subject/grant. No new report entitlement implied.

Failure — Partial dataset, stale source, expired export, denied scope and retry remain distinct; no partial CSV labeled complete; preserve exact query and result receipt.

Verify — EX-26 policy, row counts, pagination, completeness, role scoping, expiry, retry, locale/currency/timezone, audit and file access revocation.

## S66 · People import preview/results · academy · open

Original Apex reference — B · application · admin · Import > preview and row result

Pattern and workflows — XP08 · W09

Historical mapping — admin · import

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-013; AO-020 · SEC-J06 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: scoped directory; duplicate review; relationship review; import result list

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A02 · J06-A02 · Operator fixture · import preview; eligible/duplicate/invalid; partial; reconcile; archive/restore · AT-013; AT-020 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · 

Composition — Import preview with file/source, field mapping, row eligibility, duplicate collision, validation errors and explicit write count. Results table links back to source row and final record.

Interactions — Upload/choose file, map fields, preview, filter valid/duplicate/invalid, resolve allowed conflicts, confirm one batch and inspect per-row outcome.

Roles — Owner or approved Manager/import authority only; branch/record scope enforced. Do not mass-create family links or payer/consent grants by import.

Failure — Partial import, retry and unknown batch must reconcile per-row original IDs; invalid rows do not block unrelated valid rows if contract says partial; no blind re-upload.

Verify — D-003/D-004/D-015, sample CSV, encoding/RTL, duplicate and invalid, partial failure, idempotency, row reconciliation, role scope and export receipt.
