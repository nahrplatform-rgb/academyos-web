# Apex reference and coverage index · 18 December 2026

Use the shared Apex design system and real user journeys. [Historical references](../../docs/03-design/apex-signature/APEX-VERSIONS.md) are optional for specific unresolved questions. During 11.7 the Academy Owner working day comes first. Screen IDs track coverage only.

Use the [original file fingerprints](../../docs/07-handoff/apex-phase-0.sha256) for the local-pack paths below. Private images and viewer scripts stay under ignored `runs/`. The baseline uses separate disposable synthetic identities. The prototypes supply no access or monetary authority. See the [live handoff](../../docs/07-handoff/apex-current-checkpoint.md).

## First three comparisons

- **S45 · A.** Complete System (06c84ab0) → Commercial (commercial.html, ab78f53e) → Academy Owner → Northfield → Overview. EN light compact Chromium 1440×960 at 1×, also 390×844. Exclude outer toolbar. Measured rail 206, main 1200, inner 1150, hero 821×260, gap 14, briefing 315. H1 30/33.6 weight 700, body 13/19.5 Inter/system stack, 38px hero buttons. Exact font face unconfirmed. Keep the dark contract, next action, two capacity readings, dates and secondary links. Invoices & receipts → Invoices & payments → View INV-1001 → focused dialog heading, paid, Dec 1–31, illustrative EGP 1850, zero outstanding, sample invoice and receipt. Close returns to button focus, Overview resets focus to body. One row cannot prove list retention. Usage details opens Usage & limits. Compare plans opens Plans & add-ons, Review plan change opens configuration, Escape dismisses it. Manage subscription, History and Data & privacy have separate destinations. No approval inferred for demo changes. See ref-{home,invoices,detail,phone}.png and ref.log.
- **S06/08/09 · A.** Same frame and desktop conditions → Platform Owner → Business overview. Four signals over three relationships. Select Blue Wave Swim, see scoped outstanding balance, Payment review → Payments & reconciliation (three View controls), Plans → Plan catalogue, Business overview restores the academy context. Preserve distinct payment and version actions. No pending proof in this prototype snapshot. See ref-platform.png. Real queue, partial data and denied review require separate cases.
- **S59–62 · B/C.** Application (application.html, 4a68c0ef) → Players → first of 16 → Profile → Close panel returns to Players with 16 rows. See ref-dir.png. Apply the directory and contextual pattern to admission, never the player fields or access. No direct admission equivalent proven. Measure the list before selection and focus after Back. Signature (72b0737a) starts at Today with workspace rail and search.

## Product coverage

