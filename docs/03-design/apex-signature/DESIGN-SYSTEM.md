# AcademyOS Apex Signature — design system and experience standard

## 1. Decision and authority

The user approved the Apex Signature prototype and Appearance Studio. This is the locked **visual and interaction benchmark**, not a new production feature approval. Preserve the exact approved visual base and existing interaction flows. The experience expansion uses that prototype's original `app.js` and `style.css` unchanged as its base, with a separate extension. The original Signature HTML remains untouched. All new domain surfaces are design candidates. Source authority: the receiving repository's current business rules, permission enforcement, tests, signed operation contracts and approved policy decisions. The November 28 ledger is a snapshot, not proof of the current repository or live deployment.

### Non-negotiable defaults

| Token / preference | Value |
|---|---|
| Preset | Apex Signature, based on Apex Hybrid |
| Theme | Light |
| Material | Liquid glass |
| Contrast | Bold |
| Glass strength | 85% |
| Accent intensity | 90% |
| Density | Compact |
| Navigation | Carbon |
| Direction | EN/LTR |
| Cobalt | #2656E8 |
| Ultraviolet | #6755E7 |
| Acid lime | #D9F36B |
| Signal orange | #FF693D |
| Glacier | #9ECAED |
| Lilac | #D9C8F2 |
| Champagne | #E9D49B |

The exact CSS and appearance definitions in the approved original and expanded HTML are the reference for colors, typography, material behavior and geometry; the table is a semantic description, not a substitute for those files. All seven decorative colors may be personalized. Keep semantic error/warning/success/info colors independent; text/icons as well as color must communicate status. No requirement that every screen use every accent. Cobalt primary commands, ultraviolet analytic hierarchy, glacier schedules, lilac financial components, champagne premium metrics, sparing orange/lime accents. Quiet neutral records; intentional expressive highlights. Carbon navigation and occasional atmospheric dark cards are not a license to make every surface dark. Do not bring back the dominant-green identity or generically restyle tables into low-density cards.

### Materials, typography, density and layout

- Use glass primarily on frame, contextual navigation, Appearance Studio, floating controls and overlays. Data-heavy canvases and long forms should have legible neutral backgrounds. Ensure solid fallbacks with reduced transparency, high contrast, low GPU capacity and printing.
- Keep current Signature type hierarchy, tabular numerals, strong headlines, compact labels, and explicit currency/time units. Use a matching Arabic typography system with real locale strings; avoid untranslated mixed copy and visually reversed semantics. Avoid typography smaller than required for readable touch/desktop usage. Token scale candidates: 4/8/12/16/24/32 spacing; 8/12/16/20 radius. Reconcile them to actual CSS rather than forcing mechanical replacements.
- Compact is the operational default. Comfortable is the family/mobile and accessibility alternative. Preserve responsive layout, no horizontal document overflow (local table/calendar scroll is acceptable), touch targets, accessible labels, visible focus, reduced motion and contrast across all curated presets. Test arbitrary custom colors and show accessible fallback if a choice cannot satisfy text or interactive contrast.
- Shared shell: role-scoped navigation, top workspace tabs, search/command palette, canvas, independent contextual panel. Operations hub groups secondary specialist destinations. The design-system and atlas links are prototype/development tools, not product navigation permissions.
- Keep the selected workspace visible among overflowing tabs. Each tab owns its filters, date, selected record, scroll, panel stack, pin and width. Closing a tab with dirty work requires a guard. Do not use preview role switching as production authentication.

## 2. Experience grammar

| Pattern | Use | Required contract |
|---|---|---|
| Overview | Daily briefing, owner intelligence, role-specific home | Connected metrics, explicit population and time period, drill to underlying records; no duplicate indicators merely for decoration |
| Workbench | Lists, queues, registers, invoices, directories, audit | Stable identity, authorized queries, compact rows, search/filter/sort/pagination, selection, optional pinned/resizable columns, bulk preview and confirm; preserve selection when changing views where valid |
| Contextual Workspace | Related records and small tasks | Independent history, breadcrumb/back/forward, pin/resize/collapse/expand; main canvas context remains stable; preserve input and focus, no hidden cross-tenant reads |
| Timeline | Scheduling, people/resources, lifecycle/activity | Time-proportional events, fixed resource identity, zoom and horizontal scroll, conflict labels, permission-bound filters; dates/time zone explicit |
| Focus | Attendance, complex planning, approvals, finance and forms | Task-specific layout, validation, draft guard, explicit commit, correct success/recovery state; return to exact workspace + panel stack |
| Intelligence | Trends, workload, capacity, financial insights | Defined measure, time range, units, freshness, source and scope; interactive drill to same authorized population; empty/unknown not zero |
| Workspace tabs | Parallel workflows | Independent state, scrollable tabs, clear dirty and context state, close/return semantics |

