# AcademyOS experience handoff

Source HEAD 4c8ba87e220cf97e77b2f43000b7d062eb31beaf · working product SHA256 42a6b450c33c0bc76a0c8928ea31ab4bb63d0205ec949efa5f9bec9f39bd085b
Review capture timestamp 2026-12-23T03:57:17.018Z. Capture inputs changed since then: 59. Treat prior captures as historical until freshness checks pass.
- apps/web/src/app/[locale]/platform/commerce/page.tsx
- apps/web/src/app/[locale]/platform/layout.tsx
- apps/web/src/app/[locale]/platform/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/attendance/corrections/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/attendance/scan/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/attendance/settings/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/billing/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/calendar/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/development/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/gallery/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/home/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/layout.tsx
- apps/web/src/app/[locale]/workspace/[academy]/platform-plan/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/players/[player]/card/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/players/[player]/guardians/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/players/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/change/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/plan/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/publish/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/programs/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/staff/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/support/page.tsx
- apps/web/src/app/[locale]/workspace/[academy]/trainer-compensation/page.tsx
- apps/web/src/app/[locale]/workspace/page.tsx
- apps/web/src/app/globals.css
- apps/web/src/app/layout.tsx
- apps/web/src/components/admission-directory.tsx
- apps/web/src/components/attendance-workspace.tsx
- apps/web/src/components/billing-workspace.tsx
- apps/web/src/components/date-planning-workspace.tsx
- apps/web/src/components/experience-workspace.tsx
- apps/web/src/components/guardian-workspace.tsx
- apps/web/src/components/onboarding-workspace.tsx
- apps/web/src/components/platform-commerce-workspace.tsx
- apps/web/src/components/platform-commercial-catalog.tsx
- apps/web/src/components/platform-demo-lifecycle-actions.tsx
- apps/web/src/components/platform-owner-commercial-overview.tsx
- apps/web/src/components/platform-prepaid-billing.tsx
- apps/web/src/components/platform-receivables.tsx
- apps/web/src/components/schedule-briefing.tsx
- apps/web/src/components/ui/toast.tsx
- apps/web/src/components/workspace-navigation.ts
- apps/web/src/components/workspace-panes.tsx
- apps/web/src/components/workspace-runtime.tsx
- apps/web/src/components/workspace-shell-context.tsx
- apps/web/src/components/workspace-shell.tsx
- apps/web/src/lib/apex-appearance.ts
- apps/web/src/lib/onboarding-gateway.ts
- apps/web/src/lib/owner-session-navigation.ts
- apps/web/src/lib/workspace-read-owner.ts
- scripts/attendance/save_followup.mjs
- scripts/people/profile_continuity.mjs
- scripts/platform-commerce/test_prepaid_workspace.mjs
- scripts/working-day/owner_db.py
- scripts/working-day/owner_fixture.mjs
- scripts/working-day/test_platform_commerce.mjs
- scripts/workspace-layout/test_ui.mjs

Use screen IDs for coverage. Review real journeys in checkpoint order. Return the observed gap, target composition, interactions, role constraints, failure and return paths, and verification needed. Keep recommendations separate from observed facts. No authority to change permissions or approve release. This is a text inventory. Original HTML, screenshots, account data and runtime traces are excluded. Historical source links can differ from current routes. Source candidates do not prove visibility or execution. Register notes are scoped observations from earlier reviews.

52 page templates · 43 endpoints · 68 screen definitions · 30 action groups · 4168 JSX candidates. Pages and screens overlap.

The shared design system and real tasks govern. November and December examples are optional historical context. Use the live checkpoint for priority, beginning with the Academy Owner working day while open. Boundary examples and representative previews cannot certify a screen. Keep real role grants, authorized data and working flows. Exclude simulator links, placeholder records and implementation commentary from customer UI.


## Historical guidance only

# Shared and public experiences

Follow [role entry](../phases/10-roles.md), [shell](../phases/06-shell.md), [role scope](../../../06-delivery/master-plan-v2/multi-academy-and-roles.md) and [Signature](../DESIGN-SYSTEM.md). Use the actual public locale, invitation, workspace, account and service setup paths. These are experience states. New marketing pages, integrations and routes are proposals until authorized.

## Five public compositions

