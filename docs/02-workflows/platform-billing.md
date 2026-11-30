# AcademyOS subscriptions, entitlements and platform payments

## Commercial baseline — 26 November 2026

The [frozen commercial vision](../06-delivery/master-plan-v2/commercial-and-business-operations-vision.md) governs new platform subscription and billing work. Start EX-30 with the [Phase 1a handoff](../07-handoff/ex30-commercial-and-business-operations-entry-2026-11-26.md). The EX-23 example below remains the verified fictional workflow and an input to the audit. Approved commercial terms, customer access, authority and settlement each need their own evidence before reuse.

## Manual prepaid launch policy — 29 November 2026

- **Quote and invoice.** An Academy Owner selects 1, 3, 6 or 12 service months. The quote shows the plan version, accepted monthly price, service dates, effective add-ons, billed quantities, discount and total in fictional units. The launch catalog has a zero discount. Add-on segments are prorated by their covered days in each actual service month. Issuance checks the exact quote revision and freezes the version, limits, amount and service lines. A revised quote can replace an unpaid invoice that has no unresolved claim. Replaced invoices and rejected claims remain in financial history.
- **Claim.** The active collection choices are the synthetic InstaPay and approved wallet records. The Academy Owner reports the transfer reference, amount, payment date and sender name, and attaches a receipt. The invoice remains due during review. A past-deadline or superseded invoice refuses new claims. A claim submitted by the deadline can still be reviewed while its covered term can be settled. A repeated reference within an academy is refused. A confirmed reference allocates once per collection channel across academies.
- **Review and settlement.** The Platform Owner opens the scope-checked proof and records their decision. Approval requires confirmation of the stated receiving-account credit. Rejection requires a reason and retains the prior agreement and balance. Underpayment stays due for manual rejection and reconciliation. A confirmed overpayment posts the invoice amount once and creates a separate unapplied credit for the excess. Credit application, refunds and cash movement require their own decision and operation. The recorded operation is recovered before a replacement can be submitted.
- **Coverage and next invoice.** The settled invoice extends paid-through on the same subscription. Eligibility uses the paid plan and effective add-on lines for the covered service dates. An outstanding future change requires the Academy Owner's recorded acceptance before it can enter a new quote. On the first authorized Academy plan visit after a paid prepaid term ends, the workspace issues the next one-month invoice. The Platform Owner can also issue it at that boundary. The Academy Owner can replace an unpaid invoice with a different approved term before a claim. Each cycle takes a separate manual settlement. Automatic renewal remains off.
- **Cancellation and finance.** The 1-, 3- and 6-month terms use the monthly plan's no-unused-month refund rule. The 12-month term represents refund review for remaining full service months. A service failure remains eligible for manual goodwill review under the frozen policy. The workspace shows the annual estimate and policy. Cash confirmed upfront, the portion allocated to the invoice, unapplied credit, service-month recognition and remaining prepaid coverage each have a separate value.
- **Proof and roles.** The signed route accepts one JPEG or PNG up to 1 MiB, decodes and re-encodes it to strip metadata, and saves it atomically with the claim. Owners see their own academy's invoices, claims, settlements and receipts. Platform Owners see scoped commercial data and review history. Organization metadata grants zero access to other academies. The two roles use the same EN/AR workspace sources with RTL on Arabic routes. [Proof retention](../04-engineering/security-and-privacy.md#synthetic-platform-payment-proof) · [Finance specification](../06-delivery/master-plan-v2/finance-simplification-and-control.md#manual-prepaid-platform-billing)

## Commercial records and demo preview — 29 November 2026

