# S08 catalog comparison · 22 December 2026

## Reference and rendered states

- **November 30 Apex:** the Plans and Add-ons pages each use a heading, a short explanation, one primary draft action, three lifecycle summaries, and a table that keeps offer, price, capacity, status, accepted use, and actions aligned. The local rendered reference captures are `catalog-reference-nov30-plans-en-1440.png` and `catalog-reference-nov30-addons-en-1440.png`. The reference shell contains preview controls; none were copied into the customer screen.
- **December 22 supplement:** the catalog card is a review preview with prototype notes and an “open” control. Those controls and commentary stay out of the product. Its route snapshot did not establish the mutation behavior. The applicable S08 refinement requires explicit Plans/Add-ons selection, aligned data, filters, safe draft and retire actions, cancellation, recovery and a legible narrow layout.
- **Current app:** `commerce/overview-en.png` shows the actual Platform Owner catalog. It keeps the title, explanation, visible draft action, aligned table and lifecycle counts, while compressing the three reference cards into a single “Lifecycle in loaded results” line. That count is deliberately labelled as a loaded subset. The authorized catalog projection contains price and plan/add-on terms, but no accepted-academy count; the original “Accepted use” column is therefore omitted rather than fabricated. `commerce/addon-published-after-recovery-en-1440.png` shows the actual Add-ons table after recovery. Add-on versions have no numeric version in the current projection, so rows say “Add-on”.
- **Confirmation:** `commerce/catalog-version-comparison-en-1440.png` and `commerce/catalog-version-comparison-ar-390.png` compare the prior and proposed offer, price, effective date and terms. Agreement and availability consequences are stated once. The Arabic phone capture shows the decision buttons without requiring a scroll. The comparison uses loaded catalog rows; it does not claim a complete historical or affected-academy listing.

## Local behavior evidence

The signed-in synthetic browser flow passed with disposable PostgreSQL under Node 24.14.0. It exercised the actual route and commands in English and Arabic: Plans/Add-ons selection with reload, draft validation, create and publish, comparison, cancel and focus return, search and lifecycle filter/reset, retire and failed-read recovery, plus Academy Owner read/write denial. The connected flow also retained existing commercial, prepaid proof, settlement and return checks. `scripts/apex/test_platform_destinations.mjs` separately passed the six Platform Owner destinations in EN/AR at 1440, 1024, 768, 390 and 320 CSS pixels in Light/Dark, including catalog-only/empty projections, history, retry and return. Browser motion preference was left at its normal default; screenshots are settled states, not a motion recording.

Focused checks passed: `npm run typecheck`, Node syntax check for the updated connected test, master-plan generated-artifact check and `git diff --check`.

## Still open

- S08 remains open. The catalog projection has no accepted-use counts or complete affected-agreement list. Add-on numeric version history is not projected. Full route-row reconciliation, hosted identity, physical-device, uncoached human and Owner acceptance evidence are not established by this local synthetic run.
- S10 remains a separate next outcome. Its commercial audit contains only available commercial events; general jobs, service health, costs, incidents and recovery projections are not available and must not be invented.
- No provider calls, real payments, real messages, deployment or promotion occurred.