| View | Desktop and mobile target | Acceptance |
| --- | --- | --- |
| Landing | Short value proposition, authentic product preview and one supported primary action. Phone leads with benefit and entry. | EN/AR, keyboard, reduced motion, no dead CTA, no synthetic tenant data or unsupported claims. |
| Product | Show one connected day with role-specific outcomes and readable previews. Stack steps on phone. | Every advertised feature maps to approved available functionality. |
| Commercial information | Explain current price basis or permitted contact option, limits, currency and obligations. | No hardcoded obsolete price or held provider. No unsupported checkout. |
| Demo or contact | Minimal permitted information, consequence and confirmation. Show delivery boundaries. | Preserve validation, duplicate safety and return. No live outreach. |
| Trust and help | Discoverable approved privacy, terms, contact and help links. Readable heading structure. | Verify actual destinations, language and accessible recovery from unknown URL. Do not generate policy text as approved legal terms. |

## Six entry flows

1. Sign-in and recovery S01/S63. Preserve safe intended destination and locale. Use ordinary identity provider UI. Hand off credentials and challenges. Never log secrets or persist invitations in evidence.
2. Invitation S02/S62. Explain academy, requested relationship and recipient context before accepting. Distinguish expired, consumed, revoked and wrong identity. Reopening must not replay acceptance.
3. Workspace selection S03/S64. Select current authorized membership, role and applicable branch. No accessible context leads to safe recovery. Verify switching and deep links after revocation.
4. Academy onboarding S13–S15. Resume first required setup step, then authorized branch, program, assignment, player and publication. Separate optional defaults. Show progress from persisted evidence. A missing downstream action remains a gap.
5. Trainer onboarding S20/S21/S27. Verify invited identity and active assignment, land on next session. If none is published show accurate empty status. Verify old assignment disappears after reassignment.
6. Guardian entry S19/S46/S49. Confirm correct family link, then approved scope. No assumed training, financial or media access. Test multiple children, missing permission and explicit return.

## Six shared surfaces

| Surface | Interaction and acceptance |
| --- | --- |
| Workspace tabs and scope | Preserve valid filters, selected record, pin, focus and scroll per workspace tab. Guard unsaved edits, invalidate previous scope on context change and reauthorize saved links. |
| Search and quick create | Group permitted results, actions and recent items. Scope server queries, counts and suggestions. Open from current context, restore after Back. Clear prior results when role changes. |
| Notifications and attention | Separate unread from unresolved. Bind alerts to a stable event, affected record and current scope. Denied or obsolete links return safely. Keep actual delivery distinct from creation. |
| Appearance Studio | Use actual theme, density, material, accent, contrast, motion, locale and navigation preferences where supported. Verify preview, persistence, cancel, reset and accessible fallback under custom colors. |
| Help and support | Distinguish product guidance, private case and environment status. Show permitted subject, history, attachment scope and next step. Never include personal data or credentials automatically. S50 needs action reconciliation. |
| Continuity and recovery | Respect existing local-data, prepared workspace and offline limits. Explain fresh, stale, pending, confirmed and unavailable. Never replay unknown writes or move drafts between identities. |

Communications S65 requires recipient preview, permitted message content and honest per-recipient outcome. Support, operational status and audit have separate privacy boundaries. Prepared routes are test or restricted surfaces according to their actual contracts. Never promote them to normal product navigation. S68 remains planned under EX-29.


## S01 · Sign in / sign up · shared · open

Original Apex reference — B · application · entry · Provider sign-in boundary and return

Pattern and workflows — XP22 · W24

Historical mapping — apps/web/src/app/[locale]/sign-in/[[...sign-in]]/page.tsx · entry · sign-in

