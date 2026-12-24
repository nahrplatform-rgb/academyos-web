# S46 Guardian home comparison

## Matched references

- Original: November 30 Apex Signature `application.html`, Guardian Home, English desktop 1440×1000 and Arabic RTL phone 390×844. Source hash and browser conditions are in [original receipt](original/receipt.json).
- Current: local production Next route `apps/web/src/app/[locale]/workspace/[academy]/guardian/home/page.tsx`, current shared `ExperienceWorkspace` and pane presentation, the same viewports and Light/Dark themes. See [current receipt](current/receipt.json) and [connected workflow](current/workflow.log).
- Motion: normal preference (`no-preference`). Both captures were inspected at native scale. The original's synthetic preview controls and sample values are not treated as product behavior.

## Observation and decision

The original arranges a selected-family home around a schedule, progress and occupancy summaries, attention items and weekly activity. Its counts and percentages are prototype-only. The current authorized Guardian task is scoped to one active linked child. It shows that child's schedule, the next-session state, latest permitted attendance and published feedback, plus child selection. The connected fixture has a session that has already ended; “No upcoming published session” is the truthful current result. No unsupported aggregate, ranking, progress percentage or finance entitlement was added. A payer summary remains conditional on its separate grant.

Before the correction, the current desktop left a generic “Session details / Choose a session” panel open while no session was selected. At 1440px it narrowed the home content from about 1,165px to about 880px. The shared pane already had a supported collapsed-empty state, but only Owner Today used it. Extended that existing behavior to unselected Trainer and Guardian home screens. The selected session still opens contextual details; Escape closes them and returns focus to the same session. On phone the empty-context toggle is absent, selecting a session opens the focused detail dialog, and Escape returns to the trigger. No routes, data, permissions, writes or business rules changed.

The current main screen now uses the available desktop width and keeps the child selector, current schedule and three task cards together. The child selection remains visible on the phone. The original aggregate charts are a justified data/role adaptation; the empty permanent inspector was a discrepancy and is corrected.

## Replayed behavior

`test_family_development_day.mjs` passed 26 connected EN/AR checks on one isolated production Next build with a disposable PostgreSQL fixture and fictional Owner, Trainer, Guardian, linked child and sibling. The run covers:

- Guardian Home selected-child data, true no-upcoming state, recent attendance and published feedback; sibling switch and return clear stale child content.
- Session selection, desktop contextual detail, Escape/focus return, and the same focused phone-sheet round trip.
- Attendance and development details, Guardian navigation back to the same linked child, private staff-field exclusion, ungranted/sibling 403s, changed publication, correction and link-ending recovery.
- The connected Trainer assignment, 18-player attendance, lost committed response and same-operation recovery. Existing 390px/360px EN/AR layout checks continue to pass.
- English desktop and Arabic RTL phone, Light/Dark, normal motion and no observed page errors.

The focused harness briefly failed on incorrect assumptions: it expected a completed event to appear as upcoming, expected a linked sibling to be absent from the authorized child picker, and initially used a mobile-inspector visibility assertion that did not match the phone dialog. Those assertions were corrected to match the real product behavior. A stale expected check count (24 vs 26 actual English/Arabic assertions) was corrected without changing product behavior. Preserved investigation logs are in `current/investigated-*.log`.

## Evidence and remaining gaps

- Original states: [`original/`](original/)
- Baseline before the empty-panel correction: [`before-empty-inspector/`](before-empty-inspector/)
- Final English desktop and Arabic RTL phone, Light/Dark, plus selected desktop and phone states: [`current/`](current/)
- [Current run receipt](current/receipt.json) records exact hashes, test inputs and environment.

This is self-review and local synthetic route evidence. It does not establish hosted identity/session behavior, Owner acceptance, human usability, installed-device results, the full S46 route/permission matrix or an upcoming/cancelled/moved event in the current route fixture. S46 stays open. The earlier S27/S28 screen findings were re-exercised by the same connected run after the shared pane change; their original separate evidence remains linked in the checkpoint.
