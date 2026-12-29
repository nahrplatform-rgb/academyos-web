# Platform Owner · design and interaction specification

Read with [P1–P6](11-7-platform-owner.md). This is the implementation brief for those outcomes. Progress belongs only in the [checkpoint](../../../07-handoff/apex-current-checkpoint.md). For each batch read sections 1–2, the relevant screen in 3, its behavior in 4–9 and the exit checks in 10–12. Work on the actual AcademyOS routes. No separate demo, replacement shell, new role or approval step.

## 1. Experience and navigation

The returning operator needs to spot an exception, understand its impact, act safely and return without losing their place. Use the four groups and destination ownership in P4. Keep global workspace tabs above the canvas, local filters inside it and record actions next to the record. One active destination and one visibly dominant next action per task. Preserve workspace switching, search, Appearance, current environment and identity. Keep hidden destinations out of search when unauthorized. Preserve six existing commercial destinations and admission links. Never expose design tools, mock role switches or dead links.

| Intent | Entry → result | Pattern to reuse |
| --- | --- | --- |
| What needs me now? | Overview → Attention → filtered work | G1, G4 |
| Who is affected? | Academies → selected row → full profile | G2, G3 |
| What changed financially? | Finance → invoice, payment or ledger → receipt | G2, G4, G3 |
| Which terms apply? | Subscriptions or Products & Plans → version → affected records | G5, G3 |
| Admit or demonstrate | Admission or Leads & Demos → create → persisted status | G6, G2 |
| Investigate a problem | Support, Services, Jobs or Usage → affected capability → history | G7, G3 |
| Govern | Reports, Access, Audit or Settings → authorized detail or existing edit | G2, G3, G6 |

The labels describe targets. Use the actual approved vocabulary and permissions. Reuse the same behavior on phone through G8. Never infer approval to add a mutation from a pictured button.

## 2. Visual reference and measurements

Use the original [commercial HTML](../../../../design/apex-reference/local-pack/apex-complete/commercial.html) for the Platform Owner composition, [application HTML](../../../../design/apex-reference/local-pack/apex-complete/application.html) for shared interactions and [Signature standard](../DESIGN-SYSTEM.md) for appearance and accessibility. Open the relevant state, inspect computed values and compare matched screenshots. Do not edit originals or paste their standalone CSS into the app. Preserve approved preferences. The measurements below are CSS pixels extracted from the commercial reference, subject to its breakpoints. Map them to existing shared tokens. Log any purposeful departure for readability, touch, localization, shell compatibility or real data.

| Original selector | Default reference |
| --- | --- |
| .app, .rail | 12 outer inset, 10 gap, 206 rail, flexible remaining width. Rail radius 21, padding 16 vertical and 12 horizontal, carbon gradient #282d3c to #161a24. |
| .top | Sticky offset 12, minimum height 52, radius 15, padding 8 × 14, blur 20. Avoid double sticky headers. |
| .layout, .panel | Flexible canvas and 258–315 contextual column with 14 gap. Panel sticky offset 77, max height viewport minus 100, radius 16, padding 16, blur 24. Collapse unused space when no context exists. |
| .card, .metric | Neutral surface, 1 border. Card radius 15 and padding 17. Metric radius 13 and padding 16. Use dividers within sections. |
| body, h1, .metric .num | Inter with system fallback, body 13/1.5, heading 30/1.12 with −0.045em tracking, figures 28/1.25 weight 690 with tabular digits. No Latin tracking on Arabic. |
| td, th | 11 vertical and 14 horizontal padding. One bottom divider. Derive row height from content. Keep headings legible at actual scale. Align amounts to logical end. |
| button, .field input, .search | Radius 8, button padding 8 × 12 weight 600, field padding 9 × 10. Use shared size variants. Scale touch hit areas independently. |

Default ink #202634, secondary #627087, border #d9dfea, surface white and canvas #f4f5f8. Use semantic theme tokens for all states. Apply cobalt to primary commands, restrained ultraviolet to analytics, lime sparingly on carbon selection. Preserve chart and status meaning when accents change. Use the existing shell icon family, size and stroke, with consistent optical alignment and distinct glyphs for Academies and Finance. No emoji controls. For collapsed navigation reuse the shell rail width and keyboard behavior, measure the actual value if absent in the commercial sample. Keep labels accessible and reveal on focus as well as hover.