- **Prepaid invoice archive.** Both Owner roles can open older prepaid invoices for the selected academy. The list pages by service start, creation time and invoice ID. Current invoice actions remain on the current invoice. A Platform Owner can reopen the service-month recognition for any paid term and page through that academy's prepaid audit history.
- **Private PDFs.** Both authorized roles can download a synthetic invoice with its original plan version, service dates and lines. Once an invoice is paid, they can download a settlement receipt showing confirmed cash, the invoice allocation and any unapplied credit. The server reads the selected ledger in the current role and academy, then renders English or Arabic. The PDFs use fictional units and the existing stable record IDs. Receipt images, sender details and transfer references stay in the proof review workflow. Legal numbering, issuer registration and tax fields remain operating decisions.
- **Fictional demo preview.** The Platform Owner can inspect a pre-seeded roster, class schedule, attendance, staff profiles, sample invoices and summary counts while a demo is active. The dataset is stored with the isolated demo and kept apart from operating records, account memberships and financial ledgers. The read checks current Platform authority and active demo state for every request. Holding preserves the snapshot. Deletion removes its fictional records and keeps the lifecycle audit. Verified prospect access and conversion keep their existing identity gate.

## Billing settings and synthetic operations — 30 November 2026

- **Academy Owner settings.** The signed workspace stores billing name, billing contact email and the choice to receive non-critical reminders. The preference saves independently of notification delivery. Updates check the current revision. Billing contacts do not rewrite previously issued invoices or appear in the operation audit. Active player, branch and staff counts come from the academy records. Storage shows the date of the latest eligible synthetic measurement and reports unavailable where no measurement exists.
- **Paid-through cancellation.** An Academy Owner with current paid coverage can stop future invoice issuance when there is no open unexpired invoice or pending claim. Cancellation leaves settled amounts, prior invoices, proof and paid access intact. An existing pending claim must be resolved first. The action records the date after paid-through as the effective date. This slice does not allocate credits, move cash, determine an annual refund, or delete operating data.
- **Platform Owner reconciliation.** One selected academy shows issued amounts excluding replaced invoices, applied settlement, confirmed cash, unapplied credit, unpaid amount and count awaiting review. Every total uses its own ledger value and fictional minor units. Verified reporting does not constitute a bank statement import or expense ledger. The Platform Owner can grant a higher temporary program limit with a reason and academy-local expiry date. It changes operating capacity until expiry without changing the plan, quote, service dates or historical finance.
- **Demo reactivation.** A Platform Owner can reactivate a held synthetic demo with an intact snapshot. Active or deleted records refuse reactivation. Hold, reactivation and deletion are scoped to the demo and reactivation recovers its original operation. This does not deliver an invitation or give a prospect access.

## Earlier planning integration — 7 November 2026

The [canonical master plan v2](../06-delivery/master-plan-v2/README.md) and [finance simplification specification](../06-delivery/master-plan-v2/finance-simplification-and-control.md) govern current delivery. Provide a complete separate Platform business journey for academy plans, platform invoices, required proof/provider reconciliation, restrictions and recovery. Keep canonical controls and three money boundaries; simplify legacy ceremony without inventing commercial rules or treating tenant-private content as Platform access.

## Local-data planning boundary —LF-v2,2November2026

A future locally retained monthly platform-billing view remains separate from family finance and trainer compensation. Current provider/ledger facts and payment authority are server-only; no offline purchase, subscription activation, refund or entitlement approval follows from cached data. See [the canonical plan](../06-delivery/local-data-and-sync-plan.md). Current implementation/evidence and earlier business approvals are unchanged.

Requirements: AO-073–084. D-009 governs pricing, limits, trials and grace. D-010 governs provider and merchant eligibility. This domain is NAHR charging an academy for AcademyOS, with separate records from family fees.

In the EX-23 fictional trial, the Academy Owner opens **Academy plan** to see the invoice, balance, due date and claim history. A pending bank claim keeps the balance due. A rejection shows the reason and reopens submission. Verified settlement updates the invoice and restores access for the approved period. Trainer pay follows its own earning, approval and payout workflow under **Finance → Trainer pay**. [EX-23 approved example and local evidence](../07-handoff/ex23-platform-commercial-lifecycle-readiness-2026-11-22.md)

## Catalog and entitlement authority

