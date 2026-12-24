# Payment review comparison and synthetic replay · 22 December 2026

## Reference and current states

Reference: `design/apex-reference/local-pack/apex-complete/commercial.html`, Platform Owner → Payment review, 1440×960, light theme. Its screenshot is [the original screen](original-payment-review-en-1440-light.png); the HTML SHA-256 is in [receipt.json](receipt.json). The original labels the task “Payments & reconciliation,” shows Pending claims, Settled invoices and Unpaid balance, then one invoice-and-claim table.

Current: Platform Owner → Payment review, English desktop light and Arabic RTL phone dark: [English desktop](run-02/screenshots/payment-review-en-1440-light.png) · [Arabic phone](run-02/screenshots/payment-review-ar-390-dark.png). The current synthetic workspace places All, Claims awaiting review and Outstanding invoices filters above separate, task-specific queues. Selecting a claim opens its academy billing record and the explicit “Review pending payment claim” action; return restores the claim filter and initiating row focus. Current projection data has no settled-invoice count or full paid-invoice queue, so this comparison does not add the reference KPI or imply equal fixture values.

The current decision state is evidenced separately: [English reject preview](run-03/decision-preview/decision-preview-en-rejected.png) keeps the invoice balance at 1,000.00 and requires reviewer acknowledgement before confirmation; [Arabic RTL accept preview](run-03/decision-preview/decision-preview-ar-accepted.png) shows recording 1,000.00 and a remaining balance of 0.00. Both images are before confirmation; they do not claim a completed payment.

## Result

The actual local route preserves the Apex task's key facts and decision impact while adding a necessary drill-in for the permitted private claim data. Accepted and rejected decisions, reason, confirmation, duplicate prevention and unknown/lost-reply recovery were exercised only with disposable synthetic fixtures. No processor, real bank or provider was called. The original's three-card/table composition is not a pixel match; the filter-and-queues composition is documented as a justified data-driven adaptation, and broader S09 visual parity stays open.

Normal-motion evidence: [47.84-second Chromium recording](run-02/motion/payment-review-queue-en-normal-motion.webm), captured with `prefers-reduced-motion: no-preference` during the real six-destination route exercise. It is a headless local recording, not physical-device or human usability proof.

## Reproduction and checks

- `APEX_PLATFORM_NAV_EVIDENCE=docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/run-02/screenshots APEX_PLATFORM_MOTION_EVIDENCE=docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/run-02/motion node scripts/apex/test_platform_destinations.mjs` — passed EN/AR; all six destinations; 1440/1024/768/390/320 CSS px; Light/Dark; route, filtered return and focus, empty/error/retry, permission denial. 231 screenshots were produced.
- `APEX_CAPTURE_DIR=docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/run-03/decision-preview node scripts/working-day/test_platform_commerce.mjs` — passed bilingual synthetic admission/setup and billing, Academy Owner plan-change acceptance, payment claim accept/reject and impact, duplicate/lost-reply recovery, prepaid proof/settlement/archive/download, and access checks.
- `npm run typecheck`, `node --check` for both edited browser test files and `git diff --check` — passed after the corresponding edits. The required full experience-review refresh is the next action and is not represented as passed here.

## Remaining gates

This is local fixture and rendered browser evidence only. S09 and 11.7 remain open for the full paired reference inventory and remaining route/action cases. The other seven reference journeys, other affected screen rows, hosted identity/runtime, physical devices, uncoached human use, Owner acceptance and S23 remain open. No EX handoff, publication, deployment, promotion or real-world side effect occurred.
