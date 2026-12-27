# Players local verification

The local branch `codex/players-module-local-20261229` builds on billing candidate `dea986a7`. It exercises the routed PeopleWorkspace. Separate unpublished Owner redesign files are outside this candidate. No schema change, hosted migration or promotion was performed.

## How to use the profile

Select a player. Participation opens academy Programs and Calendar for roster and schedule review. These links are academy-wide. Finance opens the selected active player's billing drawer. Restore archived players from Actions before opening billing. Actions also opens guardian appointments and QR cards.

The initial private-details read used the same navigation lock as writes. A quick click could appear to do nothing. Tabs now allow leaving that initial read. Pending operations, writes and discard confirmation retain their guards.

## Local evidence

- Run `python3 scripts/<area>/test_boundary.py` serially for people, guardians and qr-attendance. The disposable database suites passed 29, 34 and 9 tests respectively. Review covered versioned changes, archive commitments, operation recovery and access boundaries.
- Run `node scripts/<area>/test_api.mjs` and `node scripts/<area>/test_ui.mjs` for each area. All six passed. Component tests use synthetic HTTP responses. Coverage includes duplicate review, search, private edits, guardian creation, acceptance and ending, 40 held guardian saves and 63 QR cases.
- Run `node scripts/working-day/test_players_local.mjs` with Node 24, Chromium and PostgreSQL. The isolated Next fixture uses product components, API handlers and signed database calls with synthetic identities and staging trial features enabled. Register a player, save and reload school details, correct names, cancel then confirm archive and restore, and verify the opposite action after reload. Check guardian navigation, issue, replace and revoke a card, open the selected billing account and check Arabic Finance at 390px.

The connected test passed with the initial details request held during tab changes. Guardian and Trainer requests for private details returned 403. Type checking, lint, 172 unit tests, production build and source receipt passed.

## Remaining acceptance

Repeat through normal navigation on the promoted build with actual sign-in and the same feature configuration. Check guardian invitation delivery and acceptance, end access, verify trainer attendance with a replacement card and reject the revoked card. Verify photo upload and recovery, offline return and a returning player's historical billing on that build. These paths have no full connected browser sign-off here. Owner controls promotion.
