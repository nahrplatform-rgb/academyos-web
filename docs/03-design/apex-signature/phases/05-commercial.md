# Phase 5 — Commercial workflows

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Milestone A.** Prove the new approach on the three screens that motivated this work. Start with one complete Academy Owner task. A better-looking header cannot compensate for an unclear next action, wrong amount or inaccessible invoice.

**Contracts.** D03/D04/D19, EX-23 / MP-B08 and EX-30 / MP-B15. Read [the commercial closeout and held scope](../../../07-handoff/ex30-commercial-vision-closeout-2026-12-06.md), [finance controls](../../../06-delivery/master-plan-v2/finance-simplification-and-control.md), [commercial vision](../../../06-delivery/master-plan-v2/commercial-and-business-operations-vision.md) by section and the actual linked actions. Use the later accepted decisions for supported operations. Keep the current manual prepaid path. Preserve the recorded Paymob and Whop hold unless later authority changes it. No real settlement, external notification, destructive lifecycle operation or provider activation.

## 5.0 Collect the minimum pilot evidence

- Capture equivalent before-states for Academy Owner, Platform Owner and admission. Use the original Commercial module for S45, S08 and S09. Use the applicable list and detail pattern for admission. Label differences between exact and analogous references.
- Trace `components/platform-commerce-workspace.tsx` from role-specific entry through read, operation creation, response and `reconcile`. Inspect `lib/platform-commerce.ts`, `lib/platform-prepaid.ts`, `lib/platform-prepaid-contract.ts` and the relevant API handlers under `apps/web/src/`. Identify which controls depend on prepaid capability, permission, eligibility and existing agreements.
- Inventory each current command, condition, view, row identity, deep link and destination. Include privacy/export, history, demos, change proposals, legacy fallback states, unavailable channels and technical audit detail. Give every action a destination before moving it.
- Prepare isolated synthetic examples of active service, a full allowance, pending proof, rejected proof, a settled invoice, a restricted account, future terms and incomplete measurements. Use actual supported fixtures. Keep inaccessible or unimplemented states open. No invented reconciliation.

## 5A Academy Owner subscription

**Route** · `/[locale]/workspace/[academy]/platform-plan`. Verify the legacy `commercial` redirect. S45, IMP-J20-A01, L13, SEC-J20. Relevant components include `platform-academy-billing-settings.tsx`, `platform-prepaid-billing.tsx`, `platform-prepaid-history.tsx` and `plan-change-acceptance.tsx`.

### 5A.1 Give the page one primary purpose

| Current issue in the supplied sample | Target composition | Acceptance check |
| --- | --- | --- |
| Large title-only hero | Compact heading and Manage action. Use the dark summary for the accepted plan, actual price and currency, coverage, next renewal and service status. | A first-viewport inspection reveals what is active, what is paid and what needs attention. |
| Several sections repeat dates and status | One authoritative overview with contextual explanations. Keep the exact invoice dates and agreement history in detail. | The same date retains its meaning everywhere. A paid-through date is visibly distinct from invoice due date. |
| Training programs at 3/3 are easy to miss | Visible capacity summary and accessible text with a route to real usage details. | A full allowance is recognizable without relying on color. Unmeasured storage cannot read as zero. |
| Several commercial actions look equally important | A purposeful next step when action is needed. Keep ordinary exploration and historical records secondary. | Priorities change with the verified state. No urgent payment prompt for a settled period. |
| Billing reminders checkbox dominates a small form | Clear labeled controls and a readable help and validation area at appropriate width. | Help accurately states delivery capability. Disabled states and save result are understandable. |
| Auto-renewal appears off beside a cancellation command | Explain future coverage, automatic charging and the effect of any permitted change separately. | Verify the actual contract before changing the command. Escalate an unresolved business meaning. |

Use a wide overview with a paired breakdown and capacity summary, recent invoices and a contextual briefing where available width permits. At phone width keep the immediate status, action and next date visible first. Collapse secondary detail only when it remains discoverable. Do not duplicate the entire billing profile under every section.

### 5A.2 Establish real destinations

