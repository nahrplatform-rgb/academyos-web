# Phase 3 — Shared components

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** Make the approved Signature design reproducible in working product components. Prove one real subscription composition before extending a pattern. Keep data ownership, authorization, query behavior and original operations intact while moving controls to better destinations.

**Start with** · [Signature standard](../DESIGN-SYSTEM.md), [Apex mandate](../IMPLEMENTATION-MANDATE.md), [design guidance](../../design-tools-and-quality-guidance.md), [web instructions](../../../../apps/web/AGENTS.md) and the matching module HTML. Source paths below are relative to `apps/web/src/`. Inspect actual exports and consumers before changing them.

## 3.1 Establish the before-state

1. Render the current S45 route, its invoice detail and a representative form. Record the selected academy, permission, expected result and return point using safe aliases. Keep one long Arabic example. Collect current component boundaries and the requests triggered by entry, selection and submission.
2. Inspect `app/globals.css`, `app/layout.tsx`, `lib/apex-appearance-schema.ts`, `lib/apex-appearance.ts`, the real theme initializer and actual wrapper classes. For each outlier record declared value, inherited value, winning rule, computed result and affected routes. Include media queries and browser-native control styles.
3. Compare the reference with the working app at the same available canvas width. Measure where the heading, next action, main fact, first record and panel begin. Separate the contribution of global navigation, product layout and nested cards. Record the first structural difference before changing styles.
4. Identify state that would disappear when reorganizing a component. Inspect where drafts, selected IDs, pending writes, permission checks and reconciliation live. Keep stable identities across tab and layout changes. Capture the harmful before-state or a failing assertion.

## 3.2 Reconcile the foundations in order

| Layer | Implementation decision | Check it on the actual screen |
| --- | --- | --- |
| Canvas and grid | Reuse the persistent frame. Give records and forms a readable background. Set content width and panel behavior deliberately. | Count scroll owners. No document overflow, double shell, unintentional half-width form or squeezed table beside unused detail. |
| Type | Compare rendered English and Arabic fonts, heading scale, line height, weight, long strings, tabular numbers and baselines. | Keep price, currency and period together. Preserve meaningful identifiers and readable Arabic shaping with real translations. |
| Spacing | Extract repeated gaps and internal padding from the relevant reference. Distinguish layout spacing, group spacing and control spacing. | Align headings with content, row actions with values and labels with inputs. Remove duplicate padding from nested surfaces. |
| Color | Anchor Signature cobalt `#2656E8`, ultraviolet `#6755E7`, lime `#D9F36B`, orange `#FF693D`, glacier `#9ECAED`, lilac `#D9C8F2` and champagne `#E9D49B` in the approved appearance system. | Keep status recognizable after decorative colors change. Test hover, focus, selection, disabled and error in light and dark. |
| Materials | Use glass on intended frame and overlay surfaces, subtle separation on data and expressive dark treatment for meaningful summaries. | Read values over real backgrounds. Verify reduced transparency, print and low-effects fallbacks where supported. |
| Motion | Match the intended transition, preserve reading position and use a stable pending state. | Rapidly open, reverse and close. Confirm final focus and selected record, including reduced motion. Avoid blocking input on decoration. |

Use logical start/end sizing and spacing in shared controls. Decide directional icons by meaning. Mirror a navigation arrow where appropriate. Preserve the meaning of timelines, chart scales and identifiers. Recheck each change at the nearest breakpoint on both sides.

## 3.3 Reuse components by their actual contract

