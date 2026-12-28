# Players local verification

The local branch `codex/players-module-local-20261229` builds on billing candidate `dea986a7` and application checkpoint `891a036a` (documentation checkpoint `2c14d2bf`). It exercises the routed `PeopleWorkspace`, `PlayerPrivateDetails`, `PlayerNameCorrection`, `PlayerLifecycle`, `GuardianWorkspace`, and `QrWorkspace`. Separate unpublished Owner redesign files in the main checkout remain outside this candidate. No database schema migration, hosted migration, deployment, or promotion was performed.

**Status:** `PLAYERS MODULE — LOCAL COMPLETE` (P1–P8 locally verified on disposable PostgreSQL + isolated Next.js product routes + real Chromium; hosted staging sign-in, external invitation delivery, physical camera scanning, and formal Owner promotion remain separate gates).

## Staging trial flags enabled locally (release defaults unchanged)

The isolated local Next.js fixture (`scripts/working-day/owner_fixture.mjs`) enables these staging trial flags solely inside the disposable test bundle:

- `APP_ENV=staging`
- `PLAYER_PRIVATE_PROFILE_TRIAL=true`
- `PLAYER_PROFILE_LIFECYCLE_TRIAL=true`
- `PLAYER_NAME_CORRECTION_TRIAL=true`
- `GUARDIAN_STAGING_RECIPIENTS=guardian-invitee@example.invalid` (synthetic allowlisted recipient; local in-memory delivery fixture, zero external emails sent)

## How to use the profile

Select a player from the directory. `Participation` opens academy `Programs` and `Calendar` for roster and schedule review (these links are academy-wide, not a player-specific schedule). `Finance` opens the selected active player's unified billing sidebar (`OwnerBillingApp`). Restore archived players from `Actions` before opening billing. `Actions` also opens `Guardian appointments` and `Player QR card`, both with direct `Back to player profile` return links.

The initial read-only private-details fetch keeps profile tabs responsive so switching tabs immediately during loading works cleanly, while pending writes, unsaved edits, and discard confirmations retain their guards.

## P1–P8 Local Acceptance Matrix