Use fluid available width for data. Keep reading and form columns bounded by the shared form pattern. No oversized gradient banner, decorative metric duplication, nested outlined cards, unexplained colored edge stripes, form islands in empty canvases, native-looking mismatched controls, invented charts or permanent blank detail panes.

## 3. Eight golden screens

These are target compositions. A golden screen becomes a reusable baseline only after rendered comparison and task verification. For every screen capture English desktop light first, then section 10 variants. Exercise the common state contract in section 4 and the named exception below. Use real supported actions. Unavailable capabilities remain documented gaps.

### G1 · Overview · P1

Desktop reading order at 1440 × 900

    Carbon rail | workspace tabs · search · appearance · identity
                | Overview · environment · last checked       Period
                | Recurring revenue | Active academies | Due | Claims
                | Performance or portfolio          | Attention
                | Academy · Plan · Amount · Due     | Reason → Open
                | Portfolio continuation            | Health excerpt

Keep title, active exceptions and first useful record visible early. Use the contextual column once. If no comparable history exists move the portfolio up. Never displace urgent work with a chart. A period control affects only labeled time-bound figures. Show current balances as of their source time. Separate currencies. Provide chart axes, units, accessible values and a link to records. On phone use G8. Prove that a claims count opens exactly its population and returns to its source. Test zero, stale partial and unavailable separately.

### G2 · Academy directory · P2

Desktop — title and Create academy on one line, status counts as selectable filters, search and sort toolbar, result count, compact table and pagination. Academy name leads each row. Include lifecycle, plan, amount with currency, due date and attention reason as available. Selection opens the trailing inspector with identity, status, nearest action and Open profile. No initial empty panel.

Phone — search above a filter button with applied count. Rows show name, status and next due or exception with a clear disclosure. Open focused detail. Preserve filters after rotation and Back. Show invitation, delivery and setup independently. Test long names, multiple pages, a restricted record and zero matches with Clear filters.

### G3 · Academy profile · P2

Desktop — Back to results, academy name and status, contextual action, then Overview, Subscription, Billing, Usage, Onboarding, Support and Activity where allowed. Lead with the next decision, then current facts and history. Separate paid-through date, upcoming renewal and automatic renewal state. Show capacity as used / available with units. Distinguish unlimited, unknown and unmeasured. Hide invalid commands such as cancel automatic renewal when already off unless a different cancellable commitment is explicitly named.

Phone — compact identity, active section selector, task and facts, history on demand. Restore the section on return. Test refresh, missing record, role loss and deep link. No private family or payroll information.

### G4 · Payment review · P1 navigation, P3 decisions

Desktop — filtered queue with pending count and selected claim, comparison of claim and invoice, permitted proof viewer, then decision area with reason and effect. Keep academy, amount, currency, reference, status and balance visible while deciding. Keep controls reachable without covering proof. Never render sensitive proof in exported evidence.

Phone — queue → claim summary → proof or invoice → same claim → decision sheet. Preserve edits and scroll. Provide explicit return to queue. Test mismatch, inaccessible proof, concurrent review and lost response using section 5. When nothing remains, show completion and a return link.

### G5 · Product catalog · P4

Desktop — Plans and Add-ons as local views, search and lifecycle filter, one contextual new-draft action. Group versions under each product. Show currency, cadence, effective dates, limits, version and lifecycle in aligned columns. Open version comparison and impact in context. Separate draft, published and retired actions. Keep provider-specific mapping inside permitted details.

Phone — product summary → version list → comparison or draft. Stack previous and proposed terms with explicit labels. Test stale version, invalid date, unsaved edits and protected historical subscriptions. Stop before external publication.

### G6 · Create academy · P2

Desktop — focused bounded form with clear return, identity, owner invitation details and summary of actual consequences. Use existing required fields, defaults and validation. Explain synthetic delivery before submission. Place labels above aligned controls. One submit action, one cancel. On success open the committed admission record and show invitation, delivery and setup separately.

Phone — single column with reachable submit above the keyboard when possible. Retain valid input after errors. Test invalid address, duplicate record, cancel, interrupted creation and reopening an existing result. Never resend or create again on refresh.

### G7 · Services and health · P5

