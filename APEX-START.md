# Apex instructions for the active design step

**Every module** · Apply [module redesign and acceptance](docs/03-design/apex-signature/EXECUTION-PLAN.md#module-redesign-and-acceptance) throughout Apex and EX. Independently redesign confusing UI, workflows and functional interactions within approved rules, even when existing controls work. Verify completeness, usability and persisted behavior separately.

**Current priority** · [Stabilization R0–R4](docs/06-delivery/STABILIZATION.md) precedes Wave 3 Inventory and Shop. During 11.7 verify Platform Owner first, then Academy Owner module by module, then connected journeys, Trainer and Guardian review and integrated verification. R numbers are acceptance categories. Apply the linked ownership and lifecycle rules. This supersedes older portal orders. Follow the live checkpoint, preserve completed work and require each stabilization check at 11.8.


Use the shared Apex design system and real user journeys. [Historical references](docs/03-design/apex-signature/APEX-VERSIONS.md) are optional for specific unresolved questions. During 11.7 follow stabilization order. Screen IDs track coverage only.

Within 11.7 prioritize [UI/UX refinement](docs/03-design/apex-signature/UIUX-REFINEMENT.md) before final consolidation. Resume the first unfinished outcome from the live checkpoint. Apply the same quality criteria to subsequent UI work.

Use [the universal continuation prompt](CONTINUE.md) in Codex, Antigravity, OpenCode or Hermes. Open the same AcademyOS checkout and stop the previous writer first. For a universal request follow `python3 scripts/continue_academyos.py`. Apply this page during the Apex portion. Complete the [implementation handoff](docs/03-design/apex-signature/phases/11-closure.md#implementation-handoff) and continue immediately on the verified EX route.

For an explicit Apex-only request, including the earlier prompt that prohibits switching, stop at the requested boundary. The scoped diagnostic is `python3 scripts/apex/status.py`. Reading instructions alone never starts implementation.

For UI work apply the [Apex fidelity contract](docs/03-design/apex-signature/experience/fidelity.md). Evaluate the rendered task against the shared system and record outcomes and gaps. Use the [experience contract](docs/03-design/apex-signature/experience/README.md) for the affected scope. Keep existing S, AO, AT, G and C identifiers. XP patterns and W workflow labels organize design review only.

## How to resume

Use the [live checkpoint](docs/07-handoff/apex-current-checkpoint.md) for the step and its first unproven outcome. Follow the [current chapter](docs/03-design/apex-signature/EXECUTION-PLAN.md#detailed-phase-instructions) and the [product quality rules](docs/06-delivery/master-plan-v2/product-outcomes-and-simplicity.md#ten-product-quality-rules). The prompt stays the same as the step advances. Use the archive only to check a specific earlier result or decision.

When starting a batch or switching client, apply [Phase 0.5](docs/03-design/apex-signature/phases/00-5-ai-execution.md) inside the active step. Carry forward the role, task, relevant shared pattern, exact next action, known evidence and missing proof. During Phase 11, follow the [remaining work in order](docs/03-design/apex-signature/phases/11-closure.md#remaining-work). Reconcile unexpected changes before relying on an earlier result.

1. Verify the root with `git rev-parse --show-toplevel`. Work in the assigned AcademyOS checkout even if the chat was opened in another project. If access is unavailable, identify that specific limitation. Never create a substitute clone, reset, stash or discard unfinished work to get a clean tree.
2. Read [root instructions](AGENTS.md) and any applicable nested instructions. Run the [read-only status check](scripts/apex/status.py) and inspect `git status --short --branch --untracked-files=all`, staged and unstaged diffs and relevant new files. Never paste sensitive contents. If status reports a difference, reconcile it before depending on that evidence. A quota interruption can leave valid work ahead of the note.
3. Use the [current Apex checkpoint](docs/07-handoff/apex-current-checkpoint.md) for the precise step and the [execution plan](docs/03-design/apex-signature/EXECUTION-PLAN.md) for its exit criteria, verification and handoff. Inspect the [tracker](docs/06-delivery/experience-execution.csv), [generated continuation](docs/06-delivery/continue-academyos.md) and linked evidence for dependencies. For a universal request, follow the selected route. The older general phrase by itself selects EX. Do not move or close an EX item just because an Apex phase advanced.
4. Use the [design system](docs/03-design/apex-signature/DESIGN-SYSTEM.md) and [journey order](docs/03-design/apex-signature/UIUX-REFINEMENT.md#composition-and-review-order). Inspect the affected product state and select only relevant available skills.
5. At a meaningful checkpoint or before a limit, [replace the live summary](docs/03-design/apex-signature/phases/00-continuity.md#04c-close-the-handoff). Link the dated evidence, keep unresolved cases visible and leave one next action. Before resuming any interrupted write, inspect its actual outcome and original operation. Never presume a failed reply means the write failed.

**What travels.** Files, including unsaved-to-Git work written to this checkout, are visible to another client with the same filesystem access. Unsaved editor buffers, chat memory, quotas, model abilities, browser identities and tool permissions stay with their clients. A fresh clone lacks local edits, private references and ignored artifacts. Use the same directory on this Mac. A transfer to another machine requires explicit secure transfer and a fresh integrity check.
