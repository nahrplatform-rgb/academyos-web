# Delivery, refactoring and self-review

Follow the [composition and review order](../UIUX-REFINEMENT.md#composition-and-review-order) throughout Apex and later EX UI work. Compare original structure first. Rebuild unsuitable presentation while preserving behavior and authority. Inspect and replay focused corrections before expensive regression and capture refreshes.

Use the [existing verification chapter](../phases/04-verification.md), [AI execution guidance](../phases/00-5-ai-execution.md), [first release](../../../06-delivery/master-plan-v2/first-release.md) and [working-day acceptance](../../../06-delivery/academy-working-day-acceptance.md). This is an implementation aid, not another tracker.

For S06 comparisons use the [local synthetic audit](../../../06-delivery/apex-review-tooling.md). Keep S09 decisions, permissions and recovery independently verified.

## Refactor by demonstrated problem

| Inspect in apps/web/src/components | Preserve | Extract or consolidate only if the defect is observed | Regression |
| --- | --- | --- | --- |
| workspace-shell-context.tsx | Per-tab state, role switch, inspector, focus and return | Selected scope, tab restoration, responsive controls | C5 two roles, two academies, stale read and dirty form |
| people-workspace.tsx | Person identity, membership, approved fields and duplicates | Directory, relationship editor, bounded identity forms | C2 same names, wrong branch and revoked guardian |
| program-workspace.tsx, program-planning-workspace.tsx | Roster, dates, capacity, assignment and draft | Shared selectors, date controls and context | C2 publish and return to roster |
| publication-workspace.tsx, date-planning-workspace.tsx | Review, conflicts, publication and historical events | Change summary, impact review and return state | C2/C4 affected occurrence and stale change. Keep S23 open |
| correction-workspace.tsx | Original event, reason, approval and recovery | Consistent decision layout and receipt | C2 denied correction, lost reply and original evidence |
| billing-workspace.tsx | Family versus Owner projection, eligibility, charge, allocation and ledger | Shared financial presentation, calculation view, separate command handlers | C3 partial receipt, direct denial, paginated totals and retry |
| platform-commerce-workspace.tsx | Six destinations, claim review, financial controls and audit cursor | Metric links, filtered queue, inspector and version comparison | C1 exact invoice, same selection after Back and failed audit page retry |

First reproduce the issue, identify every consumer and preserve an outcome test or before capture. Extract a small existing behavior without changing policy. Check one affected alternative consumer, then expand only if the contract is genuinely shared. Avoid generic form engines, whole-app rewrites and shared server mutations based on visual similarity. Keep stable IDs, old URLs, audit history, pending operations and supported gestures. Never delete a capability or replace a receipt to clear a validator. Use lower-cost assistance only for bounded permitted repetitions with independently checkable outputs. Keep one writer and approved model settings.

## Definition of a verified change

1. Before the edit record actor, objective, screen, XP pattern, governing requirement and step, baseline difficulty, affected consumers, allowed data, denial and first missing assertion. Use actual screen/action rows. If the register is incomplete, preserve the gap and verify the source independently.
2. Open the appropriate original HTML state and the real route at matched density, data shape and viewport. Compare hierarchy, geometry, typography, control states, motion, selection and return. Record intentional adaptations and the reason. No original counterpart means label the closest pattern explicitly.
3. Define the expected variant denominator first. Principal views cover EN/AR RTL × light/dark × desktop 1440×900 and phone 360×844 where supported. Probe 320, 390, 768, 1280 and 1600 and changed breakpoints as applicable. Honor wider required suites. Include long names, large amounts, sparse and dense records, zero, partial, loading, stale, failure, denial, selected, pending, validation, confirmation and recovery. Distinguish unsupported, blocked and unobserved. Real phone and hosted checks stay separate.
4. Exercise the actual task. Verify state after refresh, affected roles, wrong identity, Back, keyboard, zoom, theme and language changes. Confirm interruption cannot duplicate a consequential operation. Classify visible controls as exercised, linked verified check, visual only or unsafe. Inspect matched captures at full size. A green structural check cannot prove usability.
5. Record observed facts separately from design judgment and proposed fix. Use existing separate screen and workflow scoring, reported denominators and critical issue list. Measure task steps, repeated entry, lost context, assistance and time to locate the next action on equivalent scenarios. Automated timing cannot establish human comprehension. A missing required outcome remains open regardless of average.
6. Correct the underlying cause and retest the impacted paths plus required integration. Reuse valid unchanged proof by candidate inputs. A blocked check needs a precise reopening condition. Move to an independent permitted outcome rather than repeating it.
7. At a milestone show one representative comparison per changed pattern, task result, critical issues and genuine decisions. Keep full variant evidence local, redacted and tied to the actual candidate. Update the active handoff with unresolved evidence, in-flight operation status and one next action. Re-run the universal router. No per-screen Owner signoff is added.

## Scope control

Preserve actual approved operations. Avoid new standalone destinations for status filters, duplicate commercial and subscription screens, repeated permanent inspectors or parallel navigation engines. Explicit proposals include CRM pipelines, inferred risk, general ledger, tax, bank sync, automated payroll, extra marketing pages, new coaching tools, direct player activation and new providers unless independently established. Keep held integrations and deferred local/device obligations attached to the owning work. Do not reopen the paused Review Hub. Maintain the original [closure procedure](../phases/11-closure.md) and all Owner-only boundaries.
