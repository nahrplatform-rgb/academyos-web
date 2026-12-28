# Player billing staging release · historical evidence

**Superseded.** Use the [integrated staging plan](integrated-staging.md) for the 13-file release. The 11-file rehearsal below describes the earlier billing-only candidate.

Prepared locally against main `894c43bc`. That deployment returned 404 for /api/billing-desk. Hosted migrations, web promotion and signed-in acceptance remain open. The Owner controls both releases.

## Rehearsal evidence

The [encrypted staging backup](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/52182295278) passed independent storage download and ciphertext verification. SHA-256 was `bbf0d187df3b4e0630bfd66365b2c6379c6d46c085ddfcccdf47d477ac777beb`. Two object checksums passed. Hosted storage restoration remains untested.

The [read-only staging plan](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/52182381223) and restored baseline agreed on 87 versions through 20261226004048. A disposable PostgreSQL 17 restore passed membership isolation, forced transaction rollback, all 11 migrations, schema and grant checks, attendance trigger checks and rejection of repeat application. All 1,672 original rows across 144 tables matched on original columns. Both fingerprints were `50ee6414823b841bce4ee693918b98d6b88d5c03b7f11e4c03d55d914da9abc5`. Six additional tables brought the RLS count to 150. The last migration removes public and anonymous execution of b21_bulk_renew_due_v1 while retaining authenticated access and internal checks.

## Browser acceptance

Local candidate checks passed lint, typecheck, build and build verification, 172 tests and 15 backup tests. English and Arabic browser fixtures opened the account from Family billing, submitted Guardian proof and posted an Owner receipt for EGP 100. Recovery and CSV assertions used a separate legacy fixture. The candidate retains staging navigation and omits the redesigned Players shortcut.

Use separate verified Owner, linked Guardian payer and assigned Trainer sessions with a synthetic player and test proof only. Create and finalize a program, enroll the player, publish sessions and preview the charge. Open the sidebar from Family billing without a direct link. Confirm Record payment stays open across refresh and settlement. Check Trainer holds before payment, while proof is pending and after partial approval. Settle the remainder and verify one receipt per payment, Guardian history and persisted Trainer attendance. Renew once, freeze and resume, cancel, then re-enroll the returning player. Check dates, preserved history, duplicate prevention and role isolation after reload. Record evidence before acceptance.

## Subscription reliability review

The earlier database branch ended at `51b48306`. The pending subscription recovery and program billing migrations and their checksums changed before deployment. That manifest matched all 11 files in the restored backup rehearsal. If the older version has already been applied elsewhere, stop and prepare a forward migration for that environment.

An identical assignment retry returns the original result. A distinct request for an overlapping active or frozen pack of the same plan is rejected. Renewal and plan changes cannot reset an unexpired pack with unused sessions before its due date. The sidebar explains this in English and Arabic. Assignment, freeze defaults and renewal eligibility use the academy date returned on the latest refresh. Refresh a drawer left open across midnight. A stale change cannot reactivate a cancelled or frozen term. To return after cancellation, assign a fresh term and check the previous term in history.

During hosted acceptance, open the player from two Owner sessions. Cancel in one, then attempt to change the old term in the other. Reload both and verify the old term remains cancelled. Assign a new pack once and verify a single new charge, unchanged earlier receipts and the correct remaining session count. Confirm renewal becomes available after exhaustion. Check the academy date at the end of a dated pack.

The isolated release browser test passed in both languages with signed database requests for exact retries, separate duplicate assignments, unused pack renewal and change rejection, cancellation, stale change rejection and a fresh return with one additional charge. These extra requests run through the billing API. The three-role browser journey now also runs in this release checkout.


## Earlier local three-role acceptance

The tested web source is `06f857bb` with database preparation `51b48306`. All 11 migration hashes matched. Test and documentation changes leave the web application and migrations unchanged.

Run these in order from this checkout using Node 24.14 and PostgreSQL 17. Each test starts its own disposable database on port 55441. Wait for the first to exit before starting the second.

```sh
node scripts/working-day/test_program_billing.mjs
node scripts/working-day/test_family_billing_day.mjs
```

The first test uses the candidate components, API handlers and signed database requests with synthetic Owner, Guardian and Trainer identities in separate browser contexts. The fixture supplies Trainer and capacity defaults, auxiliary program data and session timing. It substitutes local authentication and page wrappers. The full journey runs in English with Arabic phone checks. The second test covers family billing in English and Arabic.

- Owner created and finalized a program, enrolled the same player on 15 dates and published them. The test checked the assigned Trainer roster on each date. Accounts opened from the list without player links, including after delayed loading, repeated refreshes and a failed balance read.
- The Trainer could not mark attendance before payment, while proof was pending or after approval of EGP 500 against EGP 1,250. After the Owner recorded EGP 750, Present survived reload. The Guardian statement had zero due and zero unapplied. Both restricted roles were denied Owner desk access.
- Monthly renewal, invalid freeze dates, freeze, resume, dismissed and confirmed cancellation, and a same-player return passed. The old term stayed cancelled, posted entries matched and exactly one new EGP 320 charge appeared. Guardian stop-renewal preserved the current term. Self-pay, skipped months, proof rejection and approval, attendance extras and operation replay also passed.

Local acceptance is complete for this billing journey. Hosted authentication, database readback, deployed routing, the two-session stale form check and final Owner acceptance remain open. No real payment was made.