Version the product catalog: plan, price, currency, billing interval, included capabilities, quotas, effective dates and grandfathering policy. A tenant subscription references the accepted catalog version and records trial/active/past-due/restricted/cancelled states according to approved rules. Do not encode customer permissions in editable display labels.

Calculate effective entitlements from the authoritative subscription, overrides with expiry and usage. Owners and managers need the same operational entitlement answer for their academy; a helper that only accepts owners can incorrectly block managers. Permission and entitlement are separate checks: an entitled academy does not make every member a financial administrator.

When restricted, distinguish allowed recovery operations, billing access, data export and read-only historical access from blocked creation. D-009 defines these explicitly. Never delete tenant data merely because a subscription expired. Quota checks use transactional enforcement where concurrent requests could exceed a limit.

## Signup, upgrade and cancellation

The authorized owner reviews price, currency, interval, effective date and service limits before a subscription change. Tax and proration behavior require approved business policy. The server creates the intended change using the catalog version; the client cannot send an arbitrary price.

Online changes remain pending until verified provider state and internal subscription transition agree. Manual pilot activation is possible only through an audited platform action with reason, actor, effective dates and expiry. The UI must identify a manual override so it is not mistaken for a settled subscription payment.

Cancellation records requested time, effective end and retention/recovery behavior. Downgrades preview excess users/branches/features and define how existing records remain accessible. A plan downgrade should not silently truncate academy history or discard queued work.

## Manual proof workflow

The 29 November launch amendment uses atomic private proof custody with the submitted claim and has no upload draft. A later separate object-storage flow would require a private staged upload, verified finalization and tracked orphan cleanup.

Claim states: draft → submitted → under review → accepted or rejected; accepted claims may later have a separate reversal/dispute workflow. Approval verifies invoice, merchant/account destination, amount, currency, duplicate bank reference and proof ownership. A proof is supporting evidence, not automatic settlement.

The idempotency key binds actor, academy, invoice and payload hash. It cannot collide with an unrelated existing payment and return success. Approval applies payment allocation, invoice state and entitlement consequence atomically, with audit and outbox entries. Rejection includes a useful reason and a controlled resubmission path.

## Provider and reconciliation workflow

Use verified signatures, current/rotated endpoint secrets, event deduplication and event-to-operation mapping. Check live/test mode, merchant and immutable provider references. A webhook arriving twice or after a manual refresh cannot extend a subscription twice. When provider payment succeeded but the database update failed, a reconciliation process identifies and completes the missing internal transition.

A daily platform reconciliation compares invoices, settled provider transactions, internal allocations, refunds and entitlement changes. Exceptions have owners and resolution receipts. Do not combine academy family collections with NAHR subscription revenue in the same ledger view.

## Platform administration

Platform admins see tenant health, plan/version, usage, invoice history and support cases with minimum necessary personal information. They can make approved catalog/entitlement changes, but cannot silently become tenant owners. Maintenance controls have one shared authority policy across UI, API and database. Product audit screens must exist and show real events before being listed as available.

## Acceptance

The disposable PostgreSQL suite exercises every term, add-on proration, wrong-role and wrong-academy restrictions, outstanding balances, proof retention and deletion, duplicates, rejection, underpayment, excess credit, changes at the next period boundary, finance recognition, historical record preservation and replay. The connected owner suite uses the English and Arabic routes, signed API, image upload and review, and interrupted claim and approval responses. [EX-30 acceptance and evidence](../07-handoff/ex30-commercial-and-business-operations-entry-2026-11-26.md#manual-prepaid-launch-checkpoint--29-november)

Verify owner and manager operational access, expired trial transitions, duplicate proof submission, invalid file ownership, rejected proof resubmission, concurrent approval, unrelated idempotency collision, wrong currency/provider mode, lost webhook response, entitlement cache invalidation and cancelled subscription recovery. Test the exact read-only/restricted actions agreed in D-009, including exports and guardian access.
