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

# Platform Owner · navigation and pattern alignment

[P1–P6](../phases/11-7-platform-owner.md) owns sequence, [G1–G8](../phases/platform-owner-design.md) owns composition and [Phase 5](../phases/05-commercial.md) owns commercial requirements. The following twelve experiences reuse those references. Preserve existing links and all six commercial destinations. No relabeling of previous G evidence. Additional surfaces require actual projections under the [operations contract](../../platform-owner-services-and-operations.md).

| Experience | Reference | Exact navigation and acceptance |
| --- | --- | --- |
| Overview | G1 · XP02 | Existing commercial overview first. Keep admission reachable. Claims summary opens filtered queue and restores previous state. |
| Attention | G1/G4 · XP04 | Order real unresolved items by impact, urgency and age. Each links to an authoritative queue. Reading cannot mark a claim resolved. |
| Academies | G2 · XP05/06 | Admission and Demos are contextual views. Preserve population differences. Selection opens inspector. |
| Profile | G3 · XP07 | Permitted platform relationship only. Link agreement, invoice and setup. No routine tenant content. |
| Create | G6 · XP08 | Admission review, invitation and provider delivery remain separate. Verify one record after interruption. |
| Subscriptions | G3 · XP17 | Filter lifecycle, renewal and restrictions. Show agreement version, coverage, payment arrangement and impact. No inferred activation. |
| Finance | G1/G4 · XP13/14 | Separate invoiced amount, cash, allocations, credits, refunds and recurring revenue. Reconcile periods and currencies. |
| Payment review | G4 · XP15 | Direct entry from Finance or Attention. Compare evidence, amount and invoice before a decision. Reopen both roles. |
| Catalog | G5 · XP18 | Preserve version comparison, draft and retirement impact. No real publication. |
| Services | G7 · XP19 | Jobs, usage, costs, incidents, dependencies and recovery are views. Keep unavailable projections open. |
| Audit | G7 · XP05/19 | Preserve filters, failed cursor retry, accessible event names and permission-redacted evidence. Commercial audit cannot establish general job coverage. |
| Mobile | G8 · XP20 | Home, Academies, Inbox and More. Keep exact desktop populations, permitted actions and return context. |

Use P4 groups for navigation ownership. Compact by nesting related views under their owning destination, preserving alternate deep links and user intent. People & Access and Integrations may be grouped under authorized settings. Keep reports distinct from controls. CRM pipelines, speculative risk scores, external automation and unverified monitoring remain proposals. Do not hide a required feature behind an unavailable dashboard.


## S06 · Platform overview `/platform` · platform · open

Original Apex reference — A · commercial · platformPage · Platform Owner > Business overview > four signals and portfolio > select Blue Wave Swim > platformPanel

Pattern and workflows — XP02 · W05

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform

