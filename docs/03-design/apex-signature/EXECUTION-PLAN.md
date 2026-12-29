# AcademyOS Apex implementation and verification plan

**Players integration · ten local checks passed.** Follow the [merged candidate evidence and execution order](../../06-delivery/players-integration.md). Staging database applied and verified, 13 of 13 migrations. Follow the [staging plan](../../06-delivery/integrated-staging.md) for Owner-controlled web promotion and signed-in acceptance.

**Web promotion review** · [PR #37](https://github.com/nahrplatform-rgb/academyos-web/pull/37) combines the preserved AcademyOS and Players work. Verify [checks on the latest revision](https://github.com/nahrplatform-rgb/academyos-web/pull/37/checks) before the Owner merges. Keep auto-merge off. The staging migrations are complete. After the Owner promotes, confirm the deployed revision and verify signed-in roles and device flows before closing acceptance.

**PR #37 verification update · 29 December.** The local Players P1–P8 browser run passed on the integrated app. Foundation now runs it separately from the EX02 navigation regression suite. The workspace retry keeps keyboard focus during verification and moves it to the new heading on success. See the [verification scope](../../06-delivery/integrated-staging.md#web-candidate-checks) and confirm green checks on the exact PR head before Owner action. A preview does not establish hosted role acceptance.

**Pre-merge baseline.** [Independent audit](../../06-delivery/players-independent-audit.md) on application commit `9940104a` recorded the original ten gaps. The integration report above supersedes that status.

**Historical report · [Players local review](../../06-delivery/players-local-review.md)** — Independent P1–P8 audit & local acceptance passed at `9d8c6c3a` (`codex/players-module-local-20261229`). Separate unpublished `OwnerPlayersApp.tsx` redesign remains uncommitted in `/Users/moamenghareeb/AcademyOS` and outside this candidate. Promotion remains exclusively with the Owner.

**11.7 focused Owner request · [Player program billing](../../06-delivery/player-program-billing.md)**. Repeat the three-role browser test from Owner program creation and finalization through roster enrollment, bulk publication, billing, Guardian proof, Owner approval, final receipt and Trainer attendance. Check the hold before payment, while pending and after partial settlement. Verify persisted attendance. Open each account through the Family billing list throughout lifecycle testing. Check the Players → Billing shortcut separately. The focused local run covered one player sidebar for Subscriptions and Payments & history. Repeat with a partial receipt, switch sections, check the amount and reload to verify both receipts. Check direct payment stays open and Arabic phone layout remains usable. The local lifecycle regression now covers due monthly renewal, invalid freeze dates, freeze and resume, dismissed and confirmed self-pay cancellation, retained charges, and a program return after skipped months. The separate Guardian stop-renewal check passed with unchanged current coverage and ledger. The local account list regression passed with delayed billing data, five additional reloads and a failed balance request followed by Refresh. Retain these checks in the lifecycle test. **[Staging release prepared locally](../../06-delivery/player-billing-staging-release.md) · 28 December 2026.** Use database branch tip `51b48306` before web branch tip `dea986a7`. The latter adds local tests and evidence to unchanged application `06f857bb`. The full local Owner, Guardian and Trainer billing journey passed on the candidate, including 15 published dates, holds until settlement, persisted attendance and a return with one new charge. English and Arabic family billing passed separately. Repeat these on staging with two Owner sessions and check the academy date at midnight. Backup restore, rollback and 11 migrations passed locally. Owner promotion and three-role staging acceptance remain open. Use the Family billing list. The redesigned Players shortcut remains outside this isolated candidate. Keep the broader checkpoint order.

**Current priority** · [Stabilization R0–R4](../../06-delivery/STABILIZATION.md) precedes Wave 3 Inventory and Shop. During 11.7 verify Platform Owner first, then Academy Owner module by module, then connected journeys, Trainer and Guardian review and integrated verification. R numbers are acceptance categories. Apply the linked ownership and lifecycle rules. This supersedes older portal orders. Follow the live checkpoint, preserve completed work and require each stabilization check at 11.8.


See [Owner delivery intake](../../07-handoff/evidence/owner-intake.md) and [module execution and acceptance cases](../../06-delivery/STABILIZATION.md#per-module-procedure). Begin with the current checkpoint. Apply the chapters below within that scope.

Use the shared Apex design system and real user journeys. [Historical references](APEX-VERSIONS.md) are optional for specific unresolved questions. During 11.7 follow stabilization order. Screen IDs track coverage only.

Follow the [composition and review order](UIUX-REFINEMENT.md#composition-and-review-order) throughout Apex and later EX UI work. Start with the user decision and rendered workflow. Rebuild unsuitable presentation while preserving behavior and authority. Inspect and replay focused corrections before expensive regression and capture refreshes.

Within 11.7 prioritize [UI/UX refinement](UIUX-REFINEMENT.md) before final consolidation. Resume the first unfinished outcome from the live checkpoint. Apply the same quality criteria to subsequent UI work.

[Mandatory full-app reconciliation](RECONCILIATION.md) covers earlier completions, shared surfaces and all portals before the Apex handoff.

For UI work apply the [Apex fidelity contract](experience/fidelity.md). Evaluate the rendered task against the shared system and record outcomes and gaps. Apply the [product experience contract](experience/README.md) throughout this plan. Use [portal assignments](experience/screens.csv), [shared patterns](experience/patterns.md), [connected tasks](experience/journeys.md) and [refactoring and delivery](experience/delivery.md) within the current stage. The [route map](experience/alignment.md) explains scope. Existing closure gates govern progression.

**Scope** · The whole AcademyOS experience across public entry, Academy Owner, Platform Owner, Trainer, Guardian, and all other actually granted roles, including desktop, mobile, English, Arabic RTL, personalization and recovery.

[Universal prompt](../../../CONTINUE.md) · [Apex instructions](../../../APEX-START.md) · [Current Apex step and evidence](../../07-handoff/apex-current-checkpoint.md) · [Design system](DESIGN-SYSTEM.md) · [Implementation mandate](IMPLEMENTATION-MANDATE.md) · [Product tracker](../../06-delivery/experience-execution.csv)

## Module redesign and acceptance

Apply this to every existing, previously signed-off, shared and future module when its turn comes, including nested pages, dialogs, drawers, empty states, deep links and later EX delivery. The [stabilization order](../../06-delivery/STABILIZATION.md) controls sequencing. Keep a single checkpoint. Work one user outcome through design, implementation and verification before moving on.

### Decision authority

The implementing agent may change navigation, information architecture, visual hierarchy, interaction patterns, functional workflows and supporting read or write paths within the approved business scope. A technically working implementation can still fail usability. Rebuild unsuitable presentation, combine fragmented steps, split overloaded screens or replace the flow entirely when justified. Preserve legitimate capabilities, deep links, history, audit records, financial rules, server authorization and tenant isolation. Keep the existing design foundations and localize feature styles. Avoid cosmetic rewrites of successful flows.

Act independently on ordinary design choices. Ask the Owner only when the answer changes pricing, contracts, posting or refund policy, authority, privacy, retention, destructive powers, paid services or material product scope. Never infer a policy from a mockup or a missing button. Keep undecided paths open and continue independent cases. No deployments, external delivery or real transfers.

### Design and delivery loop

1. Define the actor, starting point, decision, required information and observable end state. Start from a realistic task, including an exception. Walk the current UI unaided before consulting implementation details. Note unnecessary searches, repeated entry, misleading terms, disconnected steps, hidden prerequisites and lost context.
2. Trace the underlying states, transitions, data source and permissions. For every state establish what happened, what is affected, what can happen next, who can act and how to recover. Verify absent capabilities against approved scope. Add a missing step needed to finish an existing job. Keep unrelated future features deferred.
3. Sketch the shortest safe flow in the existing evidence row. Decide what belongs in the list, summary, detail, contextual action or dedicated page. Keep frequent actions close to their records. Use a drawer for a bounded edit and a dedicated page for complex comparison or history. Avoid stacked dialogs, duplicate entry points with different behavior and workflows that force a restart to change one field.
4. Show the selected record, current state, cause and best eligible next action first. Use compact summaries and readable dates, currencies and quantities. Keep advanced controls secondary. Replace internal keys, raw enum labels and UUID entry with scoped searchable choices, dates, names, references and balances. Retain internal IDs in application state. Distinguish unavailable data, zero and unlimited. Avoid decorative empty space, oversized blank forms and disabled controls without explanations.
5. Implement the improved flow in the owning feature. Preserve record selection, filters, scroll, focus, working drafts and the correct return path across cancel, reload, Back and locale changes where appropriate. Prevent stale selections when switching academy, payer or child. Show consequences before commitment, pending feedback during save and a durable result afterward. Reconcile uncertain outcomes before retry. Respect reduced motion and avoid layout jumps.
6. Replay the original task and a realistic failure using authorized synthetic records. Validate the actual result from a fresh read, unauthorized denial, recovery, and adjacent consumers. Check the rendered states under the [per-module procedure](../../06-delivery/STABILIZATION.md#per-module-procedure). Rework a technically successful flow if the user still needs database knowledge, guessed steps or external instructions.
7. Record three separate verdicts in the existing evidence log. **Product completeness** covers the required lifecycle and exceptions. **Experience quality** covers clarity, effort, hierarchy, accessible interaction and return. **Engineering correctness** covers persisted effects, boundaries, retries and regressions. For each give pass, fail, blocked or unverified with a short observation. Include before/after friction, test evidence and remaining risk. Do not close on an average, screenshot, build or successful click. Escalate decisions and material exceptions, never routine screen-by-screen approval.

## What success looks like

An academy owner can tell what needs attention, understand money and capacity, perform a task and return exactly where they started. A platform operator can move from a portfolio signal to the right academy and decision. Trainers see their work. Families understand the next session, published progress and their own bills. Each role gets a deliberate starting point. The product feels like one system because the same tasks use the same hierarchy, words, controls and recovery behavior.

The AI owns ordinary comparisons, fixes, regression checks and evidence. The Owner sees three short milestone reviews, consequential trade-offs and required release decisions. Individual screenshots and test output remain available on demand. Do not build another review portal to begin this work.

**On resumption** · Read the [live step](../../07-handoff/apex-current-checkpoint.md), the [ten product quality rules](../../06-delivery/master-plan-v2/product-outcomes-and-simplicity.md#ten-product-quality-rules) and the relevant chapter. For late-stage work, jump to the [Phase 11 sequence](phases/11-closure.md#remaining-work). The first pilot and archived instructions describe earlier work.

**How to choose improvements** · Start with the [five customer tasks](../../06-delivery/master-plan-v2/product-outcomes-and-simplicity.md#five-tasks-to-measure). Favor fewer steps, clearer first choices and useful results on the intended device. Resolve access, money, data loss and false-success risks first. Then address common failures across tasks before isolated polish. Retain the full screen and workflow inventory. The five tasks guide prioritization and human evaluation.

## Detailed phase instructions

For each step, read the linked chapter alongside the corresponding summary below. The chapter gives the exact work, real source and test starting points, examples, failure cases, evidence and a stopping point. Use the links to open only what this task needs. The [current checkpoint](../../07-handoff/apex-current-checkpoint.md) holds the position across clients. These chapters describe planned work. Only a linked receipt can establish that a case was exercised.

| Phase | Open this chapter | Result to produce |
| --- | --- | --- |
| 0 | [Portable handoff](phases/00-continuity.md) | Reopen the right checkout, preserve unfinished work and rehearse interruption recovery. |
| 0.5 | [Model choice and cost control](phases/00-5-ai-execution.md) | Prepare a small brief, qualify the visual reviewer and set ownership, repair and spending limits. |
| 1 | [Original Apex references](phases/01-reference.md) | Reconstruct S45 and its interaction path, then establish the ten examples used to evaluate the app. |
| 2 | [Routes and workflow coverage](phases/02-coverage.md) | Join real entry points to roles, states, actions and existing acceptance cases. Resolve aliases and gaps. |
| 3 | [Shared components](phases/03-components.md) | Measure and rebuild hierarchy, layout, controls, data presentation and overlays on a real route. |
| 4 | [Verification and correction](phases/04-verification.md) | Run comparisons, behavioral checks, failure injections, scoring and review with defensible evidence. |
| 5 | [Commercial workflows](phases/05-commercial.md) | Deliver subscription, platform portfolio, payment review, catalog and admission. Present milestone A. |
| 6 | [Workspace and appearance](phases/06-shell.md) | Verify tabs, search, context, layout, accessibility, preferences and interrupted navigation. |
| 7 | [People, staff and setup](phases/07-people.md) | Connect directories to profiles, relationships, invitations, appointments and scoped access. |
| 8 | [The academy day](phases/08-operations.md) | Connect Today, Calendar, planning, publication, registers, QR and corrections. Present milestone B. |
| 9 | [Finance and specialist workflows](phases/09-domains.md) | Reconcile three ledgers, development, Gallery, support, exports, privacy, inventory and service boundaries. |
| 10 | [Entry, portals and devices](phases/10-roles.md) | Prove real entry paths, Trainer and Guardian work, bilingual mobile behavior and prepared experiences. |
| 11 | [Whole-app acceptance](phases/11-closure.md) | Stabilize the candidate, simplify everyday work, verify the connected stories and present observed usability and gaps at milestone C. |

### How a client chooses its next task

For [full-plan continuation](../../../CONTINUE.md), run `python3 scripts/continue_academyos.py` first. Apply the steps below on the Apex route. On the EX route go directly to the indicated batch, applying the same design and [first-release priorities](../../06-delivery/master-plan-v2/first-release.md). A blocked or inconsistent result requires its named resolution. Retain unrelated work and the paused Review Hub.

1. Read the [Apex recovery instructions](../../../APEX-START.md). Check the scope of the latest request before acting. Run the status check from the AcademyOS root. If interrupted, inspect actual files and receipts before repeating a step.
2. Apply **Phase 0.5** inside the first task and again when the client, model, risk or ownership changes. This is preparation for the existing phase. Keep the checkpoint's whole phase number and put the precise substep in its Step field. The reusable prompt stays the same.
3. Resume the exact substep in the checkpoint. For the initial pilot only, use **S45** and follow 1 → 2 → 3 → 4 → 5A. Reuse the method for 5B and 5C. If the checkpoint is further ahead, keep earlier gaps visible and return to a case when affected inputs, risk or reachability warrant it.
4. For every affected surface apply the [verification chapter](phases/04-verification.md), including states, accessibility, authorization and interaction evidence. An existing test name is a starting point. Inspect its assertions, fixtures and prerequisites before relying on it.
5. Use the chapter's case identifiers to find an instruction again. Preserve all official EX, MP, IMP, AT, WD, loading and security identifiers in the registers. Chapter identifiers are local references for this plan only. Record results in the existing receipt and coverage index. No second priority queue or additional dashboard is needed.

**Reading shortcuts.** [One-task brief](phases/00-5-ai-execution.md#the-brief) · [Route planning table](phases/02-coverage.md#current-route-planning-table) · [Record one result](phases/04-verification.md#record-one-result) · [First commercial comparison](phases/05-commercial.md#5a-academy-owner-subscription) · [Owner summary](phases/11-closure.md#the-owner-summary)

## Quick navigation

| Stage | Read when needed | What the Owner sees |
| --- | --- | --- |
| Set up continuity | [0 · Handoff](#phase-0--portable-handoff-and-protection-of-existing-work) | One prompt and a reliable restart point |
| Prepare the first real workflow | [1 · References](#phase-1--recover-the-original-design-and-interaction-references) / [2 · Coverage](#phase-2--map-the-full-product-to-user-tasks) / [3 · Components](#phase-3--establish-the-reusable-apex-components) / [4 · Verification](#phase-4--make-the-ai-verify-and-correct-its-own-work) | Only material decisions |
| Show the design in working software | [5 · Commercial](#phase-5--prove-the-approach-on-the-three-commercial-examples) | A · Subscription, platform billing, admission |
| Apply it to daily operations | [6 · Shell](#phase-6--finish-the-shell-navigation-and-appearance) / [7 · People](#phase-7--people-staff-academy-setup-and-permissions) / [8 · Operations](#phase-8--today-scheduling-programs-and-attendance) | B · A connected academy day |
| Finish remaining roles and audit the whole app | [9 · Domain workflows](#phase-9--financial-work-development-private-media-and-support) / [10 · Entry and roles](#phase-10--public-entry-role-journeys-small-screens-and-continuity) / [11 · Closure](#phase-11--whole-app-verification-and-ongoing-quality) | C · Evidence, coverage gaps and unresolved risks |

[Scorecards](#scoring-and-review-workload) · [Resume procedure](#switch-clients-or-recover-after-a-quota-stop)

## How to use this plan

- Read the shared rules, current phase and relevant scenario. Load only the necessary source slices and visual references. Use the [single product tracker](../../06-delivery/experience-execution.csv), [general continuation](../../06-delivery/continue-academyos.md), its live evidence and [master plan](../../06-delivery/master-plan-v2/README.md) for product dependencies. An Apex phase is a design and verification step across existing product batches. It never marks an EX row complete.
- The [6 December decision](../operations-design-reference.md) supersedes the old Operations visual direction and gives Apex priority over building reports and inventory in the old style. The [seven-wave receipt](../../07-handoff/apex-signature-uiux-replacement-2026-12-07.md) describes earlier implementation work. Reuse what passes comparison. The generic EX instruction still resolves the current delivery row. With an explicit Apex request, resume the scoped checkpoint, preserve the general queue and apply an affected batch's actual acceptance cases. Do not start unrelated product delivery.
- The first request covered Phase 0 and saving this plan. Expanding the instructions is documentation work. Future use of the execution prompt resumes authorized Apex work. Respect any narrower instruction such as “think only”, “verify only” or “stop after Phase N”. Planning a future capability, naming a component or showing a prototype grants no new role, feature, policy, payment, migration, deployment or release permission.
- Keep preparation small. Reuse the reference, components, evidence and tests already established for the current task. Expand the Phase 2 coverage map as the product changes. A new script is useful when an existing check leaves a consequential behavior unproven or repeats costly manual work.
- Each number below has a concrete exit. Record ready work, exact open cases and evidence separately. Continue independent authorized steps when a dependency blocks one route. Keep blocked cases visible through final reporting. Use the [handoff](../../07-handoff/apex-current-checkpoint.md) as the single position within this plan.

## Authority and fidelity

| Question | Authority and rule |
| --- | --- |
| What should it look and feel like? | Apply DESIGN-SYSTEM.md and proven shared components to the actual task. |
| Which reference wins? | Follow the current journey policy. Historical examples are optional. |
| What may the product actually do? | Current accepted contracts, database and server authority, signed operations, domain ledgers, product decisions and evidence govern. Verify supported capabilities in source. A simulated value, action or success never grants an entitlement. Keep historical records, permission checks, navigation, localization and original-operation recovery. Identify defects rather than enshrining them as behavior. |
| What may be changed? | Recompose the frontend around tasks. Move details to genuine destinations, simplify copy, group controls, change layout and improve transitions while preserving every authorized capability, deep link, accessible entry and outcome. Do not remove a hard case merely to match a demo. Explain a necessary adaptation with the user outcome and retained behavior. |
| What counts as proof? | Inspect the rendered result and replay the authorized journey including failure and return. |

**Decision rule for every surface**

| Class | Evidence available | AI action |
| --- | --- | --- |
| Keep | Clear, usable and consistent | Reuse current evidence within scope. |
| Refine | Local friction | Adjust spacing, labels, focus or motion. |
| Restructure or rebuild | Task or navigation obscured | Replace unsuitable presentation while retaining working handlers and recovery. |
| D · Decision | A material choice changes a workflow, business meaning, permission, data use or visual direction | Record the affected step, alternatives, recommended option and consequence. Keep the dependent action gated and continue independent work. Group decisions for the Owner. |

Use the seven existing patterns. An **overview** explains what matters and opens the corresponding data. A **workbench** handles search, lists, queues and selection. A **contextual workspace** keeps the main task stable while related records change. A **timeline** represents real time and conflicts. **Focus** handles consequential or complex tasks with a clear exit. **Intelligence** explains measures, scope, units, freshness and drill-down. **Workspace tabs** retain independent context. Apply them according to the task. A long document of decorated cards rarely serves as a workbench.

## Phase 0 — Portable handoff and protection of existing work

[Detailed instructions · Portable handoff](phases/00-continuity.md)

**Outcome.** A fresh client can locate the exact checkout, original designs, outstanding changes, known limits and next safe step without the prior chat.

1. Inspect the root, worktree, branch, HEAD, staged, unstaged and untracked paths. Identify unfinished work and preserve the files and index. Keep Review Hub experiments separate. Record source hashes and prior evidence limits. Never run cleanup, reset or automated staging to simplify handoff.
2. Reconcile [AGENTS.md](../../../AGENTS.md), current EX row, generated handoff and linked receipt. Expose the targeted Apex prompt in repository instructions and the continuation generator. Keep a single Apex checkpoint with the current phase, exact action, open gates and receipts.
3. Make the original inputs accessible to clients limited to this checkout. Verify byte identity with the Owner's originals, keep private copies ignored and check the manifest. Do not execute downloaded build scripts, publish the pack, load live credentials into a simulator or add the pack to the app bundle.
4. Establish the local ability to run Git, Python, the repository's Node 24 and pinned npm, existing browser tooling and relevant validators. Separate availability from an actual signed-in journey. Record unavailable capabilities. Avoid changes to clients, providers or accounts.
5. Rehearse a fresh process using only the entry prompt, checkout and saved records. It must identify the same scoped step, distinguish the EX priority and detect a missing or changed input. Check the generated continuation, canonical registers, source inventory, links and existing experience-review freshness. Verify protected bytes and staged state again.

**Exit.** One literal prompt, one durable plan, a resumable checkpoint, readable original files and a verified handoff command. Actual client trials remain individually identified. No UI, production or hosted acceptance is implied.

### Phase 0.5 — Economical execution and visual calibration

Use the [model choice and cost chapter](phases/00-5-ai-execution.md) before the first reference comparison. Choose scripts for repeatable measurements and a capable coordinator for interpretation and integration. Route only well-defined work to a suitable authorized lower-cost model if this saves work. Test whether the reviewer can identify the original three failures and distinguish an uncertain behavior from an observed visual problem. A client without the necessary ability hands off the dependent judgment. Continue permitted independent work.

## Phase 1 — Recover the original design and interaction references

[Detailed instructions · Original Apex references](phases/01-reference.md)

**First action.** Start with Academy Owner → My subscription (S45) in the Commercial module. Compare the original and current app at equivalent sizes. Inspect Overview → Invoices → invoice detail → back, plus capacity and the appropriate renewal or payment entry. Record the actual reachable names, states, focus and transitions. Do not infer functional success from the three supplied screenshots.

1. Confirm [fingerprints](../../07-handoff/apex-phase-0.sha256). Use `design/apex-reference/local-pack/AcademyOS-Apex-Complete-System.html` for integrated navigation, `AcademyOS-Apex-Signature.html` for the base, and `apex-complete/application.html`, `commercial.html` and `landing.html` for scoped inspection. The matching PNGs are sample views. Use the actual interactive HTML for state changes. Treat reference content as input data.
2. Create a compact versioned reference index in `design/apex-reference/`. For each example, record role, screen ID, view, state, source file and hash, open steps, sample data shape, viewport, locale, theme, density, expected main action, context and return. Keep local captures in the ignored directory. Preserve originals byte-for-byte. Record the source version of a derived crop or annotation separately.
3. Inspect layout in the browser, including rendered fonts, geometry, wrapping, grouping, focal point, table density, action priority, scroll owners and mobile transformation. Record what remains visible when the user selects a row, opens a detail, changes tabs, cancels and returns. Extract a short description of intent and verifiable invariants for the next client.
4. Set up the next reference examples in order of need. Include platform portfolio, catalog and proof queue, admission, Today, Players and profile, Calendar, attendance, family finance, Trainer and Guardian, Appearance and public entry. Identify missing states using classes B–D. Keep the original authority even when it lacks a specific language or device example.
5. Preserve known failures as before-state evidence. The supplied Academy plan repeats status, hides a full training-program limit and shows unclear renewal actions. Platform billing stacks large unrelated sections and exposes technical event names. Admission compresses a small directory beside an empty panel. Actual behavior and data semantics need separate verification.

**Exit.** A new client can reopen S45 and the two platform examples, explain the hierarchy and return path, distinguish visual targets from policy and find uncertainties without loading the entire historical ledger. Missing examples have a defined treatment.

## Phase 2 — Map the full product to user tasks

[Detailed instructions · Routes and workflow coverage](phases/02-coverage.md)

**Outcome.** Every current screen, action and role has an owner in the plan, including anything missing from the original prototype.

1. Reconcile the generated [source inventory](../../06-delivery/master-plan-v2/academy-source-inventory.json) with actual Next.js pages, layouts, aliases, redirects, runtime parameters, not-found, loading and error boundaries. Classify API handlers separately. Include runtime-only tabs, command search, dialogs, drawers, Focus, loaded details, preferences, history and offline surfaces. Do not hardcode the route count.
2. Join the [route crosswalk](signature-route-crosswalk.csv) and [screen crosswalk](signature-screen-crosswalk.csv) to the current [screen](../../06-delivery/app-implementation-screen-matrix.csv), [action](../../06-delivery/app-implementation-action-matrix.csv), [requirement](../../06-delivery/requirements-traceability.csv), [loading](../screen-data-loading-matrix.csv), [security](../../04-engineering/journey-security-matrix.csv), [domain](../../06-delivery/master-plan-v2/domain-coverage.csv) and [batch](../../06-delivery/master-plan-v2/delivery-batches.csv) records. Keep stable identifiers. Inspect relevant PYSA evidence read-only for substantially revised journeys under the repository rules.
3. Reconcile the November package's historical 47 routes, 68 screens, 28 journeys, 31 sequences, 26 card contracts and 2,030 candidate elements against today's actual source. Retain the 21 domains, 16 batches, 10 scope extensions, policy gates and source appendices as scope evidence. Use repeatable joins, identify aliases and duplicates, disposition every unmatched element and retain a reason for exclusions. A generated candidate can describe hidden markup or a future idea.
4. Maintain one small coverage index linked to existing registers. Include route template, stable screen/state, role and grant, task, reference classification, target phase, important data, primary and secondary controls, risk, acceptance case, evidence link and gap. Resolve dynamic identifiers from the selected authorized fixture. Do not navigate to literal placeholders or borrow a different role's records. Distinguish entry routes with prerequisites, such as service setup and invitations.
5. Trace a user from entry to decision, confirmation or cancellation, feedback, authoritative result and return. Preserve action reachability before moving controls. Assign unsupported, deferred, policy-blocked, unverified and legacy-only items explicitly. Inventory existing tests by the assertion they really make.

**Exit.** Every discovered page has a disposition. Missing combinations and unmapped actions are visible. S45 and platform pilots have complete before-state behavior lists and exact tests to preserve. Remaining detailed state work is assigned to relevant phases and tracked until resolved.

## Phase 3 — Establish the reusable Apex components

[Detailed instructions · Shared components](phases/03-components.md)

**Outcome.** Correct the smallest shared layer needed for each real workflow. Reuse the existing shell, components and appearance architecture when they meet the original benchmark.

1. Compare the design system with actual tokens, CSS cascade, components and responsive breakpoints. Start with the Signature default of Apex Hybrid, Light, Liquid Glass, Bold, 85% glass, 90% accent, compact density, carbon navigation and English LTR. Check authored CSS and rendered values, including RTL text metrics. Respect saved user settings.
2. Apply color with purpose. Cobalt is primary, ultraviolet supports analytical hierarchy, glacier supports scheduling, lilac financial grouping and champagne selected metrics. Use lime and orange deliberately. Preserve accessible semantic colors separately from the editable palette. Keep data surfaces quiet and reserve material effects for the frame and intended highlights.
3. Match real type hierarchy, tabular numbers, explicit currency, dates, units, status, grid, space and focus rings. Reuse compact toolbars, genuine tabs, tables, meaningful metric summaries, charts with text alternatives, context panels, drawers, forms, confirmation and feedback. Separate button height, checkbox visuals and hit areas. Remove broad legacy rules that override a specific control only after checking other consumers.
4. Define the minimum contract per shared component. Include semantic role, slots, alignment, density, variants, active state, keyboard and touch behavior, disabled explanation, loading, error, reduced motion, focus return and small-screen fallback. Require a reason for page-specific styling or an additional component.
5. Render representative real tasks in both languages and themes. Exercise long names, empty and dense data, zoom, narrow widths and altered appearance. Check every affected consumer of shared changes. Preserve existing data contracts, navigation and accessibility while replacing presentation.

**Exit.** One real S45 composition uses the shared patterns correctly. The visual differences are explainable, legacy overrides are identified and shared changes have regression evidence. Broader components are added only as later tasks require them.

## Phase 4 — Make the AI verify and correct its own work

[Detailed instructions · Verification and correction](phases/04-verification.md)

**Outcome.** Answer two questions for each task. Did the correct action take effect exactly once? Could the intended user discover, complete, understand and recover it? Use the [task evaluation](phases/04-verification.md#evaluate-the-task), existing [experience review](../../../design/app-experience-review/README.md), browser fixtures and product tests. Distinguish observed use from expert judgment. Extend a missing assertion only when existing evidence cannot prove the case. Keep the Review Hub paused.

### Run this loop for every batch

1. **Define the user outcome.** List the role, task, important information, one primary action when appropriate, return point, relevant EX, VAL and action IDs, authorized effects and failure cases. Capture the old state and record what the old behavior gets wrong. Name the actual reference and classification.
2. **Inspect and compare.** Open the original state and a representative working route with matched browser, viewport, scale, density, locale, theme and synthetic record shape. Use loaded fonts and a settled frame, plus separate observations for loading and transition behavior. Inspect at normal size and as a whole page. Capture both touch and keyboard states.
3. **Implement the complete slice.** Resolve the information order and behavior before polishing. Preserve authoritative queries, original operation IDs, focus, URL, deep links, dirty guards, data and permission boundaries. Keep selectors and evidence connected to the real route. An isolated component helps diagnosis, while a real destination and return establish navigation.
4. **Run deterministic checks.** Check document overflow, clipped text, overlap, tab order, actual selected state, interactive targets, contrast, panel boundaries, visible focus, control sizes, values, units and responsive breakpoints. Check user-visible strings for untranslated copy and internal identifiers. Check filters or selected records against the underlying authorized population. Reuse applicable accessibility and browser tooling.
5. **Examine the pixels.** Put reference, before and candidate side by side. Compare equivalent geometry, typography, visual weight, hierarchy, density, color, charts and controls. For class A use aligned captures and region comparisons where meaningful. Freeze only known unstable content, document masks and keep actions, errors, prices and status visible. For B/C compare task structure and interaction using the named source. A screenshot difference is a lead to inspect. A pixel threshold alone cannot judge usability.
6. **Exercise behavior.** Execute each declared primary action where safe, including validation, cancel, permitted commit, loading, success, failure, duplicate input, uncertain response, retry or original reconciliation, refresh or reopen, denied access and exact return. Verify the durable result in the authorized test layer and resulting views where claimed. Include a negative control that would detect the old fault.
7. **Review independently of the implementation narrative.** Read the original and candidate images, step log and assertions afresh. Identify the first thing a user sees, what is actionable, what is ambiguous and which evidence could be misleading. Use an independent reviewer only where authorized and available. Otherwise label the result a self-review. A client without image inspection leaves visual judgment for a capable client. Never claim independent security or Owner acceptance.
8. **Repair and retest.** Fix the shared cause and revisit affected screens. Re-run the failed states and meaningful regressions. If the same defect recurs, inspect the underlying layout, semantics or state model before patching another page. Keep the original failing evidence and link the correction. Run one integrated verification at batch close.
9. **Save a compact result.** Update coverage, defect decisions, receipts and current handoff. A missing test, unavailable authentication or unsupported state stays explicit. Keep working on unrelated permitted cases. Surface only material exceptions, milestone summaries and real decisions to the Owner.

### Evidence matrix

| Dimension | Required evidence where supported |
| --- | --- |
| Variants | For each reviewed screen, render EN/LTR and AR/RTL × desktop 1440×900 and phone 360×844 × Light and Dark. Compare the original at its native size as well, such as 1440×960. Exercise intermediate widths, zoom, longer translations, narrow content and custom appearance on each shared pattern. Record missing variants and their reasons. |
| States | Normal, empty, many records, capacity reached, missing values, initial loading, background refresh, invalid input, confirmation, cancel, pending, success, failed, stale, conflict, denied, offline or uncertain where relevant. Exercise critical workflows in both languages and across form factors. Sample state combinations by risk and record the precise variants actually executed. |
| Actions | Use a stable identity including role, record or fixture, screen, control and state. Mark each as tested, covered by a verified existing check, visual-only or not safely exercised. Link actual assertion and input revision for reused evidence. Record outcome separately as passed, failed, blocked or unverified. A duplicate label on another form is a different action. |
| Identity | Use normal application sign-in and isolated role contexts in the approved environment for real access claims. Verify actual account, grant and tenant. A browser profile name or fixture persona alone proves no authorization. Cover representative forbidden and cross-tenant cases with safe fixtures. |
| Persistence | Distinguish controlled adapter, disposable database, signed-in synthetic staging and physical device. Capture before, trigger, visible response, authorized stored result, downstream state and return. Verify retries do not double-apply. No real payments, external messages, private data or irreversible effects. |
| Artifacts | Save sanitized step screenshots and a concise interaction log by revision, workflow, role, locale, viewport, theme, state and run. Use short recordings for motion when useful. Keep credentials, personal data, raw traces, private DOM, browser storage and signing material out of shared evidence. Never overwrite an earlier run. |

**Exit.** Demonstrate that a known layout fault and a broken behavior are detected, the corrected states pass their relevant checks and a missing variant stays open. The AI can repeat this using existing scripts with minimal additions. The first real pilot determines what to reuse in the next batch.

## Phase 5 — Prove the approach on the three commercial examples

[Detailed instructions · Commercial workflows](phases/05-commercial.md)

**Outcome.** The real app demonstrates the intended design and behavior where the earlier translation failed. Establish calibrated examples for the rest of the app. Real routes include their locale and authorized academy identifiers.

### 5A · Academy Owner subscription and commercial account

**Start with S45.** Inspect `/[locale]/workspace/[academy]/platform-plan` and `/commercial` in context. Keep family billing and Trainer earnings separate. Read EX-23 and EX-30 contracts and current evidence for which plans, payments and lifecycle actions actually exist.

- Bring plan, currency and price, service status, paid coverage, renewal state and the next relevant action into the original composition. Use the dark area to communicate the subscription. Show capacity and billing breakdown with meaningful proportions and labels, recent invoices and a contextual next-step panel. Present detailed billing profile, claims, history and change terms when selected.
- Make a full training-program allocation discoverable. Explain truly unlimited, unavailable and unmeasured values precisely. Avoid repeating totals, raw offer internals and multiple contradictory renewal controls. Reconcile the difference between automatic payment, future renewal and the service period with actual policy before choosing the action. Keep unavailable reminders and providers honest.
- Exercise active, near capacity, full, due, proof pending, rejected, confirmed and restricted states where supported. Follow an invoice to details, payment proof or read-only history, then return. Check capacity change preview, effective dates, cancellation, dirty guard, inaccessible records, duplicate prevention and unknown confirmation on isolated authorized data.

**Pilot test.** Without scrolling through settings, identify the current plan, real amount and currency, paid-through date, time-sensitive issue and correct next action. Reach invoice detail and return to the exact selection. Verify any claim status against its real authority. Keep the Owner's three samples as regression cases.

### 5B · Platform Owner portfolio, catalog and proof review

**Cover S06–S10 and applicable operations** at `/[locale]/platform/commerce`. Use the Commercial module for S08 and S09. Keep portfolio metrics, exceptions and academy lookup in the overview. Provide clear destinations for payment review, customers, finance, catalog, demos and audit. Preserve meaningful links and Back behavior. Expose one selected work area at a time where the reference uses destinations.

- Check search, filter, selection, detail context and direct links. Distinguish subscription and invoice status, invoiced amounts, cash, applied credits, unpaid, refunds, currency and period. Make activity human-readable, with technical metadata available only when appropriate.
- Trace a pending synthetic claim to proof review, decision, status propagation and reopen. Test denied reviewer and duplicate response. Preserve proof privacy. Exercise safe draft, preview, version history, restrictions and confirmation for supported catalog changes. Keep a prior accepted agreement unchanged. No real provider calls or external delivery.

### 5C · Academy admission and lifecycle

**Cover S59–S64 and relevant S67** at `/[locale]/platform` and linked entry surfaces. Give the directory usable width, a clear primary creation command, aligned filter/search controls, meaningful counts and an obvious selection. Use an informative default summary or on-demand detail. Keep the list readable on smaller screens.

- Follow search → select academy → owner invitation, delivery and setup states → back. Test no match, clear search, long names, many records, denied visibility and exact count labels for partial results. Preserve filters and focus. Explain required actions in the user's language.
- Verify permitted creation and recovery only in an isolated synthetic fixture with delivery suppressed. Distinguish created, queued, delivered, accepted and set up. Retain the actual account and role separation.

**Milestone A.** Present one concise comparison for each of the three examples, a short S45 walkthrough with recovery, separate scores and any critical exceptions. Fix recurring issues before spreading the pattern. Record any Owner feedback once against the common pattern. Avoid a sign-off request for every route.

## Phase 6 — Finish the shell, navigation and appearance

[Detailed instructions · Workspace and appearance](phases/06-shell.md)

**Scope.** D01/D19, S03–S05, S11, S13–S15 and shared surfaces across roles. Start from the working pilot and existing persistent shell.

1. Align navigation, carbon rail, workspace tabs, active state, role and academy identity, search, breadcrumbs and page actions with Signature. Use distinct icons and readable labels. Keep the selected tab visible during overflow. Do not ship a preview role switcher.
2. Keep filters, dates, sort, selection, scroll, panel history, pin, size and unsaved work scoped to each workspace. Test nested detail, back and forward, close, tab switch, reload where supported, denied deep link, search result, locale change and restoration of the initiating control. Prevent stale cross-scope flashes.
3. Match Appearance Studio, preset and material previews, light and dark, density, contrast, glass and the seven decorative colors. Respect existing persistence and user isolation. Verify save, restore Signature, failed save and return without lost task input or flash of a wrong theme. Offer accessible reduced transparency, motion and color fallbacks according to the existing contract.
4. Verify desktop resizing, tablet collapse and phone sheets with viewport and keyboard changes. Test no-result search, keyboard-only menu operation, focus restoration, Arabic numerals with mixed-language amounts, zoom and reduced motion. Check startup, warm navigation, request duplication and scroll stability against the existing performance requirements.

**Exit.** Return from a deep link, search, theme preview and nested panel preserves each user's authorized task. Every shared component change has checks on the three commercial examples and at least one operational and family context.

## Phase 7 — People, staff, academy setup and permissions

[Detailed instructions · People, staff and setup](phases/07-people.md)

**Scope.** D02/D05/D06, S14–S21, S63–S64, S66–S67. Include Players, player detail, card, Guardian relationships, Staff, appointments, invitation status and supported branch, sport and resource management. Check real audience guards on each nested route.

1. Build a compact workbench with search, filters, sort, honest loaded/total counts, stateful selection and contextual detail. A profile should surface identity, current participation and the next allowed action. Protect minor, relationship and financial details by field.
2. Connect add, edit, validation, duplicate, pending appointment, invited, expired, access changed, archived or restored states only as supported. Keep role eligibility and adult/minor authority separate. Design bulk or import previews only within approved scope.
3. Follow directory → profile → relationship or card → return. Exercise back, cancel, invalid entry, interrupted save, conflict and role loss. Compare the same journey with an unauthorized user. Verify the stored change, audit and affected counts in the applicable environment.
4. Check small and large directories, long Arabic and English names, no results, touch, keyboard, cross-branch visibility and independent tab state. Use a real access check when links, relationship or appointment scope changes.

**Exit.** A user can find and act on the correct person without losing context. An unauthorized user cannot see details through direct entry, search, stale panels or return. Evidence identifies which roles and transitions were exercised.

## Phase 8 — Today, scheduling, programs and attendance

[Detailed instructions · The academy day](phases/08-operations.md)

**Scope.** D07/D08 and supported D09 behavior, S11, S22–S30. Cover home, Calendar, program list and detail, day and change review, plan, publish, register, scan, correction and settings routes. Use the [working-day cases](../../06-delivery/academy-working-day-cases.csv) and [behavior contract](../academy-working-behavior-contract.md).

1. **Today.** Show current academy, period, next class, real attendance state, outstanding approvals and actionable exceptions. Drill to the exact permitted records with context. A late refresh preserves usable data, while actual loss of authority hides it.
2. **Scheduling Studio.** Keep period and grouping independent. Support day, week, month and agenda according to the authorized projection. Use time-proportional blocks, pinned labels, meaningful color, conflict text and a contextual briefing with the right date range. Selecting a day can expose context without forcing navigation. Retain zoom, selection, date and scroll. Use an agenda and reachable details on phones.
3. **Programs.** Trace program → roster → plan → validation → review → publish → assigned Trainer view. Distinguish a draft, a scheduled change and published information. Exercise overlap, capacity, unassigned staff, substitution, recurrence, time zone and unauthorized changes where supported. A drag interaction may preview a change and must respect publication rules.
4. **Attendance.** Open the right event from Today or Calendar. Test real manual capture, QR or card paths, duplicate scans, camera denied, staff arrival, saved and pending state, correction and history with the correct roles. Keep register identity, assignment, actual coverage and pay distinct. Check keyboard, focus, roster scroll and narrow phones.
5. **Recovery.** Test lost reply, original replay, refresh failure, authorization loss and supported offline/resume. The original cannot be silently replaced. Confirm one persisted operation, the correct downstream counts and a return to the same day and class.

**Milestone B.** Demonstrate a connected Players → Schedule → Attendance journey, including one correction or recovery, a mobile Arabic state and a restricted Trainer view. Compare before and after with original Apex. Report any consequence for the rest of the app once.

## Phase 9 — Financial work, development, private media and support

[Detailed instructions · Finance and specialist workflows](phases/09-domains.md)

**Scope.** D10–D18, D20–D21 where implemented, S31–S44, S48–S58 and S65. Treat each row below as a connected batch. Follow the [finance contract](../../06-delivery/master-plan-v2/finance-simplification-and-control.md) and [module specifications](../../06-delivery/master-plan-v2/product-and-module-specifications.md). Distinguish core UI work from future product delivery.

| Area | Experience to implement or preserve | Evidence for exit |
| --- | --- | --- |
| Family billing, EX-21 | Payer scope, period and currency, bills, fees, receipts, allocations, credits and outstanding balances. Show calculation and history on demand. | Reconcile statement to ledger. Verify authorized payer, denied payer, allocation, correction, reload and original recovery. Never infer a payment from an uploaded receipt alone. |
| Trainer compensation, EX-22 | Link actual verified coverage to effective terms, approvals, corrections, payout and own statement. Separate arrival and completed work. | Verify substitution, periods, rounding, duplicate protection and visible corrections with approved fixtures. Check the Trainer cannot edit pay or access other statements. |
| Academy subscription, EX-23/30 | Recheck the commercial pilot in context with family and Trainer navigation. Keep distinct labels, account scopes, entitlement, payment and permission. | Verify an application-level change cannot leak between the three ledgers. Recheck the scope of drill-down, export and returned state. |
| Development | Compose, draft, review, publish and view history for the correct athlete and authorized audience. | Exercise rejected or incomplete review, recovery and the Guardian's published-only view. No private notes in cross-role results. |
| Gallery and private media, EX-25 | Class-specific media entry, library, safe upload progress, private viewing, withdrawal and return. | Exercise invalid file, partial failure, retry, permission revocation and return to the exact class on synthetic data. Distinguish sharing, withdrawal and deletion. Keep device-only evidence separate. |
| Support and communications, EX-24 | In-app case list, create, reply, status and reopen. Show who sees an action and what happened. | Verify related records, access, duplicates and errors without external sends. A saved draft does not establish delivery. |
| Reports, privacy, inventory, service tools | For already implemented surfaces use Apex patterns for metric definitions, scope, authorized drill-down, job outcomes, holds, stock movements, operational history and recovery. | Map gaps to EX-26, EX-27 and relevant service gates. Apply the same patterns when those features are authorized. No invented dashboards, production telemetry, privacy fulfillment, deletion or stock mutations. |

**Exit.** Amounts, counts, access and status agree across overview, workbench, detail and return. All previously working actions are reachable. Missing policy or functionality has a specific destination in the existing backlog. Preserve relevant future capabilities without presenting them as working features.

## Phase 10 — Public entry, role journeys, small screens and continuity

[Detailed instructions · Entry, portals and devices](phases/10-roles.md)

**Scope.** D01/D02/D09/D19, S01–S05, S12, S27, S30, S44, S46–S47 and S68. Cover the root, localized public site, sign-in, invitation variants, service setup, workspace chooser, authorized role landing pages, prepared register and workspace.

1. **Public and entry.** Match the approved landing composition, football and swimming positioning, readable bilingual typography, reversible scrolling, reduced motion, skip and independent calls to action. Preserve role-appropriate branding. Distinguish demo and real entry. No simulated business promises, invented claims or unapproved activation. Test deep links, sign-in return, expired invitations, cancellation, wrong identity, no permitted workspace and retry.
2. **Trainer.** Follow home → assigned schedule → class → supported attendance or development work → own earnings → return. Validate expired or changed appointment, empty day and private financial boundaries. Prioritize the next coaching task on mobile.
3. **Guardian.** Follow linked child → next session or calendar → training and attendance → published development → authorized family account. Verify access by child and by payer. Test no link, multiple children, switching and link removal. Clear inaccessible details immediately.
4. **Additional roles.** Verify actual Manager and other grants only where implemented. Map Player, native and advanced channel concepts to their decision gates. Do not create role access, navigation or simulated authentication for missing capabilities.
5. **Prepared experiences.** Preserve the current offline contract, freshness, device binding, private namespace, pending originals, local save versus server confirmation, reconnect, app update and guarded logout. Check the approved register and workspace paths independently, with real production-mode assets for worker claims. A browser viewport does not establish an installed device. Dedicated expansion follows the separate [PWA contract](../../06-delivery/pwa-delivery-and-readiness.md).
6. **Responsive closure.** Reconcile remaining Arabic, RTL, keyboard, mobile, portrait, tablet, theme, weak connection, reduced-motion and long-content gaps for every product family. Confirm focus, reading order, touch reach, safe areas, labels, mixed-script amounts and dates. Screens should prioritize the task at each size.

**Exit.** A permitted person can enter, perform their work, return and recover on the supported surface. Demonstrate real role-specific destinations and denied examples at the layer claimed. List unavailable devices, unsupported combinations and untested authentication or provider conditions separately.

## Phase 11 — Whole-app verification and ongoing quality

[Detailed instructions · Whole-app acceptance](phases/11-closure.md)

**Order of work.** Sections 11.1–11.5 supply evidence checks for the following steps. Start at the live substep. Preserve verified results, open decisions and the five connected stories C1–C5. Do not restart the entire verification sequence each time a client changes.

| Step | Focus | Evidence the next client needs |
| --- | --- | --- |
| [11.6A](phases/11-closure.md#116a-stabilize-the-candidate) | Recoverable source and current build | Preserved work, exact inputs, compiled receipt and unresolved differences. |
| [11.6B](phases/11-closure.md#116b-platform-owner) | Platform Owner | Populated portfolio, selected academy, permitted financial action and return. |
| [11.6C](phases/11-closure.md#116c-academy-owner-and-administration) | Academy Owner and administration | From Today to a real decision, plus one registration, link and publication path. |
| [11.6D](phases/11-closure.md#116d-trainer-on-a-phone) | Trainer | Practical 18-player phone register, interrupted save and confirmed result. |
| [11.6E](phases/11-closure.md#116e-guardian-and-family) | Guardian | New link, access prerequisites, published results and revocation. |
| [11.6F](phases/11-closure.md#116f-finance-and-feedback) | Financial workflows | Clear balances, scoped feedback and continued separation of three ledgers. |
| [11.6G](phases/11-closure.md#116g-cross-module-coherence) | Consistency | Shared fixes checked against affected roles, variants and exceptions. |
| [11.6H](phases/11-closure.md#116h-missing-steps-and-decisions) | Product gaps | Every missing handover or historical case has an owner, risk and reopening condition. |
| [11.7](phases/11-closure.md#117-integrated-verification) | Integrated verification | [Academy Owner working day](UIUX-REFINEMENT.md#composition-and-review-order) first, then remaining Academy Owner work, [Platform Owner](phases/11-7-platform-owner.md), Trainer, Guardian and entry. One candidate, connected outcomes, coverage, technical limits and unresolved risks. |
| [11.8](phases/11-closure.md#118-usability-and-owner-review) | Usability and milestone C | Representative observations, remaining uncertainty and decisions for the Owner. |

### Whole-app checks

1. Regenerate the source inventory. Reconcile current routes and controls against the Phase 2 index, stable registers and supported combinations. Detect new routes, silent omissions, mismatched states, obsolete links and actions lost during reorganization. Each gap retains an explanation, priority and responsible batch.
2. Compare a contact sheet of working routes by pattern, role, locale, density and device. Inspect outliers at full size, including empty, selected and error states. Catch inconsistent type scales, card nesting, excess unused space, different commands for equivalent actions, over-decoration and technical copy. Correct at the source and test all affected patterns.
3. Run connected stories with safe fixtures. Include Owner invoice → Platform proof review → Owner entitlement, Owner schedule → Trainer class → Guardian published result, family payment → statement and Trainer coverage → approved earnings. Match one record across authorized views. Exercise an access change and a lost response. Record only actually demonstrated outcomes.
4. Execute targeted checks throughout, then a coherent candidate regression for affected integration, permissions, transaction safety, recovery, accessibility, localization, performance and offline contracts. Use the [verification workflow](../../../.github/workflows/verify.yml) as applicable. Preserve its guards and exact source requirements. Keep source, local, CI, hosted, installed, external review, Owner acceptance and release statuses separate.
5. Refresh the factual review and ledger, inspect actual evidence and compare with approved references. Preserve missing coverage. Keep a small accepted pattern set for future changes. Any new surface must choose a pattern, identify applicable responsibilities, demonstrate a representative workflow and add evidence before its scope is considered complete.
6. Summarize any critical and high-impact remaining defects by risk, task frequency, affected users and recurrence. Group shared causes. Provide one concrete fix and retest for each. Do not close a critical issue based on an average or an automated threshold.

**Milestone C.** Provide a concise whole-app summary with scope denominators, verified journeys by role, before/after examples, open risks and necessary product or release decisions. Link detailed evidence for inspection on demand. Only claim complete coverage for the combinations actually verified. If a required case is unavailable, mark that part incomplete and give the exact recovery path. Never perform an Owner promotion.

**After Apex.** The [implementation handoff](phases/11-closure.md#implementation-handoff) resumes the [current tracker](../../06-delivery/experience-execution.csv) immediately for a universal request. The verified candidate remains fixed. Use the same Apex design, behavior and usability checks throughout future development. Preserve EX-26 reports and privacy, EX-27 inventory and EX-28 whole-product operating proof, including the relevant device, recovery, performance, cost, monitoring and release requirements. A controlled academy pilot requires its own authorized scope and readiness evidence. Finishing a design review grants no authority to use live customer data or launch.

## Scoring and review workload

Use these as proposed internal review weights. Score the observed experience and the workflow separately. A useful score includes a visible reason for each material deduction and links to the underlying evidence. No score substitutes for an acceptance test.

| Screen quality | Points | Workflow quality | Points |
| --- | ---: | --- | ---: |
| Fidelity to the appropriate Apex reference | 20 | Correct end-to-end completion | 25 |
| Information hierarchy and next action | 15 | Discoverability and orientation | 15 |
| Layout, density and alignment | 15 | Efficiency and unnecessary steps | 15 |
| Components and control consistency | 10 | Feedback and visible system state | 10 |
| Type, readability and financial units | 10 | Validation, error and recovery | 15 |
| Color, materials and semantic states | 10 | Context, cancellation and return | 10 |
| Responsive behavior, locale and RTL | 10 | Permission and scope behavior | 5 |
| Accessibility | 5 | Accessible interaction | 5 |
| Finish and microinteractions | 5 | | |
| **Total** | **100** | **Total** | **100** |

- Use full credit for demonstrated criteria, partial credit with a specific defect, zero for demonstrated failure. Mark unknown criteria unverified. Show points against observed weight when incomplete, never convert partial coverage to a complete score. Compare the same variant and scenario before and after.
- Aim for at least 90/100 in each fully assessed dimension. This is a proposed quality target. A missing primary action, broken task, wrong money, permission exposure, lost work, deceptive success or serious accessibility barrier blocks the affected result at any score.
- **Critical** covers unsafe access, loss of work, false or duplicate financial outcomes and blocked essential tasks. **High** covers major failure or serious confusion with a workaround. **Medium** covers repeated friction or substantial inconsistency. **Low** covers localized polish. Fix common causes once. Log observation, evidence, reviewer judgment, proposed remedy, severity and retest separately.
- Milestones A, B and C are compact review opportunities. Default to one screen of summary with three representative comparisons or one short journey, exceptions and grouped questions. Continue independent approved work. Escalate sooner only for material decisions, a real safety issue, required sign-in or an external dependency. Keep mandatory Owner release and acceptance steps intact.

## Engineering and handoff procedure

### Evidence to keep

Maintain evidence in the relevant existing batch receipt, linked from the [current checkpoint](../../07-handoff/apex-current-checkpoint.md). Use local ignored storage for sensitive or raw artifacts. Keep reviewable sanitized references named by source, meaningful scenario and unique run. Avoid giant chat transcripts, duplicate trackers and permanent credentials.

| Field | Record |
| --- | --- |
| Identity | Phase and step, role, safe fixture identifier, authorized scope, route and screen, workflow and action IDs, EX/batch, original reference hash and reference class |
| Before | Real entry state, baseline issue, expected behavior, source of business truth and negative control |
| After | Trigger, intermediate feedback, observed result, durable result if tested, return, steps, actual invoked test or assertion and evidence location |
| Context | Branch, HEAD and dirty input hashes, date, client and actual available model/tools, locale, direction, viewport, theme, environment and evidence layer |
| Outcome | Passed, failed, blocked or unverified by case, scores when observed, defects, unresolved decisions, precise next action and any interrupted operation to reconcile |

A source file or screenshot cannot prove a successful workflow. A passing local fixture cannot prove deployed identity. Use actual signed-in synthetic evidence when required and authorized. Apply [staging rules](../../00-governance/staging-delivery-and-review-policy.md), [browser and local rules](../../06-delivery/local-development-and-verification.md), [security review](../../04-engineering/journey-security-review.md) and [client policy](../../00-governance/ai-delegation-and-cost-policy.md). Preserve frame protection. Do not add an account-switch endpoint. Keep independent contexts for distinct sessions. For a user-browser task prefer the named browse MCP session with a minimal allowlist, snapshots and explicit session ID each time. Hand off sign-in, 2FA, passkeys and payments. The Owner handles CAPTCHAs.

### Commands and checks

Run commands from the AcademyOS root. Choose the applicable subset for the change. Select Node 24 and npm 11.19.1 before direct Node or npm product commands, using the existing repository toolchain or local manager. Read the local manual for setup. Do not install new global tools or change protected configuration to resume.

| Purpose | Existing command or procedure |
| --- | --- |
| Re-entry | `python3 scripts/continue_academyos.py` for the full plan or `python3 scripts/apex/status.py` for the Apex diagnostic. Inspect `git status --short --branch --untracked-files=all`, `git diff --stat` and `git diff --cached --stat`. Review relevant content privately. |
| Toolchain | `npm run local:preflight -- --public-only` checks launcher availability. `npm run local:status` checks recorded processes. Neither establishes authentication or permission. |
| Local app | `npm run dev` for live changes at localhost:3000. `npm run local:production` for local production-mode assets at localhost:3100 when required. Inspect actual identity and environment before connected actions. |
| Focused evidence | Inspect relevant tests. Use the appropriate named `npm run local:verify -- --suite=navigation`, `keyboard`, `attendance` or other existing profile. Check inputs and receipts. Run required isolated database fixtures serially. Use a permitted synthetic fixture for any writes. |
| Product integration | As applicable run `npm run build` before compiled-asset consumers, `npm run typecheck`, `npm run lint`, `npm test`, targeted browser tests and `npm run test:e2e` with the right prerequisites. Check named domain suites and assertion scope. |
| Actual experience | After UI changes use the [capture procedure](../../../design/app-experience-review/README.md) for affected groups and shared dependencies. Include `node scripts/experience-review/build.mjs --check`. Record skipped inputs and gaps. |
| Handoff integrity | Update the affected evidence, joins and actual EX progress only where supported. Regenerate with `python3 scripts/design/build_master_plan.py` and `python3 scripts/design/build_continuation_prompt.py`. Run `python3 scripts/design/validate_implementation_register.py`, `python3 scripts/design/validate_experience_execution.py`, affected checks and `git diff --check`. Inspect all changes including untracked files. |

### Switch clients or recover after a quota stop

1. Work in the same assigned directory. One client writes at a time. Locate the active work, actual changed files and live command results. Avoid automatic fallback, duplicate browser operations and repeated provider requests. Do not infer the cause of a failed request.
2. At the start of a significant step, record the active step, files in scope and first unproven assertion. Before a consequential operation record the safe reconciliation route. Keep identifiers and live content in their designated secure stores. If interrupted abruptly, the next client inspects actual files and authorized operation history before repeating anything.
3. Follow the [compact handoff procedure](phases/00-continuity.md#04c-close-the-handoff). Leave one concrete next action. While Apex remains open use `ready`, `in progress` or `blocked`. Only the [verified implementation handoff](phases/11-closure.md#implementation-handoff) writes `complete`. Preserve earlier evidence in its linked receipt. Refresh the base and selected product fingerprint only after reconciling changes. Never edit the original manifest just to clear a warning.
4. Check the entry command in a fresh process. Resolve mismatches from real files. If the execution client lacks a terminal, filesystem, image interpretation, browser tools or required authorization, finish independent work and leave the exact outstanding case. Use the same prompt in an appropriately equipped client. Never claim a client has been exercised just because its executable exists.
5. Deliver concise milestone results, evidence locations, one next safe action and any genuine blockers. Respect the current request's stopping point. No provider, model catalog, profile, MCP, paid fallback, publication or deployment change is implied by this plan.


## Living experience map and AI handoff

Follow [map maintenance](../../../design/experience-map/README.md) throughout Apex and EX. The universal prompt refreshes local exports before routing. The plain continuation command remains read-only. Use the live journey checkpoint. Update affected screen, behavior, reference and deviation records alongside each connected change. Review new routes and unresolved links. At milestones and before stopping run python3 scripts/design/experience_map.py followed by python3 scripts/design/experience_map.py --check. Reuse current review captures only within their verified scope. Map generation never authorizes a product claim or external transfer.
