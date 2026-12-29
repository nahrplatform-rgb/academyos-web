# Phase 11.7 · UI/UX refinement

**Every module** · Apply [module redesign and acceptance](EXECUTION-PLAN.md#module-redesign-and-acceptance) throughout Apex and EX. Independently redesign confusing UI, workflows and functional interactions within approved rules, even when existing controls work. Verify completeness, usability and persisted behavior separately.

**Current priority** · [Stabilization R0–R4](../../06-delivery/STABILIZATION.md) precedes Wave 3 Inventory and Shop. This supersedes older portal orders. Follow the live checkpoint, preserve completed work and require each stabilization check at 11.8.


Use the shared Apex design system and real user journeys. [Historical references](APEX-VERSIONS.md) are optional for specific unresolved questions. During 11.7 follow stabilization order. Screen IDs track coverage only. Apply the [23 December 2026 Owner architectural, UX and closure decisions](../../07-handoff/owner-decisions-2026-12-23.md) across all portals (single-row phone bottom dock with utilities in the top toolbar/More drawer, coalesced toasts, high-density field attendance, single-row horizontal inspector tabs, authorized S23 read-only derived Calendar exception indicators, Guardian per-child training/progress visibility grant, Platform Owner 6-workspace scope with ops telemetry in EX-28, scoped reconciliation packets and local-only Git safety commits at verified milestones).

## Composition and review order

This order supersedes older prototype comparison requirements, portal queues and numeric screen order in all linked chapters and exports. Keep authorization, coverage, safety and formal acceptance gates. Resume the first unfinished outcome in the checkpoint. Never restart completed work on a client switch.

1. Exercise the affected task in the app. Name the user, decision, expected result and friction. Choose keep, refine, restructure or rebuild.
2. Start from DESIGN-SYSTEM.md and shared components. Use a historical example only to resolve a named ambiguity. Record the task impact and correction once per journey.
3. Rebuild the presentation when styling alone cannot restore the task. You may replace containers, switch cards to a table, reorganize actions and reconstruct components. Trace current actions to real handlers first. Preserve deep links, history, role and tenant checks, calculations, persistence, drafts, focus, keyboard access, errors and recovery. Fix shared causes first and check affected consumers. Keep business-rule changes and unsupported actions outside this authority.
4. Inspect the rendered result at normal size. Check motion, keyboard, touch, RTL, safe areas and recovery. Correct visible issues and replay affected consumers before broad regression.
5. After the focused critique, run the appropriate regression scope in step 6. Batch expensive collection across connected changes. Reuse unchanged evidence with reasons. Complete required synchronization, freshness and integrated checks before claiming the milestone. Record results and update the register promptly. Leave unverified variants open. A successful capture or passing suite cannot settle a structural mismatch.

### Academy Owner working day and portal order

1. **Shared foundation through Players.** Recover the interrupted S16 edits. Reproduce the second mobile dock row and loss of directory context when opening a profile. Check the utility destinations before reorganizing them. Preserve discoverability, touch targets, keyboard access, safe areas and space for the selected player. Fix the shared cause where appropriate. Search and filter, open a player, close or go Back and verify the same query, selection, scroll and focus. Test empty, retry, restricted and long bilingual names.
2. **First demonstration.** Start at Today, identify the next session, open Calendar and the session, take attendance using verified synthetic records, check the saved result after reload, find the player, inspect their profile and return to the same session and Today. Use supported routes. Record missing links, never simulate success. Check failed save and safe recovery without duplicate writes. Inspect normal motion for jumps, intermediate blank screens and repeated transitions, then reduced motion. Show a short local desktop and phone walkthrough or sanitized step captures with actual outcomes. Keep sensitive material out of exports.
3. **Finish Academy Owner.** Complete registration, guardian links and enrollment, programs and scheduling, family billing and receipts, compensation, staff, setup, subscription and support within approved scope. Reuse the successful Today, Players, Calendar/Attendance and billing patterns. Keep unavailable capabilities visible as dependencies.
4. **Platform Owner.** Resume the existing Platform chapter where unfinished. Complete overview, admission, academy selection, payment review, finance, catalog, demos and audit. Use the overview as the fifth reusable example.
5. **Trainer, then Guardian, then entry.** Prove assigned session to attendance and assessment, linked child to schedule and authorized billing, then public entry, invitations and workspace continuity. Exercise cross-role dependencies earlier when required. Keep unrelated portal work out of focused edits.
6. **Integration.** Reconcile all screens including prior completions and the eight journeys, required C1–C5 checks and 11.8 closure. Preserve S23 deferral and all approval gates. Switch to EX only through the verified handoff.

### Select tools by task

Use one writer. Select only available relevant skills by capability. For task friction use Product Design audit or user flows. For hierarchy use dashboard or layout skills. For implementation use existing React patterns and frontend debugging. For motion use animation review or performance. For review use break-ui or accessibility. Do not load every plugin or require any specific client. If unavailable use local tests, direct inspection and the same acceptance criteria. Keep unavailable proof open. Prefer scripts for repetition and approved cheaper assistance only under the existing cost policy. No automatic model, provider or MCP changes.

Use isolated repository tests for repeatability. For user browser work follow Owner session, origin and sign-in rules. Confirm tool availability and actual role. Keep Figma and media tools optional. No external upload or new service is required.

### Verification budget and reporting

- During edits run affected checks and inspect changed states. Fix reachable defects before moving on. Expand immediately for shared risks, authorization, finances or recovery.
- At journey completion exercise connected success, failure, denied access and return. Verify supported EN/AR, desktop/phone and theme variants. Perform a fresh critique. Label self-review honestly.
- At portal milestones and final integration refresh affected broad suites and required evidence. Avoid repeated whole-app captures for unchanged inputs. Preserve mandatory release checks. Record gaps and one next action in the active handoff.
- Report what the person can accomplish, visible improvements, evidence, remaining risks and next journey. Show representative demonstrations and genuine decisions. Individual screen review by the Owner is unnecessary unless explicitly required by an acceptance gate.

### S08 catalog application

Review Plans and Add-ons during Platform Owner work. Restore the heading, explanatory line, visible primary draft action, supported lifecycle summaries and aligned version comparison. Show available price and unit, capacity or benefit, status, usage and permitted version actions in their relevant columns. Avoid deriving global totals from partial lists. Where desktop comparison is lost in separate cards, rebuild the table. Preserve search, lifecycle filters and explicit tab choice. Use a readable narrow layout with the same decision information and reachable actions. Check RTL amounts and action order.

Exercise plans only, add-ons only, both and empty catalogs. Distinguish initial defaults from an explicit selection and filtered emptiness. Confirm route and active tab agree through reload, Back and Forward. Replay interrupted synthetic creation, verify one persisted result and one confirmation, then reopen details and return. Check denied actions. Compare final images after the last edit. Carry unsupported cases forward explicitly.

Do this inside 11.7 before final consolidation. Use the [live checkpoint](../../07-handoff/apex-current-checkpoint.md) as the only work queue. Keep P6 open. Apply the [fidelity contract](experience/fidelity.md), [reconciliation procedure](RECONCILIATION.md) and existing business, accessibility, security and release requirements. Use the shared design system and proven task patterns. Preserve real data semantics, authorized role boundaries and supported actions. Classify unmatched states and document necessary adaptations. Avoid importing prototype controls, fake data or unsupported financial summaries.

## 1. Establish what feels wrong

Start with the active checkpoint journey. The Platform Owner example below applies during that portal milestone. Complete one observable repair and replay it before expanding the inventory. Record the current source fingerprint and check the interrupted review collection against its output, source and process state. Reuse valid work. Finish pending integrity, theme and HTML freshness checks at the applicable milestone. Record stale artifacts until refreshed. Capture maintenance must not displace product work.

1. With a disposable authorized fixture, open Business overview. Scroll, filter to an academy, select it, open billing details, move to invoices and return. Check the academy, active destination, filter, scroll anchor and focus after each step. Repeat using Back, Forward, the in-app return action and a pasted authorized deep link. Direct entry must have a useful return destination even without prior history.
2. Enter Payment review from an actionable item. Follow the invoice and return to the filtered queue. Switch workspace tabs, close an inactive tab then the active tab. Test repeated activation, rapid A → B → A with delayed responses, Escape, interrupted navigation and unsaved changes. Exercise desktop keyboard and narrow touch equivalents. Verify a stale response cannot replace the latest selection.
3. Capture normal-speed before/after playback with animation enabled, plus settled screenshots. Start with English desktop and Arabic phone, then cover the required combinations. Record input, first visible feedback, data-ready and stable paint separately. Sample cold and repeat visits under comparable conditions. Collect frame times, layout shifts, focus, scroll positions, network requests and shell mount counts locally when movement is unclear. Do not infer motion from still images or transition counts. Protect credentials and real personal data. Keep raw traces local.
4. For each reproduced fault record the exact step, observed behavior, user consequence, expected Apex behavior and likely cause. Distinguish observations from hypotheses. Prioritize lost work, wrong scope, misleading financial outcomes and broken exits, then repeated navigation friction, readability and cosmetic defects. Fix the smallest shared cause and add a regression assertion. If the first suspicion is disproved, move to the next observed defect.

## 2. Shell, navigation and perceived speed

Trace workspace-shell.tsx and workspace-shell-context.tsx, workspace-navigation.ts, owner-navigation.ts, apex/apex-tabs.tsx, command search, appearance paint and the destination component in apps/web/src/components. Check active-tab scrollIntoView on tab count changes, hash navigation, footer reservation, nested scroll containers and focus restoration. These are investigation points. Preserve intentional offline navigation and ordinary browser modifier keys.

| Task | Expected behavior | Failure to reproduce and prevent |
| --- | --- | --- |
| Navigate a module | Sidebar shows the authorized destination, workspace tab identifies the open task, local tabs show sections. Title and history agree after completion. | Duplicate history entries, ambiguous active state, shell flash, focus disappearing |
| Switch or close tabs | Preserve each task's safe state within its role and academy. Closing a background tab leaves the active task stable. Closing the current one selects a predictable neighbor or home. | Outer page moves while revealing a tab, drafts vanish, history returns to a closed overlay |
| Select and inspect | Keep the selected row visible and distinguishable. Desktop inspector provides useful context and next action. Phone uses one clear detail surface. Close returns to the triggering row or nearest surviving result. | Empty permanent panel, repeated back controls, clipped title, focus behind sheet |
| Change role, academy or locale | Retain lawful context on language changes. Invalidate inaccessible selections and caches on identity or scope changes. Recheck deep links on the server. | Previous academy flashes, stale figures, mixed language, guessed permissions |
| Load data | Keep stable shell dimensions and reserve space for delayed content. Give immediate feedback. Mark stale content and prevent unsafe actions. Retry only the failed area where safe. | Whole-page blanking, duplicate spinners, focus reset, old totals presented as current |
| Save or recover | Preserve inputs on validation. Prevent duplicate submissions. Distinguish pending, confirmed, rejected and unknown outcomes. Reconcile unknown writes before retry. | Success before confirmation, repeated payment, lost draft, unexplained disabled control |

Map each active destination to a real permitted task. Remove redundant controls only after confirming an equivalent reachable route. Keep essential mobile actions discoverable. Test browser refresh, drawer open/close, keyboard and soft keyboard, search, theme change, slow response, failure, retry and offline return. Measure whether the shared shell stays mounted on same-scope transitions. Preserve required remounts at identity boundaries.

## 3. Motion and performance

Inventory CSS transitions, keyframes, JavaScript animation, browser scroll and remount behavior. Group by purpose. Reuse existing Apex tokens and tune against the rendered task. Start with these trial timings where the reference is silent. They are design targets, not measured results or reasons to delay navigation.

| Interaction | Trial behavior |
| --- | --- |
| Hover, press, selection | 100–150 ms color or opacity, immediate focus indication |
| Menu, popover | 120–180 ms, anchored, dismissible during entry |
| Dialog | 180–220 ms with stable focus and backdrop |
| Drawer, inspector | 200–260 ms from logical edge, mirror in RTL, no unsolicited replay on data updates |
| Route, tab, search, save | Immediate state feedback. Keep navigation independent of animation completion. Avoid page-wide fades and decorative delays. |

Use movement to explain origin and destination. Prefer opacity and transform where appropriate. Avoid global transition-all, animating large layout regions, repeated shimmer and stacked entrance effects. Interrupt or reverse safely. Check fast repeated inputs, dismissed overlays, resize and direction changes mid-motion. Reduced motion must remove nonessential movement and smooth scrolling while preserving feedback, focus and completion callbacks. Check for flashes before hydration and after theme changes. Compare dropped frames, longest stalls, request duplication and time to usable controls before and after. Investigate regressions under the same device profile. Distinguish simulated phones from real devices.

## 4. Composition and shared components

Compare at equal viewport, zoom, theme, direction and task state. Inspect at normal size and narrow widths. Begin with the primary decision, supporting facts and next action. Identify what can be removed, grouped or progressively disclosed without hiding exceptions. Use meaningful whitespace and align related information. Sparse data should still produce a composed screen.

- Shell and headings. Use one clear page title, intentional type hierarchy, concise context and one dominant action when needed. Remove repeated labels and stacked decorative containers. Keep the reference's scale and density. Avoid shrinking text to fit.
- Tables and queues. Align numeric values, localize currency and dates from authorized data, distinguish unknown from zero, pair status color with text and preserve keyboard row actions. Test long Arabic names, mixed identifiers, zero, one and many records, truncation and selected states.
- Forms. Group related inputs and consequences. Align labels, validation, help and save controls. Choose widths for actual values. Explain disabled actions. Separate destructive actions, show scope and consequences, preserve dirty state and return focus after confirmation.
- Search, filters and tabs. Show current criteria and result count. Clear filters predictably. Distinguish no data from no matches and access failure. Preserve valid query state through detail and back.
- Dialogs, inspectors and notifications. Use a modal for a bounded decision, an inspector for contextual work and a page for durable complex tasks. Check focus entry, containment where modal, Escape, return, keyboard reachability and announcements. Keep errors adjacent to the affected task.
- Extract shared changes when multiple consumers share semantics. Compare before and after in each affected portal. Scope exceptions to real task differences. Test light/dark, RTL logical edges, zoom, long strings and focus contrast. Check 320, 390, 768, 1024 and 1440 CSS px where the existing matrix requires them. Include matched reference sizes.

## 5. Establish reference journeys before propagation

These eight journeys are coverage requirements. Use the portal order above. Advance independent examples around blocked dependencies. Each needs rendered review, task replay, failure/recovery, return and critique.

| Reference | Design decision and proof |
| --- | --- |
| Platform business overview | Prioritize actionable exceptions and accurate KPIs. Filter, inspect, open details and return without losing context. |
| Academy directory | Balance list width against selected details. Check invitation, setup and delivery distinctions, no selection, failed load and mobile return. |
| Platform billing | Put academy identity, current agreement, balance and next step together. Group plan changes and explain consequences. Check validation, cancel, unknown outcome and permissions. |
| Payment review | Make amount, proof, status and decision impact legible. Verify safe synthetic rejection, acceptance, duplicate prevention, lost reply and queue restoration. |
| Academy Owner Today | Expose today's priorities and exceptions. Open a task and return to the same day and branch. Check quiet day and partial data. |
| Calendar | Keep date and scope apparent. Navigate periods, inspect a session and return. Verify conflicts, timezone boundaries, dense days and touch access. |
| Trainer attendance | Optimize repeated marking. Check assigned roster, correction, pending sync and retry without duplicate records or unauthorized access. |
| Guardian home | Lead with the selected child's next relevant task. Verify child switch, absence of data, denied access and safe return. Preserve consent boundaries. |

Also check catalog comparison, version details, drafts, search and reset. Remove redundant headings and ensure prices, units and lifecycle actions remain legible. Check finance, demos and audit for shared regressions. Preserve the existing P1–P6, S23, Guardian consent and operations scope decisions.

## 6. Critique, propagation and exit

After each connected batch, perform a fresh review pass from the user's task without relying on the implementer's summary. Identify what draws attention first, what is actionable, what changed, how to recover and how to leave. Record wrong turns, redundant steps, hidden controls, unexpected movement, unclear language and time spent waiting. Compare the reference, old and new result side by side. Keep a change only if it resolves the issue without introducing a more serious one. A separate pass by the implementer is self-review. Record independent critique only when an independent reviewer actually performed it. Keep external sharing and human acceptance under existing authority.

Propagate proven patterns by component and connected journey to every remaining screen, including previous completions, entry, authentication, workspace switching, settings, themes, empty states and error pages. Use the existing register. Reopen affected verified entries when dependencies change. For each batch record affected keys, source, environment, reference state, observed defects, before/after evidence, interaction outcomes, regressions, reviewer scope, outstanding blockers and one next action in the active handoff. Keep critical problems visible regardless of averages. Ask the Owner only for meaningful decisions, with compact milestone comparisons.

| Change | Smallest useful check |
| --- | --- |
| Local style or copy | Affected state, adjacent breakpoint, direction and theme at risk |
| Shared control | Representative consumers, keyboard, touch and failure states |
| Navigation or motion | Connected round trip with normal and reduced motion, history and interrupted input |
| Shell or broad tokens | Representative journey per affected portal, entry, RTL and narrow widths |
| Portal milestone | Portal regression, required variants and affected review captures |
| Integrated candidate | Complete required matrix, connected regressions, current review HTML, integrity, themes, freshness and existing closure checks |

Follow design/app-experience-review/README.md for synchronization. Group connected edits before refreshing. Reuse captures only when relevant inputs are unchanged. If safe selective regeneration is unavailable, batch a full refresh at the required boundary and flag stale results until then. Never skip mandatory checks or relabel old captures. Avoid repeating a full collection solely for a handoff or documentation edit.

Before 11.8 reconcile all affected rows and required engineering cases, including visual composition, motion playback, navigation recovery, accessibility and permissions. Keep unobserved states open. Retain the existing closure validator and separate local, hosted, device, usability and Owner decisions. After handoff apply the same criteria to new EX work without editing frozen evidence.
