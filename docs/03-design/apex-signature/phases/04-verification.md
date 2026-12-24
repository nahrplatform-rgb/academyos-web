# Phase 4 — Verification and correction

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** A new AI client can reproduce a failure, make a correction, demonstrate the new result and distinguish what remains unknown. Automate repetitive checks. Keep expert judgment and participant observations distinct. Reuse the S45 pilot method on the current task. Do not start a new hub or replace existing assertions.

For UI work apply the [Apex fidelity contract](../experience/fidelity.md). Original Apex wins visual and interaction conflicts with later briefs. Classify each state A/B/C and retain side-by-side evidence and justified exceptions.

## 4.1 Define the comparison before editing

1. Write one sentence in the user's voice. Example for S45 — “I need to see when access ends, whether a payment is due and how to open the right invoice.”
2. Freeze the relevant expected behavior, current failure and a negative control. Link screen, role, EX, IMP, loading, security, AT and WD references where applicable. Choose the environment that can demonstrate each claim.
3. Select a stable fixture. Keep a method to identify the expected record and amount independently from the rendered UI. Separate disposable writes, read-only observations and unverified claims. Hold third-party effects in isolated fixtures.
4. Preserve reference, before and candidate outputs under distinct identifiers. Pin the source revision and changed input hashes, browser build, scale, fonts, theme, locale, viewport, data shape and run. An uncommitted app may be tested locally. Mark the dirty inputs accurately.
5. Choose a small failing case and a known-good control. The same check must fail on the defect and pass on the good state. Do this on saved before-state evidence or isolated fixtures. Never damage a shared environment to create a failure.

## 4.2 Choose the minimum honest evidence

| Claim | Evidence needed | Insufficient on its own |
| --- | --- | --- |
| Matches the intended hierarchy | Equivalent first viewport, full view and selected state with a recorded visual judgment and differences | Class names, building successfully or counting screenshots |
| Tab opens a destination | Activate the real control, observe selected state, destination content, history and return | Inspecting its href |
| Form rejects invalid input | Trigger the actual form, observe error and focus, retain valid values and verify no write | A validator unit test |
| Save persists | Observe request and result, re-read the independent authoritative fixture or signed-in source and reopen after refresh | A success toast |
| Role isolation | Permitted and denied reads or operations at the relevant server/data boundary, plus absence of private UI after scope changes | Hiding a button |
| Recovery avoids duplication | Controlled lost reply after commit, same original, one durable effect and correct subsequent state | Repeating a new successful command |
| Offline or installed behavior | Correct worker, covered data and key state, network transition, restart and reconciliation on the required runtime or device | Resizing a desktop screenshot or browser-only success |
| A newly invited person can get started | Trace a fresh identity through each supported grant and activation to its first useful task | A prepared database grant, hard-coded test identity or direct API call |
| A person can do the task independently | Representative participant attempts it without coaching and explains the actual outcome | A script, expert prediction or assisted demonstration |

Start with [existing capture instructions](../../../../design/app-experience-review/README.md), [verification guidance](../../../06-delivery/master-plan-v2/delivery-and-verification.md) and [local procedure](../../../06-delivery/local-development-and-verification.md). Use focused UI tests, the appropriate domain fixture and the integrated working-day suite for distinct claims. Add the missing assertion to a relevant harness where practical. Keep fixture adapters, signed-in source and hosted observations distinguishable.

## 4.3 Build a variant matrix for the actual screen

| Variant | English | Arabic |
| --- | --- | --- |
| Desktop light | 1440×900 LTR | 1440×900 RTL |
| Desktop dark | 1440×900 LTR | 1440×900 RTL |
| Mobile light | 360×844 LTR | 360×844 RTL |
| Mobile dark | 360×844 LTR | 360×844 RTL |

Use real localized URLs and app-controlled themes. Check actual direction, computed theme and current workspace before capture. Add the native reference size and around-breakpoint widths for shared patterns. Include tablet, 200% zoom, reduced motion, altered accents and long names. Test keyboard and touch. Keep a separate result for unsupported and unavailable variants with cause. The eight defaults describe rendered coverage. They do not imply every behavior was exercised eight times.

For each applicable primary journey run the real happy path, cancellation, validation, permission boundary and highest-risk failure. Cover both languages and form factors. Allocate failure variants by the risk of different code paths. For instance, desktop side panel and mobile sheet need distinct return tests even if their API call is identical. List all unexecuted combinations and their reason. Repeat all affected variants when a shared fix changes behavior.

## 4.4 Inspect the rendered experience

