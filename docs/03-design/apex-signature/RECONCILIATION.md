# Full-app Apex reconciliation

Use the shared Apex design system and real user journeys. [Historical references](APEX-VERSIONS.md) are optional for specific unresolved questions. During 11.7 the Academy Owner working day comes first. Screen IDs track coverage only.

Within 11.7 prioritize [UI/UX refinement](UIUX-REFINEMENT.md) before final consolidation. Resume the first unfinished outcome from the live checkpoint. Apply the same quality criteria to subsequent UI work.

Use the [register](../../07-handoff/evidence/apex-reconciliation.json) as coverage evidence. The live checkpoint remains the only work queue. The register joins page paths relative to apps/web/src/app with IDs from the [screen matrix](../../06-delivery/app-implementation-screen-matrix.csv). Rows overlap. Review a shared journey once and link its evidence to every applicable row. Include previously completed screens, public entry, authentication, shared shell, Platform Owner, Academy Owner, Trainer and Guardian. Reconcile new and removed paths against the live inventory before handoff. Preserve retired evidence and explain changes.

## Compare and correct

1. Follow the checkpoint in [journey order](UIUX-REFINEMENT.md#composition-and-review-order). Check the user decision, navigation depth, selected context, hierarchy, status, next action and return. Preserve permissions and financial semantics.
2. Fix shared shell and component defects before repeating page edits. Check consumers. Work through remaining portal journeys in execution-plan order. Resolve dynamic IDs from authorized synthetic data. Map tabs, dialogs, drawers, empty, loading, error, confirmation and recovery states to parent items using the action matrix. Surface missing screens even when routes overlap.
3. Follow [fidelity and evidence rules](experience/fidelity.md#evidence-rules). Compare type, spacing, alignment, density, focus, keyboard, touch, responsive layout, RTL, themes and feedback. Exercise primary actions, denial, persistence, retries, cancellation and return paths. Record expected and observed outcomes, severity, reason for adaptations, correction and retest. A second review pass must inspect final captures and behavior. Label self-review honestly. Keep independent and Owner acceptance separate.
4. Reuse scoped proof after reviewing dependencies. Record the original revision and why it still applies. Reopen affected rows after shared changes. Use focused tests during edits and integrated checks at milestones. Update rows and checkpoint before client changes. Report exceptions and decisions without asking the Owner to inspect every screen.

## Investigate failures

Preserve the failing command, source fingerprint, first error and sanitized output. Reproduce under the pinned runtime. Trace caller, actual arguments, loaded code, fixture setup and data before labeling a cause. For C1–C5 trace test_cross_ledger_finance.mjs through ownerFixture to owner_db.py, including effective --family-day and --commerce flags and the dispatched apex_shared_event command. Compare the same check on an existing known baseline before calling it pre-existing. Fix authorized local defects, rerun the failing case and connected regression, and record outcomes. Never weaken assertions or permissions. If blocked, record attempts, missing dependency and next diagnostic while continuing independent work.

## Closure evidence format

Keep open rows as {"status":"open"} with optional notes. For a finished row set status to verified and evidence to a repository-relative JSON path under docs/07-handoff/evidence. Group rows in one packet per journey as useful. Each packet carries either `product_sha256` matching the checkpoint OR `scope_files` (the repository-relative product files governing that portal/journey) plus `scope_sha256` matching their current on-disk hashes (per [owner-decisions-2026-12-23.md](../../07-handoff/owner-decisions-2026-12-23.md)), alongside items keyed by exact register keys. Each item requires matching status, open set to an empty array, and descriptive strings reference, comparison, workflow, recovery and review. Link underlying interaction records and relevant rendered captures in the results. Keep all required engineering gaps in open until resolved.

Provide variants with all eight keys formed from en/ar, desktop/phone and light/dark joined with hyphens, for example ar-phone-dark. Each result requires status passed or unsupported, observed describing the outcome or documented limitation, and evidence pointing to a preserved local artifact. Unsupported requires a genuine product limitation. Missing tests remain open. At least one variant must pass. Only out-of-scope screen IDs may use outside-scope with empty open, reason and authority pointing to an existing scope decision under docs. Page paths cannot be excluded.

Run python3 scripts/apex/test_continuation.py to test the gate. Run python3 scripts/continue_academyos.py to resume. The existing finish operation checks inventory, statuses, candidate, variants and local links and fingerprints the register and artifacts. Preserve these after closure. Later EX work uses new evidence alongside the frozen record. Structural validation cannot establish visual quality, truth of observations or Owner consent.


## Living experience map and AI handoff

Follow [map maintenance](../../../design/experience-map/README.md) throughout Apex and EX. The universal prompt refreshes local exports before routing. The plain continuation command remains read-only. Use the live journey checkpoint. Update affected screen, behavior, reference and deviation records alongside each connected change. Review new routes and unresolved links. At milestones and before stopping run python3 scripts/design/experience_map.py followed by python3 scripts/design/experience_map.py --check. Reuse current review captures only within their verified scope. Map generation never authorizes a product claim or external transfer.