Desktop — environment and last verified time, prioritized impact, service table showing capability, status, freshness and limits, detail inspector with evidence and history. Separate incidents, jobs, costs and backups. A backup completion cannot establish restore success. Display only scoped redacted reads.

Phone — affected capability first, then status, timestamp, impact and expandable evidence. Test an unavailable feed alongside a working source, delayed data, running job and denied scope. No invented green indicators or retry controls without authority.

### G8 · Mobile overview · P1 and P6

    Workspace · environment             Search
    Overview                            Period
    Urgent actionable exception, if present
    Recurring revenue     Active academies
    Outstanding           Pending claims
    Attention items       View all
    Academy rows          View all
    Home     Academies     Inbox     More

Reuse the same populations and actions as desktop. Deduplicate the featured exception from the list. Inbox opens Attention Center. More retains all permitted secondary destinations. Reuse existing mobile shell controls, avoid a second navigation bar. Keep content above safe areas. At narrow widths stack long monetary values instead of clipping digits. Verify a complete drill-down and return one-handed in both directions.

## 4. Shared interaction contracts

| Trigger | Visible result and invariant |
| --- | --- |
| Open or collapse rail | Current destination remains identifiable. Keep workspace, canvas position and keyboard focus stable. Remember only supported layout preferences. |
| Change workspace or identity | Recheck authority, invalidate protected queries and clear details before painting a different scope. Reject late responses from the old scope. |
| Switch tabs or locale | Restore each tab's query, selected ID, section, panel stack, width, pin, scroll and focus when still permitted. Guard dirty work. Theme changes preserve the current task. |
| Select metric or alert | Open its underlying list with visible filters and population. Back restores origin. Disable misleading links to unavailable data. |
| Search, sort or paginate | Show scope, active sort and result count. Announce updates. Ignore stale replies. Reset invalid cursors after filter changes. Retry the failed cursor, preserving previous results. |
| Select a row, then another | Highlight the current row. Replace the inspector contents in place. Never flash a prior record under a new title. Confirm before abandoning dirty edits. |
| Resize or pin inspector | Constrain width to preserve legible canvas. Offer keyboard controls and reset. Fall back to focused detail when space runs out. |
| Close, Escape or Back | Dismiss only the top layer, guard dirty work, restore triggering control and scroll. If the row disappeared, focus the next valid row or results heading and explain why. |
| Refresh or direct link | Restore valid permitted selection from safe route state. No secrets, signed proof URLs or personal data in navigation state. Provide a deterministic parent if history is missing. |
| Submit | Show progress, prevent duplicates and preserve field values. Show success only after authoritative confirmation. Explain disabled actions nearby. Keep consequential results visible beyond transient feedback. |

Common states for every applicable view — reserve final geometry during initial loading, keep permitted data visible during refresh, distinguish first-use empty from no matches, identify selected and pending states, place validation beside its field, explain the effect before confirmation, show authoritative success, isolate partial failure, and provide a safe retry or return. On denial remove restricted data immediately. Document why any state is inapplicable.

## 5. Workflow and business behavior

Use the existing financial contracts, server guards and allowed transitions. Read the actual operation and recovery handlers before implementation. Verify each transition through the product route using isolated authorized synthetic records. Test setup and direct database assertions must remain distinguishable from user actions.

1. Receive a pending claim through a supported path or label it fixture setup. Reconcile the unique queue item, attention count and invoice identity.
2. Drill from Overview. Verify the selected academy, invoice, amount, currency, proof, payment reference and prior decisions. If evidence is unavailable offer safe recovery and apply the existing decision restrictions.
3. Choose an allowed decision, validate reasons, show exact effects and confirm. Cancel must leave persisted data unchanged. Never imply approval activates a subscription unless the domain rule says so.
4. Observe pending state, then reconcile the original operation. Confirm the persisted claim, invoice balance, applicable subscription effect, audit entry and permitted Academy Owner view after reload. Rejection must leave unrelated balances intact.
5. Return to the filtered queue and verify counters, focus, next item and originating overview. Do not silently decide the next claim.

