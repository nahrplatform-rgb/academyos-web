# Phase 7 — People, staff and setup

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** From a single directory the authorized person can find the right player, understand their current relationships, take a permitted action and return without starting the search again. Staff and setup reuse the same interaction conventions while retaining different grants.

**Scope.** D02, D05 and D06. S13–S21, S63–S64 and applicable S66–S67. MP-B01, MP-B02 and relevant MP-B08 cases. Use [the module contracts](../../../06-delivery/master-plan-v2/product-and-module-specifications.md), [field reconciliation](../../../06-delivery/master-plan-v2/player-field-reconciliation.csv) and [decision dependencies](../../../06-delivery/master-plan-v2/decision-dependencies.csv). Check MP-Q01–05, Q19 and Q21 only where affected. Resolve dated older records against actual shipped fields, recent decisions and capability checks.

## 7.1 Define the records and test setup

Create a disposable academy with two branches, a second isolated academy, at least one long Arabic display name, two similar names, an optional alternate name, a player without a Guardian link and one with multiple permitted relationships. Use fixtures with and without an active staff appointment. Include a paginated set and a genuinely empty branch. Use only approved synthetic fields. Do not introduce new mandatory identity documents or child accounts.

Inspect `people-workspace.tsx`, `player-name-correction.tsx`, `player-private-details.tsx`, `player-lifecycle.tsx`, `guardian-workspace.tsx`, `trainer-workspace.tsx` and `onboarding-workspace.tsx` in `apps/web/src/components/`. Locate actual supported states and the dates and permissions behind each action. Link the underlying handlers and version checks to the relevant IMP record.

## 7.2 Players directory and profile

**Contracts.** IMP-J06-A01/A02, L05–L06, SEC-J06, WD-27, WD-33–36 and WD-45. Use S16 as the workbench example and S17 as the related-detail example.

1. Decide which fields distinguish people safely. Prefer clear display name, permitted alternate name or member reference, branch and meaningful operational status. Keep sensitive details out of routine search results. Avoid showing guessed enrollment or financial information.
2. Align title and creation action. Group search, scope filters and result count into a compact toolbar. Explain whether filtering covers loaded records or the entire authorized directory through an accurate count or brief scope indicator. Use long names and identifiers to test table behavior.
3. Give selected rows a clear selected style independent of hover. On wide screens show meaningful details with a stable related-record navigation pattern. On a phone prioritize the selected profile with an obvious return. Keep the selected record identified by stable ID through sorting and refresh.
4. Connect directory → profile → Guardian management or card → back. Preserve branch, search, selected person, scroll and initiating control. A direct entry without prior list history needs a safe directory fallback. Denied or nonexistent records cannot reveal another person's data.
5. Test a delayed detail read, a changed result set, a filtered-out record and a partially prepared directory. Avoid briefly showing the old child's details when selection changes. Distinguish incomplete preparation from no matches.

## 7.3 Register, compare and correct a player

| Step | Expected UI | Required behavior |
| --- | --- | --- |
| Start | Show intended academy and branch, minimal approved fields, visible purpose and optional markers. | Existing draft and permission rules remain active. Preserve user input across correctable errors. |
| Validate | Focus the first relevant field and associate the specific error. | Reject malformed or incomplete input before the final write. Repeat server checks. |
| Compare duplicates | Present plausible records side by side with only permitted distinguishing fields. | Open the correct existing profile or explicitly continue where permitted. Preserve entered information when returning. No automatic merge by name. |
| Review | Summarize meaningful choices and allow corrections. | The submitted values match the reviewed values. A newer duplicate or changed branch triggers the supported conflict path. |
| Save | Pending state explains the effect. Avoid a second actionable submit. | One original, one result. Recover a lost response and avoid a second registration. |
| Reopen | Navigate to the created or existing profile and restore directory context. | Verify the same record through the source, count and subsequent read. A failed secondary read leaves a confirmed save intact. |

For name corrections, private details, archive and restore inspect the specific capability and current contract. Use permitted synthetic cases, require existing reasons and version checks, and expose consequences for future discovery, links and rosters. Verify historical participation and audit remain available within scope. Never offer deletion as a cosmetic replacement for archival.

