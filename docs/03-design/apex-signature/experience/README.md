# AcademyOS product experience contract

One AcademyOS checkout, one [active checkpoint](../../../07-handoff/apex-current-checkpoint.md), one [delivery tracker](../../../06-delivery/experience-execution.csv). This directory specifies how to design, implement and review the existing product. It provides no new authorization for an endpoint, a role, personal data, a business operation, a release or a change to the roadmap.

## Read only the affected slice

1. Reconcile the selected route, current edits, in-flight operations and proof under [CONTINUE](../../../../CONTINUE.md). Name the actor, academy, branch, relationship, customer decision and first unverified result. Do not reset progress when changing clients.
2. Find the screen row in [screen assignments](screens.csv). Run `python3 -B scripts/apex/experience.py S09` from the root with the actual S ID or an AO ID. Read the reported domain policy, action, loading and security contracts, relevant [master requirements](../../../06-delivery/master-plan-v2/requirements-crosswalk.csv) and actual handlers. Crosswalks suggest relationships. Confirm the path in source. An empty action link is an open mapping question.
3. For UI work apply the [Apex fidelity contract](fidelity.md). Evaluate the rendered task against the shared system and record outcomes and gaps. Use the matching portal below, its [patterns](patterns.md), relevant [journeys](journeys.md) and [verification procedure](delivery.md). Open the original state using [Phase 1](../phases/01-reference.md). Reuse [components](../phases/03-components.md), [shell](../phases/06-shell.md) and [Signature defaults](../DESIGN-SYSTEM.md). Inspect the actual running app before accepting an adaptation.
4. Implement one connected outcome and its recovery within the authorized batch. Compare, correct and retest. Update the active evidence and checkpoint. Keep other work independent of missing permissions moving. Stop repeating valid checks per [Phase 4](../phases/04-verification.md).

| Read for | Required chapter | Companion |
| --- | --- | --- |
| Platform | [P1–P6](../phases/11-7-platform-owner.md) and [G1–G8](../phases/platform-owner-design.md) | [Platform extensions](platform.md) |
| Owner and delegated Manager | [Academy](academy.md) | [People](../phases/07-people.md), [operations](../phases/08-operations.md) and affected [domains](../phases/09-domains.md) |
| Assigned Trainer | [Trainer](trainer.md) | [Role journeys](../phases/10-roles.md) |
| Guardian and self-scoped Player | [Family](family.md) | [Role journeys](../phases/10-roles.md) |
| Public, invitations, accounts, appearance, support, shared utilities | [Shared](shared.md) | [Access contract](../../../01-product/roles-and-permissions.md) |

See [route alignment and cross-cutting obligations](alignment.md) when an ID has no precise mapping or a route serves several tasks. Run `python3 -B scripts/apex/experience.py` after changing the library or registers. This checks links and assignments only. Use `python3 -B scripts/apex/coverage.py` for live route reconciliation.

## Authority and classification

The actual Owner decision, approved domain contracts, permissions, commercial rules and release dependencies govern effects. The existing tracker governs development order. Use the shared system and current journey order for presentation and interaction. This chapter specifies composition where the reference has no exact equivalent. Existing code is evidence of behavior, never authority to expand access. When sources disagree preserve the working path, document both facts and resolve the discrepancy at its owning source. Never guess a new rule.

Screen assignments identify design ownership, a starting pattern and related workflow probes. For shared records also consult the receiving role. No W label means use the domain contract and C5. Compare the live route inventory with historical Signature sources before relying on earlier captures. A differing digest calls for dependency review, never automatic acceptance or a wholesale rerun. They do not attest to implementation. For each affected capability record one disposition with its source and next gate in the existing handoff or evidence, using these meanings.

| Disposition | Required treatment |
| --- | --- |
| Existing | Verify actual handler and permitted result. Preserve URLs and actions. |
| Improve | Name the observed difficulty and expected user-visible improvement. |
| Refactor | Preserve observable behavior and guards. Verify affected consumers. |
| Missing approved | Cite requirement, case and policy. Implement in its authorized batch. |
| Planned | Describe the design and link the future delivery batch. Keep it out of live menus until supported. |
| Proposed | Keep for consideration. Do not build or count as an acceptance blocker. |
| Blocked | Record exact missing authority, data or decision and independent next work. |
| Deferred | Cite who deferred it and the reopening condition. Keep mandatory gates open. |
| Retire candidate | Trace consumers, accessibility, links, history and replacement. Require explicit authorization for removal. |

Apply existing [first-release priorities](../../../06-delivery/master-plan-v2/first-release.md). Layout proposals describe targets only for authorized capabilities. Unknown scope defaults to proposed until reconciled. Do not convert proposed screens into mandatory routes or add feature flags to simulate completeness.

## Product boundaries

Use [membership scope](../../../06-delivery/master-plan-v2/multi-academy-and-roles.md) at every entry. A person can be an Owner, Trainer and Guardian in different contexts. A player record need not have an account. Workspaces share controls while server policies determine capabilities, branch, relationship, allowed fields and transitions. Do not create a grant to make a screen pass.

Choose a full page for a durable user task, a workspace tab for parallel work, a local view for one entity, a filter for a subset, an inspector for comparison, a drawer for a short edit, a dialog for one consequential choice and a focused phone view for substantial detail. Keep one canonical handler and one owner of each fact. Alternate entry points deep-link to it. No new route for every status.

## Order inside current work

Preserve Platform P1–P6 first. Reuse shared fixes as proven. Reconcile remaining approved gaps in Academy operations, delegated Manager scope, Trainer, Guardian, Player scope, entry and shared experiences. Test cross-role consequences during each change. Return to the existing integrated cases, visual consistency and 11.8 gates. This is a review order within 11.7, never a restart or an instruction to build pending EX modules. Where blocked, pick an independent existing case and preserve the unresolved obligation.

Keep S23 deferred until the Owner decision, implementation and verification. Guardian opt-in, unresolved S mappings, cases 2/16/548, hosted proof, physical devices, human observation and release acceptance retain their existing status until specific proof changes it. Use the live record for current status. After verified handoff the router follows the actual EX row. EX-26 reporting/privacy, EX-27 inventory, deferred offline obligations, EX-28 operational proof and EX-29 advanced scope stay under their existing dependencies.
