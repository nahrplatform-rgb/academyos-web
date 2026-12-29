# Academy Owner and Academy Manager

Use the existing [people](../phases/07-people.md), [operations](../phases/08-operations.md), [domain](../phases/09-domains.md) and [commercial](../phases/05-commercial.md) contracts. Paths below are relative to /[locale]/workspace/[academy]. Match actual source before changing routes. A page concept can be a view or section. Never infer a permission, approval threshold or fee from a design.

## Navigation and composition

Owner daily destinations are Today and Calendar. People groups Players, family relationships and Staff. Training groups Programs, Attendance and Development. Business groups Finance, Compensation and authorized Reports. Operations groups Inventory when delivered, Communications and Support. Management groups Academy settings and AcademyOS subscription. Contextualize media and documents on the relevant authorized record. Show a single current branch when only one is valid. Expose a switch when more are permitted. Do not hide scope on financial or bulk actions.

Desktop Today has date, authorized branch and quick create above summary figures. Place today's timeline in the broad column and actionable exceptions in the trailing column. Put history below. Phone Today starts with the next session or the most consequential interruption, then remaining agenda, attention and actions. Keep quick creation scoped to the visible context. Avoid duplicate dashboard and tasks pages.

## Owner screen recipes

| Screen and entry | First decision and layout | Required action, recovery and return |
| --- | --- | --- |
| A01 Today · home | Date and branch, scheduled sessions, expected players, permitted collection facts and unresolved count. Define whether repeat attendance is counted per event or person. | Open the right event, complete one allowed action, return to same day with updated state. A failed branch read must not produce an empty day. |
| A02 Attention · Today | Rank unresolved schedule, attendance, access, payment and capacity exceptions by impact and time. Each item links to one domain record. | Resolve at source, reconcile list and counts. A filter or dismissal cannot resolve an operational defect. |
| A03 Calendar · calendar | Date navigation, day/week/agenda where supported, program, resource and trainer filters. Inspector shows event, headcount and next allowed change. | Preserve date and scroll. Check conflicts before commit. Show recurrence scope and publication consequences. Keep S23 unresolved exceptions visible under existing policy. |
| A04 Players · players | Search by permitted identifiers, filter group and lifecycle, show result scope, stable rows and inspector. Keep Create adjacent to title. | Page, select, open profile and restore exact query. Test same names, no result and stale membership. Distinguish loaded subset from complete search. |
| A05 Player · players/[player] | Name, permitted identifier, active enrollment, next event, family links, attendance, progress, permitted finance, private documents and history by section. Card is a contextual identity action. | Open the relevant program or player card and return. Avoid unrelated medical or payer detail. Protect QR material. Test archived and out-of-branch access. |
| A06 Add or edit · Players | Identity first, required academy fields next, duplicate candidates before creation. Family link and enrollment are separate recoverable steps. | Save once and reopen the same record. Preserve valid fields on errors. Import preview when authorized separates invalid rows and collisions before any write. |
| A07 Family · players/[player]/guardians | Relationship, invitation, access state, child scope, training opt-in and payer grant are distinct facts. | Verify correct person and child before change. Revoke one relationship and retest sibling, payer and direct links. Never infer consent from acceptance. |
| A08 Programs · programs/[program] | Program identity and sport, season where supported, current roster, capacity, assignment, plan and schedule. | Open plan → review → publish through approved synthetic path. Invalid combinations preserve draft. Return from day change to same program and date. |
| A09 Groups and enrollment · Program | Roster, group, effective dates, eligibility, occupied places and remaining capacity. | Check duplicate enrollment, full capacity and concurrent change. Confirm the same published athlete on assigned roster. Waitlists and transfers require an existing contract. |
| A10 Session · programs/[program]/[day] | Event identity, location, trainer, publication, roster and next permitted operation. Handle multiple events on the same date explicitly. | Use the event ID for attendance. Show change impact. Correctly handle replacement, cancellation and existing attendance. Do not equate a day and a session. |
| A11 Attendance · attendance/[event] | Eligible register and totals. Expose corrections, scan and settings only by authority. | Review pending marks, ambiguous scan and correction history. Confirm the persisted total on reopen. Never auto-resolve an uncertain operation. |
| A12 Development · development | Select athlete and comparable template, period, trainer observation, draft, review and publication state. | Only approved publishable fields reach a permitted relationship. Withhold drafts, internal notes and incomparable trends. Test withdrawal. |
| A13 Finance · billing | Period, currency, invoiced, collected, allocated, outstanding and unapplied amounts. Link each total to its population. | Reconcile all pages. Distinguish missing data, credit and zero. Test another branch and unauthorized account. |
| A14 Family account · billing | Fee assignment → bill generation review → invoice lines → receipts → allocation → remaining balance. | Explain calculation. Test partial receipt, wrong bill, reversal and authorized refund history. Confirm the payer statement without leaking siblings. |
| A15 Compensation · trainer-compensation | Agreement version, applicable dates, actual coverage, effective rate, exclusions, adjustments, approval, settlement and statements. | Explain each rate and total from source sessions. Reconcile substitute and partial payout to own-statement view. Guard duplicate settlement. |
| A16 Staff · staff | Directory, capability, branch, assignments, invitation and access status. Separate employment record from account. | Check expired invite, role and branch changes, revocation, protected ownership and stale tabs. Pay details require separate authority. |
| A17 Subscription · platform-plan | Plan name, current price with currency, paid-through date, renewal method, next action and capacity. Group invoices, claim history, add-ons and billing profile below. | Preserve commercial redirect. Distinguish automatic renewal from manual coverage. At limit explain resolution. Never offer an invalid cancellation. |
| A18 Mobile Today | Branch and date above urgent action, chronological sessions, compact counts and More. No simultaneous empty inspector. | Open an event, switch language, return and recover after interruption. Check long Arabic program and facility names with keyboard visible. |