Requirements — F0; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Route/authority map: docs/07-handoff/evidence/apex-phase11-platform-route-authority-2026-12-21.json. /[locale]/platform remains signed-in Academy admission; business overview is /[locale]/platform/commerce#commercial-overview. Current platform overview projection is active-platform-grant checked and limited to commercial fields. No direct implementation action ID matches S06 in app-implementation-action-matrix.csv. Screen stays open for full acceptance. Current-source P6 responsive proof: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-07/receipt.json (320/390/768/1024/1440, EN/AR, Light/Dark). Current-source P6 run 08 passed and was visually inspected. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-08/receipt.json; screenshot SHA-256 manifest is in the same directory. Rows remain open for full acceptance, route/state coverage and existing gaps. Current-source P6 run 11 now verifies overview selection → summary → explicit full billing → overview return with restored keyboard focus, EN/AR, 320/390/768/1024/1440, Light/Dark, and the Academy Owner 403/no-projection control. The selected current capture was compared with the original at 1440×900 EN Light; synthetic record values differ. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-11/receipt.json. Whole-app review recapture passed all registered groups; neither result closes S06.
Current pinned Node 24 P6 run 19 retested the six Platform Owner areas and the overview/list/detail/return path in EN/AR at five widths and Light/Dark; fresh evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-19/receipt.json and screenshots.sha256. The rendered overview was compared with the original EN desktop. S06 remains open for full implementation/hosted/device/human/Owner acceptance and unsupported operational measures.
Current-source P6 run 24 is the matched selected-overview comparison at 1440x960 EN/AR Light/Dark within the six-area, five-width matrix. The reference-aligned Contracted MRR caption is retained; the selected inspector return label now stays on one line, three utility controls stay grouped at 44px, and row focus restores on return. Receipt and captures: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/receipt.json. Current fictional amounts are not replaced with the prototype EGP values. S06 stays open for complete mapped acceptance, hosted/device/human/independent and Owner evidence.
Matched-size visual record: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/s06-visual-comparison.md. The final 1440x960 selected view is reviewed against the original; the initial wrap-defect baseline was 1440x900, so that particular before/after comparison remains explicitly partial.
23 Dec current-source Platform Owner destination replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` passed EN/AR, 1440/1024/768/390/320px, Light/Dark and normal motion with six areas, overview selection, legacy links/history, keyboard return, empty/retry and Academy Owner denial/no-projection. The matched November overview, current selected destination screens and their differences are documented in `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/comparison.md`. Current values are synthetic and not reference data. S06 remains open for unsupported operations measures and complete hosted/device/human/Owner acceptance.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec current-source overview reconciliation: docs/07-handoff/evidence/apex-phase11-s06-business-overview-source-2026-12-23.json. Reconciled the actual route distinction, current active-platform-grant checks, four displayed signals, bounded commercial rows and unavailable operations measures. The Node 24 run-03 route suite source fingerprints all match current files. No action ID, metric or permission was invented. S06 remains open for the complete task denominator, unsupported operational data and hosted/device/human/Owner acceptance.

Correction review — Review lead financial indicators and selected academy context against the original. Check return focus, active selection and lawful scope after opening billing.

December 22 · focused proposal · J02

Composition — Use the G1 commercial overview: heading/period/freshness, a restrained row of supported financial and subscription signals, actionable exception queue and academy portfolio. Selecting an academy opens the right contextual inspector; keep exact population and source caption beside every metric.

Interactions — Filter portfolio, select academy, open scoped summary, open billing explicitly, return to same filter/selection with keyboard focus restored. Claims summary goes to a filtered queue.

Roles — Platform Owner with active platform grant only. Academy Owner receives no Platform projection or write (403/no projection). Do not show unsupported operational metrics or tenant content.

Failure — Partial/missing metric is not zero or an all-clear. 503 retry preserves portfolio scope. Return from billing restores selection, scroll and focus; role revocation clears detail.

Verify — Match original at same viewport; EN/AR, 320/390/768/1024/1440, Light/Dark; selected academy, scope denial, metric population, stale/partial data, 503 retry, keyboard return and full acceptance.

## S07 · Tenant detail · platform · open

Original Apex reference — B · commercial · platformPanel · Portfolio selection > relationship summary > back to portfolio

Pattern and workflows — XP07 · W03 W05 W06

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · tenant

Requirements — F0; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Route/authority map: docs/07-handoff/evidence/apex-phase11-platform-route-authority-2026-12-21.json. Current academy selection uses the UUID query/state and preserves origin/section/history. P6 run 12 verifies Academy Owner denial (403, no projection or write) and the existing selected-academy commercial-audit read with real synthetic rows for two academies: only the selected event returns, and a 503 retry preserves the academy filter. No direct action ID matches S07. Agreement, Usage and Invoices remain mapped to tested current sections. History is partial: current commercial labels/timestamps do not reproduce the original contextual actor/title/detail timeline. Data lifecycle request/review and renewal-equivalence remain open. Full acceptance, hosted/device/human and Owner checks remain outstanding. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-12/receipt.json; action map: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-12/s07-panel-action-map.json.
Current pinned Node 24 P6 run 19 retested selected-academy detail sections, plan forms, navigation and return in EN/AR at five widths and Light/Dark; fresh evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-19/receipt.json. Form widths are compact, but some desktop whitespace remains. Existing Data lifecycle request/review and renewal-terms preview still have no authorized matching action; history stays partial. S07 remains open.
Current-source P6 run 24 retested the selected-academy summary, full billing transition, return, selected sections, history and denial/retry paths with the P6 matrix. The inspector return action is now legible at the matched 1440x960 reference size. No data-lifecycle request/review, renewal-terms preview or new permission was added; those remain unmatched and open. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/receipt.json.
22 December billing UI correction: the current selected-plan view was reflowed from two half-width stacked operations to a responsive paired desktop grid; both forms stack on narrow screens. `test_platform_destinations.mjs` passed EN/AR, 1440/1024/768/390/320px, Light/Dark, six destinations, layout/overflow, navigation, return, error/retry and Academy Owner denial. `test_platform_commerce.mjs` passed the local synthetic admission/setup, billing, prepaid proof, recovery, settlement and archive/download journey. Screenshots and receipt: docs/07-handoff/evidence/apex-phase11-platform-billing-2026-12-22/. This is partial local evidence only; original lifecycle request/review and renewal preview remain unmatched, history remains partial, and S07 stays open.
22 December follow-up: the bilingual isolated platform-commerce replay exposed the Academy Owner Plan changes panel hidden by a Platform Owner-only layout wrapper. The component now renders the existing proposal/review action for the subscribed Academy Owner; server authority and business rules are unchanged. The current synthetic commerce replay passes the Academy Owner proposal and acceptance in EN/AR. S07 remains open. Comparison and receipt: docs/07-handoff/evidence/apex-phase11-platform-billing-2026-12-22/comparison.md and receipt.json; focused replay and decision captures: docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/.
23 Dec current-source Platform Owner destination replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` passed the selected academy and billing navigation/return cases in EN/AR, five widths and Light/Dark, including error/retry and role denial. The matched composition decision is in `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/comparison.md`. The current authorized projection still has no data-lifecycle request/review action, renewal-terms preview or full actor/title/detail history, so S07 remains open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec current-source selected-academy reconciliation: docs/07-handoff/evidence/apex-phase11-s07-selected-academy-source-2026-12-23.json. Current Node 24 destination and commerce receipts cover selected academy, plan review, invoices/prepaid recovery, usage/finance, navigation/return and role denial. The history projection remains partial; data request/review and renewal preview have no approved mapped task/action. S07 remains open; no business rule, data projection or permission was added.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · focused proposal · J02