Requirements — F0; proposed placement pending D-018; prototype availability separate · AO-001; AO-002; AO-003; AO-004; AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J01; SEC-J28 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Current local production sign-in subset passed EN/AR, desktop/phone and Light/Dark, including localized first-step controls, dark contrast, sign-up reachability after phone scroll, and real return clicks to /en and /ar. Receipt: docs/07-handoff/evidence/apex-phase11-s01-entry-current-2026-12-21/final-local-production/receipt.json; captures and hashes in the same directory. No credentials entered or form submitted. Provider password/identity, sign-up, provider failure, hosted/device/security/Owner cases remain open.
Current-source local development retest 2026-12-21: `docs/07-handoff/evidence/apex-phase11-s01-current-source-2026-12-21/receipt.json` passed the real sign-in route for EN/AR, desktop/phone and light/dark (8 combinations), measured contrast >=7.17:1, no horizontal overflow and locale-matching returns. No credentials or forms; non-GET requests were blocked. I inspected EN desktop and AR phone captures against the original preview-only Apex entry; the two-panel hierarchy remains, with the real provider control retained. A separate sign-up click probe blocked Clerk POST before transmission, so sign-up/provider behavior remains unverified. S01 stays open for sign-up, provider identity/failure, hosted/device/security and Owner cases.
23 Dec local production landing motion replay: `docs/07-handoff/evidence/apex-phase11-landing-motion-2026-12-23/scroll-retest/receipt.json` passed at `/ar`: the chapter and progress stayed unchanged over 1.2 seconds at rest, document scroll to 39% selected chapter 1, and the actual Reduce Motion control produced a static presentation. Page errors: 0. A non-GET Clerk environment request was blocked before transmission. This does not measure refresh-rate smoothness or a physical device; sign-in/provider, hosted, device and Owner cases stay open.
23 Dec Node 24.14.0 runtime correction: the pinned landing-motion route passed and was visually inspected. Receipt/screenshots: docs/07-handoff/evidence/apex-phase11-landing-motion-2026-12-23/scroll-retest-node24/receipt.json. The earlier scroll-retest was run with the incorrect PATH and is retained as historical only, not Node 24 proof.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J01-A02 · J01-A02; J28-A01 · Self / review identity fixture · signed-out; ready; no membership; suspended; chooser; preferences · AT-001; AT-002; AT-003; AT-004; AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-003; D-014 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L01 · Verified context and authorized workspace choice · Login; context switch; access change · No membership differs from failed lookup; no fallback action in another academy

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · J01

Composition — Keep the calm two-panel entry boundary: concise product/identity context on one side, provider-owned sign-in on the other. On phone collapse to a single column with the primary provider control and sign-up path visible without excessive scroll. Preserve the original Apex visual hierarchy rather than adding marketing animation here.

Interactions — Sign in, sign up, provider challenge handoff, recovery link, locale switch, safe return to intended destination. Distinguish provider loading, account creation and authenticated workspace selection.

Roles — Signed-out shared surface only. Do not infer academy or platform permissions before verified identity and membership. Never persist credentials or sensitive challenges in local UI state.

Failure — Provider unavailable, sign-up blocked, wrong account, expired challenge and no-membership must remain distinct. Preserve locale and safe destination; return to sign-in or public home without leaking a previous academy.

Verify — Real provider sign-in and sign-up in controlled test identities; provider failure and retry; keyboard/password manager; EN/AR; 320–1440px; Light/Dark; no horizontal overflow; safe return; no secret logging.

## S02 · Invitation acceptance · shared · open

Original Apex reference — B · application · entry · Invitation context and acceptance state

Pattern and workflows — XP22 · W02 W07 W10 W24

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · entry · invite

Requirements — F0; F0/P1; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008 · SEC-J03 · D-002/D-003 M1 accepted; later invitations open

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Current-candidate local invitation subset is recorded in docs/07-handoff/evidence/apex-phase11-s02-invitation-2026-12-21.json. The actual Next fixture passed EN/AR synthetic create -> wrong-identity 403 -> intended Owner acceptance -> setup. The component adapter passed token-exchange ordering/failure and EN/AR phone sign-in/create-account return checks. No email or hosted identity was used. Expired/revoked/consumed rendered states and hosted/device/human/Owner checks remain open. Current-source connected test was rerun during the required whole-app review refresh: `scripts/working-day/test_platform_commerce.mjs` SHA a213e38216315841c1fab6ded827dcdace977f7edb4457a11c0845f86cc40929 passed (receipt in `design/app-experience-review/captures/collection-result.json`); the full-app manifest is current at SHA cc8d1fc8b7d53b069a086bc2acaf1a8cfa1b4cf7455cb152152b699d7543405c. The rerun retains the existing synthetic invitation, wrong-identity refusal and setup path. The row remains open for recipient edge states and hosted/human/device/Owner acceptance.
23 Dec current-source invitation/commercial replay: `docs/07-handoff/evidence/apex-phase11-s02-invitation-2026-12-23/receipt.json` records the fresh Node 24 route suite with exit 0, including English/Arabic synthetic invitations, wrong-identity refusal, intended Owner acceptance, setup, existing academy/attendance cases, and the prepaid proof/recovery/settlement/archive paths. The live 22-group review receipt matched all 150 source inputs and 27 dependencies to current files; the older embedded 21 Dec journey receipt was stale for nine files and is retained as historical only. S02 stays open for expired/revoked/consumed states, hosted identity/session, physical device, human usability and Owner acceptance.
Node-pinned S02 correction: the current receipt at `docs/07-handoff/evidence/apex-phase11-s02-invitation-2026-12-23/receipt.json` is from Node 24.14.0 and exited 0. The initial Node 26 diagnostic and log are preserved under `run-01-node26-diagnostic/`; run 02 is the accepted current receipt target. S02 remains open for the listed identity and acceptance gaps.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J03-A01 · J03-A01; J03-A02 · Intended verified recipient · wrong account; expired; revoked; confirmation; accepted · AT-005; AT-006; AT-007; AT-008 · M1-I · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