| Checkpoint | Workflow | Actor | Starting screen | Expected result | Actual result (after reload) | Database persistence | Negative control | Evidence | Status | Remaining gap / blocker |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Directory, search, duplicate review & registration | Owner | `/en/workspace/<academy>/home` → `Players` nav | Search (1-char guidance, match, clear, empty), duplicate review, discard creates no row, invalid email rejected, valid synthetic registration persists once | One `Fictional River` record found in directory after reload; member ID lookup (`MEM-RIVER-01`) resolves player | Persisted in `academy.players` via `i2_register_v2` with idempotent op receipt | `user_other_owner` denied `403` on `/api/people` `list` | `scripts/working-day/test_players_local.mjs`, `scripts/people/test_boundary.py` (29), `test_api.mjs`, `test_ui.mjs` | PASSED LOCAL | Hosted Clerk sign-in & multi-page production scale check |
| P2 | Profile, extended private details, conflicts & name correction | Owner + Owner 2 | `/en/workspace/<academy>/players?player=<id>` | Tabs stay responsive during held initial private read; emergency pair + invalid phone (`422`) validated; National ID masked until revealed; unsaved guard works; stale second-Owner edit yields `409` + reload; lost-response save reconciles once; rapid player switch never leaks private fields; name correction persists | All extended fields and corrected name `Fictional Delta` persisted after reload; National ID concealed by default until `Reveal national ID` | Persisted in `academy.player_private_details` (`i2_save_private_profile_v2`) and `academy.players` (`i2_correct_player_names_v1`) with version checks | `user_guardian` & `user_trainer` denied `403` on `extendedPrivateProfile` | `scripts/working-day/test_players_local.mjs`, `scripts/people/test_boundary.py`, `test_ui.mjs` | PASSED LOCAL | Hosted staging two-Owner concurrent check |
| P3 | Player photo upload, validation, replace, reconcile & remove | Owner | Player profile → `Profile photo` | Empty state shown; >512 KB blocked client-side; corrupt file rejected `422`; valid PNG normalized via `sharp` to JPEG, persists after reload; replacement with lost response reconciles cleanly; removal persists empty state | Valid synthetic PNG persisted as normalized JPEG data URL after reload; reconciled replacement updated image; removal restored empty state after reload | Persisted in `academy.player_private_photos` (`i2_save_private_photo_v1`, JPEG magic bytes & `expected_version` enforced) | `user_guardian` & `user_trainer` denied `403` on `privatePhoto` | `scripts/working-day/test_players_local.mjs`, `scripts/people/test_boundary.py`, `test_api.mjs` | PASSED LOCAL | Hosted staging check |
| P4 | Guardian invitation, acceptance, authority separation, end & revoke | Owner + Intended Guardian + Wrong Guardian | Player profile → `Actions` → `Guardian appointments` | Unapproved recipient `403`; authorized synthetic invite captured via local delivery fixture; duplicate invite `409`; wrong recipient denied; intended Guardian accepts & sees linked child only; training visibility/payer authority not auto-granted; Owner ends link → Guardian reload loses access; revoked invite cannot be accepted | `Fictional Delta` visible to `user_guardian_invitee` only (not `Alex Demo`); after Owner `End link`, Guardian reload removes access; revoked invite denied | Persisted in `academy.guardian_invitations` & `academy.guardian_links` (`g3_command_v1`, `g3_invitation_v1`) | `user_wrong_guardian` denied; unapproved recipient `403`; duplicate `409`; `guardian-training` returns 0 links until explicitly granted | `scripts/working-day/test_players_local.mjs`, `scripts/guardians/test_boundary.py` (34), `test_api.mjs`, `test_ui.mjs` (40 held-save cases) | PASSED LOCAL | Real email delivery via hosted provider (`HOSTED VERIFICATION REQUIRED`) |
| P5 | QR card lifecycle & Trainer attendance integration | Owner + Assigned Trainer | Player profile → `Actions` → `Player QR card` & Trainer `/attendance/scan` | Issue card → Trainer scans via manual card code fallback → attendance persisted & duplicate scan prevented (`Already recorded`); replace card → old code rejected (`card_unavailable`), replacement succeeds on eligible session; revoke card → revoked code rejected while attendance history preserved | `Fictional Delta` marked Present on register after reload; duplicate scan prevented; old & revoked codes rejected; history intact | Persisted in `academy.player_qr_cards` & `academy.attendance_marks` (`q13_card_change_v1`, `q13_resolve_v1`, `q13_capture_v1`) | Invalid QR string rejected; `user_guardian` denied `403` on `/api/qr` `context`; old/revoked codes rejected | `scripts/working-day/test_players_local.mjs`, `scripts/qr-attendance/test_boundary.py` (9), `test_api.mjs`, `test_ui.mjs` (63 cases) | PASSED LOCAL | Physical device camera QR scan (`HOSTED / DEVICE VERIFICATION REQUIRED`) |
| P6 | Commitment-protected archive, restore, returning player & billing | Owner + Guardian + Trainer | Player profile → `Actions` / `Finance` & `/billing` | Player with upcoming published session blocked from archiving (`commitments: true`); eligible player cancel-then-archive moves from active to archived list and blocks billing until restored; restore keeps same player ID & history; `Finance` opens unified player billing sidebar; returning player billing creates one new charge without duplicating identity/subscriptions | Blocked archive retained active status; eligible player archived/restored with identical `player_id` after reload; `Alex Demo` billing sidebar opened cleanly; full returning-player lifecycle passed in `test_program_billing.mjs` | Persisted in `academy.players.archived_at` (`i2_set_player_archived_v1`) + `require_active_roster_player` trigger + billing ledgers | Commitment-protected archive refused; archived player blocked from billing; billing isolation verified in `test_program_billing.mjs` | `scripts/working-day/test_players_local.mjs`, `scripts/working-day/test_program_billing.mjs` | PASSED LOCAL | Hosted staging check |
| P7 | Participation navigation, offline & recovery | Owner | Player profile → `Participation`, registration & `/attendance` | `Open programs` and `Open calendar` reach real routes with academy context; interrupted registration (`create` lost response) reconciles once via `Check original save`; `401` expired session clears protected rows and recovers on `Try again`; prepared offline attendance & recovery preserved | Programs/Calendar navigation verified; reconciled registration created one record; expired session masked rows and recovered cleanly; 28 offline/recovery cases passed in `test_normal_attendance.mjs` | Idempotent `academy.people_operations` receipt prevented duplicate registration | `401` masked private rows; `403` denial cleared views | `scripts/working-day/test_players_local.mjs`, `scripts/working-day/test_normal_attendance.mjs` | PASSED LOCAL | Installed PWA / physical device offline check |
| P8 | UI/UX, EN & Arabic RTL, desktop & narrow mobile, keyboard | Owner | `/en/` & `/ar/` Players at `1440×900`, `390×844`, `360×844` | Keyboard `ArrowRight`/`Home`/`End` navigates profile tabs; Arabic RTL (`dir="rtl"`) has zero horizontal overflow at `1440px`, `390px`, `360px`; mobile `Back to players` returns to directory; clear validation & empty photo states; direct `Back to player profile` links | All viewports passed with `scrollWidth <= innerWidth + 1`; keyboard focus and mobile return verified; zero `pageerror` events | N/A (UI/UX layer) | Zero uncaught exceptions; denied/invalid states render accessible `role="alert"` | `scripts/working-day/test_players_local.mjs`, `scripts/people/test_ui.mjs`, `scripts/guardians/test_ui.mjs`, `scripts/qr-attendance/test_ui.mjs` | PASSED LOCAL | Formal Owner visual & UX acceptance on staging |

