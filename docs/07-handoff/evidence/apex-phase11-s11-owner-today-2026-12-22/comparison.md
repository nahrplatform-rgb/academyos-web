# S11 Owner Today comparison · 22 December 2026

## Matched visual review

| State | Reference/current | View |
| --- | --- | --- |
| Original Apex | November 30 interactive Owner Today, unselected home | 1440×1000, English, Light |
| Current app | Owner Today, no selected session, next-session preview visible | 1440×1000, English, Light |
| Current app | Owner Today, no selected session, RTL | 390×844, Arabic, Light |

The original focuses on a greeting and three summary cards: six sessions / 112 scheduled places, 50% register progress, and 81% occupancy. Below are the day schedule and exceptions, then weekly rhythm, sports activity and collections. The selected-state original capture is kept separately and is not used as the home comparison.

The current app focuses on **Academy operations**, date and immediate actions. It shows synthetic current projection values (55 sessions today, two registers needing marks, four unfinished programs, three feedback items and one publication preparation) and a separate preview of the next published session. Its class occupancy and scheduled-place metrics are unavailable in the authorized projection and render as unknown. They are not converted to zero, nor filled with the original prototype's fictional amounts. The current fixture values are not a business-data comparison with the original.

The current desktop layout gives the schedule and attention list most of the usable width and reserves a right-side preview. The lower preview area is sparse, but its next-session action remains clear. This comparison does not establish that every summary, attention category or lower panel in the reference has a matching authorized current projection. No new metrics, roles, navigation or actions were added.

## Interaction and correction

The current actual-component test starts from a cleared selection and confirms that no session row is selected. The preview heading now says **Next published session**, matching the content and existing “Show session details” action. Before the correction, the same unselected preview was incorrectly titled “Session details.” The change is label-only.

The fresh rendered component run passed `experience-projections`; the complete 22-group collection also passed after the shared component changed. EN desktop and AR RTL phone screenshots are linked below. The connected local synthetic Owner Today → Attendance replay passed its 29-case route suite and source check. The runtime cases include entry to the exact task, return with context, authority loss, local storage failure, lost reply and original-operation recovery. This is local test evidence using disposable PostgreSQL, local Next/Chromium and fictional provider identity.

## Evidence

- [Original unselected Owner Today, EN 1440×1000](original-nov30-owner-today-en-1440x1000.png)
- [Original selected-session state, EN 1440×1000](original-nov30-owner-today-selected-en-1440x1000.png) — separate state, not the unselected comparison
- [Current unselected Owner Today, EN 1440×1000](current-owner-today-en-1440-unselected.png)
- [Current unselected Owner Today, AR RTL 390×844](current-owner-today-ar-390-unselected.png)
- [Current component test](../../../../scripts/experience-projections/test_ui.mjs)
- [Current connected route evidence](../ex07-normal-attendance/runtime.json)
- [Whole-app capture result](../../../../design/app-experience-review/captures/collection-result.json)

## Current-source retest · 23 December 2026

The component receipt above was later found to fingerprint the pre-edit `experience-workspace.tsx` and `globals.css`. Preserve it as historical evidence. A pinned Node 24.14.0 rerun exercised the current component and stylesheet, including the cleared Owner Today selection, selected session, calendar view, permission-denied/unavailable states, role homes, EN/AR, current supported widths and Light/Dark. The fresh capture remains synthetic component-adapter evidence, not authenticated Next-route proof.

- [Current-source Owner Today component receipt and hashes](../apex-phase11-s11-current-2026-12-23/receipt.json)
- [Current-source English desktop](../apex-phase11-s11-current-2026-12-23/owner-today-home-en-1440-unselected.png)
- [Current-source Arabic RTL phone](../apex-phase11-s11-current-2026-12-23/owner-today-home-ar-390-unselected.png)
- [Current-source calendar state](../apex-phase11-s11-current-2026-12-23/owner-calendar-en-1440.png)
- [Current connected Owner Today-to-Attendance receipt](../ex07-normal-attendance/runtime.json) — 29 checks passed and receipt freshness passed under Node 24.14.0.

## Remaining work

S11 remains open. Its full action/screen denominator is not mapped, broad variants are incomplete, and the original's scheduled-place, register-progress, occupancy, weekly, sports and collections figures do not have matching authorized projections in this view. Hosted identity, installed-device behavior, uncoached human use and Owner acceptance are unverified. This review is not proof of all eight reference journeys. Keep each claim bounded to its tested route and state.
