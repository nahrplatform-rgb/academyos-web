# Academy Owner · player program billing

This focused 11.7 change applies to player accounts only. Keep platform subscriptions, trainer compensation, provider activation and release separate. Existing plans retain their rules. Existing posted bills are never repriced. No hosted migration has been applied by this change.

## Staging verification

**[Staging release prepared locally](player-billing-staging-release.md) · 28 December 2026.** Use database branch tip `51b48306` before web branch tip `dea986a7`. The latter adds local tests and evidence to unchanged application `06f857bb`. The full local Owner, Guardian and Trainer billing journey passed on the candidate, including 15 published dates, holds until settlement, persisted attendance and a return with one new charge. English and Arabic family billing passed separately. Repeat these on staging with two Owner sessions and check the academy date at midnight. Backup restore, rollback and 11 migrations passed locally. Owner promotion and three-role staging acceptance remain open.

At the previous hosted check the staging alias [staging.academy.nahr.dev](https://staging.academy.nahr.dev) resolved to Vercel deployment `dpl_8FSrSV47Z3aJyc1ZJWtqYxePG33e`, commit `894c43bc483e1b9708fdac6e15a06ee09e8d2eb2`. Remote main matched this commit. Process health returned OK. An isolated, signed-out browser reached the account screen for Owner billing, Guardian billing and Trainer home. No role was authenticated or verified.

A read-only desk_context POST to /api/billing-desk returned HTTP 404 with matched path /404. The older /api/billing endpoint returned HTTP 401 without authentication. The deployed commit uses BillingWorkspace and lacks the billing desk route. No staging records were created or changed. Database migration state is unverified. Local passes below do not count toward staging acceptance.

1. Follow the linked release order and require hosted database readback before web promotion.
2. Recheck the alias commit and billing desk route. Use separate signed-in browser sessions. Confirm the academy and Owner, linked Guardian payer and assigned Trainer roles before any mutation. Use a new synthetic player and fictional proof references. Keep existing history intact.
3. Repeat the list-based workflow below. Record the published roster, hold before and during partial payment, approved proof, final receipt and persisted Trainer attendance. Verify renewal, frozen and resumed status, cancelled history, Guardian stop-renewal and the skipped-month ledger after reload. Keep staging open until all three role results are recorded.

## Owner workflow

1. In Billing → Plans, Packs & Discounts create a monthly plan. Scheduled sessions is the default. Enter the price in EGP, included sessions, optional extra price and first-month rule. To schedule a price change, select its first effective month and new price. The catalog continues to support legacy monthly plans, one-off fees and player-wide packs.
2. In Accounts & Overdue open the player’s account. Use Payments & history for payer access, then Subscriptions for the plan, payer, start date and published program. If a plan already exists, choose Add plan or pack for a different subscription. The sidebar keeps one player throughout. The player must be on a published roster. Authorize exactly one current family payer or enable self-pay in the player account.
3. Preview month. Check the selected dates, payer, base, additional fees and coverage. Confirm once. The server recalculates before posting and rejects a changed quote. A program term issues the family bill or the direct charge in the same transaction. Never issue a second bill manually.
4. Use Record payment on a balance due row to open the payment form. Within the sidebar, use Payments & history to see the ledger and record a receipt. Confirm the actual amount and verify the allocation. A pending or rejected proof does not pay the bill. Approval automatically allocates only to a single unambiguous open program bill. Multiple open bills need reconciliation. Direct receipts pay older charges first.
5. Unpaid or partly paid coverage blocks new present marks for this program. A paid period allows marking and does not consume a second pack. A missed session does not reduce scheduled pricing. Training access is separate from the player profile. No automatic archiving.
6. Use Renew or return to quote a new start date. Month-end ends coverage. Skip inactive months and preserve posted balances. To stop, leave the next month unissued. Do not use legacy bulk renewal for these plans.

## Managing a player subscription

Open the player’s account → Subscriptions. Check the plan type and payer before making changes.

- **Published program** — Choose Renew or return, check the plan and published program, enter the new start date and preview the month. Issue only the reviewed period. The previous term and receipts stay in history. A program term ends at month-end. To stop future charges, leave later months unissued. Freeze and immediate cancellation of an issued program month are outside this workflow.
- **Existing monthly rules** — Renew a due term once. Check the new coverage dates and the single new charge in Payments & history. A frozen term must be resumed first.
- **Session packs** — Use remaining sessions before renewal or a plan change unless the pack is already due. A retry with the same operation returns the prior result. A separate overlapping assignment of that pack is rejected. After cancellation, assign a new pack and verify one new charge. The old subscription remains in history.
- **Dates** — Refresh an account left open across midnight. The sidebar uses the academy date from the latest refresh for new assignments, freezes and renewal checks.
- **Freeze** — Choose the first and last dates, optionally record a reason and confirm. Discard freeze abandons the form. Reopen the account to check the dates. Use Resume to restore active status. A freeze does not reverse a posted charge.
- **Self-pay cancellation** — Review the confirmation before cancelling. Show cancelled plans keeps the old term visible without a renewal action. Review remaining charges and receipts separately.
- **Guardian monthly plans under existing rules** — Stop renewal turns off auto-renewal and preserves the current period. It does not cancel the current bill.


## Pricing and boundaries

- Scheduled pricing includes a monthly allowance. Above it, multiply extras by the custom rate or divide the monthly price by the allowance and round the total extra line once to piastres. For 15 sessions at 1,000 EGP with 12 included, three extras add 250 EGP.
- Flat pricing has no extras. Session-based partial months use remaining roster dates divided by all published program dates for flat plans, or by the allowance for other plans, capped at one base. Day-based partial months include the start date. A month starting on day one always uses the full base.
- Attendance extras use confirmed present marks only. After marking all quoted dates, open Monthly breakdown, review extras and confirm once. The supplemental charge is independent of the paid base. Subsequent schedule or attendance corrections require review. No silent ledger rewrites.
- The current family ledger permits one regular bill per child per month. Use one monthly program per player per month. Do not combine multiple monthly enrollments into a guessed total. Program plans currently exclude legacy discount offers. Only one future price is configured at creation.
- If historical attendance needs correction during a hold, unresolved prior debt exists, the payer changes, or the roster changes after posting, review the account and preserve the receipt trail. Do not bypass a hold by editing attendance data.

## Verification and remaining gates

Use the [release checkout procedure](player-billing-staging-release.md#local-three-role-acceptance-on-the-staging-candidate) for the exact candidate. The development checkout has different program controls. The local role sessions use synthetic identities. After Owner promotion repeat with actual staging logins, verify the deployment and database, then record acceptance.

Use Node 24.14.0 and run `node scripts/working-day/test_program_billing.mjs` from the root with the disposable PostgreSQL 17 prerequisites. Optional PLAYER_CAPTURE points to an existing directory outside the checkout. The fixture supplies an academy, linked synthetic family, Trainer assignments and empty dated plans. Three isolated browser sessions use the local app and disposable database with simulated authentication. The fixture moves the published July 31 event into the attendance window while retaining its billing date. No external transfer or hosted sign-in is involved.

1. In Programs, create Swimming for July 1–31, 2027, Thursday through Saturday. Preview 15 sessions, confirm creation and wait for preparation and finalization. A saved draft alone is insufficient.
2. For each date, open Plan this date on the staging candidate (Edit coach & roster in development), find Alex Demo, add the player and save the session plan. Open publication, review all 15 ready dates, confirm and verify the Trainer roster for each published event.
3. Authorize the linked Guardian and issue the reviewed July quote. In Guardian billing choose Alex and submit a fictional 500 EGP InstaPay reference. While pending, the transfer grants no access. Confirm receipt in Payment Proofs and verify 750 EGP remains. Record and allocate the remaining 750 EGP through the Owner account.
4. Open Players → Alex → Billing. Check the balance and plan. Open the unfiltered Family billing list and click Alex’s row. Check the paid plan under Subscriptions. Use the account list throughout this regression, without a player URL or profile shortcut.

5. After July settlement, open Renew or return, choose the prepared Winter program and attendance plan, start December 30 and issue the preview. Check the ledger for skipped months and the separate attendance supplement.
6. In the second academy create Club monthly under Existing monthly rules at 320 EGP. Assign a past self-pay term, renew, freeze, reload, resume and cancel. Try reversed dates and dismiss cancellation before confirming it. Verify two 320 EGP charges, unchanged earlier entries and cancelled history after reload.

In the Trainer register, select Present and review and save the selection. A payment hold rejects the entire selection. The message tells the Trainer that nothing was saved without exposing the family balance. Reload and verify the player remains unmarked. Repeat after partial payment. After settlement, reload the register and verify Present persists.

On the Owner desk, a zero balance without an active plan shows No plan. For self-pay accounts without an authorized Guardian, the assignment form defaults to self-pay. A missing payer requires account setup. Cancelled legacy subscriptions retain history without a Renew action.

Recheck role separation, concurrent payment and roster changes, corrections after extra settlement, large account lists, and the existing broader Owner desk test before integrated acceptance. The historical desk test looks for a removed row checkbox. Do not treat its failure as a successful regression run. Keep hosted verification, release and Owner acceptance pending.

### Local lifecycle results · 28 December 2026

- The Owner selected Renew or return in the sidebar and issued the Winter preview for December 30. The test prepared the Winter roster and pricing separately. The family ledger showed July and December charges plus the December attendance supplement, with no bills for the gap.
- In a second academy the Owner assigned and renewed a self-pay monthly plan. The new end date persisted. Reversed freeze dates disabled confirmation. The frozen state survived reload and blocked renewal. Resume restored active status. Dismissing cancellation left it active. Confirming cancellation stopped renewal and kept the cancelled term visible in history. The ledger retained all prior entries and exactly two additional charges of 320 EGP each.
- Guardian Stop renewal passed for an existing-rules monthly plan. The original term ID, end date, active status and ledger remained unchanged. Auto-renewal was off after reload. The original run used the player link after an intermittent timeout. The list regression below supersedes that workaround.

### Account sidebar regression · 28 December 2026

The roster could finish before the billing request. During that interval the table exposed player names in rows with no click handler. Holding the billing request reproduced this before the fix. The account list now displays a loading indicator until both reads finish. If the balance request fails, use Refresh to retry.

- Hold the billing request until the roster count appears. Verify that the loading indicator remains visible and no player row appears. Release the request and open the correct sidebar on the first click. Check Open account and Record payment independently.
- Reload the list and click the player row after assignment, renewal, freeze, resume and cancellation. Verify the selected player and saved state. Repeat five more times after cancellation. Interrupt a balance read, verify the error and absence of inactive rows, then Refresh and open Subscriptions.
- The isolated browser run passed these checks, including the return after skipped months, Guardian stop-renewal, payment hold and Trainer attendance. The Arabic phone test also entered through the account list. This run did not exercise the profile shortcut. Hosted verification remains separate.

### Local results · 27 December 2026

- The account sidebar showed the 750 EGP remainder under Subscriptions and retained the amount on return to Payments & history. Both receipts appeared after reload. The Players link opened Alex directly. The Arabic phone check opened the subscription list at 390 px. The direct payment check preserved an edited amount when the action was repeated.
- Owner browser authorized the Guardian, saved Swim 12, selected Alex Demo and Swimming, previewed 15 dates and issued one July 2027 bill for 1,250 EGP. The Trainer register rejected Present before payment and after 500 EGP. Reload showed 750 EGP due. After the second receipt and another reload, the Trainer saved Present and confirmed it after reloading. The ledger recorded two receipts and allocated 125,000 piastres. The audit trail distinguishes one Guardian proof approval from one manually recorded receipt.
- A separate academy used the signed desk API for a July 22 self-pay start. Six remaining sessions on the new 1,100 EGP rate cost 550 EGP. Flat preview was 440 EGP and calendar days 354.84 EGP. Changed total rejected with review_required, issue replay returned the original result, direct payment cleared the term and the family ledger stayed empty. Unrelated Owner save denied.
- Returning Alex on December 30 generated no intervening bills. A pending and rejected transfer left the bill due. Approval settled it. Two confirmed sessions with a one-session allowance produced one 90 EGP supplement on explicit close, including a retry. Arabic Owner billing loaded at 390 pixels without page overflow.
- Web typecheck, nine program and billing tests and targeted lint passed with one existing player photo warning. These results apply to the focused local candidate only. No global stylesheet edits in this change.

## Reliability rerun · 28 December 2026

The development browser test used synthetic role sessions and disposable PostgreSQL. Owner creation, enrollment, 15 published sessions, list-only sidebar entry, partial and full settlement, Guardian proof and Trainer attendance passed. It also passed return after skipped months, extras, retry, renewal, freeze and resume, cancellation, retained history, five reloads, failed balance recovery and Arabic phone layout. The isolated release has separate coverage in the [release guide](player-billing-staging-release.md). Hosted three-role acceptance remains open.