1. **Overview → invoice history → detail → return.** Match the selected invoice, period, currency, amount, paid and remaining balance to the authoritative record. Reopen the same invoice after a refresh when supported. Verify Back, close, focus and list position.
2. **Usage → applicable change.** Show consumption against the effective allowance. Distinguish plan defaults and purchased capacity. Check no limit, zero, unknown, at limit and over a pending lower limit. Show only supported actions.
3. **Plans and add-ons → preview → cancel or accept.** Explain current and proposed terms, effective date, charge or credit, resulting allowance and any access impact. Cancel must make no change. A confirmed fixture must retain prior agreement history and produce the intended effective state.
4. **Profile and reminders.** Open in context. Test incomplete details, correction, cancel, save, reload and failed refresh. Preserve notification policy and distinguish stored preference from actual delivery.
5. **Data and history.** Keep plan changes, proof history, export requests and retention terms discoverable. Separate queued, ready, unavailable, expired and unauthorized artifact states. No automatic download or deletion during inspection.

### 5A.3 Exercise meaningful financial states

| ID | Isolated setup and trigger | What must be visible and true |
| --- | --- | --- |
| AC01 | Active, paid, no action due | Plan and coverage agree with the source. No fictional renewal commitment. |
| AC02 | One full program allocation and an unavailable storage reading | Reached allowance has a clear explanation. Storage remains unknown. |
| AC03 | Unpaid eligible invoice, invalid proof or missing reference | Show the missing requirement, retain permitted input, no false claim or payment. |
| AC04 | Submit a valid synthetic claim once | Pending review is explicit. The unpaid obligation stays distinct from evidence submitted. |
| AC05 | Rejection, then permitted correction | Owner sees an actionable permitted explanation. Preserve the rejected history. Reconcile each authorized original correctly. |
| AC06 | Verified settlement in an isolated fixture | Status, balance, access and history reflect the right academy and invoice. No role elevation. |
| AC07 | Change or cancel flow with a pending future action | Explain dates and remaining access. Dismiss leaves terms unchanged. No implied record deletion. |
| AC08 | Confirmation succeeds but the read fails | Preserve confirmation and retry the read. Never reissue the transaction from a refresh button. |

## 5B Platform Owner portfolio and payment review

**Route** · `/[locale]/platform/commerce`. S06–S10, IMP-J20-A01, SEC-J20. Inspect `platform-owner-commercial-overview.tsx`, `platform-commercial-catalog.tsx`, `platform-receivables.tsx`, `mrr-dashboard.tsx` and the demo components. Follow current source guards for available actions.

### 5B.1 Restructure the work

- **Business overview.** Use a limited number of meaningful signals, a searchable academy portfolio and actionable exceptions. Label the population, period and currency. Active-subscription counts and total academies answer different questions.
- **Academies and subscriptions.** Select an academy and retain list context. Show relevant agreement, invoice, claim and lifecycle facts. Nested details should return to the same customer. Avoid reserving a blank third pane on small screens.
- **Payment review.** Open the queue and one identified claim. Arrange proof, amount, bank reference, invoice, history, review eligibility and decision together. Keep the reviewer confirmation and reason requirements. Do not expose private proof in the portfolio or summary evidence.
- **Finance.** Separate recurring revenue, invoiced amount, confirmed cash, credits, allocated money, outstanding and refunded. Verify equivalent underlying records. Do not treat a stale or partial list as a platform total.
- **Catalog.** Distinguish plan and add-on versions, active terms and drafts. Make version creation and retirement visually distinct. Preserve the implications of publish, retire and prior accepted terms.
- **Demos and audit.** Keep demo lifecycle and technical activity available at dedicated destinations. Use readable event names with exact raw identifiers available only in their appropriate technical context. Avoid front-loading the full audit stream in normal financial work.

Preserve existing URLs and meaningful link targets. If a section is a tab, activate it, show the selected state and switch the intended region. If it remains a document anchor, style and announce it as navigation. Exercise direct links, Back and query changes. The current platform route expects a valid academy when invoice is supplied. A URL-shaped key alone does not establish access.

### 5B.2 Verify the cross-role decision

