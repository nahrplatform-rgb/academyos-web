# Players local verification & independent audit

The local branch `codex/players-module-local-20261229` builds on billing candidate `dea986a7` (including DB tip `51b48306` with 11 checksum-pinned migrations in `scripts/staging/player_billing.json`), application checkpoint `891a036a`, documentation checkpoint `2c14d2bf` (`docs/06-delivery/players-completion.md`, preserved byte-identical), and the prior AI's commit `50d48809`. It exercises the routed `PeopleWorkspace`, `PlayerPrivateDetails`, `PlayerNameCorrection`, `PlayerLifecycle`, `GuardianWorkspace`, `QrWorkspace`, and `OwnerBillingApp`. Separate unpublished Owner redesign files (`OwnerPlayersApp.tsx`) sitting dirty in `/Users/moamenghareeb/AcademyOS` remain outside this release candidate.

**Current status — hold promotion.** See the [independent audit](players-independent-audit.md) for the open repository checks and updated evidence. The following results describe the earlier handoff.

## Historical report at 9d8c6c3a

P1–P8 independently audited, defects fixed, and verified locally on disposable PostgreSQL 17 + real Next.js production build + multi-role Chromium sessions. Hosted staging sign-in, external Guardian invitation email delivery, physical camera QR scanning, installed-device offline checks, pre-`main` global CI fingerprint receipt refreshes, and formal Owner acceptance/promotion remain separate gates.

## Staging trial flags enabled locally (release defaults unchanged)

The isolated local Next.js fixture (`scripts/working-day/owner_fixture.mjs`) enables these staging trial flags solely inside the disposable test bundle:

- `APP_ENV=staging`
- `PLAYER_PRIVATE_PROFILE_TRIAL=true`
- `PLAYER_PROFILE_LIFECYCLE_TRIAL=true`
- `PLAYER_NAME_CORRECTION_TRIAL=true`
- `GUARDIAN_STAGING_RECIPIENTS=guardian-invitee@example.invalid` (synthetic allowlisted recipient; local in-memory delivery fixture, zero external emails sent)

## How to use the profile

Select a player from the directory. `Participation` opens academy `Programs` and `Calendar` for roster and schedule review (academy-wide links, not a player-specific schedule). `Finance` opens the selected active player's unified billing sidebar (`OwnerBillingApp`) and routes `/billing?player=<id>` to Direct Player Ledger for self-pay players or Family Ledger when a family account applies. Restore archived players from `Actions` before opening billing. `Actions` also opens `Guardian appointments` (including explicit per-child visibility grants separate from payer authority) and `Player QR card`, both with direct `Back to player profile` return links.

## Independent P1–P8 Verification Matrix (`2026-12-28`)