Composition — Use a persistent inspector with academy identity/status, agreement/offer version, usage and limits, invoices/claims, permitted audit history and a prominent return-to-portfolio control. Keep sensitive routine tenant content out of Platform scope.

Interactions — Open selected academy, switch inspector sections, deep-link to full billing, view agreement/usage/invoices, retry read, return to original portfolio selection.

Roles — Platform Owner only for platform detail; academy-side subscription is a separate scoped surface. Do not add data-lifecycle powers or broaden tenant visibility.

Failure — 403 returns no projection. 503 retry preserves selected academy. Unknown settlement remains uncertain and cannot be replayed as a new payment. Back restores portfolio and focus.

Verify — EN/AR, five widths, both themes; identity/UUID correctness; denial with zero data/write; selected filter after retry; agreement version; history completeness; lifecycle actions remain absent until authorized.

## S08 · Catalog / plan versions · platform · open

Original Apex reference — A · commercial · catalog · Platform Owner > Plans > Plan catalogue and version actions

Pattern and workflows — XP18 · W03 W06

Historical mapping — apps/web/src/app/[locale]/platform/commerce/page.tsx · subscription · catalog

Requirements — R1; proposed placement pending D-018; prototype availability separate · AO-073; AO-074; AO-075; AO-076; AO-077; AO-078; AO-079; AO-080; AO-081; AO-082; AO-083; AO-084 · SEC-J20 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — P6 run-03 exercised the real product catalog on the six-destination route in EN/AR, desktop/phone and Light/Dark. It checked published plan/add-on rows and keyboard switching between the Plans and Add-ons groups. Evidence: docs/07-handoff/evidence/apex-phase11-p6-platform-owner-return-2026-12-21/run-03/receipt.json and catalog captures. Drafting/retiring versions and their permission, validation and recovery paths were not exercised by this matrix; the full S08 acceptance is not mapped. Keep open. P6 run-02 rechecked catalog within the six-destination EN/AR desktop/phone Light/Dark suite. It did not exercise all draft/retire mutation permissions, validation and recovery; see docs/07-handoff/evidence/apex-phase11-p6-selected-academy-sections-2026-12-21/run-02/receipt.json. Keep open. Current-source P6 run-14 rechecked the catalog destination in EN/AR, desktop/phone, Light/Dark. Draft/retire mutation permissions, validation and recovery are not established by this run; partial only, keep open.
22 December S08 comparison and local replay: the matched November 30 Plans/Add-ons reference was rendered beside the current catalog; the December 22 preview controls and commentary remain out of the customer app. Current table keeps the original aligned offer/price/terms/status/actions hierarchy and replaces three verbose lifecycle cards with labelled counts from loaded results. Accepted-use counts and full agreement impact are absent from the permitted catalog projection; add-ons have no numeric version in that projection. Both were left unclaimed. `run-20/comparison.md` records the decision and links reference/current images. Node 24 connected commerce passed EN/AR create/publish/retire, validation, search/filter/reset, cancel, failure recovery and Academy Owner 403, alongside billing/prepaid paths. The six-destination replay passed EN/AR across five widths and both themes, including add-on-only and empty projection, history and retry. S08 stays open for missing projection/numbered add-on history, complete route-row reconciliation, hosted, device, human and Owner evidence. Receipt: docs/07-handoff/evidence/apex-phase11-s08-catalog-2026-12-22/run-20/receipt.json.
23 Dec current-source Platform Owner replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` exercised the populated Plans/Add-ons catalog, explicit tab selection and URL/history state, empty tab/catalog, desktop comparison table and narrow stacked rows in EN/AR across five widths and Light/Dark. This adds current route and layout proof only. Draft/version mutation permission, validation, interrupted save and full S08 acceptance remain open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec Node 24 current-source connected commerce route replay: the same current-source suite recorded in docs/07-handoff/evidence/apex-phase11-s02-invitation-2026-12-23/receipt.json invokes the current platform catalog and prepaid workspace test modules. It exercised plan/add-on draft, validation, create/publish/retire, cancellation, search/filter/reset, lost-reply recovery and Academy Owner 403 controls; source review inputs matched current files. The 23 Dec destination matrix remains the separate visual/layout/history/empty-state proof. S08 stays open for missing authorized accepted-use/affected-agreement and numeric add-on history data plus hosted/device/human/Owner acceptance.

Correction review — Earlier catalog cards obscured comparison. Inspect the latest candidate for aligned prices, lifecycle summary, permitted actions, add-ons-only entry, filter and recovery.

Action contract — IMP-J20-A01 · J20-A01 · Academy Owner issues a prepaid invoice, submits a private claim and reads historical records. Platform Owner reviews proof, reconciles settlement and finance and inspects the scoped audit. · unassigned, trial, due, grace, restricted, active, pending, rejected, settled, expired, superseded, expired proof, unapplied credit, uncertain outcome · AT-073; AT-074; AT-075; AT-076; AT-077; AT-078; AT-079; AT-080; AT-081; AT-082; AT-083; AT-084 · D-009; D-010 · docs/02-workflows/platform-billing.md

Loading and recovery — L13 · Current permitted plan/invoice and actionable status · Settlement; assignment; trial transition; explicit refresh · Pending proof; incompatible downgrade; unknown payment

December 22 · boundary only · J20

Composition — A single aligned catalogue table with Plans/Add-ons grouping, price/currency, limits, entitlements, effective date, version and lifecycle status. A version comparison inspector shows old/new terms and affected agreements before any publish/retire operation.

Interactions — Search/filter, compare versions, open draft editor, validate, save draft, review affected agreements, publish/retire only under approved policy. Add-ons have an explicit catalogue entry.

Roles — Platform Owner only. Existing academy agreement must retain its accepted version; new publication never silently rewrites existing contracts. Provider activation is not implied.

Failure — Validation and stale-version errors keep the original draft. Concurrent edits show conflict. Lost reply reconciles the same operation. Retiring a version must not orphan existing agreements.

Verify — Draft/retire matrix by permission, version immutability, old/new comparison, affected agreement preview, stale/concurrent/lost reply, EN/AR, five widths, Light/Dark and audit.

## S09 · Platform invoices / proof review · platform · open

Original Apex reference — A · commercial · platformPage · Platform Owner > Payment review > Payments & reconciliation > View invoice. Pending proof is B

Pattern and workflows — XP15 · W04 W05

Historical mapping — apps/web/src/app/[locale]/platform/commerce/page.tsx · subscription · proof

Requirements — R1; proposed placement pending D-018; prototype availability separate · AO-073; AO-074; AO-075; AO-076; AO-077; AO-078; AO-079; AO-080; AO-081; AO-082; AO-083; AO-084 · SEC-J20 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — P6 run-03 covers the payment-review destination and, in the current platform-commerce test, the synthetic claim queue-to-academy-to-review return path, including the disabled decision until a claim is selected. EN/AR phone and desktop states were exercised; the focused queue return is only tested in one desktop/light subcase. Evidence: docs/07-handoff/evidence/apex-phase11-p6-platform-owner-return-2026-12-21/run-03/receipt.json and scripts/apex/test_platform_destinations.mjs. Invoice/reconciliation scope and every required screen variant are not packeted. Keep open. P6 run-02 rechecked the payment-review route and the selected academy claim link, including cross-section navigation and Academy Owner 403/no-projection denial; see docs/07-handoff/evidence/apex-phase11-p6-selected-academy-sections-2026-12-21/run-02/receipt.json. The complete queue decision, persisted ledger/audit and full variant packet remain separate; keep open. Current-source P6 run-14 rechecked payment review, synthetic selected-claim navigation and Academy Owner 403/no-projection controls. Full decision, persisted ledger/audit and complete action packet remain open; partial only, keep open.
22 December S09 retest: the original Payment review reference was captured at 1440x960 EN Light and compared to the current real route. Current queue filters and selected-academy drill-in preserve the review task with available authorized data; the original settled-invoice KPI and paid rows are not in the current overview projection and were not invented. The focused destination replay passed EN/AR, five widths, both themes, queue-to-record-to-queue restoration and focus; six destination suite produced 231 screenshots and a 47.84s no-preference motion recording. A separate isolated synthetic commerce replay passed visible decision impact, accept/reject, duplicate prevention, lost-reply recovery and billing return. Evidence: docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/. S09 remains open for complete visual/action parity, historical coverage and remaining hosted/device/human/Owner gates.
23 Dec current-source Platform Owner replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` exercised payment-review navigation, selected invoice/claim context, queue-to-academy review return, disabled decision before required selection, empty/retry and role-denial paths in the EN/AR five-width Light/Dark matrix. It does not prove every invoice/reconciliation or decision recovery case. S09 remains open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.