## Academy operations and settings

- Setup S13–S15. Show required setup as resumable steps. Academy profile, branch, sport, resources, operating rules and season follow the actual sport model. A football pitch is an example, not a universal required field. Protect historical program terms when defaults change.
- Media S33 and privacy S49. Enter through the class event or gallery. Confirm audience, purpose and current consent before display. Recheck access after withdrawal, including direct URLs, thumbnails and caches. No automatic family access to other children.
- Communications S65 and support S35. Preview the effective recipient set privately. Preserve failed delivery versus unread. Restrict ticket context and attachments to authorized viewers. No live sends.
- Reports S48 and privacy operations belong to EX-26. Preserve dimensions, totals, date scope, complete export, holds, request status and access recheck at download. Inventory S34 belongs to EX-27. Preserve branch, unit, movement identity, quantity, correction, concurrency, retry and audit. Do not infer accounting entries.

## Manager S12

Use the same components with server-authorized capabilities. This is a delegated operational view. Confirm actual actor and action links first. If unresolved, document the missing mapping and exercise independent Owner outcomes. Do not create a new grant.

| Surface | Adaptation and negative control |
| --- | --- |
| Today and Calendar | Start in assigned scope. Check branch restrictions on counts, filters, search and deep links. No leakage through All branches. |
| People and staff | Limit fields and edits to delegated responsibilities. Do not expose compensation or sensitive documents through inspector previews. |
| Training | Preserve actual assignment and publication rules. Verify attempts outside scope fail even with a bookmarked event. |
| Finance | Render only explicitly delegated operations. Separate view, record, approve, refund and export permissions. Never inherit ownership or subscription control. |
| Settings and access | Protect sole owner, grants and threshold decisions. Test removal while a form is open, zero scope and return to allowed landing. |

Use Owner and scoped Manager against the same synthetic records. Compare authorized fields, disabled reasons, server response and resulting audit. No new accountant, receptionist or branch administrator roles by implication.