| Adverse case | Required test |
| --- | --- |
| Mismatch or missing proof | Show the discrepancy and permitted response. Verify blocked transitions at the server. |
| Double submit or duplicate reference | Check operation identity and duplicate rules. Verify at most one financial effect. |
| Another reviewer acted | Present current state, prevent stale overwrite and reconcile queue counts. |
| Permission withdrawn | Reject the action, remove protected detail, verify no unauthorized change. |
| Network failure before send | Preserve edits and explain whether a safe retry is available. |
| Reply lost after commit or reload while pending | Recover by original operation or authorized history. Never replay an uncertain write. If unresolved keep the decision pending and explain how to reconcile. |

Apply the same setup → action → confirmation → persisted outcome → downstream view → recovery → return checks to admission, subscription amendments, catalog drafts, demos and authorized settings. For read-only monitoring verify filter scope, receipt identity, redaction and source freshness. Never contact real recipients, move funds, publish or trigger provider operations.

## 6. Responsive and Arabic behavior

Commercial reference widths are viewport CSS pixels. At 1120 and below the sample uses a 176 rail, 260 contextual column and two metric columns. At 900 and below it uses a 150 rail and a single content column. At 650 and below the rail and header become non-sticky, the top minimum height is 44, heading 25, metrics 23 and card padding 14. Apply equivalent behavior to the available workspace. Respect the real shared mobile shell. Test either side of changed breakpoints. A long localized label can force earlier reflow.

Use real locale routing and document direction. Mirror rail, inspector, reading order and directional arrows using logical properties. Keep identifiers, email, bank references and mixed numeric strings isolated with bidi-safe markup. Localize currency, dates, quantities, time zone and plural forms. Preserve chronological meaning and chart labels. Avoid forced uppercase or clipped Arabic text. Verify focus follows meaningful reading order. Test long names, large values, 200% zoom, keyboard shown, landscape, safe areas and local table scroll. No document-wide horizontal overflow or hidden primary controls.

## 7. Motion and feedback

The original commercial button uses 150 ms background and transform transitions and suppresses transitions for reduced motion. Prefer existing Signature motion tokens. Where unspecified use these provisional defaults and verify in the running app.

| Interaction | Target |
| --- | --- |
| Hover, press, focus | Immediate focus ring, 100–150 ms surface change. No jumping labels. |
| Rail and inspector | 180–220 ms ease-out on entry, 140–180 ms ease-in on exit. Mirror slide direction. Preserve scroll. |
| Tab, filter and row replacement | 100–150 ms opacity at most. Indicate selection immediately. Avoid whole-page fades and replayed charts. |
| Dialog and sheet | 160–200 ms ease-out. Move focus on open, restore on close. Escape respects pending operations. |
| Loading | Reserve final geometry, avoid spinner flashes, announce waiting once. Keep inputs stable. |
| Result | Inline authoritative result. Optional 150 ms toast entry for secondary confirmation. Never hide required action in an expiring toast. |

Honor reduced motion with immediate transitions and static placeholders. Cancel obsolete animations on rapid interaction. Never delay a command for animation or use animation completion to determine business success.

## 8. UX writing

Use short task labels, concrete outcomes and one recovery instruction. Keep implementation identifiers in authorized technical detail. Preserve the difference between submission, provider acceptance, delivery and user acceptance. Examples require matching data.

| Context | English | Arabic |
| --- | --- | --- |
| Search | Search academies | بحث في الأكاديميات |
| Limited search | Searches the 12 academies shown | يقتصر البحث على الأكاديميات الـ١٢ المعروضة |
| Payment decision | Payment approved | تمت الموافقة على الدفعة |
| Invitation | Email accepted by delivery service | قبلت خدمة الإرسال الرسالة |
| Failed read | Couldn’t load invoices. Try again. | تعذّر تحميل الفواتير. حاول مرة أخرى. |
| Uncertain write | Checking the payment. Don’t submit it again. | جارٍ التحقّق من الدفعة. لا ترسلها مرة أخرى. |
| Missing measurement | Usage currently unavailable | بيانات الاستخدام غير متاحة حاليًا |
| Empty queue | No claims awaiting review | لا توجد طلبات دفع بانتظار المراجعة |

Use Showing 12 of 48 only for a known total. Use Available capacity only for remaining capacity. Name the billing entity and actual currency. Keep payment references exact. Explain synthetic effects where relevant without exposing test harness language.

## 9. Accessibility and recovery