| Existing source under `components/` | Required decisions | Exercise before reuse |
| --- | --- | --- |
| `ui/controls.tsx` | Primary, secondary, quiet and consequential actions, labels, type, disabled reason, status meaning | Submit with keyboard and pointer, missing value, busy state, repeated action, focus after result |
| `ui/apex-primitives.tsx` | Inspect `BentoCard`, `MetricTile`, `SectionHeader`, `EmptyState`, `ErrorRecoveryBanner`, `WorkbenchTable` and `FocusModal`. Use a component only when its semantics fit. | Metric scope and drill-down, meaningful empty state, local retry, long rows, dialog entry and exit |
| `apex/apex-tabs.tsx` | Separate true panels, page links and in-page anchors. Indicate active location and preserve history. | Active selection, keyboard model, overflow and RTL, Back and deep link |
| `ui/drawer.tsx`, `ui/confirm-dialog.tsx`, `ui/toast.tsx`, `ui/skeleton.tsx` | Decide whether the layer is modal, what input it protects and whether the message must persist. | Escape, focus containment where modal, validation, dismiss, reduced motion and return. Critical recovery remains available after a toast disappears. |
| `workspace-layout.tsx`, `workspace-panes.tsx` and `workspace-shell.tsx` | Reuse separate navigation, canvas and contextual state. Define what happens as a panel opens, pins or collapses. | Narrow width, nested detail, selection change and interrupted navigation without draft loss |
| `apex/apex-appearance-studio.tsx` and `apex/apex-command-search.tsx` | Keep the active workspace and operational permission distinct from presentation settings. | Open from deep state, change or cancel, restore the original task. |

For a missing component, identify the smallest repeated responsibility, semantics, inputs, events, focus destination and supported states. Implement the pilot use first. Do not introduce parallel design systems or one oversized component that owns domain logic for unrelated workflows.

## 3.4 Work through the subscription composition

1. Replace title-only emphasis with a useful summary. Allocate a primary region for agreement, status, actual price and coverage, then show the next action and relevant exceptions. Keep a modest page title. Verify what happens before and after the amount becomes available.
2. Pair related facts. Display capacity reached alongside its applicable limit. Put the detailed table, billing settings, full invoice history and lifecycle actions within clear destinations. Preserve all previously available capabilities through the action inventory.
3. Prefer a short briefing with relevant next actions on wide screens. On phones expose the urgent signal in the main reading order and open details on demand. Do not hide a blocking condition in a closed panel.
4. For the reminder checkbox, inspect the inherited `.journey-card form` sizing and the actual label wrapper. Separate the visual checkbox size from the touch target. Verify the label toggles only its checkbox, Space works, focus is visible, the checked state is announced and explanatory copy is accurate. Preserve existing notification behavior and save prerequisites.
5. For the settings form, give labels, controls, field help, errors and actions a shared grid. Check empty, prefilled and invalid email, narrow screen and long Arabic message. Explain a disabled save through field state. Verify a narrow viewport can reach the last action above the keyboard.

## 3.5 Validate the shared change before expanding it

| Deliberate variation | Expected behavior |
| --- | --- |
| Missing measurement, zero and unlimited | Each communicates a different meaning. Unknown capacity never produces a fabricated zero or full progress bar. |
| One record, many records, long text and mixed scripts | Stable identity and actions remain readable. Truncation provides an accessible way to obtain the full meaningful value. |
| Busy control and delayed secondary load | Only affected interactions are blocked. No duplicate command, page-wide blank or lost selection. |
| Side panel becomes a mobile sheet | Same record and unsaved input survive. Dismissal returns to a logical initiating control. |
| Theme change during a focused task | Contrast, focus, current draft and original operation remain intact. |
| Access revoked during a visible task | Sensitive values leave the view. Preserve protected original recovery under the existing authorization rules. |

Compare S45, one dense table, one admission or people form, Calendar and one family layout when the changed primitive is shared. Inspect actual consumers. Use `scripts/workspace-layout/test_ui.mjs` and `scripts/experience-review/test-theme.mjs` where applicable and run the focused domain checks from the owning chapters. A theme report alone cannot establish task clarity or persistence.

**Assignment and recovery.** Scripts locate consumers and measure geometry. Economical work can apply an established pattern within a bounded file. The lead owns shared tokens, semantics, layout APIs and integration. If one change regresses multiple consumers, isolate or narrow that change and retest all affected patterns before replication. Preserve independent edits.

**Exit evidence.** One working S45 composition, a short component-use map, observed before/after differences and proof of the affected states. Preserve unresolved deviations and their reasons. The next task is to test whether the verification process can actually detect the original mistakes.

---

Previous · [2 · Routes and workflow coverage](02-coverage.md)  /  Next · [4 · Verification and correction](04-verification.md)
