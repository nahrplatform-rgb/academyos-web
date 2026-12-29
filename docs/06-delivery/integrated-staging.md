# Integrated Players staging database · 28 December 2026

**Applied and verified. Web promotion remains with the Owner.** All 13 migrations from `7e9c3e4b` are present on AcademyOS staging. Do not rerun apply. Main remains at `894c43bc`. The web alias remained at `b7b7d9b0` before and after the database change.

## Web candidate checks

[PR #37](https://github.com/nahrplatform-rgb/academyos-web/pull/37) remains under Owner control. Check the [latest revision](https://github.com/nahrplatform-rgb/academyos-web/pull/37/checks) after each push. Earlier runs stopped on the launch receipt and the EX02 fixture build.

- The connected Players run (`node scripts/working-day/test_players_local.mjs`, PostgreSQL 17) passed P1–P8 locally, including normal navigation, private data and role isolation, guardian links, QR attendance, archive and restore, and English and Arabic layouts. CI runs this separately with fictional accounts.
- EX02 uses six route adapters from `9b74c593` under `scripts/navigation/legacy` for components replaced by Apex. It still exercises Next routing, the current shared component implementations, and guarded return. It does not establish coverage of the replacement route handlers. The bilingual run passed all 12 chooser cases, including interrupted reads and retry focus, and preserved the selected session on locale change.
- The layout probe passed 20 cases with zero temporary scroll clamps. It checks removal of the temporary minimum height directly. A neighboring column can keep desktop height unchanged. Stacked mobile content must shrink.
- The 320 × 700 landing page now leaves room for chapter controls. The local end-to-end run passed all 18 tests. Attendance checks exercise keyboard return and retained focus during a held read. The mobile platform test can reopen a dismissed menu and retries only destination selection. The development attendance and bilingual commerce reruns passed.
- [Run 52414247095](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/52414247095) passed Players and navigation, then stopped on the phone ledger position. The probe now checks both endpoints in the rendered direction. Local English and Arabic billing, lost-response recovery and CSV export passed. The CI time limit is 60 minutes to accommodate the remaining connected suites. Require the latest full run before merge.
- After Owner promotion, match the deployed revision to the approved merge and perform the hosted checks below. Do not reapply the database migrations.

## Live database evidence

The [fresh encrypted backup](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/52405338246) completed before the write. The encrypted package matched the logged digest and both storage object checksums passed. The local PostgreSQL 17 restore passed membership isolation, changed-history rejection, rollback and the migration rehearsal. All 1,672 original rows in 144 tables matched in the rehearsal. Hosted storage recovery was not exercised.

The Owner authorized this database-only release. Main lacked the integrated workflow choice and a main merge can deploy web changes. The authenticated Supabase CLI targeted only `snpphkenmvmhpjstbeul` via a temporary link. The transaction used the repository manifest, baseline lock, migration SQL, ledger inserts and postconditions from the integrated runner. Additional checks compared original column values and counts across all existing academy tables and verified five enabled triggers before commit. No GitHub migration workflow ran.

[Independent live readback](integrated-staging-readback.json) matched all 13 version and name pairs and the expected 100-version digest. The 150 ordinary academy tables all have RLS enabled. The release checks passed for grants, signed billing routes, portfolio and calendar definitions, billing integration, triggers and absence of unexpected backfills. File hashes identify the verified inputs. The hosted ledger stores version and name with an empty statements array for these files. The web health endpoint returned process-only success.

## Remaining Owner steps

1. Review [PR #37](https://github.com/nahrplatform-rgb/academyos-web/pull/37) against main. Confirm Foundation and Vercel results on its latest commit. A preview does not establish which revision the staging alias serves. The separate database preparation branch is included in its history. Skip the earlier database installation and apply steps. Reconfirm live readback if staging changes.
2. Promote the web candidate under Owner control. Verify the alias and revision, then exercise signed-in Owner, Guardian and Trainer flows including attendance, payment, subscription changes, portfolio and calendar indicators. Record device and Owner acceptance separately.
3. If the web release regresses, restore the previous verified web deployment and preserve financial history. Evaluate database recovery separately in isolation before any hosted restore.

## Earlier preparation evidence

The [encrypted staging backup](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/52359673278) was verified at 18:38 UTC. The workflow checked the uploaded ciphertext by reading it back. Local recovery verified the downloaded artifact against the run log, decrypted it in a private temporary directory and checked the dump and both storage objects. PostgreSQL 17 restored the dump locally. Hosted storage restoration, bucket protection and production recovery were outside this rehearsal. The GitHub artifact expires after one day. Retain the independent backup and the separate Owner recovery key.

The restored ledger contained 87 versions through 20261226004048. Of the 27 migration files added since main, 14 correspond to 17 already recorded changes under different timestamps, including split Wave 1 billing and Wave 2 staff fixes. The restored function definitions matched the additional privacy, staff, facilities, program and demographic sources after normalizing formatting. The release checks the hosted statement digest for this range. Do not replay these aliases or run a blanket database push.

The [ordered manifest](../../scripts/staging/player_billing.json) includes 13 pending files. The two additions supply monthly price and due date on the platform overview and the Owner calendar missing-register indicator. Both restored functions lacked those changes. The original eleven cover bill generation, visibility, stabilization, reports, recovery, attendance and program billing. The transaction checks the version ledger, historical SQL and both original function bodies before writing. It verifies the resulting 100 versions, both updated function bodies, grants, RLS and billing integration before commit.

The [rehearsal record](integrated-restore.json) contains the checksums and counts. Altered SQL with unchanged version numbers was rejected. Forced failure rolled back the transaction. Replay preserved the original-column fingerprint of 1,672 rows in 144 tables. Six new tables brought the private RLS count to 150. Membership isolation passed. A repeat application failed the baseline guard. The readback check is idempotent. This is snapshot evidence. Live drift remains possible.
