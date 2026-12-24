# Route alignment and obligations without a screen

This guide describes the current routes by purpose. Run [Phase 2 coverage](../phases/02-coverage.md) against the checkout for current files. Route existence, permission, implementation completeness and verified behavior are independent. Keep canonical links and classify every new route, alias, overlay and action.

| Route family | Treatment |
| --- | --- |
| Root, locale root, unknown locale path | Inspect redirect, public entry and safe unknown-page recovery separately. Preserve locale and safe destinations. |
| sign-in catch-all, invitation, trainer-invitation, guardian-invitation | Distinct entry states. Verify intended role and invitation without storing secrets. |
| workspace, workspace/[academy], service-setup | Confirm membership selection, context landing and setup authority. Never put service setup on public navigation by inference. |
| platform and platform/commerce | Preserve admission and commerce including existing views. Share overview implementation. Use P1 entry strategy. |
| home, calendar | Daily operations and scheduling. A route cannot prove Manager authority or S23 resolution. |
| players, players/[player], card and guardians, staff | Directory, record, identity, relationships and staff. Preserve contextual detail paths and family scope. |
| programs, programs/[program], plan, publish, [day] and [day]/change | One program lifecycle. Keep draft, review, publication and change consequences distinct. |
| attendance/[event], corrections, settings, scan | One domain with distinct capture, amendment, configuration and scanning permissions. |
| development, class-media/[event], gallery | Keep publication, child relationship, media consent and withdrawal independent. |
| billing, trainer-compensation, platform-plan, commercial | Three financial relationships. Keep commercial as compatibility redirect to platform-plan. |
| trainer, trainer/home, trainer/calendar, trainer/schedule, trainer/compensation | Verify landing and linked records. Calendar and schedule may be views. Own compensation only. |
| guardian, guardian/home, calendar, training, development, billing under guardian | Respect selected relationship and distinct grants. No family payment proof inferred. |
| support | Verify private case ownership. Support cannot stand in for a general S50 status page. |
| prepared-workspace and prepared-register | Verify existing restricted usage, device and local-data contracts. Never count as normal authenticated user journeys. |

## How to handle unlinked requirements

Use the exact AO and AT rows from the master plan and owning evidence. The following application notes cover the current broad mappings. They confer no permission to change protected configuration.

| IDs | Apply at | Evidence to seek |
| --- | --- | --- |
| AO-131–136 | Ownership, repository, environment, CI and release | Custody, clean reproduction, isolated settings, DNS and promotion records from the authorized process. Never infer them from a UI build. |
| AO-137–142 | Identity, schema, storage, request boundaries, jobs and messaging | Real integration evidence separate from local fixtures. Negative controls for denial and failure. Preserve mail restrictions. |
| AO-143–148 | Monitoring, secrets, payment sandbox, restore, spend and native distribution | Use existing restricted operational evidence. Keep unavailable, held or future integrations explicit. |
| AO-149–155 | Every relevant read and write | Verify current grants across layers, tenant references, atomicity, repeated intent, job durability and retries where applicable. |
| AO-156–160 | Metrics, payloads, artifacts and acceptance | Define denominators, versions, privacy minimization, completeness checks and named acceptance boundaries. |
| AO-169–174 | Performance and useful work | Separate correctness, usability, cost and recovery. Identify initial vs deferred data. Test warm cache scope, independent partial failure and declared workload. No invented timing targets. |
| AO-175–180 | Feedback, telemetry and engineering review | Separate local, pending and committed results. Minimize collection, trace contracts, review failure containment and distinguish manual, agent and automated controls. |

S06, S07, S10, S11, S12 and S50 currently lack direct action IDs in the implementation screen register. Check for changes on disk. Only an actual approved mapping can close each gap. Record why a chapter applies even if a handler is absent. No extra screen assignment for a governance requirement merely to reach 100%.
