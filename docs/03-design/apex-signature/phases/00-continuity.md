# Phase 0 — Portable handoff

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Purpose.** A new client should answer four questions from disk in a few minutes. Which checkout owns this work? What proved the last step? What is unfinished or unsafe to repeat? What exact action comes next?

**Current use.** The [initial verification receipt](../../../07-handoff/apex-history-2026-12-17-to-20.md#phase-0-verification-receipt--17-december-2026) is historical. Reuse evidence where the inputs still match. The live checkpoint above is the sole Apex position.

## 0.1 Establish control of the right checkout

**Owner of this step** · One active coordinator. Scripts collect facts. Helpers neither change branches nor operate the shared browser.

1. Read the latest Owner message, [root instructions](../../../../AGENTS.md), applicable nested guidance and [portable client guidance](../../../07-handoff/opencode-project-handoff-2026-11-12.md). Resolve scope before treating any saved imperative as a request. A review-only request stays read-only.
2. Work from `/Users/moamenghareeb/AcademyOS` unless a different checkout has explicitly been assigned. A chat can be rooted in another project. Run the checks below from the target directory. Never initialize a second repository in the other project's directory.
3. Confirm the previous client has stopped editing. Check known build processes and browser or fixture ownership before taking over a running operation. A missing chat window says nothing about the process. If ownership overlaps, do independent read-only inspection first.
4. Inspect Git names before opening content. Separate prior user work, the paused Review Hub, Apex work and generated files. Review the relevant staged and unstaged changes and new files individually. Do not paste a raw diff containing secrets, personal data or private captures.

```sh
git rev-parse --show-toplevel
git worktree list
git branch --show-current
git rev-parse HEAD
git status --short --branch --untracked-files=all
git diff --stat
git diff --cached --stat
python3 scripts/continue_academyos.py
```

**Decision.** A dirty checkout is allowed. A change of HEAD, a different active writer, missing expected files or a conflict requires reconciliation of the affected task. Compare with the last receipt, determine whether work was completed elsewhere, and preserve it. Never discard or bulk-stage files to fix a status warning.

## 0.2 Establish which instruction applies

| Incoming request | Action | Finish point |
| --- | --- | --- |
| [Universal continuation](../../../../CONTINUE.md) | Run `python3 scripts/continue_academyos.py`. Use the one selected handoff. Resolve any mismatch before depending on the result. | Finish Apex implementation, then immediately resume live EX delivery under the [handoff rule](11-closure.md#implementation-handoff). |
| Explicit Apex execution prompt | Resolve current scoped step and applicable product constraints. Read only the relevant guide, decisions and cases. | Next permitted Apex outcomes through the authorized sequence. |
| Generic living continuation | Use the single primary/current EX row, its evidence and generated text. | Product delivery under that instruction. |
| Planning, assessment or handoff check | Inspect the requested inputs. Edit planning files only when requested. | Requested plan or report. No implicit product work. |
| Narrow correction during a longer task | Reconcile it against current edits. Preserve completed compatible work. | Stated correction and remaining scope unless the Owner stops or replaces it. |

Inspect the [tracker](../../../06-delivery/experience-execution.csv) and [continuation](../../../06-delivery/continue-academyos.md). Read the current row's evidence. The product tracker owns EX progress, dependency gates and release follow-up. The scoped Apex checkpoint records the design work in progress. Rebuild generated text from its generator if stale. Never manufacture an EX completion to advance a design step.

## 0.3 Verify what can travel

| Input | Verification | Handling a mismatch |
| --- | --- | --- |
| Original Apex references | Compare against the [frozen input list](../../../07-handoff/apex-phase-0.sha256). Check the private mirror is ignored and absent from tracked files. | If a mirror file is absent the status tool can check the original in Downloads. For a changed file compare the versions explicitly. Do not replace the expected hash to get a pass. |
| Existing modifications | Compare the protected paths and index with the previous state. Inspect newly introduced files separately. | Preserve unfinished work. If a later authorized task intentionally owns one of those paths, record its new evidence and retain the historical baseline. |
| Product evidence | Compare the selected source fingerprint, actual changed files, relevant test source, fixture, build inputs and revisions. | Invalidate affected evidence only. A matching product inventory does not cover all scripts, untracked notes, services or local state. |
| Current instructions | Read the step, action, actual blocker and linked proof together. | If the evidence is newer than the note, reconstruct and verify the observed outcome before updating the note. |
| Runtime | Check the required Node and npm versions, installed dependencies, browser executable, target process and scope. | Use existing supported local tools. Record the precise missing capability. Do not change global clients or spend settings. |

Use `npm run local:preflight -- --public-only` for a toolchain check and `npm run local:status` for process ownership. Avoid disclosing configuration values. Follow the [local manual](../../../06-delivery/local-development-and-verification.md) before a connected run. Public-only preflight does not establish a usable signed-in identity. A local frontend may reach shared services.

## 0.4A Rehearse handoff in a fresh client

Start with the same prompt and no chat summary. Use the existing checkout. Record these as separate outcomes for Codex, Antigravity, OpenCode and Hermes as each is actually used.

| Check | Demonstration | Limit if unavailable |
| --- | --- | --- |
| Read | Locate the current phase, approved original and one relevant action case. | No claim of a usable handoff until the source is accessible. |
| Tools | Produce the same root, revision, preserved changes and next action from the status command. | A text-only client may review supplied evidence within scope. It cannot claim a local run. |
| Writing | On an authorized edit, demonstrate the expected diff in this checkout and reconcile it in the next client. | Keep advice separate from a saved edit. A write probe is unnecessary during read-only work. |
| Images | Interpret one real original and a matched current screen. Use the calibration in Phase 0.5. | Limit work to scripts or other verifiable tasks. |
| Browser | Demonstrate a named fixture interaction and return. Check identity independently for a hosted claim. | Leave interactive or hosted evidence open. Do not transfer cookies between clients. |
| Model choice | Record the actual available model and effort if exposed, permitted cost and tool boundaries. | Use a suitable existing route or progress on independent work. |

Switch manually. Never run the same write in four clients to demonstrate portability. Use the first open acceptance case after resumption. A fresh Python process proves filesystem continuity, while a successful app-specific trial proves that particular client's capabilities.

## 0.4B Recover an interrupted operation

The [separate Phase 0.5 guide](00-5-ai-execution.md) governs model choice and cost. Apply it at first use or a material change. For interrupted work use the following decisions.

| Last observed event | Inspect first | Safe continuation |
| --- | --- | --- |
| Generation stopped mid-edit | Actual saved file, nearby diff, syntax and unfinished placeholders | Complete the missing unit and repeat the affected check. Preserve unrelated hunks. |
| Test run disappeared | Process state, timestamps, receipt, target revision, artifacts and terminal result | Collect the existing result if valid. Rerun the bounded missing case only when its state is safe. |
| Submit timed out | Original operation and authoritative record using the existing recovery flow | Determine confirmed, rejected or unresolved. Keep unresolved work protected. Never issue a new operation to discover the first result. |
| Browser identity expired | Scope, signed-in identity and required handoff | Use approved reauthentication with the Owner. Recheck current permissions and protected work before continuing. |
| Branch, source or tools changed | Compare the recorded input to the new one | Preserve historical outcomes. Rerun dependent assertions and update the checkpoint with the reason. |
| Quota or provider failure | Saved edits, command outcome and sanitized service status when known | Save the last proven result and exact next operation. Switch client manually. No implicit paid fallback. |

## 0.4C Close the handoff

While Apex is active, preserve `S23` as `deferred` until a real decision changes it. Use `authorized` while implementing the approved behavior and `verified` only with actual evidence. Keep `State` open through the 11.8 review. Let the [completion command](11-closure.md#implementation-handoff) write the final state. Afterward update the active EX evidence and tracker only. Never change the frozen Apex source fields to follow later development.

Update one [checkpoint](../../../07-handoff/apex-current-checkpoint.md). Keep the top table parsable with its existing field names and a whole-number phase. Put the substep and the first unproven action in the Step and Next action fields. For a quota stop during Phase 0.5, retain the active whole phase and specify the unfinished 0.5 task. Record the evidence, known gap, applicable rule, owner of any live resource and safe retry instruction. Never put live credentials or a private payload in a receipt.

Replace the current summary in place. Keep a short task, candidate, last result, remaining risks, actual execution method, interrupted operations and one next action. Preserve every superseded result, decision and failure in the owning dated receipt or a dated history file beside the checkpoint before replacing it. Carry unresolved cases forward with their original IDs and reopening conditions. Link directly to the relevant record. Historical instructions and earlier copies of the table do not select a new step.

Test the transfer without the old chat. A fresh process should recover the same phase, exact substep, next action and independent EX position. Check the receipt and referenced files separately. A passing status check can coexist with a stale compiled app, a missing private capture or a workflow that needs test setup. State those limits explicitly. Do not repeat a completed task solely to demonstrate a change of client.

Run the [maintenance checks](../EXECUTION-PLAN.md#commands-and-checks) appropriate to the edited files. Inspect generated diffs, link targets, untracked files and the index. Reopen the status check in a fresh process. Confirm the correct branch, step and EX context and verify no protected content changed inadvertently.

**Exit evidence.** A receiving client can locate its next safe task, explain why the evidence is still valid or stale, distinguish prior changes and identify the boundaries of its own tools. Record an untested client as untested. No product screenshots or new deployments are needed to demonstrate this step.

---

Previous · [Plan](../EXECUTION-PLAN.md)  /  Next · [0.5 · Model choice and cost control](00-5-ai-execution.md)
