# Players integration review · 28 December 2026

## Source and release boundary

The two preserved branches are `preservation/academy-main-20261228` at `3e0e90fa` and `preservation/players-20261228` at `3f878614`. Merge `287bb826` has both as parents. Use `integration/academy-players-20261228` for review. The standalone Players evidence at `b7b7d9b0` belongs to that separate branch. Never substitute it for the combined run.

The [staging plan](integrated-staging.md) supersedes the billing-only release. The database preparation branch at `bf1f1980` is included in the integrated history. It contains no web changes. Both trees produced identical local restore and migration results on encrypted backup run `52359673278`. The 19 backup and release checks and six database audit cases passed. The baseline came from the restored snapshot. Live preflight, readback and promotion remain with the Owner.

## Local verification

On the integrated application from `46084c22`, the production build and build receipt, typecheck, lint (10 warnings), 193 unit tests and six database audit cases passed. The connected runs use the repository's isolated Next fixture, Chromium, disposable PostgreSQL and synthetic roles. No real money or external identity was involved.

- From Home choose Players, then Player records. The roster remains the default. Full player record on the selected account opens that player's details. The richer directory is a second view. Keep its actions and access rules aligned with the roster.
- The Players run passed P1–P8, including duplicate review, lost responses, private data, photos, guardian invitation and visibility, QR, attendance, archive and return, session loss, keyboard navigation, English and Arabic, light and dark at 1440, 390 and 360 pixels.
- The program billing run created a program, enrolled a player, published 15 sessions, verified the attendance hold through partial payment and allowed Trainer attendance after settlement. It exercised payment recovery, renewal, freeze and resume, cancellation, returning players and Guardian renewal stop. Confirmed history was retained.
- The Owner shell now uses the device-aware sign-out control. Event registers use their dedicated responsive layout. The merged mobile shell previously left no visible first-row mark target at 390 pixels. The directory and payment paths preserve the current Owner application.
- Component checks for historical ledger, compensation, commercial, support and saved publication flows have narrower coverage than the current portal. Recheck the actual hosted routes with separate Owner, Guardian and Trainer accounts. Never count a component run as hosted acceptance.

## Local verification closure

All ten checks passed on the integrated tree. The ten comprise the design execution validator, the application review freshness check and the eight browser checks below. The refreshed commerce run and fixture are in `4bba04dd`. The streaming builder, review and maps are in `6e19bbe5`.

Regression verification passed for 193 unit cases, six Players database cases, P1–P8, program billing, current P01 settlement and P01 prepaid recovery. The first Players rerun timed out while locating Alex after a reconciled private save. The test now searches explicitly before checking that the school field stays private between players. The full rerun passed. The production build receipt was rechecked against unchanged application sources.

The eight stored browser checks passed together for register download, workspace transport, offline dispatch, register key, Owner next step, Owner startup, additive attendance and normal attendance. The four Owner and attendance journeys were regenerated after the shared fixture changed.

The application review now covers the original invoice period and the transition to prepaid billing. In the isolated database, settle historical invoices and verify plan versions 1 and 2, quotas and benefits before applying prepaid migrations. Recheck the accepted terms after catalog changes. The run covered four admission or existing academy cases and three prepaid cases including payment proofs, recovery, settlement, invoice history and private PDFs. English and Arabic layouts were checked at 1440, 1280, 390 and 360 pixels.

The historical commerce component uses its original workspace navigation in this test. Pairing it with the current Owner shell caused overflow at 390 pixels. This pairing is absent from the shipped routes. The historical test cannot certify the replacement portal. The separate P01 runs exercise current settlement and prepaid recovery. Hosted sign-in, real payments and installed device acceptance remain separate.

The [offline review](../../design/app-experience-review/AcademyOS-experience-review.html) uses the combined captures from the integrated application. The builder now reads one record at a time because the 624 MiB commerce file exceeds the JavaScript single-string limit. The standalone browser test and freshness check passed with 3,786 frames, 4,369 transitions and zero recorded capture gaps. The package covers recorded states only.

## Execution order

1. Retain the local evidence with the integration branch. Recollect affected journeys whenever their input hashes change.
2. Follow the [database-first release order](integrated-staging.md#owner-execution-order). Confirm the backup and live plan before apply. Require readback before integrating the web changes into main.
3. On the Owner-promoted staging candidate verify sign-in, cross-academy isolation, payment proof and receipt, attendance, archive and return with separate Owner, Guardian and Trainer accounts. Record the deployed revision, device checks and Owner acceptance independently.
