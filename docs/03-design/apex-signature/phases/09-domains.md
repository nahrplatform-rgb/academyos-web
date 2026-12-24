# Phase 9 — Finance and specialist workflows

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** Each role can explain what changed, trace it to the right record and recover an interrupted action. Follow the connected batches below independently. Keep serious issues visible even when another area is ready.

**Shared evidence.** Use the [three money stories](../../../06-delivery/master-plan-v2/finance-simplification-and-control.md), [product modules](../../../06-delivery/master-plan-v2/product-and-module-specifications.md), [policy decisions](../../../06-delivery/master-plan-v2/decision-dependencies.csv) and [action matrix](../../../06-delivery/app-implementation-action-matrix.csv). Inspect actual supported features before adopting a proposed extension. Link new design findings to the correct existing family.

## 9.1 Draw the financial boundaries first

| Ledger | Primary user question | Identity and source | Prohibited shortcut |
| --- | --- | --- | --- |
| Family collections | What does this payer owe for the covered player and period? | Academy, payer grant, effective charge, receipt and allocation | Treating every Guardian as a payer or counting unapplied money as a settled bill |
| Trainer compensation | What approved work earned this amount and what remains payable? | Effective contract, verified coverage, approved line, linked adjustment and payout | Turning presence or scheduled assignment into automatic earnings |
| AcademyOS subscription | What is this academy contracted to pay and what coverage has been confirmed? | Versioned agreement, entitlement, invoice, proof, settlement and change history | Treating submitted evidence as payment or inferring a role grant from paid service |

Use separate route labels, access checks and empty states. Keep the same formatting conventions across ledgers while identifying currency, amount basis, period and as-of state. Compare statement totals and details for the same population. A record count cannot substitute for a financial total. Never combine incompatible currencies or use a layout calculation as monetary authority.

## 9.2 Family finance

**Scope.** D10, MP-B06 / EX-21, S36–S41, IMP-J17-A01, L11, SEC-J17/J18. Read the [family workflow](../../../02-workflows/family-finance.md) and latest supported examples. Inspect `billing-workspace.tsx`, `lib/billing.ts` and the billing API. Check MP-Q06–08 against subsequent decisions.

1. Open the statement from the correct account. Keep payer, selected player, current due amount, unapplied balance and period in the first useful view. Separate charges, receipts and allocation history. Use clear signs, units and linked sources.
2. Open a bill's origin. Check the effective fee, date range, due date, applicable proration and rounding against the authorized calculation. Use a partial month fixture and a period boundary. Do not hardcode currency or rates from a mockup.
3. Review a receipt with the accepted synthetic method and appropriate reference. Show explicit allocations by bill, partial settlement and the amount left unapplied. Reject invalid amounts and foreign bills without a partial result.
4. Confirm once against a disposable fixture. Hold the follow-up read, lose the response after commit, reconcile using the original identity and verify a single receipt and expected allocation records. Check status on reopen.
5. Exercise a supported linked correction. Original rows remain traceable. Distinguish a bill reduction, unapplied credit, allocation reversal and cash refund. Where a correction needs an unresolved decision, leave a named gap.
6. Reopen as a separately authorized payer. Verify a sibling with a posted balance but no payer grant contributes neither detail nor totals. Internal notes remain private. Remove the grant in the fixture and check stale detail and Back.

**Independent reconciliation exercise.** In `scripts/working-day/test_family_billing_day.mjs` inspect the fixture's current amount units and final assertions before using it. Its sample totals at planning time were due 80000, unapplied 10000 and net 130000 in fixture units. Recalculate due from bills minus credits and allocations plus unapplications. Recalculate unapplied cash from receipts minus allocations plus unapplications. Verify totals across all authorized pages. Use this fixture's exact assumptions only. Never infer a general net formula or production display unit from it.

**Exit.** Operator and payer views reconcile for their respective scopes. One before/after statement, recovered receipt, denied scope and corrected-history case have linked evidence.

## 9.3 Trainer earnings and payout

