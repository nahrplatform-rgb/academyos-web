# Apex Signature UI/UX & Workflow Replacement Receipt (7 Waves)

**Date:** 2026-12-07
**Workspace / Branch:** `/Users/moamenghareeb/AcademyOS-apex-ui` (`codex/apex-signature-uiux` merged cleanly into `main`)
**Repository:** `nahrplatform-rgb/academyos-web`
**Staging URL:** `https://staging.academy.nahr.dev`

## Scope & Architecture

Replaced the legacy application UI across all public, auth/entry, Academy Owner, Trainer, Guardian, Platform Owner, offline prepared-device, billing, compensation, and commercial surfaces with the **Apex Signature** design system while preserving all existing database migrations, RLS boundaries, Clerk auth gates, idempotency/original-operation recovery contracts, and EN/AR RTL geometry invariants.

- **Pre-paint & Server-Synced Theme Architecture:** `apps/web/src/app/layout.tsx` (`preHydrationScript`), `apps/web/src/lib/apex-appearance.ts`, `apps/web/src/app/api/appearance/route.ts`, `apps/web/src/components/apex/apex-appearance-studio.tsx`, and Postgres table `20261218120000_apex_user_appearance_preferences.sql` (`sha256: dd64f0ce1cadf952627c58045f57156c57ceee1e310fdcf58ad5cf41a6296e0a`).
- **Clean-slate UI without fabricated business data:** All KPI strips, Bento heroes, occupancy rings, ledgers, and commercial metrics render strictly from loaded state/props with truthful unavailable/empty states.

## Merged Wave PRs & Staging Verification History

| Wave | PR | Head / Merge SHA | Foundation CI Run | Staging Deployment | Scope |
|---|---|---|---|---|---|
| Wave 1 | [#26](https://github.com/nahrplatform-rgb/academyos-web/pull/26) | merge `c86cc2f709be042547a2cfad9d3f47fb62b0be77` | `47674062113` (59/59, 26m12s) + DB migration `plan` `47676795077` / `apply` `47676880911` | `https://academyos-9x5i0so68-academy-os2.vercel.app` (Ready) | Tokens, Shell, Command Search, Appearance Studio (`user_appearance_preferences` DB persistence) |
| Wave 2 | [#27](https://github.com/nahrplatform-rgb/academyos-web/pull/27) | `bd7feef33eac5ea1818edfeb41909024b7524b11` / merge `48af5279c184802c870307eb3cb19be92e63ef7f` | `47686690098` (59/59, 25m26s) | `https://academyos-io6xaglv2-academy-os2.vercel.app` (`dpl_6puhdegRmE3TXQfthqLgX9W65RW6`, Ready 56s) | Cinematic Landing, Sign-In, Invitations, Service Setup, Workspace Chooser & Onboarding |
| Wave 3 | [#28](https://github.com/nahrplatform-rgb/academyos-web/pull/28) | `c2f66f52b1d5f4ed46555500fc213e58415550eb` / merge `bdb2c41cc5a8e9c8352aa83fb3c4090a788f2407` | `47693178393` (59/59, 25m31s) | `https://academyos-j11wc9zj2-academy-os2.vercel.app` (`dpl_6YELJxbsqLFTexNevEo3up52SgMN`, Ready 57s) | Today Bento Overview, Scheduling Studio (Week/Month/Inspector), Programs & Planning Studio |
| Wave 4 | [#29](https://github.com/nahrplatform-rgb/academyos-web/pull/29) | `90ff556573f3f463df91b3ac2751a2bbf161750e` / merge `a7a1e01a5adf2093d1f49c2ebf61a0cf5fc98f0b` | `47698986198` (59/59, 26m39s) | `https://academyos-6kmfy7c6u-academy-os2.vercel.app` (`dpl_F2Bp7nqqaDShYqBWjxjvbjS1nFL3`, Ready 47s) | People Directory, Guardians, Staff/Trainers, Attendance Register, QR Scanner/Print, Corrections, Guardian Training |
| Wave 5 | [#30](https://github.com/nahrplatform-rgb/academyos-web/pull/30) | `e05f45823a597bbf3457635c263bb61398900981` / merge `9eff898147c3a3cbc53fa8b1f6244aa602ed7787` | `47707565246` (59/59, 34m01s after transient flake rerun) | `https://academyos-jwwl468st-academy-os2.vercel.app` (`dpl_HtZ5fzQhNFFa3f5mmZSCkVoGuCez`, Ready 1m10s) | Development, Class Media & Gallery, Support Workbench, Device & Prepared Offline Surfaces |
| Wave 6 | [#31](https://github.com/nahrplatform-rgb/academyos-web/pull/31) | `57d8e86b1d3a70505bc7e64b37b08f1afbdf0d1c` / merge `82248c08fb625a1bcdadbc21d221bd0f867f1af8` | `47716053312` (59/59, 26m28s) | `https://academyos-r8ica3ukw-academy-os2.vercel.app` (`dpl_G7Q6Qs6NAUNg8nKLDWYHHZufUkHS`, Ready 59s) | Family Billing, Trainer Compensation, Platform Commercial, Subscription, Prepaid, MRR & Admission |
| Wave 7 | PR #32 | Current wave | Pending CI on PR #32 | Pending merge | Final polish (`.apex-tabs`, `.apex-frame-label`, `prefers-reduced-motion`, Apex 404 surface, full E2E live verification) |

## Explicit Boundaries Retained

- **Production Promotion:** Owner-only (not performed; only Staging updated).
- **Held Payments (`Paymob` / `Whop`):** Live payment integration remains intentionally held per Owner direction; existing synthetic/manual settlement boundaries are preserved cleanly.
- **Rollout Gates:** `/gallery` remains gated on Staging behind its EX-25 feature boundary; Staging operates on synthetic data only.
- **Sibling Worktrees Untouched:** `/Users/moamenghareeb/AcademyOS` and `/Users/moamenghareeb/AcademyOS-ex30` were never modified.