December 22 · representative preview · J01, J03

Composition — Invitation review should identify academy, inviter, requested relationship/role, branch scope where defined, recipient identity and invitation status before the irreversible acceptance step. Keep one primary acceptance action and a clear “not you?” account switch.

Interactions — Open invitation, verify signed-in recipient, accept once, resume academy setup, request a safe resend/reissue only where authorized. Delivery state must be separate from invitation creation.

Roles — Only the intended verified recipient may accept. Owner/Manager/Trainer/Guardian appointment types are separate; acceptance alone does not create extra training, payer, media or finance grants.

Failure — Wrong identity, expired, revoked, already consumed, delivery pending and token exchange failure each get distinct states. Reopen the original invite safely; never replay acceptance; return to the same invite or sign-in handoff.

Verify — Intended/wrong identity matrix, expiry/revoke/consumed, duplicate click/reload, failed token exchange, EN/AR desktop/phone, correct setup return and proof of actual delivery before any “sent” label.

## S03 · Academy and role chooser · shared · open

Original Apex reference — B · application · entry · Choose authorized academy and role

Pattern and workflows — XP01 · W02 W24

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · entry · choose

Requirements — F0; proposed placement pending D-018; prototype availability separate · AO-001; AO-002; AO-003; AO-004; AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J01; SEC-J28 · D-003 M1 accepted

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Current local S03 route/visual subset passed in EN/AR, 1440x900 and 360x844, Light/Dark. It uses real Next product routes with synthetic identity and read-only fictional APIs; no hosted authorization claim. Owner to Platform to Owner, Trainer, Guardian linked-player selection, empty state, failed-read retry, and denied-context clearing/recheck passed. The chooser was compared with the original and compacted to the same two-column desktop composition. Receipt and captures: docs/07-handoff/evidence/apex-phase11-s03-current-2026-12-21/run-11/receipt.json. The S03 row remains open for hosted/current-role revocation/direct-link, saved Appearance Studio persistence, full membership catalog, human, physical-device and Owner acceptance. Current-source run 13 retested the unchanged S03 route after shared CSS changed. EN/AR at 1440/360px and Light/Dark passed role switching, locale returns, empty/unavailable/denied reads and recovery. The new phone assertion verifies the Platform workspace choice scrolls fully clear of the persistent dock in both locales. Receipt: `docs/07-handoff/evidence/apex-phase11-s03-current-2026-12-21/run-13/receipt.json`. S03 remains open for hosted role revocation/direct-link checks, saved appearance persistence, full membership categories, physical-device/human and Owner acceptance.
23 Dec Node 24 current-source retest: docs/07-handoff/evidence/apex-phase11-s03-current-2026-12-23/run-02/receipt.json passed with 39/39 source inputs current, EN/AR at 1440/360, Light/Dark, workspace role context, unavailable/denied recovery, Guardian/QR returns, dirty-tab cancellation, draft retention and focus. It produced 138 screenshots and a SHA-256 manifest. Hosted revocation/direct-link, saved appearance, complete membership catalogue, device, human and Owner cases remain open. The earlier Node 26 attempt under run-01-node26-diagnostic is excluded.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J01-A01 · J01-A01 · Signed-in identity · no membership; failed read; choose explicit context · AT-002; AT-003; AT-004; AT-009 · M1-D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J01-A02 · J01-A02; J28-A01 · Self / review identity fixture · signed-out; ready; no membership; suspended; chooser; preferences · AT-001; AT-002; AT-003; AT-004; AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-003; D-014 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L01 · Verified context and authorized workspace choice · Login; context switch; access change · No membership differs from failed lookup; no fallback action in another academy

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · J01

Composition — Two-column desktop chooser: authorized academies and role/context on the left; selected membership summary and Continue on the right. On phone use a compact list and sticky continuation only after selection. Show current academy/branch/role explicitly.

