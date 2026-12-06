# EX-30 Commercial & Business Operations — Staging Closeout Receipt (6 December 2026)

## Scope & Decision Summary

- **Workstream:** `EX-30` (`MP-B15`, Commercial & Business Operations)
- **Active branch / base:** `codex/ex30-commercial` → `main` (`https://github.com/nahrplatform-rgb/academyos-web`)
- **Staging target:** `https://staging.academy.nahr.dev` (`academy-os2/academyos-web`, Supabase project `snpphkenmvmhpjstbeul`, PostgreSQL ledger through `20261217120000`)
- **Owner policy direction (6 December 2026):** **Hold Paymob Egypt & Whop International** in active UI/rollout for now while completing the non-provider AcademyOS Commercial Vision end-to-end on Manual Prepaid billing, finance/credits/refunds/retention/export, bilingual Resend emails, verified-email demo conversion, and daily lifecycle cron automation.

## Delivered Pull Requests & Hosted Migrations (All Passed Foundation CI 60/60)

| PR | Focus | Foundation CI | Hosted Staging Migrations Applied |
|---|---|---|---|
| **#18** | Phase 0 safety/hygiene (`proxy.ts` locale fence, dead file removal), Phase 2 credits/refunds/finance/retention/export, Phase 3 Resend + verified demo conversion, Phases 4–5 Paymob/Whop backend adapters | Run `46707582072` (60/60) | Prepared `20261212120000`–`20261214120000` |
| **#19** | Staging-compatible migration hardening (`platform_dunning_events` conditional RLS, schema-aware settlement constraint), backup-restore rehearsal | Run `46764924996` (60/60) | Applied `20261212120000`, `20261213120000`, `20261214120000` (`46770025960` plan / `46770184124` apply) |
| **#20** | E2E wiring (`x30_build_export_payload_v1`, `x30_set_catalog_provider_ids_v1`, `x30_service_ingest_webhook_v1`, `x30_run_commercial_lifecycle_cron_v1`), Finance/Audit/Retention UI, mounted `DemoConversionFlow`, daily cron schedule | Run `46774430174` (60/60) | Applied `20261215120000` (`46779108862` plan / `46779225675` apply) |
| **#21** | Whop checkout adapter updated from retired API v2 to `/api/v1/checkout_configurations` (`variant_id`), verified live against Whop Sandbox (`ch_AaLUIZDuhSPW5Fz`) | Run `46992619922` (60/60) | — |
| **#22** | Whop `ws_` literal UTF-8 Standard Webhooks signature fix & v1 nested object parsing; verified live webhook DB settlement (`settlementId: cdb718a2-a24b-43c9-859e-2c82308d2863`) | Run `47000288449` (60/60) | — |
| **#23** | Put Paymob & Whop on hold in `#commercial-online-providers`, removed dead `academy-owner-commercial-workspace.tsx`, added daily cron bilingual billing reminders (`x30_list_due_reminders_v1`, `x30_record_notification_v1`, `invoice_due` EN/AR template), refreshed living `experience-review` bundle (`2,601` frames, `0` gaps) | Run `47594634554` (60/60) | Applied `20261216120000` (`47596649093` plan / `47596717086` apply) |
| **#24** | Fixed `x30_build_export_payload_v1` schema alignment (`guardian_links.state`, `attendance_marks` composite columns, `academy.training_programs`, `class_media_items.reserved_at`) caught during live Staging export download check; added 8-scope PG17 assertion in `prepaid_cases.py` | Run `47597240154` (60/60) | Applied `20261217120000` (`47599971359` plan / `47600035717` apply) |

## Live Hosted Staging Verification Summary (`https://staging.academy.nahr.dev`)

- **Platform Owner (`Hieu` Chrome profile, EN `ltr` & AR `rtl` `/platform/commerce`):**
  - `#commercial-finance`: verified live totals (`Net MRR 3000.00`, `Invoiced 3100.00`, `Confirmed cash 3100.00`, `Applied to invoices 3100.00`, `Unapplied credit 0.00`, `Refunded 0.00`, `Unpaid outstanding 0.00`, `Financial retention 7 years`).
  - `#commercial-audit`: verified 21 live events including `platform_commerce.owner_request_export`, `platform_commerce.webhook_whop`, `platform_commerce.catalog_set_provider_ids`, `platform_prepaid.replay`.
  - `#commercial-retention` verified on academy detail; zero console errors.
- **Academy Owner (`Nahr` Chrome profile, EN `ltr` & AR `rtl` `/workspace/51c45bed-2267-4420-9e66-9e2c4f112ba1/platform-plan`):**
  - `#commercial-online-providers`: displays EN & AR hold notice for Paymob Egypt and Whop International while keeping Manual Prepaid active (no active Whop checkout button).
  - `#commercial-export-retention`: `owner_request_export` returned HTTP `200` (queued ID `06cdae4f-f676-4292-acb8-01e197729855`), and `owner_download_export` after migration `20261217120000` returned HTTP `200` (`1,866` bytes, `Content-Disposition: attachment; filename="academy-export-06cdae4f-f676-4292-acb8-01e197729855.json"`) with all 8 scopes (`attendance`, `billing`, `guardians`, `media_manifest`, `notes`, `players`, `schedules`, `staff`).
- **Daily Lifecycle Cron (`GET /api/cron/commercial-lifecycle`):**
  - Unauthenticated request rejected with HTTP `401`.
  - Authenticated request with `CRON_SECRET` returned HTTP `200` with `heldDemos`, `deletedDemos`, `purgedProofs`, `expiredExports`, `advancedRetention`, `remindersChecked`, `remindersSent`, and `remindersSkipped`.

## Held, Deferred & Remaining Separate Acceptance

- **Held per Owner (6 December 2026):** **Paymob Egypt** (Test Mode 30-day plan `13464` & Live MIGS MOTO support request) and **Whop International** (Sandbox `plan_614L7i48nBngy` / webhook `hook_7auBBo3MJ3mlG` & Live checkout/webhooks) are held in UI; backend adapters (`apps/web/src/lib/payments/*`), webhook route (`/api/platform-commerce-webhook`), and encrypted local/Vercel Staging secrets remain intact for future activation.
- **Explicitly Deferred Scope:** Phase 1c offline commercial entitlements (sequenced after app-wide UI/UX pass), Platform Owner impersonation (§21), automated dunning retries (`retrial_days` unset under D-010), Free-tier API/bandwidth throttling (§18), and regional pricing admin UI (§4).
- **Separate Remaining Acceptances:** Formal Owner working acceptance of EX-30 staging journeys, independent external security review (deferred per Owner Staging Policy), and Owner-only Production promotion remain separate from this synthetic Staging technical checkpoint.