1. In authorized isolated contexts identify the same synthetic academy and invoice. Observe the Owner side after AC04. Find that claim from the platform queue by its safe fixture identity.
2. Confirm that selecting another academy cannot retain the first proof, reason, confirmation or decision. Hold a response for A, select B, release A. Verify B remains selected.
3. Attempt an incomplete review. Verify the correct validation and unchanged record. In the disposable case reject with the supported reason, inspect Owner-side behavior and return through the permitted correction path.
4. Use a fresh eligible claim for acceptance. Exercise duplicate, stale-version and lost-response cases through the actual validation or recovery harness. Verify one effect, consistent audit history and the correct readback. Use the original operation for uncertain results.
5. Check denied reviewer and foreign-academy cases through the appropriate controlled tests. Keep unavailable signed-in permission proof open. Verify that read-only access and service entitlement have not become additional user grants.
6. Reopen both views and reconcile status, outstanding amount, recognized payment, next date and events by the same scope. No provider or live email step is required for this synthetic journey.

### 5B.3 Protect secondary paths

| Case | Required check |
| --- | --- |
| Draft and publish in disposable scope | Validation, preview, version identity, new offer visibility, unchanged historic agreements and cancel. |
| Customer with outstanding invoice | Correct filtered result, direct entry, list return, partial load and no false “all clear”. |
| Held provider | Preserve current availability and explanation. Never trigger an external checkout to prove the label. |
| Synthetic demo lifecycle | Preview, close and authorized simulated state transitions with delivery suppressed. Keep reset, conversion and real onboarding separate. |
| Audit pagination | First page, older events, stable scope, localized event meaning and useful recovery after a failed next page. |
| Finance comparison | Drill down on the same period and unit. Document pending and unapplied values separately from cash. |

## 5C Academy admission

**Route** · `/[locale]/platform`. S59–S64, applicable S67, IMP-J02-A01, IMP-J03-A03, L02/L03, SEC-J02/J03 and WD-30. Inspect `onboarding-workspace.tsx` and `admission-directory.tsx`.

1. Align page heading, primary creation action and lower-priority refresh. Consolidate repeated explanatory copy into the minimum guidance required. Show meaningful count scope and a compact search and filter row.
2. Start with a useful directory. Without a selection use an informative briefing or on-demand panel. With a selection expose current appointment, delivery, invitation acceptance and setup independently. Retain logical field headings and a clear selected row.
3. Test empty, two records as in the supplied capture, many results, filtered no-match, partial page, long Arabic academy names and held refresh. Preserve the input and results while loading a related detail. Counts must describe the same population as results.
4. Activate a row by keyboard, open detail, use the applicable editing or review path, cancel and return. On mobile the same task should use the available width and restore focus. Switch to another row during a slow read.
5. In an authorized disposable fixture create and review a synthetic academy with external delivery disabled. Exercise missing data, duplicate, corrected input, lost reply and re-entry. Distinguish creation, appointment, delivery provider acceptance, recipient acceptance and saved setup. Never infer one state from another.
6. Test the protected boundary. A platform operator's commercial grant must not grant ordinary tenant data. A tenant role cannot gain platform tools by entering the route. Record actual boundary assertions separately.

## 5.4 Evidence and milestone A

Locate the assertions in `scripts/working-day/test_platform_commerce.mjs`, `scripts/platform-commerce/test_boundary.py`, `test_academy_owner_settings.mjs`, `test_prepaid_workspace.mjs`, `test_demo_reactivation.mjs`, `test_notification_route.mjs` and `scripts/onboarding/test_ui.mjs`. Inspect prerequisites and commands in the actual suite. Avoid external adapters. Add missing real control, keyboard or return assertions when necessary. Use the [full verification method](04-verification.md) on affected states.

**Division of work.** The coordinator owns first compositions, monetary meaning, role boundaries and acceptance. A lower-cost worker may list current labels, map repeatable regions or implement a settled isolated table after the pilot. Scripts collect variants, count actions and reconcile expected IDs. Respect the cost and repair limits.

**Show the Owner** three paired comparisons at equivalent sizes, one invoice-to-review story, the full-capacity and ambiguous-renewal decisions, scores with gaps and any material trade-off. Keep the detailed runs available on request. One decision about a shared pattern should be applied to its consumers. No mandatory per-screen sign-off.

**Exit.** The subscription, portfolio and directory have usable first views and working returns. Secondary capabilities remain reachable. Critical claims have durable evidence or remain explicitly blocked. Reuse the verified patterns in the shell and operations chapters. Never silently accept a visual regression because the old functional suite is green.

---

Previous · [4 · Verification and correction](04-verification.md)  /  Next · [6 · Workspace and appearance](06-shell.md)
