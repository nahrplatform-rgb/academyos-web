# Trainer attendance comparison · 23 December 2026

## Matched reference and current states

| Layer | State observed | Evidence |
| --- | --- | --- |
| November 30 original | Trainer role, English desktop 1440×1000 and Arabic RTL phone 390×844; Scheduling → active session → attendance details → back to selected session/week. The original has seven example sessions. | [Original receipt](original/receipt.json) and six captures under `original/` |
| Current app | Connected local production Next workflow, English and Arabic, desktop 1440×1000 plus phone 390×844 and 360×844. The phone has a populated 18-player synthetic roster. | [Current receipt](current/receipt.json), [workflow log](current/workflow.log), captures under `current/` |

## What matches and what differs

The original makes the active session easy to identify, opens attendance in context and returns to the same selected week. Desktop keeps the session calendar beside its inspector; the phone uses a bottom navigation bar and a focused session sheet. The current workflow retains that task order: Trainer Today → the assigned event → register → return to the same selected Trainer event. The captured current event is synthetic fixture data and is not asserted to match the original's sample dates or records.

The original register panel shows 0 of 28 demo marks and explicitly says that it is a subset with no live write or verified attendance evidence. The product register instead loads the authorized 18-player roster and uses real current handlers for Present, Absent and Unmarked, search/filter, review and save. It displays the recording window and branch timezone. Saved changes use the existing correction path. This is an intentional behavior-preserving adaptation: prototype data, simulator role controls and review commentary did not enter the customer surface.

## Replay result

`scripts/working-day/test_family_development_day.mjs` passed 22 connected English/Arabic checks on a local production Next build with disposable PostgreSQL and synthetic actors. The replay covered assigned-session entry, 18 roster rows including similar/long names, one selected mark, wrong-Trainer and Guardian denial, a committed write with a lost first response, reload and reconciliation using the same operation, the permitted Guardian result, correction/revocation and browser Back to the selected Trainer event. No page errors were observed by the run.

At 390×844 and 360×844, both locales had no horizontal overflow and the fixed action dock stayed visible. Three complete actionable rows fit at 390px; two fit at 360px. Current images include Light and Dark phone states, English and Arabic RTL, desktop and bottom-of-list positions. The test used normal motion (`no-preference`).

## Open evidence

This is local synthetic evidence. It does not verify a hosted signed-in identity, physical device behavior, uncoached Trainer usability, the complete row/variant denominator or Owner acceptance. S27 stays open. The fixture directly prepares a Guardian training link; the ordinary invitation does not grant that scope. S23's separate Owner deferral remains in force and is not changed by this comparison.

An initial capture had been taken before the assigned event appeared; a later phone attempt encountered the restored session dialog. The test was corrected to wait for the real occurrence and dismiss the restored dialog, then the complete run passed. Those were harness timing/state issues; no product defect was inferred from them.
