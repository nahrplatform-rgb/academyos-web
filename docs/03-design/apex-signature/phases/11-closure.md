# Phase 11 — Whole-app acceptance

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Milestone C.** Show how well the working app serves each user across modules. Make the result traceable enough to resume repairs in any client. Keep the Owner's reading short and put verification detail behind the summary.

**Scope.** D01–D21, all applicable EX and MP families, the whole-app MP-B13 / EX-28 operating requirements and the separate supporting packages. Track future native scope in MP-B14 / EX-29. This chapter assesses the Apex work. It cannot close those product batches by itself.

## 11.1 Freeze the evidence set

1. Identify the precise candidate. Record checkout, branch, revision, dirty input hashes if any, compiler and runtime versions, the actual fixture set, applicable contracts and build receipt. Label local uncommitted data accordingly. If the tested source changes, identify the dependent evidence and rerun those cases on one coherent candidate.
2. Reconcile the generated [master inventory](../../../06-delivery/master-plan-v2/academy-source-inventory.json) and [Phase 2 map](02-coverage.md) with current files, aliases, routes, navigation, overlays, components, actions, conditions and tests. A newly introduced control needs a disposition. A removed action needs a replacement path or authorized scope change.
3. Reconcile all original candidates with the current screen and action registers. Confirm both directions. Every current reviewable surface has an Apex reference class or explicit gap. Every historical candidate retains a mapping or explained disposition. Count source candidates, rendered surfaces and verified outcomes separately.
4. Build the expected set of supported role × task × state × variant records. Select evidence by exact stable key, candidate and scope. Never combine a desktop English capture on one revision with an unrelated Arabic mobile run and call the whole revision verified.
5. Inspect the oldest and newest evidence still being relied on. Preserve valid earlier proof where source, environment, assertion and artifact still match. Mark an affected result stale when inputs changed or its evidence disappeared.

## 11.2 Calculate coverage honestly

| Population | Count and show | Anti-inflation rule |
| --- | --- | --- |
| Route templates | Discovered, classified, uncovered, redirects and technical-only entries | A working redirect earns a navigation check. It cannot create another successful screen. |
| Screen variants | Expected supported, rendered, visually examined, failed, missing and unsupported with reason | A screenshot from a single environment proves that rendering only. |
| Workflows | Primary and consequential, completed, failed, blocked and unverified | A successful entry or modal opening is partial evidence. Completion includes required outcome and return. |
| Actions | Tested, covered by exact prior verified assertion, visual-only and unsafe to exercise | Count a unique scoped action once per variant and outcome set. Record a failed exercise as tested and failed. |
| Roles | Allowed and denied cases on UI, route, handler and data boundary as applicable | A hidden action or a synthetic role selector cannot establish a denial. |
| Gaps | Unsupported by design, unimplemented, unsafe, blocked by policy, missing environment, stale and defective | Preserve the reason. Never remove a difficult case from expected coverage because its test failed. |

Assign mutually exclusive result states per required case. For each supported set verify that passed plus failed plus blocked plus unverified equals expected. Keep observed and reviewed attributes separately. Count unknown stale evidence under the applicable unresolved status. Report approved exclusions alongside the denominator. A zero denominator is “no applicable cases”. Avoid averaging permissions, screenshots and workflow scores into one percentage.

**Worked example, hypothetical.** Eight supported variants, seven images, six examined, five satisfactory and one clipping defect. The review shows seven rendered, six examined, five satisfactory, one failed, one captured but unreviewed and one missing. The exact workflow result remains separate. Missing evidence cannot become a perfect visual score.

## 11.3 Review product coherence

Group matched first viewports and critical selected states by task. Use small comparison sheets for triage, then inspect outliers at full size. Look across roles as well as comparing each screen with the original.

