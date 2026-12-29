# Phase 2 — Routes and workflow coverage

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** Give each discoverable entry point, meaningful state and action a planned verification path. Find duplicated screens, controls with different meanings and workflows that cross roles. A map is a work list until actual observations and assertions are linked.

## 2.1 Build the inventory without creating another tracker

1. Run `python3 scripts/design/build_master_plan.py --check` from the root. When stale, compare current paths and hashes with the [source inventory](../../../06-delivery/master-plan-v2/academy-source-inventory.json). Account for pending edits before authorized regeneration. Include aliases and conditional routes. Flag untracked candidates separately from the revision.
2. Enumerate page entry points under `apps/web/src/app`. Check route groups, route parameters, parallel and intercepted views, locale middleware, catch-all segments, layout-owned controls, redirects, error/loading boundaries, prepared-worker destinations and API handlers separately. Compare the actual route contract to the filesystem. A directory name alone cannot prove a role or destination.
3. Reconcile [Signature routes](../signature-route-crosswalk.csv), [Signature screens](../signature-screen-crosswalk.csv), historical element candidates, [product screens](../../../06-delivery/app-implementation-screen-matrix.csv), [actions](../../../06-delivery/app-implementation-action-matrix.csv) and their requirement, loading and security joins. Preserve one source of record per item. Add the minimum missing coverage columns to a derived index. Keep EX priority in the existing tracker.
4. Group platform, academy operator, Trainer, Guardian, anonymous, invited recipient, verified additional grants and technical surfaces separately. Read the actual page, handler, server checks and permitted data projection. A hidden control never proves denial. An accessible screen can contain several different permission scopes.
5. Compare before-state and candidate control inventories. For each moved action, identify its new trigger, required permission, exact destination and return. Investigate every disappearance. Preserve an explicit authorized retirement decision if one exists.

## Current route planning table

This planning snapshot includes the localized catch-all added after the initial 49-template inventory. Recompute from current source and the [generated inventory](../../../06-delivery/master-plan-v2/academy-source-inventory.json) at execution time. `L` means `/[locale]`. `W` means `/[locale]/workspace/[academy]`. Bracketed segments are parameter names, never values for browser navigation. The scenario gives a case to investigate. Verify actual permissions separately. Secondary routes and dialogs can share a screen ID.