Interactions — Select academy, select only a currently authorized role, select branch only when multiple authorized branches exist, continue, change identity/locale. Clear the previous context before loading the new one.

Roles — Render only server-authorized memberships. Do not invent Manager/accountant/receptionist roles or inherit Owner scope. A revoked membership must not survive in tabs, search or saved deep links.

Failure — No membership is not a failed read. Distinguish unavailable lookup, suspended access and empty membership. Clear old private data and return to safe entry on revocation; retry within the current identity.

Verify — EN/AR, 320/360/1440px, Light/Dark; role/academy/branch switch; denied direct link; mid-request scope change; no stale flash; keyboard focus and locale-preserving return; hosted revocation remains separately gated.

## S04 · Profile and security · shared · open

Original Apex reference — B · application · admin · Profile and security settings

Pattern and workflows — XP23 · W24

Historical mapping — admin · security

Requirements — F0; F0 onward; proposed placement pending D-018; prototype availability separate · AO-001; AO-002; AO-003; AO-004; AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J01; SEC-J28 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — 
Current-source reconciliation 2026-12-21: route inventory contains no self-service Profile and security page. Platform/academy layouts expose the existing Clerk UserButton; shared shell provides locale switching and Appearance. No custom name/security editing, session management, reauthentication or failure-recovery journey was found. Source paths: apps/web/src/app/[locale]/platform/layout.tsx, apps/web/src/app/[locale]/workspace/[academy]/layout.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/theme-toggle.tsx. Provider and appearance primitives do not establish the gated full screen; S04 remains open.
23 Dec current-source route/control inventory: docs/07-handoff/evidence/apex-phase11-s04-account-route-2026-12-23.json. Reconfirmed no custom Profile/security route in the app route tree; existing Clerk UserButton and shell Appearance/locale controls do not evidence the full gated S04 task. No product behavior was added. S04 remains open for approved action mapping and actual provider/session checks.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J01-A02 · J01-A02; J28-A01 · Self / review identity fixture · signed-out; ready; no membership; suspended; chooser; preferences · AT-001; AT-002; AT-003; AT-004; AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-003; D-014 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L01 · Verified context and authorized workspace choice · Login; context switch; access change · No membership differs from failed lookup; no fallback action in another academy

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · J01, J28

Composition — Propose a compact Account & Preferences workspace only after provider capabilities and D-014/D-021 are resolved. Separate personal profile, provider-managed security, appearance/language and notification preferences by ownership. Mark provider-managed settings as external handoff.

Interactions — View identity, open supported provider security controls, update only confirmed profile fields, preview/save/cancel preferences, reset appearance. Do not expose controls without a real action.

Roles — Personal self-service only; academy/platform settings must remain separate. Reauthentication and session revocation follow the identity provider and accepted security contract, not a visual mock.

Failure — Provider handoff failure, stale preference save, unsupported setting and shared-device context need distinct feedback. Retain safe changes only; return to the originating workspace and preserve dirty-state choices.

Verify — Inspect provider-supported methods; real save/reload for appearance/language; stale save and denied scope; keyboard/RTL/Light/Dark/phone; confirm unsupported security controls are absent.

## S05 · Notification center · shared · open

Original Apex reference — B · application · communications · Inbox and scoped notification detail

Pattern and workflows — XP04 · W25

Historical mapping — communications · inbox

Requirements — F0 onward; R1/R2; proposed placement pending D-018; prototype availability separate · AO-105; AO-106; AO-107; AO-108 · SEC-J22 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — 
Current-source reconciliation 2026-12-21: no notification-center route exists. `academy.inbox_messages` is explicitly schema-only with no reader/writer; billing notification logs are not a general inbox or read-state projection. Channel consent/preferences/quiet hours and privacy/retention depend on D-014/D-015. No reader, writer, preference or notification authority was added. Sources: docs/02-workflows/privacy-reporting-and-exports.md; supabase/migrations/20261124125237_ex24_communications_support.sql; supabase/migrations/20261213120000_ex30_email_verification_and_notifications.sql; supabase/migrations/20261216120000_ex30_cron_billing_reminders.sql. S05 remains open.
23 Dec current-source notification inventory: docs/07-handoff/evidence/apex-phase11-s05-notification-source-2026-12-23.json. No notification-center route or inbox reader/writer exists; the inbox table remains schema-only. The staged fictional billing-notification endpoint is a separate guarded test and was not invoked. Channel/quiet-hour policy D-014 and retention policy D-015 remain open. S05 remains open; no recipient, channel, preference, retention or delivery behavior was added.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J22-A01 · J22-A01 · Audience operator fixture · draft; reviewed; queued; accepted; suppressed; disabled; unknown; failed · AT-105; AT-106; AT-107; AT-108 · D-014; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · J22, J28

