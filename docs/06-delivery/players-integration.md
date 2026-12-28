# Players integration review · 28 December 2026

## Source and release boundary

The two preserved branches are `preservation/academy-main-20261228` at `3e0e90fa` and `preservation/players-20261228` at `3f878614`. Merge `287bb826` has both as parents. Use `integration/academy-players-20261228` for review. The standalone Players evidence at `b7b7d9b0` belongs to that separate branch. Never substitute it for the combined run.

The original local main checkout remains intact. Remote main was `894c43bc` at integration. Only the Owner promotes. Before promotion, reconcile the pending migration list against hosted history and rehearse recovery for the full candidate. The merged tree adds ten migration files relative to the Players snapshot. Passing the pinned manifest audit does not attest that the hosted schema contains them.

## Local verification

On the integrated application from `46084c22`, the production build and build receipt, typecheck, lint (10 warnings), 193 unit tests and six database audit cases passed. The connected runs use the repository's isolated Next fixture, Chromium, disposable PostgreSQL and synthetic roles. No real money or external identity was involved.

- From Home choose Players, then Player records. The roster remains the default. Full player record on the selected account opens that player's details. The richer directory is a second view. Keep its actions and access rules aligned with the roster.
- The Players run passed P1–P8, including duplicate review, lost responses, private data, photos, guardian invitation and visibility, QR, attendance, archive and return, session loss, keyboard navigation, English and Arabic, light and dark at 1440, 390 and 360 pixels.
- The program billing run created a program, enrolled a player, published 15 sessions, verified the attendance hold through partial payment and allowed Trainer attendance after settlement. It exercised payment recovery, renewal, freeze and resume, cancellation, returning players and Guardian renewal stop. Confirmed history was retained.
- The Owner shell now uses the device-aware sign-out control. Event registers use their dedicated responsive layout. The merged mobile shell previously left no visible first-row mark target at 390 pixels. The directory and payment paths preserve the current Owner application.
- Component checks for historical ledger, compensation, commercial, support and saved publication flows have narrower coverage than the current portal. Recheck the actual hosted routes with separate Owner, Guardian and Trainer accounts. Never count a component run as hosted acceptance.

## Execution order

1. Check the eight recorded browser suites and both generated inventories listed in the [independent audit](players-independent-audit.md). Regenerate through the underlying journeys after source changes.
2. Reconcile the exact candidate, backup and migration scope. Keep staging and production data separate.
3. After the Owner releases a staging candidate, record its deployed revision and exercise real sign-in, cross-academy isolation, payment proof and receipt, attendance, archive and return. Record device checks and Owner acceptance separately.

## Combined verification status · Hold promotion

Nine of the ten checks from the independent audit passed. The eight browser evidence checks passed together after regeneration (register download, workspace transport, offline dispatch, register key, Owner next step, Owner startup, additive attendance and normal attendance). The design execution validator passed after source inventory regeneration.

The remaining check is `node scripts/experience-review/build.mjs --check`. The existing package is stale. Local collection passed 21 of 22 browser journeys plus static entry. Platform commerce assigned the newly published version 3 with two program slots, then stopped at the legacy Issue invoice action. The fixture enables prepaid billing before that action, so that screen offers Manage prepaid term instead. This concerns the academy's platform subscription, separate from player fees. Keep the original review package until its replacement can be verified.

Next, split historical invoice coverage from the prepaid fixture at the migration boundary. Preserve the original catalog, quota, transfer, settlement, restriction, version retention and benefit assertions in both languages. Collect platform commerce again, regenerate any other changed inputs, rebuild the review package, run its standalone browser test and repeat the freshness check. Keep the release on hold until this passes.

Separate checks passed for current platform settlement and prepaid recovery (`node scripts/stabilization/test_p01.mjs` with and without `--prepaid`, English desktop). Prepaid recovery included proof upload, denial for unauthorized roles, retry, one persisted settlement, zero balance and restored registration. The platform navigation run passed six views and Back in English and Arabic at 1440 and 360 pixels, with locale workspace 404 responses observed in the fixture. These checks do not replace the complete commerce journey. Later version retention assertions after the legacy action remain unexecuted.
