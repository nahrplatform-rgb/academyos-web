# Phase 8 — The academy day

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Milestone B.** Demonstrate one connected academy day. A player is identified, enrolled where eligible, a session is planned and published, the right Trainer sees it, attendance is recorded once and an approved correction reaches only the permitted views. Preserve a normal desktop day and the important Arabic phone path.

**Contracts.** D07–D09, MP-B01/B03/B04, EX-07/18/19. Read the [working-day acceptance](../../../06-delivery/academy-working-day-acceptance.md), [scheduling reference](../../pysa-scheduling-reference-review.md), [Trainer schedule](../../../06-delivery/i3d-trainer-schedule-design-contract.md), [session-change rules](../../../06-delivery/i3e-session-changes-decisions.md), [online register](../../../06-delivery/i4a-online-attendance-design-contract.md), [corrections](../../../06-delivery/i4c-attendance-correction-design-contract.md) and [QR](../../../06-delivery/i4d-qr-attendance-design-contract.md) as applicable. Later accepted policies prevail.

## 8.0 Prepare the day

Use an isolated fixture with two branches or resource lanes, permitted sports, one assigned Trainer, a different eligible substitute, an unassigned session, two overlapping sessions and a changed or cancelled class. Include a multi-day plan, the existing 40-date planning case and 18-player register case. Use verified active appointments and safe relationship grants. Freeze a known test clock and record the branch IANA zone. Test a date close to midnight and a daylight transition where the actual branch zone observes one.

Map the complete state journey before edits. Detect which data comes from current server authority, which is a prepared snapshot and what is a user draft. Keep publication, attendance, coverage, payment and family visibility separate.

## 8.1 Today and attention tasks

**Find** `experience-workspace.tsx`, `owner-navigation.ts` and `lib/owner-session-navigation.ts`. Start with WD-01–04, WD-07–09, WD-23 and WD-68–71.

1. Prioritize the current academy day, next session and time-sensitive work. Show real open items, permission, time range and freshness. Let the user understand why a task needs attention. Keep routine completed work secondary.
2. Select a metric or task. Verify the number and definition agree with the records it opens. Route directly to the right date, event, player or review with no unrelated directory prerequisite. A partial result must disclose its scope.
3. Return using keyboard and pointer. Preserve the original position and refresh only the affected item. Hold or fail a secondary read. Keep the rest of the day's useful information stable, unless authority is denied.
4. Check an empty day, overdue task, multiple branches, change of day while the page remains visible, timezone differences and a revoked role. Zero tasks and unknown tasks need different messaging.

## 8.2 Scheduling Studio

**Contracts.** S23–S25, IMP-J09-A01, IMP-J10-A01 and IMP-J11-A02, L04/L07 and SEC-J09–J11. Compare Application `calendar`, `weekGrid`, `monthGrid`, `timeline` and `briefing`. Confirm actual projections before displaying any measure.

| Area | Implementation target | Observable case |
| --- | --- | --- |
| Date and grouping | Keep time period separate from resource grouping. Make current date, branch and filters explicit. | Select week, filter by supported Trainer or sport, then change period. Retain compatible filters. |
| Day and week | Position by actual start and duration. Use stable time scale, useful labels, readable overlaps and lane identity. | Sessions with the same start but different resources remain distinguishable. A short event still opens accessible details. |
| Month | Reveal density, exceptions and selection. Selecting a day should expose its context where the reference does. | Select a day, inspect its agenda, explicitly open day view, then restore the month and selection. |
| Timeline | Preserve resource name while scrolling and a meaningful reference point when zooming. | Scroll to a later time, zoom and open a session. Check the correct resource and return position. |
| Briefing | Show counts, hours, workload, capacity or exceptions only when supported by defined numerator, denominator, scope and period. | Drill to the exact matching sessions. Missing assignment or incomplete duration cannot become an invented metric. |
| Agenda and phone | Prioritize a readable agenda, date movement, session status and a reachable detail sheet. | Long Arabic titles and keyboard or touch navigation preserve selected day and session. |
| Conflict | Explain the actual overlap, cancellation, missing assignment or branch issue through text and visual cues. | A signal opens the related records. Drag or preview cannot silently publish. |

Use the actual query limits and paging contract. Test a partial range, missing month, full period, schedule changed by another actor and an obsolete query that finishes last. Distinguish stale local coverage from an authoritative empty calendar.

## 8.3 Program planning and publication

Inspect `program-workspace.tsx`, `program-planning-workspace.tsx`, `date-planning-workspace.tsx`, `publication-workspace.tsx`, `session-change-workspace.tsx` and `change-preview-screen.tsx`. Use WD-09 and WD-26 and the published schedule fixtures.