## Defects corrected in this pass

1. **P2 / P3 — Generic error message on `422 invalid` private details or corrupt photo (`apps/web/src/components/player-private-details.tsx`)**:
   - **Cause:** `run()` mapped all non-auth errors (including `422 invalid` from invalid phone numbers, future DOB, or corrupt image files) to `notice = 'unavailable'` ("Could not complete the request.").
   - **Fix:** Distinguished `code === 'invalid'` with a dedicated bilingual validation alert guiding the user to check phone format, past date of birth, or supported JPEG/PNG/WebP photo format.
2. **P3 — Missing empty-state copy for unloaded/absent profile photo (`apps/web/src/components/player-private-details.tsx`)**:
   - **Cause:** After clicking `Load profile photo` when no photo existed, the card rendered only the file input without confirming no photo was saved.
   - **Fix:** Added explicit bilingual empty-state copy (`No profile photo saved yet.` / `لا توجد صورة ملف محفوظة بعد.`).
3. **P4 — Missing direct return link from Guardian appointments to the selected player profile (`apps/web/src/components/guardian-workspace.tsx`)**:
   - **Cause:** `/players/[player]/guardians` only linked back to `/players`, forcing the Owner to re-locate the player, whereas `/players/[player]/card` already linked directly to `/players?player=<id>`.
   - **Fix:** Added a draft-guarded `Back to player profile` / `العودة لملف اللاعب` link in the Owner scope line.
4. **P5 / P8 — Extra redirect on mobile Back from QR card (`apps/web/src/components/qr-workspace.tsx`)**:
   - **Cause:** `onBack` pushed `/players/<id>` (triggering a server redirect) instead of `/players?player=<id>`.
   - **Fix:** Updated `onBack` to push `/players?player=<id>` directly.
5. **Local connected test fixture gaps (`scripts/working-day/owner_fixture.mjs`, `scripts/working-day/owner_db.py`)**:
   - Added missing `x-academyos-photo-upload` header forwarding, matched `onboarding-server.ts` `invalid -> 422` HTTP status mapping, allowed digits in `owner_db.py` RPC parameter names (`photo_base64`), added `uuid[]` encoding for `q13_resolve_v1`/`q13_capture_v1`, wired `i2_save_private_photo_v1`, `g3_invitation_v1`, `q13_sessions_v1`, `q13_resolve_v1`, `q13_capture_v1`, added a local in-memory Guardian delivery fixture (`dispatchedGuardians`), and mounted `/guardian-invitation`, `/guardian`, and `/attendance/scan` for full connected P1–P8 verification.

