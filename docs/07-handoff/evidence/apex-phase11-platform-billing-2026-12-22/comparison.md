# Platform billing composition check · 22 December 2026

## Scope

Phase 11.7 selected-academy billing (`S07`, partial). This check follows the Platform Owner billing route from the current synthetic workspace and compares its composition with the current Apex reference contract. It does not close the S07 screen row.

## Observed issue and repair

The selected plan state placed “Plan changes” and “Approved benefit migrations” one below the other at desktop width. Each form used about 541 CSS pixels while the right half of the available billing area stayed empty. The two operations are related, independent actions; neither needs a full-width panel at this width.

The two existing sections now share a two-column grid at wide widths, with the original logical order preserved in English and Arabic. They return to one column at 780 CSS pixels and below. Existing controls, handlers, permission checks, values and recovery logic are unchanged.

The original selected-academy overview in [Apex](../apex-platform-commercial-2026-12-19/original-platform-owner-en-1440.png) uses a contextual inspector. This check is the selected billing record workspace, not a matched screenshot of that overview state. The wider selected-inspector and original history/lifecycle parity remain open.

## Evidence

- `scripts/working-day/test_platform_commerce.mjs` passed against disposable PostgreSQL and fictional identities. English and Arabic admission/setup, existing academy billing, invoice/payment proof, private proof review, settlement, recovery and invoice archive/download flows passed. No real payment or provider was involved.
- `scripts/apex/test_platform_destinations.mjs` passed in English and Arabic across 1440, 1024, 768, 390 and 320 CSS-pixel viewports, Light and Dark, all six Platform Owner work areas, navigation, return, history, empty/error retry and permission-denial checks. It also asserts desktop plan-form placement/order, mobile stacking and no horizontal overflow.
- `npm run typecheck` and `git diff --check` passed after the repair.
- Inspected captures: [English desktop selected plan](after/academy-detail-plan-en-1440-light.png), [English phone forms](after/academy-detail-plan-operations-en-390-dark.png), and [Arabic RTL phone forms](after/academy-detail-plan-operations-ar-390-dark.png). The phone captures show the plan summary followed by the two forms in a single readable column above the fixed navigation.

## Follow-up regression repair · 22 December 2026

The bilingual commercial replay exercised an Academy Owner reviewing a proposed plan change and exposed a missing UI path: the existing `Plan changes` panel and Accept/Decline controls were hidden inside a Platform Owner-only layout wrapper. The server already authorizes the Academy Owner decision. The component now renders the same existing controls for an Academy Owner with a subscription; the Platform Owner grid layout remains scoped to the Platform Owner. No server authority or business rule changed.

The refreshed synthetic replay passes the proposal and Academy Owner acceptance in English and Arabic. See [S09 comparison](../apex-phase11-payment-review-2026-12-22/comparison.md) and [receipt](../apex-phase11-payment-review-2026-12-22/receipt.json). S07 still remains partial for lifecycle requests/review, renewal preview, historical activity and broader proof.

## Limits and next action

Evidence is local, synthetic and automated. It does not establish hosted behavior, physical-device quality, uncoached usability or Owner acceptance. S07 remains open for its missing original data-lifecycle request/review and renewal preview, partial history parity, and broader hosted/device/human gates.

The filtered Payment review replay is recorded in [S09 comparison](../apex-phase11-payment-review-2026-12-22/comparison.md). Next: refresh the full current-source experience review and its required static, theme, integrity and freshness checks.