- **Hierarchy.** Can the user identify their academy, current task, most important fact and next action? Do comparable screens use corresponding heading levels, actions and spacing?
- **Language.** Check equivalent terms, verbs, amounts, dates and status meanings in English and Arabic. Preserve legitimate differences between entitlement, access, coverage, billing state and payment.
- **Interaction.** Search, filter, selection, dismissal, Back, focus, cancellation, pending, confirmation and recovery should behave consistently for equivalent tasks. Distinguish a page link from a tab and a local disclosure.
- **Density.** Compare directories, results, tables, charts, calendars, forms and reading views. Flag unnecessary wrappers, repeated summaries, unexplained blank space, clipped records and excessive scrolling to primary work.
- **States.** Compare true empty, filtered empty, partial, stale, failed, denied, pending and offline. Check actions available in each, particularly after scope changes.
- **Brand and personalization.** Verify signature geometry, typography, dark materials, accent purpose, theme persistence and user choices. Recheck the three historical commercial failures. A redesign should make those specific problems difficult to reintroduce.

For each systemic issue list all affected consumers. Repair and retest the common cause first. Sample visually distinct usages and run affected deterministic checks. When a shared fix changes behavior, revisit every affected critical workflow.

## 11.4 Replay five connected stories

| Story | Start and handover | Proof at the end | Negative or recovery case |
| --- | --- | --- | --- |
| C1 · Academy lifecycle | Platform admission → authorized Academy Owner setup → assigned agreement → invoice → manual claim → platform review | Same academy, agreement version, invoice, settled amount and correct coverage. Historical terms preserved. | Wrong account, rejected proof, duplicate review or reply lost. No real payment or email. |
| C2 · Operating day | Player directory → program → publication → Trainer assignment → attendance → correction → permitted Guardian view | Same published event and eligible athlete. Approved outcome and authorized family projection. | Unpublished change, wrong Trainer, unknown save and revoked link. |
| C3 · Family account | Effective charge → bill → receipt → allocations → payer statement | Same authorized balances over all pages, no sibling detail outside grant. | Foreign bill or partial receipt, correction and same-original recovery. |
| C4 · Trainer statement | Assignment → actual verified coverage → effective terms → approval → partial payout → own statement | Correct rate, historical line, adjustments and outstanding balance. | Substitution, cancelled session, unauthorized statement and interrupted acknowledgement. |
| C5 · Personalization and continuity | Deep link → search → record → edit draft → language and theme → switch task → return → reopen | Correct role and record, retained supported state, stable focus and no cross-scope flash. | Held read, older response, account change, loss of connectivity and protected original. |

Use the actual tested identity at each transition. Link the shared fixture across actors through a sanitized alias. A fixture-only chain remains fixture evidence. When a step cannot be safely exercised, mark the chain partial and identify precisely where the proof ends. Continue the other stories independently.

## 11.5 Technical and device checkpoint