## Database reliability review

Reviewed migrations `20261024100827_i2a_synthetic_player_registration.sql` through `20261228004500_player_billing_bulk_renew_access.sql`:

- **No new migration required.** All Players, Private Details, Private Photos, Name Corrections, Archive/Lifecycle, Guardian, and QR constraints, advisory locks, `expected_version` optimistic concurrency checks, idempotent operation receipts (`academy.people_operations`), `player_private_emergency_pair` check constraint, `require_active_roster_player()` triggers, and RLS/function ACL boundaries are intact and locally verified across 72 disposable PostgreSQL boundary tests + connected end-to-end runs.

## Fresh verification results (current candidate)

Executed with Node `v24.14.0` (for build & source receipt; runtime verification also clean) and disposable PostgreSQL 17:

- **Database boundary suites (serial, disposable PostgreSQL):**
  - `python3 scripts/people/test_boundary.py` — 29 tests passed.
  - `python3 scripts/guardians/test_boundary.py` — 34 tests passed.
  - `python3 scripts/qr-attendance/test_boundary.py` — 9 tests passed.
- **API route suites (real handlers + gateway, synthetic providers):**
  - `node scripts/people/test_api.mjs` — passed (`budgetFailures: 39`, `privateRoutingCases: 4`, `nameCorrectionRouting: true`, `photoNormalizationAndRefusal: true`, `crossOriginDenied: true`).
  - `node scripts/guardians/test_api.mjs` — passed (`budgetFailures: 30`, `invalidBodies: 3`, `crossOriginDenied: true`).
  - `node scripts/qr-attendance/test_api.mjs` — passed (`budgetFailures: 24`, `invalidBodies: 3`, `crossOriginDenied: true`).
- **Component browser suites (real React production bundles, synthetic HTTP transport):**
  - `node scripts/people/test_ui.mjs` — passed (0 errors, 48 scoped requests).
  - `node scripts/guardians/test_ui.mjs` — passed (40 held-save cases, 0 gaps, 0 errors).
  - `node scripts/qr-attendance/test_ui.mjs` — passed (48 follow-up + 15 React cases, 0 gaps).
- **Connected local application suites (real Next.js routes + product components + API handlers + signed disposable PostgreSQL RPCs):**
  - `node scripts/working-day/test_players_local.mjs` — passed (P1–P8 end-to-end).
  - `node scripts/working-day/test_normal_attendance.mjs` — passed (28 offline/recovery/normal-route scenarios).
  - `node scripts/working-day/test_program_billing.mjs` — passed (full Owner/Guardian/Trainer billing, hold, renewal, freeze, cancellation, returning-player & Arabic mobile suite).
- **Application static, unit & build verification:**
  - `npm run typecheck` — passed.
  - `npm run lint` — passed.
  - `npm test` — 172/172 unit tests passed.
  - `npm run build` (Node `v24.14.0`) — passed.
  - `node scripts/verification/web-build.mjs --check` — passed (`sourceHash: ddb1a00a3e22463318a096b9646f685b7b0039bab1a95e5233c224e735d9d540`, `artifactHash: 2b6712afda0ead3210480af1e17a60fef9c65226d1940e319d3cb252ca203024`).
  - `git diff --check` — passed.

## Remaining hosted, physical-device & Owner acceptance

- Real Clerk sign-in / session refresh on promoted staging build with matching staging trial flags.
- Real external Guardian invitation email delivery via configured provider to an authorized staging recipient.
- Physical mobile camera QR scanning (manual card-code fallback was verified locally).
- Installed PWA / physical-device offline storage & reconnect verification.
- Owner-controlled staging/production promotion and formal Owner acceptance.
