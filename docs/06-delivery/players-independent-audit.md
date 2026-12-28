# Players independent review • 28 December 2026

**Players integration · ten local checks passed.** Follow the [merged candidate evidence and execution order](players-integration.md). The [staging database](integrated-staging.md) passed readback. Hosted web acceptance and Owner promotion remain pending.

## Decision

**Hold promotion.** The product journeys and the repository release checks are separate. The reports at `50d48809` and `9d8c6c3a` claimed all eight checkpoints and local readiness. The original [completion contract](players-completion.md) at `2c14d2bf` is unchanged and requires verification of the same candidate. Ten project checks still reject the recorded source evidence. Do not treat this as a payment or attendance failure.

The reviewed application commit is `9940104a` on `codex/players-module-local-20261229`. The follow-up changes browser assertions and documentation only.

The review started from clean branch `codex/players-module-local-20261229` at `9d8c6c3a`. The two incoming commits touched 13 paths across product code, tests, fixtures and delivery notes. No migration, dependency or release configuration changed. The live Players route uses PeopleWorkspace. The unpublished OwnerPlayersApp in the other checkout is outside this candidate. No merge is implied.

## Independent findings

| Finding | Evidence and disposition |
| --- | --- |
| Photo retry could submit an invisible file | A pending save unmounts the file input. After a rejection the previous File remained in React state. Reloading a newer photo after a conflict could enable Save on an empty picker. Clear the selection on submission after capturing the payload. Require a new selection after 422 and 409. The conflict notice was added in the handoff, the stale selection predates it. |
| UI coverage overstated | The earlier theme loop set only a root attribute on Arabic Finance. The Players CSS also uses the body dark class. English had a separate narrow long-name check. Test both locales at 360, 390 and 1440, compare computed background tokens and check the selected account link in the viewport. This is a focused layout test, not every screen at every size. |
| Restore coverage narrowed | The replacement suite added valuable SQL snapshots and commitment protection but dropped the previous explicit check for Archive after restoration. Recheck immediately and reopen through active directory search. |
| Release evidence is stale | Source inventory and experience review stop on the existing billing page. Eight saved input sets also differ. Comparing expected hashes with Git blobs shows at least one mismatch in each predates the handoff. New differences include the shared fixture and gateway. Do not bless stale screenshots by editing hashes. |

The first real dark palette captures exposed pale inactive labels against a light tab strip and weak secondary action contrast. The fourth tab wrapped alone on narrow screens. Scoped the profile colors to dark mode and used a two-column phone grid. These styles only target Players.

## Scope of local tests

The isolated Next build mounts product React components and API handlers with signed disposable PostgreSQL 17 operations. The shell substitutes identity, delivery and rate-limit services. The test uses synthetic identities, fixture time controls, API setup for pagination, navigation from Home, and direct route re-entry for some checks. It does not verify Clerk, a production deployment or actual email. The separately compiled web artifact has source fingerprint `b5b5f81ca0a21bb742f1b88f5971af61d20d9b0c2547c1823eccf8a8ec048dde`.

| Case | Rechecked evidence and limits |
| --- | --- |
| P1 | Owner registration, duplicate review, cancel, search, pagination and a dropped successful response reconciled once. Other academy denied. |
| P2 | Two Owner contexts, conflicting updates, concealed identification, name correction, slow first read and private access denied to Guardian and Trainer. |
| P3 | Synthetic PNG normalized and reloaded, malformed and oversized input refused, concurrent update, dropped response, reconciliation, replacement and removal. |
| P4 | Synthetic invitation expiry, revoke, wrong recipient, acceptance, separate training permission and end-link denial from the previously open Guardian session. External delivery pending. |
| P5 | Program publication, enrollment, payment hold, replacement and revoked cards, duplicate attendance and unauthorized Trainer. Manual QR entry and decoder tests leave camera hardware open. |
| P6 | Guardian proof for EGP 400 and Owner settlement of EGP 600. Two attendance marks and EGP 1,000 in receipts survived archive/restore. A separate billing journey exercises monthly renewal, freeze, resume, cancellation and return with one charge. These are separate fixtures. |
| P7 | Programs and Calendar navigation, expired session recovery and 28 attendance cases including offline reopen, reconnect and original-operation recovery. The separate workspace transport run preserved a permitted Players summary and search through offline reload, opened the directory after a full Chromium restart and cleared coverage on logout. Physical-device behavior remains open. |
| P8 | Keyboard navigation, bilingual layout checks, long names and billing sidebar continuity. Physical devices and hosted wrappers remain open. |