| Template | Chapter | Scenario to locate | Minimum distinct check |
| --- | --- | --- | --- |
| `/` | 10 | Redirect to /en | Validate final destination and history, with no duplicate page score. |
| `L` | 10 | Public · landing | EN and AR story, CTA, skip, brand and motion settings. |
| `L/[...unknown]` | 10 | Localized error and recovery | Open a genuinely missing localized path. Check HTTP 404, language, direction and return to the same locale's home. Count this as an error surface. |
| `L/sign-in/[[...sign-in]]` | 10 | Signed-out entry · S01 | Provider boundary, deep-link return and cancel. |
| `L/invitation` | 10 | Invited recipient · S02 | Intended identity, expired or already used invitation. |
| `L/guardian-invitation` | 7, 10 | Guardian recipient · S02, S19 | Verify link and family context after acceptance. |
| `L/trainer-invitation` | 7, 10 | Trainer recipient · S02, S21 | Verify appointment and destination, wrong account denied. |
| `L/service-setup` | 10 | Gated staging operator utility | Inventory separately. No diagnostic action during a UI sweep. |
| `L/platform` | 5C | Platform Owner · S59–S62 | Search, select, create review, delivery and return. |
| `L/platform/commerce` | 5B | Platform Owner · S06–S09 | Portfolio, selected academy, review queue, catalog and history. |
| `L/workspace` | 6, 10 | Signed-in chooser · S03 | No, one and several permitted memberships. |
| `W` | 6, 7 | Academy context · S03, S13–S15 | Test authorized entry, setup and return with actual grants. |
| `W/platform-plan` | 5A | Academy Owner · S45 | Price, capacity, invoice, status and cancellation semantics. |
| `W/commercial` | 5A | Legacy protected redirect | Preserve valid locale and academy on redirect to platform-plan. |
| `W/home` | 8 | Academy Owner · S11 | Today and the most urgent permitted task. |
| `W/calendar` | 8 | Academy schedule · S23 | Date, grouping, context, time zone and Back. |
| `W/players` | 7 | Academy operator · S16, S18 | Directory, search, duplicate check and save. |
| `W/players/[player]` | 7 | Authorized operator · S17 | Scoped profile and return to filtered list. |
| `W/players/[player]/card` | 7, 8 | Permitted card operator · S17, S28 | QR privacy, print preview and exact profile return. |
| `W/players/[player]/guardians` | 7 | Academy Owner · S19 | Relationship management in owner mode. |
| `W/staff` | 7 | Academy Owner · S20–S21 | Appointment, invitation, access and effective status. |
| `W/programs` | 8 | Academy planning · S22 | Filter and select the correct program. |
| `W/programs/[program]` | 8 | Academy planning · S22, S26 | Program scope, roster and detail. |
| `W/programs/[program]/plan` | 8 | Academy planning · S25 | Plan preview, conflicting dates and return. |
| `W/programs/[program]/publish` | 8 | Authorized publisher · S25 | Review affected sessions, confirm once and recheck downstream. |
| `W/programs/[program]/[day]` | 8 | Academy planning · S24 | Bound branch date and class context. |
| `W/programs/[program]/[day]/change` | 8 | Authorized planner · S25 | Preview, cancel or confirm a scoped change. |
| `W/attendance/[event]` | 8 | Owner or assigned Trainer · S28 | Roster, confirmation, recovery and history. |
| `W/attendance/corrections` | 8 | Scoped request or review · S29 | Event context, request and player deep links. |
| `W/attendance/scan` | 8 | Permitted scanner · S28 | Denied camera, duplicate read and supported manual fallback. |
| `W/attendance/settings` | 8 | Permitted settings operator | Effective rule, validation and unauthorized access. |
| `W/billing` | 9 | Academy family finance · S36–S41 | Payer, allocations, statement, adjustment and return. |
| `W/trainer-compensation` | 9 | Academy pay operator · S42–S44 | Coverage, earnings, approval and payout. |
| `W/development` | 9 | Authorized development actor · S31–S32 | Draft, review and publish within permitted scope. |
| `W/class-media/[event]` | 9 | Granted class media actor · S33 | Published class, private image, retry and return. |
| `W/gallery` | 9 | Granted viewer · S33 | Scoped search, reopen, withdrawal and revocation. |
| `W/support` | 9 | Permitted case participant · S35 | Thread, reply, resolve, reopen and denial. |
| `W/trainer` | 7, 10 | Trainer portal | Appointment context, permitted entry and role separation. |
| `W/trainer/home` | 10 | Trainer · S27 | Next assigned task and empty day. |
| `W/trainer/calendar` | 8, 10 | Trainer · S23 | Own authorized classes with preserved date. |
| `W/trainer/schedule` | 8, 10 | Trainer · S27 | Published assignment and change visibility. |
| `W/trainer/compensation` | 9, 10 | Trainer · S44 | Own approved statement and denied edits. |
| `W/guardian` | 7, 10 | Guardian portal | Verified links and actor context. |
| `W/guardian/home` | 10 | Guardian · S46 | Linked child, switch and next session. |
| `W/guardian/calendar` | 8, 10 | Guardian · S23, S46 | Authorized calendar and ended link. |
| `W/guardian/training` | 10 | Guardian · S46 | Scoped training and attendance detail. |
| `W/guardian/development` | 9, 10 | Guardian · S32, S46 | Published feedback only for the selected child. |
| `W/guardian/billing` | 9, 10 | Authorized payer · S38 | Verify distinct payer permission and period. |
| `/prepared-register` | 8, 10 | Prepared register · S28, S30 | Device binding, protected originals and reconnect. |
| `/prepared-workspace` | 10 | Prepared workspace · S30 | Coverage, freshness, scope change and safe cold start. |

## 2.2 Resolve actual scenarios