| Checkpoint | Original requirement (`2c14d2bf`) | Prior AI (`50d48809`) claim | Independent result & actual implementation | DB persistence | Negative control | Remaining gap / hosted gate | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Directory, pagination (>25), search, alternate name, duplicate review, discard, invalid email, registration & lost-response reconcile | PASSED LOCAL | Passed via normal `/players` nav, 22 seeded pagination rows (27 total >25), Arabic alternate-name search, duplicate review + discard, invalid email rejected, `Fictional River` created once, lost-response `create` reconciled once via `Check original save` | `academy.players` + idempotent `academy.people_operations` receipt (`i2_register_v2`) | `user_other_owner` denied `403` on `/api/people` `list` | Hosted Clerk sign-in & production scale | **VERIFIED** |
| P2 | Profile, extended private details, masked National ID, member ID lookup, search-during-read, unsaved guard, concurrent edit `409`, lost-response reconcile, rapid switch & name correction | PASSED LOCAL | Fixed `isBlocked` so directory search typing works during initial private fetch. Both `MEM-RIVER-01` (existing) and generated `academy_member_number` lookups passed; emergency pair & `422` validation alert passed; National ID masked until reveal; unsaved guard preserved draft; second Owner session triggered `409` + reload; lost-response save reconciled; rapid player switch never leaked private data; `Fictional River` → `Fictional Delta` persisted | `academy.player_private_details` (`i2_save_private_profile_v2`) & `academy.players` (`i2_correct_player_names_v1`) | `user_guardian`, `user_guardian_invitee`, `user_trainer` denied `403` on `extendedPrivateProfile` & `saveExtendedPrivateProfile` | Hosted two-Owner concurrency check | **VERIFIED** |
| P3 | Photo empty state, size/format validation, PNG→JPEG normalization, replace, concurrent `409`, lost-response reconcile, remove & access denial | PASSED LOCAL | Fixed concurrent `409` photo conflict to show explicit bilingual `photo_conflict` alert instead of generic error. Verified empty state, >512 KB blocked, corrupt file `422`, PNG→JPEG upload + reload, second-Owner `409` conflict alert, lost-response replace + reconcile, remove + reload empty state, and re-upload surviving P6 archive/restore | `academy.player_private_photos` (`i2_save_private_photo_v1`, JPEG magic bytes & `expected_version`) | `user_guardian` & `user_trainer` denied `403` on `privatePhoto` & `savePrivatePhoto` | Hosted staging storage check | **VERIFIED** |
| P4 | Guardian invitation lifecycle (expiry, revoke, duplicate, wrong recipient, acceptance), multi-child isolation, separate visibility grant & payer authority, end link | PASSED LOCAL | **Defect found & fixed:** `g3_set_visibility_v1` (migration `20261224093000_guardian_visibility_grants.sql`) was not wired in `onboarding-gateway.ts`, `guardians.ts`, or `GuardianWorkspace`. Wired end-to-end with review/confirm card & `Manage visibility`. Verified unapproved recipient `403`, expiry, revoke, duplicate `409`, wrong recipient denied, intended acceptance, multi-child isolation, visibility off→on grant (separate from payer), and end link revoking `/guardian` + `/guardian/training` | `academy.guardian_invitations`, `academy.guardian_links`, `academy.guardian_training_access`, `academy.development_access` | Unapproved `403`, wrong recipient denied, duplicate `409`, `guardian-training` empty before grant & after `End link` | Real email delivery via hosted provider (`HOSTED VERIFICATION REQUIRED`) | **VERIFIED** |
| P5 | QR card lifecycle (issue, replace, revoke), Trainer scan attendance, `training_hold`, duplicate scan prevention, unassigned denial & Guardian attendance visibility | PASSED LOCAL | **Defect found & fixed:** `qr-workspace.tsx` left scanner stuck in `"Outcome unknown"` on `409 training_hold` (`PB001`). Added `'training_hold'` deterministic rejection + bilingual hold alert. Verified real UI program → schedule → publish → unpaid `409 training_hold` alert (no `Outcome unknown`) → paid scan `Present` → duplicate `Already recorded` → replace (old `card_unavailable`, new works) → revoke (`card_unavailable`, history intact) → Guardian sees `Fictional Delta` `Present` on `/guardian/training` | `academy.qr_card_heads`, `academy.qr_cards`, `academy.attendance_marks`, `academy.attendance_history` | `409 training_hold`, old & revoked `card_unavailable`, `user_other_trainer` & Guardian denied `403` on `/api/qr` | Physical device camera QR scan (`HOSTED / DEVICE VERIFICATION REQUIRED`) | **VERIFIED** |
| P6 | Commitment-protected archive, cancel & restore same player with full history, billing sidebar, self-pay deep link, returning player & zero duplicate charges | PASSED LOCAL | **Defect found & fixed:** `OwnerBillingApp.tsx` `/billing?player=<id>` did not compute `isFamilyAccount` to select Direct Player Ledger for self-pay players. Verified future commitment blocks archive (`commitments: true`); ended sessions allow cancel-then-archive, hidden from active, visible in archived, billing blocked; restore keeps exact `player_id`, member #, school, masked National ID, photo bytes, 2 attendance marks, and EGP 400 + EGP 600 receipts; `/billing?player=<longPlayerId>` opens Direct Player Ledger; returning player & lifecycle billing passed in `test_program_billing.mjs` | `academy.players.archived_at`, `academy.player_subscriptions`, `academy.billing_entries`, `academy.player_direct_entries` | Future-event archive refused; archived player billing blocked; full billing isolation verified | Hosted staging two-Owner billing check | **VERIFIED** |
| P7 | Participation navigation (`Programs` / `Calendar`), offline attendance & recovery, `401` session expiration recovery | PASSED LOCAL | Verified `Open programs` & `Open calendar` links, `401` session expiry masks rows and recovers on `Try again`, lost-response registration reconciles once, and `test_normal_attendance.mjs` passed all 28 offline/recovery/normal-route scenarios | Idempotent `academy.people_operations` & offline register original receipts | `401` masked rows; `403` cleared views; lost reply never duplicated writes | Installed PWA / physical-device offline storage & reconnect | **VERIFIED** |
| P8 | UI/UX, EN & AR RTL, Light & Dark themes, `1440px`/`390px`/`360px`, long-name overflow, keyboard nav & zero page errors | PASSED LOCAL | Verified `ArrowRight`/`End`/`Home` tab keyboard nav, Light & Dark themes in Arabic RTL at `1440×900`, `390×844`, `360×844` with zero horizontal overflow, long-name player (`Fictional Long-Name Academy Player For Overflow Verification`) at `360px` with zero overflow, `Back to players` mobile return, and zero `pageerror` events | N/A (UI/UX layer) | Accessible `role="alert"` on invalid/conflict/hold/denied states; zero uncaught exceptions | Formal Owner visual & UX acceptance on staging | **VERIFIED** |

