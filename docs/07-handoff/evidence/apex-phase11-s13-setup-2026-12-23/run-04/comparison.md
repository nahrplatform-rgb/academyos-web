# S13 setup checklist comparison

## Matched references

The November 30 interactive Apex `application.html` was opened at S13, English, light theme and 1440×900. Its Academy administration view presents a single broad checklist with five rows for academy identity, time and working hours, branch configuration, sport/program setup, and staff invitation/permissions. The labels `Example complete` and `Review` are illustrative. The reference explicitly says the sample is read-only, so none of those values or actions can be treated as current AcademyOS data.

The December 22 S13 contract asks for persisted ordered steps, current academy identity, separate required areas, resumable progress, partial-save recovery, and Academy Owner control. It prohibits inferring new Manager authority or automatically creating unapproved branches/sports. Current behavior was traced to `apps/web/src/components/onboarding-workspace.tsx` before changing the presentation.

- [November 30 reference render, English desktop](../run-03/original-nov30-s13-en-1440.png)
- [Current saved setup, English desktop](setup-checklist-en-1440.png)
- [Current saved setup, Arabic RTL phone](setup-checklist-ar-360.png)
- [Current branch/timezone draft, English desktop](setup-branch-en-1440.png)
- [Current branch/timezone draft, Arabic RTL phone](setup-branch-ar-360.png)

The first two images share a 1440×900 viewport and light theme. The current application has a persisted synthetic setup state. The November image is a read-only illustrative default, so its status values are not compared as product data.

## Observed difference and correction

The current screen carries out actual branch/timezone and bilingual sport writes, a persisted completion step, a saved-value summary and an academy-context panel. That adds task detail missing from the static five-row reference. The current value summary and stepper initially repeated the same long values, and the step name/status text ran together at desktop width. An earlier render also showed inline branch/timezone field labels touching their inputs.

The existing progress stepper now gives each step a clear label and short persisted-state status. It leaves exact branch, IANA timezone and sport values in the saved setup summary. Branch/timezone and sport forms use a stacked one-column label/control layout. This preserves the real save boundaries, role scope, saved summary, conflict behavior, pending-operation reconciliation, and return flow. No business rule, permission or server projection changed.

The focused Node 24.14.0 component run passed the English and Arabic setup paths at 360px and 1440px. It asserts that every progress status sits below its step name, field labels sit above their controls, and fields remain inside the form. It also replayed synthetic save, interrupted-response reconciliation, conflict and reload behavior. See [current-source evidence](current-source-evidence.json) and the [latest focused Node 24 component receipt](../../apex-phase11-s15-branches-2026-12-23/run-01/component-receipt.json), which reran the S13 assertions after the screenshot-capture input changed.

## Remaining gaps

S13 remains open. This is local component and synthetic-transport evidence, not hosted signed-in/RLS, installed-device, independent human or Owner acceptance. The two focused S13 widths and default harness theme do not cover the entire required screen/state denominator. Full route parity, all branch references and timezone/DST boundaries, screen-reader behavior, and the authorized downstream settings remain open. S14 and S15 are separate rows and have not been closed by this S13 repair.