Correction review — Check financial summary and claim queue hierarchy against the original. Preserve real proof, decision outcomes and filtered return.

Action contract — IMP-J20-A01 · J20-A01 · Academy Owner issues a prepaid invoice, submits a private claim and reads historical records. Platform Owner reviews proof, reconciles settlement and finance and inspects the scoped audit. · unassigned, trial, due, grace, restricted, active, pending, rejected, settled, expired, superseded, expired proof, unapplied credit, uncertain outcome · AT-073; AT-074; AT-075; AT-076; AT-077; AT-078; AT-079; AT-080; AT-081; AT-082; AT-083; AT-084 · D-009; D-010 · docs/02-workflows/platform-billing.md

Loading and recovery — L13 · Current permitted plan/invoice and actionable status · Settlement; assignment; trial transition; explicit refresh · Pending proof; incompatible downgrade; unknown payment

December 22 · boundary only · J20

Composition — Decision workbench: filtered claim queue at left, selected invoice/proof and expected amount in the center, decision/reason/consequences in the right inspector. Keep actual private proof visible only to authorized reviewers.

Interactions — Select claim, compare invoice/proof/amount/currency, inspect history, accept or reject with reason when authorized, return to queue preserving filter and focus.

Roles — Platform Owner reviewer only. Academy Owner submits proof and sees own claim status, not reviewer controls. Never merge family payments with platform prepaid invoices.