Composition — Keep the notification center as a gated future surface until a reader, writer, source event, consent and delivery contract exists. When authorized, separate unread messages from unresolved operational tasks and show source, recipient, channel and delivery state.

Interactions — Open scoped message, mark read, navigate to source record, manage supported preferences and retry only documented delivery operations. Do not treat opening/dismissing as resolving work.

Roles — Each message must be filtered by current identity, academy, child relationship and channel consent. No family, billing or private support content leaks across children or academies.

Failure — Queued, accepted, delivered, bounced, suppressed, unknown and read are distinct states. Stale/deep links reauthorize and return safely; no retry may duplicate an external send.

Verify — Do not enable until reader/writer and D-014/D-015 approved. Then test recipient preview, no-consent, bounce, duplicate delivery, stale link, cross-tenant/child denial, unread vs unresolved, EN/AR.

## S30 · Offline tray · shared · open

Original Apex reference — B · application · offline · Prepared register and uncertain commit state

Pattern and workflows — XP24 · W16 W17

Historical mapping — offline · register

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-039; AO-040; AO-041; AO-042; AO-043; AO-044; AO-045; AO-046; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J14 · D-011

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — The current bounded Owner Attendance register and prepared/offline recovery path has source-current local evidence. Under Node v24.14.0, `scripts/register-key/test_key.mjs --record` passed 23 checks and refreshed its receipt: default-off activation, signed authority, separate event keys/namespaces, exact legacy and pending-original preservation, offline reopen of two independent originals, byte-identical lost-reply replay with one result per event, concurrent same-scope idempotency, foreign-scope refusal and lifecycle fences (`docs/07-handoff/evidence/apex-phase11-s30-register-key-2026-12-21.log`, `owner-register-key-2026-11-04.json`). The current ordinary Attendance suite's 29 connected checks and receipt are current under Node v24.14.0; `scripts/offline-register/test_dispatch.mjs --check` and `scripts/working-day/test_normal_attendance.mjs --check` also pass. Current EN desktop and Arabic phone prepared/offline captures are under `docs/07-handoff/evidence/ex07-normal-attendance/`. The actual original `apex-complete/application.html` S30 Offline & recovery screen was opened in the Experience atlas in its Prepared register state and captured at `design/apex-reference/runs/phase11-s30/original-offline-register-en-light-1440.png`; it is a prototype with “Not prepared” and recovery states, not authority for a generalized offline queue. The crosswalk marks a separate broad tray design-only/gated. This proves only the existing bounded Owner register operation. Hosted multi-scope/device behavior, full Signature row coverage, broader local datasets, human use and formal acceptance remain open. Keep S30 open. The related 360 px normal Attendance layout now keeps all three explicit choices on one line in EN/AR; no register or offline semantics changed. See `docs/07-handoff/evidence/apex-phase11-attendance-layout-2026-12-21/ui/` and the refreshed `docs/07-handoff/evidence/ex07-normal-attendance/runtime.json`. Keep S30 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J14-A01 · J14-A01; N1-CONCEPT · Later eligible trainer/family/player concepts · unavailable offline; mixed acknowledgment/conflict/denied concept; native later · AT-039; AT-040; AT-041; AT-042; AT-043; AT-044; AT-045; AT-046; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-011; D-018; D-020 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L08 · Next assigned session then usable roster · Session open; own commit; declared resume; controlled concurrent update · Current online pending/unknown/version/deadline/correction rules retained. Prepared Owner path commits approved local originals atomically;unknown retries the original;confirmed read failure remains confirmed and masks stale mark counts;known loss masks rows. Unsupported commands/roles remain online-only.

December 22 · representative preview · 

Composition — Separate Prepared/Offline tray from the normal online workspace. Every item shows owner, event scope, original operation, last verified time, pending/confirmed/blocked state and safe next action.

Interactions — Open prepared session, resume same original, reconcile known/unknown outcome, sync only under supported key/authority, inspect item receipt and return.

Roles — Only explicitly supported prepared Owner path and approved role/scope. Do not expose to Trainer/Guardian/Player as general offline write capability.

