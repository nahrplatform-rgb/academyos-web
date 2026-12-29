# Product design and behavior review

Use [the design system](../DESIGN-SYSTEM.md), actual user needs and [journey order](../UIUX-REFINEMENT.md#composition-and-review-order). Evaluate the rendered product for task clarity, hierarchy, spacing, motion, navigation, responsive composition and recovery. Keep approved permissions, business rules, truthful data and accessibility intact. Rebuild presentation where needed. Escalate material changes to product scope or authority.

The [historical assignments](fidelity.csv) describe available examples only. A/B/C describes source coverage. Use the [archives](../APEX-VERSIONS.md) only for a specific unresolved question. In existing evidence packets use reference for the applicable system rule or proven product pattern and comparison for expected versus observed behavior and visual quality. Never claim a prototype comparison that did not occur.

## Evidence rules

Use the existing receipt and handoff for Platform Owner, Academy Owner, Trainer, Guardian, entry and shared UI. Keep one row per screen state or workflow with shared evidence linked once.

| Scope and variant | Implemented | Technical | Visual | Behavior | Independent review | Owner acceptance | Evidence and remaining action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Role, route, state, task | changed files | check and result | reference and observation | expected and observed outcome | reviewer and scope | explicit decision | revision, artifact, gap and next step |

- Mark each field passed, failed, blocked, unverified or inapplicable with reason. Separate local fixtures, authenticated environments and devices. Keep human acceptance and promotion separate from engineering closure. A self-check remains a self-check. Record independent review only when performed.
- Map required states before editing. Inspect the rendered task for English and Arabic RTL on desktop and phone in supported themes. Record browser, viewport, theme and data conditions. Inspect hierarchy, typography, spacing, control sizes, density, navigation, selection, status, alignment, contextual actions and responsive behavior. Record each difference, user impact, correction or justified product constraint and retest evidence. Document missing states explicitly.
- Trace visible actions through actual handlers. Distinguish exercised, verified by linked current check, visual only and unsafe to exercise. Check allowed and denied roles, validation, empty/loading, confirmation, persistence, failure, retry, cancel and return with context intact where applicable. Use only authorized synthetic writes. Keep unseen outcomes open.
- Reconcile requirements against observations in a separate review pass. Reopen failed, stale or unsupported claims. Carry severity, recurrence, evidence and next correction forward. Never average away a critical blocker. A build, screenshot count, overflow check or axe scan alone cannot close a visual or behavioral requirement. Apply existing closure and deferral rules.
- Reuse evidence only when dependencies, fixture and assertions still match. Test changed paths first, then integrated journeys at milestones. Shared changes require checking consuming portals. Use scripts and available economical models for repetitive checks, reserve stronger visual and reasoning review for ambiguous differences and consequential workflows. Avoid repeated full scans and automatic delegation. Preserve protected settings. Continue unrelated authorized work around blockers and summarize exceptions for the Owner.