1. Review the changed files and their dependencies against the [current verification workflow](../../../../.github/workflows/verify.yml). Use the repository's Node 24 toolchain and current pinned npm. Run the relevant build before compiled-asset consumers, followed by appropriate type, lint, unit, integration and end-to-end checks. Confirm actual test names, prerequisites and observed outcomes. Preserve existing assertions and failure history.
2. For shared changes, run applicable freshness checks and the full required read-only preflight before any separately authorized publication. If a receipt is stale use its owning suite and supported recording method. Do not substitute a manually edited hash.
3. Check representative route startup, warm navigation, held refresh, request counts, byte or query budgets, memory-sensitive tasks, layout stability and scroll preservation against the [measurement procedure](../../../06-delivery/academy-working-day-acceptance.md#measurement-protocol). Keep first run, repeat, local, hosted and device measurements comparable. Report unmeasured quantities honestly.
4. Recheck keyboard, screen reader where available, text zoom, direction, touch, small viewport, long content and theme contrast on the changed patterns. Identify actual physical devices separately. Check scoped worker and original recovery only in supported environments.
5. Refresh the [factual current-experience review](../../../../design/app-experience-review/README.md) under its capture contract. Inspect the rendered artifact and any uncaptured steps. A clean freshness check concerns inputs. It cannot establish current hosted workflows or correct perception.
6. Inspect artifacts for tokens, private URLs, credentials, real names, child details, attachments, raw traces and request bodies. Keep raw evidence in approved local storage. Replace sensitive material with safe aliases and review sanitized outputs before sharing. No automatic publication or promotion.

## 11.6 Close defects in order of user risk

Record each finding with a durable ID, affected role and path, reproduction, observed fact, expected reference or contract, consequence, severity, recurrence, proposed correction, test and disposition. Attach the evidence layer and source. Avoid a second tracker by linking the existing batch or issue record.

1. Immediate escalation and containment for private exposure, money errors, lost work, false success, duplicate effects or blocked essential tasks. Suspend only dependent unsafe operations.
2. Address frequent cross-app causes with high impact. Evaluate the cost to real users and the number of affected workflows. Fixing one shared control can remove dozens of repeated findings.
3. Repair local usability and visual issues in the owning batch. Preserve the before-state, changed source, exact retest and unaffected comparison.
4. If an action is blocked by policy, name the decision, options, recommendation, consequence and work that can proceed. No arbitrary pass based on an average or an expired artifact.

## Remaining work

Use the [live step](../../../07-handoff/apex-current-checkpoint.md), [five customer tasks](../../../06-delivery/master-plan-v2/product-outcomes-and-simplicity.md#five-tasks-to-measure) and [task checks](04-verification.md#evaluate-the-task). Work through the following sequence inside the existing cases. The letters organize repairs and evidence for C1–C5. They do not create a second tracker or a new round of approval for each screen.

For each task, record the starting state, actor, observed difficulty, correction, retest, remaining uncertainty and evidence link. Reuse matching results under the [retest rules](04-verification.md#when-to-stop-repeating-a-check). If a dependency is unavailable, record its impact and reopening condition, then continue independent work. Escalate a safety failure immediately.

### 11.6A Stabilize the candidate

1. Reconcile HEAD, index, tracked changes and untracked work against the checkpoint and build receipt. Identify which work predates this task. Preserve the paused Review Hub and other work in place. Avoid resets, stashing, cleanups and bulk staging.
2. Confirm an existing recoverable local copy or preserve the pending source, tests and handoff in private local storage outside the checkout. Exclude secrets, ignored state, browser data, private records and generated output. Record paths, deletions, file modes and hashes. Verify recovery in a temporary directory without overwriting the working tree. Keep excluded material in its approved location.
3. Inspect the differences before rebuilding. Confirm the pinned Node 24 and npm versions and use `npm run local:status` to check ownership of development and preview processes. Protect other sessions. Use `npm run build` for a stale compiled app, then `node scripts/verification/web-build.mjs --check`. Investigate mismatches at their source.

**Result.** Identify the exact recoverable input set and current compiled receipt. Keep compiled checks open if they cannot be tied to the same source. Do not attach older screenshots to a changed build as new proof.

### 11.6B Platform Owner

Compare a populated portfolio and selected academy with `apex-complete/commercial.html` at matched desktop and phone sizes, starting at 1440×900 and 390×844. Use authorized synthetic records with distinct agreement, coverage and payment states. Ask which academy needs attention, how much is owed and why. Check the first viewport, selection, visible decision fields and scrolling in English and Arabic, light and dark.

Preserve Business overview, Academies, Payment review, Finance, Product catalog and Demos and audit. Test whether the selected academy, agreement, monthly price, balance, relevant dates and permitted action stay clear together. Use available authoritative values only. Compare a contextual panel with the existing detail route by what the user can see and recover. Preserve a usable phone layout. Exercise a permitted invoice or claim path, denial, Back, URL, selection and keyboard focus. Record any deliberate departure from the original and its benefit.

### 11.6C Academy Owner and administration

Start at Today with a real branch, day and timezone in the synthetic fixture. Find the next class and highest-priority exception, act and return. Check unavailable data, empty states and retained context. Preserve the existing selected-session checks while S23 is deferred.

As the authorized actor at each step, register one player, link the intended Guardian, assign the player to a program and follow the approved schedule through publication. Record repeated entry, permission changes, unpublished visibility and any operator-only prerequisite. Verify the same player and session reach the assigned Trainer. Include a duplicate or interrupted attempt.

### 11.6D Trainer on a phone

Open the assigned class on a narrow phone with 18 players, including long and similar names. Measure usable roster rows, time, scrolls and corrections with fixed controls visible. Distinguish unmarked from absent. Check that the action and totals remain legible in RTL. Interrupt the save response, recover the original submission and reopen the session. Verify one recorded outcome, the final count and the correct correction history. Include an unauthorized Trainer.

### 11.6E Guardian and family

Follow a newly accepted invitation to the child's next session and published result. Identify the actual source of each grant. The [family workflow](../../../../scripts/working-day/test_family_development_day.mjs) uses [fixture setup](../../../../scripts/working-day/owner_db.py) for training and development access. Trace the supported opt-in path separately. If absent, document the missing actor, consent and product step. Never infer access from the invitation alone.

Test child switching, an unpublished result, private correction history, revoked access and return from a stale page. Check financial visibility with and without the separate payer grant. Match the authorized result to the same player and event in C2.

### 11.6F Finance and feedback

Trace subscription, family and Trainer balances independently through a receipt, correction and partial settlement using only disposable fixtures. Verify amount, currency, period, remaining balance and next action at each end. Keep denied reads, original-operation recovery and unchanged balances in the other ledgers as controls.

Reproduce the four repeated save messages in the [Arabic phone capture](../../../07-handoff/evidence/apex-phase11-connected-stories-2026-12-20/cross-ledger/owner-billing-ar-390.png) at ordinary and rapid pacing. Determine which actions generated them and what they cover. Make confirmations specific and keep the next action usable. Preserve meaningful pending, failure and recovery messages. Recheck other consumers of shared feedback.

### 11.6G Cross-module coherence

Compare first viewports, selections, details, forms, feedback and return across these tasks. Use 11.3 to identify repeated causes. Correct shared patterns once and retest their affected consumers, including keyboard, text zoom, EN/AR, phone, desktop and supported themes. Document role-specific exceptions.

Check theme persistence by choosing it once through the app, navigating, reloading and returning without test intervention. The [corrected Dark run](../../../07-handoff/evidence/apex-phase11-connected-stories-2026-12-20/cross-ledger-dark-recheck/receipt.json) reapplied the theme after full navigation. It proves rendered appearance for those variants only. Use separate persistence evidence for C5.

### 11.6H Missing steps and decisions

Trace each remaining gap to an actor, affected task, risk, responsible area and condition for retest. Separate absent product paths, unavailable environments, unsupported states and unresolved decisions. Preserve the historical cases until their disposition is evidenced.

- **2 and 16.** Revisit the optional UUID guard when a supported URL contract reaches it, and the later non-owner inspector branch if a supported navigation reaches it. Avoid inventing a route or exposing a private view to exercise a branch.
- **548.** Preserve the positive offline recovery control. Record the cold-start limit when both network and worker are unavailable. Retest if the supported startup path changes.
- **S23.** Respect the [Owner's deferral](../../../07-handoff/apex-history-2026-12-17-to-20.md#19-december--s23-deferred-by-owner). The Owner must decide which Calendar exceptions or incomplete sessions appear, who can see and resolve them and what is recorded. Leave calendar-wide changes deferred. Apex completion requires subsequent authorization, implementation and verification.

## 11.7 Integrated verification

Within 11.7 prioritize [UI/UX refinement](../UIUX-REFINEMENT.md) before final consolidation. Resume the first unfinished outcome from the live checkpoint. Apply the same quality criteria to subsequent UI work.

Complete [full-app reconciliation](../RECONCILIATION.md) before 11.8. The closure validator checks the register alongside the existing implementation report.

After Academy Owner, complete the [Platform Owner portal sequence](11-7-platform-owner.md) inside 11.7 before final consolidation. Follow the live checkpoint for the first unfinished outcome. Carry any unresolved required work into the open cases. Preserve the original handoff gates.

Reconcile one candidate under 11.1–11.2. Run the required checks under 11.4–11.5 and inspect the actual outcomes. Follow the same synthetic records across C1–C5. Verify the allowed task, a meaningful denial and recovery at each consequential handover. Recheck irreversible or external boundaries with safe controls only. Record unexercised effects explicitly.

Report each supported combination, missing proof, critical exception and the two separate scores. Link reusable proof to its inputs. If a shared repair invalidates earlier evidence, rerun the affected checks and required integration before reporting the new candidate. Keep independent review, hosted identity, installed devices and operational readiness in their own evidence categories.

For UI work apply the [Apex fidelity contract](../experience/fidelity.md). Evaluate the rendered task against the shared system and record outcomes and gaps. During 11.7 reconcile affected [portal specifications](../experience/README.md), [cross-role outcomes](../experience/journeys.md) and [evidence](../experience/delivery.md) against actual screen and acceptance cases. Keep C1–C5 definitions above. Reuse valid evidence. Keep missing required behavior open and proposed or future capabilities outside current acceptance.

## 11.8 Usability and Owner review

Use realistic, uncoached tasks from the five-role table with representative participants when authorized and available. Give a goal such as “Which academy needs payment follow-up and why?” Avoid naming the target control. Use synthetic data and record the role, language, actual device, first choice, elapsed time, help, errors, recovery and how the person explains the outcome. Count abandoned attempts. Record observations without identifying the participant. No outreach, recording or customer pilot is authorized by this plan.

Distinguish automated correctness, expert inspection and observed unassisted use. Keep human outcomes unverified when nobody was observed. Repair demonstrated friction and retest the affected task. Present the highest-impact differences and remaining decisions at milestone C. Owner acceptance, wider operating checks and any controlled pilot retain their own scope and authority.

## Implementation handoff

Separate three decisions. **Implementation** means the authorized Apex behaviors, visual review and required engineering checks for one candidate have been demonstrated. **Product acceptance** records real observations and Owner judgment. **Release readiness** includes the agreed hosted, operational, device and deployment checks. The universal request switches to EX at the first milestone. The other two retain their original requirements and authority.

1. Reconcile 11.1–11.8. Inspect the outcome of each linked test, comparison and failed or unobserved step. Reuse verified evidence only for unchanged dependencies. An unimplemented customer step, unresolved S23, critical defect or required engineering check still missing keeps Apex open. If a genuine human, provider or environment prerequisite prevents only separate acceptance, record that obligation and its resumption condition. Never relabel an implementation failure to advance the plan.
2. For S23 apply the [23 December 2026 Owner decision](../../../07-handoff/owner-decisions-2026-12-23.md): either implement and verify the authorized read-only derived Calendar exception indicators (`S23 · Owner authorized · ` line with `S23` set to `verified`), or if cross-period calendar-wide rollups remain carried into EX-26/EX-28 (`S23 · Owner deferred to EX · ` line with `S23` kept `deferred` and recorded in `acceptance_record`), bind the exact decision line in the report so transition to EX-26 never deadlocks.
3. While `Phase` is `11` and `State` is `in progress` or `ready`, set the actual review step beginning `11.8`. Reconcile branch, base, inventory, original references and current compiled receipt. Test the relevant real app paths before reporting success. Retain failures and superseded evidence. Record final implementation outcomes, participant observations or gaps, Owner status, hosted and device checks, deferred reviews, responsible follow-up and resumption conditions in the milestone C evidence. Preserve applicable blockers.
4. The agent prepares the following small index in the **existing dated evidence folder**. Write one JSON file only when outcomes are known. Reference the actual underlying artifacts, without copying raw traces or confidential data. No second list of active work is needed.

| JSON field | Contents |
| --- | --- |
| `schema` | `apex-implementation-v1` |
| `base_head`, `product_sha256` | Git base and selected product fingerprint of the verified candidate, reconciled with the live checkpoint. |
| `build_sha256` | SHA-256 of the actual `apps/web/.next/academyos-build-source.json` bytes after the repository build and tests. Rebuild and retest affected paths if stale. |
| `implementation_blockers` | List of outstanding implementation blockers. Must be empty at transition. |
| `s23` | Object with `decision` equal to `authorized`, `record` pointing to the genuine decision file and `excerpt` equal to its exact authorization line. |
| `checks` | Object with [stabilization](../../../06-delivery/STABILIZATION.md) keys `R0` through `R4`, `C1` through `C5`, `S23`, `visual`, `coverage` and `regression`. For each include positive integer `required`, equal integer `passed`, plain `observed` outcome and `evidence` path. Establish counts from 11.2 and actual case results. Include every required case, negative control, variant and recovery path in the relevant denominator. Link any approved exclusions. |
| `acceptance_record` | Separate dated Markdown record for human observations, Owner and release follow-up, including remaining risks. Keep that snapshot immutable. Reference it in subsequent acceptance evidence. |

Use repository-relative paths below `docs/07-handoff/evidence/` for the report, linked evidence and acceptance record. Use a unique dated directory, safe filenames and durable sanitized files. Link a stable case summary when its underlying artifacts span several locations. Reuse the working-day checks and the two existing scores. No new score is required.

**Transition.** The agent uses the pinned toolchain and runs `python3 scripts/continue_academyos.py --finish-apex REPORT`, replacing `REPORT` with the actual report path. The command checks the candidate and compiled build, binds the evidence to its content and atomically replaces the active Apex summary. It preserves the earlier notes and leaves the EX tracker intact. Its checks verify consistency. The agent still has to inspect the real evidence and Owner authorization.

On `ROUTE EX` in [universal mode](../../../../CONTINUE.md), immediately read the current row's evidence and begin the authorized development action in this same session. For an explicit Apex-only request, stop at the requested boundary. Never treat release follow-up as development authority. On interruption rerun the default read-only command before any retry. Reconcile errors from real records. Do not edit the final state, evidence hashes or past scope manually. Subsequent EX work updates its own evidence and the live inventory. Preserve Apex on its verified candidate and recheck affected workflows under the new batch.

## The Owner summary

Provide a concise milestone with expandable evidence. Use this format at A, B and C to make progress comparable.

```text
Outcome        One sentence describing what the user can accomplish
Demonstration  Up to three paired examples and one meaningful flow or recovery
Evidence       Candidate, environment, actual roles, supported variants and counts
Usability      Observed task outcomes, assistance, friction and unobserved cases
Scores         Screen score and workflow score separately, with unverified weight
Risks          Critical or high-impact exceptions first, including blocked cases
Decision       Only a material choice, recommended option and consequence
Next           Next safe action and where detailed evidence can be inspected
```

Present the commercial samples at A, the operational day at B and representative cross-role proof at C. Do not ask the Owner to audit every screenshot. The lead should resolve routine defects and bring back exceptions. Keep any mandatory acceptance, security and release actions explicitly separate.

## Preserve the result

Keep original references immutable. Associate each accepted product comparison with a reviewed difference, stable scenario and source. Baseline changes require a recorded reason and comparison to prior intent. Do not automatically promote the latest candidate's images to the expected set.

For a new page, add an entry condition, reference class, component pattern, supported variants, primary workflow, negative case and evidence pointer. For a shared component, rerun its named consumer checks. For a new financial or permission action include the real authority and recovery cases. On client change restart from the scoped checkpoint.

**Ownership and finish.** Scripts reconcile inventories, assertions and evidence freshness. Lower-cost reviewers can group comparable screens and identify outliers. The lead reconciles the five stories, checks critical claims and delivers the summary. Keep implementation open until all required cases for the declared scope have been resolved. Leave the exact gap and next safe action. Use the implementation handoff below. Production readiness and promotion remain separate.

---

Previous · [10 · Entry, portals and devices](10-roles.md)  /  Next · [Resume procedure](../EXECUTION-PLAN.md#switch-clients-or-recover-after-a-quota-stop)