1. Confirm correct route, role, selected record, fixture, language and theme. Wait for meaningful content and fonts. Do not capture a skeleton as the final state. Record initial and held loads separately.
2. Capture the full first viewport, full scrollable content and representative expanded or selected state. For nested scrolling capture the relevant container. Distinguish fixed overlays and stitched repeats from genuine duplicated controls.
3. Inspect the first focal point, primary action, first useful record, visible error or exception, reading order, unnecessary repetition, mixed icon styles and alignment. Check available space after persistent navigation. Compare at a readable scale.
4. Measure overflow, control overlap, clipped translated text, stale values, hidden focus, excessive wrapping, empty panel use, sticky header occlusion and wrong control size. Local table or calendar scrolling is valid when intentional and usable. Record the actual scroll owner.
5. Align reference regions if source and data match. Document unstable dates, sample IDs and masks. Never hide a price, label, error or control to obtain a favorable diff. For different records compare the structure and meaning. Establish any tolerance from repeated captures of the same stable case. Avoid a universal pixel threshold.
6. Check the same state by keyboard, including entry, traversal, disabled controls, close, Escape, return and accessible names. Verify label relationships, status announcement, chart alternative, reduced motion and that color alone never carries a required decision. Report assistive-technology coverage only when actually exercised.

## Evaluate the task