## Defects & gaps discovered during independent audit (`2026-12-28`)

### Fixed by this independent audit (in addition to `50d48809`'s valid fixes)

1. **HIGH — QR scanner stuck in `"Outcome unknown"` on unpaid program bill (`apps/web/src/components/qr-workspace.tsx`)**:
   - **Cause:** Deterministic `409 training_hold` rejection from `PB001` (`academy.program_checkin()`) was missing from `commit()`'s deterministic rejection list, leaving `pending` locked instead of calling `forget()` and showing a clear hold message.
   - **Fix:** Added `'training_hold'` to the deterministic rejection array and added bilingual `labels.training_hold` (`"Training is on hold until the player’s program bill is paid."` / `"التدريب معلّق حتى سداد فاتورة برنامج اللاعب."`).
   - **Verification:** Reproduced and verified in `scripts/working-day/test_players_local.mjs` — unpaid scan returns `409`, renders `role="alert"` with `"Training is on hold until the player’s program bill is paid."` and `Retry`, with zero `"Outcome unknown"`.
2. **HIGH — Guardian per-child visibility grant (`g3_set_visibility_v1`) not wired in API or UI (`apps/web/src/lib/onboarding-gateway.ts`, `apps/web/src/lib/guardians.ts`, `apps/web/src/components/guardian-workspace.tsx`)**:
   - **Cause:** Migration `20261224093000_guardian_visibility_grants.sql` was present in the DB and staging manifest (`player_billing.json`), and required by Owner decision `2026-12-23` §4, but was unrouted in the gateway, `guardians.ts`, and `GuardianWorkspace`.
   - **Fix:** Registered `g3_set_visibility_v1` in `onboarding-gateway.ts`, added `case 'set-visibility'` with strict boolean/field validation in `guardians.ts`, and added `Manage visibility` + review/confirmation card inside `GuardianWorkspace` (preserving existing table layout and keeping payer authority separate).
   - **Verification:** `scripts/guardians/test_api.mjs` (`budgetFailures: 33`, `invalidBodies: 4`, `setVisibilityRouting: true`), `scripts/guardians/test_ui.mjs` (40 held-save cases, 0 gaps), and end-to-end grant + Guardian `Present` view + revoke in `test_players_local.mjs`.
3. **MEDIUM — Search typing dropped during initial private read & generic `409` photo conflict (`apps/web/src/components/player-private-details.tsx`)**:
   - **Cause:** `isBlocked()` blocked directory search during the initial read-only private fetch (`!loadingInitialDetails.current` omitted), and concurrent photo conflicts (`409 conflict`) showed generic `"Could not complete the request."`.
   - **Fix:** Updated `isBlocked` to allow directory search during initial read-only fetch while keeping write guards intact, and added `'photo_conflict'` notice state with explicit bilingual alert (`"The profile photo changed elsewhere. Load the current photo and try again."`).
   - **Verification:** Verified both in `scripts/working-day/test_players_local.mjs` (P2 search-during-read & P3 two-Owner `409` photo conflict).