### Scheduling Studio contract

Independent period and grouping: Day/Week/Month/Agenda; Sessions/Trainers/Branches/Programs/Sports when supported by authorized projection. Month modes Schedule, Workload and Exceptions. Select day -> contextual agenda, not automatic navigation away from month. Explicit open-day command. Trainer resource lanes with pinned names, time-based event positions, zoom, actual overlap indicators and unassigned exceptions. Render event details adaptively; never encode conflict/cancellation solely by color. Contextual Day/Week briefing includes counts, hours, exceptions, occupancy (bookings divided by capacity), status and trainer workload when available. Clicking trainer, session, exception or chart highlights/filters corresponding records or opens scoped panel; distinguish navigation that changes filters from selection. Preserve return state. Current source projection must be expanded through authorized query if trainer assignment/duration unavailable; no invented assignments in production. Drag/drop may preview but cannot directly commit, bypass publication, or create unauthorized updates. Mobile agenda plus day/week selector and a navigable sheet; month remains optional.

### Appearance Studio contract

Visual thumbnails for Signature, Light, Hybrid, Midnight, Pit Lane, After Hours; visual Liquid glass/Titanium/Atmospheric/Matte choices; live theme, contrast, glass strength, intensity, density and navigation; seven independently editable decorative colors; named save/load/update/delete and exact Restore Signature. Keep live settings changes independent of operational state. Current local prototype limit of 24 appearances and 45-character names is a design decision, not approved production quota. Actual implementation should use authenticated, per-user account preferences (not shared browser-only state); choose a versioned validated preference schema, migrate safely, reconcile user/academy defaults without overwriting personal choices. Handle storage/network failures explicitly. No new DB migration without project authority. Preserve local prototype's current behavior and add account sync only under actual approved implementation.

## 3. Component catalog and implementation acceptance

| Family | Live demonstration | Production extension / required validation |
|---|---|---|
| Foundation | Theme tokens, typography, six preset thumbnails, four materials, spacing/radius proposals | semantic token registry, RTL/i18n, all state contrast, preference schema |
| Shell | Tabs, role preview, sidebar, command search, contextual navigation | actual role authority, responsive menu, keyboard focus order, per-tab route/deep-link restoration |
| Buttons and actions | Primary/secondary, icon commands, disabled, confirmation, toast, reversible demo | accessible tooltip, destructive review, pending state, stable operation ID, server result before success |
| Fields | Text, select, date, amount, notes, radio/checkbox, validation example, slider, color inputs | localized numbers/units, combos, date/timezone and range picker, file validation, async errors, dirty guard, keyboard and touch |
| Records | Dense table, filtering, sorting, pagination, selection across pages, in-memory saved view, bulk review | pinned/resizable columns, grouping, column chooser, virtualization where necessary, authorized server pagination, real saved views, actual bulk command confirmation |
| Charts | Line/area, bars, stacked bars, proportional capacity bars, heatmap, original dashboard microcharts | meaningful axes and units, comparison/period series, tooltips, accessible text/table alternatives, chart drill consistency, error/empty states; no invented production measures |
| Calendar | Week/day/month/agenda, resource timeline, period/group separation, contextual briefing | authorized assignment projection, DST/time-zone, overlap, publication, recurrence and exception validation; do not write via drag alone |
| Overlays | Focus modal, side inspector, floating Appearance Studio, options menus | modal focus trap/restore, popover positioning, Escape, sheet semantics, dirty guard, keyboard and screen reader checks |
| System states | Ready/loading/empty/validation/denied/offline/uncertain/conflict/error/success | real loading/security contracts, initial versus refresh loading, stale/fresh indicators, original recovery, no inaccessible record leak |
| Artifacts | Private media synthetic save/delete, illustrative report and private card screens | actual upload policy and object verification, authorized PDF/QR/export contracts, byte verification, retention and access rechecks |
| Communication | Support in-app synthetic create/reply/resolve/reopen; compose/delivery concepts gated | current audience and signed operation contracts, no external sends or attachment delivery until approved |
| Finance | Demo invoice settlement/undo, separate fee/receipt views, compensation arithmetic, EX-30 boundary | existing append-only ledger, allocation/credit/reconciliation, no undo of irreversible real settlement, approved statement, payout and commercial signed operation recovery |

## 4. Domain rules and boundaries