1. **Program identity.** Select branch, sport, zone, date range and the actual supported schedule fields. Test a boundary date, invalid order, different weekday times and existing program. Keep the program identity visible through all steps.
2. **Dates.** Generate or select the intended dates using current logic. Compare the exact list with the expected local dates. Identify exceptions without re-entering valid rows. Keep a clear summary of the number of affected dates and classes.
3. **Roster and resources.** Choose eligible players and assigned staff. Inspect capacity, inactive membership, duplicate enrollment, substitute, overlapping resource and unassigned cases. Keep blocked and advisory conflicts consistent with the existing service.
4. **Draft and review.** Save a permitted draft. Reopen it and verify unpublished data stays out of the Trainer and family views. Show exactly which dates and records will change. Cancel with no publication. Verify the dirty guard on Back.
5. **Publish.** Commit one authorized synthetic publication. Verify the durable published version, eligible audience, downstream schedule and link back to the intended program. Preserve original recovery on timeout. Do not send external notifications.
6. **Move, change or cancel.** Preview old and proposed values, impact, reason and existing authority. Verify the previous schedule no longer presents an active duplicate. Keep the required history. A calendar change cannot silently create a financial adjustment.
7. **Concurrent changes.** Hold a preview and change an input in an independent fixture. Submitting the old version should follow the contract's stale or conflict flow. Verify the user can review current information and recover safely.

## 8.4 Attendance in Focus

**Contracts.** IMP-J12-A01, S28, L08, SEC-J12. Use WD-10–16, WD-28 and WD-71. Inspect `attendance-workspace.tsx`, `lib/attendance.ts` and the applicable register boundary. Preserve the existing approved windows and prerequisites.

- Start from Today, Calendar and the assigned Trainer path. Confirm event, local time, branch, program, roster and current eligibility before any marks are editable. An unauthorized account cannot open attendance by guessing an ID.
- Test the 18-player roster with a long name and similar names. Preserve stable identity through search or sort. Choose Present or Absent explicitly. Unmarked must stay distinct from Absent. Counts must reconcile to the right population, including a filtered list.
- Review the submitted set. Verify the exact changed records, missing-mark policy, reasons if required, cancel, focus and return. A duplicate submit must not create another record.
- On a permitted commit inspect original ID handling, durable result, visible confirmation, audit or history and related Today or Calendar state. A slow history read should not lock a usable register.
- Exercise the cases below on the actual operation or controlled equivalent. Keep any environment-specific gap visible.

| Trigger | Expected result and recovery |
| --- | --- |
| Failure before acceptance | No stored change. Keep unconfirmed input and supported retry. |
| Commit succeeds, reply disappears | Maintain uncertain status until the same original resolves. No replacement write. |
| Receipt confirmed, following read fails | Preserve success. Retry only the read. |
| Another authorized actor updates the event | Show the actual conflict and current version without silently overriding either review. |
| Tab switch, language change or close while dirty | Apply the supported guard and preserve the draft or explicitly discard it. |
| Expired sign-in versus lost permission | Distinguish reauthentication from confirmed denial. Preserve protected originals and mask private data. |
| Prepared offline path | Follow Phase 10 for local confirmation, authorized queue, restart and reconnection. Never claim server confirmation until observed. |

## 8.5 QR, correction and staff boundaries

1. **QR cards and scanner.** Open the authorized player card, inspect print layout without sharing credentials and test eligible scan, duplicate, revoked or replaced card, unknown player and multiple eligible sessions. If a choice is required, show enough context to choose safely. Test permission denial, camera interruption, supported fallback and return. A decoded image alone does not prove a real device camera or a persisted mark.
2. **Settings.** Inspect existing recording-window controls and effective scope. Verify a correctable invalid entry and a denied actor. Do not change policy to make a scenario easier to pass.
3. **Corrections.** Use S29 and IMP-J13-A01, SEC-J13. Check the separate request, eligible reviewer and Owner direct-correction contracts. Exercise reason required, cancel, rejection, acceptance, duplicate, superseded version and exact history. A request requiring different-account review cannot be approved through the requester's identity.
4. **Deep links.** Exercise supported event, event plus player, and event plus request paths. A request without event and conflicting player/request parameters must follow the actual refusal path. Preserve entry context on return and avoid disclosing existence to a denied user.
5. **Trainer arrival.** Keep authorized staff arrival separate from player attendance and verified completed coverage. Recheck the authoritative assignment and effective terms in Phase 9. No automatic payout from a scan.

## 8.6 Evidence, repair and milestone B

Test entry points include `scripts/experience-projections/test_operations_calendar.mjs`, the UI, API and boundary checks in `scripts/programs/`, `planning/`, `program-planning/`, `publication/`, `session-changes/`, `attendance/`, `qr-attendance/` and `corrections/`, plus `scripts/working-day/test_owner_next.mjs`, `test_normal_attendance.mjs` and `test_additive_attendance.mjs`. Inspect prerequisites and the verification workflow. Serialize shared disposable database resources. Verify the real changed handlers and preserve the existing negative cases.

**Work split.** Automate date, identity, count, request and result comparisons. An economical worker may review repeated labels or apply established record patterns. The lead owns scheduling semantics, concurrent operations, publication, correction policy and protected recovery.

**Show the Owner** one trace from player to scheduled class, Trainer view and corrected attendance. Include the densest Calendar view, Arabic mobile register, one recovery example and one denial. Identify any unresolved platform or privacy dependency. Group repeated visual issues by component.

**Exit.** Published facts agree across authorized roles, no duplicate or unintended operation exists, unmarked and unresolved states are honest, and the normal return path is preserved. Recheck every affected view after a shared fix. Carry open device or policy cases to the exact responsible chapter without claiming completion.

---

Previous · [7 · People, staff and setup](07-people.md)  /  Next · [9 · Finance and specialist workflows](09-domains.md)