For bulk import, retain the decision gate. Where implemented, test file validation, preview, ambiguous rows, duplicates, corrections, counts, explicit commit and original recovery. Otherwise record planned scope. Avoid a decorative upload action that cannot complete.

## 7.4 Guardian relationships and QR cards

**Links.** IMP-J07-A01, L06, SEC-J07. Owner route `players/[player]/guardians` opens the management experience. The invitation recipient uses the separate entry flow. Verify these surfaces under different authenticated or controlled identities.

- Confirm who is being linked, what access the relationship confers and how pending differs from active. A contact, a verified Guardian relationship and a payer grant are separate. Never show payment information solely because someone is a Guardian.
- Exercise intended acceptance, wrong recipient, expired or revoked invitation, repeated acceptance, two children and a removed relationship. Use delivery-suppressed fixtures. Do not send a real invitation.
- Keep private member information scoped on the Owner page and the recipient view. Recheck access after removal with a held related read. Verify that stale search, panels and cached return cannot resurrect a revoked child.
- For `players/[player]/card` verify correct player and authorized grant, meaningful print layout, replacement state and return. Use a disposable QR fixture. Do not put functioning card secrets in a shared screenshot. Confirm scanner behavior in Phase 8.

## 7.5 Staff and appointment lifecycle

**Contracts.** IMP-J05-A01, IMP-J03-A01/A03, SEC-J03/J05/J08. Check effective dates, academy, branch, role and scope. A staff profile, an invitation and an active appointment must communicate distinct states.

1. Open Staff from the proper academy. Filter by status or branch where supported. Select a record and inspect current scope, history and allowed next action.
2. In the disposable fixture prepare an invitation or appointment. Verify required role, overlap or duplicate rules, intended recipient and review. Cancel and verify no change. Then submit once under a suppressed delivery harness.
3. Show delivery status separately from acceptance and access. Test invalid, expired, repeated and wrong-account cases. Reopen under the intended Trainer identity and prove the permitted destination.
4. Inspect effective end or transfer only where supported. Verify assignment consequences, current Trainer access and past records. Never infer new Manager powers from a role label or an inactive assignment.
5. Exercise a denied operation and the response after scope changes. A former appointment cannot keep exposing other players through recent search or cached detail.

## 7.6 Academy, branch and sport setup

Use IMP-J04-A01/A02/A03, L02/L04 and SEC-J04. Show setup progress by the remaining real tasks. Group branch, time zone and sport choices under meaningful labels. Verify one branch and multiple branches, supported football and swimming configurations, defaults, a missing resource and a duplicate configuration. Respect the existing source of sport identity. Do not copy an example setup into live settings.

Check that finishing setup changes the correct academy's next destination and filters. Reopen another academy in an isolated test and verify the distinction. Ensure dates shown in Calendar use the effective branch zone. A generic “ready” badge requires all its declared prerequisites.

## 7.7 Verification and exit

Inspect `scripts/people/test_ui.mjs`, `scripts/people/test_api.mjs`, the Guardian and Trainer `test_ui.mjs` and `test_api.mjs` suites, `scripts/onboarding/test_ui.mjs` and relevant boundary tests. Check the current CI setup for fixtures. Only use delivery tests with a verified isolated transport. Extend the actual profile return and delayed-selection paths when coverage is missing.

**Work split.** Scripts compare directory controls, languages and loaded counts. A bounded worker may apply the verified workbench, label and empty-state patterns to an independent surface. The coordinator owns sensitive-field decisions, duplicates, relationship and appointment authority, version conflicts and cross-role proof.

**Exit evidence.** Demonstrate one registration or existing-person path, exact profile return, one duplicate decision, original recovery, scoped link and staff behavior, branch setup boundary and isolated denied examples. Keep future imports, new private fields and additional roles visibly gated. Hand Phase 8 a known program-eligible synthetic player, permitted Trainer and branch context with safe fixture aliases.

---

Previous · [6 · Workspace and appearance](06-shell.md)  /  Next · [8 · The academy day](08-operations.md)
