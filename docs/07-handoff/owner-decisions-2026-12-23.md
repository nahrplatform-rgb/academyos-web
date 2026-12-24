# Owner architectural, UX and closure decisions — 23 December 2026

Recorded from explicit Owner approvals on 23 December 2026 to eliminate execution traps, prevent repetitive verification deadlocks and keep portal-first UI/UX delivery moving cleanly into EX-26.

## 1. Single-row mobile bottom navigation across all roles

- Phones (`<768px`) must render **only one clean single-row bottom navigation bar** (`<=64px` plus safe-area inset) in `.workspace-dock`.
- Permanently move mobile workspace utilities out of the bottom dock across **all roles** (`owner`, `manager`, `trainer`, `guardian`, `platform`, `workspace`):
  - Keep quick actions (`Search`, `Theme`, `Account` where present) reachable in the compact top mobile toolbar (`.window-toolbar`) and/or top bar without duplicating controls.
  - Keep workspace tools (`Language EN/ع`, `Connection status`, `Appearance Studio`, `Layout reset`, `Workspace switcher`) cleanly accessible inside the `"More"` / `"Menu"` `.workspace-drawer`.
- Desktop (`>=1280px`) retains `.workspace-utilities` in the bottom of the dark carbon sidebar.
- Update legacy shell tests (`scripts/navigation/apex_shell.mjs` and `scripts/workspace-layout/test_ui.mjs`) so automated checks enforce the single-row phone dock rather than requiring utilities inside `.workspace-dock` on mobile.

## 2. Real component recomposition, field-density and global toast coalescing

- **Toast coalescing (`apps/web/src/components/ui/toast.tsx`):** Coalesce duplicate active notifications with identical tone and message in `ToastProvider` (refreshing the auto-dismiss timer rather than stacking up to four identical banners over mobile controls).
- **High-density field Attendance (`apps/web/src/components/attendance-workspace.tsx`):** Compact session metadata, status counters and filter controls above the roster so **5–7 player rows** are visible on standard phone viewports (`360×844` / `390×844`) with accessible `44–48px` touch targets, while preserving 100% of original-operation (`op`) save, review and lost-reply reconciliation guarantees.
- **Players directory and inspector (`apps/web/src/components/people-workspace.tsx`):** Replace the wrapped 2×2 `Profile / Participation / Finance / Actions` grid with a clean single-row horizontal segmented tab bar, streamline inspector header actions and keep directory rows scannable and dense.
- **CSS hygiene:** Keep shared layout and surface tokens structured cleanly instead of accumulating fragile one-off selector overrides.

## 3. S23 Calendar operational exceptions rule

S23 · Owner authorized · Calendar displays read-only derived operational exception indicators (missing register and draft or unpublished sessions) for authorized Academy Owner and scoped Manager views and links directly to the authoritative session, attendance register or program workflow without silently mutating saved attendance or trainer compensation; audit remains on the underlying domain actions.

If full calendar-wide exception rollups beyond the loaded period are postponed to general EX reporting/readiness (`EX-26` / `EX-28`), the following explicit carry-over authorization also applies so Phase 11.8 never deadlocks transition to `EX-26`:

S23 · Owner deferred to EX · Calendar-wide cross-period exception rollups beyond the loaded schedule projection carry forward visibly into the immutable acceptance record and EX-26/EX-28 without blocking the verified Apex → EX-26 implementation handoff.

## 4. Guardian training and progress visibility grant (`C2 / C4`)

- During the Academy Owner **Players & Guardian relationships** workflow (Step 3 of `UIUX-REFINEMENT.md`), expose an explicit per-child Guardian capability toggle/action for **Training schedule, attendance & published progress visibility** (kept strictly separate from **Payer / billing authority**) so real customer onboarding works end-to-end through the UI without relying on test-only `owner_db.py` seeding.

## 5. Platform Owner `S06 / S07 / S10` scope boundary

- Lock Platform Owner's Apex scope to the **6 real commercial and admission workspaces** (`Business overview`, `Academies & Admission`, `Selected Academy Billing`, `Payment Review`, `Product Catalog`, `Demos & Commercial Audit`) backed by authoritative database projections.
- Park live infrastructure health, background-job queues and provider-cost telemetry under **`EX-28` (`MP-B13 — Whole release readiness and operating proof`)** rather than rendering placeholder widgets or stalling Apex closure.

## 6. Scoped closure packets and local-only Git safety checkpoints

- **Scoped reconciliation packets (`scripts/apex/closure.py`):** Journey/portal packets may bind either to `product_sha256` or to explicit `scope_files` + `scope_sha256` (verified against current on-disk hashes of those scoped files, plus unified `build_sha256` at `11.8`), preventing unrelated portal CSS/JSX polish from invalidating already-verified portal packets.
- **Local Git safety commits:** At verified milestones, create clean **local-only Git commits** of intentional source, migration, script and documentation files (excluding untracked binary capture `.png`/`.webm` artifacts via `.git/info/exclude` while leaving Phase-0 protected `.gitignore` and `package.json` hashes untouched), then immediately sync `Base HEAD` in `docs/07-handoff/apex-current-checkpoint.md`. **Never** `git push` to `main` or trigger staging auto-deploy/migrations without explicit Owner release instruction.
