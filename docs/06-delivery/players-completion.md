# AcademyOS Players completion brief

Continue the remaining Players module only. Execute the work, fix verified defects and finish local acceptance. The Owner alone promotes. Work through the checklist below without expanding the product or repeatedly polishing passing workflows.

## Start safely

1. Work in /Users/moamenghareeb/AcademyOS-players-module on codex/players-module-local-20261229. Check pwd, git status -sb, git log -5 --oneline and git merge-base --is-ancestor 891a036a HEAD. Expect documentation commits after that application checkpoint. Preserve later work. If the branch or ancestry differs, investigate read-only before editing. Never reset, clean, switch branches or overwrite other work.
2. Read applicable AGENTS.md files, docs/06-delivery/players-local-review.md and app-implementation-plan.md in that checkout. In /Users/moamenghareeb/AcademyOS read AGENTS.md, docs/06-delivery/STABILIZATION.md and docs/03-design/apex-signature/EXECUTION-PLAN.md including Module redesign and acceptance. Follow linked Players requirements, evidence and current handoff. Treat that main checkout as reference only. Report any material mismatch. Keep the wider stabilization order intact.
3. Confirm Node 24, PostgreSQL 17, Chromium, repository scripts and disposable database isolation. Use synthetic local data only. Never send real invitations, charge money, expose secrets, alter provider configuration, access hosted data, push, merge, deploy or promote. Follow browser session and handoff instructions. Prefer existing isolated repository browser tests.
4. Trace the actual Players route, flags, UI, API and database before changing code. The baseline uses PeopleWorkspace and builds on billing checkpoint dea986a7. Do not import unpublished Owner redesigns or modify an unused screen. Record which staging trial flags are enabled locally. Keep release defaults intact.

## Execution method

Create a small acceptance table in players-local-review.md with one row per case below. Record actor, starting screen, expected result, actual result after reload, evidence and status. Mark historical evidence separately. First walk the real task from normal navigation, reproduce the failure and identify its cause. Add a regression test, make the smallest coherent fix and rerun the affected journey. If it passes and is usable, move on. Direct URLs are supplementary checks only.

Use separate Owner, Guardian and Trainer browser sessions. Confirm the actor and academy in each. Use one traceable synthetic player across connected steps and a second unrelated player or academy for isolation checks. Preserve paid fixtures. Test real product screens, handlers and disposable PostgreSQL together. Label synthetic authentication, local delivery substitutes, mocked responses and separate component tests explicitly. Never count a simulated success as persisted evidence.

## Ordered local acceptance cases

- [ ] P1. Owner directory and registration. Search, filter, paginate, open and return with context. Exercise duplicate review, cancel, validation, retry and one successful registration. Confirm one record after reload and no cross-academy results.
- [ ] P2. Profile and private data. Correct names, edit supported personal, sport and emergency fields, check required pairs, hidden sensitive fields, discard protection, stale edits and interrupted saves. Hold the initial private read and switch tabs immediately. Verify pending writes remain protected and another player never inherits private data.
- [ ] P3. Photo. Upload a valid synthetic photo, reload, replace, remove and reload. Reject invalid and oversized files. Simulate a lost response, reconcile before retry and verify one saved result. Check unauthorized access.
- [ ] P4. Guardians. Create an invitation from the player, exercise invalid, expired or revoked access and duplicate handling, accept as the intended synthetic Guardian using a local delivery fixture, verify the correct child, end access and recheck a previously open session. Verify training visibility and payer authority independently. Record external delivery as a separate hosted check.
- [ ] P5. QR and attendance. Use an assigned Trainer and a published session with the player enrolled. Issue a card, record attendance, reload and check the roster. Prevent duplicate attendance. Replace the card, reject the old code, verify the replacement on an eligible session, revoke and reject it. Try an unrelated player or unauthorized Trainer. Preserve existing attendance and financial history.
- [ ] P6. Archive and return. Cancel first, verify commitment protection, archive an eligible record, confirm active and archived lists after reload, restore the same ID and verify history. Check returning enrollment and billing for duplicate player, charge or subscription creation. Confirm Finance opens the selected account and Record payment keeps the sidebar open. Reuse approved billing rules and existing tests. Do not redesign billing.
- [ ] P7. Participation and recovery. Follow Programs and Calendar from the profile, check the roster and return path. Distinguish academy-wide links from player-specific information. Verify approved offline behavior, reconnect, expired session, denied access, slow reads, interrupted writes and safe retry. Do not invent offline write support.
- [ ] P8. Usability across all cases. Check English and Arabic RTL, desktop and narrow mobile, keyboard and focus return, readable controls, long names, empty, loading, error and confirmation states. Check dialogs and drawers for clipping and accidental closure. Fix concrete friction within the existing design system. Record before and after evidence for changes.

Review database constraints, role and academy isolation, version checks, duplicate prevention, transactional writes, history and recovery against those journeys. Only add a migration for a demonstrated need. Follow repository conventions, test fresh setup and upgrade with preserved history on disposable databases, document rollback and restore. Never apply hosted migrations. Keep unrelated defects in a separate backlog. Escalate only genuine decisions changing commercial rules, authority, privacy, retention, destructive powers or material scope. Continue independent work meanwhile.

## Verification and finish line

Run focused checks during fixes. From the branch root use the following baseline, checking prerequisites first. Run database-backed suites serially. Inspect generated changes and preserve pre-existing evidence.

    for area in people guardians qr-attendance; do
      python3 scripts/$area/test_boundary.py || exit 1
      node scripts/$area/test_api.mjs || exit 1
      node scripts/$area/test_ui.mjs || exit 1
    done
    node scripts/working-day/test_players_local.mjs
    node scripts/working-day/test_normal_attendance.mjs
    node scripts/working-day/test_program_billing.mjs
    npm run typecheck
    npm run lint
    npm test
    npm run build
    node scripts/verification/web-build.mjs --check
    git diff --check

Check each exit status. Extend connected tests for uncovered cases. Run required repository verification on the final integrated candidate. Never weaken assertions, hide failures or substitute test counts for journeys. If code changes after verification, refresh affected evidence and the build receipt.

Mark LOCAL COMPLETE only when all applicable P1–P8 outcomes pass, the connected journeys persist correctly, negative controls hold, required checks pass on the same candidate, and no unresolved in-scope defect remains. Explain any genuinely inapplicable case against approved requirements. Missing local coverage is OPEN or BLOCKED. Hosted sign-in, external delivery, installed-device checks and Owner acceptance retain separate statuses. Never claim release approval.

Update the branch review and implementation plan with evidence paths, exact commands, candidate revision, configuration without secrets, changes and remaining risks. Prepare a short status entry for the main execution plan without editing the shared checkout. Commit only scoped files locally. Report branch, commits, working tree, pass/fail/blocked table, database impact, hosted checks and explicit confirmation of no promotion. If interrupted, save the last verified case, outstanding failures and next exact step. Once criteria pass, stop. Do not start another module.
