# First AcademyOS release

[Continue across clients](../../../CONTINUE.md) · [Master plan](README.md) · [Batch catalog](delivery-batches.csv) · [Current tracker](../experience-execution.csv)

**Goal.** An academy can complete a working day across roles and reconcile the results without a developer correcting its records. A Platform Owner can set up and support that academy, identify what is owed and explain why. The five tasks below give us the first places to test whether that is true.

Use these priorities for decisions within existing batches. The [tracker](../experience-execution.csv) and approved dependencies still determine sequence. These priorities do not change required scope, approve a pilot, defer a contractual test or authorize payments. Only the Owner can change the agreed release scope.

## How to classify remaining work

| Priority | When it applies | What the team does |
| --- | --- | --- |
| P0 · Essential | Failure blocks an agreed essential task, compromises access, money, privacy, recovery or safety, or leaves required release proof missing. | Protect the affected path. Resolve before relying on that capability or claiming its readiness. |
| P1 · Important | A frequent delay, confusing decision or significant manual workaround affects day-to-day use. | Address the largest recurring cost in its owning batch. Measure the improvement. |
| P2 · Enhancement | Additional convenience or polish above the approved baseline. | Reuse an existing pattern. Compare value with new learning, support and maintenance costs. |
| P3 · Future | New market, platform, optional integration or expansion outside initial operation. | Preserve the idea under its existing scope and activation conditions. |

Apply the most consequential applicable priority to each capability. In its existing case, record the priority, user impact, required dependency and proof. A required dependency inherits the urgency of the task it blocks. Missing scope or uncertain authority stays open. A P1–P3 label never waives an accepted requirement. Keep defect severity, release approval and execution order separate.

## Product scope by batch

The examples are review priorities. For exact requirements use [module specifications](product-and-module-specifications.md), [commercial scope](commercial-and-business-operations-vision.md), [offline obligations](../pwa-delivery-and-readiness.md) and the batch exits. Reuse verified work for the same inputs.

| Batch | Initial use and essential proof | Additional priority |
| --- | --- | --- |
| MP-B00 | P0 · Stable requirements, role and decision ownership, evidence and continuity. | P2 · Extra reporting about the planning process. |
| MP-B01 | P0 · Today, actionable priority, Calendar, safe navigation, correct branch and saved work. | P1 · Fewer lookups and faster repeated return. |
| MP-B02 | P0 · Academy setup, branches, grants, revocation, player identity, staff and family links. | P1 · Repeat setup and bulk administration. |
| MP-B03 | P0 · Program, roster, scheduling conflicts, approval, publication and changes. | P1 · Long schedules and reusable defaults. |
| MP-B04 | P0 · Eligible register, attendance, correction, ambiguous scans and interrupted save recovery. | P1 · Faster name matching and roster scanning. |
| MP-B05 | P0 · Trainer assignment, Guardian opt-in, correct child and published results only. | P1 · Easier feedback. P2 · Additional presentation options. |
| MP-B06 | P0 · Correct charges, receipts, allocation, payer statement, correction and refund boundaries. | P1 · Faster reconciliation across periods. |
| MP-B07 | P0 · Actual staff coverage, effective rate, approval, balance and private statements. | P1 · Faster exception review. |
| MP-B08 | P0 · Admission, authority, applicable agreement, entitlement, invoice, proof and restricted access. | P1 · Clear portfolio follow-up and retained selection. |
| MP-B09 | P0 · Correct recipients, private support, honest delivery, failure and recovery. | P1 · Faster support resolution. P2 · Extra message templates. |
| MP-B10 | P0 · Consent, authorized media access, withdrawal and retention wherever enabled. | P2 · Optional browsing enhancements. P3 · Further sharing channels. |
| MP-B11 | P0 · EX-26 scoped totals and source reconciliation, full exports, privacy requests, holds and safe outcomes. | P1 · Frequent report shortcuts. P2 · Optional visualization variants. |
| MP-B12 | P0 · EX-27 units, branch scope, movements, quantity integrity, retry and audit within inventory. | P1 · Low-stock visibility and permitted counting. No inferred accounting scope. |
| MP-B13 | P0 · EX-28 integrated operating days, required devices and offline recovery, performance, cost, monitoring, backups and restore rehearsal. | P1 · Remove repeated operational friction. |
| MP-B14 | P3 · EX-29 native and advanced channels need their own authorization. | P0 for platform-specific safety and readiness before enabling any such channel. |
| MP-B15 | P0 · Truthful offers, manual prepaid settlement, coverage, adjustments, isolation and audit. Preserve offline entitlement obligations. | P1 · Demo administration. P3 · Held provider activation remains subject to explicit Owner authorization. |