The [current page map](../../docs/03-design/apex-signature/phases/02-coverage.md#current-route-planning-table) owns remaining templates. The [reference set](../../docs/03-design/apex-signature/phases/01-reference.md#13-build-a-reusable-reference-set) identifies the other seven examples. The first pilot below is historical. See the December 18 evidence and remaining gaps for later work.

| Product surface | Authority and cases | Open and return path | Baseline and limits |
| --- | --- | --- | --- |
| W/platform-plan, protected W/commercial redirect | Academy Owner · EX-30 / MP-B15, IMP-J20-A01, AO/AT-073–084, L13, SEC-J20, AC01–08 | Context → effective capacity and plan, prepaid offer → quote → issue → proof → decision, archive → identified invoice → current → row. Profile, reminder preference, cancellation, plan change terms, data request, channels, add-ons and manual methods retain their own guards. | before-plan and before-paid, en/ar. Generic title consumes dark area. Capacity and price disconnected. No contracted currency field. [Workflow](../../docs/02-workflows/platform-billing.md) specifies fictional units. Manual settlement is separate from next invoice issuance. |
| L/platform/commerce, scoped academy and optional invoice | Platform Owner · same commercial cases, 5B | Portfolio → review link or academy selector → proof, settlement or refusal → overview. Catalog draft/version/retire, demos, finance and audit remain distinct. | before-overview-en/ar. Equal-weight stacked work, finance 422 and audit 503 in older fixture. Technical labels in historical capture. |
| L/platform | Platform Owner · IMP-J02-A01 and IMP-J03-A03, AT-003/005/006/008/011, L02/03, SEC-J02/03, WD-30 | Loaded filter → row → review → cancel → Back. Create → review → invite → owner acceptance → setup. No tenant entry by commercial grant. | before-admission-en/ar. Empty inspector occupies space even with no selection. External delivery excluded. |

Private baseline names end in `-en.png` or `-ar.png`. Read [the commercial receipt](../../docs/07-handoff/ex30-commercial-vision-closeout-2026-12-06.md) for earlier delivery, separate from this comparison. PYSA read-only platform-subscriptions actions distinguish version drafts from authority activation. EV-0158 leaves commercial binding incomplete. Player billing periods (EV-0103) do not define platform prices.

## Reconciled inventory

Run `python3 scripts/apex/coverage.py` from the root. It reads the [planning table](../../docs/03-design/apex-signature/phases/02-coverage.md), historical Signature CSVs, original pack and live registers. The 49 templates match the planning table. There are 39 handlers including the untracked build-info route, four layouts, eight loading boundaries, local and global errors and one not-found page. The Signature route CSV has 48 entries. The protected commercial alias is additional. The 47 comparable historical digests all differ from the current page bytes. Gallery lacks a comparable hash. Historical digests do not establish the rendered state.

The 68 screen IDs match both ways. Existing references in the 30 action groups resolve to screens, requirements, acceptance, loading and security IDs. The Signature action cells for S06, S07, S10, S11, S12 and S50 are blank. Inspect secondary grants and page-owned controls separately. The 31 sequences and 26 card contracts supplement 2,030 historical element candidates. The 218 admission, 102 platform commerce and 103 plan candidates can overlap. No historical candidate matches the gallery or commercial alias template. Control-by-control equivalence and authorized states remain open.

## Additional original interactions

Local network-blocked Chromium, 1440×960, original Application in the protected pack. Evidence names refer to ignored files under `runs/dec17/`. Only the original prototype exercised its synthetic role selector. No application account or grant changed.

| Reference | Observed state and return | Remaining comparison |
| --- | --- | --- |
| S11 Today | Three metric cards, six sessions, attention list and dated calendar entry. See ref-today. | Production data scope and ordering |
| S16–19 | Filter 16 players to one, commit the filter on blur, open profile and close, one remains. Relationships and billing are distinct. See flow3.log. | Role checks and real relationship return |
| S23–25 | Scheduling → Month → Week → timed session → Close panel. Same Nov 23–29 week. | Current-day selection, resource and mobile returns |
| S28–29 | Six entries in the register queue. First row opens session detail with a separate Attendance action. | Mark, submit, conflict and recovery |
| Appearance | Keep filtered Players open, choose Midnight, restore Signature, Done. One row remains. See ref-studio and ref-studio-return. | All color and intensity combinations, account isolation |
| S27 and S46 | Trainer home shows three session rows. Guardian home shows one and distinct family navigation. | Real assignment, linked-child and payer restrictions |
| Public | Original landing.png uses two sports, headline and entry action. mobile.png depicts the system overview. | Actual localized public routes and motion |

## Matched pilot assessment

English light Chromium at 1×. Each pair uses the same journey stage, width and height in a fresh disposable run. Original brand assets did not load in the first fixture. This was a fixture defect. Payment review and audit evidence use separate states. The detailed method is in [the execution plan](../../docs/03-design/apex-signature/EXECUTION-PLAN.md#scoring-and-review-workload). Scores are provisional reviewer judgments, with no extrapolation to unobserved criteria.

| Case and local image pair | Screen before → after, out of 50 | Workflow before → after, out of 35 |
| --- | --- | --- |
| Subscription 1280×900 · before-paid-en → a4/paid-en-1280-light | 23 → 44. Previously the contract followed a full table. Price, coverage and effective allowance now lead. The offer is identified by version and the detailed billing section still repeats coverage. | 19 → 31. Invoice and capacity links are direct, detailed archive requires another action, and receipts return to a specific invoice. |
| Portfolio 1440×960 · before-overview-en → a4/overview-en | 25 → 42. Four signals, scoped search and a compact queue replace competing blocks. Catalog remains long and an empty review queue still has a prominent link. | 18 → 28. Search and dedicated anchors shorten the path. Moving between customer, finance and activity still uses document navigation. Filter preservation on a full page return remains unverified. |
| Admission 1440×960 · before-admission-en → a4/admission-en | 27 → 45. Creation and refresh share the header. Three rows use the full canvas. Long lists and equivalent visual density need further comparison. | 23 → 32. No blank panel. Filter, row, review, cancel and focused return are direct. The compact layout requires returning to the list to compare records. |

Screen weight is fidelity 20, hierarchy 15 and layout 15. Respective subscores are 8/6/9 → 17/14/13, 9/8/8 → 16/13/13, 10/9/8 → 17/14/14. Workflow weight is discoverability 15, feedback 10 and context/return 10. Respective subscores are 6/6/7 → 13/9/9, 6/5/7 → 12/8/8 and 8/7/8 → 13/9/10. These are limited to the observed pilot tasks. Omitted weights remain unscored. Separate tests cover specific correctness, financial controls, direction, recovery and keyboard behavior. Neither score closes a business, security, accessibility or deployment gate.

**Invoice walkthrough.** The Academy Owner selects a term, checks the quote and submits synthetic evidence. The invoice stays due until an authorized decision. Platform review follows the specific academy and invoice. One rejected claim is corrected. A successful settlement produces a zero balance and matching receipt. A lost reply uses the stored operation to reconcile. The archive checks the identifier, dates and amount, then Back restores the invoice trigger and the overview link restores focus. At 3/3 programs a text warning also appears in the agreement summary. Storage remains separately measured. Manual invoice issuance and automatic charging are separate. Cancellation stops future issuance with paid access retained through its recorded end.

## 18 December evidence and remaining gaps

On the original Mac, `runs/dec18-verified/overview.jpg` compares ten desktop tasks. `sources.json` identifies 41 pairs and 82 preserved inputs for selected product fingerprint `5a703e69…`. Some pairs show two local states, including prior versus repaired Attendance, loss and recovery of the original, and allowed versus denied access. Read the headings on each. `runs/dec17/` retains the early baseline. Reference records and approved synthetic inputs differ. Future changes require checking the affected images again. [The handoff](../../docs/07-handoff/apex-current-checkpoint.md) gives exact fingerprints and run names.

- Public entry and the Appearance Studio have the closest compositions in this sample. Today lacks the lower analytics. Players shows fewer columns. Platform billing lacks the complete customer context of the example. The early comparison predates the new resource and workload views. The actual Attendance task has 18 players on its own route with review and corrections, compared with the three-person sample dialog.
- C1 uses `test_platform_commerce.mjs` and `test_prepaid_workspace.mjs` for the invoice, review, paid period, capacity, history and lost replies. The initial admission and external invitation are separate. C2 links the published event, assigned Trainer, recovered mark, correction and Guardian refusal in `test_operating_day.py` and `test_family_development_day.mjs`. Registration and draft setup use database helpers. The browser fixture moves the clock window for marking.
- C3 uses `test_family_billing_day.mjs` for allocation, paginated balances, wrong child and revoked export. C4 uses `test_trainer_compensation.mjs` for effective terms, excluded sessions, substitution, adjustments, the original partial payout and a private statement. These local exercises provide no live money or delivery evidence.
- C5 uses `apex_continuity.mjs` for EN/AR, 1440/360, delayed preferences, cancelled language switch, explicit draft discard, same-date return, reload and account masking. Continuous offline use and draft survival after a completed language change remain open. The comprehensive role × action × outcome matrix, device testing, independent review, hosted checks and Owner acceptance remain open.

### Historical control reconciliation

Use one-based **CSV record** ordinals after the header of `elements-nov30.csv` at SHA256 `dbaa43c68021e27e0c117cd7f26655aa02ed53af996ea4a1fb6d94e816ea452c`. The file has no ID field. Of 2,030 records, 514 refer to one route and 1,516 to multiple routes. Identical pairs 532/535, 600/601, 664/671 and 1521/1522 retain both positions. The 1,862 rows with existing paths still need semantic review. `coverage.py` checks the ranges below against the other 168, with no automatic credit for a path, route, primitive or repeated record.

| Ordinals | Retired source and interaction | Current counterpart and gap |
| --- | --- | --- |
| 927–938 | Calendar Studio · primitives, focus and dismissal | `workspace-panes.tsx` and shared controls. `apex_day.mjs` covers a subset of Back and focus. Exact dialog parity open. |
| 939–946 | Events, day, agenda, resource, overflow, attention and workload | `experience-workspace.tsx` day buttons, events, More and loaded agenda. Resource and workload differences below. No confirmed exception indicator. |
| 947–955 | Briefing, attention and Trainer measures | `schedule-briefing.tsx` derives scoped hours, places and counts. Trainer assignments, missing marks and explicit conflicts are absent from `CalendarSession`. |
| 956–965 | Day controls, related records, Trainer, attendance, capacity | Date planning and the session inspector retain `(program, day)` and actual date. Direct Trainer and embedded register actions remain open. |
| 966–974 | Back, Forward, pin, expand, close and history | Shared panes and explicit two-level return. Full arbitrary history and breadcrumb equivalence open. |
| 975–984 | Workspace tabs and destinations | `apex-tabs.tsx` and authorized shell navigation. Verify every historical shortcut separately. |
| 985–1000 | Appearance, search, results and calendar filtering | Shared theme, `apex-command-search.tsx` and the separate loaded-page search. C5 covers a real navigation and return. |
| 1001–1007 | Period, briefing, Today, previous and next | `experience-workspace.tsx`, `calendar_controls.mjs` and `apex_day.mjs` include selection, held responses and denial. |
| 1008–1018 | Month mode, grouping, options and date input | Date jump exists. See Calendar follow-up for the remaining resource and month modes. |
| 1019–1024 | Branch, Trainer and exceptions | Branch text matches the current page. Original selectors and exception semantics remain open. A collision alone cannot prove a policy conflict. |
| 1025–1030 | Zoom, explicitly save and restore a view, clear | `schedule-clock.tsx` and scoped presentation hints support scale and return. A user-managed saved view is separate and open. |
| 1031–1036 | Checking, grouping, paging and refresh | Owner calendar has bounded cursor controls and refresh. Agenda groups by date. Scope is limited to loaded rows. |
| 1037–1044 | Resize, desktop and phone details, Attendance Focus | `workspace-panes.tsx` and routed register. Verify equivalent exits separately, including resize and return after reload. |
| 1045–1055 | Calendar Roster · fetch, retry, select, profile, Back and page | Authorized date and player detail routes exist. C2 exercises both. Embedded roster, retry and paging within Calendar remain open. |
| 1056–1069 | Calendar Appearance · launch, modal, preview and dismissal | Shared `apex-appearance-studio.tsx` and `test_appearance.mjs`. Historical example numbers are illustrative. |
| 1070–1084 | Presets, material, strength, colors and feel | Shared Studio controls. An exact Calendar-specific combination matrix remains open. |
| 1085–1094 | Named appearances, apply, update, delete, status, reset and Done | Shared Studio and appearance handler. Retain account isolation and the C5 stale-read case. Verify all combinations from Calendar separately. |

S06/S07 cover platform and admission functions, S10 covers audit, S11 and S12 cover different operating roles and S50 covers help/status. Their blank Signature action cells remain open joins. `W/commercial` is a protected alias to `W/platform-plan` and earns no second screen. `W/gallery` has its own private access condition and requires composed evidence. Neither has historical element labels. The planning table and current action registers retain ownership.

### Calendar follow-up · 18 December

**Owner, S23–S25, IMP-J09-A01, WD-02/03/04/60/62.** The 939–946, 1008–1018 and 1031–1036 groups now include `schedule-views.tsx` and `schedule-clock.tsx`. The existing branch-limited read supplies the authorized page. Group by program ID or displayed branch/sport name, independently of Day and Week. The group choice survives a trip to Month, and workload survives Open day → Back. Only presentation choices join the existing scoped navigation hints. Calendar rows stay in the authorized reader. Search includes both sport labels. On a phone the grouped timeline becomes a dated list and workload uses two columns with explicit dates. Hours use elapsed intervals excluding cancelled sessions. Counts include those retained occurrences, matching the opened agenda. Shading compares non-cancelled hours on the displayed grid. The monthly briefing excludes surrounding dates. Partial and filtered views identify their scope. No assignment, attendance or conflict status can be inferred from these labels or simultaneous times.

`APEX_DAY_ONLY=1 node scripts/navigation/test_next.mjs` ran eight production Next fixture combinations on product `1ea6a304…` in `day-focus-OPflsW`. The fixture includes two display labels per resource type to exercise grouping, while live branch scope remains unchanged. The selected date has five occurrences, one cancelled and four scheduled hours. November has 33 occurrences and 32 hours. A December item exercises the distinction between the page and month. Tests cover the moved original day, same-title programs, partial month, search, no extra reads on display changes, two levels of focus return, geometry, zoom, mixed time zones, and denial. Widths 1440 and 360, EN/AR in light and dark. The calendar controls suite checks an older request returning last. `APEX_CONTINUITY_ONLY=1` reopens the exact dated plan in the other language and confirms the group on the return path. This fixture uses controlled identities and projections.

**Open differences.** The prototype starts its week on Monday and shows example assignments, register completion, and attention controls. The working month retains its canonical Sunday start, scoped roster counts and explicit cancellation state. The desktop day can scroll horizontally at normal scale to preserve the event name and touch target. Multiple zones and clock transitions that cannot share a faithful scale fall back to dated sessions. Missing or overlapping appointments alone do not establish conflicts. Trainer, missing-mark and authoritative exception controls, explicitly managed saved views, and the embedded roster remain open.

### Ambiguous historical matches · 18 December

The [66-row review index](ambiguous-controls.csv) records historical ordinals, current source fingerprints and syntax locations. Context review mapped 43 records and retained 23 shared-syntax records. Shared locations can represent multiple roles or views and do not establish individual equivalence. These mappings are source context only. Use `python3 scripts/apex/coverage.py --candidates` to regenerate the original hints.

The [behavior hints](behavior-hints.csv) cover 187 historical calls. The whitespace-normalized comparison produces 99 single hints, 13 multiple hints, 53 requiring review and 22 retired-source records. Run `python3 scripts/apex/behavior_hints.py --check` to check freshness. Hints require task and executed-evidence review before any behavioral claim. See the [behavior review](behavior-review.md) for scoped executed cases.

The [Calendar roster evidence](runs/dec18-calendar-roster/provenance.json) links the local rendered cases and representative English desktop and Arabic phone images. The controlled planning transport does not establish hosted access.