**Scope.** D11, MP-B07 / EX-22, S42–S44, IMP-J19-A01, L12, SEC-J19. Read the [approved example](../../../07-handoff/ex22-trainer-compensation-readiness-2026-11-22.md) and current [compensation workflow](../../../02-workflows/trainer-compensation.md). Inspect `trainer-arrival-panel.tsx`, `trainer-compensation-workspace.tsx`, `lib/trainer-compensation.ts` and the payslip implementation.

1. Show scheduled assignment, arrival, actual coverage, earnings eligibility, approval and payout as distinct facts. Clearly identify pending exceptions and who can resolve them.
2. Compare the actual coverage date in the academy zone with the effective contract. Check one overnight class, a shortened eligible class, a verified substitute, a cancelled class and an absence. Use the correct rate for the person who covered the session.
3. Show the source and reason per line. Keep explicit preparation and approval steps. Apply the actual actor rule for this operation. The cited synthetic terms permit one Owner to prepare and separately approve. Do not import a different correction workflow's reviewer restriction.
4. Check Trainer read access to their own approved statement, permitted correction request and response. A posted adjustment must preserve the initial line and arithmetic. Internal reasons and other Trainers' statements stay private.
5. Verify confirmed partial payout, reference validation, duplicate prevention, uncertain response and balance on reopen. A payout entry in this test records a fictional result. Never initiate a transfer.

**Worked fixture.** In the cited example a session beginning before the rate change earns 100.00. Two later eligible sessions earn 120.00 each, including substitute coverage. Absence and cancellation add zero. The total is 340.00. A confirmed fictional 200.00 payout leaves 140.00. Check that the current fixture still uses these terms before comparing the UI, statement and payslip.

Use `scripts/working-day/test_trainer_arrival.mjs` and `test_trainer_compensation.mjs`. Verify explicit arrival cannot create coverage or pay. Recheck the class and relevant statement under both audience scopes.

## 9.4 Recheck the commercial boundary

Return to the [Phase 5 cases](05-commercial.md). Open the same academy in the three distinct financial contexts. Check workspace labels, links, browser history, amounts, dates, status badges, permissions and exports. A family receipt should not change the academy subscription. A subscription proof must not pay a Trainer. A commission or compensation record cannot change a family balance without a separate governed operation. Verify actual downstream values in a controlled fixture. Recheck restricted-service messaging without granting broader access.

## 9.5 Development and publication

**Scope.** D12, MP-B05 / EX-20, S31–S32, applicable S46–S47, IMP-J16-A01, L10 and SEC-J16. Read the [connected development journey](../../../07-handoff/ex20-family-trainer-development-day-2026-11-21.md).

- Start in Trainer Today with an eligible completed session. Confirm the right assigned session and rostered athlete. Open a saved draft and verify player identity. Keep strengths, improvement focus and next steps easy to scan. Preserve bilingual wrapping.
- Save and resume a draft. Trigger validation, a pending save, a changed assignment and a conflict. No draft becomes family-visible through an autosave or status badge.
- Submit for review. Open as Owner, return for revision with an internal reason, reopen from Trainer Today and submit the revision. Compare the exact family preview with the permitted published result.
- Switch children in Guardian context and verify each selected child's published feedback only. Test denied access, amendment or withdrawal as supported. Internal review notes, unpublished drafts and unrelated athletes stay absent.
- Run the relevant `scripts/development/` suites and `scripts/working-day/test_family_development_day.mjs`. Keep scored progression, new sport-specific metrics and ungated Player access subject to MP-Q04 and MP-Q20.

## 9.6 Private class media and Gallery

**Scope.** D14/D17, MP-B10 / EX-25, S33, IMP-J21-A01, L14, SEC-J21 and MP-Q12. Read the [Gallery scope and evidence](../../../07-handoff/ex25-private-media-consent-lifecycle-scoping-2026-11-25.md) through the latest applicable entry.