Across all batches apply the [Apex reference](../../03-design/apex-signature/DESIGN-SYSTEM.md), existing permissions, EN/AR and accessible device behavior. A hidden essential action or unusable RTL form is P0. Repeated friction is P1. Styling beyond the agreed reference is P2. S23 is an existing Apex implementation blocker. The hardware, worker, local storage and recovery requirements in EX-14 through EX-16 stay attached to affected tasks and their planned resumption. No priority here moves EX-27 or drops the approved release dependencies.

## Prove an academy day

Use the [five customer tasks](product-outcomes-and-simplicity.md#five-tasks-to-measure) and the [measurement protocol](../academy-working-day-acceptance.md#measurement-protocol). Link the existing C1–C5 outcomes and case evidence in each batch. Use safe synthetic records with contrasting states and no real messages, funds or identity changes.

| Person | Goal to give them | Evidence of success |
| --- | --- | --- |
| Platform Owner | Find which academy needs payment follow-up and explain the amount. | Right academy, agreement and invoice, accurate reason, appropriate next action, return without a fresh search. |
| Academy Owner | Identify today's urgent work and complete one action. | Right day, branch, session and visible durable result. A failed read cannot appear as an empty day. |
| Administrator | Register a player, link the intended family and place the player on the published schedule. | One identity, approved access and correct Trainer roster. Identify any step requiring manual database preparation. |
| Trainer | Complete an 18-player register on a phone and recover an interrupted reply. | No lost marks or duplicate save. Correct final total, correction and return. |
| Guardian | Find the right child's next session and published result, then explain the balance if entitled. | Correct child and privacy boundary. Separate payer grant. No exposure after revocation. |

Measure attempts, unassisted completions, time to an understood result, repeated entries, wrong turns, help, recovery and confidence. Include abandoned attempts. Record language, device and sample size. Compare like-for-like with the baseline. Report missing observations explicitly. Use a small authorized, uncoached usability session before broadening a pilot. Only an authorized human exercise establishes whether the person understood the outcome. A simulated grant or direct database edit leaves the corresponding customer step unverified.

## Milestones beyond implementation

1. **Apex implementation.** Finish the [verified handoff](../../03-design/apex-signature/phases/11-closure.md#implementation-handoff), then resume the current EX row. A release deferral alone must not consume the development queue.
2. **Product acceptance.** Review observed tasks, unresolved risks, subjective confidence and measured friction with the Owner. Retain outstanding human, hosted or device work in the acceptance record. Feed any defect into the affected batch immediately.
3. **Operating readiness.** Complete required original batches and retained offline obligations under their existing sequence. At EX-28 compare the actual candidate against the agreed release scope, recovery and operating evidence. Include failure handling, backup restoration, monitoring, support responsibility and a rollback route. Expose missing acceptance and blockers before any release recommendation.
4. **Controlled pilot.** With separate authorization, name participants, allowed data and environment, tasks, support contact, success criteria, stop conditions and recovery procedure. Pause the affected task for private exposure, untrustworthy balances, uncertain writes or lost data. Review repeated use and support burden, repair and recheck. No live trial is authorized here.
5. **Production and later expansion.** Owner promotion remains separate. New channels, real providers, live data and future native work retain their own permissions. Continue measuring recurring friction and regressions using the same task evidence.