- Select a known synthetic fixture through the role's permitted projection. Obtain academy, player, program, event or invoice keys from the selected fixture. Confirm the parent-child link and valid branch date. Use fixture aliases in shared evidence. Never paste an invitation secret or raw session data.
- Treat `[locale]` as a supported language variant. Preserve reserved routes such as `plan`, `publish`, `scan` and `corrections` ahead of dynamic siblings. Follow actual links and record the final view. A landing page at an incorrect URL is a failed navigation case.
- Handle `service-setup` as a gated operator page. Its action may create short-lived diagnostic side effects. Check its flags and reachability by inspection or an isolated harness. Avoid sending a live diagnostic from the coverage scanner.
- Distinguish the protected `commercial` alias from `platform-plan`. Record redirect behavior separately from visual coverage. Distinguish the platform portfolio from an individual academy subscription, and Owner Guardian management from the Guardian portal.
- Include modes that never gain a new route. Examples are contextual stacks, command search, appearance preview, tab-overflow menus, notifications, confirmation, an open invoice, denied download, no matches and pending originals. Record how each is entered and dismissed.

## 2.3 Inventory the actions users can actually reach

Use a stable identity composed of role, screen, state, component region, action and object type. Keep the route template, alias and fixture as separate dimensions. The two buttons labelled “Save” on different forms cannot share a result. Use semantic control and region names in preference to layout position.

| Inventory | What to inspect | Required disposition |
| --- | --- | --- |
| Visible | Buttons, links, sort headers, chips, menus, chart drill-down, row actions, file input and keyboard shortcuts | Trigger, permission, enabled condition, intended effect and observed destination |
| Conditional | Disabled controls, responsive variants, role-specific commands, hidden selection tools | Named condition, source branch and case that could reveal it |
| Consequential | Save, approval, issue, publication, export, withdrawal, retirement or external integration | Risk, safe fixture, durable postcondition, audit and recovery contract |
| Source-only | Unmounted branch, generated copy, historical prototype or planned feature | Map to current item, duplicate, gated, superseded with decision, or unresolved |
| Service-only | API, background job, notification sender, callback | Owning workflow and evidence layer. No invented screen score. |

For each historical candidate store one disposition and evidence pointer, retaining its original ID. Bulk-match only when the identity and meaning are unambiguous. Review collisions and unmatched records individually. Report unresolved count, with examples and affected batches. A count of 2,030 source candidates does not mean 2,030 interactive controls.

## 2.4 Turn reachability into testable workflows

Construct one record per decision, with several variant or outcome rows where needed. Link the parent [working-day case](../../../06-delivery/academy-working-day-cases.csv), loading ID, [security family](../../../04-engineering/journey-security-matrix.csv) and AT requirements from the actual IMP row. Retain supported and deferred cases separately.

**Example, planning data only.** Academy Owner → S45 → invoice history → invoice detail. Use `IMP-J20-A01`, L13, SEC-J20, EX-23 and EX-30. Resolve an invoice belonging to the selected academy. Open a detail, compare the invoice reference and amount to the list, close, verify restored focus and scroll, then revisit after refresh. With an isolated denied fixture verify the same private fields remain absent. A read-only success cannot establish claim submission or settlement.

Derive further cases by changing one meaningful precondition at a time. Examples include empty history, one pending claim, failed secondary read, denied permission, changed version and an interrupted submit. Mark the source or service needed for each. Avoid a blind “click every button” crawler.

## 2.5 Reconcile counts and assign work

1. Keep separate counts of templates, final destinations, visual variants, workflows, action identities, role checks, critical states and uncovered candidates. Record a reason for every excluded or unsupported item. Give unavailable evidence its own count.
2. Count actual supported combinations rather than multiplying every route by eight. Redirects get navigation checks. Provider pages have a boundary check. A modal may require all variants even if its parent was tested. Keep attempted, passed, failed, blocked and unverified totals distinct.
3. Compare the current intended set with observed results by stable ID. Report both missing and unexpected results. Reconcile duplicates by run and revision. Keep prior failures linked to retests.
4. Assign the commercial group first, then shared shell, people, operations, specialist screens and role/device closure. Refresh discovery after route or capability changes. A new unclassified page reopens inventory coverage without invalidating unrelated results.

**Assignments.** Scripts enumerate and join. An economical worker can resolve a small family of labels and aliases. The coordinator confirms boundaries, destructive risk, ambiguous matches and coverage claims.

**Exit evidence.** No discovered page lacks a disposition. Every primary pilot action has a role, precondition, trigger, expected result, negative case, evidence method and return. Every unresolved item has a location and next check. The next client can choose the S45 implementation without rereading all historical candidates.

---

Previous · [1 · Original Apex references](01-reference.md)  /  Next · [3 · Shared components](03-components.md)