Failure — No selection disables decision. Rejected claim explains reason and permitted resubmission; duplicate or unknown outcome reconciles original claim. Stale evidence blocks decision and returns to refreshed queue.

Verify — EN/AR, 320–1440, Light/Dark; evidence access denial; approve/reject audit; duplicate prevention; original-operation recovery; queue return; invoice/settlement arithmetic and hosted proof separate.

## S10 · Operational jobs / audit · platform · open

Original Apex reference — C · application · services · Compose job receipt and audit from service detail and directory filters

Pattern and workflows — XP19

Historical mapping — services · audit

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Route/authority map: docs/07-handoff/evidence/apex-phase11-platform-route-authority-2026-12-21.json. Existing #commercial-demos-audit/#commercial-audit exposes only platform_commerce/platform_prepaid audit events through x30_commercial_audit with 20-row cursor pagination and active platform-grant enforcement. It does not provide general job/service/status/time/cost/recovery/incident data. No direct action or workflow ID matches S10; no unrelated action assigned. Screen stays open. Current-source P6 responsive proof: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-07/receipt.json (320/390/768/1024/1440, EN/AR, Light/Dark). Current-source P6 run 08 passed and was visually inspected. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-08/receipt.json; screenshot SHA-256 manifest is in the same directory. Rows remain open for full acceptance, route/state coverage and existing gaps. Current-source P6 run 11 refreshed the commercial audit rendering and EN/AR/responsive/theme checks, but it still supplies only commercial audit events. General jobs, service health, cost, incidents and recovery remain outside the available authorized projection; receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-11/receipt.json. No action ID is assigned.
Current pinned Node 24 P6 run 19 refreshed commercial-audit rendering and retry/role denial checks in the full Platform Owner matrix; receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-19/receipt.json. Existing audit contains commercial events only; no general job/service/health/cost/incident/recovery projection is available. S10 remains open.
Current-source P6 run 24 rechecked Demos and commercial audit in the full bilingual responsive/theme matrix, including error/retry and Academy Owner 403/no-projection. This confirms only the current commercial-audit surface; no job/service/health/cost/incident/recovery projection exists or was added. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/receipt.json. S10 stays open.
Current-source run 08 passed the Platform Owner route matrix (EN/AR, five widths, Light/Dark), including filtered commercial-audit failure/retry, selected-academy scoping, exact clipboard copy, and Academy Owner denial for platform finance, audit and demo creation. Normal-motion demo lifecycle playback also passed in EN desktop and AR RTL phone, including localized hold/reactivate/delete audit labels and browser Back return. Receipt and comparisons: docs/07-handoff/evidence/apex-phase11-s10-demos-audit-2026-12-22/run-08/receipt.json and comparison.md. S10 remains open: the permitted audit projection omits actor, and general jobs/health/cost/incident/backup/recovery projections are unsupported. Do not infer closure from these partial local results.
23 Dec current-source Platform Owner destination replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` passed Demos and audit navigation, synthetic lifecycle, scoped audit, denial, empty/retry and return checks in EN/AR, five widths and Light/Dark with normal motion. The matched comparison is in `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/comparison.md`. Current audit is limited to commercial events; jobs, service health, cost, incidents, backup and recovery projections remain unsupported. S10 remains open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec current-source audit reconciliation: docs/07-handoff/evidence/apex-phase11-s10-audit-source-2026-12-23.json. Reconfirmed that the current route returns commercial/prepaid events only, with active Platform Owner grant enforcement, cursor/filter and no general jobs/health/cost/incidents/backups/recovery. The Node 24 run-03 route suite covers current Demos/audit navigation, retry and denial. The 21 Dec route map is historical for source fingerprints. S10 remains open; no new data source or permission was added.

Correction review — Separate supported demos and audit from missing operational projections. Do not simulate provider health or jobs.

December 22 · boundary only · 

Composition — Do not draw a fictional operations console. Keep current commercial audit as a clearly labeled filtered event view. A future job/audit workspace should separate job runs, event history, service observations, incidents and restoration evidence, each with source/freshness.

Interactions — Filter by event type, academy, actor, operation ID and date when those fields exist; inspect redacted detail; copy correlation reference; retry read only. No operational mutation until contracts exist.

Roles — Platform Owner with explicit platform grant. Redact private tenant payloads and secrets; commercial event audit is not a general audit authority.

Failure — Collector unavailable versus service outage; stale vs current; cursor retry preserves filters. An unknown job outcome is not marked failed or retried blindly.

Verify — Current commercial audit stays scoped; no invented health metrics. Future surface requires authoritative job projection, freshness, redaction, pagination, retry and security review.

## S51 · Services overview · platform · open

Original Apex reference — B · application · services · Services overview and source freshness

Pattern and workflows — XP19

Historical mapping — services

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Future Platform services directory only after D-022: environment, capability/service, freshness, current known status, affected capability and safe next action. Avoid a dashboard of invented green checks.

Interactions — Filter service/capability/environment; open detail; inspect source/last updated; follow linked incident or recovery record.

Roles — Platform Owner with authorized operational scope. Redact tenant details/secrets; Academy Owner must not see platform internals.

Failure — Stale feed, collector failed, partial environment and actual outage must be distinguished; retry read only; never claim healthy on missing data.

Verify — D-022 source/cadence, stale/no-data, tenant isolation, redaction, bounded refresh, status accuracy and mobile.

## S52 · Service detail · platform · open

Original Apex reference — B · application · services · Detail > selected capability

Pattern and workflows — XP19

Historical mapping — services · detail

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Service detail should explain service identity, environment, dependencies, permitted metrics, last observation, affected capability, incident links and safe runbook reference. Use freshness labels and source provenance.

Interactions — Open from service list/impact map; inspect bounded observations; link to incident/backup/impact; no restart or mutation until authorized action contracts.

Roles — Platform Owner only. Any support operator capability requires separate D-021/operational policy; not implied.

Failure — Unknown, stale, unavailable and not collected are separate; preserve originating filter on Back; no false service health.

Verify — Authoritative source, freshness bounds, dependencies, tenant redaction, permission denial, failure and exact list return.

## S53 · Health & quality · platform · open

Original Apex reference — B · application · services · Health and quality > affected capability

Pattern and workflows — XP19

Historical mapping — services · health

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Future quality view with explicit metric definition, denominator, time window, source, sample coverage and freshness. Keep estimates separate from verified readings and expose unavailable sources.

Interactions — Filter by service/time/environment; drill into an affected capability/incident; compare only comparable windows.

Roles — Platform Owner with explicit ops scope. No academy-specific content beyond redacted evidence.

Failure — Missing collector ≠ zero incidents; partial sample ≠ healthy; stale sample is labeled stale. Return restores query.

Verify — Metric contracts, denominator, sample completeness, stale/late collector, EN/AR labels, accessible charts, role redaction and reproducibility.

## S54 · Usage & limits · platform · open

Original Apex reference — B · application · services · Usage and limits > meter

Pattern and workflows — XP19

Historical mapping — services · usage

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Separate product entitlement limits from measured consumption. Show current plan allowance, measured value, measurement window, warning threshold only if configured, and source freshness.

Interactions — Select metric/period, inspect affected academy, compare current entitlement/usage, open a permitted plan/change path.

Roles — Platform Owner sees platform-wide usage within authorized commercial projection; Academy Owner sees only own entitlements and usage.

Failure — Unavailable measurement is not zero; quota calculation must use exact plan version/effective date; refresh must not change selection.

Verify — Meter definition and source, offer-version linkage, threshold policy, stale/partial data, role scoping, cross-academy denial, exact period.

## S55 · Costs & plans · platform · open

Original Apex reference — B · application · services · Cost and plan > period

Pattern and workflows — XP19

Historical mapping — services · cost

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · D-022

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Show cost only from an authoritative source with currency, period, allocation method and actual/estimate status. Separate AcademyOS internal service cost from academy subscription revenue and family collections.

Interactions — Filter period/service; inspect source calculation and cost driver; export only authorized summary.

Roles — Platform Owner finance/ops permissions as accepted. Academy Owner must not see platform infrastructure cost; family finance remains separate.

Failure — Missing provider invoice must not be filled with estimates; estimates are labeled; currency mismatch blocks aggregation; return preserves filters.

Verify — Cost source/provenance, currency and period reconciliation, estimated vs actual labels, missing provider, access denial and audit.

## S56 · Capability impact map · platform · open

Original Apex reference — B · application · services · Impact > dependency and fallback

Pattern and workflows — XP19

Historical mapping — services · impact

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Future dependency graph with capability/service nodes, direction, critical path, affected product capability, last observed state and evidence drawer. Use a compact list equivalent for accessibility.

Interactions — Select capability, trace dependencies and affected feature, jump to source detail/incident, copy stable references; no automated remediation.

Roles — Platform Owner only with redacted tenant scope. Do not expose tenant data or imply restart/repair rights.

Failure — Unknown dependency and stale graph are explicit; fallback is shown only if verified; Back preserves selected node and zoom.

Verify — Authoritative dependency registry, missing/cycle cases, freshness, accessibility list alternative, role/redaction, selected-node return and actual incident evidence.

## S57 · Backups & recovery · platform · open

Original Apex reference — B · application · services · Backup > separate restoration evidence

Pattern and workflows — XP19

Historical mapping — services · backup

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · D-015; D-016

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Separate backup inventory, retention/coverage and restore-test evidence. Each backup record shows source, scope, point-in-time, integrity/verification and retention; restoration is a distinct, highly gated workflow.

Interactions — Inspect backup, compare retention, request/record a test restore only under explicit policy, view immutable result. No restore button in a read-only monitoring preview.

Roles — Platform Owner with specific operational recovery authority; sensitive data and tenant contents redacted. Production restore requires separate release/incident authority.

Failure — Backup exists ≠ restore succeeded. Missing checksum, expired retention, partial restore and unknown operation block success labels.

Verify — D-022 and recovery policy, immutable evidence, checksum, restore isolation, RPO/RTO only if accepted, approval, rollback and no production action from prototype.

## S58 · Incidents & changes · platform · open

Original Apex reference — B · application · services · Incidents > change history

Pattern and workflows — XP19

Historical mapping — services · incidents

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Timeline of verified incident/change records with severity, affected capability, start/updated/resolved times, status source, communication and linked evidence. Keep proposals separate from executed changes.

Interactions — Filter incidents, inspect impact, follow linked service/backup/audit record; draft change proposal only if an approved action exists.

Roles — Platform Owner operations only; redact academy-specific data; no Manager or academy authority implied.

Failure — Stale collector, duplicate events, unknown resolution and proposed-but-not-executed changes must be explicit.

Verify — Event source, timestamps/timezone, dedupe, affected scope, state transition, permission and actual recovery evidence.

## S59 · Admission requests/review · platform · open

Original Apex reference — B · application · platform · Admission review using directory selection and panelContent

Pattern and workflows — XP15 · W01

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · admission

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-003; AO-008; AO-011 · SEC-J02 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — 22 Dec current-source UIUX evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-22/academy-directory/comparison.md. Original/current unselected EN 1440x900 captures are byte-identical; selected detail was reviewed EN desktop and AR phone. The current billing link is an identified cross-workspace difference, and the exact selected academy ID and admission return were exercised in the P6 route suite. Component test and screenshots are linked in that note. This remains local and partial; keep S59 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J02-A01 · J02-A01 · Platform Owner · validation; review; receipt; failed delivery; unknown · AT-003; AT-008; AT-011 · M1-D2/D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

December 22 · representative preview · 

Composition — Admission queue separate from academy directory. Show request status, submitted evidence, duplicates and review decision beside selected record; once accepted, link to academy profile/appointment with explicit origin.

Interactions — Filter requests, select one, inspect evidence, accept/reject/request clarification only if supported, then return to queue preserving filters.

Roles — Platform Owner admission authority only. Academy Owner has no admission review permission; no appointment or email delivery is inferred from request creation.

Failure — Duplicate create, rejected admission, failed invitation delivery and unknown create outcome are separate. Return to exact request; no silent duplicate academy.

Verify — Matched original compare, exact academy ID, decision authorization, invitation/delivery separation, retry/original recovery, EN/AR, five widths, theme, focus and Owner.

## S60 · Academy directory · platform · open

Original Apex reference — B · application · directory · Adapt Players list > Profile > Close panel to academy directory

Pattern and workflows — XP05 · W01

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · directory

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-003; AO-008; AO-011 · SEC-J02 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J02-A01 · J02-A01 · Platform Owner · validation; review; receipt; failed delivery; unknown · AT-003; AT-008; AT-011 · M1-D2/D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

December 22 · representative preview · 

Composition — Platform academy directory with stable academy identity, lifecycle/admission status, sport(s), branches and commercial status only where available. Do not copy player columns or mix admission queue into this directory.

Interactions — Search/filter/sort/page, select academy into inspector, open admission or billing through explicit links, return to same population.

Roles — Platform Owner with active platform grant. Academy Owner cannot enumerate other academies; no routine player/family/roster information.

Failure — Failed cursor vs empty, suspended vs rejected vs unknown, role revocation, stale selection and lost page are distinct; 503 retains filters.

Verify — Exact route/role authority, population and fields, selected academy return, pagination, cross-tenant denial, EN/AR and responsive.

## S61 · Create academy/review · platform · open

Original Apex reference — C · application · platform · Compose academy creation and review from admission and admin form patterns

Pattern and workflows — XP08 · W01

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · create

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-003; AO-008; AO-011 · SEC-J02 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — 22 Dec current-source UI evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-22/academy-directory/ui-receipt.json. The actual React component test covered synthetic creation, invitation/setup and lost-response/unknown-state recovery, bilingual phone/desktop variants and focus. It uses synthetic identity/transport adapters and is not API/database or hosted authorization proof. The broader catalog screen and dependent policy remain incomplete; keep S61 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J02-A01 · J02-A01 · Platform Owner · validation; review; receipt; failed delivery; unknown · AT-003; AT-008; AT-011 · M1-D2/D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

December 22 · representative preview · 

Composition — Guided create/review wizard: identity and duplicate check, approved academy profile, requested sports/branches and initial Owner appointment, then a final impact/receipt summary. Keep appointment/delivery separate.

Interactions — Draft, validate, review duplicate candidate, create once, appoint/invite intended Owner and inspect result; resume original after interruption.

Roles — Platform Owner only. Creating academy does not itself prove owner accepted, email delivered or entitlement activated.

Failure — Duplicate submission, unknown create result, invitation rejected/expired, partial setup and wrong identity are distinct; same academy ID restored on retry.

Verify — API/database and auth boundary separately, unique IDs, duplicate, same-original recovery, invitation wrong identity, no false delivery, EN/AR mobile and desktop, Owner acceptance.

## S62 · Owner appointment and delivery status · platform · open

Original Apex reference — C · application · platform · Compose appointment status from membership and delivery history

Pattern and workflows — XP22 · W02

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · appointment

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-008 · SEC-J03 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J03-A03 · J03-A03 · Platform Owner · queued; failed; unknown; revoked; reissue · AT-005; AT-006; AT-008 · M1-I · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

December 22 · representative preview · 

Composition — Owner appointment inspector with invited identity, selected academy, intended role/scope, invite state, created time, expiry/revoke state and separate provider delivery evidence.

Interactions — Issue/reissue/revoke within current authority; open invite status; return to selected academy/admission; no manual mark-as-delivered control.

Roles — Platform Owner appointment authority only. Invited Owner must accept as intended identity. Other invitation types remain their own lifecycle.

Failure — Queued ≠ delivered; unknown response reconciles original; wrong identity, expired, revoked and consumed states prevent replay; return retains academy context.

Verify — Provider delivery evidence, invite token lifecycle, duplicate/reissue, wrong recipient, revocation after acceptance, actor/audit, EN/AR and mobile.

## S67 · Ownership/lifecycle review · platform · open

Original Apex reference — B · application · platform · Lifecycle > protected ownership review

Pattern and workflows — XP15 · W24

Historical mapping — platform · lifecycle

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-017; AO-018 · SEC-J05; SEC-J08 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: scoped directory; duplicate review; relationship review; import result list

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J05-A01 · J05-A01; J08-A01 · Operator / platform recovery fixture · pending staff; branch transfer; revoked; ownership case · AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-017; AT-018 · D-003 beyond M1; D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

December 22 · representative preview · 

Composition — Platform lifecycle review should show academy ownership, current Owner(s), appointments, staff membership lifecycle and protected transitions with clear before/after authority. Keep commercial subscription and data lifecycle separate.

Interactions — Review pending ownership change, appoint/transfer/revoke only when exact accepted workflow exists, inspect invitation and audit, return to academy detail.

Roles — No new ownership power, Manager right or impersonation. Protect sole Owner, current authority and platform-vs-academy separation.

Failure — Last-owner removal, pending invite, wrong account, stale session, revoked/expired appointment and ownership unknown all block unsafe transition; retain original authority on failure.

Verify — D-003/D-021, last Owner, self-escalation, transfer, wrong recipient, revoked session/open tab, audit and current membership recheck.