## Database and Owner handoff

No new database changes. The 11 files in [the pinned manifest](../../scripts/staging/player_billing.json) matched checksums and order. The web branch has no migration file differences from `51b48306`. The local upgrade test seeds earlier player, link and attendance data and applies forward migrations. Paid-history preservation was exercised separately through archive/restore. Backup unit checks do not establish recovery of a fresh hosted dump.

1. Resolve the repository checks below on the intended integration candidate. Refresh actual evidence and repeat the checks, build and affected journeys. Confirm the candidate revision before any release.
2. Owner only — compare the hosted migration ledger to the manifest. Stop on drift. Require a current encrypted backup, verified isolated restore and agreed recovery point. Do not replay an applied batch.
3. If pending, use the existing guarded migration workflow in manifest order, verify postconditions and ledger, then roll out the matching web candidate. Check APP_ENV and the three profile trial switches plus the approved Guardian recipient configuration in the [previous review](players-local-review.md). Never use synthetic test recipients for hosted delivery.
4. On staging verify Owner, Guardian and Trainer sign-in, invitation delivery and removal, private data isolation, billing and receipt history, two-session conflict handling, replacement card scanning and installed-device recovery. Record Owner acceptance separately.
5. If validation fails, pause writes, preserve logs and reconcile uncertain operations. Roll back web to the last compatible artifact. A failed migration transaction must leave schema and ledger unchanged. For a committed database change, assess newer writes before Owner-approved recovery from the verified backup or a reviewed forward repair. Do not discard new receipts.

## Visual comparison

Synthetic profile, English at 360px and Arabic at 390px. Capture with PLAYERS_SCREEN_DIR pointing to a local output directory.

| Layout | Earlier capture | Updated capture |
| --- | --- | --- |
| English light | [Before](players-audit-images/before-en-360-light.png) | [After](players-audit-images/after-en-360-light.png) |
| Arabic dark | [Before](players-audit-images/before-ar-390-dark.png) | [After](players-audit-images/after-ar-390-dark.png) |

## Checks and reproducibility

Run from the Players checkout under Node 24.14.0. Database suites ran serially. The isolated application and separate product build have different shells. Photo logic changed before final billing and Players runs. Styling changed last, followed by a new build, receipt and Players browser run. Backend test results apply to the unchanged backend. Local fixtures and synthetic QA captures contain no hosted sign-in evidence.

| Command or group | Result |
| --- | --- |
| `python3 scripts/{people,guardians,qr-attendance,workspace-download}/test_boundary.py` individually | 29 + 34 + 9 + 24 passed |
| `python3 scripts/people/test_players_db_audit.py` | 6 passed, including upgrade and checksums |
| `python3 -m unittest discover -s scripts/backups` with pinned dependencies | 15 passed |
| `node scripts/{people,guardians,qr-attendance,guardian-training}/test_{api,ui}.mjs` individually | All eight passed, includes component fixtures |
| `node scripts/guardians/test_delivery.mjs`, `node scripts/qr-attendance/test_decode.mjs`, `node scripts/people/registration_focus.mjs` | Passed |
| `node scripts/working-day/test_{players_local,normal_attendance,program_billing,family_billing_day}.mjs` individually | Connected Players, 28 attendance, program lifecycle and six EN/AR billing cases |
| `node scripts/workspace-download/test_transport.mjs` with temporary WORKSPACE_TRANSFER_EVIDENCE_DIR | 74 pass messages including prepared Players offline query, restart, logout and reconnect |
| `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `node scripts/verification/web-build.mjs --check`, `node --test scripts/verification/web-build.test.mjs` | Passed, 172 unit and 7 build tests |
| `python3 scripts/design/validate_implementation_register.py` | Passed |

### Open repository checks

`python3 scripts/design/validate_experience_execution.py` rejects the source inventory. The following scripts under scripts/ reject stored evidence when run with `node <path> --check`.

- experience-review/build.mjs
- register-download/test_browser.mjs
- workspace-download/test_transport.mjs
- offline-register/test_dispatch.mjs
- working-day/test_owner_next.mjs
- register-key/test_key.mjs
- working-day/test_owner_startup.mjs
- working-day/test_normal_attendance.mjs
- working-day/test_additive_attendance.mjs

The live normal attendance and workspace transport suites passed. Their checked-in evidence remains stale. Refresh the underlying journeys and review the changes on the intended integration branch. No global evidence was replaced in this scoped commit. No hosted access, promotion, merge, push or protected configuration change.