Failure — Account switch, storage pressure, expired signed key, unknown outcome, rejection and conflict never replay across identities; retain/clear only per original offline contract.

Verify — Two independent originals; idempotent replay; foreign-scope; storage pressure; expiry; account switch; browser reload; actual device/PWA separate; default-off state.

## S35 · Support cases · shared · open

Original Apex reference — B · application · support · Support case > detail > return

Pattern and workflows — XP07 · W25

Historical mapping — apps/web/src/components/support-workspace.tsx · support

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-097; AO-098; AO-099; AO-100 · SEC-J23 · D-021

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Current local synthetic evidence is in `docs/07-handoff/evidence/apex-phase11-s35-support-2026-12-21/receipt.json`: connected English/Arabic route workflow and lifecycle checks passed for thread isolation/races, create/reply/resolve/reopen/return, lost response, read retry without a duplicate write, tenant membership denials and direct-table/gateway controls. Twelve rendered EN/AR desktop/320/360 phone captures cover Light/Dark. No external delivery. Open for broader communications/attachments requirements, full route variants, hosted/device/human and Owner acceptance.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J23-A01 · J23-A01 · Support operator / customer projections · open; customer reply; private note; escalated; resolved · AT-097; AT-098; AT-099; AT-100 · D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L15 · First permitted list then selected record · Record open; reply/movement commit; bounded refresh · Failed stock read not zero; private thread not sent externally

December 22 · representative preview · J23

Composition — Support workbench with scoped ticket list, priority/status, selected conversation, author/time, reply composer and clear next status. Distinguish support from general service health (S50).

Interactions — Create, read, reply, resolve, reopen and return to the same filtered list; preserve reply draft and thread selection.

Roles — Active academy members only within their permitted academy/ticket audience; internal operator notes and attachment scopes remain separately authorized.

Failure — Lost reply reconciles same operation; read retry never duplicates write; membership removal and direct-table denial show no content; expired attachment link denies.

Verify — Thread isolation, race, cross-tenant, role, stale link, failed read, lost reply, attachments once policy exists, EN/AR, desktop/phone, hosted and Owner acceptance.

## S50 · Help and operational status · shared · open

Original Apex reference — C · application · services · Compose help from support and redacted service status

Pattern and workflows — XP24 · W25

Historical mapping — services · help

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — The refreshed Support journey covers a private synthetic support case. It is not the S50 general help/service-status screen. No permitted service-health projection or direct S50 action mapping exists. The Support receipt cannot verify service health. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · representative preview · 

Composition — Separate three things: help articles/links, private support ticket entry (S35), and platform/service status (only if authorized source exists). Do not combine them into one fabricated live status panel.

Interactions — Search approved help, open scoped support ticket, inspect known official service status only from a real projection. External links must be verified.

Roles — Public help available without tenant access; support only for active member; service status may be public or platform-only per policy.

Failure — Unknown URL uses same-locale not-found; provider/service feed unavailable is “status unavailable”, not outage; ticket links reauthorize and return.

Verify — Every help link; EN/AR/keyboard; support membership; no private content leak; genuine service projection timestamp/freshness; not-found and retry.

## S63 · Identity recovery · shared · open

Original Apex reference — B · application · entry · Recovery boundary and provider handoff

Pattern and workflows — XP22 · W24

Historical mapping — entry · recovery

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-001; AO-002; AO-003; AO-004; AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J01; SEC-J28 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J01-A02 · J01-A02; J28-A01 · Self / review identity fixture · signed-out; ready; no membership; suspended; chooser; preferences · AT-001; AT-002; AT-003; AT-004; AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-003; D-014 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L01 · Verified context and authorized workspace choice · Login; context switch; access change · No membership differs from failed lookup; no fallback action in another academy

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · 

Composition — Provider-owned recovery handoff with branded contextual framing, localized next step and safe return. Avoid building a parallel password database/form if Clerk owns identity.

Interactions — Start provider recovery, return from provider challenge, preserve locale and intended safe destination, recover from unavailable/expired link.

Roles — Self-service for current account identity only. No workspace grant, academy recovery or ownership transfer is implied.

Failure — Unknown identity, expired token, provider outage and unavailable configuration are explicit; do not reveal whether an email exists; return to sign-in safely.

Verify — Provider-owned recovery and expiry, generic privacy-preserving messages, EN/AR desktop/phone, keyboard, locale return, no credentials in logs.

## S64 · Membership/access state · shared · open

Original Apex reference — B · application · admin · Membership and scoped access state

