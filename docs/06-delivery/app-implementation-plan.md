# One application implementation plan

**Players · LOCAL COMPLETE — READY FOR OWNER-CONTROLLED STAGING PROMOTION (28 December 2026 independent audit).** P1–P8 independently audited, 5 defects/gaps fixed (QR `training_hold`, `g3_set_visibility_v1` API/UI wiring, search-during-read + photo `409` conflict alert, self-pay `/billing?player=<id>` deep link, and connected golden-path/DB audit tests), and verified locally on `codex/players-module-local-20261229`. Zero new SQL migrations needed (11 pinned migrations in `scripts/staging/player_billing.json` / `51b48306` unchanged). See [players-local-review.md](players-local-review.md) and [players-completion.md](players-completion.md). Pre-`main` CI fingerprint receipt refreshes, hosted staging checks, real email delivery, physical camera QR scanning, installed-device offline checks, and Owner promotion remain separate gates.

**[Players local review](players-local-review.md)** — Full independent P1–P8 local acceptance passed (directory/registration, private details/conflicts/reconcile, photo upload/conflict/replace/reconcile/remove, Guardian invitation/expiry/revoke/duplicate/accept/visibility grant/end, QR card `training_hold` & Trainer attendance, commitment-protected archive/restore with full DB history & billing sidebar, participation/recovery, and Light/Dark EN/AR RTL desktop/390px/360px). Promotion remains exclusively with the Owner.

**13 November delivery method:** apply the [live local development/compact verification manual](local-development-and-verification.md) and [actual tooling receipt](../07-handoff/local-first-workflow-2026-11-13.md). EX-07/MP-B01 remains current in the single tracker; real routed return, original keyboard and device-lifecycle corrections are locally demonstrated. Continue its ready accepted Operations work through visible local editing and coherent checkpoints. Older next-step paragraphs below are historical; hosted/installed/Owner gates and new business decisions retain their separate scope.

## Canonical version2 entry point —7November2026

[Canonical master plan v2](master-plan-v2/README.md). Use the new master package for current complete scope, reference-field reconciliation and larger batch definitions. This older implementation register remains a canonical-ID/evidence index and dated history. Its old current/next paragraphs do not override experience-execution.csv. No prior approval, unbuilt capability or source/hosted distinction is erased.

**Historical 6 November bounded delivery:** [EX-07 cold-session repair](../07-handoff/ex07-cold-session-repair-2026-11-06.md) had17local normal-route cases and unchanged atomic/server authority. Release/real-provider verification and registration-limit/post-registration work were pending then. Later receipts/tracker supersede that next action; full redesign/master-plan/PWA completion is not claimed.

