# Platform Owner destination comparison · 23 December 2026

## Compared states and evidence

- November 30 reference: `design/apex-reference/local-pack/nov30/apex-complete/commercial.html` and its 1440×960 `platform.png` render. Original reference SHA-256 values are in the command record below. The rendered reference is an interactive prototype with synthetic EGP values and studio controls.
- Current local application: production-mode Next preview at `http://localhost:3100`, through the actual localized Platform Owner commerce route, with isolated fictional actors and disposable local PostgreSQL.
- Current states inspected at matching scale: Business overview and Add-ons catalog in English, 1440×960, Light; selected academy billing in English, 1440×960, Light; Demos and audit in Arabic RTL, 390×844, Light. The fresh current captures are under `run-02/current/`. Earlier inspected captures remain under `current/`.
- Focused Playwright route suite uses `scripts/apex/test_platform_destinations.mjs`, normal motion (`no-preference`), English and Arabic, 1440/1024/768/390/320 CSS-pixel widths, Light/Dark, navigation and browser history, selected academy and billing context, empty/error/retry, keyboard return, and Academy Owner denial/no-projection. Both locale runs exited successfully under Node 24. The full output and source fingerprints are in [run 03 receipt](run-03/receipt.json) and [run log](run-03/platform-destinations.log). The 315 captures and their SHA-256 manifest are in `run-03/`; normal-motion video is under `run-03/motion/`.

## A/B/C reconciliation

### A · Business overview and academy selection

**November intent.** The original commercial command center brings Contracted MRR, active academies, outstanding balance and claims together, then pairs a comparable academy table and commercial-attention list with a selected-academy context panel. Academy selection makes agreement, balance and next renewal visible alongside quick actions.

**Current behavior.** Business overview retains the four summary signals, portfolio table and attention list. Six named Platform Owner areas split overview, academies, payment review, finance, catalog, and demos/audit into focused destinations. Selecting an academy opens its authorized summary and full billing destination, which has four task tabs.

**Task effect and resolution.** The split keeps catalog, audit, payment review and academy billing work from accumulating in the overview scroll. Users can still inspect an academy and return to the overview with selection and keyboard focus restored. This is a justified navigation adaptation to the current app shell. The extra destination steps are covered by the route/history tests. The Overview remains a real commercial workspace rather than a link to a simulator.

**Difference kept open.** The current projection does not include every original overview signal or prototype metric. Synthetic fixture amounts and counts are not matched to the November EGP examples. No value, relationship count or operational status was invented to make the screenshot resemble the prototype.

### B · Catalog and selected academy billing

**November intent.** The commercial reference exposes offer lifecycle, subscriptions, invoices, data lifecycle and audit routes, with the selected academy context kept available for relevant work. Plans and add-ons use comparable table-like records and explicit lifecycle actions.

**Current behavior.** Product catalog presents the explicit Plans/Add-ons selection, search, status filter, loaded-result lifecycle summary, aligned offer/price/terms/status/actions columns, and supported draft/version actions. Selected billing groups plan/subscription, invoices/payments, usage/limits, and finance/records. Current synthetic figures remain labelled fictional.

**Task effect and resolution.** The current catalog is substantially easier to scan than the earlier card-heavy presentation shown in the December screenshots. Focused billing tabs reduce the long nested disclosure stack. Existing server-authorized actions, validation, error/retry and return routes remain exercised. No publication or financial transaction was performed for this comparison.

**Difference kept open.** The current selected-academy interface still has no original-style data lifecycle request/review action or renewal-terms preview. Its history projection lacks the original actor/title/detail timeline. These require supported data and authority before implementation. S07 stays open.

### C · Demos and audit

**November intent.** Commercial demo lifecycle and audit work remains reachable from the commercial navigation. The prototype includes simulated history and broad scenario controls.

**Current behavior.** Demos and audit is a dedicated destination. The narrow Arabic capture keeps the synthetic demo form and commercial audit disclosure legible without bringing simulator controls or prototype commentary into the customer UI. Role denial, empty states, filtered selected-academy audit, failure/retry and normal-motion playback are exercised by the focused suite.

**Difference kept open.** The permitted audit projection is limited to commercial events and omits some contextual actor information. Current endpoints do not expose a general job, service-health, cost, incident, backup or recovery dashboard. No new provider reads, telemetry or recovery operation was inferred. S10 stays open.

## Decision and limits

November composition and interactions remain the reference. December's screen-specific requirements are applied where compatible, including focused destinations, selected context, permission denial and retry behavior. The six-destination shell and four-tab billing detail are accepted presentation adaptations for existing authorized routes; no underlying business rule or permission changed in this comparison. Prototype clock/reset/evidence controls and unapproved demo figures stay out of customer screens.

This proves a bounded local synthetic route and visual milestone only. It does not prove hosted identity/session behavior, physical-device rendering, uncoached usability, every data/permission variant, independent review or Owner acceptance. S06, S07 and S10 remain open. S23 is separately Owner-deferred. No release or promotion occurred.

## Source and image fingerprints

Current component, test and selected screenshot fingerprints are in the run-03 receipt. The reference fingerprints are:

```text
ab78f53e111b7af2ac81733580e92243e32a320d8ecfda90e4eef9df615b157e  design/apex-reference/local-pack/nov30/apex-complete/commercial.html
ac9d2e3e512d234e2a42817c706eba7ac5f4f12c1d249ee8837470f3a9c1ffb8  design/apex-reference/local-pack/nov30/apex-complete/platform.png
```