1. Open the class from Calendar, then the class-specific media view. Show the event and audience. Use the same private library when entering through Gallery. Preserve the class/date on return.
2. Use a generated nonpersonal test image. Verify type and size validation, thumbnail state, progress per item, partial failure and recovery without duplicate media. Verify the supported workflow's durable storage outcome and permitted reopen.
3. Check granted class access, a neighboring class without a grant, an unrelated academy and the exact Manager restrictions. Revalidate on viewing the actual image or derivative. No public share link or automatic family access.
4. Distinguish withdrawal, retention and deletion. Test the approved reversible path or disposable contract fixture. No permanent data deletion on a shared service. Record visibility after withdrawal and whether cached variants remain accessible.
5. Use `scripts/class-media/test_connected.mjs`, `test_image_quality.mjs` and `test_hosted_contract.mjs` after checking their environment and assertions. A hosted-contract fixture does not prove a physical phone upload or a real hosted storage outcome.

## 9.7 Support and communications

**Scope.** D15/D16, MP-B09 / EX-24, S05/S35/S65, IMP-J22-A01 and IMP-J23-A01. Inspect the [support handoff](../../../07-handoff/ex24-communications-support-readiness-2026-11-24.md), current source and MP-Q11/Q17 before adopting later capabilities.

Use an authorized participant and a second permitted role in the same synthetic academy. Open cases, create with validation, reply, mark resolved and reopen. Verify thread order, pending state, duplicate protection, retained draft on failure and correct focus after sending. Check wrong academy, revoked participant and unauthorized action. Confirm the real case state after reopening. Use `scripts/working-day/test_support_connected.mjs` and `test_support_lifecycle.mjs`.

Keep in-app case updates distinct from external delivery. Schema fields alone do not establish a supported inbox, message composer, attachment or recipient flow. Check actual availability. Never send real email, SMS, WhatsApp or push, enable impersonation or claim a recipient read a message from a queued event.

## 9.8 Track remaining modules without authorizing new features

| Domain and case | Minimum design and behavior when supported | Stop or defer precisely |
| --- | --- | --- |
| D13 reports, S48, IMP-J25-A01, EX-26 | Filter by actor, period, scope and unit. Drill into the same population. Compare complete versus loaded totals, snapshot revision, pagination and changed data. Show queued, ready, expired and recoverable artifact outcomes. | Scope definitions, export fields, complete snapshot proof or job authority missing. Preserve the general product tracker's next action. |
| D17 privacy, S49, IMP-J26-A01, EX-26 | Show verified requester, linked subject, exact request type and subsystem states. Distinguish holds, pending, partially completed and closed. Explain permitted next action. | Do not infer deletion, erase real records or expose export content. Unresolved data-class policy and unverified completion remain open. |
| D21 inventory, S34, IMP-J24-A01, EX-27 | Identify item, location, unit, movement, available quantity and original transaction. Preview affected locations. Reconcile receipt, transfer, reversal and concurrent update in isolated tests. | MP-Q18 governs movement rules. A mock quantity never establishes stock. |
| D18/D20 services, S10/S50–S58, IMP-J27-A01 | Show redacted status, time observed, affected task, durable job identity, attempt, failure and permitted recovery. Distinguish unknown health from an outage. | No privileged retry, backup restore, telemetry activation, live service probe or purchase. Separate observation from operating authority. |

**Assignments.** Scripts recompute expected fixture totals and compare authorized record identities. An economical worker can check formatting, local terminology, headings and established table patterns using sanitized examples. The coordinator owns financial policy, privacy, proof, audit, access and recovery. Review one working group before propagating a repeated change.

**Exit evidence.** Each supported domain has one meaningful success, cancellation or failure, denied role or scope and return case with durable evidence where applicable. Keep unsupported operations visible as decisions or backlog. Include the affected contracts and correction paths in the next handoff. No additional Owner milestone is needed solely to inspect routine forms.

---

Previous · [8 · The academy day](08-operations.md)  /  Next · [10 · Entry, portals and devices](10-roles.md)