- Owner, Trainer, Guardian and Platform role previews are synthetic. Manager and Player have clearly labeled concept previews, not newly granted roles. Respect exact role grants, tenant/class/player/payer authorization and server policy. Design system/atlas use synthetic data and are development aids, not access rights.
- EX-22 trainer arrival, scheduled assignment, actual completed verified coverage, effective compensation terms, approved earnings, corrections and payout are distinct. Arrival is online Owner capture only, no auto coverage/pay. Use actual source for eligibility/time windows, substitutions, version conflicts, week/month accrual, rounding and frequency changes. 100 EGP approved − 10 correction − 50 payout = 40 outstanding is illustrative only. Trainer reads own approved statement; no pay edit by Trainer. Do not replace ledger with simplistic settlement model.
- Family billing: payer grant, effective monthly fee, covered dates/daily proration, month-end due date, verified manual receipt and explicit allocation, credits/unapplied balances and immutable reconciliation must remain authoritative. Family collections, staff compensation and AcademyOS commercial revenue are separate. No real refund or payment reversal from demo Undo.
- EX-23 scoped platform claim/settlement exists in source. Pending claims remain unpaid; successful verified settlement restores entitlement, permission remains separate. Do not replace existing signed operations or recovery. EX-30 Phase 1a versioned monthly offer, one agreement, effective dates, usage and offer history, verified manual settlement and original-operation recovery is planned as of Nov 28, not implemented. Later upgrades/renewals/downgrades/cancel/provider/refund/payout/expense/service-cost features are separately gated. Do not fabricate provider integration or billing status.
- EX-24 Support in-app only. Current same-academy scope and signed operation handling preserved; no external email/SMS/WhatsApp/push, attachments, quiet-hour/emergency recipient changes, retention, impersonation or provider-budget changes unless policy approved. No delivery claim from draft message.
- EX-25 private class Gallery separate staging candidate `977734f`, not main inventory. Owner can save/reopen private photo without tags or consent; class-granted Manager limited data, cannot do Owner withdrawal. Keep exact published-class return, private access rechecks, withdrawal versus deletion distinction, original operation recovery, both variants deletion verification. No public link or Guardian/player sharing implied. Real upload limits and candidate receipts in source appendix; physical iPhone HEIC and Owner working acceptance open. No tags/consent requirement added to private saves.
- EX-26 reports/privacy preparation and future communications/inventory/player/native/services concepts remain gates. No live provider telemetry, deletion request, backup assertion, export or real external send based on illustrative design. Offline/prepared workspaces display explicit readiness and unknown outcomes; no promise of synchronized work unless verified.

## 5. How to implement in the receiving repository

Start in an isolated review branch/worktree and inspect current repo HEAD and dirty state; preserve unrelated work. Do not deploy/promote, alter live data, or bypass approval. Use the exact original Signature HTML for visual comparison, expanded prototype for domain/interaction examples and exact November 28 ledger for evidence. Reconcile newer repository evidence; report differences before replacing designs. Do not import synthetic client-side domain logic as production logic. Use existing current backend contracts and UI components, refactor in place under authority.

1. Foundation: inventory current shell/components and tokens; implement semantic appearance registry and shared components; match Signature screenshots at common desktop/mobile sizes, compare both curated and custom appearances. Preserve existing authentication and localization. Define preference storage and accessibility tests.
2. Core shell: navigation, tabs, search, contextual workspace, overlays, focus, loading/security recovery. Verify context restoration with real route and state transitions. Separate preview tools from real product features.
3. Owner and Academy: Today, Scheduling Studio, players/staff/programs, roster, planning/publication, registers/corrections/QR and offline boundary. Validate actual projections and authorized operations before new analytics/actions.
4. Financial and role workspaces: separate fee/receipt/ledger, EX-22 coverage/compensation, subscription EX-23, Trainer own data, Guardian linked child and payer scope; manager class grants only. Keep EX-30 behind planned gates until approved and supported.
5. Media and support: align EX-24/25 candidate versus main, retention/access and exact return; no external actions. Expand reports/privacy/communications/inventory/services only according to decisions and actual scope.
6. Evidence closure: reconcile every canonical screen/action/journey and individual source candidate. Test actual actions, errors, access boundaries, unknown result, duplicate, stale/conflict, cancelled/denied, offline, exit/return; record actual source paths and test evidence. Smoke render is not acceptance. Test real browser origin, physical devices where required, keyboard/screen-reader, all locale strings/RTL, performance, role security and recovery. Keep unavailable evidence visibly open. Request explicit acceptance at appropriate release gates.

### Release acceptance

A rendered route, screenshot or prototype click does not close an action or permission packet. Evidence should include role, academy scope, fixture, action, precondition, observed postcondition, actual stored result, exit/return, browser/device, test ID, source revision and approval state. Reconcile action and loading/security matrix IDs. Test same authorized records across chart/table/inspector. Recheck the locked benchmark before rollout; no new layout changes that degrade the approved design. Preserve all existing tests and avoid broad production refactors solely to match a demo.