Use the [five tasks and measures](../../../06-delivery/master-plan-v2/product-outcomes-and-simplicity.md#five-tasks-to-measure) and select the applicable checks below. Record observations in the existing case. Keep the two original scores. These questions help explain a deduction or an unverified dimension.

| Moment | Functional test | Usability and visual test |
| --- | --- | --- |
| Arrival | Verify role, academy, selected record, period and real state. | Ask what this view is for and which fact matters most. Look for the first useful record and primary action before scrolling. |
| Discovery | Use the actual entry control and check its destination. | Observe the first choice, hesitation, wrong turns and help. Check whether the layout gives the important action appropriate emphasis. |
| Work | Count required inputs, submissions and changes to context. Check which steps exist only in the harness. | Challenge duplicate fields, scroll distance, competing actions, technical language, nested cards and oversized empty areas. Preserve necessary approvals. |
| Save | Observe pending state, the authoritative result, one durable effect and a fresh read. | Ask what changed, for whom and whether anything remains to do. Check that confirmations identify the action and leave critical controls visible. |
| Denial or error | Exercise a forbidden action or controlled failure. Verify no unintended write and a safe next path. | Can the person tell what is unavailable, what is still saved and whether to retry? Check localization, retained input and focus. |
| Return | Confirm URL, selected record, scroll, filter, draft, focus and changed authority. | Can the person finish without searching again or losing orientation? Repeat on the appropriate phone or desktop layout. |

**Inspect at task scale.** Match the original first viewport, selected state and return alongside the candidate. Measure usable space after the shell, keyboard and notifications. Record the number of complete, actionable roster rows or decision fields visible. Compare long Arabic names, dates, currency, zoom and touch targets. If content or authority differs from the prototype, explain how the design preserves its intent. A missing data source is a product gap, never a reason to display invented numbers.

**Check realistic pacing.** Exercise ordinary use and fast repeated actions separately. For billing, capture a receipt followed by a refresh under both conditions. Inspect the text, duration and placement of each notification. Confirm that a generic success message cannot mask an unresolved result. A stack of notifications in a fast run warrants investigation. Check normal pacing before estimating customer impact.

**Check preconditions.** List how each identity, permission, relationship and source record came to exist. Trace the earliest step that a customer or permitted operator must perform. Label a setup-only dependency and keep that step open even if every downstream check passes. Verify supported negative paths without creating new grants.

Use the [working-day measurement protocol](../../../06-delivery/academy-working-day-acceptance.md#measurement-protocol) for comparable timing. For human sessions use [11.8](11-closure.md#118-usability-and-owner-review). Report elapsed time from task start to understood outcome separately from browser timings. Include failed attempts and interventions. If nobody was observed, say so.

## 4.5 Exercise a real interaction sequence

Use the following failure matrix for each significant operation where the existing contract supports it. Keep a stable fixture and run writes in an isolated authorized scope. Test response ordering with controlled dependencies rather than arbitrary sleep intervals.

| Case | Trigger | Required observation |
| --- | --- | --- |
| V01 | Enter from a direct link, then from the normal flow | Correct authorized destination and back path in each context |
| V02 | Empty data, filtered no-match and failed or partial read | Distinct messages and safe recovery. Never a false zero or misleading creation action |
| V03 | Hold the secondary request | Main task, input, position and selection remain usable. Only the related detail shows progress |
| V04 | Type invalid data, submit, correct and resubmit | No invalid write. Focus reaches the correct error, values survive and the valid action can proceed |
| V05 | Change selection quickly and release responses out of order | Final selection wins. No stale panel or leaked previous scope |
| V06 | Cancel, close the tab or switch with a dirty draft | Existing guard and explicit outcome. Cancel returns to the precise task |
| V07 | Double click, press Enter twice or submit while pending | One authorized effect, consistent pending state and no second original |
| V08 | Fail before commit | No stored change. Show accurate failure and preserve supported retry |
| V09 | Lose reply after successful commit | Reconcile the existing original and prove one durable effect |
| V10 | Confirm save, then fail the follow-up read | Keep the confirmed result and show a scoped refresh failure. Retry the read only |
| V11 | Apply a concurrent version change | No silent overwrite. Describe the conflict and provide the supported review path |
| V12 | Revoke access, change academy or expire sign-in | Distinguish lost identity from actual denial. Mask unauthorized data and preserve protected work |
| V13 | Refresh, reopen and inspect another permitted view | Same authoritative outcome and correct related totals or downstream status |
| V14 | Lose connectivity and reconnect | Follow the declared online or prepared behavior. Retain pending originals and never fabricate confirmation |

## 4.6 Demonstrate that the checks detect the old failures

- **Subscription.** A before-state showing 3/3 with little prominence and missing currency should fail the information check. A corrected summary should expose the full limit and real amount with unit. Check the amount comes from the right contract.
- **Platform.** Open one intended destination. A link that only changes the hash while unrelated sections stay expanded should fail the exclusive-view expectation when the design specifies tabs. A genuine labeled document index is a separate acceptable pattern.
- **Admission.** Compare zero selection and selected states. Measure how many table fields remain legible and whether the panel contains useful next work. A blank inspector should fail a useful-space review, even when the DOM contains the expected title.
- **Workflow.** Use a harness variant with the wrong selected invoice or lost focus on close. The identity or return assertion must fail. A smoke check that only sees a modal open is too weak.
- **Reporting.** Omit a required variant in a temporary evidence set. The report must show the missing item and refuse a complete score. Preserve the good run separately.

## Record one result

Use this compact schema inside the existing evidence system. The following is an unexecuted example. Replace each field with an actual observation before claiming a result.

```text
Case       S45 · Academy Owner · invoice history → detail → close
Goal       VAL-07 · identify the invoice behind the academy subscription and return
Source     HEAD, affected input fingerprints, test revision, fixture and run
Reference  Commercial / Invoices & payments, named state and hash
Variant    Arabic RTL · 360×844 · Dark · browser and input device
Expected   Same invoice and amount, focus returns to its trigger, selection persists
Observed   Unverified until exercised
Evidence   Relative sanitized screenshot and step-log references, assertion or receipt
Action     Visual-only until exercised, safety or missing-tool reason if blocked
Setup      Identify ordinary setup, allowed operator action and fixture-only preparation
Function   Unverified · record durable result, denied case, recovery and return
Usability  Unobserved · record first choice, time, detours, errors, help and outcome explanation
Judgment   Compare actionable space and clarity, with an evidence link for any deduction
Result     Unverified · reuse the screen and workflow weights with unknowns visible
Issue      Observation, impact, severity, judgment, proposed change and retest link
Next       Open the permitted fixture and identify the invoice independently
```

Store unique runs in approved ignored evidence storage, for example `test-results/apex/<run>/<case>/<variant>/`. Keep a small sanitized receipt for durable handoffs. Never expose access links, account details, real child data, session state or raw traces. If an ignored asset disappears, mark the claim unavailable until evidence is recovered. Do not overwrite historical results.

## 4.7 Score, challenge and repair

Use the [two weighted scorecards](../EXECUTION-PLAN.md#scoring-and-review-workload). Score each observed dimension independently. Give a reason and evidence for material deductions. For an incomplete review, a result such as 62 points from 75 observed with 25 unverified must remain partial. Never normalize it to a complete grade. Compare the same scenario and scale.

1. Keep facts, interpretation and proposed change separate. A critical wrong amount, access leak, lost original, blocked essential task or false success keeps the affected outcome open even with strong surrounding visuals.
2. Review the actual before/after evidence without the implementer's justification when possible. Label guided or self-review accurately. Record disagreement and resolve it with the reference, actual user task and contract. No self-approval by replacing the baseline.
3. Fix the closest shared cause. Test the smallest failing case, a neighboring unaffected control and impacted consumers. If the cause is uncertain, reduce the failing example and inspect the relevant source. Avoid repeated cosmetic fixes to an information-architecture defect.
4. At the integrated checkpoint, refresh factual captures when required and check freshness. Record the assertion, evidence layer and affected revision. Automate repetitive output comparison. A qualified lead owns exceptions, permissions, persistence and final judgment.

### When to stop repeating a check

- Reuse a previous result only if the actual case, assertion, input fingerprints including shared dependencies, fixture, variant, environment and artifact still match. Preserve its date and limits. Reopen when a relevant input changes, a new failure or risk appears, or a required integrated check is due.
- Reproduce the failure, correct its cause, verify the failed case and a neighboring control, then cover affected consumers. Once verified, move to the next unresolved outcome. For a repeat failure, isolate the cause or escalate the dependent decision before another edit.
- A policy block, inaccessible branch or unavailable device needs a recorded reason and reopening condition. Continue other work. Never turn it into a pass, change expected behavior to force it through, or rerun unchanged fixtures to inflate totals.
- Run the required integrated regression and refresh affected evidence together at [11.7](11-closure.md#117-integrated-verification). Preserve all required CI, scope, original-operation and release checks.

**Exit evidence.** At least one known visual defect and one behavioral defect are detected by their respective checks, controls pass, a missing case is visible and a new client can reproduce the remaining task. For a later batch, reuse this method and add only the task-specific gaps.

---

Previous · [3 · Shared components](03-components.md)  /  Next · [5 · Commercial workflows](05-commercial.md)
