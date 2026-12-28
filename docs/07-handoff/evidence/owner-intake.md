# Owner delivery intake · 11.7

Use the [execution order](../../06-delivery/STABILIZATION.md) and [live next action](../apex-current-checkpoint.md). This is a record of claims and checks, never a second queue.

## Sources and limits

Local read-only processing covered all 1,495 and 1,083 stored steps in Antigravity chats ad468653-9b1b-4645-976e-bed915469a48 and 6cdc8511-8d7b-46c8-a4d6-f3ba1b795622. Text extraction covered 86 + 65 written user entries and 105 + 76 assistant text entries. Eleven additional input records lacked a primary text field. Full text was processed programmatically for topics and commit references with targeted inspection of decisions. Embedded attachments and tool output were not independently replayed. No raw chat, login data or private artifacts belong in Git.

The 26 December cross-chat handoff reports 70 commits. Git shows 76 after baseline 894c43bc through 4c8ba87e, split at the mapping commit fc664fd9 into 48 and 28. These are ranges, not authorship proof. Reproduce with git rev-list --count 894c43bc..4c8ba87e. Preserve local changes after that baseline. Never reset to the delivery snapshot.

| Source and steps | Decision or delivery claim | Reconciliation required |
|---|---|---|
| Chat 1, 0–239 | Shell, toast, visibility and calendar exception foundations | Retain earlier permissions, read-only indicators and recovery. Verify active runtime |
| 259–604 | Rejected shallow wrappers and patches. Approved interactive direction, rebuilt Platform portal, billing and chooser. Repeated corrections after completion claims | Inspect real selected academy, locale, permissions, validators, request payloads and response projections. An earlier approval of the look cannot close missing recovery |
| 605–979 | Academy shell and four module waves. Subsequent reports of legacy detail paths and navigation failures | Follow child routes and drawer actions. Confirm cache, deep-link and return behavior on current code |
| 1045–1405 | Simplified Programs, calendar colors and navigation, reported legacy Attendance, incomplete player and trainer profiles, edits and coach availability | Prefer latest implemented squad flow while preserving deep links. Check detail actions and hidden shared screens independently |
| 1420–1494 | Competitive study, no-Docker map, cross-client continuation | Competitor ideas remain proposals. Use generated maps for discovery, never proof of reachability |
| Chat 2, 0–286 | Functional track separated from chrome redesign. EX-26 reports/privacy and role workflows | Reconcile ledger totals, access controls and actual endpoints. Treat claims of live staging separately from local web builds |
| 300–570 | Family and self-pay billing, statements, payer linking, due dates, freeze and renew | Apply later Owner decisions in R1. Avoid duplicate direct and family charges |
| 571–755 | Search, staff reactivation, payroll navigation, rates, branches, pitches and extra sessions | Verify cross-page search, actual status transitions, session overlap and compensation history |
| 756–952 | Conflict/date discovery, publish, roster, archive and repeated program modal revisions | Check exact affected dates and editable states. Use latest accepted flow, avoid restoring rejected intermediate designs |
| 954–1082 | Part A selected, squad filters, scope, weekdays and plan restrictions. Part B remains future work | Verify scope and corrective guidance. No implicit approval to start shop, import, broadcasts or reports v2 |

## Baseline findings

- Delivered claims include both Owner portals. Separate feature components exist. Git at 4c8ba87e shows globals.css plus platform-console.css, platform-portal.css, owner-portal.css and workspace-chooser.css. Feature stylesheet isolation is incomplete. Inspect inline styles and retained shared workspaces.
- User-reported access gap is open. AcademiesView has inspection and billing entry but no explicit restricted filter in the inspected list. Demo reactivation is separate. The EX-30 replacement of academy.x23_state in 20261206120000_ex30_functional_commercial_completion.sql derives commercial state using local dates and period-specific settlement. Check current prepaid paths and hosted differences before drawing conclusions. No blanket override authorized.
- Since the preceding product fingerprint only globals.css changed among inventoried product inputs. The two register-person rule changes affect different DOM structures in attendance-workspace.tsx and prepared-register-panel.tsx. Preserve the pending fix, verify both, and inspect the separate payroll selectors in owner-portal.css. Updating the inventory records bytes only.
- The [stabilization log](stabilization-2026-12-26.md) supersedes early failures where a later replay exists. Local C1–C5, ledger replay, EX-26 and connected family checks have scoped evidence. Do not rerun merely because an older entry says blocked. Saved personalization, expiry after cancellation, other financial edge cases, pending attendance replay, five staging differences and stale capture inputs remain open. Verify current counts. No hosted or release acceptance inferred.

## P01 current route reproduction