4. **MEDIUM — `/billing?player=<id>` deep link ignored self-pay ledger selection (`apps/web/src/components/owner/OwnerBillingApp.tsx`)**:
   - **Cause:** Navigating to `/billing?player=<id>` via the Players `Finance` shortcut did not compute `isFamilyAccount` or call `setLedgerView(...)` before `openPlayer(player)`, opening self-pay players on Family Ledger.
   - **Fix:** Derived `isFamilyAccount` in the `initialPlayer` effect and called `setLedgerView(isFamilyAccount ? 'family' : 'direct')`.
   - **Verification:** Verified in `scripts/working-day/test_players_local.mjs` P8 (`/billing?player=<longPlayerId>` opens `Direct Player Ledger`).
5. **HIGH — Connected test integrity gaps (`scripts/working-day/test_players_local.mjs`, `scripts/working-day/owner_db.py`, `scripts/people/test_players_db_audit.py`)**:
   - **Cause:** `50d48809`'s `test_players_local.mjs` bypassed UI program creation/enrollment/publication via `qr_live_session`, ended `Fictional Delta`'s Guardian link before P5/P6, never billed `Fictional Delta` or verified Guardian attendance visibility, and archived an empty player.
   - **Fix:** Rewrote `test_players_local.mjs` to exercise the full connected Golden Path on one traceable synthetic player (`Fictional River` → `Fictional Delta`) with deterministic future dates (`2027-08-05` / `2027-08-06`), UI program creation/planning/publication, unpaid `training_hold`, Guardian proof, Owner approval & receipt, QR replace/revoke, Guardian `Present` visibility, commitment-protected archive/restore, DB snapshot verification, end-link revocation, self-pay deep link, Light/Dark EN/AR RTL at `1440px`/`390px`/`360px`, and long-name overflow. Added `scripts/people/test_players_db_audit.py` (6 disposable PG17 & upgrade-rehearsal tests).

### Preserved valid fixes from `50d48809`

- `422 invalid` validation alert and empty-state photo copy (`player-private-details.tsx`).
- Direct `Back to player profile` link on `/players/[player]/guardians` (`guardian-workspace.tsx`).
- Removed extra server redirect on QR card mobile Back (`qr-workspace.tsx`).
- Local fixture support (`x-academyos-photo-upload`, `422 invalid` status mapping, `dispatchedGuardians`, mounted `/guardian-invitation`, `/guardian`, `/attendance/scan`).

## Database & migration assessment

- **Zero new SQL migrations required.**
- All 11 migrations pinned in `scripts/staging/player_billing.json` match the exact SHA-256 digests from the staging backup rehearsal candidate (`51b48306`).
- Independent clean-install & representative upgrade rehearsal (`scripts/people/test_players_db_audit.py`): **6/6 tests passed**, verifying player/private/photo/Guardian/QR/attendance/billing history preservation, `PB001` `training_hold`, `g3_set_visibility_v1` ACL & isolation, cross-academy denial, and revoked-link access loss.
- **Note on `academy.a10_protect()`:** Confirmed active during verification — `owner_db.py`'s test-only `retime_live_event` helper was blocked from modifying post-attendance timestamps until wrapped in a transaction with `set local session_replication_role='replica'`.

## Fresh verification results (final candidate, Node `v24.14.0` + PostgreSQL `17.11`)

- **Database boundary & backup suites (serial, disposable PostgreSQL 17):**
  - `python3 scripts/people/test_players_db_audit.py` — **6/6 passed** (17.87s)
  - `python3 scripts/people/test_boundary.py` — **29/29 passed** (26 + 1 + 1 + 1)
  - `python3 scripts/guardians/test_boundary.py` — **34/34 passed**
  - `python3 scripts/qr-attendance/test_boundary.py` — **9/9 passed**
  - `WORKSPACE_TRANSFER_EVIDENCE_DIR=/tmp/academyos-wt-verify python3 scripts/workspace-download/test_boundary.py` — **24/24 passed**
  - `scripts/backups` unittest suite (with `requirements.txt` venv) — **15/15 passed** (system Python lacked `botocore`, venv cleaned up afterward)
