# Phase 1 — Original Apex references

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** Before writing the first UI change, identify the exact Apex state, the user's next decision and the business rules the real screen must preserve. A second client should be able to open the same example, reproduce the state and see how the user returns.

**Begin with** · S45 Academy subscription, `IMP-J20-A01`, L13 and SEC-J20. Apply the [short routing brief](00-5-ai-execution.md#the-brief). Use the [design standard](../DESIGN-SYSTEM.md), [mandate](../IMPLEMENTATION-MANDATE.md), [screen crosswalk](../signature-screen-crosswalk.csv) and the reference files verified by the status check. Keep the initial comparison small.

## 1.1 Open the original subscription task

1. Resolve the private reference root `design/apex-reference/local-pack/`. Check `AcademyOS-Apex-Complete-System.html` and `AcademyOS-Apex-Signature.html` against the manifest. Inspect the supplied modules as reference material. Do not execute the package's build utilities or mix product credentials with a prototype.
2. Use an isolated local reference viewer under the browser rules. Open the Complete System, select Commercial, Academy Owner, Overview. For a direct view use `apex-complete/commercial.html`. Exclude the outer presentation toolbar. Use `subscription.png` as a visual starting point. Record the actual selected academy and state with synthetic labels.
3. Inspect the first viewport at the original reference size, then at the target product sizes. Identify plan and status, current contracted price and currency, paid coverage, next renewal, outstanding or scheduled change, primary and secondary actions, capacity signals and the briefing. Note what must be visible without scrolling in each layout.
4. Activate **Invoices & receipts**. Verify the resulting **Invoices & payments** view. Select a specific invoice. Record the detail surface, amount and period, available actions, close mechanism and where focus lands. Follow the real path back to Overview. Observe whether the original preserves the filter, selected invoice, scroll and focus. Record missing prototype behavior explicitly.
5. Follow **Compare plans** to **Plans & add-ons** and **Usage details** to **Usage & limits**. Inspect the selected plan, impact preview and cancel path without treating sample calculations as policy. Inspect **Manage subscription**, **Data & privacy** and **History** to locate secondary concerns that should stay out of the main summary.
6. Compare with the working owner `platform-plan` route using a permitted synthetic account or an isolated fixture. Record the real URL pattern, selected state, access conditions and controls. The legacy `commercial` route redirects here at the planning snapshot. An alias must return to the same destination without being counted as another design.
7. If the current app cannot be opened, retain a reference-only finding and a named live case. The historical screen image is useful evidence of an earlier appearance. Label its date and limits. Never call it a newly rendered candidate.

## 1.2 Extract the design decisions

For each major region record the following. Use the actual computed layout as primary evidence when available.

| Inspection | Measure or observe | Question the AI must answer |
| --- | --- | --- |
| First impression | First heading, status, strongest numeric value, primary action, visible record count | Can the user make the next decision without comparing several distant panels? |
| Structure | Shell rail, workspace header, available canvas, panel width, grid gaps, max widths, alignment and scroll owners | Which content must remain side by side, and when does it stack or move into a sheet? |
| Typography | Rendered font and fallback, size, weight, line height, numeral alignment, button baseline, Arabic wrapping | Can a price be read with its unit? Do names wrap without hiding the action? |
| Depth and color | Backgrounds, borders, shadows, translucency, accent purpose, selected and disabled states | Does the most prominent surface carry the most important information? |
| Controls | Bounds, hit areas, labels, icon purpose, hover, active, focus, disabled reason and keyboard behavior | Can a first-time user tell what will happen before pressing it? |
| Transitions | Before, trigger, pending, result, failure, dismissal and return, including motion and reduced motion | Which selection, draft, scroll and focus must survive? |
| Authority | User role, selected record, origin of data, permitted scope and effects | Which values are illustrative? Which real service or contract owns the outcome? |

The commercial source provides useful checks. Its initial desktop CSS declares a 206 px rail, 24 px canvas padding, a 14 px content gap, a 258–315 px context column and a 190 px minimum hero height. It includes breakpoints at 1120, 900 and 650 px. These are comparison clues from this module. Check the actual cascade, viewport, content and persistent app shell before applying them. The Application module has different breakpoints. A single global width copied from either module would distort the other.

## 1.3 Build a reusable reference set

Use the following ten examples to minimize Owner reviews. They are reference targets until the product implementation has its own evidence. Confirm the direct, analogous, composed or decision class against the real interaction. Where several views share a layout, reuse the example rather than collecting duplicate captures.

| Example | Where to look in the original | State pair to preserve | What later screens should inherit |
| --- | --- | --- | --- |
| S45 subscription | Commercial `ownerOverview` and `ownerPanel` | Active plan → invoice detail → return | Useful hero, price hierarchy, next action, secondary detail |
| S06 / S08 / S09 platform | Commercial `platformPage` and `platformPanel` | Portfolio anomaly → selected account → review | Scoped metrics, searchable records and contextual action |
| S59–S62 admission | Application platform and directory examples plus admission contract | Nothing selected → invited academy → return | List-first layout, compact filters and useful empty detail |
| S16 directory | Application `directory` | Many results → filtered record → back | Density, counted population, selected state and search retention |
| S17–S19 profile | Application profile and related records | Player → relationship → record | Stable identity, progressive detail and scoped private information |
| S23–S25 calendar | Application `calendar`, `weekGrid`, `monthGrid` and `timeline` | Week → day context → session → return | Time, resource lanes, independent grouping and briefing |
| S28–S29 attendance | Application `attendance` plus current register contracts | Mark → review → confirmed or unresolved | Touch rhythm, explicit commit, correction and recovery |
| Appearance Studio | Signature and Application `studioRender` | Preview → change → restore → return | Live appearance without disturbing active work |
| S46 Guardian | Application role-specific home and training | Child switch → session or published feedback | Comfortable density, linked-child context and privacy |
| S27 Trainer | Application role-specific home, attendance and schedule | Assigned session → action → own schedule | Mobile next task and clear responsibility |

Also inspect `landing.html` and `landing.png` for the public story, `mobile.png` for responsive intent, and `sequences.json` and `card-contracts.csv` for behavioral context. Treat the scope atlas as an inventory. A design concept without product authority belongs in the gap list.

## 1.4 Compare equivalent states

- Match viewport, browser scale, zoom, theme, locale, font readiness and data shape. Record unavoidable differences in content. A two-row demo compared with a hundred-row directory needs an additional comparable example.
- Save an untouched reference, current before-state, interaction evidence and a short difference list. Keep synthetic aliases only. If network or font assets are unavailable, identify the fallback and leave affected fidelity judgments open.
- Use the original HTML for visual and interaction intent, the current application for capabilities and the accepted business contracts for meaning. When the original has an unsafe shortcut, preserve the intended goal through the authorized path. Example pricing, simulated role switching and demo success cannot be shipped.
- Identify what is essential, what may adapt to real data and what is a defect in the reference. Examples include a fixed sample name that needs wrapping or a demo close button without keyboard restoration. Preserve purpose while meeting real accessibility and recovery needs.

## 1.5 Record the comparison and release the first task

For each example keep one compact record in the reference index planned under `design/apex-reference/`. Use a path and hash for the source, view and steps to open, actor, expected state, comparison conditions, region differences, relevant action and evidence IDs, reference class, retained behavior, permitted adaptations and outstanding questions. Keep private captures in ignored storage. The index should point to them without including customer identifiers.

**Worked planning example.** S45 → overview → capacity. The original pairs a monthly breakdown with capacity. The historical app shows 3/3 programs as a small value in a long table. The intended correction is to surface the actionable limit alongside real coverage and preserve the full detail table on demand. Verify that the same limit is used by the authorized add-capacity or planning flow. If no applicable remedy is supported, explain the limit without inventing a button. This check remains unverified until exercised.

**Assignments.** Scripts measure sizes and index files. An economical worker can extract reference selectors, control labels and repeated structures. The lead decides semantic priority, cross-module fit and the disposition of missing states.

**Exit.** Review the three commercial references first. Each has a repeatable open path, comparison conditions, at least one return test and a discrepancy list. Complete the remaining examples before their own implementation batches. Hand Phase 2 the S45 role, real route, control list, scenario and unresolved assumptions. Do not wait for every future-role mockup before progressing.

---

Previous · [0.5 · Model choice and cost control](00-5-ai-execution.md)  /  Next · [2 · Routes and workflow coverage](02-coverage.md)