Use semantic headings, labeled inputs, associated errors, table headings, accessible sort state and named icon buttons. Keep keyboard-visible focus distinct from selection. Trap focus only in modal layers. Nonmodal inspectors need a keyboard return to the list. Provide alternatives to drag, color, hover and charts. Target 44 CSS pixel touch hit areas where practical. Check text contrast at least 4.5 to 1 for normal text and 3 to 1 for large text and essential interface graphics. Verify custom themes, high contrast and reduced transparency. Automated scans alone cannot prove keyboard or screen-reader usability.

Use polite status announcements for refresh or completion and urgent alerts for blocking errors. Focus an error summary or first invalid field after submission. Keep safe edits during transient failures, clear sensitive content on access loss and never persist sensitive drafts in unapproved storage.

## 10. Acceptance matrix

Before implementing, list expected role × route × state × locale × viewport × theme combinations in existing evidence. For each golden screen compare EN and AR, light and dark, 1440 × 900 and 360 × 844 for the principal state. Also inspect 320, 390, 768, 1280 and 1600 widths for affected layouts and existing required suites. Test meaningful exceptions at the highest-risk sizes and directions. Expand shared changes to all affected consumers. Record unsupported, blocked and unobserved cases explicitly. Do not claim device testing from emulation.

For each screen preserve matched original, before and after captures when available. Compare at the same scale, loaded fonts, locale, theme, density and comparable data. Where no original screen exists cite the closest original pattern and identify the adaptation. Inspect full-size crops of hierarchy, spacing, controls, overflow, selected states and errors. A screenshot diff is diagnostic. Use the existing [verification criteria](04-verification.md) for separate screen and workflow scores. Never average away a critical issue.

For every visible action record tested, linked verified check, visual only or unsafe to exercise. For primary workflows record expected effect, actual result, downstream proof, negative control and recovery. Mark fixture setup, client simulation, real server behavior, hosted permissions, device testing and independent human observation separately. Keep credentials, real personal information, proof files and raw traces outside shareable evidence.

## 11. AI self-review and correction

Open the reference → inspect existing product → identify one observable gap → implement with shared components → render → compare → exercise the task and denial → correct shared cause → retest affected paths → save evidence. Check the following before claiming a pattern is ready.

1. Which original layout and interaction are preserved? Which departures are justified?
2. Is the exception or key fact visible immediately?
3. Is the next safe action clear?
4. Which repeated steps, fields or navigation can be removed?
5. Are spacing, alignment, typography, density and empty space intentional?
6. Does each action have a verified result or explicit gap?
7. Can the operator recover from a mistake or interrupted response?
8. Do Back, reload, tab changes and locale changes preserve valid context?
9. Are Arabic labels, amounts and controls equally usable?
10. Can a newcomer discover the task? Record this as judgment until observed.
11. Does the same pattern behave consistently across destinations?
12. What persisted and what did the next authorized role actually see?

Reject repeated facts, wall-of-text instructions, default-styled forms, identical emphasis on every action, misleading empty metrics, decorative chart data, excessive nesting and unexplained disabled controls. If the client cannot inspect images, leave visual review open and complete independent checks. Do not rerun unchanged suites to fill a blocked session.

## 12. Sequence and evidence

P1 establishes G1, G8 and the G4 entry and return. P2 establishes G2, G3 and G6. P3 proves G4 decisions. Compare G1, G2 and G4 together before wider reuse. P4 adds G5 and applies the verified patterns to business destinations. P5 adds G7 only within proven authority. P6 reconciles the complete matrix and returns to [11.7](11-closure.md#117-integrated-verification). Keep required gaps open.

Use one evidence row per meaningful case in existing records. Include candidate and inputs, screen and task, actor, variant, starting data, expected result, observation, judgment, severity, correction, retest, evidence links and outstanding dependency. Compare step count, repeated entry, time to locate the next action and context loss on matched scenarios. Identify automated timings separately from human performance. Preserve failures. Reuse valid evidence by dependency.

At milestones show the Owner one representative comparison per changed pattern, the verified outcome, open risks and genuine decisions. Keep the detailed matrix local. Update only the active handoff with interrupted work, outstanding operations and the first unfinished assertion. Existing closure, Owner and release rules remain in force.