- **API route suites (real handlers + gateway, synthetic providers):**
  - `node scripts/people/test_api.mjs` — **passed** (`budgetFailures: 39`, `photoNormalizationAndRefusal: true`)
  - `node scripts/guardians/test_api.mjs` — **passed** (`budgetFailures: 33`, `invalidBodies: 4`, `setVisibilityRouting: true`)
  - `node scripts/guardians/test_delivery.mjs` — **passed** (8 cases)
  - `node scripts/qr-attendance/test_api.mjs` — **passed** (`budgetFailures: 24`, `invalidBodies: 3`)
  - `node scripts/qr-attendance/test_decode.mjs` — **passed** (50 synthetic frames)
  - `node scripts/guardian-training/test_api.mjs` — **passed** (`budgetFailures: 9`, `invalidBodies: 3`)
- **Component browser suites (real React production bundles, synthetic HTTP transport):**
  - `node scripts/people/test_ui.mjs` — **passed** (0 errors, 48 scoped requests)
  - `node scripts/guardians/test_ui.mjs` — **passed** (40 held-save cases, 0 gaps, 0 errors)
  - `node scripts/qr-attendance/test_ui.mjs` — **passed** (48 follow-up + 15 React cases, 0 gaps)
  - `node scripts/guardian-training/test_ui.mjs` — **passed**
  - `node scripts/people/registration_focus.mjs` — **passed**
- **Connected local application suites (real Next.js routes + API handlers + signed disposable PG17):**
  - `node scripts/working-day/test_players_local.mjs` — **passed** (P1–P8 end-to-end, exit code `0`)
  - `node scripts/working-day/test_normal_attendance.mjs` — **passed** (28/28 scenarios)
  - `node scripts/working-day/test_program_billing.mjs` — **passed** (all billing, hold, proof, receipt, freeze, cancel, return & Arabic phone checks)
  - `node scripts/working-day/test_family_billing_day.mjs` — **passed** (6/6 EN/AR workflows)
- **Static, unit, build & register checks:**
  - `npm run typecheck` — **passed**
  - `npm run lint` — **passed**
  - `npm test` — **172/172 unit tests passed** (`fail 0`)
  - `npm run build` (Node `v24.14.0`) — **passed**
  - `node scripts/verification/web-build.mjs --check` — **passed** (`sourceHash: 5f9a4b034127b665e3987243ccb6b64793c8ff7af4c5af4edeebbd120d6b22f3`, `artifactHash: cc87eb5d87b2d5efa0060fb966c3602b2fc3602a212f38769364523253022c5db`)
  - `python3 scripts/design/validate_implementation_register.py` — **passed** (68 screen IDs, 30 stable action groups, 180 preserved requirements)
  - `git diff --exit-code 2c14d2bf -- docs/06-delivery/players-completion.md` — **passed** (byte-identical)
  - `git diff --check` — **passed**

## Pre-`main` integration note (global CI fingerprint receipts)

Ten whole-repo source-fingerprint `--check` receipts referenced in `.github/workflows/verify.yml` (`academy-source-inventory.json`, `experience-review/build.mjs --check`, `register-download`, `workspace-download`, `offline-register`, `working-day/test_owner_next.mjs --check`, `register-key`, `working-day/test_owner_startup.mjs --check`, `working-day/test_normal_attendance.mjs --check`, `working-day/test_additive_attendance.mjs --check`) were already unrefreshed on `dea986a7` and are intentionally NOT regenerated inside this scoped Players branch to avoid 25 MB global capture/bundle conflicts with `main`. Regenerate them once on the integration branch before merging to `main`.

## Remaining hosted, physical-device & Owner acceptance

- Pre-`main` refresh of whole-repo CI fingerprint receipts listed above.
- Owner-controlled application of the 11 pinned migrations (`51b48306` / `scripts/staging/player_billing.json`) via guarded CI workflow after fresh encrypted backup restore check, followed by web rollout of this candidate.
- Real Clerk sign-in / session refresh on staging with matching trial flags (`PLAYER_PRIVATE_PROFILE_TRIAL`, `PLAYER_PROFILE_LIFECYCLE_TRIAL`, `PLAYER_NAME_CORRECTION_TRIAL`, `GUARDIAN_STAGING_RECIPIENTS`).
- Real external Guardian invitation email delivery via configured provider to an authorized staging recipient.
- Physical mobile camera QR scanning (manual fallback verified locally).
- Installed PWA / physical-device offline storage & reconnect verification.
- Separate Owner decision on later integration of unpublished `OwnerPlayersApp.tsx` redesign sitting dirty in `/Users/moamenghareeb/AcademyOS`.
- Formal Owner acceptance and production promotion (exclusively Owner-owned).