- Local Platform smoke passed all six destinations and Back in English and Arabic at 1440px and 360px. Optional workspace chooser prefetch returned 404 in this fixture.
- The connected recovery test initially stopped at the retired admission button. Updating the fixture to use the current appointment flow reached the Platform catalog. The next replay stopped waiting for the retired publish action. The fixture now uses the current draft and publish actions. Existing financial, restricted-operation and settlement assertions remain in place.
- The interrupted Owner working-day test exited successfully on its tested 390px English path with the pending global attendance rules. Feature CSS ownership and prepared attendance remain open for A06.
- P01 completeness, experience quality and persisted recovery remain unverified. The smoke test covers navigation. Hosted and Owner acceptance remain open.
- With the current commerce migrations loaded at fixture startup, the replay advanced through catalog publication to the retired academy chooser. The fixture now enters Billing from the row for the exact synthetic academy ID. The restricted-to-restored outcome still requires replay through the current billing and review controls.
- P01 replay reached Academies → Billing for the exact synthetic academy and successfully assigned the plan. The rendered header showed Trial, coverage 15 November–14 December 2026, zero balance, and a raw `review_plan` action key. Updated the stale plan-card locator to check the same status, period, due and grace information on the current layout. Restricted-to-restored access, persisted settlement and denial after recovery remain open.
- The English replay passed the new localized trial guidance and no-raw-key assertions through Academies → Billing. It then failed the program quota assertion. The synthetic catalog draft had three slots while the first quota case expects two. Aligned the draft to the expected two-slot offer without changing the denial assertion. Restricted-to-restored access and persisted settlement remain open.
- The two-slot rerun passed the program-cap denial and exact persisted count of two. It then stopped at the retired Owner plan landmark. The current route rendered trial status, the expected coverage dates, a zero invoice balance and a 2 / 2 quota. The next P01 action is to align the remaining trial-to-restriction and payment assertions with the current Owner plan and Platform Billing routes. This replay did not reach restriction, settlement or restored access.

### P01 restricted access and existing-claim recovery

- `node scripts/stabilization/test_p01.mjs` passed on the disposable signed fixture. From Academies → Billing, the selected academy showed Restricted and 100000 minor units due. Registration was denied without adding a player. The other academy's Owner received 403 on the billing read and the selected Academy Owner received 403 on payment approval.
- Rejection through Billing & invoices left the amount due and registration restriction intact. The current gateway returned 409 for a new legacy claim, as required by the prepaid transition. The fixture supplied a separate historical pending claim to exercise the still-supported review workflow. Platform approval and exact replay yielded one persisted settlement and zero balance on the original invoice after reload. Registration then persisted one new synthetic player, both Billing and the Academies row displayed Active, and the outsider remained denied.
- Engineering correctness passed for existing-claim recovery. Experience quality passed for the tested English desktop route and return. Full product completeness remains open for recovery through the current prepaid path when no historical claim exists. Arabic, phone, themes, historical settlement isolation, hosted verification and Owner acceptance remain open for this specific case.

### P01 current prepaid recovery

- The local English browser replay `node scripts/stabilization/test_p01.mjs --prepaid` passed on disposable PostgreSQL with no historical claim. Academies → Billing showed Restricted and registration was denied. The Academy Owner issued the current prepaid invoice and submitted a synthetic proof. An unpaid invoice and then a pending claim both left registration blocked.
- The test exposed duplicate proof entry points in Academy Plan. The legacy header action and legacy claim form now use the signed prepaid availability flag to determine eligibility. The current prepaid form remains the entry point when prepaid is available.
- The Platform Owner inspected the private proof and settled the invoice. An unrelated Owner received 403 reading prepaid context and the Academy Owner received 403 trying to approve it. Exact replay returned the original settlement result. Fresh reads and the persisted settlement count confirmed one settlement and a zero balance. One new registration persisted. After reload and Back, Billing and the Academies row showed Active.
- Product completeness and persisted behavior passed for the tested restricted-to-restored route. Experience quality passed for the corrected English desktop proof and return path. Arabic, phone, themes, broader accessibility, hosted verification and Owner acceptance for this replay remain open.

### P01 Arabic phone and themes

- Both `test_p01.mjs --prepaid --ar-phone` and the same command with `--dark` passed on isolated signed synthetic records at 390 × 844. The commerce-only fixture now applies the localized direction wrapper used by the product. The tests checked computed RTL, theme state on both portals, reduced-motion preference, no document overflow on the checked screens, keyboard focus and Enter activation on the named invoices tab, selected-tab state, labelled proof controls and the named proof image.
- Both runs verified no pending historical claim, continued registration denial before payment and while the claim was pending, role and tenant denials, one persisted settlement after exact retry, zero balance, one newly persisted registration, and Active after reload and return to Academies.
- Local P01 prepaid recovery passed for completeness, the tested experience and persisted behavior. Physical-device and assistive-technology testing, hosted verification and Owner acceptance remain separate.

### P01 prepaid recovery presentation

- Academy Plan now leads with signed access status, coverage and payment state. The quote displays the total and dates. A current open or pending invoice takes precedence over another quote, and proof submission targets only the current eligible invoice. The Platform Billing summary and review drawer place access, proof, invoice coverage, submitted amount and balance together.
- Existing signed permissions and idempotent commands were retained. The review reason is required, both decisions remain disabled without it, and acceptance requires the proof to be loaded. The browser matrix submitted PNG in English and JPEG in Arabic.
- The production-fixture browser replay passed in English desktop, English phone, Arabic RTL desktop and Arabic RTL phone. The Arabic desktop harness was rerun with the requested reduced-motion preference after an initial fixture mismatch. Both roles showed Active after reload, exact retry returned the same settlement, one persisted settlement left zero balance, and registration persisted. Unauthorized approval and foreign billing reads remained denied.
- Web typecheck passed. This is local synthetic evidence. No deployment or hosted acceptance. The next queue item remains P02.