**6 November current implementation:** Normal Attendance is deployed at3c34923; its fresh offline capture/reload passed, automatic reconnect failed401 and explicit protected same-account recovery committed once. [The canonical receipt](../07-handoff/ex07-normal-attendance-checkpoint-2026-11-06.md#fresh-offline-save-session-failure-and-recovery--6-november) and tracker prioritize session restoration, truthful pilot-limit/fallback handling and post-registration projection continuity before remaining Operations adoption. Preserve delivered components and pending originals; all future modules inherit the request/authentication regression standard. This is not full implementation or acceptance.

## PWA delivery alongside the existing application — 6 November 2026

The Owner requests a properly installable PWA using the current architecture. The [canonical delivery/readiness document](pwa-delivery-and-readiness.md) owns installation/launch/update/storage requirements; [PW traceability](pwa-delivery-traceability.csv) joins existing actions/AO/AT/loading/security and planned WD cases. EX-14/15/16 are supporting packages, not a second application, an alternate sync implementation or a replacement for current EX-07.

Plan manifest/icons and a stable safe launch alongside existing work; test each installed working slice when ready. Reuse protected repositories, bounded data preparation, normal sign-in and approved original-command transport. Installation-ready, per-domain offline coverage and whole-app completion remain separate. New settings/finance/future modules adopt both the existing local-data contracts and their applicable installed surface as they are built. No new PWA product code or runtime pass is delivered by this plan integration.

**Full-app local-data requirement — 5 November:** settings, complete permitted operating views, finances and future modules adopt the [shared normal-workspace architecture and domain sequence](local-data-and-sync-plan.md#full-app-adoption--5-november-2026). The [first Owner Players/month specification](../04-engineering/owner-workspace-dataset-contract.md) is the EX-13B starting slice, not a permanent reduced product. [EX-13A baseline/specification evidence](../07-handoff/ex13a-baseline-and-dataset-checkpoint-2026-11-05.md) leaves runtime fixes and working acceptance open. Every new module includes its scoped local reads, supported offline edits, quiet sync, cleanup and recovery evidence in its own delivery scope; do not bolt those on after calling the feature complete.

**Current delivery:** The [EX-13 foundation checkpoint](../07-handoff/ex13b-workspace-continuity-2026-11-05.md) retains promoted1347470 normal Players and prior Calendar proof, source-bound local suites and open wider cases. Current EX-07 [normal Attendance integration](../07-handoff/ex07-normal-attendance-integration-2026-11-05.md) reuses the working EX-11 register mechanism; historical inactive packets do not describe the current overall app. PWA packages progress alongside that primary; they add no new business command.

**Latest Owner execution order — 4 November 2026:** [Role-first/offline sequence](../07-handoff/role-first-offline-sequence-2026-11-04.md) supersedes the earlier EX-07-first order: **EX-12 isolated accounts and exact role cleanup → EX-11 working private register pilot with EX-09 custody/activation → EX-13 progressive permitted Players/month datasets → remaining EX-07 Operations redesign.** Retain all completed source/tests/releases and earlier approvals. Independent review is deferred/nonblocking. Do not substitute further visual batches or tab-memory reuse for these outcomes; actual grants, ownership changes and promotions retain their specific authority. The tracker/generated continuation own exact current state.

Current EX-07 [Owner Calendar Operations checkpoint](../07-handoff/operations-owner-calendar-checkpoint.md) follows the verified Platform release. It adds the selected weekly-board/adaptive-agenda composition and real session context with unchanged authoritative reads/commands. Local/CI/rollout/hosted/working acceptance remain separate; Today and the completed Platform checkpoint are preserved.

**Latest Owner review/role direction — 4 November 2026:** [Current staging policy](../00-governance/staging-delivery-and-review-policy.md) defers independent human/external security review without blocking any currently authorized synthetic staging work, including otherwise-authorized private offline activation. Keep actual engineering checks, access/configuration authority and separate acceptance. Follow [the dedicated-role plan](staging-role-separation-plan.md): distinct Platform Owner and Academy Owner accounts/journeys first, controlled cleanup preserving history; no account/data mutation is authorized or executed by this documentation update. Earlier external-review prerequisites below are superseded, not marked passed.

## Current cross-plan authority — 4 November 2026

Latest bounded implementation: [Operations Platform admission](../07-handoff/operations-admission-checkpoint.md) adds loaded-data search/status/delivery and measured selected-context retention; Owner-promoted12b9a99 and scoped signed-in EN/AR source/continuity checks are now separately recorded; working acceptance and full journey coverage remain open. [EX-12 preflight](../07-handoff/staging-role-preflight-2026-11-04.md) records current roles, retained history and the sole-Owner cleanup constraint without any grant, transfer or purge. Continue the existing tracker; this does not complete the redesign or two-account separation.

Execution method across I0–I10 and every EX batch: [bounded AI delegation](../00-governance/ai-delegation-and-cost-policy.md). Use scripts for deterministic repetition and explicitly configured Terra for suitable scoped work; default zero/one helper, maximum two, no nested spawning. Coordinator retains decisions, sensitive boundaries and integration. Measure whole-task quality/cost where available; no model benchmark or delegation quota replaces the current role-first/product sequence.

Use the [Operations design reference/adoption contract](../03-design/operations-design-reference.md) and [full redesign plan](full-experience-redesign.md) for the connected experience. The Owner selected Operations with **light default, Charcoal alternative**, compact resizable panes, unified controls and useful data density. The exact versioned sample is the presentation reference. The complete review must be a signed-in working app using the real backend and dedicated fictional records within current authorization. A palette conversion or captured replay does not satisfy it.

The [tracker](experience-execution.csv) selects **EX-07** after the scoped EX-13 foundation checkpoint. Preserve the prepared normal Players/Calendar evidence and its wider hosted/device/performance gaps while integrating Attendance and the remaining implemented journeys. The device serves compatible permitted data during ordinary use, and the server remains authoritative for access and confirmed writes. EX-07 then adopts this continuity across implemented journeys, including online-only work, and integrates the approved Owner register into normal Attendance. Carry the same operating contract into future installed clients and verify each platform separately. [normal-workspace contract](local-data-and-sync-plan.md#normal-workspace-contract--5-november-2026).

The I0–I10 packages below retain the product's entire scope; they are not a claim of completion or a reason to rebuild earlier work. Existing implemented people, Guardian/Trainer appointments, scheduling/planning/publication/changes, attendance/corrections/QR and development feedback must be preserved and assessed from their receipts. Unbuilt finance, communications/media, Manager/Player operations and later expansion stay explicitly future with their policy gates. Persistent local data and scoped offline attendance are current cross-cutting architecture, not deferred merely because I10 also contains native expansion.

**Retained 3 November checkpoint:** [EX-10 Owner offline-register review](offline-register-decision-design.md) approved the connected design and ordinary sign-in approach. [Runtime readiness](../04-engineering/offline-register-runtime-readiness.md) records the earlier key and replay evidence. Follow the current tracker for later delivery. The Owner performs release promotions.

**Retained 4 November checkpoint:** [EX-03 original register dispatch](../07-handoff/offline-register-dispatch-checkpoint.md) and the combined [closed staging verification](../07-handoff/owner-register-promoted-checkpoint.md) remain evidence for their exact scope. Private key custody, independent security, activation and working acceptance are separate gates; current overall priority is selected by the tracker above.

## Latest local-first direction — LF-v3,2November2026

Owner now requests retained permitted month/three-month datasets **and locally saved offline edits with reconnect synchronization**. No inactivity lock or proposed24hour read cutoff. Read-replica cleanup after30days without successful online verification or explicit logout is selected; pending operations/unsent edits are a separate recovery class. Read [the canonical plan](local-data-and-sync-plan.md) and [offline-edit/conflict contract](../04-engineering/offline-edit-and-conflict-contract.md). Exact device/key/field and per-command deadline/conflict/logout design remain gated; timestamps alone cannot decide competing edits. Current online commands and prior business/security evidence remain unchanged until each accepted slice is implemented. Historical online-only-target statements below are superseded at the direction layer, not retroactively changed runtime facts.


Persistent-local changed-state review checkpoint: [EX-10 packet and exact pending choices](local-data-read-pilot-decision-design.md); [evidence and next action](../07-handoff/local-data-read-pilot-review.md). The existing app and policy/security gates remain separate.

## Persistent local data and synchronization — LF-v2,2November2026

Use the [working-behaviour contract](../03-design/academy-working-behavior-contract.md), [working-day acceptance](academy-working-day-acceptance.md) and [planned cases](academy-working-day-cases.csv) with the current tracker.

Owner clarified persistent permitted datasets across normal visits, progressive player-directory/month preparation and quiet change synchronization. This is now core experience architecture, not a memory-only summary pilot or an optional native-app prerequisite. Read [local-data and sync plan](local-data-and-sync-plan.md) and [Shift staging iOS source review](../04-engineering/shift-ios-local-data-reference-review.md).

Follow the single current row in [experience-execution.csv](experience-execution.csv). Retain the EX-10/02/06/04/03 scoped outputs; EX-07 continues safe online Operations adoption while EX-11's private reopened-local gate stays open and EX-05/08/09 support affected work. The earlier LF-v2 ordering that held all redesign behind private enablement is superseded at this routing layer, without waiving a private dependency.

The unaccepted WB-P01–P04 summary-only/30second/5minute/intent-only recommendations are superseded. Later offline-register policy/design and one-register scope/recovery approvals remain recorded; remaining LF-P device/key/field/security and per-command choices are assessed in their current packets. Finance, new roles, production, real data and access grants are not inferred. This documentation update enables no private runtime. Older dated notes below remain historical within their own scope.


## The working registers

| Register | Purpose |
|---|---|
| [Screen implementation matrix](app-implementation-screen-matrix.csv) |68 screen IDs, proposed/existing ID origin, source design, release scope, action joins, reusable components, current source and separate delivery statuses |
| [Action implementation matrix](app-implementation-action-matrix.csv) |30 current action groups, actor/context, requirements and acceptance IDs, loading/security contracts, policy, states, source, verification/deployment/approval and next gate |
| [Requirement joins](app-implementation-requirement-links.csv) |All180 canonical AO/AT records retained; existing status/evidence quoted as a dated snapshot; scoped action mappings distinguished from whole-requirement closure |
| [Canonical requirements](requirements-traceability.csv) |Authority for each requirement/acceptance scenario and actual evidence; never replaced by a prototype inventory |
| [Canonical journey register](../03-design/journey-register.csv) |28 family outcomes and their existing evidence; action groups expand rather than renumber them |
| [Canonical loading matrix](../03-design/screen-data-loading-matrix.csv) |Named retrieval/freshness/failure contracts that must be expanded for actual screens |
| [Security matrix](../04-engineering/journey-security-matrix.csv) |Independent family/action security packet gates; no visual or unit-test promotion |

Existing S01–S58 and J/AO/AT IDs are preserved. S59–S68 remain **proposed additive design IDs**, not silently approved catalog changes. IMP work-item IDs derive from the group's primary action (for example IMP-J02-A01); adding/reordering rows does not renumber them. Action suffixes introduced in the design pack remain proposed subdivisions unless already accepted by the M1 packet. New atomic business commands require their own reviewed action contract, even when one inventory row groups them.

The68-row matrix is not68 implemented screens. All180 requirement rows remain visible, including cross-cutting requirements without a precise action join. Those explicitly require mapping before the dependent slice; they are not excluded or completed. Canonical status snapshots may contain older wording: they are quoted rather than silently corrected. Reconcile current evidence before relying on them. Matrix `prototype_reference` fields retain original screen-coverage provenance; use the Operations contract for current presentation authority, and link each implementation packet to the affected existing IDs. Do not rewrite historical functional approval into new visual acceptance.

## Retained initial implementation boundary —24 October2026

The functional app has foundation and a bounded M1 academy admission/invitation/context/setup journey. The compact blue shared visual source has been applied locally to existing welcome/sign-in/M1 surfaces; build/typecheck/lint and31 unit tests passed, local production/development M1 browser regression and5 foundation E2E pass (24 October); shown compact-blue M1 visual design approved24 October; compact-blue M1 staging rollout b209acb and scoped authenticated rendering verified24 October. See [the exact source receipt](../07-handoff/compact-blue-design-foundation.md).

The larger product prototypes are fictional local design models. Their state transitions, seeded roles, linked flags, dates, payments, uploads, notifications and job results are not app implementation. Do not transplant those helpers or sessionStorage state into real operations. S51–S58 service operations are not implemented merely because a temporary staging verification route exists. A Clerk account control is not a completed custom profile/recovery screen. M1 initial branch/sport is not full multi-branch/catalog/archive support.

## Product work packages and retained initial sequence

| Work package | Connected outcome | Dependencies / next gate |
|---|---|---|
| I0 — current source verification | Shared blue foundation and existing M1 working path | Local EN/AR keyboard/native validation, unknown/conflict/revoked/identity-handoff regression passes. Welcome desktop/phone screenshots reviewed; phone shell targets corrected. Owner approved the shown M1 visual design24 October. Scoped authenticated staging rendering verified24 October; broader gates remain open. See compact-blue staging release receipt. |
| I1 — M1 presentation completion | Admission list/detail/review implemented on real M1 projections; existing resumable setup preserved | Source b57dfdb deployed; local EN/AR keyboard/recovery, zero-read inspection, exact invitation targeting and scoped actual-session staging rendering pass. I1 owner acceptance/broader gates remain separate. |
| I2 — people and relationships | Register player → scoped duplicate review → guardian verification → correct child projection; staff scope/invitations | D-003 beyond M1, D-004/D-015; approved evidence/authority and payer/consent separation; two-tenant/branch negative cases |
| I3 — dated training | Program → dated-session preview → assignment and enrollment/capacity → actual Trainer Today | Approved recurrence/conflict/eligibility and fee-effect boundaries; transaction/expected-version and capacity race tests |
| I4 — online attendance | Complete roster → manual/scan parity → committed mark → guardian visibility; correction request/review | D-012 and approved correction capability; lost-response/idempotency/concurrency, revoked assignment, current guardian link, immutable history |
| I5 — published development | Author draft → return/review → publication snapshot → authorized family/player progress | D-013/D-004; metric schema/version, field isolation, publication/notification and successor history |
| I6 — financial domains | Family fee/bill/receipt/allocation/refund; trainer effective contract/earnings/approval/payout; platform plans/payment/restrictions | D-001/D-005–010; distinct ledgers and authorities, approved examples/currency/rounding, provider evidence and reconciliation; no invented formulas/prices |
| I7 — supporting operations | Communications; private media; support/internal notes; stock movements | Channel/consent/privacy/support/inventory policies; per-item partial recovery, private projections and durable job outcomes |
| I8 — report/privacy lifecycle | Defined summaries → full-scope export/download/expiry; authority/hold/subsystem cleanup | Stable authoritative domain sources; consistent snapshot, complete pagination, actual artifact checks, policy/legal basis and no false erasure closure |
| I9 — platform service operations | Read-only redacted inventory/health/freshness/impact → usage/cost provenance → incident/backup evidence | Explicit platform read capability; actual versus estimated/unknown observations; provider-read scopes. Administrative writes/purchases/restores require separately approved bounded actions |
| I10 — local-data / offline / expansion / native | Persistent permitted datasets and approved scoped offline-register work run across current packages; broader channels and iOS/Android remain later scope | Follow the current local-data/offline contracts, EX gates and accepted first-pilot rules; D-011/D-018/D-020 broader fields/commands/platforms remain separate. Physical-device storage/replay/upgrades, stable APIs and release acceptance are required. |

Shared design, localization, performance/cost/recovery, persistent-local architecture and security accompany every package. They are not deferred to the last screen. The tracker selects the actual next bounded slice across these retained packages; this initial package table is not a deadline, release commitment or authority for production changes.

## Shared library: actual versus proposed

Inspect current source first: shared shell/panes, layout preferences, theme toggle, native controls, scoped read ownership, review/recovery primitives and domain workspaces already exist beyond the initial list. The [Operations contract](../03-design/operations-design-reference.md) points to current seams and the Owner Today batch. Preserve native form/ARIA/event/disabled/ref semantics; the shell has no membership authority. Reuse compatible existing components rather than adding a second visual system.

The initial proposed inventory included directory/inspection, review, receipts, region states, roster and correction surfaces; several now exist in scoped domain implementations. Reassess current source/receipts before classifying one as missing. Unbuilt money/allocation, uploads/jobs and service-operation capabilities retain policy gates. No monolithic form with unrelated switches; every repeated element states ownership, semantics, keyboard/phone/RTL and error/recovery behavior before being called accepted.

## Required gates for every action

1. Identify stable action/screen/AO/AT IDs, current policy, actor/academy/role/branch, data fields, entry/prerequisites and concrete outcomes.
2. Inspect current UI/service/database/jobs/files and reuse contracts. Define the authoritative commit, current authorization/tenant/field checks, versions/idempotency and side effects. A prototype flag/cache cannot authorize a write.
3. Expand the named loading matrix row: useful critical view, deferred/on-demand work, bounds/freshness, cancellation/context change, private caching and failure/cost evidence.
4. Expand the security packet: assets/trust crossings, misuse, prevention, detection, containment, recovery and direct negative/concurrency/replay cases.
5. Implement real UI→operation→persisted result/audit→side effects and recovery. Verify native validation, leaving/refresh/reconnect/context change, pending/partial/unknown/stale/restricted states and correction/compensation rather than unsupported undo.
6. Record source, local domain/DB/HTTP/browser evidence separately. Measure five quality dimensions with stated device/network/workload; keep security independent. Skipped/unavailable is not passed.
7. Deploy only within authorized environment and record its exact build/runtime evidence. Owner/role acceptance is a separate recorded decision. Do not promote full screen/family/requirement from one scoped result.

## Maintenance and source of truth

The three new CSVs are generated documentation joins by `scripts/design/build_implementation_register.py`. Their current-source mapping is an explicit conservative assessment, not automatic source discovery. Update the source mapping when real implementation changes, update canonical requirement/journey/evidence records with actual results, then regenerate. Do not edit generated status text to claim acceptance without the authoritative receipt. New source work must not overwrite prior historical approvals or evidence.

Validate with `python3 scripts/design/validate_implementation_register.py`. It checks identifiers, references, status separation and preservation against canonical/design inputs; it proves documentation structure only. Screen/action joins are scoped: finance/compensation/service loading rows may include several canonical families and must be narrowed before implementation. An unmapped row is a visible follow-up, not scope retirement.

The 4 November reconciliation changes documentation and versions the existing selected reference package. It changes no functional app source, schema, account, provider, runtime or deployment. Git publication is recorded separately after validation; prior source and design artifacts are preserved.

## Documentation validation receipt — 24 October 2026

The structural validator passed:68 screen identifiers match the design inventory,30 action groups retain stable primary-action-derived work IDs, all180 canonical requirements and their existing status/evidence snapshots are preserved, source/contract/evidence paths exist, loading/security IDs resolve, and all five delivery-status fields are explicit. Generation is deterministic on the current inputs. This is documentation integrity evidence, not app runtime, policy approval or owner acceptance.

## Integration continuation — 24 October 2026

[Current verification and two-chat handoff](../07-handoff/compact-blue-integration-verification.md) records the integrated source, preserved design work, local checks and screenshot evidence. Update the generator before regenerating status joins. Browser access is available again; earlier unavailable records remain historical. Neither local rendering nor prototype selection closes hosted verification or owner acceptance.

## I1 continuation — 24 October 2026

[Admission presentation implementation/evidence](../07-handoff/m1-admission-presentation.md) records the new bounded list/detail slice. [I2a policy choices](i2-people-first-slice-decisions.md) are prepared for the next people journey; recommendation remains pending until explicitly accepted. No guardian/player authority is inferred from the prototype.

## I2a execution update — 24 October 2026

Moamen accepted narrow I2a policy and connected design. Real Owner-only synthetic player registration is implemented; local SQL/route/UI tests and initial hosted happy path/reload/duplicate-existing/one-direction isolation are recorded in [the implementation receipt](../07-handoff/i2a-registration-implementation.md). Wider people/guardian policy, independent review, remaining hosted workload/race/device checks and feature acceptance remain separate. This does not complete the wider I2 chain.

## I2 continuation — 25 October 2026

I2a working EN/AR wording/usability accepted. [Hosted conflict/recovery checks and notice repair](../07-handoff/i2a-hosted-verification-2026-10-25.md) extend the evidence; full independent/device/load gates remain open. Moamen accepted the [narrow I2b guardian policy](i2b-guardian-access-decisions.md) for design only; the [connected design contract](i2b-guardian-design-contract.md) and simulation are prepared for separate review. No new recipient invite or access grant is authorized by that design decision.


## Owner correction — reference is the structural foundation (25 October 2026)

The Owner clarified that the original `AcademyOS_MacOS_Reference_Matched.html` is the exact visual and interaction foundation, not only a blue/color inspiration. The first implemented-journeys review prototype underrepresented the third contextual pane and is superseded as a layout proposal. Its useful recovery, wording and accessibility findings remain review inputs.

Preserve the reference's compact desktop workspace: **navigation sidebar → central work area/list → contextual inspector with selected details and actions**. Preserve the compact toolbar, semantic table/list density, selected-row treatment, restrained spacing and inspector action placement. Mirror the structure in Arabic RTL. On phones, adapt it into connected list/detail views with labelled Back, preserved selection/draft and deliberate focus return; do not squeeze three columns onto a phone. Forms and narrowly restricted views retain their domain-specific content and permitted projection. The right pane is contextual, not a reason to invent extra information or duplicate a narrow profile into a fake dashboard.

The existing exclusion of imitation red/yellow/green macOS window controls remains in force. Reference example documents, activity, totals, subscriptions, role powers and other unimplemented features are not business authority. Current accepted policies, authoritative operations, permissions, audit, persistence and unknown-operation recovery remain unchanged.

Corrected design: [reference foundation contract](../../design/implemented-journeys-review-2026-10-25/reference-foundation-contract.md), [connected prototype](../../design/implemented-journeys-review-2026-10-25/prototype/index.html), [implementation handoff](../../design/implemented-journeys-review-2026-10-25/implementation-handoff.md). The Owner's instruction to follow the reference is recorded; approval of the corrected rendered design remains pending. Owner design review precedes dependent functional implementation. This correction changes design/documentation only, with no release or whole-app acceptance implied.

## Original-reference implementation refinement — 25 October 2026

Later Owner handoff confirms the corrected foundation and supersedes earlier pending visual-direction wording. Shared sidebar/central task/contextual inspector is implemented across bounded M1/I1, I2a, I2b and I2c, with RTL and phone list/detail navigation. Quiet current reads, draft-preserving return and distinct original-operation recovery retain existing server contracts. No I3 or new authority/data projections. [Current source, test and rollout receipt](../07-handoff/reference-refinement-implementation.md) is authoritative for this refinement; prior per-slice functional approvals remain separate from new working visual acceptance. Imported design artifacts remain design evidence, including historical superseded assets. Action/screen matrices link actual bounded source and preserve all wider requirements.

## Working workflow correction — 25 October 2026

Owner reported the deployed reference refinement disorganized/unintuitive with alignment/spacing issues. This is not accepted working presentation. [Corrective implementation and evidence](../07-handoff/workflow-clarity-correction.md) covers directory-first appointment entry, task/header alignment, compact content-adjacent actions and medium-width task reflow across the same implemented journeys. Prior business/functional approvals retain their scopes. No I3 expansion.

Owner subsequently approved the deployed workflow clarity correction on25 October2026. [Acceptance scope and exact source/deployment](../07-handoff/workflow-clarity-correction.md) supersede the preceding pending working-presentation status for these implemented journeys. Broader verification/security gates and future policy/design decisions remain open.

## Next bounded training slice — I3a preparation

After recorded approval of the corrected workflow, Owner requested continuation. Source inspection confirms program/session/recurrence/roster implementation does not yet exist. [I3a recommendation](i3a-program-dates-decisions.md) proposes Owner-only fictional program → full date preview → atomic draft save/reopen in the saved branch/sport/timezone. Policy is pending; separate connected design review follows. [Engineering/security/loading preparation](../04-engineering/i3a-program-dates-preparation.md) names bounds, failure/authority/recovery cases and measurable budgets. No new scheduling source/schema/provider/grant changes. Assignment, enrollment/capacity, publication and actual Trainer Today follow as connected I3 slices; broader prior verification gates remain open. This order does not label draft dates operational or close AO-021–034.

I3a policy subsequently accepted for design preparation25 October2026. [Connected draft-program preview](../../design/i3a-program-dates-review/README.md) prepared with EN/AR and failure/recovery scenarios. Design review pending; no dependent product/schema/provider implementation or scheduling deployment. Prior wider policy and verification gates remain open.


### I3a implementation update — 26 October2026

The subsequent full-period, independent-weekday-time and resumable preparation design was Owner-approved. The bounded Owner-only draft slice is now implemented and deployed to synthetic staging. Actual Owner creation, all-window review, pause at12/40, reload/reopen, resume and40-date finalization passed with persisted/audit evidence. [Current implementation receipt](../07-handoff/i3a-program-implementation.md) supersedes the earlier preparation-only status above. Working-feature acceptance, independent review and broader hosted/device/load gates remain open. Assignment, enrollment and publication are still unimplemented; no whole scheduling requirement is closed.


I3a working-feature update: Moamen subsequently explicitly accepted the deployed draft-program wording/usability. This acceptance covers the narrow Owner draft flow only. Current evidence and open security/device/load gates remain in the [implementation receipt](../07-handoff/i3a-program-implementation.md); assignments, enrollment and publication still require their own connected slices.


## I3b next-step preparation — 27 October2026

After I3a working-flow acceptance, Owner requested continuation. [Proposed draft session-planning policy](i3b-draft-session-planning-decisions.md) connects a saved draft date to an explicit capacity, eligible Trainer and fictional roster. [Engineering/design preparation](../04-engineering/i3b-draft-session-planning-preparation.md) records PYSA source/audit lessons, current contracts, bounded retrieval, atomicity, security and measurable budgets. Policy and separate connected-design review are pending; no I3b implementation/deployment or Trainer/family visibility is inferred. Full-period bulk/recurring enrollment and publication retain separate rules and review.


I3b policy subsequently accepted27 October2026. The [connected design contract](i3b-draft-session-planning-design-contract.md) and [local interactive preview](../../design/i3b-draft-session-planning/README.md) cover one dated plan, explicit capacity, eligible Trainer, fictional roster, exact review and recovery in EN/AR. Separate design approval is pending. No dependent I3b product/schema/provider implementation or access grant has occurred.

27 October2026 continuation: Owner explicitly approved the connected I3b design for implementation. The [I3b implementation receipt](../07-handoff/i3b-planning-implementation.md) now records source,49 local SQL groups, actual API/React tests, exact-source CI and staging schema/ACL apply. Earlier preparation/pending statements above are historical; current runtime/acceptance and independent gates remain separately recorded in that receipt.

## I3c program-wide planning preparation — 27 October2026

Owner working review of I3b requested **Plan the program** alongside **Plan this date** and then authorized proceeding with the best option. [Proposed I3c policy](i3c-program-planning-decisions.md) recommends explicit dated snapshots, preserved existing plans, whole-period/subset/weekday choices and resumable ready-subset application with truthful partial completion. [Connected design/engineering contract](i3c-program-planning-design-contract.md) records scope, reference evidence, retrieval/security/recovery contracts and proposed measurements. These new bulk policies await explicit decision; prototype review and dependent implementation remain separate. I3b working-feature usability acceptance is changes-requested/pending; existing implemented date behavior is preserved. No functional source, schema, provider or deployed behavior changes in this preparation.

27 October2026 amendment: Owner explicitly chose **Require all dates to save together**, superseding the I3c ready-subset/partial-completion recommendation. [Revised policy](i3c-program-planning-decisions.md) and [connected preview](../../design/i3c-program-planning/README.md) separate resumable private preparation from one all-or-none live save. Existing dated plans stay preserved; any included conflict blocks the whole change. Local design checks are distinct from atomic database feasibility, hosted deployment and working acceptance. Connected-design review is pending; no dependent product/schema/provider change.

27 October2026 I3c continuation: Owner approved the all-or-none connected design for implementation. [Actual source/local evidence](../07-handoff/i3c-program-planning-implementation.md) now includes private resumable preparation, preserved individual plans and atomic activation. Exact-source CI, hosted apply/deployment/runtime and working acceptance remain separate; the broader training/publication module is incomplete.

27 October2026 rollout evidence: additive I3c staging migration20261027022133 applied; RLS/function ACL and unchanged existing membership/date/plan counts checked. Source79126a0 push CI passed; parallel PR development UI test found an over-broad checkbox selector, corrected separately. Preview build succeeded; serving-app promotion and actual Owner operation remain blocked by browser/Vercel access. [Current receipt](../07-handoff/i3c-program-planning-implementation.md). No working-feature acceptance or security/device/load gate is inferred.

27 October2026 actual rollout continuation: sourceef9a87e passed both CI runs and was promoted to the existing staging alias. Owner UI prepared40 dates, resumed after reload, confirmed39 new plans/rosters together while preserving the existing individual plan and unrelated program plan. Actual EN/AR browser phone/desktop, individual-date reopening and foreign-academy denial passed. [Hosted receipt](../07-handoff/evidence/i3c-hosted-2026-10-27/receipt.json). Working acceptance and broader security/device/load gates remain separate/open.

27 October2026 Owner feedback: explicitly accepted the working whole-program planning flow in EN/AR after the hosted40-date/39-change/preserved-plan review. This closes this slice’s wording/usability acceptance only; remaining direct-API/race, independent security, physical-device and load/cost gates stay open.

## I3d proposed next connected step —27 October2026

Following Owner acceptance of working I3c, prepare [publication → assigned Trainer schedule/dated roster](i3d-trainer-schedule-decisions.md), using PYSA schedule/source/audit reference and [bounded security/performance preparation](../04-engineering/i3d-trainer-schedule-preparation.md). This introduces new Trainer visibility, so policy is proposed, not accepted. Separate connected-design review precedes dependent implementation. Existing I3c and prior acceptances remain intact; independent security/device/load and remaining hosted verification gates are not retired. No invitation/access grant or product/schema/deployment change.

27 October2026 I3d continuation: Moamen accepted publication/assigned-Trainer visibility policy for design. [Connected EN/AR publication → Trainer schedule/roster → withdrawal design](i3d-trainer-schedule-design-contract.md) and [local preview](../../design/i3d-trainer-schedule/README.md) are prepared; local simulation/TypeScript/layout checks pass. Separate connected-design review is pending. No I3d product/schema/deployment or actual account grant.

## Current continuation —28 October2026

I3d policy/design, real implementation, exact-source staging rollout and scoped Owner working wording/usability acceptance are recorded in [the current receipt](../07-handoff/i3d-publication-implementation.md). Earlier I3d pending statements above are historical. Temporary Trainer test appointment is ended and its date withdrawn. Broader independent security/device/performance gates remain open.

Next: [I3e one future move/cancel decision packet](i3e-session-changes-decisions.md), [engineering preparation](../04-engineering/i3e-session-changes-preparation.md) and [ongoing PYSA behavior ledger](../03-design/pysa-behavior-preservation.md). Policy recommendation awaits explicit decision; connected-design review precedes implementation. Essential scheduling connects to attendance next; advanced scheduling scope is retained without blocking every later module.

28 October2026 I3e policy accepted for design: Owner explicitly accepted one future occurrence move/cancel, preserved plan/history, withdraw-before-change and no implicit side effects. [Connected preview and design contract](i3e-session-changes-design-contract.md) prepared with local simulation/TypeScript/ENAR responsive checks. Separate connected-design approval remains pending; no dependent product/database/provider or account change.

## I3e implementation continuation —28 October2026

Owner approved the connected session-change design for implementation. [I3e implementation, tests and rollout](../07-handoff/i3e-session-changes-implementation.md) records original/effective date identity, atomic move/cancel/history, scope/version integration and recovery. Working-feature acceptance and hosted/device/security/performance gates remain separate. No production or account grant inferred.

I3e hosted follow-up28October: existing staging app now serves7e32557 after passkey reauthentication; actual Owner synthetic move/cancel/history/retained roster and effective-date discovery verified. [Hosted evidence and limits](../07-handoff/i3e-session-changes-implementation.md). Working-feature feedback remains pending; no full scheduling/security/device/load acceptance inferred.

I3e Owner working-feature acceptance28October2026: Moamen explicitly accepted the deployed session-change EN/AR wording/usability. Existing scoped approvals remain valid; independent security, broader hosted recovery/race, physical-device and load/cost gates remain open. See the I3e implementation receipt for exact evidence.

## I4a attendance preparation —28 October2026

Following I3e working acceptance and Owner continuation, [the next attendance recommendation](i4a-online-attendance-decisions.md) connects an assigned published session to its complete fictional roster, explicit manual marks and reasoned Owner correction. [Engineering/security preparation](../04-engineering/i4a-online-attendance-preparation.md) records PYSA source/audit lessons, current-source reuse, time/authority dependencies, attendance protection across scheduling writers, retrieval and measurable budgets. D-012 policy choice and separate connected-design review remain pending. No dependent attendance implementation, provider change, access grant or deployment occurred; QR/manual parity, correction requests, family visibility and offline remain retained later scope.

I4a policy accepted28October2026: Owner explicitly accepted the bounded attendance rules for design. [Connected EN/AR preview and contract](i4a-online-attendance-design-contract.md) now cover schedule → full roster → explicit mark → reasoned Owner correction/history and failure/recovery. Separate design approval remains pending; no dependent attendance implementation or deployment.

I4a connected design explicitly approved28October2026. [Implementation and verification receipt](../07-handoff/i4a-attendance-implementation.md) records real manual register/correction source and guards across scheduling writers; source/local/hosted/working acceptance remain separate. [Prepared hosted test](../07-handoff/i4a-hosted-attendance-test.md) requires a separately authorized temporary Trainer restoration; no grant is inferred from policy/design approval.

I4a staging release verified28October2026: schema20261028024556 and checked appfa1fff8 at dpl_B6kFNoy4Z5N9cKJ9K6RNF9HXt82p Ready. Owner workspace/ENAR nonexistent-event denial smoke passed; no marks or active Trainer created. Hosted attendance/correction/end-access test awaits its separate restoration authorization; working acceptance and independent gates remain pending.

I4a hosted continuation28October2026: separately authorized exact Casey restoration/test/ending executed. Actual Trainer recorded Present after real session start, then the Mac locked; audited fallback ended that appointment. After unlock, current Owner corrected to Absent with reason and retained EN/AR history; ended Trainer register denied/cleared. One canonical mark/two histories/two receipts and audit verified; unrelated memberships unchanged. Active Trainer replacement browser case was interrupted and remains open. [Execution/limits](../07-handoff/i4a-hosted-attendance-test.md). Working acceptance and independent/security/device/load/cost gates remain separate. Current presentation follow-up removes stale future-feature and withdraw-first guidance; no authority expansion.

I4a Owner working-feature acceptance28October2026: Moamen explicitly accepted the scoped deployed attendance wording/usability. [Acceptance and remaining gates](../07-handoff/i4a-attendance-implementation.md). No new grant; Casey remains ended. The interrupted Trainer replacement case and independent/security/device/load gates remain open.

## I4b next connected outcome —28 October2026

After accepted working I4a attendance, prepare Guardian linked-player → published dated schedule → own current attendance, using PYSA's connected child/period pattern while preserving actual AcademyOS relationship/publication boundaries. [Proposed policy and PYSA review](i4b-guardian-training-decisions.md), [bounded retrieval/security/performance preparation](../04-engineering/i4b-guardian-training-preparation.md). Current minimal I2b access does not authorize these additional fields. Owner policy selection, then connected-design review, precede implementation; no new grant, invitation, migration or deployment. Existing attendance replacement/security/device/load gates remain open.

I4b policy accepted28October2026: Moamen explicitly accepted current Guardian/active player link → retained currently published sessions, including before link acceptance → own current attendance. [Connected EN/AR local design](i4b-guardian-training-design-contract.md) prepared for separate review. No actual access grant, new endpoint, migration or staging change; ended links remain ended. Broader attendance/security/device/load gates stay open.

I4b connected design explicitly approved28October2026. [Real Guardian training/own-attendance implementation and verification](../07-handoff/i4b-guardian-training-implementation.md) reuses current accepted-link/publication/canonical-mark boundaries. Exact-link opt-ins default closed: existing narrow grants are preserved. Local verification/backup rehearsal progresses; staging/runtime/working acceptance stay separate. [Prepared hosted recipient test](../07-handoff/i4b-hosted-guardian-test.md) requires its separate explicit restoration/view authorization.

I4b staged Guardian test28October2026: separately authorized restore/view/end completed against servingac7ed0a; actual own corrected mark EN/AR, calendar/Back/empty day, wrong-role/other-academy route denial and real Owner ending/next-request clearing recorded. Test link ended and opt-in closed, unrelated data fingerprints unchanged. Scope wording follow-up does not change permissions. Working acceptance and independent/security/device/load gates stay open.

I4b wording follow-up4d514c4 deployed and checked EN/AR on staging; exact CI green. The complete authorized test is closed, no enabled training links remain. Working feedback pending; independent/security/device/load gates retained.

I4b Owner working-feature acceptance28October2026: Moamen explicitly accepted the scoped deployed Guardian training EN/AR wording/usability. See the I4b implementation/test receipts. Test link remains ended and no new grant is authorized; independent security, hosted direct-API/extended-race, physical-device/accessibility, performance/load/cost and inherited I4a replacement gates stay open.

## I4c next attendance outcome —28October2026

After accepted working I4b Guardian training, prepare Trainer saved-mark correction request → Owner approve/reject → atomic current-register/history result. [Policy recommendation and PYSA review](i4c-attendance-correction-decisions.md), [engineering/security/retrieval preparation](../04-engineering/i4c-attendance-correction-preparation.md). This fills the existing J13 request/review gap before QR/manual parity and later development/finance, without retiring either. Moamen explicitly accepted the request/reviewer/deadline/changed-authority rules for design28October2026. The [connected EN/AR design](i4c-attendance-correction-design-contract.md) and local simulation are prepared; separate design approval precedes dependent implementation. No app/schema/deployment/access changes; ended test appointments/links remain ended and wider gates remain open.

I4c implementation checkpoint28October2026: connected design explicitly approved. [Source/local/hosted schema evidence](../07-handoff/i4c-attendance-correction-implementation.md):102 actual PG17 cases,60 units,15 foundation E2E, API/actual product React production-development, lint/typecheck/build pass. Fresh trusted backup/restore/migration rehearsal and staging migration20261028153040 completed;20 existing-domain fingerprints unchanged. App promotion, separately authorized live Trainer request/review and working acceptance remain pending. No access restoration or wider-gate closure.

I4c staging continuation28October2026: exact implementation sourced26cad1 passed push/PR CI and is Ready at serving deploymentdpl_8QACCy5gwbjZjBNV2mKui2tfZjTX on the existing staging domain. Actual signed-in Owner EN/AR queue and foreign-academy denial verified. [Current receipt](../07-handoff/i4c-attendance-correction-implementation.md) separates this from the [prepared hosted Trainer request/decision test](../07-handoff/i4c-hosted-correction-test.md), which still needs explicit temporary access-restoration authorization. No test grant, working acceptance or independent-gate closure is implied.

I4c hosted completion28October2026: separately authorized actual Trainer request → distinct Owner approval → Present/version3/history → canonical appointment ending → next-read private denial completed. [Execution/evidence/limits](../07-handoff/i4c-hosted-correction-test.md). Casey membership/assignment ended again, zero active Trainers; no ongoing grant. Working acceptance and independent/security/device/load gates remain open.

I4c Owner working-feature acceptance28October2026: Moamen explicitly accepted the bounded deployed correction-request EN/AR wording/usability. Hosted test is completed and Casey access remains ended. Earlier pending working-feedback statements are historical; independent security, broader hosted API/race, physical-device/accessibility, performance/load/WAL/cost gates remain open. This grants no new account access or broader I4/QR/production acceptance.

I4d next proposed outcome28October2026: after scoped I4c working acceptance, [revocable player card → exact-session scan/review → canonical Present](i4d-qr-attendance-decisions.md), with [security/retrieval/performance preparation](../04-engineering/i4d-qr-attendance-preparation.md). D-012 credential validity and D-003 issuance authority await policy acceptance, followed by separate connected-design review. No product/schema/provider/account change. Existing manual/correction/family acceptance and broader gates remain intact.

I4d connected design28October2026: after discussion of PYSA automatic scanning, simultaneous sessions and configurable windows, Owner responded “good” to30-minute-before/after defaults plus automatic unique match and session selector. [Local connected design](i4d-qr-attendance-design-contract.md) and [preview](../../design/i4d-qr-attendance/README.md) are prepared.16 local simulation cases/strict TypeScript/responsive layout checks pass; actual camera/security/data/burst gates are unexecuted. Card issuance/validity and0–180-minute settings bound remain recommendations; separate design review and these decisions precede implementation.

## I4d implementation checkpoint —28October2026

Policy/card/settings and connected design explicitly approved. [Current implementation and evidence](../07-handoff/i4d-qr-attendance-implementation.md): real credential lifecycle, settings, actor-scoped automatic capture and ambiguity recovery implemented;111 disposable PG17 cases and actual UI/API/decoder checks passed; staging schema applied with all46 existing domain fingerprints unchanged. App deployment, hosted walkthrough, physical-camera/load/security gates and working acceptance stay separate. Previous Casey/Guardian access remains ended; no restoration authority is implied. PYSA session-first camera, manual fallback and duplicate feedback patterns are retained without importing legacy permission or key assumptions.

I4d hosted continuation28October2026 19:05UTC: exact1370d2d promoted Ready to existing staging; current Owner settings/card lifecycle and separately authorized distinct-Trainer typed-code capture/duplicate/revocation/ending verified. One Present/history retained; no active test card or Trainer; original attendance and Guardian state preserved. Working acceptance and physical camera/device/load/independent gates stay open. Read the current I4d implementation receipt; earlier pending app/test language is historical.

I4d acceptance/follow-up28October2026: working QR journey explicitly accepted after actual Mac/Chrome physical rostered duplicate and non-rostered rejection; mark/history remain1/1, named test card revoked/version5, camera stopped, no active Trainers/Guardian opt-ins.22274f0 navigation recovery fix is deployed at dpl_GqVX3PRz1z1yrivznxjBoTB6Gpij with both exact CI checks green; A→B and B→A browser-read isolation checked. Owner-created other card remains unchanged. Wider mobile/accessibility, direct-API/races, load/cost and independent security gates stay open. Read current I4d receipts; earlier pending physical/working acceptance language is historical.

I5a preparation28October2026: [reviewed narrative feedback recommendation and engineering bounds](i5a-development-feedback-decisions.md). Policy/design pending; scored metrics, Player access and notification/export remain in I5 scope. This preparation changes no evaluation implementation or access.

I5a policy continuation28October2026: Owner explicitly accepted policy for design. [Connected development-feedback preview](i5a-development-feedback-design-contract.md) is ready for its separate review; no evaluation API/database/deployment or account grant. Prior proposed-policy wording is historical for this bounded subset.

I5a continuation29 October 2026: policy and connected design explicitly approved; [real source and evidence checkpoint](../07-handoff/i5a-development-feedback-implementation.md). Source/local checks progressed; schema/app rollout, hosted role journey and working acceptance remain separate. No new test access is authorized.

I5a latest29 October 2026: [real hosted feedback journey and audited cleanup](../07-handoff/i5a-hosted-development-test.md) passed after separate explicit temporary-access authorization. Source/schema deployed; working usability acceptance pending. Scores, Player scope, notifications/export and broader security/device/load gates remain open. Prior source/rollout-pending notes are historical checkpoints.

I5a working-feature acceptance29 October 2026: Moamen explicitly accepted the working I5a development-feedback journey’s EN/AR wording and usability on 29 October 2026. Acceptance covers Trainer draft/submission, Owner return/publication, Guardian published-only reading and withdrawal. Independent human/security, broader hosted API/race, physical-device/accessibility and load/cost gates remain open. This grants no new access and does not close broader scored/Player/export/notification scope. Earlier acceptance-pending notes are historical checkpoints.

## Request Hygiene, Responsive Loading and Explicit Offline Support — 31 October2026

The [whole-app analysis](../04-engineering/request-service-impact.md), [findings/coverage](../04-engineering/request-findings-register.md) and [architecture, freshness, offline, Definition of Done and execution addendum](request-hygiene-and-offline-standard.md) accompany every upcoming I0–I10 slice and the unfinished full redesign. Apply its request-budget, navigation/resume, current-authority, recovery and evidence reviews before implementing further features. Engineering safeguards clarify existing charter requirements; private stale display, persistence/retention, queues and monitoring sampling remain proposed decisions. Analysis is classified with explicit gaps; full all-role runtime/performance verification is not complete. No product fix or deployment accompanies this planning update. Historical statuses above remain dated records, not current completion percentages.

EX-10 decision-preparation checkpoint2November2026: [pilot source/architecture and exact WB-P recommendations](../04-engineering/working-day-pilot-architecture.md). Proposed policy and changed-state review remain pending; this pointer does not accept private caching or advance runtime delivery. Current work remains selected by the execution tracker.