Pattern and workflows — XP01 · W24

Historical mapping — admin · membership

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-001; AO-002; AO-003; AO-004; AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J01; SEC-J28 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J01-A02 · J01-A02; J28-A01 · Self / review identity fixture · signed-out; ready; no membership; suspended; chooser; preferences · AT-001; AT-002; AT-003; AT-004; AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-003; D-014 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L01 · Verified context and authorized workspace choice · Login; context switch; access change · No membership differs from failed lookup; no fallback action in another academy

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · 

Composition — Shared access state view with person, academy, role, branch/scope, status, effective dates and source of grant. Separate identity, membership, role and specific data grants.

Interactions — Inspect current membership, change context, review history or request authorized revocation; re-check current scope before each direct link.

Roles — Only authorized membership manager can mutate. Never infer a role or allow self-escalation. A Guardian link, payer grant and Trainer assignment are separate.

Failure — 401/403, no membership, suspended, revoked and failed lookup differ; remove old context and private content on revocation; no fallback academy.

Verify — Full membership categories; role/grant distinction; open tab/direct URL after revoke; old session; EN/AR, Light/Dark and audit.

## S65 · Communications compose/delivery · shared · open

Original Apex reference — B · application · communications · Compose > audience and delivery review

Pattern and workflows — XP08 · W25

Historical mapping — communications · compose

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-105; AO-106; AO-107; AO-108 · SEC-J22 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J22-A01 · J22-A01 · Audience operator fixture · draft; reviewed; queued; accepted; suppressed; disabled; unknown; failed · AT-105; AT-106; AT-107; AT-108 · D-014; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · 

Composition — Keep compose workflow planned. When approved: audience scope → exact recipient preview → content/channel/consent → schedule/send review → per-recipient outcome. Show suppression/failure distinctly.

Interactions — Draft, validate audience, preview recipient set, submit one approved send, inspect queued/accepted/failed/suppressed outcomes and manage supported preferences.

Roles — Authorized sender only; recipient scope by academy/child/current grant. Platform/academy/Guardian scopes are independent; no mass send from a prototype.

Failure — Wrong child/audience, quiet hours, bounce, duplicate, unknown and failed sends are distinct; retry only per recipient original operation; recipient changes revalidate.

Verify — D-014/D-015, reader/writer, provider delivery, consent, audience diff, dedupe, failure/retry, attachments and EN/AR.

## S68 · Native role concepts · shared · open

Original Apex reference — C · application · resources · Native concept plus mobile shell. No device capability inferred

Pattern and workflows — XP20

Historical mapping — resources · native

Requirements — N1; proposed placement pending D-018; prototype availability separate · AO-039; AO-040; AO-041; AO-042; AO-043; AO-044; AO-045; AO-046; AO-117; AO-118; AO-119; AO-120; AO-121; AO-122; AO-123; AO-124; AO-125; AO-126; AO-127; AO-128; AO-129; AO-130 · SEC-J14 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J14-A01 · J14-A01; N1-CONCEPT · Later eligible trainer/family/player concepts · unavailable offline; mixed acknowledgment/conflict/denied concept; native later · AT-039; AT-040; AT-041; AT-042; AT-043; AT-044; AT-045; AT-046; AT-117; AT-118; AT-119; AT-120; AT-121; AT-122; AT-123; AT-124; AT-125; AT-126; AT-127; AT-128; AT-129; AT-130 · D-011; D-018; D-020 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L08 · Next assigned session then usable roster · Session open; own commit; declared resume; controlled concurrent update · Current online pending/unknown/version/deadline/correction rules retained. Prepared Owner path commits approved local originals atomically;unknown retries the original;confirmed read failure remains confirmed and masks stale mark counts;known loss masks rows. Unsupported commands/roles remain online-only.

December 22 · representative preview · 

Composition — Keep native concepts in a separate roadmap/design preview. A later role-aware mobile app should reuse Apex tokens and role journeys, not assume parity with responsive web.

Interactions — Future install, permissions, offline preparation, camera/QR, sync and upgrade flows require target-platform contracts. Do not surface as working controls now.

Roles — Only approved roles and scopes. Trainer/family/player concepts do not create login, camera, offline or new account authority.

Failure — Unavailable offline, mixed ack/conflict/denied and account switch are future states, not simulated production status. Preserve exact pending originals and no cross-account drafts.

Verify — MP-B14/D-020, target-device permission, install/upgrade, camera, offline original operation, sync conflict, accessibility and release authorization.
