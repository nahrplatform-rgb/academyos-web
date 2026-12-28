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

## S06 · Platform overview `/platform` · platform · open

Original Apex reference — A · commercial · platformPage · Platform Owner > Business overview > four signals and portfolio > select Blue Wave Swim > platformPanel

Pattern and workflows — XP02 · W05

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform

Requirements — F0; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Route/authority map: docs/07-handoff/evidence/apex-phase11-platform-route-authority-2026-12-21.json. /[locale]/platform remains signed-in Academy admission; business overview is /[locale]/platform/commerce#commercial-overview. Current platform overview projection is active-platform-grant checked and limited to commercial fields. No direct implementation action ID matches S06 in app-implementation-action-matrix.csv. Screen stays open for full acceptance. Current-source P6 responsive proof: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-07/receipt.json (320/390/768/1024/1440, EN/AR, Light/Dark). Current-source P6 run 08 passed and was visually inspected. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-08/receipt.json; screenshot SHA-256 manifest is in the same directory. Rows remain open for full acceptance, route/state coverage and existing gaps. Current-source P6 run 11 now verifies overview selection → summary → explicit full billing → overview return with restored keyboard focus, EN/AR, 320/390/768/1024/1440, Light/Dark, and the Academy Owner 403/no-projection control. The selected current capture was compared with the original at 1440×900 EN Light; synthetic record values differ. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-11/receipt.json. Whole-app review recapture passed all registered groups; neither result closes S06.
Current pinned Node 24 P6 run 19 retested the six Platform Owner areas and the overview/list/detail/return path in EN/AR at five widths and Light/Dark; fresh evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-19/receipt.json and screenshots.sha256. The rendered overview was compared with the original EN desktop. S06 remains open for full implementation/hosted/device/human/Owner acceptance and unsupported operational measures.
Current-source P6 run 24 is the matched selected-overview comparison at 1440x960 EN/AR Light/Dark within the six-area, five-width matrix. The reference-aligned Contracted MRR caption is retained; the selected inspector return label now stays on one line, three utility controls stay grouped at 44px, and row focus restores on return. Receipt and captures: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/receipt.json. Current fictional amounts are not replaced with the prototype EGP values. S06 stays open for complete mapped acceptance, hosted/device/human/independent and Owner evidence.
Matched-size visual record: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/s06-visual-comparison.md. The final 1440x960 selected view is reviewed against the original; the initial wrap-defect baseline was 1440x900, so that particular before/after comparison remains explicitly partial.
23 Dec current-source Platform Owner destination replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` passed EN/AR, 1440/1024/768/390/320px, Light/Dark and normal motion with six areas, overview selection, legacy links/history, keyboard return, empty/retry and Academy Owner denial/no-projection. The matched November overview, current selected destination screens and their differences are documented in `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/comparison.md`. Current values are synthetic and not reference data. S06 remains open for unsupported operations measures and complete hosted/device/human/Owner acceptance.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec current-source overview reconciliation: docs/07-handoff/evidence/apex-phase11-s06-business-overview-source-2026-12-23.json. Reconciled the actual route distinction, current active-platform-grant checks, four displayed signals, bounded commercial rows and unavailable operations measures. The Node 24 run-03 route suite source fingerprints all match current files. No action ID, metric or permission was invented. S06 remains open for the complete task denominator, unsupported operational data and hosted/device/human/Owner acceptance.

Correction review — Review lead financial indicators and selected academy context against the original. Check return focus, active selection and lawful scope after opening billing.

December 22 · focused proposal · J02

Composition — Use the G1 commercial overview: heading/period/freshness, a restrained row of supported financial and subscription signals, actionable exception queue and academy portfolio. Selecting an academy opens the right contextual inspector; keep exact population and source caption beside every metric.

Interactions — Filter portfolio, select academy, open scoped summary, open billing explicitly, return to same filter/selection with keyboard focus restored. Claims summary goes to a filtered queue.

Roles — Platform Owner with active platform grant only. Academy Owner receives no Platform projection or write (403/no projection). Do not show unsupported operational metrics or tenant content.

Failure — Partial/missing metric is not zero or an all-clear. 503 retry preserves portfolio scope. Return from billing restores selection, scroll and focus; role revocation clears detail.

Verify — Match original at same viewport; EN/AR, 320/390/768/1024/1440, Light/Dark; selected academy, scope denial, metric population, stale/partial data, 503 retry, keyboard return and full acceptance.

## S07 · Tenant detail · platform · open

Original Apex reference — B · commercial · platformPanel · Portfolio selection > relationship summary > back to portfolio

Pattern and workflows — XP07 · W03 W05 W06

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · tenant

Requirements — F0; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Route/authority map: docs/07-handoff/evidence/apex-phase11-platform-route-authority-2026-12-21.json. Current academy selection uses the UUID query/state and preserves origin/section/history. P6 run 12 verifies Academy Owner denial (403, no projection or write) and the existing selected-academy commercial-audit read with real synthetic rows for two academies: only the selected event returns, and a 503 retry preserves the academy filter. No direct action ID matches S07. Agreement, Usage and Invoices remain mapped to tested current sections. History is partial: current commercial labels/timestamps do not reproduce the original contextual actor/title/detail timeline. Data lifecycle request/review and renewal-equivalence remain open. Full acceptance, hosted/device/human and Owner checks remain outstanding. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-12/receipt.json; action map: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-12/s07-panel-action-map.json.
Current pinned Node 24 P6 run 19 retested selected-academy detail sections, plan forms, navigation and return in EN/AR at five widths and Light/Dark; fresh evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-19/receipt.json. Form widths are compact, but some desktop whitespace remains. Existing Data lifecycle request/review and renewal-terms preview still have no authorized matching action; history stays partial. S07 remains open.
Current-source P6 run 24 retested the selected-academy summary, full billing transition, return, selected sections, history and denial/retry paths with the P6 matrix. The inspector return action is now legible at the matched 1440x960 reference size. No data-lifecycle request/review, renewal-terms preview or new permission was added; those remain unmatched and open. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/receipt.json.
22 December billing UI correction: the current selected-plan view was reflowed from two half-width stacked operations to a responsive paired desktop grid; both forms stack on narrow screens. `test_platform_destinations.mjs` passed EN/AR, 1440/1024/768/390/320px, Light/Dark, six destinations, layout/overflow, navigation, return, error/retry and Academy Owner denial. `test_platform_commerce.mjs` passed the local synthetic admission/setup, billing, prepaid proof, recovery, settlement and archive/download journey. Screenshots and receipt: docs/07-handoff/evidence/apex-phase11-platform-billing-2026-12-22/. This is partial local evidence only; original lifecycle request/review and renewal preview remain unmatched, history remains partial, and S07 stays open.
22 December follow-up: the bilingual isolated platform-commerce replay exposed the Academy Owner Plan changes panel hidden by a Platform Owner-only layout wrapper. The component now renders the existing proposal/review action for the subscribed Academy Owner; server authority and business rules are unchanged. The current synthetic commerce replay passes the Academy Owner proposal and acceptance in EN/AR. S07 remains open. Comparison and receipt: docs/07-handoff/evidence/apex-phase11-platform-billing-2026-12-22/comparison.md and receipt.json; focused replay and decision captures: docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/.
23 Dec current-source Platform Owner destination replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` passed the selected academy and billing navigation/return cases in EN/AR, five widths and Light/Dark, including error/retry and role denial. The matched composition decision is in `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/comparison.md`. The current authorized projection still has no data-lifecycle request/review action, renewal-terms preview or full actor/title/detail history, so S07 remains open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec current-source selected-academy reconciliation: docs/07-handoff/evidence/apex-phase11-s07-selected-academy-source-2026-12-23.json. Current Node 24 destination and commerce receipts cover selected academy, plan review, invoices/prepaid recovery, usage/finance, navigation/return and role denial. The history projection remains partial; data request/review and renewal preview have no approved mapped task/action. S07 remains open; no business rule, data projection or permission was added.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · focused proposal · J02

Composition — Use a persistent inspector with academy identity/status, agreement/offer version, usage and limits, invoices/claims, permitted audit history and a prominent return-to-portfolio control. Keep sensitive routine tenant content out of Platform scope.

Interactions — Open selected academy, switch inspector sections, deep-link to full billing, view agreement/usage/invoices, retry read, return to original portfolio selection.

Roles — Platform Owner only for platform detail; academy-side subscription is a separate scoped surface. Do not add data-lifecycle powers or broaden tenant visibility.

Failure — 403 returns no projection. 503 retry preserves selected academy. Unknown settlement remains uncertain and cannot be replayed as a new payment. Back restores portfolio and focus.

Verify — EN/AR, five widths, both themes; identity/UUID correctness; denial with zero data/write; selected filter after retry; agreement version; history completeness; lifecycle actions remain absent until authorized.

## S08 · Catalog / plan versions · platform · open

Original Apex reference — A · commercial · catalog · Platform Owner > Plans > Plan catalogue and version actions

Pattern and workflows — XP18 · W03 W06

Historical mapping — apps/web/src/app/[locale]/platform/commerce/page.tsx · subscription · catalog

Requirements — R1; proposed placement pending D-018; prototype availability separate · AO-073; AO-074; AO-075; AO-076; AO-077; AO-078; AO-079; AO-080; AO-081; AO-082; AO-083; AO-084 · SEC-J20 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — P6 run-03 exercised the real product catalog on the six-destination route in EN/AR, desktop/phone and Light/Dark. It checked published plan/add-on rows and keyboard switching between the Plans and Add-ons groups. Evidence: docs/07-handoff/evidence/apex-phase11-p6-platform-owner-return-2026-12-21/run-03/receipt.json and catalog captures. Drafting/retiring versions and their permission, validation and recovery paths were not exercised by this matrix; the full S08 acceptance is not mapped. Keep open. P6 run-02 rechecked catalog within the six-destination EN/AR desktop/phone Light/Dark suite. It did not exercise all draft/retire mutation permissions, validation and recovery; see docs/07-handoff/evidence/apex-phase11-p6-selected-academy-sections-2026-12-21/run-02/receipt.json. Keep open. Current-source P6 run-14 rechecked the catalog destination in EN/AR, desktop/phone, Light/Dark. Draft/retire mutation permissions, validation and recovery are not established by this run; partial only, keep open.
22 December S08 comparison and local replay: the matched November 30 Plans/Add-ons reference was rendered beside the current catalog; the December 22 preview controls and commentary remain out of the customer app. Current table keeps the original aligned offer/price/terms/status/actions hierarchy and replaces three verbose lifecycle cards with labelled counts from loaded results. Accepted-use counts and full agreement impact are absent from the permitted catalog projection; add-ons have no numeric version in that projection. Both were left unclaimed. `run-20/comparison.md` records the decision and links reference/current images. Node 24 connected commerce passed EN/AR create/publish/retire, validation, search/filter/reset, cancel, failure recovery and Academy Owner 403, alongside billing/prepaid paths. The six-destination replay passed EN/AR across five widths and both themes, including add-on-only and empty projection, history and retry. S08 stays open for missing projection/numbered add-on history, complete route-row reconciliation, hosted, device, human and Owner evidence. Receipt: docs/07-handoff/evidence/apex-phase11-s08-catalog-2026-12-22/run-20/receipt.json.
23 Dec current-source Platform Owner replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` exercised the populated Plans/Add-ons catalog, explicit tab selection and URL/history state, empty tab/catalog, desktop comparison table and narrow stacked rows in EN/AR across five widths and Light/Dark. This adds current route and layout proof only. Draft/version mutation permission, validation, interrupted save and full S08 acceptance remain open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec Node 24 current-source connected commerce route replay: the same current-source suite recorded in docs/07-handoff/evidence/apex-phase11-s02-invitation-2026-12-23/receipt.json invokes the current platform catalog and prepaid workspace test modules. It exercised plan/add-on draft, validation, create/publish/retire, cancellation, search/filter/reset, lost-reply recovery and Academy Owner 403 controls; source review inputs matched current files. The 23 Dec destination matrix remains the separate visual/layout/history/empty-state proof. S08 stays open for missing authorized accepted-use/affected-agreement and numeric add-on history data plus hosted/device/human/Owner acceptance.

Correction review — Earlier catalog cards obscured comparison. Inspect the latest candidate for aligned prices, lifecycle summary, permitted actions, add-ons-only entry, filter and recovery.

Action contract — IMP-J20-A01 · J20-A01 · Academy Owner issues a prepaid invoice, submits a private claim and reads historical records. Platform Owner reviews proof, reconciles settlement and finance and inspects the scoped audit. · unassigned, trial, due, grace, restricted, active, pending, rejected, settled, expired, superseded, expired proof, unapplied credit, uncertain outcome · AT-073; AT-074; AT-075; AT-076; AT-077; AT-078; AT-079; AT-080; AT-081; AT-082; AT-083; AT-084 · D-009; D-010 · docs/02-workflows/platform-billing.md

Loading and recovery — L13 · Current permitted plan/invoice and actionable status · Settlement; assignment; trial transition; explicit refresh · Pending proof; incompatible downgrade; unknown payment

December 22 · boundary only · J20

Composition — A single aligned catalogue table with Plans/Add-ons grouping, price/currency, limits, entitlements, effective date, version and lifecycle status. A version comparison inspector shows old/new terms and affected agreements before any publish/retire operation.

Interactions — Search/filter, compare versions, open draft editor, validate, save draft, review affected agreements, publish/retire only under approved policy. Add-ons have an explicit catalogue entry.

Roles — Platform Owner only. Existing academy agreement must retain its accepted version; new publication never silently rewrites existing contracts. Provider activation is not implied.

Failure — Validation and stale-version errors keep the original draft. Concurrent edits show conflict. Lost reply reconciles the same operation. Retiring a version must not orphan existing agreements.

Verify — Draft/retire matrix by permission, version immutability, old/new comparison, affected agreement preview, stale/concurrent/lost reply, EN/AR, five widths, Light/Dark and audit.

## S09 · Platform invoices / proof review · platform · open

Original Apex reference — A · commercial · platformPage · Platform Owner > Payment review > Payments & reconciliation > View invoice. Pending proof is B

Pattern and workflows — XP15 · W04 W05

Historical mapping — apps/web/src/app/[locale]/platform/commerce/page.tsx · subscription · proof

Requirements — R1; proposed placement pending D-018; prototype availability separate · AO-073; AO-074; AO-075; AO-076; AO-077; AO-078; AO-079; AO-080; AO-081; AO-082; AO-083; AO-084 · SEC-J20 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — P6 run-03 covers the payment-review destination and, in the current platform-commerce test, the synthetic claim queue-to-academy-to-review return path, including the disabled decision until a claim is selected. EN/AR phone and desktop states were exercised; the focused queue return is only tested in one desktop/light subcase. Evidence: docs/07-handoff/evidence/apex-phase11-p6-platform-owner-return-2026-12-21/run-03/receipt.json and scripts/apex/test_platform_destinations.mjs. Invoice/reconciliation scope and every required screen variant are not packeted. Keep open. P6 run-02 rechecked the payment-review route and the selected academy claim link, including cross-section navigation and Academy Owner 403/no-projection denial; see docs/07-handoff/evidence/apex-phase11-p6-selected-academy-sections-2026-12-21/run-02/receipt.json. The complete queue decision, persisted ledger/audit and full variant packet remain separate; keep open. Current-source P6 run-14 rechecked payment review, synthetic selected-claim navigation and Academy Owner 403/no-projection controls. Full decision, persisted ledger/audit and complete action packet remain open; partial only, keep open.
22 December S09 retest: the original Payment review reference was captured at 1440x960 EN Light and compared to the current real route. Current queue filters and selected-academy drill-in preserve the review task with available authorized data; the original settled-invoice KPI and paid rows are not in the current overview projection and were not invented. The focused destination replay passed EN/AR, five widths, both themes, queue-to-record-to-queue restoration and focus; six destination suite produced 231 screenshots and a 47.84s no-preference motion recording. A separate isolated synthetic commerce replay passed visible decision impact, accept/reject, duplicate prevention, lost-reply recovery and billing return. Evidence: docs/07-handoff/evidence/apex-phase11-payment-review-2026-12-22/. S09 remains open for complete visual/action parity, historical coverage and remaining hosted/device/human/Owner gates.
23 Dec current-source Platform Owner replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` exercised payment-review navigation, selected invoice/claim context, queue-to-academy review return, disabled decision before required selection, empty/retry and role-denial paths in the EN/AR five-width Light/Dark matrix. It does not prove every invoice/reconciliation or decision recovery case. S09 remains open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.

Correction review — Check financial summary and claim queue hierarchy against the original. Preserve real proof, decision outcomes and filtered return.

Action contract — IMP-J20-A01 · J20-A01 · Academy Owner issues a prepaid invoice, submits a private claim and reads historical records. Platform Owner reviews proof, reconciles settlement and finance and inspects the scoped audit. · unassigned, trial, due, grace, restricted, active, pending, rejected, settled, expired, superseded, expired proof, unapplied credit, uncertain outcome · AT-073; AT-074; AT-075; AT-076; AT-077; AT-078; AT-079; AT-080; AT-081; AT-082; AT-083; AT-084 · D-009; D-010 · docs/02-workflows/platform-billing.md

Loading and recovery — L13 · Current permitted plan/invoice and actionable status · Settlement; assignment; trial transition; explicit refresh · Pending proof; incompatible downgrade; unknown payment

December 22 · boundary only · J20

Composition — Decision workbench: filtered claim queue at left, selected invoice/proof and expected amount in the center, decision/reason/consequences in the right inspector. Keep actual private proof visible only to authorized reviewers.

Interactions — Select claim, compare invoice/proof/amount/currency, inspect history, accept or reject with reason when authorized, return to queue preserving filter and focus.

Roles — Platform Owner reviewer only. Academy Owner submits proof and sees own claim status, not reviewer controls. Never merge family payments with platform prepaid invoices.

Failure — No selection disables decision. Rejected claim explains reason and permitted resubmission; duplicate or unknown outcome reconciles original claim. Stale evidence blocks decision and returns to refreshed queue.

Verify — EN/AR, 320–1440, Light/Dark; evidence access denial; approve/reject audit; duplicate prevention; original-operation recovery; queue return; invoice/settlement arithmetic and hosted proof separate.

## S10 · Operational jobs / audit · platform · open

Original Apex reference — C · application · services · Compose job receipt and audit from service detail and directory filters

Pattern and workflows — XP19

Historical mapping — services · audit

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Route/authority map: docs/07-handoff/evidence/apex-phase11-platform-route-authority-2026-12-21.json. Existing #commercial-demos-audit/#commercial-audit exposes only platform_commerce/platform_prepaid audit events through x30_commercial_audit with 20-row cursor pagination and active platform-grant enforcement. It does not provide general job/service/status/time/cost/recovery/incident data. No direct action or workflow ID matches S10; no unrelated action assigned. Screen stays open. Current-source P6 responsive proof: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-07/receipt.json (320/390/768/1024/1440, EN/AR, Light/Dark). Current-source P6 run 08 passed and was visually inspected. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-08/receipt.json; screenshot SHA-256 manifest is in the same directory. Rows remain open for full acceptance, route/state coverage and existing gaps. Current-source P6 run 11 refreshed the commercial audit rendering and EN/AR/responsive/theme checks, but it still supplies only commercial audit events. General jobs, service health, cost, incidents and recovery remain outside the available authorized projection; receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-11/receipt.json. No action ID is assigned.
Current pinned Node 24 P6 run 19 refreshed commercial-audit rendering and retry/role denial checks in the full Platform Owner matrix; receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-19/receipt.json. Existing audit contains commercial events only; no general job/service/health/cost/incident/recovery projection is available. S10 remains open.
Current-source P6 run 24 rechecked Demos and commercial audit in the full bilingual responsive/theme matrix, including error/retry and Academy Owner 403/no-projection. This confirms only the current commercial-audit surface; no job/service/health/cost/incident/recovery projection exists or was added. Receipt: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-21/run-24/receipt.json. S10 stays open.
Current-source run 08 passed the Platform Owner route matrix (EN/AR, five widths, Light/Dark), including filtered commercial-audit failure/retry, selected-academy scoping, exact clipboard copy, and Academy Owner denial for platform finance, audit and demo creation. Normal-motion demo lifecycle playback also passed in EN desktop and AR RTL phone, including localized hold/reactivate/delete audit labels and browser Back return. Receipt and comparisons: docs/07-handoff/evidence/apex-phase11-s10-demos-audit-2026-12-22/run-08/receipt.json and comparison.md. S10 remains open: the permitted audit projection omits actor, and general jobs/health/cost/incident/backup/recovery projections are unsupported. Do not infer closure from these partial local results.
23 Dec current-source Platform Owner destination replay: `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/run-03/receipt.json` passed Demos and audit navigation, synthetic lifecycle, scoped audit, denial, empty/retry and return checks in EN/AR, five widths and Light/Dark with normal motion. The matched comparison is in `docs/07-handoff/evidence/apex-phase11-platform-destinations-2026-12-23/comparison.md`. Current audit is limited to commercial events; jobs, service health, cost, incidents, backup and recovery projections remain unsupported. S10 remains open.
The 23 Dec Node 26 run-02 captures are retained as diagnostic only after the incorrect PATH was detected; the accepted current-source route result is the Node 24 run-03 receipt.
23 Dec current-source audit reconciliation: docs/07-handoff/evidence/apex-phase11-s10-audit-source-2026-12-23.json. Reconfirmed that the current route returns commercial/prepaid events only, with active Platform Owner grant enforcement, cursor/filter and no general jobs/health/cost/incidents/backups/recovery. The Node 24 run-03 route suite covers current Demos/audit navigation, retry and denial. The 21 Dec route map is historical for source fingerprints. S10 remains open; no new data source or permission was added.

Correction review — Separate supported demos and audit from missing operational projections. Do not simulate provider health or jobs.

December 22 · boundary only · 

Composition — Do not draw a fictional operations console. Keep current commercial audit as a clearly labeled filtered event view. A future job/audit workspace should separate job runs, event history, service observations, incidents and restoration evidence, each with source/freshness.

Interactions — Filter by event type, academy, actor, operation ID and date when those fields exist; inspect redacted detail; copy correlation reference; retry read only. No operational mutation until contracts exist.

Roles — Platform Owner with explicit platform grant. Redact private tenant payloads and secrets; commercial event audit is not a general audit authority.

Failure — Collector unavailable versus service outage; stale vs current; cursor retry preserves filters. An unknown job outcome is not marked failed or retried blindly.

Verify — Current commercial audit stays scoped; no invented health metrics. Future surface requires authoritative job projection, freshness, redaction, pagination, retry and security review.

## S11 · Owner workspace · academy · open

Original Apex reference — A · application · home · Academy Owner > Today > scoped sessions and briefing

Pattern and workflows — XP03

Historical mapping — home

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — The refreshed experience-projections and Owner Today evidence includes current rendered EN/AR states; the 21 Dec integrated receipt records the final shared-capture repair and hashes. Evidence: docs/07-handoff/evidence/apex-phase11-integrated-recheck-2026-12-21/receipt.json and owner-home-en-1440.png / owner-home-ar-390.png. This broad Owner workspace screen has no direct action ID, and its exact task denominator and required variants are not reconciled. Keep open.
Current-source matched Owner Today check (22 Dec 2026): compared the rendered Nov 30 home with current EN desktop 1440x1000 and AR RTL phone 390x844. The current projection shows synthetic sessions and actionable task counts; scheduled-place and occupancy values remain unknown because the authorized projection does not supply them. Corrected the unselected preview pane heading to Next published session. Evidence and hashes: docs/07-handoff/evidence/apex-phase11-s11-owner-today-2026-12-22/receipt.json and comparison.md. The current local synthetic Owner Today-to-Attendance suite passed 29 cases and --check, including return, denial, storage failure and original-operation recovery. The refreshed 22-group review, 12 static entry variants, 88 theme checks, experience-map generation/check and whitespace check passed. This does not close S11: complete action/variant denominator, matching data, hosted/device/human/Owner evidence remain open. S23 remains deferred and EX remains held.
23 Dec current-source refresh: the prior S11 component receipt fingerprinted stale experience-workspace.tsx and globals.css. A new pinned Node v24.14.0 run of scripts/experience-projections/test_ui.mjs passed against the current component and CSS; current Owner Today EN desktop/AR phone, role-home, theme and Calendar captures plus source/screenshot hashes are in docs/07-handoff/evidence/apex-phase11-s11-current-2026-12-23/. The 29-check connected Owner Today-to-Attendance route suite was also rerun and its --check passes against current hashes. This is local synthetic evidence only. S11 remains open for complete action/variant denominator, unsupported projections, hosted/device/human and Owner acceptance.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · focused proposal · 

Composition — Apex daily workspace: date + authorized branch + quick create, supported summary signals, broad chronological session timeline and trailing actionable attention. History below. Avoid repeated cards and duplicate Today/Tasks destinations.

Interactions — Open a session/attention item to its source, complete one permitted action, refresh authoritative counts and return to same day/branch/scroll.

Roles — Academy Owner; any Manager view must be explicitly scoped and server-authorized. Branch selector only when multiple authorized branches exist.

Failure — Failed branch read is not an empty day. Partial widgets fail independently. Midnight, branch change and reschedule preserve correct date/timezone and safe return.

Verify — Exact task denominator; EN/AR and full width/theme/phone matrix; branch scoping; failed read vs empty; date rollover; drill-to-source and return; keyboard and focus.

## S12 · Manager workspace · academy · open

Original Apex reference — C · application · resources · Manager concept plus scoped Owner home. Existing manager access is task-scoped in class media; no general workspace and no inherited Owner permissions

Pattern and workflows — XP03 · W24

Historical mapping — resources · manager

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Current-source audit 2026-12-23: the product accepts manager membership and has task-scoped Manager behavior in class-media and gallery routes. There is no dedicated Manager workspace/home route, no S12 action mapping, and the existing route checks do not define a general workspace or imply Owner authority. November marks the Manager concept as not an enabled production capability; December says Manager concept plus scoped Owner home with no inherited permissions. Evidence: docs/07-handoff/evidence/apex-phase11-s12-manager-scope-2026-12-23.json. Keep S12 open pending a bounded approved workflow, policy, data operation and server-side capability.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

December 22 · representative preview · 

Composition — Keep S12 blocked from normal navigation until a delegated Manager contract is accepted. Once approved, reuse Owner components but show only server-authorized assigned scope and a capability-driven landing page.

Interactions — Only explicitly assigned tasks/actions; scope-aware lists and filters; no generic role switcher that fabricates powers.

Roles — No inherited Owner permissions. Do not create accountant/receptionist/branch-admin roles by implication. Existing grants and D-003/D-021 remain authoritative.

Failure — Revoked scope clears open tabs, saved filters and direct links. Dirty forms stop safely; return to permitted landing. Zero scope is distinct from failed lookup.

Verify — Permission matrix before UI; same synthetic records as Owner; denied server response, count/search/deep-link leakage, role change while open, last-owner and self-escalation controls.

## S13 · Setup checklist · academy · open

Original Apex reference — B · application · admin · Setup checklist and first incomplete step

Pattern and workflows — XP08 · W02

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · setup

Requirements — F0; P1; proposed placement pending D-018; prototype availability separate · AO-003; AO-004; AO-011; AO-012; AO-019 · SEC-J04 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Compared the November 30 interactive checklist and December 22 setup contract with current Academy Owner source. Fixed and replayed crowded progress labels and inline form fields. Current evidence links exact reference/current images, focused Node 24 synthetic UI recovery test and the 22-group review at current product-source fingerprints. S13 remains open for complete screen/action/role variants, branch and timezone/DST cases, hosted identity/RLS, installed device, screen-reader, human and Owner acceptance. See docs/07-handoff/evidence/apex-phase11-s13-setup-2026-12-23/run-04/current-source-evidence.json.

Correction review — The saved setup summary previously repeated long values in the progress row and branch/timezone field labels shared a line with controls. Current Node 24 replay separates step status, keeps values in the saved summary, and stacks fields. See docs/07-handoff/evidence/apex-phase11-s13-setup-2026-12-23/run-04/comparison.md. Full route/state/role, timezone boundary, hosted, device, screen-reader, human and Owner proof remain open.

Action contract — IMP-J04-A01 · J04-A01 · Academy Owner · draft; validation; saved; stale; restricted · AT-003; AT-004; AT-011; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A02 · J04-A02 · Academy Owner · draft; validation; saved; restricted · AT-003; AT-004; AT-012; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A03 · J04-A03 · Academy Owner · incomplete prerequisites; review; initial complete · AT-011; AT-019 · M1-S · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

December 22 · representative preview · J02, J04

Composition — Resumable setup checklist with persisted completion state, current academy identity and ordered required steps. Separate profile, branches/sports, timezone and optional details. Show why a step is required.

Interactions — Save each step, continue, leave and resume from first incomplete persisted item, review before final completion.

Roles — Academy Owner controls setup. Invitee accepts only their own invitation. Do not let setup imply a new Manager grant or auto-create unapproved branches/sports.

Failure — Partial save retains valid fields. Lost reply reopens the original operation; timezone changes protect existing dated records. Failed downstream steps do not erase completed steps.

Verify — EN/AR, phone/desktop, reload/resume, partial failure, duplicate create, timezone and branch references, invitation wrong identity, focus and authorized setup completion.

## S14 · Academy settings · academy · open

Original Apex reference — B · application · admin · Academy settings > permitted edit

Pattern and workflows — XP23

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · settings

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-003; AO-004; AO-011; AO-019 · SEC-J04 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Source/route reconciliation found no general Academy settings route or settings mode. The academy root route renders the authorized initial setup flow. `/attendance/settings` is a separate attendance control surface. Existing M1 action contracts support the bounded Academy Owner initial branch/timezone, bilingual sport and completion actions; they do not authorize general profile, locale, operating-rule or Manager-delegated writes. See docs/07-handoff/evidence/apex-phase11-s14-settings-source-2026-12-23.json. Keep S14 open and gated; do not add fields/actions without accepted schema and permission contracts.

Correction review — No general Academy settings route or settings mode exists in current source. The bounded initial setup actions do not authorize profile, locale, operating-rule or Manager-delegated settings. Keep S14 open and gated; see docs/07-handoff/evidence/apex-phase11-s14-settings-source-2026-12-23.json.

Action contract — IMP-J04-A01 · J04-A01 · Academy Owner · draft; validation; saved; stale; restricted · AT-003; AT-004; AT-011; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

December 22 · representative preview · J04

Composition — Grouped academy settings: identity/profile, locale/timezone/operating rules, authorized branch/sport configuration. Use paired forms only where fields are independent; preserve compact Apex form density.

Interactions — Edit, validate dependencies, preview impact, save once, cancel/reset and inspect last saved state.

Roles — Academy Owner; Manager only for explicitly delegated fields. Platform settings are separate. Do not introduce season, resource or contact writes without schema/contract evidence.

Failure — Dirty close guard, stale conflict, failed save and 403 clear unauthorized edits; retain safe drafts only within the same identity/context.

Verify — Field/permission inventory; EN/AR and 320–1440; validation and dependency cases; conflict/retry; denied context; reload persistence and historical schedule stability.

## S15 · Branches and sports · academy · open

Original Apex reference — B · application · admin · Branches and sports > selected resource

Pattern and workflows — XP23

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · branches

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-003; AO-004; AO-011; AO-012; AO-019 · SEC-J04 · M1 accepted; full sports catalog/archive later

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Compared the November 30 illustrative/read-only two-branch table and December 22 contract with the current Academy Owner setup and enabled-sports view. Local Node 24 component replay confirmed enable of the supported second sport and persistence after reload; disposable PostgreSQL EX-17 and M1 boundary tests passed supported-key/idempotency, historical-program, wrong-role, wrong-academy, conflict and recovery checks. Current source lacks a general branch directory/selection and archive workflow, so those remain open. No Manager grant or broader branch action was inferred. See docs/07-handoff/evidence/apex-phase11-s15-branches-2026-12-23/run-01/comparison.md and current-source-evidence.json.

Correction review — November shows illustrative branch rows and sports. Current source supports one initial branch/timezone plus enabled football/swimming in the Academy Owner setup path, not the requested multi-branch selected-resource directory or archive flow. Keep this open until accepted actions/data/permissions exist. See docs/07-handoff/evidence/apex-phase11-s15-branches-2026-12-23/run-01/comparison.md.

Action contract — IMP-J04-A01 · J04-A01 · Academy Owner · draft; validation; saved; stale; restricted · AT-003; AT-004; AT-011; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A02 · J04-A02 · Academy Owner · draft; validation; saved; restricted · AT-003; AT-004; AT-012; AT-019 · M1-R · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J04-A03 · J04-A03 · Academy Owner · incomplete prerequisites; review; initial complete · AT-011; AT-019 · M1-S · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

December 22 · representative preview · J04

Composition — Sport and branch directory with selected resource inspector. Model facilities by enabled sport (e.g. pitch or pool/lane only where supported by the product model), not a football-only fixed form.

Interactions — Enable an existing supported sport, create/select branch or resource only where contracted, inspect dependencies, archive only after affected programs/records are reviewed.

Roles — Academy Owner; delegated Manager only with explicit permission. Current sport/branch changes must not rewrite historical programs or infer inventory permissions.

Failure — Referenced resource cannot be silently removed. Failed save retains selection; stale branch/sport change shows dependency conflict and returns to selected resource.

Verify — Actual schema/field adoption first; multi-sport/multi-branch limits, historical data, archive dependencies, role denial, EN/AR/RTL and mobile form.

## S16 · People directory · academy · open

Original Apex reference — A · application · directory · Players > first of 16 > Profile > Close panel

Pattern and workflows — XP05 · W09

Historical mapping — apps/web/src/components/people-workspace.tsx · players

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-013; AO-016; AO-020 · SEC-J06 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current people group uses `scripts/people/test_ui.mjs` (SHA256 58ae2b830cd2d65bc94327a8a2c0901455981c7f1e863105debef8f58faf4078) and covers the player directory, pagination, profile open/close, focus return, search, refresh, denial and retry in a synthetic React/transport harness. The 21 Dec integrated receipt confirms this exact group passed and the shared capture helper fingerprint. The whole S16 route/action denominator and all eight visual variants are not reconciled; keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A01 · J06-A01 · Operator fixture · validation; possible duplicate; saved unverified contact · AT-013; AT-016 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J06-A02 · J06-A02 · Operator fixture · import preview; eligible/duplicate/invalid; partial; reconcile; archive/restore · AT-013; AT-020 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J06

Composition — XP05 directory: heading/create, scoped search and filters, population/result count, stable rows, status and compact trailing inspector. Clearly label current page vs complete results.

Interactions — Search, filter, page, select profile, close/back and restore exact query/row/focus. Keep registration separate from duplicate resolution and enrollment.

Roles — Owner and any explicitly scoped Manager; only permitted identifiers. Hide payer/medical/private fields in list previews.

Failure — No matches differs from failed query. 401 masks private result; obsolete selection aborts; current 403 clears old data; retry preserves query and confirmed create.

Verify — Same-name duplicates, pagination, stable sort, loaded-subset label, selection A→B race, no result, denied/revoked, retry, focus return and EN/AR phone/desktop.

## S17 · Player profile · academy · open

Original Apex reference — B · application · panelContent · Players > selected athlete > Profile > return to same row

Pattern and workflows — XP07 · W09 W12

Historical mapping — apps/web/src/components/people-workspace.tsx · players · profile

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-013; AO-016 · SEC-J06 · D-004; D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current people group exercises selected-player profile entry and return to the same directory context, including current-read and denial/retry cases; `scripts/people/test_ui.mjs` and the integrated 21 Dec receipt are the evidence. The UI harness uses fictional identity/transport and is not the actual route/API authorization boundary. Full profile task scope, direct-link and all eight visual variants are not packeted. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A01 · J06-A01 · Operator fixture · validation; possible duplicate; saved unverified contact · AT-013; AT-016 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J06, J07

Composition — Durable player identity header with enrollment and lifecycle summary; contextual tabs for permitted profile, guardian links, attendance, published development, permitted finance/documents and history. No decorative overview overload.

Interactions — Open event/program/guardian relation from context and return to identical directory row/filter. Use stable player ID and separate subflows.

Roles — Owner/authorized Manager. Expose only allowed child and payer fields. Protect QR; no unrelated medical or sibling detail.

Failure — Archived/out-of-branch and revoked-link deny direct URL; stale panel clears; partial tab failure does not imply empty profile; Back restores directory state.

Verify — Direct-link and cross-branch denial; exact selected row/query after return; fields by role; archive; guardian/payer separation; reload; EN/AR responsive focus.

## S18 · Add/edit player · academy · open

Original Apex reference — B · application · admin · Player edit and validation using existing form controls

Pattern and workflows — XP08 · W09

Historical mapping — apps/web/src/components/people-workspace.tsx · admin · player-edit

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-013; AO-016; AO-020 · SEC-J06 · D-004; D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current people UI group covers bilingual alternate-name/name-correction flows, original-operation recovery and selected lifecycle actions. Source exposes name correction and archive controls, not a general player-edit form covering all S18 fields. Evidence: scripts/people/test_ui.mjs and the `people` result in docs/07-handoff/evidence/apex-phase11-integrated-recheck-2026-12-21/receipt.json. Full edit scope, current server permission/validation and all row variants remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A01 · J06-A01 · Operator fixture · validation; possible duplicate; saved unverified contact · AT-013; AT-016 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J06-A02 · J06-A02 · Operator fixture · import preview; eligible/duplicate/invalid; partial; reconcile; archive/restore · AT-013; AT-020 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J06, J07

Composition — Identity-first guided edit: required academy fields, validation and duplicate candidates before creation; separate sections for family relationship and enrollment. Only fields present in accepted field contracts.

Interactions — Create or correct once, inspect possible duplicates, save and reopen same record. Family link and enrollment are independent recoverable steps.

Roles — Owner and authorized Manager only for allowed fields. No inferred medical, guardian consent, payer or protected identifier editing.

Failure — Duplicate collision, invalid row, timeout and unknown save preserve safe fields and reconcile same original operation. Do not create duplicate after lost reply.

Verify — Field adoption trace; duplicate and same-name cases; role validation; API denial; lost reply; preserved valid values; reopen persisted record; import separate from create.

## S19 · Guardian relationship · family · open

Original Apex reference — B · application · panelContent · Player > linked guardian details. Grant decisions remain separate

Pattern and workflows — XP21 · W10 W11 W24

Historical mapping — apps/web/src/components/guardian-workspace.tsx · players · guardians

Requirements — P1/R1; proposed placement pending D-018; prototype availability separate · AO-014; AO-015; AO-016 · SEC-J07 · D-004; D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current `guardians` journey uses `scripts/guardians/test_ui.mjs` (SHA256 34e4bb2ac1089d2a409227b1b9c29ec57c28aa18f727c7f17186f66b08d18b50) and covers Owner appointment, recipient review/acceptance, the minimal linked-player view, ending/revocation, denial and identity-change clearing with fictional session/transport adapters. The narrow I2b implementation and prior synthetic hosted acceptance remain scoped evidence in docs/07-handoff/i2b-guardian-implementation.md. Real-family scope, separate consent/payer grants, direct route authority and all eight row variants remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J07-A01 · J07-A01; J07-A02 · Operator / recipient fixtures · pending; evidence review; verified; ended · AT-014; AT-015; AT-016 · D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · J07

Composition — Relationship detail should show adult identity, exact child, academy, invitation/access state and each independent grant in separate rows. Never compress all access into a single “guardian” badge.

Interactions — Initiate/review invitation, accept, see permitted linked player, separately request/review each scoped grant, end/revoke relationship and inspect history.

Roles — Owner/authorized Manager initiates; Guardian sees only verified linked child and separately granted training/development/finance/media. Acceptance is not consent or payer authority.

Failure — Wrong adult/child, disputed authority, expired link, sibling boundary and revoked relationship must deny direct links and open tabs; return to same player profile without residual child data.

Verify — Two linked children with unequal grants; unrelated adult; payer-only; revoked; old URL; open tab; post-revocation export/media; source/action evidence and Owner acceptance.

## S20 · Staff directory/profile · academy · open

Original Apex reference — B · application · directory · Staff list > staff context and assignment

Pattern and workflows — XP05 · W07 W08 W23 W24

Historical mapping — apps/web/src/components/trainer-workspace.tsx · staff

Requirements — F0/P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-017; AO-018 · SEC-J05; SEC-J08 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — Current route source maps `/workspace/[academy]/staff` to `TrainerWorkspace` in Owner mode. The 21 Dec trainers group test (scripts/trainers/test_ui.mjs, SHA256 f9c4fecc7fa113bd3c64dbca6ec5e37f1472dc1554358d9b40c95648381b3ce9) exercises a narrow Trainer appointment directory, recipient acceptance, staff profile and end-access recovery through synthetic session/HTTP adapters. This is not the full staff list, assignments or permission matrix. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J05-A01 · J05-A01; J08-A01 · Operator / platform recovery fixture · pending staff; branch transfer; revoked; ownership case · AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-017; AT-018 · D-003 beyond M1; D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

December 22 · representative preview · J05, J08

Composition — Staff directory distinguishes employment/staff record from account identity. Show branch, sport/capability, assignment, invitation and access status; compensation appears only in its own authorized workspace.

Interactions — Search staff, open profile, assign branch/sessions under existing rules, invite/revoke and return to same directory selection.

Roles — Owner; Manager only with explicit delegated staff scope. Trainer may access only own appointment and assigned work, never full staff or peer pay.

Failure — Pending/expired invite, branch transfer, revoked access and stale tabs remain distinct; old trainer loses assignment-based access; return clears unauthorized detail.

Verify — Full staff population and source mapping; Owner/Manager denial matrix; branch change; invitation/revocation; stale open tabs; peer compensation denial; EN/AR responsive.

## S21 · Roles and invitations · academy · open

Original Apex reference — B · application · admin · Roles and invitations > review scope

Pattern and workflows — XP08 · W07 W24

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · admin · roles

Requirements — F0/P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-017; AO-018 · SEC-J03; SEC-J05; SEC-J08 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — The current trainers component test exercises explicit fictional Trainer appointment review/acceptance, recipient scope, end/revoke and recovery. It does not provide the broader roles/invitations scope in IMP-J05-A01: D-003 beyond M1 and D-021 remain unresolved. Evidence: the `trainers` group in docs/07-handoff/evidence/apex-phase11-integrated-recheck-2026-12-21/receipt.json and scripts/trainers/test_ui.mjs. No role grant was added. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J03-A03 · J03-A03 · Platform Owner · queued; failed; unknown; revoked; reissue · AT-005; AT-006; AT-008 · M1-I · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Action contract — IMP-J05-A01 · J05-A01; J08-A01 · Operator / platform recovery fixture · pending staff; branch transfer; revoked; ownership case · AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-017; AT-018 · D-003 beyond M1; D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

December 22 · representative preview · J03, J05, J08

Composition — Roles and invitations table with person, current membership, role, academy/branch scope, invitation lifecycle and grant history. Put permission explanation before confirmation.

Interactions — Invite, inspect recipient and requested scope, resend/revoke/expire; change only existing supported role/scope; show affected active sessions and return.

Roles — Owner can manage accepted grant boundaries only where authorized. No self-escalation, no last-owner removal, no Manager authority inferred, no role change via visual control alone.

Failure — Wrong identity, expired/consumed invite, delivery pending, last Owner and stale session each get distinct handling; re-open same invite or return to list retaining filters.

Verify — Permission contract first; last-owner/self-escalation tests; stale session; wrong recipient; invite lifecycle; branch-level denial; delivery truth; history and audit.

## S22 · Programs · academy · open

Original Apex reference — B · application · programsView · Programs > selected program > dated session

Pattern and workflows — XP05 · W12 W13

Historical mapping — programs

Requirements — P1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-027; AO-029 · SEC-J09 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — The current Programs real-React component run (`scripts/programs/test_ui.mjs`, SHA256 6d535a985bd42d91898fff8063862f7183db28e88609b07ddb513947d7fe786b) passes in the 21 Dec integrated receipt and focused rerun under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/programs/production/`. It covers the 40-date synthetic draft, review, save, date list, direct selected-program entry, EN/AR Back-to-Today hrefs, stale preview, denial, retry and lost-operation recovery. Identity/HTTP are synthetic; this is not Next route/API/database/hosted authority proof, nor all required row variants. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J09-A01 · J09-A01 · Current Academy Owner; synthetic initial branch/sport only · draft; two-date preview; confirmation; generated · AT-021; AT-022; AT-027; AT-029 · Scheduling policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J09

Composition — Program directory with sport/season (only where supported), state, branch/resource, coach and roster summary. Program detail separates plan/recurrence, generated dates, enrollment, publication and history.

Interactions — Create draft → preview full period → review generated dates/capacity → save/publish through supported contract → open dated session and return to same program/date.

Roles — Owner; Manager only with existing approved action. Trainer sees assigned published program schedule, not program administration. Sport type must not imply unsupported resource fields.

Failure — Timezone/date-generation failure retains draft; duplicate dates and capacity conflicts are visible; published history is retained; return to exact program/date.

Verify — 40-date scenarios, varying weekday/time, timezone/DST, failure and pause/resume, direct session identity, role denial, EN/AR and phone/desktop.

## S23 · Calendar · academy · open

Original Apex reference — A · application · calendar · Calendar > weekGrid > dated session > return to same week

Pattern and workflows — XP09 · W13 W14 W15

Historical mapping — calendar

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-023; AO-024; AO-025; AO-026; AO-027; AO-028; AO-029; AO-030; AO-031; AO-032; AO-033; AO-034 · SEC-J09; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Matched November 30 original and current Calendar renders and replay: `docs/07-handoff/evidence/apex-phase11-calendar-2026-12-22/comparison.md`. The original standalone app showed 29 session records; its first published session was opened in EN desktop and RTL phone, with normal motion, detail, actual Back semantics and return to weekly briefing. `original/receipt.json` records source/capture hashes and no browser errors. Current React component test `scripts/experience-projections/test_operations_calendar.mjs` (SHA256 37a5812788f7c0b43460fd5d16444f0e595a2e2bce092784f564b8b63f4811e0) passed 32 EN/AR × Light/Dark × 320, 360, 390, 768, 1024, 1280, 1440 and 1600 layouts, with normal motion, keyboard/pointer selection, focus-preserving Back, bounded period reads, empty/unavailable/denied/partial and moved/cancelled cases, long Arabic and touch targets. It uses a synthetic component transport; it does not navigate the actual localized Next date route under a signed-in Owner or establish production data/permission. Desktop link repetition was corrected by keeping Calendar in the workspace rail and moving Programs to the existing header actions; both links remain in the mobile row. Owner's 19 Dec deferral of calendar-wide exception/completion indicators remains in force; do not add/infer a broader projection or exception authority. Keep S23 deferred and open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J09-A01 · J09-A01 · Current Academy Owner; synthetic initial branch/sport only · draft; two-date preview; confirmation; generated · AT-021; AT-022; AT-027; AT-029 · Scheduling policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J11-A02 · J11-A02 · Operator fixture · scope preview; substitution; cancellation; unresolved reschedule · AT-021; AT-022; AT-023; AT-024; AT-025; AT-026; AT-027; AT-028; AT-029; AT-030; AT-031; AT-032; AT-033; AT-034 · D-006; D-012 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · focused proposal · J09, J11

Composition — Apex Scheduling Studio: period controls, resource/trainer/program filters, calendar canvas and adaptive contextual inspector. Use day/week/month/agenda only where supported; preserve current owner projection and do not add deferred aggregate signals.

Interactions — Navigate date, select occurrence, open session and return same date/scroll/focus. Filters are explicit and scope-preserving; drag actions remain preview/confirm only if approved.

Roles — Owner calendar scope, current authorized branch; Trainer sees assigned resources; Guardian only approved child schedule. No cross-role projection leakage.

Failure — Moved/cancelled/unavailable/partial states differ. Keep stale revision from committing; preserve selected occurrence; no invented “all clear” or exceptions summary.

Verify — Current 24-case matrix; selection/return; timezone; RTL; 320–1600; Light/Dark; conflicts and state labels; confirm deferred S23 indicators remain absent.

## S24 · Session detail · academy · open

Original Apex reference — B · application · panelContent · Calendar > session detail > return to date

Pattern and workflows — XP10 · W08 W13 W14 W15 W16 W23

Historical mapping — calendar · session

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-023; AO-024; AO-025; AO-026; AO-027; AO-028; AO-029; AO-030; AO-031; AO-032; AO-033; AO-034 · SEC-J10; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — The 21 Dec isolated real-Next continuity run in `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/next-continuity-final/` exercised the localized date-planning route from Calendar and Back for EN/AR desktop/phone, retained the selected occurrence/group, and reopened after reload. The route uses a fictional identity/API adapter; an earlier Arabic Appearance keyboard run failed once, then diagnostic and clean runs passed all four cases; the first failure remains preserved under `next-continuity/` and its cause is unconfirmed. The focused Calendar component evidence is linked under S23. Full authenticated identity, all row variants and complete visual/reference comparison remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J10-A01 · J10-A01; J11-A01 · Current Academy Owner; private synthetic dated planning only · empty; enrolled; full; duplicate; dated assignment · AT-023; AT-024; AT-025; AT-027; AT-034 · Scheduling/fee policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J11-A02 · J11-A02 · Operator fixture · scope preview; substitution; cancellation; unresolved reschedule · AT-021; AT-022; AT-023; AT-024; AT-025; AT-026; AT-027; AT-028; AT-029; AT-030; AT-031; AT-032; AT-033; AT-034 · D-006; D-012 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J09, J10, J11, J12

Composition — Session detail is occurrence-centric: event ID, program, sport, date/time/timezone, branch/resource, assigned trainer, publication/lifecycle, eligible roster and next permitted action. A day is not a session.

Interactions — Open exact occurrence from calendar/program/trainer view; inspect roster; jump to attendance or change review only if authorized; return to originating date and filter.

Roles — Owner/authorized Manager for management; Trainer only active assigned occurrence; Guardian/Player only published permitted fields. No roster-wide family exposure.

Failure — Cancelled, moved, replaced, unpublished, revoked assignment and duplicate same-day sessions are distinct. Stale data blocks writes; return retains occurrence and origin.

Verify — Stable event IDs; multiple sessions same date; timezone/midnight; direct route; EN/AR; phone; assignment change; reload; focus and exact opener return.

## S25 · Schedule/change review · academy · open

Original Apex reference — B · application · planning · Planning > change > impact review

Pattern and workflows — XP15 · W13 W14 W15

Historical mapping — planning · change

Requirements — P1; P1/R1; proposed placement pending D-018; prototype availability separate · AO-021; AO-022; AO-023; AO-024; AO-025; AO-026; AO-027; AO-028; AO-029; AO-030; AO-031; AO-032; AO-033; AO-034 · SEC-J09; SEC-J11 · D-006; D-012

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current `scripts/session-changes/test_ui.mjs` (SHA256 0102a34e72c2e32e6760fd7a27e1566296cfca25729249effc1436092aada0c2) passed in the integrated receipt and focused production run; saved captures/JSON are under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/session-change/`. It covers move/cancel impact review, stale, denied, published-lock and domain refusal, original-operation recovery, failed read, EN/AR and 320/360/926/1440 widths. The connected browser workflow passed both locales using the disposable local PG fixture; see `connected-schedule-browser.txt`. These are synthetic/component or local-fixture checks, not this change route's hosted authority or the complete row variants. Keep open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J09-A01 · J09-A01 · Current Academy Owner; synthetic initial branch/sport only · draft; two-date preview; confirmation; generated · AT-021; AT-022; AT-027; AT-029 · Scheduling policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Action contract — IMP-J11-A02 · J11-A02 · Operator fixture · scope preview; substitution; cancellation; unresolved reschedule · AT-021; AT-022; AT-023; AT-024; AT-025; AT-026; AT-027; AT-028; AT-029; AT-030; AT-031; AT-032; AT-033; AT-034 · D-006; D-012 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J09, J11

Composition — Decision review with old vs proposed time/resource/coach, affected roster and downstream impact, reason and clear confirmation. Keep impact summary compact and evidence directly beside the change.

Interactions — Choose one occurrence or explicitly contracted series scope; preview conflicts; enter reason; confirm once; review receipt/history; return to same date/session.

Roles — Owner and only authorized Manager. Trainer requests or views changes only within current assignment contract; no inferred ability to move sessions.

Failure — Stale preview, concurrent change, published lock, conflict, timezone/coverage collision and lost reply preserve original event. Cancel review without mutating.

Verify — Impact calculations, exact series scope, overlap, overnight, published-lock, duplicate request, same-original recovery, denial and selected-date return.

## S26 · Roster editor · academy · open

Original Apex reference — B · application · planning · Planning > roster and eligibility

Pattern and workflows — XP05 · W08 W12 W16

Historical mapping — planning · roster

Requirements — P1/R1; proposed placement pending D-018; prototype availability separate · AO-023; AO-024; AO-025; AO-027; AO-034 · SEC-J10; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current S26 evidence is partial. `scripts/planning/test_ui.mjs` passed in production React mode with synthetic identity/HTTP adapters; its receipt and EN/AR desktop/phone captures are under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/planning-ui/production/`. It covers roster add/remove, review, capacity and staff eligibility, stale/denied/published states, candidate-read errors, lost-reply and same-original recovery, plus return and identity-change guards. `scripts/planning/test_api.mjs` passed against the actual planning API route/gateway with synthetic providers (18 budget failures, 3 invalid bodies and cross-origin refusal); output is in `planning-api.log`. `scripts/planning/test_boundary.py` passed 50 disposable PostgreSQL 17 cases on a clean rerun, including atomicity, capacity/duplicate and last-place race, overlap, role/scope denial, eligibility, bounded reads, SQL budgets, ACL and save/cancel/staff-ending races; the first run's process result was inconsistent with its captured all-pass log, so it was rerun and exited 0. The date-planning route calls `auth.protect()` and validates academy/program UUIDs, but no authenticated real Next route session was exercised here. All row variants, full original-screen comparison, hosted identity and complete Owner acceptance remain open. Keep S26 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J10-A01 · J10-A01; J11-A01 · Current Academy Owner; private synthetic dated planning only · empty; enrolled; full; duplicate; dated assignment · AT-023; AT-024; AT-025; AT-027; AT-034 · Scheduling/fee policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J10, J11

Composition — Roster table with athlete identity, group/eligibility, effective dates, place occupancy, trainer eligibility and capacity summary. Show candidate and selected lists separately; keep last-place availability explicit.

Interactions — Search/select athlete, add/remove with review, preserve draft, inspect impact and reopen persisted roster. No automatic waitlist/transfer feature without contract.

Roles — Owner; Manager only with actual scope. Trainer views own published roster; Guardian/Player see own eligibility/schedule only.

Failure — Duplicate, full capacity, concurrent last place, ineligible trainer, stale program and lost reply are handled before commit; return to same session/program.

Verify — Atomicity and race tests, duplicate, last seat, branch scope, published lock, roster identity after reload, EN/AR, phone, selected-row/focus return.

## S27 · Trainer Today · trainer · open

Original Apex reference — B · application · home · Trainer > Today > next assigned event

Pattern and workflows — XP03 · W08 W12 W13 W14 W15 W16 W18

Historical mapping — apps/web/src/components/attendance-workspace.tsx · home · trainer

Requirements — P1; P1/R1; R1; proposed placement pending D-018; prototype availability separate · AO-023; AO-024; AO-025; AO-027; AO-034 · SEC-J10; SEC-J11 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current Trainer Today evidence is partial. The route `apps/web/src/app/[locale]/workspace/[academy]/trainer/home/page.tsx` applies `auth.protect()`, validates the academy UUID and renders the Trainer role; the route itself was not exercised with a real hosted identity. The unchanged `scripts/experience-projections/test_ui.mjs` passed in the 21 Dec 22-group integrated run and covers Trainer home in EN/AR at 320, 390, 768 and 1440 px, plus Dark mode, unavailable and revoked states; its current SHA matches the integrated receipt. `scripts/experience-projections/test_api.mjs` passed against the actual handler/gateway with synthetic providers (24 budget failures, 3 invalid bodies and cross-origin refusal). `scripts/experience-projections/test_boundary.py` passed 10 disposable PostgreSQL 17 projection cases, including Trainer published-only results, ended-assignment denial, current counts, role/academy isolation and ACL. The connected local-production Next fixture `scripts/working-day/test_family_development_day.mjs` passed 22 EN/AR checks with synthetic actors and a disposable database: Trainer Today opened the exact assigned event, an unassigned Trainer was refused, the 18-player attendance roster handled long/similar names, the interrupted save recovered, and the same result returned to the linked synthetic Guardian. Its 360 px phone run had no overflow and kept the fixed action dock visible; 3 full actionable rows fit in English and 2 in Arabic. Screens and logs are under `docs/07-handoff/evidence/apex-phase11-programs-calendar-2026-12-21/trainer-day/`. The Guardian path requires a separate seeded test grant; invitation alone does not grant training access. Hosted identity, physical device/human timing, all row variants and complete Owner acceptance remain open. Keep S27 open.

23 Dec current-source recheck: `scripts/working-day/test_family_development_day.mjs` SHA256 `7e1db13900d4dde4311bfb49d5f753b24526dbcd7388bde1368a56e784490883` passed 22 connected EN/AR checks on the disposable local production fixture. It captured Trainer Today, the 18-player register at 390 and 360 px, Light/Dark phone and return states; both widths had no horizontal overflow, dock visible and at least two full rows. Lost-reply reload/reconcile reused the original operation and browser Back returned to the selected Trainer event. Exact current evidence is `docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md` and `current/receipt.json`; current Next route source SHA256 is `551ed5cf6ae6d6f1cb634ca84ff2c792c8bbcca75bdfb33ef0544e8613953297`. This remains synthetic local evidence, not hosted identity, physical-device or human acceptance; S27 stays open.

23 Dec shared pane retest: the 26-check connected current-production workflow reran Trainer Today after the shared empty-inspector presentation change. With no session selected the empty inspector is collapsed; selecting the assigned event still exposes the real register action. Trainer attendance denial, 18-player layout, same-operation lost-reply recovery and return remain passing in this run. Current test SHA256 f77d06041ca30c78c7b4a7edfca42141a4350fa77f0f41d7395c0f5609e31c66; receipt `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/receipt.json`; rendered Trainer Today screenshot `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/trainer-home-desktop-en.png`. Local synthetic only; hosted identity, physical-device/human, variants and Owner acceptance remain open.

Correction review — Compared the selected Trainer session in the November 30 prototype with current Trainer Today and register return. The prototype has seven example sessions; the connected current fixture uses one assigned synthetic event. Keep event selection and exact return behavior; do not copy prototype data. The 23 Dec shared pane retest collapses the empty inspector only until a Trainer selects a session, then preserves the register action. See docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md and docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/receipt.json. Hosted identity, device and Owner evidence remain open.

Action contract — IMP-J10-A01 · J10-A01; J11-A01 · Current Academy Owner; private synthetic dated planning only · empty; enrolled; full; duplicate; dated assignment · AT-023; AT-024; AT-025; AT-027; AT-034 · Scheduling/fee policies · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L04 · Today exceptions and next sessions · Related commit; manual refresh; bounded resume · One widget error leaves other authorized tasks usable

Loading and recovery — L07 · Visible dated sessions or selected session · Visible window; assignment/reschedule commit; manual refresh · Stale edit; cancellation; timezone and coverage conflict; concurrent last-place enrollment

December 22 · representative preview · J11, J12, J14

Composition — Trainer Today is an agenda, not an academy dashboard: next assigned session, date/location/group, published roster count, unresolved authorized work and changes to own schedule.

Interactions — Open own next session, attendance register, assigned players and own earnings/statement only through allowed paths; refresh and return to same agenda date.

Roles — Active Trainer membership plus current assignment. No full academy directory, family private notes, academy-wide billing or peer compensation.

Failure — No assignment differs from failed read. Reassignment/revocation clears session access; stale and cancelled events are explicit; no old assignment returns.

Verify — Hosted identity later; assigned/unassigned/removed; two branches; midnight; cancellation; stale; EN/AR 320–1440; open session and exact return.

## S28 · Attendance capture · trainer · open

Original Apex reference — B · application · attendance · Register queue > eligible session > marks and review

Pattern and workflows — XP11 · W16 W17

Historical mapping — apps/web/src/components/qr-workspace.tsx · attendance · register

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-035; AO-036; AO-042; AO-045 · SEC-J12 · D-011; D-012

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — S28 has current local end-to-end and server-boundary evidence, but remains open. The owning `scripts/working-day/test_normal_attendance.mjs --record` suite passed 29 connected checks under Node v24.14.0; its receipt was refreshed after `--check` found stale hashes for current shared CSS and the disposable DB fixture. `--check` now passes. The local production Next/Chromium/IndexedDB/signed-API/PostgreSQL fixture confirms 18 marks under one original, refusal and return, stale/denied scopes, session expiry, lost-reply same-original recovery, retry without duplicate, bilingual/RTL routes and public-worker restart. It is not installed-device or hosted-provider proof. `scripts/attendance/test_api.mjs` passed against the actual route/gateway with synthetic providers (15 budget refusals, 3 invalid requests, cross-origin refusal; `evidence/apex-phase11-attendance-2026-12-21/api.log`). `scripts/attendance/test_boundary.py` passed 7 disposable PostgreSQL 17 cases for mark/reopen/history/replay, eligibility and scope denials, atomicity, concurrency, correction races/revocation, withdrawal ordering, and bounded large-roster/history reads (`boundary.log`). The current integrated real-component Attendance test also passed and its source hash still matches the 21 Dec receipt. Hosted identity, installed-device/human validation, full Signature row variants and Owner acceptance remain open. Keep S28 open. The 360 px action controls were also checked after the shared layout correction: Present, Absent and Unmarked stay distinct and single-line in EN/AR, with no horizontal overflow; see `docs/07-handoff/evidence/apex-phase11-attendance-layout-2026-12-21/ui/`. The 29 connected check receipt was refreshed for the changed CSS. Keep S28 open.

23 Dec matched-reference replay: `docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md` separates the November prototype subset from the current authorized roster. `scripts/working-day/test_family_development_day.mjs` SHA256 `7e1db13900d4dde4311bfb49d5f753b24526dbcd7388bde1368a56e784490883` passed 22 connected EN/AR checks under Node 24.14.0. Current route source `apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx` SHA256 `551ed5cf6ae6d6f1cb634ca84ff2c792c8bbcca75bdfb33ef0544e8613953297`. It verifies selected mark, lost-reply reload/reconcile with the same operation, wrong Trainer and Guardian refusal, allowed Guardian result, 390/360 px EN/AR layout and return to Trainer Today. Exact receipt, log and 24 images are under `docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/current/`. This is local synthetic proof, not hosted, device or human acceptance. Keep S28 open.

23 Dec composite current-production route replay: the same connected workflow passed its Trainer attendance submission/reload reconciliation, 18-player EN/AR phone layout, permission denial and Guardian return checks after the shared ExperienceWorkspace presentation change. Test SHA256 f77d06041ca30c78c7b4a7edfca42141a4350fa77f0f41d7395c0f5609e31c66 and run log `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/workflow.log`. This supplements the separate 29-check attendance receipt and does not replace its boundary tests. Hosted/device/human, row variants and Owner acceptance remain open.

Correction review — The November 30 attendance details show an illustrative 28-capacity subset and prototype-only no-write commentary. The current product loads the authorized 18-player synthetic roster with real mark/review/save, pending recovery and correction. The comparison and 22-check EN/AR local production replay are in docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md; no product behavior was changed in this evidence batch. Preserve the real roster and server guards. Hosted identity, full row variants, device and human acceptance remain open.

Action contract — IMP-J12-A01 · J12-A01; J12-A02; J12-A03 · Current Owner or exact active assigned Trainer; Owner-only direct correction; synthetic published occurrence · complete roster; draft; confirmed; unknown; reconciled; incomplete; closed · AT-035; AT-036; AT-042; AT-045 · D-012; D-011 offline unavailable · docs/06-delivery/attendance-refresh-design-contract.md

Loading and recovery — L08 · Next assigned session then usable roster · Session open; own commit; declared resume; controlled concurrent update · Current online pending/unknown/version/deadline/correction rules retained. Prepared Owner path commits approved local originals atomically;unknown retries the original;confirmed read failure remains confirmed and masks stale mark counts;known loss masks rows. Unsupported commands/roles remain online-only.

December 22 · representative preview · 

Composition — Focused attendance register: session identity and roster count, searchable eligible roster, explicit Present/Absent/Unmarked states, marked/remaining totals, sticky progress and review/commit. Avoid ambiguous icon-only toggles.

Interactions — Scan/manual mark under approved rules, inspect ambiguous match, adjust status, review all marks, commit once, reopen receipt and owner oversight.

Roles — Assigned Trainer; authorized Manager if contract permits; Owner corrections separate. Guardian/Player views are read-only published projections; no write through their portal.

Failure — Repeated scan, ambiguous scan, expired session, removed assignment, stale register and lost acknowledgement must not duplicate or misreport. Uncertain operation reconciles same original.

Verify — 18-row scenario, all status mixtures, duplicate/ambiguous QR, assignment denial, expired membership, lost reply, reload/persisted total, current/foreign actor, mobile and device separately.

## S29 · Corrections queue/detail · academy · open

Original Apex reference — B · application · attendance · Corrections > original mark and requested change

Pattern and workflows — XP15 · W17

Historical mapping — apps/web/src/components/correction-workspace.tsx · attendance · corrections

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-037; AO-038 · SEC-J13 · D-012

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: session preview; complete roster; attendance mark; operation receipt; correction diff

Review note — Current S29 evidence is partial and does not replace the separately scoped 28 October Owner acceptance or reopen ended Trainer access. `scripts/corrections/test_ui.mjs` passed against production React with synthetic identity/HTTP, required reason, cancellation, Owner accept/reject history, duplicate/superseded requests, same-original recovery after lost reply, denial/stale handling, deep-link validation, return/focus and EN/AR 320/360/926/1440 px; captures and receipt are under `docs/07-handoff/evidence/apex-phase11-corrections-2026-12-21/ui/`. `scripts/corrections/test_api.mjs` passed the actual current route/gateway with synthetic providers (21 budget refusals, 3 invalid bodies and cross-origin refusal; `api.log`). `scripts/corrections/test_boundary.py` passed 11 disposable PostgreSQL 17 cases for replay, current authority/fences, races and atomicity, self-review/window closure, direct-correction race, queue bounds and receipt rollback (`boundary.log`). `scripts/working-day/test_family_development_day.mjs` passed all 22 connected local-production Next/Chromium/PG EN/AR checks under Node v24.14.0 with synthetic actors; 360 px phone evidence in the log records 18 players, no overflow, fully visible dock and 3 EN/2 AR actionable rows (`connected.log`). This does not establish hosted identity/API behavior, installed-device or human use, all route-row variants, independent review or formal Owner acceptance. No access was restored and no product source changed. Keep S29 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J13-A01 · J13-A01; J13-A02; J13-A03 · Current Owner or exact active assigned Trainer; Owner-only direct correction; synthetic published occurrence · pending; stale; approve; reject; updated register; expired; requester-ineligible; unknown/reconciled · AT-037; AT-038 · D-003 beyond M1; D-012 · docs/06-delivery/i4c-attendance-correction-design-contract.md

Loading and recovery — L08 · Next assigned session then usable roster · Session open; own commit; declared resume; controlled concurrent update · Current online pending/unknown/version/deadline/correction rules retained. Prepared Owner path commits approved local originals atomically;unknown retries the original;confirmed read failure remains confirmed and masks stale mark counts;known loss masks rows. Unsupported commands/roles remain online-only.

December 22 · representative preview · 

Composition — Correction queue with request age/status, affected session/player, original mark and proposed change. Detail shows trainer reason, current authoritative value, reviewer decision and immutable history.

Interactions — Trainer submits reasoned request; Owner or explicitly authorized reviewer accepts/rejects; return to filtered queue; both roles see permitted outcome.

Roles — Requester cannot approve own request. Guardian sees only the permitted resulting attendance view; no internal request details unless contract says so.

Failure — Stale register, duplicate/superseded request, changed authority and lost decision reply reconcile original. Pending must not change saved attendance.

Verify — Two-account approval, denied self-approval, duplicate, concurrent update, audit result, exact original recovery, revocation, direct link, EN/AR and focus return.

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

## S31 · Evaluation draft/review · trainer · open

Original Apex reference — B · application · development · Coach draft > review before publication

Pattern and workflows — XP12 · W18 W19

Historical mapping — development · draft

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-085; AO-086; AO-087; AO-088; AO-089; AO-090; AO-091; AO-092 · SEC-J16 · D-013

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — The actual production-mode React UI suite passed 13 cases with synthetic identity/HTTP adapters for Trainer draft/review, assignment, Guardian denial and unpublished-draft privacy in EN/AR. The actual API route/gateway passed 33 synthetic budget refusals, 3 invalid requests and cross-origin refusal. The disposable PostgreSQL 17 boundary suite passed 11 role, scope, opt-in, replay, version, pagination and rollback cases. The connected local Next/Chromium workflow passed 22 EN/AR checks with a disposable database, covering draft save, review, privacy, Guardian result, publication/revision/withdrawal and return/recovery. Logs and screenshots: `docs/07-handoff/evidence/apex-phase11-s31-development-2026-12-21/`. This is local synthetic evidence only; hosted identity, physical-device/human behavior, formal Owner acceptance and full row variants remain open. Keep S31 open. After the shared Attendance phone-layout CSS change, the connected local-production `scripts/working-day/test_family_development_day.mjs` rerun passed all 22 EN/AR checks under Node v24.14.0 with a disposable PostgreSQL 17 fixture. At 360 px the 18-player register shows two full actionable rows above the fixed dock with no overflow. Dark phone captures are under `docs/07-handoff/evidence/apex-phase11-s31-development-2026-12-21/connected-layout-retest/`. Hosted identity, installed-device/human behavior, formal Owner acceptance and full row variants remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J16-A01 · J16-A01–A06 · Author reviewer publisher family fixtures · draft; submitted; returned; approved; snapshot; revision; withdrawal · AT-085; AT-086; AT-087; AT-088; AT-089; AT-090; AT-091; AT-092 · D-013; D-004 · docs/06-delivery/i5a-development-feedback-design-contract.md

Loading and recovery — L10 · Personal next session and published goal · Publication; selected period; manual refresh · Unpublished; unavailable; withdrawn access; no profile inference

December 22 · representative preview · 

Composition — One athlete/template/period at a time with category scale definitions, observation fields, draft status, reviewer, publication audience and history. Separate private coach notes from publishable feedback.

Interactions — Trainer drafts/submits; reviewer returns or approves according to current contract; publish exact snapshot; withdraw and inspect history.

Roles — Assigned Trainer can submit within current assignment; only authorized reviewer decides. Guardian sees published permitted snapshot; player access remains gated by S47 policy.

Failure — Incomparable scales, no baseline, private draft, withdrawn sharing, stale template and lost reply remain explicit. Do not expose draft via direct URL/cache.

Verify — Scale validation, per-athlete isolation, revision/snapshot, reviewer authority, Guardian denial/published view, withdrawal, EN/AR, API/DB budget and route checks.

## S32 · Development history · family · open

Original Apex reference — B · application · development · History > published assessment detail

Pattern and workflows — XP12 · W11 W18 W19

Historical mapping — development · history

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-085; AO-086; AO-087; AO-088; AO-089; AO-090; AO-091; AO-092 · SEC-J16 · D-013

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Current local evidence: `scripts/development/test_ui.mjs` passed 13 production-React cases, including direct Guardian-home selection and Back focus return (receipt: `docs/07-handoff/evidence/apex-phase11-s32-development-history-2026-12-21/ui-return-fixed/react-production.json`). The connected `scripts/working-day/test_family_development_day.mjs` run passed 22 EN/AR checks on a disposable PostgreSQL 17/Next fixture. Eight current Guardian detail captures cover EN/AR, desktop/360px phone and Light/Dark in `docs/07-handoff/evidence/apex-phase11-s32-development-history-2026-12-21/connected-return-fixed/`. Original comparison: Apex's mapped screen is a B/design illustration and does not define a published Guardian detail; the current authorized published narrative was retained without invented scores. All prior review rows remain open because required route variants and hosted, device, human and Owner evidence are missing.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J16-A01 · J16-A01–A06 · Author reviewer publisher family fixtures · draft; submitted; returned; approved; snapshot; revision; withdrawal · AT-085; AT-086; AT-087; AT-088; AT-089; AT-090; AT-091; AT-092 · D-013; D-004 · docs/06-delivery/i5a-development-feedback-design-contract.md

Loading and recovery — L10 · Personal next session and published goal · Publication; selected period; manual refresh · Unpublished; unavailable; withdrawn access; no profile inference

December 22 · representative preview · 

Composition — Guardian development history: persistent selected child, latest published assessment, date/template/scale meaning, comparable history and next goal only when authorized. Private trainer note/draft never appears.

Interactions — Choose child, open published assessment, move through history, return to selected child/home with focus restored.

Roles — Guardian relationship plus separate development visibility. Payer/training/media access is not implied. Player view remains separately gated.

Failure — Withdrawn or expired access clears content, stale results do not flash, unavailable baseline does not render a zero/trend, wrong child returns safely.

Verify — Two children with unequal scopes, draft/withdrawn/direct URL denial, no-baseline, child switch abort, focus return, EN/AR desktop/phone Light/Dark.

## S33 · Private media library · family · open

Original Apex reference — B · application · gallery · Class media > permitted selection

Pattern and workflows — XP21 · W24

Historical mapping — apps/web/src/components/class-media-workspace.tsx · gallery

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-093; AO-094; AO-095; AO-096 · SEC-J21 · D-014; D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Current local synthetic evidence: `scripts/class-media/test_connected.mjs` passed the private upload, partial failure/recovery, consent and membership revalidation, withdrawal/deletion, Manager scope, EN/AR return and 100-photo scale cases; image-quality and simulated-storage contract checks passed. Thirteen EN desktop/AR RTL phone captures cover Light/Dark. Representative empty/Gallery states were visually inspected against the B/design source; actual empty storage remains empty. See `docs/07-handoff/evidence/apex-phase11-s33-private-media-2026-12-21/receipt.json`. Open for hosted identity, device HEIC, all route variants, human and Owner acceptance.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J21-A01 · J21-A01 · Scoped staff / audience fixture · reserved; processing; available; failed; item retry; expired; renewal · AT-093; AT-094; AT-095; AT-096 · D-014; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L14 · First permitted thumbnail page · Open item; next page; consent/access change · Partial upload; expired URL; consent revoked; processing pending

December 22 · representative preview · J21

Composition — Class-context media library with private upload/reopen and a class-scoped permitted collection. Keep upload queue, consent/membership state, thumbnail/main asset status and lifecycle separate. Do not infer a broader family audience or tagging workflow from this row.

Interactions — Enter from class or Gallery, select class, prepare/recover upload, reopen private photos, publish only through current authorized class flow, withdraw, delete after verified object absence.

Roles — Owner; explicitly granted Manager reads limited data; Guardian/Player only through a future/approved audience grant. Recheck access for every image/thumbnail; no shareable URLs.

Failure — Partial upload retains siblings, unknown outcome reuses same reservation, grant loss/withdrawal denies old links, unfinished deletion remains pending until both objects absent.

Verify — 100-photo workload, main/thumb denial, partial failure, same-original recovery, grant revoke, withdrawal, deletion proof, private storage, mobile/HEIC physical test and retention policy.

## S34 · Inventory · academy · open

Original Apex reference — B · application · resources · Inventory concept > scoped stock list

Pattern and workflows — XP05

Historical mapping — resources · inventory

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-101; AO-102; AO-103; AO-104 · SEC-J24 · D-017

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — Blocked by MP-Q18 / D-017 Product Owner rules for negative stock, adjustment, transfer, units, valuation and purchasing. Current source has no inventory route or authorized movement model; the B/design reference does not authorize a writer. No product or inventory data changed. Keep open and resume after the exact rules are recorded.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J24-A01 · J24-A01 · Inventory capability fixture · known zero; receive; transfer; insufficient; count movement; history · AT-101; AT-102; AT-103; AT-104 · D-017 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L15 · First permitted list then selected record · Record open; reply/movement commit; bounded refresh · Failed stock read not zero; private thread not sent externally

December 22 · representative preview · 

Composition — Keep inventory out of normal navigation until business rules and movement schema are approved. Design later around branch-scoped item directory and immutable movement ledger, not an editable stock total.

Interactions — When authorized: receive/move/adjust with quantity/unit/reason and movement preview; current UI must not expose writes.

Roles — Only an explicitly authorized branch operator/Owner scope. Inventory access does not imply finance/accounting write or purchasing powers.

Failure — Concurrent movement, insufficient balance, wrong unit/branch, duplicate request and reversal need exact contracts before UI. No stock value inferred.

Verify — Close D-017/MP-Q18; approve unit/valuation/purchasing and negative stock; API/DB atomicity; branch denial; idempotency; audit and reconciliation.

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

## S36 · Fee plans and assignments · academy · open

Original Apex reference — B · application · billingOps · Fee rules and assignments

Pattern and workflows — XP08 · W20

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · fees

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-005

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current-source local synthetic evidence: `scripts/working-day/test_family_billing_day.mjs` passed EN/AR Owner billing and payer workflows on local Next routes with disposable PostgreSQL. It checked effective fee/date proration, invoice generation and duplicate refusal, receipt commit/lost-response recovery using the original operation, statement totals, allocations/credit/unapply, payer grants and foreign/sibling denials, audit and CSV. Rendered variants are separately represented in the unchanged-source 11.7 review capture pack and C1–C5 EN desktop/AR phone Light/Dark evidence. The suite itself uses 1440px desktop only. Row remains open for exact route-matrix evidence, independent/full financial reconciliation, hosted identity, physical device, human usability and Owner acceptance. Receipt: `docs/07-handoff/evidence/apex-phase11-s36-family-billing-2026-12-21/receipt.json`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Academy billing operations as a five-area workbench: Fees, Generate, Receipts, Corrections, Reconciliation. Show scope, period, currency and payer population once; link every summary to source ledger.

Interactions — Set effective fee, review assignments, preview generated bills, issue once, navigate to receipt/allocation and return to same billing context.

Roles — Owner/explicit finance grant; payer-facing Guardian is separate. Fee authority and refund/approval thresholds stay under D-007.

Failure — Proration/rounding, post-freeze payer revocation, duplicate generation and lost reply preserve the original operation; wrong branch/payer denied.

Verify — Full route matrix EN/AR phone/desktop, all fee effective-date cases, duplicate, revoked payer, ledger reconciliation, CSV paging, role denial, hosted/device/Owner.

## S37 · Bill generation review · academy · open

Original Apex reference — B · application · billingOps · Generate bills > review

Pattern and workflows — XP15 · W20

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · generate

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-005

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current local synthetic S37 evidence: the actual Next/API workflow passed EN/AR with disposable PostgreSQL. It froze an explicit child/payer scope, preserved April fee proration against a later May version, enforced Owner-only access, handled post-freeze payer revocation as one issued and one open item, recovered lost freeze and process replies across reload with the same original run, then resumed without duplicates after access restoration. Eight rendered EN/AR 1440/360 Light/Dark screenshots are in `docs/07-handoff/evidence/apex-phase11-s37-bill-generation-2026-12-21/run-1797822335728/`. This is local synthetic evidence only. The matched original finance visual comparison and complete row variants remain open, as do hosted identity, physical device, human usability, full 11.7 reconciliation and Owner acceptance. Receipt: `docs/07-handoff/evidence/apex-phase11-s37-bill-generation-2026-12-21/run-1797822335728/receipt.json`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Bill generation as a staged batch review: selected period, frozen target population, payer scope, preview lines/totals, exceptions and one explicit issue action. Make freeze and issue separate concepts.

Interactions — Freeze eligible population, inspect each exclusion/adjustment, confirm issue once, track progress and open exact generated invoice population.

Roles — Owner only under current billing authority; payer scope is snapshotted and revocation effects follow existing rule. Never allow family role to generate bills.

Failure — Freeze/issue timeout reconciles same run; post-freeze revocation is visible; duplicate processing is prevented; return to same period and batch.

Verify — EN/AR, 1440/360, Light/Dark, exact population, fee version effective dates, revoked payer, duplicate, lost operation/reload, ledger reconciliation, hosted and Owner.

## S38 · Family account / bills · family · open

Original Apex reference — B · application · finance · Family account > invoice summary by payer

Pattern and workflows — XP14 · W20 W21 W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · finance

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-005; D-007

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Node 24.14.0 current local synthetic Next/API route test passed EN/AR with scoped payer/outsider denials, complete statement/CSV, lost-reply original receipt recovery, revocation refusal, reload clearing and Home→Back child restoration. Matched original B-state captures and rendered EN desktop/phone plus AR RTL desktop/phone are in `docs/07-handoff/evidence/apex-phase11-s38-family-billing-2026-12-21/visual-run-02/receipt.json`; local Light-only comparison and justified adaptations are recorded there. S38 remains open for dark and other route states, hosted identity, physical device, human usability and Owner acceptance. Test: `scripts/working-day/test_family_billing_day.mjs`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Family account starts with payer identity and selected child/academy, period and total due; invoices and allocation details follow. Separate family-level payer obligations from child-specific training/development data.

Interactions — View statement, invoice details, authorized receipts, export permitted CSV, return to same child and family page. No family payment submission unless separately contracted.

Roles — Verified payer grant is distinct from Guardian relationship and training grant. Wrong payer and sibling details denied; non-payer should not see an empty Payments tab.

Failure — Partial receipt, stale amount, revocation and failed refresh clear unauthorized data; original operation recovery for allowed action; return to exact child.

Verify — Payer-only vs training-only grants, wrong sibling/academy, revoked open tab, page totals/CSV, EN/AR Light/Dark phone/desktop, hosted and usability.

## S39 · Receipt entry / detail · academy · open

Original Apex reference — B · application · billingOps · Receipt entry and allocation

Pattern and workflows — XP14 · W21 W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · receipts

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-007; D-010

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Node 24 local synthetic route test passed in EN/AR for verified manual cash/bank receipts, explicit bill allocation, same-original lost-reply recovery, correction/unapply, exact ledger arithmetic, foreign-write denial, payer scope and CSV; the AR phone layout assertion found no horizontal overflow or fixed-nav overlap. The original B state is a design-only Receipts tab; the current actual receipt form is compared in `docs/07-handoff/evidence/apex-phase11-s39-receipt-entry-2026-12-21/run-01/receipt.json`. Its broader Academy billing work area leaves an information-architecture discrepancy open, so no visual pass is claimed. Hosted, device, human and Owner acceptance also remain open. Test: `scripts/working-day/test_family_billing_day.mjs`.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Keep Receipts as a clear section of the unified billing workbench with receipt list, status, source method, payer, currency, date and allocation summary; open selected receipt in contextual inspector. Do not leave it as a disconnected form.

Interactions — Record permitted manual receipt, explicitly allocate to invoice(s), inspect unapplied remainder, correct/unapply with reason, download permitted CSV, return to original billing context.

Roles — Authorized Owner/finance operator only; payment allocation does not grant refund or provider reversal authority. Payer sees only permitted statement.

Failure — Duplicate receipt/lost reply uses same operation; wrong bill/foreign scope denied; unapply leaves audit and correct balance; unknown settlement remains unknown.

Verify — Fix information architecture against real route, EN/AR 320–1440, ledger arithmetic, partial allocation, unapply, duplicates, same-original recovery, role denial, CSV.

## S40 · Correction / refund · academy · open

Original Apex reference — B · application · billingOps · Correction and refund review

Pattern and workflows — XP15 · W21 W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · corrections

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-007; D-010

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current-source S40 inspection on 21 Dec 2026 compared `billingOps` → Corrections in the original HTML with the real billing workspace and route. The original calls this linked charge/allocation correction review and explicitly says it does not implement refunds or the financial engine. Current signed billing actions are grant, assign, issue, receipt, credit and unapply; there is no family refund action. The current component and owning test hashes match the S39 local route receipt exactly; that synthetic route test verifies a reasoned charge credit, explicit allocation unapply, resulting totals, one-time behavior and payer/foreign-scope boundaries. Evidence: docs/07-handoff/evidence/apex-phase11-s39-receipt-entry-2026-12-21/run-01/receipt.json. D-007 authority, thresholds, refund destination, partial-refund and accounting-document policy remain open; refund and payment reversal cases are not implemented or passed. Keep open. Current-source run-13 reran the synthetic family billing workflow through credit/unapply and reconciliation; EN/AR passed. Combined S41/P6 receipt: docs/07-handoff/evidence/apex-phase11-s40-s41-correction-reconciliation-2026-12-21/run-15/receipt.json. This still does not implement refunds or payment reversals; D-007 and D-010 remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Separate charge correction/credit and allocation unapply from refunds/payment reversals. Show original charge, related invoice, reason, affected balances and resulting credit; label “refund” only after policy and provider flow exist.

Interactions — Review correction, enter reason, unapply allocation or apply authorized credit; future refund requires separate approval and provider/accounting receipt.

Roles — Only current authorized finance actor. No threshold or refund power from UI; Academy Manager not assumed. Guardian view is read-only with separate payer permission.

Failure — Wrong payer, stale amount, duplicate correction, partial refund and unknown provider outcome stay blocked until D-007/ D-010; return to original invoice/receipt with history.

Verify — D-007 policy, partial refund/provider reversal, ledger postings, approval thresholds, one-time recovery, reconciliation and separate credit vs cash refund tests.

## S41 · Finance reconciliation · academy · open

Original Apex reference — B · application · billingOps · Reconciliation totals and source records

Pattern and workflows — XP13 · W22

Historical mapping — apps/web/src/components/billing-workspace.tsx · billingOps · reconcile

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-047; AO-048; AO-049; AO-050; AO-051; AO-052; AO-053; AO-054; AO-055; AO-056; AO-057; AO-058; AO-059; AO-060; AO-061; AO-062 · SEC-J17; SEC-J18 · D-007

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — Current local synthetic statement evidence verifies posted bill/receipt/credit/unapply row arithmetic and totals after those operations; see docs/07-handoff/evidence/apex-phase11-s39-receipt-entry-2026-12-21/run-01/receipt.json (component and owning test hashes match current source). It does not establish net-cash reconciliation across confirmed refunds or payment reversals, provider-reference reconciliation, every screen/variant or the whole S41 route. D-007 / D-010 dependent cases remain open; keep open. Current-source run-13 passed the focused five-section billing route in EN/AR with totals, receipt recovery, payer/foreign-scope denials, Back/Forward and keyboard phone ledger. Dark selected-tab and Appearance controls passed >=4.5:1 contrast and no-transition assertions. Screenshots and details: docs/07-handoff/evidence/apex-phase11-s40-s41-correction-reconciliation-2026-12-21/run-15/receipt.json. Refund/reversal and provider reconciliation remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J17-A01 · J17-A01; J18-A01 · Academy Owner and a verified Guardian with a separate one-child billing grant · reviewed bill; receipt allocation; unapplied; unknown; reconcile; correction/refund request · AT-047; AT-048; AT-049; AT-050; AT-051; AT-052; AT-053; AT-054; AT-055; AT-056; AT-057; AT-058; AT-059; AT-060; AT-061; AT-062 · D-001; D-005–007; D-010 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L11 · Defined balance/status and required financial action · Payment callback reconciliation; allocation/reversal; explicit refresh · Unknown settlement; partial provider outage; stale approval

December 22 · representative preview · 

Composition — Finance reconciliation with period/currency/branch, invoiced, receipts received, allocated cash, unapplied receipts, credits and outstanding balance as separate columns. Every total links to its population and ledger entries.

Interactions — Filter by period/payer/method, inspect discrepancy, drill to bill/receipt/correction, export complete permitted snapshot and return to same filters.

Roles — Owner/explicit finance role only. Do not expose family data or platform subscription cash here. Refund totals remain absent until authorized data exists.

Failure — Partial page totals cannot masquerade as grand totals; failed cursor retry preserves scope; stale period and currency mix are explicit.

Verify — Cross-page reconciliation, pagination, rounding, multi-currency policy, credits, provider references/refunds later, EN/AR Light/Dark, denial, CSV and audit.

## S42 · Trainer contract · academy · prior verification, recheck candidate

Original Apex reference — B · application · compensation · Trainer terms and effective rates

Pattern and workflows — XP16 · W23

Historical mapping — apps/web/src/components/trainer-compensation-workspace.tsx · compensation · terms

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-063; AO-064; AO-065; AO-066; AO-067; AO-068; AO-069; AO-070; AO-071; AO-072 · SEC-J19 · D-008

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Owner verifies coverage and assigns versioned synthetic per-session terms.

Review note — Local S42 acceptance is verified against the original compensation Terms state. The connected disposable database workflow passed EN/AR, role and foreign-scope denials, versioned effective terms, four URL-selected tasks, history/focus recovery and the desktop/phone Light/Dark matrix. Final captures also verify Arabic task labels and Save terms above fixed phone navigation. The original illustrative EGP amounts were not copied. This closes only S42 local screen evidence. S43, S44, both compensation route rows and all hosted, device, human, independent and Owner acceptance gates remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J19-A01 · J19-A01 · Academy Owner prepares and explicitly approves. Trainer sees only their own approved statement. · missing terms, unverified coverage, review, stale, approved, payout, recovery, correction, scope refusal · AT-063; AT-064; AT-065; AT-066; AT-067; AT-068; AT-069; AT-070; AT-071; AT-072 · D-008; D-007 · docs/02-workflows/trainer-compensation.md

Loading and recovery — L12 · Permitted statement or approval task · Calculation completion; approval/payout; statement open · Calculation pending; stale approval; private field restriction

December 22 · representative preview · 

Composition — Versioned Trainer agreement: scope, effective dates, rate type/currency, eligible coverage, exclusions, adjustments and history. Never copy the original illustrative EGP figures.

Interactions — Create/review new terms using current accepted operations, compare versions, schedule effective date, save and inspect impact before pay run.

Roles — Academy Owner only to set terms; Trainer reads own applicable agreement. No peer terms or retroactive change unless contract permits.

Failure — Stale term, overlapping effective periods, assignment change and lost save retain old terms and reconcile same original; return to terms list.

Verify — Rate/date version cases, four task URLs, trainer/owner denial, history, focus, EN/AR phone/desktop Light/Dark, current source hashes and hosted/Owner separately.

## S43 · Compensation run · academy · prior verification, recheck candidate

Original Apex reference — B · application · compensation · Compensation run > approval

Pattern and workflows — XP16 · W23

Historical mapping — apps/web/src/components/trainer-compensation-workspace.tsx · compensation · run

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-063; AO-064; AO-065; AO-066; AO-067; AO-068; AO-069; AO-070; AO-071; AO-072 · SEC-J19 · D-008

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Owner prepares, explicitly approves, corrects and reconciles a fictional partial payout.

Review note — Local S43 Pay run screen evidence is verified against the original and current-source EN/AR, desktop/phone, Light/Dark matrix. The connected fictional workflow passed terms, coverage, stale refusal, approval, payout, correction, statement arithmetic, exact-original recovery, private PDF and role/scope denials. This closes only the S43 local screen row. The compensation route rows, S44, hosted/device/human/independent/Owner gates, broader Phase 11.7 and deferred S23 remain open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J19-A01 · J19-A01 · Academy Owner prepares and explicitly approves. Trainer sees only their own approved statement. · missing terms, unverified coverage, review, stale, approved, payout, recovery, correction, scope refusal · AT-063; AT-064; AT-065; AT-066; AT-067; AT-068; AT-069; AT-070; AT-071; AT-072 · D-008; D-007 · docs/02-workflows/trainer-compensation.md

Loading and recovery — L12 · Permitted statement or approval task · Calculation completion; approval/payout; statement open · Calculation pending; stale approval; private field restriction

December 22 · representative preview · 

Composition — Pay run workbench: pay period, covered sessions, applied term version, exclusions, adjustments, totals, approval, payout and immutable result. Show every total back to actual source sessions.

Interactions — Prepare, review, approve, record payout under current rules, issue private statement/PDF, correct through linked action and return to run/period.

Roles — Owner manages; Trainer sees only own statement and may use only accepted correction flow. Do not show another Trainer payout or imply self-approval.

Failure — Stale coverage/terms block run; partial payout, duplicate approval and lost response reconcile same original; corrections preserve original paid history.

Verify — Substitute/partial coverage, retroactive term, rounding, partial payout, correction, duplicate, private PDF access, EN/AR five widths/themes and domain/hosted/Owner.

## S44 · Trainer statement · trainer · open

Original Apex reference — B · application · compensation · Own statement > covered session

Pattern and workflows — XP16 · W23

Historical mapping — apps/web/src/components/trainer-compensation-workspace.tsx · compensation · statement

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-063; AO-064; AO-065; AO-066; AO-067; AO-068; AO-069; AO-070; AO-071; AO-072 · SEC-J19 · D-008

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Trainer reads only their approved lines, payouts and payable balance, and requests an own-line correction.

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J19-A01 · J19-A01 · Academy Owner prepares and explicitly approves. Trainer sees only their own approved statement. · missing terms, unverified coverage, review, stale, approved, payout, recovery, correction, scope refusal · AT-063; AT-064; AT-065; AT-066; AT-067; AT-068; AT-069; AT-070; AT-071; AT-072 · D-008; D-007 · docs/02-workflows/trainer-compensation.md

Loading and recovery — L12 · Permitted statement or approval task · Calculation completion; approval/payout; statement open · Calculation pending; stale approval; private field restriction

December 22 · representative preview · 

Composition — Personal earnings statement with period, applicable agreement version, covered sessions, exclusions, adjustments, settled and outstanding amounts and immutable PDF. Drill from each line to own eligible session.

Interactions — Filter period, open a coverage line, view correction history, download own statement and return to statement list.

Roles — Trainer sees own records only; Academy Owner has separate oversight; no peer pay, family billing or other academy financial data.

Failure — Unavailable/stale calculation must not show zero; PDF denial and session removal are explicit; Back restores period and focus.

Verify — Match S43 calculations, substitution/partial payout, correction linkage, foreign Trainer denial, direct URL, private PDF, EN/AR and phone.

## S45 · Academy subscription · academy · open

Original Apex reference — A · commercial · ownerOverview · Academy Owner > Northfield > Overview and ownerPanel > Invoices & receipts > View INV-1001 > close

Pattern and workflows — XP17 · W03 W04 W05 W06

Historical mapping — apps/web/src/app/[locale]/workspace/[academy]/platform-plan/page.tsx · subscription

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-073; AO-074; AO-075; AO-076; AO-077; AO-078; AO-079; AO-080; AO-081; AO-082; AO-083; AO-084 · SEC-J20 · D-009; D-010

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: versioned contract review; money field after currency policy; allocations; immutable receipt

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J20-A01 · J20-A01 · Academy Owner issues a prepaid invoice, submits a private claim and reads historical records. Platform Owner reviews proof, reconciles settlement and finance and inspects the scoped audit. · unassigned, trial, due, grace, restricted, active, pending, rejected, settled, expired, superseded, expired proof, unapplied credit, uncertain outcome · AT-073; AT-074; AT-075; AT-076; AT-077; AT-078; AT-079; AT-080; AT-081; AT-082; AT-083; AT-084 · D-009; D-010 · docs/02-workflows/platform-billing.md

Loading and recovery — L13 · Current permitted plan/invoice and actionable status · Settlement; assignment; trial transition; explicit refresh · Pending proof; incompatible downgrade; unknown payment

December 22 · focused proposal · 

Composition — Owner subscription overview: plan/version, currency/price, paid-through date, manual/automatic renewal mode, status, capacity and immediate next action. Group invoices, proof, add-ons and history below. Keep cancellation separate from deletion.

Interactions — View current agreement, compare allowed offers, propose/accept changes via existing flow, issue prepaid invoice, submit private proof, inspect claim/settlement and return to academy context.

Roles — Academy Owner only for own academy. Platform Owner manages catalogue/review on platform side. Do not imply auto-renewal or payment provider capability where manual prepaid coverage applies.

Failure — Pending proof is not paid; rejected proof has reason/resubmit; unknown payment reconciles same original; at-limit/downgrade cannot silently remove records. Preserve commercial origin on return.

Verify — EN/AR, five widths, Light/Dark, role denial, proposal/acceptance, agreement version, manual vs automatic renewal wording, proof/recovery, capacity, invoice and private PDF.

## S46 · Guardian home · family · open

Original Apex reference — B · application · home · Guardian > child context and next session

Pattern and workflows — XP21 · W10 W11 W12 W13 W14 W15 W16 W17 W19 W20 W24

Historical mapping — home · guardian

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-014; AO-015; AO-016 · SEC-J15 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — 23 Dec matched-reference replay and shared empty-pane correction: the November 30 Guardian home and selected-session states were compared with current local production routes at EN desktop 1440x1000 and AR RTL phone 390x844, Light/Dark, normal motion. The current home uses the active linked child and real schedule, latest permitted attendance and published feedback. The fixture has an ended session and no payer grant, so no upcoming item or finance summary is invented. Removed the large empty desktop inspector and phone toggle while no session is selected; selecting a session still opens desktop context or the phone dialog, and Escape restores focus to the same row.
`scripts/working-day/test_family_development_day.mjs` SHA256 f77d06041ca30c78c7b4a7edfca42141a4350fa77f0f41d7395c0f5609e31c66 passed 26 connected EN/AR local-production checks with fictional actors and disposable PostgreSQL, including sibling scope, private-field exclusion, attendance/development return, denial, correction, publication, revocation, and Trainer attendance recovery. Comparison and paired original/before/final captures: `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/comparison.md`; receipt: `docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/receipt.json`. Hosted identity, Owner acceptance, human/device, upcoming/cancelled/moved, partial-load, full route/permission variants and complete SEC-J15 remain open. Keep S46 open.

Correction review — The original Guardian home contains illustrative academy-wide progress/occupancy values; the current task is scoped to the active linked child and must not fabricate these summaries. The local synthetic current route shows the real child schedule and permitted recent attendance/published feedback. Empty desktop inspector and phone toggle are collapsed when no session is selected; selected desktop context and focused phone dialog still open and return focus. See docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/comparison.md and current/receipt.json. Upcoming/cancelled/moved, payer-grant, hosted/device/human, full route/permission and Owner acceptance remain open.

Action contract — IMP-J15-A01 · J15-A01 · Current Guardian and exact active linked player; no Player login or payer authority · no link; next enrolled session; confirmed/corrected attendance; other family excluded · AT-014; AT-015; AT-016 · D-004; D-015 · design/experience-prototype-v1/docs/batch-2-action-contracts.md

Loading and recovery — L09 · Authorized child next session and required action · Child switch; related publish/change; manual refresh · No active link; cancelled session; independent summary error

Loading and recovery — L10 · Personal next session and published goal · Publication; selected period; manual refresh · Unpublished; unavailable; withdrawn access; no profile inference

December 22 · representative preview · 

Composition — Guardian Home: persistent academy/child identity, next session or cancellation, material change, latest published assessment and permitted payer summary. Avoid competitive rankings or unsupported percentages.

Interactions — Switch child without restarting, open session/progress/invoice within grant, return to same child and home scroll position.

Roles — Guardian link plus separate training/development/finance grants. A payer is not automatically a training recipient; family view must never expose siblings.

Failure — Partial panel failure is not no history; stale response after child switch is discarded; withdrawn/expired relationship clears private data and returns safely.

Verify — Two children with unequal grants, non-payer, revoked link, canceled/moved event, unpublished assessment, no-baseline trend, EN/AR and mobile.

## S47 · Player home · family · open

Original Apex reference — C · application · resources · Player concept plus own training summary. No guardian controls

Pattern and workflows — XP21 · W19 W24

Historical mapping — resources · player

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-085; AO-086; AO-087; AO-088; AO-089; AO-090; AO-091; AO-092 · SEC-J16 · D-004

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J16-A01 · J16-A01–A06 · Author reviewer publisher family fixtures · draft; submitted; returned; approved; snapshot; revision; withdrawal · AT-085; AT-086; AT-087; AT-088; AT-089; AT-090; AT-091; AT-092 · D-013; D-004 · docs/06-delivery/i5a-development-feedback-design-contract.md

Loading and recovery — L10 · Personal next session and published goal · Publication; selected period; manual refresh · Unpublished; unavailable; withdrawn access; no profile inference

December 22 · representative preview · 

Composition — Do not expose S47 in navigation or signup yet. If later approved, create a self-only “My Day” view with own next activity, own published schedule and published progress; no guardian/family finance or sibling switcher.

Interactions — Future identity proof, view own authorized activity and published assessment, return safely after revocation. No registration/login assumption.

Roles — Player account creation, age threshold, consent, scope and self-service actions require explicit product/security decisions. No medical, messaging, payment, team rankings or other athlete data.

Failure — Wrong player ID, withdrawn consent, account switch and stale link deny. No sibling fallback or automatic guardian-account conversion.

Verify — Policy approval, age/identity, explicit routes and grants, unauthorized direct-link tests, stale cache, guardian separation, actual device and human usability.

## S48 · Reports / export jobs · academy · open

Original Apex reference — B · application · resources · Reports > authorized result and export status

Pattern and workflows — XP13 · W24

Historical mapping — resources · reports

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-109; AO-110; AO-111; AO-112 · SEC-J25 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J25-A01 · J25-A01 · Scoped export capability fixture · freeze manifest; queue; progress; failed; resume; ready; complete local CSV; expired · AT-109; AT-110; AT-111; AT-112 · Metric/retention policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L16 · Defined summary or acknowledged export job · Filter; source update/version; job progress · Incomplete export not success; job retry or expired download

December 22 · representative preview · 

Composition — Future report builder with authorized dimensions/period/branch, population definition, source freshness, totals, preview and export job status. A report result must not imply complete dataset until job receipt says so.

Interactions — Choose permitted report, inspect filters/population, request export, track queued/running/complete/failed/expired, download complete snapshot and return to filters.

Roles — Owner or explicitly authorized Manager; Platform Owner only platform-scoped aggregates. Family export limited to own subject/grant. No new report entitlement implied.

Failure — Partial dataset, stale source, expired export, denied scope and retry remain distinct; no partial CSV labeled complete; preserve exact query and result receipt.

Verify — EX-26 policy, row counts, pagination, completeness, role scoping, expiry, retry, locale/currency/timezone, audit and file access revocation.

## S49 · Privacy and consent · family · open

Original Apex reference — B · application · resources · Privacy and consent > affected resource

Pattern and workflows — XP23 · W11 W19 W24

Historical mapping — resources · privacy

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-113; AO-114; AO-115; AO-116 · SEC-J26 · D-015

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: domain-specific detail/progress/review pattern; inspect actual repeated needs first

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J26-A01 · J26-A01 · Requester / authority reviewer / handler fixtures · request; authority; held; checklist; cleanup evidence; simulated closure · AT-113; AT-114; AT-115; AT-116 · D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L18 · Current required action and its status · User action; recipient-policy check at send; manual refresh · Saved preference vs sent delivery; disputed request; stale notification link

December 22 · representative preview · 

Composition — Privacy center organized by subject/resource, purpose, audience, consent source, effective date, status and withdrawal. Separate relationship, training/development, payer, media and general data subject requests.

Interactions — Review applicable consent, request export/deletion or withdrawal where policy permits, view status and receipt; direct-link access rechecks current grants.

Roles — Only authorized subject/guardian or delegated reviewer per D-015. Media access and family payer/training grants are independent; no broad consent implied.

Failure — Disputed authority, legal/financial hold, withdrawn link and irreversible deletion stay pending or blocked with reason; return to same request and preserve audit.

Verify — D-015/MP-Q12 policy, subject/guardian verification, consent evidence, purpose, withdrawal effects, cache/direct link, backup retention, holds and deletion proof.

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

## S51 · Services overview · platform · open

Original Apex reference — B · application · services · Services overview and source freshness

Pattern and workflows — XP19

Historical mapping — services

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Future Platform services directory only after D-022: environment, capability/service, freshness, current known status, affected capability and safe next action. Avoid a dashboard of invented green checks.

Interactions — Filter service/capability/environment; open detail; inspect source/last updated; follow linked incident or recovery record.

Roles — Platform Owner with authorized operational scope. Redact tenant details/secrets; Academy Owner must not see platform internals.

Failure — Stale feed, collector failed, partial environment and actual outage must be distinguished; retry read only; never claim healthy on missing data.

Verify — D-022 source/cadence, stale/no-data, tenant isolation, redaction, bounded refresh, status accuracy and mobile.

## S52 · Service detail · platform · open

Original Apex reference — B · application · services · Detail > selected capability

Pattern and workflows — XP19

Historical mapping — services · detail

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Service detail should explain service identity, environment, dependencies, permitted metrics, last observation, affected capability, incident links and safe runbook reference. Use freshness labels and source provenance.

Interactions — Open from service list/impact map; inspect bounded observations; link to incident/backup/impact; no restart or mutation until authorized action contracts.

Roles — Platform Owner only. Any support operator capability requires separate D-021/operational policy; not implied.

Failure — Unknown, stale, unavailable and not collected are separate; preserve originating filter on Back; no false service health.

Verify — Authoritative source, freshness bounds, dependencies, tenant redaction, permission denial, failure and exact list return.

## S53 · Health & quality · platform · open

Original Apex reference — B · application · services · Health and quality > affected capability

Pattern and workflows — XP19

Historical mapping — services · health

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Future quality view with explicit metric definition, denominator, time window, source, sample coverage and freshness. Keep estimates separate from verified readings and expose unavailable sources.

Interactions — Filter by service/time/environment; drill into an affected capability/incident; compare only comparable windows.

Roles — Platform Owner with explicit ops scope. No academy-specific content beyond redacted evidence.

Failure — Missing collector ≠ zero incidents; partial sample ≠ healthy; stale sample is labeled stale. Return restores query.

Verify — Metric contracts, denominator, sample completeness, stale/late collector, EN/AR labels, accessible charts, role redaction and reproducibility.

## S54 · Usage & limits · platform · open

Original Apex reference — B · application · services · Usage and limits > meter

Pattern and workflows — XP19

Historical mapping — services · usage

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Separate product entitlement limits from measured consumption. Show current plan allowance, measured value, measurement window, warning threshold only if configured, and source freshness.

Interactions — Select metric/period, inspect affected academy, compare current entitlement/usage, open a permitted plan/change path.

Roles — Platform Owner sees platform-wide usage within authorized commercial projection; Academy Owner sees only own entitlements and usage.

Failure — Unavailable measurement is not zero; quota calculation must use exact plan version/effective date; refresh must not change selection.

Verify — Meter definition and source, offer-version linkage, threshold policy, stale/partial data, role scoping, cross-academy denial, exact period.

## S55 · Costs & plans · platform · open

Original Apex reference — B · application · services · Cost and plan > period

Pattern and workflows — XP19

Historical mapping — services · cost

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · D-022

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Show cost only from an authoritative source with currency, period, allocation method and actual/estimate status. Separate AcademyOS internal service cost from academy subscription revenue and family collections.

Interactions — Filter period/service; inspect source calculation and cost driver; export only authorized summary.

Roles — Platform Owner finance/ops permissions as accepted. Academy Owner must not see platform infrastructure cost; family finance remains separate.

Failure — Missing provider invoice must not be filled with estimates; estimates are labeled; currency mismatch blocks aggregation; return preserves filters.

Verify — Cost source/provenance, currency and period reconciliation, estimated vs actual labels, missing provider, access denial and audit.

## S56 · Capability impact map · platform · open

Original Apex reference — B · application · services · Impact > dependency and fallback

Pattern and workflows — XP19

Historical mapping — services · impact

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Future dependency graph with capability/service nodes, direction, critical path, affected product capability, last observed state and evidence drawer. Use a compact list equivalent for accessibility.

Interactions — Select capability, trace dependencies and affected feature, jump to source detail/incident, copy stable references; no automated remediation.

Roles — Platform Owner only with redacted tenant scope. Do not expose tenant data or imply restart/repair rights.

Failure — Unknown dependency and stale graph are explicit; fallback is shown only if verified; Back preserves selected node and zoom.

Verify — Authoritative dependency registry, missing/cycle cases, freshness, accessibility list alternative, role/redaction, selected-node return and actual incident evidence.

## S57 · Backups & recovery · platform · open

Original Apex reference — B · application · services · Backup > separate restoration evidence

Pattern and workflows — XP19

Historical mapping — services · backup

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · D-015; D-016

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Separate backup inventory, retention/coverage and restore-test evidence. Each backup record shows source, scope, point-in-time, integrity/verification and retention; restoration is a distinct, highly gated workflow.

Interactions — Inspect backup, compare retention, request/record a test restore only under explicit policy, view immutable result. No restore button in a read-only monitoring preview.

Roles — Platform Owner with specific operational recovery authority; sensitive data and tenant contents redacted. Production restore requires separate release/incident authority.

Failure — Backup exists ≠ restore succeeded. Missing checksum, expired retention, partial restore and unknown operation block success labels.

Verify — D-022 and recovery policy, immutable evidence, checksum, restore isolation, RPO/RTO only if accepted, approval, rollback and no production action from prototype.

## S58 · Incidents & changes · platform · open

Original Apex reference — B · application · services · Incidents > change history

Pattern and workflows — XP19

Historical mapping — services · incidents

Requirements — F0 onward; proposed placement pending D-018; prototype availability separate · AO-161; AO-162; AO-163; AO-164; AO-165; AO-166; AO-167; AO-168 · SEC-J27 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: observation/freshness; impact detail; cost provenance; incident and recovery evidence

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J27-A01 · J27-A01–A04 · Platform Owner redacted review fixture · inventory; unknown/stale; collector failure; cost provenance; impact; backup vs restore; incident proposal/recovery · AT-161; AT-162; AT-163; AT-164; AT-165; AT-166; AT-167; AT-168 · D-022; operational-action policy · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L17 · Critical incidents and freshness of observations · Bounded collector cadence; explicit refresh subject to limits · Collector unavailable versus actual outage; last-known stale values

December 22 · boundary only · J27

Composition — Timeline of verified incident/change records with severity, affected capability, start/updated/resolved times, status source, communication and linked evidence. Keep proposals separate from executed changes.

Interactions — Filter incidents, inspect impact, follow linked service/backup/audit record; draft change proposal only if an approved action exists.

Roles — Platform Owner operations only; redact academy-specific data; no Manager or academy authority implied.

Failure — Stale collector, duplicate events, unknown resolution and proposed-but-not-executed changes must be explicit.

Verify — Event source, timestamps/timezone, dedupe, affected scope, state transition, permission and actual recovery evidence.

## S59 · Admission requests/review · platform · open

Original Apex reference — B · application · platform · Admission review using directory selection and panelContent

Pattern and workflows — XP15 · W01

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · admission

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-003; AO-008; AO-011 · SEC-J02 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — 22 Dec current-source UIUX evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-22/academy-directory/comparison.md. Original/current unselected EN 1440x900 captures are byte-identical; selected detail was reviewed EN desktop and AR phone. The current billing link is an identified cross-workspace difference, and the exact selected academy ID and admission return were exercised in the P6 route suite. Component test and screenshots are linked in that note. This remains local and partial; keep S59 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J02-A01 · J02-A01 · Platform Owner · validation; review; receipt; failed delivery; unknown · AT-003; AT-008; AT-011 · M1-D2/D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

December 22 · representative preview · 

Composition — Admission queue separate from academy directory. Show request status, submitted evidence, duplicates and review decision beside selected record; once accepted, link to academy profile/appointment with explicit origin.

Interactions — Filter requests, select one, inspect evidence, accept/reject/request clarification only if supported, then return to queue preserving filters.

Roles — Platform Owner admission authority only. Academy Owner has no admission review permission; no appointment or email delivery is inferred from request creation.

Failure — Duplicate create, rejected admission, failed invitation delivery and unknown create outcome are separate. Return to exact request; no silent duplicate academy.

Verify — Matched original compare, exact academy ID, decision authorization, invitation/delivery separation, retry/original recovery, EN/AR, five widths, theme, focus and Owner.

## S60 · Academy directory · platform · open

Original Apex reference — B · application · directory · Adapt Players list > Profile > Close panel to academy directory

Pattern and workflows — XP05 · W01

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · directory

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-003; AO-008; AO-011 · SEC-J02 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J02-A01 · J02-A01 · Platform Owner · validation; review; receipt; failed delivery; unknown · AT-003; AT-008; AT-011 · M1-D2/D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

December 22 · representative preview · 

Composition — Platform academy directory with stable academy identity, lifecycle/admission status, sport(s), branches and commercial status only where available. Do not copy player columns or mix admission queue into this directory.

Interactions — Search/filter/sort/page, select academy into inspector, open admission or billing through explicit links, return to same population.

Roles — Platform Owner with active platform grant. Academy Owner cannot enumerate other academies; no routine player/family/roster information.

Failure — Failed cursor vs empty, suspended vs rejected vs unknown, role revocation, stale selection and lost page are distinct; 503 retains filters.

Verify — Exact route/role authority, population and fields, selected academy return, pagination, cross-tenant denial, EN/AR and responsive.

## S61 · Create academy/review · platform · open

Original Apex reference — C · application · platform · Compose academy creation and review from admission and admin form patterns

Pattern and workflows — XP08 · W01

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · create

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-003; AO-008; AO-011 · SEC-J02 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — 22 Dec current-source UI evidence: docs/07-handoff/evidence/apex-phase11-p6-current-source-2026-12-22/academy-directory/ui-receipt.json. The actual React component test covered synthetic creation, invitation/setup and lost-response/unknown-state recovery, bilingual phone/desktop variants and focus. It uses synthetic identity/transport adapters and is not API/database or hosted authorization proof. The broader catalog screen and dependent policy remain incomplete; keep S61 open.

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J02-A01 · J02-A01 · Platform Owner · validation; review; receipt; failed delivery; unknown · AT-003; AT-008; AT-011 · M1-D2/D3 · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L02 · Saved academy or resumable next setup action · Commit; acceptance; setup change · Lost response uses same operation; partial invitation visible

December 22 · representative preview · 

Composition — Guided create/review wizard: identity and duplicate check, approved academy profile, requested sports/branches and initial Owner appointment, then a final impact/receipt summary. Keep appointment/delivery separate.

Interactions — Draft, validate, review duplicate candidate, create once, appoint/invite intended Owner and inspect result; resume original after interruption.

Roles — Platform Owner only. Creating academy does not itself prove owner accepted, email delivered or entitlement activated.

Failure — Duplicate submission, unknown create result, invitation rejected/expired, partial setup and wrong identity are distinct; same academy ID restored on retry.

Verify — API/database and auth boundary separately, unique IDs, duplicate, same-original recovery, invitation wrong identity, no false delivery, EN/AR mobile and desktop, Owner acceptance.

## S62 · Owner appointment and delivery status · platform · open

Original Apex reference — C · application · platform · Compose appointment status from membership and delivery history

Pattern and workflows — XP22 · W02

Historical mapping — apps/web/src/components/onboarding-workspace.tsx · platform · appointment

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-008 · SEC-J03 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Remaining: table/inspection/receipt presentation as required by actual M1 data

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J03-A03 · J03-A03 · Platform Owner · queued; failed; unknown; revoked; reissue · AT-005; AT-006; AT-008 · M1-I · design/experience-prototype-v1/docs/batch-1-action-contracts.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

December 22 · representative preview · 

Composition — Owner appointment inspector with invited identity, selected academy, intended role/scope, invite state, created time, expiry/revoke state and separate provider delivery evidence.

Interactions — Issue/reissue/revoke within current authority; open invite status; return to selected academy/admission; no manual mark-as-delivered control.

Roles — Platform Owner appointment authority only. Invited Owner must accept as intended identity. Other invitation types remain their own lifecycle.

Failure — Queued ≠ delivered; unknown response reconciles original; wrong identity, expired, revoked and consumed states prevent replay; return retains academy context.

Verify — Provider delivery evidence, invite token lifecycle, duplicate/reissue, wrong recipient, revocation after acceptance, actor/audit, EN/AR and mobile.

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

## S66 · People import preview/results · academy · open

Original Apex reference — B · application · admin · Import > preview and row result

Pattern and workflows — XP08 · W09

Historical mapping — admin · import

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-013; AO-020 · SEC-J06 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: scoped directory; duplicate review; relationship review; import result list

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J06-A02 · J06-A02 · Operator fixture · import preview; eligible/duplicate/invalid; partial; reconcile; archive/restore · AT-013; AT-020 · D-003; D-004; D-015 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

Loading and recovery — L06 · Permitted overview and relationship state · Tab open; relationship change; commit · Disputed/pending relationship; partial tab failure; expired access;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask

December 22 · representative preview · 

Composition — Import preview with file/source, field mapping, row eligibility, duplicate collision, validation errors and explicit write count. Results table links back to source row and final record.

Interactions — Upload/choose file, map fields, preview, filter valid/duplicate/invalid, resolve allowed conflicts, confirm one batch and inspect per-row outcome.

Roles — Owner or approved Manager/import authority only; branch/record scope enforced. Do not mass-create family links or payer/consent grants by import.

Failure — Partial import, retry and unknown batch must reconcile per-row original IDs; invalid rows do not block unrelated valid rows if contract says partial; no blind re-upload.

Verify — D-003/D-004/D-015, sample CSV, encoding/RTL, duplicate and invalid, partial failure, idempotency, row reconciliation, role scope and export receipt.

## S67 · Ownership/lifecycle review · platform · open

Original Apex reference — B · application · platform · Lifecycle > protected ownership review

Pattern and workflows — XP15 · W24

Historical mapping — platform · lifecycle

Requirements — See canonical domain release map; proposed placement pending D-018; prototype availability separate · AO-005; AO-006; AO-007; AO-008; AO-009; AO-010; AO-017; AO-018 · SEC-J05; SEC-J08 · Dependent workflow policy must be checked

Components — WorkspaceShell; Button; Input; Select; StatusBadge; semantic CSS tokens · Proposed: scoped directory; duplicate review; relationship review; import result list

Review note — No scoped note

Correction review — Compare rendered states with the reference. No specific deviation recorded.

Action contract — IMP-J05-A01 · J05-A01; J08-A01 · Operator / platform recovery fixture · pending staff; branch transfer; revoked; ownership case · AT-005; AT-006; AT-007; AT-008; AT-009; AT-010; AT-017; AT-018 · D-003 beyond M1; D-021 · design/experience-prototype-v1/docs/batch-5-final-handoff.md

Loading and recovery — L03 · Current invitation and safe acceptance action · Accept; revoke; expiry; scope change · Wrong account; expired or already-used invite; delivery pending

Loading and recovery — L05 · Searchable first permitted page · Debounced search/filter; next page; save · Failed query differs from no match; preserve filters;Owner401 masks private results without role-loss cleanup;retains exact original/draft and retries current scope;completed empty differs from unfinished replacement;label the older downloaded directory without losing confirmed save or replacing the create;secondary profile pending does not hide the checked directory;Back/search/row replacement abort obsolete detail and fence late success/failure;current401/403 still mask; profile-only recovery cannot establish directory completeness; a confirmed registration stays confirmed during current list recovery; held online search labels retained checked rows as previous results, pauses their actions and exposes Clear; short input in checked scope sends zero reads and shows no count; protected local filtering keeps result geometry

December 22 · representative preview · 

Composition — Platform lifecycle review should show academy ownership, current Owner(s), appointments, staff membership lifecycle and protected transitions with clear before/after authority. Keep commercial subscription and data lifecycle separate.

Interactions — Review pending ownership change, appoint/transfer/revoke only when exact accepted workflow exists, inspect invitation and audit, return to academy detail.

Roles — No new ownership power, Manager right or impersonation. Protect sole Owner, current authority and platform-vs-academy separation.

Failure — Last-owner removal, pending invite, wrong account, stale session, revoked/expired appointment and ownership unknown all block unsafe transition; retain original authority on failure.

Verify — D-003/D-021, last Owner, self-escalation, transfer, wrong recipient, revoked session/open tab, audit and current membership recheck.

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

## Current routes and register state

/[locale]/[...unknown] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — unresolved

/[locale]/guardian-invitation · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/guardian-invitation/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/appointment-directory.tsx, apps/web/src/components/guardian-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/invitation · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/invitation/page.tsx, apps/web/src/components/admission-directory.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/onboarding-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/timezone-select.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/page.tsx, apps/web/src/components/apex/apex-cinematic-landing.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-launch.tsx

/[locale]/platform/commerce · Dec 22 links S08, S09 · open · historical links S08, S09
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/platform/commerce/page.tsx, apps/web/src/components/demo-conversion-flow.tsx, apps/web/src/components/platform-owner-commercial-overview.tsx, apps/web/src/components/platform/AcademiesView.tsx, apps/web/src/components/platform/AcademyBillingView.tsx, apps/web/src/components/platform/CatalogView.tsx, apps/web/src/components/platform/DemosAuditView.tsx, apps/web/src/components/platform/FinanceView.tsx, apps/web/src/components/platform/OverviewView.tsx, apps/web/src/components/platform/PaymentReviewView.tsx, apps/web/src/components/platform/PlatformDrawer.tsx, apps/web/src/components/platform/PlatformHeroStrip.tsx, apps/web/src/components/platform/PlatformPortalApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/platform · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/platform/page.tsx, apps/web/src/components/platform/PlatformAdmissionApp.tsx, apps/web/src/components/platform/PlatformDrawer.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx

/[locale]/service-setup · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/service-setup/check-button.tsx, apps/web/src/app/[locale]/service-setup/page.tsx, apps/web/src/components/ui/controls.tsx

/[locale]/sign-in/[[...sign-in]] · Dec 22 links S01 · open · historical links S01
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/sign-in/[[...sign-in]]/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/trainer-invitation · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/trainer-invitation/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/appointment-directory.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/trainer-workspace.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/attendance/[event] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/attendance-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/attendance/corrections · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/attendance/corrections/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/correction-workspace.tsx, apps/web/src/components/owner/OwnerAttendanceHubApp.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/qr-camera.tsx, apps/web/src/components/qr-print-card.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/attendance/scan · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/attendance/scan/page.tsx, apps/web/src/components/owner/OwnerAttendanceHubApp.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/qr-camera.tsx, apps/web/src/components/qr-print-card.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/attendance/settings · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/attendance/settings/page.tsx, apps/web/src/components/owner/OwnerAttendanceHubApp.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/qr-camera.tsx, apps/web/src/components/qr-print-card.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/billing · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/billing/page.tsx, apps/web/src/components/owner/OwnerBillingApp.tsx, apps/web/src/components/owner/OwnerBillingDeskPanel.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/calendar · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/calendar/page.tsx, apps/web/src/components/owner-workspace-device.tsx, apps/web/src/components/owner/OwnerCalendarApp.tsx, apps/web/src/components/owner/OwnerCalendarOpsDrawers.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/schedule-briefing.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/class-media/[event] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/class-media/[event]/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/class-media-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/commercial · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — unresolved

/[locale]/workspace/[academy]/development · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/development/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/development-workspace.tsx, apps/web/src/components/owner/OwnerDevelopmentApp.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/gallery · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/gallery/page.tsx, apps/web/src/components/owner/OwnerGalleryApp.tsx

/[locale]/workspace/[academy]/guardian/billing · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/billing/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/billing-workspace.tsx, apps/web/src/components/guardian-payment-proof-panel.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/guardian/calendar · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/calendar/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/calendar-roster-disclosure.tsx, apps/web/src/components/experience-workspace.tsx, apps/web/src/components/owner-workspace-device.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/schedule-briefing.tsx, apps/web/src/components/schedule-views.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/guardian/development · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/development/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/development-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/guardian/home · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/home/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/calendar-roster-disclosure.tsx, apps/web/src/components/experience-workspace.tsx, apps/web/src/components/owner-workspace-device.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/schedule-briefing.tsx, apps/web/src/components/schedule-views.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/guardian · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/appointment-directory.tsx, apps/web/src/components/guardian-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/guardian/privacy · Dec 22 links outside snapshot · unmapped · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/privacy/page.tsx, apps/web/src/components/guardian-privacy-workspace.tsx, apps/web/src/components/ui/toast.tsx

/[locale]/workspace/[academy]/guardian/training · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/guardian/training/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/guardian-training-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/home · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/home/page.tsx, apps/web/src/components/calendar-roster-disclosure.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerHomeApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/page.tsx, apps/web/src/components/admission-directory.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/onboarding-workspace.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/timezone-select.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/platform-plan · Dec 22 links S45 · open · historical links S45
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/platform-plan/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerPlatformPlanApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/players/[player]/card · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/players/[player]/card/page.tsx, apps/web/src/components/owner/OwnerPlayerCardApp.tsx, apps/web/src/components/qr-print-card.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/players/[player]/guardians · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/players/[player]/guardians/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerPlayerGuardiansApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/players/[player] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — unresolved

/[locale]/workspace/[academy]/players · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/players/page.tsx, apps/web/src/components/owner/OwnerBillingDeskPanel.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerPlayersApp.tsx, apps/web/src/components/qr-print-card.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/programs/[program]/[day]/change · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/change/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerSessionChangeApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/programs/[program]/[day] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/page.tsx, apps/web/src/components/owner/OwnerDatePlanApp.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/programs/[program] · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerProgramHubApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/programs/[program]/plan · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/plan/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerProgramHubApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/programs/[program]/publish · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/publish/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerProgramHubApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/programs · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/programs/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerProgramSquadModal.tsx, apps/web/src/components/owner/OwnerProgramsApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/reports · Dec 22 links outside snapshot · unmapped · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/reports/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerReportsApp.tsx, apps/web/src/components/ui/toast.tsx

/[locale]/workspace/[academy]/staff · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/staff/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerStaffApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/support · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/support/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerSupportApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace/[academy]/trainer/calendar · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/trainer/calendar/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/calendar-roster-disclosure.tsx, apps/web/src/components/experience-workspace.tsx, apps/web/src/components/owner-workspace-device.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/schedule-briefing.tsx, apps/web/src/components/schedule-views.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/trainer/compensation · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/trainer/compensation/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/trainer-compensation-workspace.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/trainer/home · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/trainer/home/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/calendar-roster-disclosure.tsx, apps/web/src/components/experience-workspace.tsx, apps/web/src/components/owner-workspace-device.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/schedule-briefing.tsx, apps/web/src/components/schedule-views.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/trainer · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/trainer/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/appointment-directory.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/trainer-workspace.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/trainer/schedule · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/trainer/schedule/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/publication-workspace.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/[locale]/workspace/[academy]/trainer-compensation · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/[academy]/trainer-compensation/page.tsx, apps/web/src/components/owner/OwnerDrawer.tsx, apps/web/src/components/owner/OwnerTrainerPayApp.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-runtime.tsx

/[locale]/workspace · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/[locale]/workspace/page.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-chooser-app.tsx

/ · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — unresolved

/prepared-register · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/prepared-register/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/prepared-register-panel.tsx, apps/web/src/components/prepared-register-startup.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

/prepared-workspace · Dec 22 links unmapped · open · historical links unmapped
Static TSX candidates (excludes dynamic imports and inherited layouts) — apps/web/src/app/prepared-workspace/page.tsx, apps/web/src/components/apex/apex-appearance-studio.tsx, apps/web/src/components/apex/apex-command-search.tsx, apps/web/src/components/apex/apex-tabs.tsx, apps/web/src/components/calendar-roster-disclosure.tsx, apps/web/src/components/experience-workspace.tsx, apps/web/src/components/owner-workspace-device.tsx, apps/web/src/components/owner/owner-apex-context.tsx, apps/web/src/components/people-workspace.tsx, apps/web/src/components/player-lifecycle.tsx, apps/web/src/components/player-name-correction.tsx, apps/web/src/components/player-private-details.tsx, apps/web/src/components/prepared-register-panel.tsx, apps/web/src/components/prepared-register-session.tsx, apps/web/src/components/prepared-workspace-startup.tsx, apps/web/src/components/register-account-context.tsx, apps/web/src/components/schedule-briefing.tsx, apps/web/src/components/schedule-views.tsx, apps/web/src/components/theme-toggle.tsx, apps/web/src/components/ui/confirm-dialog.tsx, apps/web/src/components/ui/controls.tsx, apps/web/src/components/ui/skeleton.tsx, apps/web/src/components/ui/toast.tsx, apps/web/src/components/workspace-launch.tsx, apps/web/src/components/workspace-layout.tsx, apps/web/src/components/workspace-panes.tsx, apps/web/src/components/workspace-runtime.tsx, apps/web/src/components/workspace-separator.tsx, apps/web/src/components/workspace-shell-context.tsx, apps/web/src/components/workspace-shell.tsx

## API inventory

/api/appearance

/api/attendance

/api/billing

/api/billing-desk

/api/build-info

/api/class-media

/api/cron/commercial-lifecycle

/api/development

/api/experience

/api/guardian-training

/api/guardians

/api/health

/api/jobs/guardians

/api/jobs/invitations

/api/jobs/setup

/api/jobs/trainers

/api/local-runtime

/api/onboarding

/api/ops

/api/people

/api/planning

/api/platform-commerce/billing-notification-test

/api/platform-commerce/demo-verification

/api/platform-commerce

/api/platform-commerce-webhook

/api/privacy

/api/program-planning

/api/programs

/api/publication

/api/qr

/api/register-dispatch

/api/register-download

/api/register-key

/api/reports

/api/session-changes

/api/setup/email

/api/setup/verify

/api/support

/api/trainer-compensation

/api/trainers

/api/webhooks/clerk-email

/api/workspace-download

/api/workspace-key

## Planned journey contracts

J01 · Identity and context · All roles · Sign in; recover account; choose academy/role; switch context; sign out · S01–S04 · Wrong account; revoked membership; interrupted edit

J02 · Academy admission · Platform Owner; Academy Owner · Review admission; create academy; appoint owner; activate/suspend · S06–S07; S13 · Duplicate create; rejected admission; suspended tenant

J03 · Invitation lifecycle · Owner; Manager; Trainer; Guardian · Invite; accept; expire; resend; revoke · S02; S21 · Wrong recipient; expired link; delivery pending

J04 · Academy setup · Academy Owner · Set branches; sports; timezone; contacts; resume checklist · S13–S15 · Partial setup; referenced branch; changed timezone

J05 · Authority lifecycle · Academy Owner; Manager · Grant scope; change role; suspend/revoke; review history · S20–S21 · Last owner; stale sessions; self-escalation

J06 · Player records · Owner; Manager · Search; duplicate review; register; edit; archive; restore · S16–S18 · Lost save response; duplicate; restricted fields

J07 · Family relationships · Owner; Manager; Guardian; Player · Link/verify guardian; unlink; review relationship; age transition · S17–S19 · Disputed authority; revoked link; sibling privacy

J08 · Staff records · Owner; Manager; Trainer · Invite staff; update profile; assign branches; transfer/archive · S20–S21 · Private compensation; pending provision; revoked QR

J09 · Program setup · Owner; Manager · Create program; review generated sessions; publish/archive · S22–S25 · Date generation failure; timezone; historic records

J10 · Enrollment and capacity · Owner; Manager · Enroll; remove; assign roster; resolve capacity · S24; S26 · Concurrent final place; financial effects; duplicate request

J11 · Session changes · Owner; Manager; Trainer · Assign/substitute trainer; reschedule; cancel; resolve coverage · S23–S27 · Stale review; affected recipients; overnight conflicts

J12 · Attendance capture · Trainer; Manager · Open Today; scan/manual mark; complete session · S24; S27; attendance screens · Lost response; repeated scan; unassigned trainer

J13 · Attendance corrections · Trainer; Owner; authorized Manager · Request; review; approve/reject correction · Attendance review screens · Stale register; duplicate approval; changed authority

J14 · Offline attendance · Trainer · Queue locally; reopen; synchronize; resolve conflict · S27; offline states · Account switch; storage pressure; rejected sync

J15 · Family daily use · Guardian; Player · Choose child; view next session; attendance and required actions · Family portal screens · No verified link; cancelled session; stale update

J16 · Development evaluation · Trainer; reviewer; Guardian; Player · Draft; review; reject; publish; revise; view progress · Evaluation screens · Private notes; unpublished draft; withdrawn access

J17 · Family billing · Owner; authorized finance operator; Guardian · Set fees; issue bill; allocate receipt; view balance · Family finance screens · Rounding; payer authority; duplicate receipt

J18 · Payment recovery · Authorized finance operator; payer · Verify pending payment; reconcile; reverse/refund · Payment and reconciliation screens · Provider timeout; duplicate webhook; unknown settlement

J19 · Trainer compensation · Owner; Trainer · Set contract; calculate; review; approve; record payout; view statement · Compensation screens · Effective dates; rejected request; duplicate payout

J20 · Platform commerce · Platform Owner; Academy Owner · Assign plan; manage entitlement/trial; invoice; review proof · S08–S09 · Incompatible downgrade; unknown settlement; scope confusion

J21 · Private media · Authorized staff; Guardian; Player · Upload; tag; review consent; view; remove/restore where permitted · S33; broader media screens planned · Partial upload; expired access; revoked consent

J22 · Communications · Authorized sender; recipients · Select audience; preview; send; view delivery; manage preferences · S05; communication screens · Wrong child link; bounced delivery; retry

J23 · Support · All authorized roles; scoped support operator · Open ticket; reply; attach; resolve; reopen · S35; broader support screens planned · Private internal reply; expired object; restricted support

J24 · Inventory · Authorized branch staff · Receive; move; adjust; review quantities · Inventory screens · Concurrent movement; unavailable balance; wrong branch

J25 · Reports and export · Owner; authorized Manager; Platform Owner within scope · Filter; inspect source; export complete snapshot · Reports and export screens · Partial dataset; stale metrics; export expiry

J26 · Privacy requests · Authorized subject/guardian; reviewer · Review consent; request export/deletion; apply hold; track outcome · Privacy and consent screens · Disputed authority; financial hold; irreversible deletion

J27 · Services and operations · Platform Owner · Inspect health/usage/costs; trace impact; investigate incident; review recovery · S51–S58 · Stale collector; service outage; estimated costs

J28 · Personal preferences · All roles · Set language/theme; notification preferences; review account security · S04–S05 · RTL reflow; failed save; external authentication handoff

## Review scenarios and historical frame counts

entry · 00 · Current welcome and entry boundary · Signed-out visitor · J01 · Actual welcome → configured sign-in link / unavailable configuration. Clerk sign-in, verification and account menu are provider-owned gaps, not fabricated here. · frames 12

onboarding · 01 · Admission → invitation → workspace → setup · Platform Owner / Academy Owner · IMP-J02-A01; IMP-J03-A01; J04 · Create synthetic academy → review appointment → invitation/account entry → accept → select workspace → branch/sport/timezone → resume · frames 280

people · 02 · Player registration and duplicate review · Academy Owner · IMP-J06-A01 · Directory → fictional player name → scoped possible duplicates → review → register → reopen profile · frames 244

guardians · 03 · Guardian appointment and minimal access · Academy Owner / Guardian · IMP-J07-A01 · Player → review exact link → invitation → acceptance → linked name/branch → end link · frames 177

trainers · 04 · Trainer appointment and minimal profile · Academy Owner / Trainer · IMP-J08-A01 · Staff → review branch scope → invitation → acceptance → own name/role/branch → end appointment · frames 93

programs · 05 · Draft programs and all dated sessions · Academy Owner · IMP-J09-A01 · Programs → weekdays and different times → full-period preview → prepare → pause/resume → confirm → dated list · frames 281

planning · 06 · Plan one date · Academy Owner · J09; J10 · Date → capacity → eligible Trainer/player candidates → roster changes → review → save → reopen · frames 93

program-planning · 07 · Plan a whole program atomically · Academy Owner · J09; J10 · Shared/weekday choices → preserve individual plans → review all → prepare → save all together → recovery · frames 127

publication · 08 · Publish → assigned Trainer schedule → withdraw · Academy Owner / Trainer · J09; J10 · Review future planned dates → prepare/publish together → assigned schedule → own roster → withdraw before editing · frames 120

session-changes · 09 · Move/cancel a dated session · Academy Owner · J09 · Private future date → old/new time and reason → conflict checks → confirm → retained history / cancellation · frames 83

attendance · 10 · Online attendance and Owner correction · Trainer / Academy Owner · IMP-J13-A01 · Authorized session → full roster → Present/Absent review → commit → Owner correction reason/history · frames 262

guardian-training · 11 · Guardian linked-player schedule and attendance · Guardian · J13; J15 · Approved player → week/list/calendar → published session → own current attendance → access removed · frames 21

corrections · 12 · Trainer requests an attendance correction · Trainer / different-account Academy Owner / Guardian · J13 · Saved mark → request/reason → Pending unchanged → Owner approve/reject → retained result/history · frames 102

qr-attendance · 13 · Player card, windows and automatic QR matching · Academy Owner / Trainer · J13; J14 · Issue/replace/revoke card → scan windows → scoped scanner → one match / choose simultaneous match → duplicate protection · frames 114

development · 14 · Reviewed development feedback and family publication · Trainer / different-account Academy Owner / Guardian · IMP-J16-A01 · Draft → submit → return/revise → publish exact snapshot → Guardian public fields → withdraw/history · frames 154

experience-projections · 15 · Role homes and dated calendars · Academy Owner / Trainer / Guardian · J07; J08; J09; J10; J11; J12; J13; J15; J16 · Current role/link → authoritative home panels → bounded week/month → session details → existing exact task; unavailable and revoked views clear private content · frames 76

workspace-layout · 17 · Shared adaptive layout controls and scrolling · Owner / shared presentation · J01; J06; J09; J12 · Actual shell/panes with explicitly fictional long content → independent scroll → resize/hide → compact navigation → reset → responsive dialog. Structural evidence, not domain/API permission proof. · frames 285

billing · 18 · Family billing to reconciled statement · Academy Owner / verified Guardian with a billing grant · J17-A01; J18-A01 · Scoped Academy Owner grant → effective fee → preview and issue → verified receipt → lost reply recovery → credit and allocation correction → Guardian statement, paginated CSV and revocation. Local synthetic roles and signed disposable data. · frames 135

trainer-compensation · 19 · Staff attendance to Trainer earnings and payout · Academy Owner / assigned or substitute Trainer · IMP-J19-A01 · Verify completed session coverage → apply effective terms → prepare and approve → recover original payout → reconcile private Trainer statement and post linked correction · frames 134

platform-commerce · Platform plan and billing · Platform Owner / Academy Owner · IMP-J04-A01; IMP-J04-A02; IMP-J04-A03 · Invite and accept → save initial academy setup → assign the fictional plan → issue invoice → recover original claim → verify settlement and restored access · frames 879

class-media · Private class photos · Academy Owner / explicitly assigned Manager · IMP-J21-A01 · Prepare synthetic photos on the device → recover the original draft → verify each depicted player's consent → publish to class staff → open → withdraw → confirm deletion and expiry · frames 23

support · In-app support tickets · Active academy members · IMP-J23-A01 · Open the ticket list → create a ticket → reply → resolve and reopen → recover an interrupted request → return to the selected academy · frames 120

not-found · 23 · Public error and same-locale return · Signed-out visitor · Public route recovery · Unknown English or Arabic route → actual 404 → return to the matching public home. · frames 12

## Design and workflow specifications · targets only, never runtime evidence

# Shared experience library

Use XP01–XP24 as reusable patterns. Platform G1–G8 stay local and unchanged. These patterns are design references, not additional verification scores, routes or work items. One view can use several. Start from the original [Signature reference](../DESIGN-SYSTEM.md) and [component contracts](../phases/03-components.md). Preserve the chosen density, font, palette, glass, navigation, reduced motion and contrast. Use the original [commercial measurements](../phases/platform-owner-design.md) for matching commercial layouts only.

| Pattern | Desktop composition and primary decision | Phone and keyboard adaptation | Failure or acceptance probe |
| --- | --- | --- | --- |
| XP01 Shell | Carbon navigation, active identity and scope, workspace tabs, search, command area, canvas. One selected destination. | Compact identity switcher and role-specific bottom navigation. Keyboard reaches overflow and current tab. | Switch academy mid-request. No old data flashes. Guard dirty edits and close only the intended tab. |
| XP02 Executive overview | Short heading, period and freshness, meaningful metrics, exception list, comparable trend when available, portfolio. | Two metrics per row or stack for currency. Urgent item first. Text alternative to graph. | Drill to precisely matching population. Partial source cannot yield an all-clear. |
| XP03 Daily operations | Date and branch, next commitment, timeline, urgent actions and recent changes. | Next action first. Agenda in chronological reading order. | Verify midnight, branch change, empty day versus failed read and rescheduled event. |
| XP04 Attention | Severity, consequence, scope, age, reason and one safe action. Stable domain identity. | Plain-language summary and next step. Focus next item after resolution. | Deduplicate. Refresh authoritative state after action. Reading a notice never resolves work. |
| XP05 Directory | Title and create, filters and count, sortable stable rows, pagination, optional inspector. | Prioritize identity, status, exception and disclosure. Filter sheet shows applied count. | Page two, filter, clear, no matches, deleted selection, failed cursor retry and Back. |
| XP06 Inspector | Trailing detail with identity, key facts, primary action and open-full link. Hide when unused. | Focused screen. Keyboard resize or reset, Escape restores trigger. | Select A then B under slow reads. Never pair A data with B header. |
| XP07 Profile | Breadcrumb, durable identity, lifecycle, one next action, scoped section tabs and history. | Identity remains visible while changing section. Preserve parent search. | Direct link, changed scope, archived record, vanished permission, refresh. |
| XP08 Guided edit | Bounded aligned form, required fields, dependent choices, consequence summary and safe cancel. | Single column, accessible labels, errors next to field, keyboard-safe submit. | Invalid, duplicate, pending, dirty close, lost response and confirmed reopening. |
| XP09 Scheduling | Period, branch, resource filters, calendar and selected event. Show timezone and recurrence scope. | Agenda first, accessible list equivalent and explicit move control. | Overlap, unavailable resource, one occurrence vs series, stale revision and return to day. |
| XP10 Session | Program, time, facility, trainer, lifecycle, roster summary, allowed actions and changes. | Next permitted task and session identity above roster. | Cancelled, reassigned, unpublished and completed states must guard edits. |
| XP11 Register | Eligible roster, named statuses, unresolved count, correction and review. | One-handed controls, sticky progress and submit with content clearance. | Mixed marks, partial input, ambiguous scan, interrupted save and verified correction. |
| XP12 Development | Player and template, period, assessed categories, observations, draft and publication boundary. | One athlete or category at a time with explicit context and review. | Different scale, no baseline, private draft, withdrawn sharing, unpublished result. |
| XP13 Finance | Entity, period, currency, separate invoices, cash, allocations, balance and exceptions. | Label each figure and link to ledger detail. | Reconcile paginated totals, partial payment, credit and currency boundaries. |
| XP14 Invoice | Responsible entity, lines, due dates, adjustments, receipts, allocations and balance. | Summary first, expandable calculation and receipt history. | Wrong payer, closed period, refund, stale amount, unauthorized sibling. |
| XP15 Decision | Filtered queue, selected case, evidence beside expected result, reason and consequences. | Summary → evidence → decision → restored queue. | Conflict, denial, duplicate submission, lost reply, audit and refreshed destination. |
| XP16 Compensation | Approved agreement, actual coverage, effective rate, adjustments, paid and remaining. | Own statement first, drill to source sessions. | Substitute, retroactive change, partial settlement and another trainer denied. |
| XP17 Subscription | Current terms, coverage, renewal mode, usage and next action. History on demand. | Price and currency, coverage and due state before plan details. | Unlimited vs unavailable, at limit, renewal disabled, pending proof and restriction. |
| XP18 Catalog | Product, plan versions, entitlements, dates, comparison and impact. | Select version, compare labeled old/new values, review. | Published terms remain historical. No provider activation. |
| XP19 Monitoring | Environment, timestamp, affected capability, impact, source and safe investigation. | Highest impact first with expandable redacted evidence. | Stale feed, unavailable service, operation running, backup without restore proof. |
| XP20 Mobile task | Provide equivalent desktop entry and contextual return. | One clear task, identity, reachable primary action and preserved progress. | Keyboard, rotation, rapid taps, interruption, zoom and safe-area overlap. |
| XP21 Family | Explicit academy and child, next training, shared progress, authorized financial summary. | Persistent child identity and accessible switcher when needed. | Multiple children with different grants. Stale response, withdrawn link and separate payer. |
| XP22 Entry | Explain destination, invitation state and identity, next required step and recovery. | Short form, password-manager support and return after supported handoff. | Expired invitation, wrong account, sign-in interruption, inaccessible destination. |
| XP23 Preferences | Group by personal, academy or platform scope. Preview supported changes and reset. | Compact groups with discoverable restore and explicit effect. | Reload, shared-device scope, theme contrast, language and dirty changes. |
| XP24 Recovery | Keep known-safe context, identify uncertain operation, show true status and next safe move. | Persistent inline state surviving navigation where supported. | Reopen after lost reply. Reconcile original operation. No duplicate effect or unsupported offline promise. |

## Common quality controls

- Use the original typographic hierarchy, tabular figures, aligned column edges, neutral data surfaces and selective accents. Glass belongs mainly to framing. Match the original at the same viewport before adapting. Keep the user's next decision above historical detail. No repeated commercial status, empty inspectors, giant banners, nested decorative cards or ornamental graphs.
- Use the same action verbs and glyphs for equivalent actions. Pair semantic color with text. Keep focus visible, provide named controls, logical reading order, keyboard alternatives to drag and non-color chart values. Check 200% zoom and touch targets around 44 CSS pixels where practical. A large hit area must not turn the checkbox graphic into a giant square.
- Use actual URL-backed language changes. Mirror structural direction, trailing panels and arrows in Arabic. Preserve identifier order, time meaning, amounts and bilingual names. No Latin tracking or forced uppercase on Arabic. Keep accessible table headings even in compact layouts.
- Follow original motion and reduced-motion settings. Where no reference exists use brief surface feedback and a single directional panel transition. Never wait for animations to commit, move focus behind a modal, replay charts during filtering or rely on a disappearing toast for a financial outcome.
- Loading reserves final geometry. First use offers a permitted next step. No matches offers a filter reset. Failed reads offer scoped retry. Denial clears data. Pending writes describe uncertainty. Confirmed results name what changed. Unknown values never render as zero. Every visible action needs a handler, a verified destination or an explained constraint.


# Connected outcomes

Use [11-closure](../phases/11-closure.md) for authoritative C1 Academy lifecycle, C2 Operating day, C3 Family account, C4 Trainer statement and C5 Personalization and continuity. W01–W25 are lookup labels for the earlier proposal. They are neither replacement scenarios nor new authorization. “Related” means test this consequence alongside the existing acceptance case. Apply C5 to every row. Use the existing approved domain when no C case directly applies.

| Workflow | Related | Actor, starting condition and intended linked result | Failure or recovery proof |
| --- | --- | --- | --- |
| W01 Academy creation | C1 | Platform → one academy and admission status | Duplicate submission or interrupted create, recover same identity |
| W02 Owner invitation | C1 | Intended Owner accepts and resumes required setup | Wrong identity, expired link, accepted but delivery needs review |
| W03 Subscription assignment | C1 | Platform terms → academy agreement version and correct limits | Ineligible version, stale change, historical agreement retained |
| W04 Subscription payment | C1 | Authorized Owner → eligible invoice → manual claim → pending review | Missing proof or lost reply, no double claim |
| W05 Platform review | C1 | Authorized decision → claim, invoice, coverage and Owner state | Conflict, rejection, stale evidence, no duplicate credit |
| W06 Plan change | C1 | Authorized change → effective terms, date, capacity and invoice consequences | Existing usage above target, cancel and preserve original terms |
| W07 Trainer invitation | C2 | Authorized staff action → intended Trainer enters assigned context | Expiry, wrong account, no automatic branch-wide access |
| W08 Assignment | C2/C4 | Published assignment → correct trainer schedule and actual coverage source | Reassignment removes former access, preserves history |
| W09 Player registration | C2 | Authorized administrator → one player and permitted profile | Similar names, duplicate, inaccessible branch |
| W10 Guardian invitation | C2 | Authorized relationship invitation → intended family acceptance | Acceptance alone cannot grant protected training or finance |
| W11 Consent and linking | C2/C3 | Approved grant actor → exact child and authorized fields | Missing product grant remains blocked. Withdraw one link and retest |
| W12 Enrollment | C2 | Eligible enrollment → published roster and permitted family schedule | Full capacity, inactive player, duplicate membership |
| W13 Session creation | C2 | Approved published event → same event across allowed roles | Draft hidden, trainer collision, incorrect timezone |
| W14 Move session | C2/C4 | Authorized revision → affected occurrence and updated schedules | Stale series change, historical coverage and downstream effects |
| W15 Cancellation | C2/C4 | Allowed cancellation → visible state and retained history | Existing marks or pay impact, S23 unresolved cases stay gated |
| W16 Attendance | C2 | Assigned trainer → 18 eligible marks reconciled to oversight and permitted result | Lost reply, ambiguous scan, duplicate prevention |
| W17 Correction | C2 | Approved correction → original preserved, new outcome and authorized views | Wrong actor, concurrent change, repeat submission |
| W18 Assessment | C2 related | Assigned trainer → draft and authorized review | Private notes and unsubmitted results inaccessible |
| W19 Development release | C2 related | Approved publication → permitted child result | Withdraw, wrong child, no consent and direct-link denial |
| W20 Family bill | C3 | Effective fee → bill → payer-specific statement | Scope, dates, duplicate generation and paged totals |
| W21 Family payment | C3 | Approved receipt workflow → recorded payment and correct party | Guardian submission is conditional. Never borrow platform proof rules |
| W22 Allocation | C3 | Authorized allocation → receipt and remaining balance | Partial receipt, reversal, foreign bill, authorization and idempotency |
| W23 Compensation | C4 | Actual assignment and rate → approval → partial payout → own statement | Substitute, cancellation, historical terms and duplicate payout |
| W24 Revocation | C5 and affected domain | Authorized revocation → subsequent reads, actions and cached scope protected | Open tab, old link, changed membership, offline restrictions |
| W25 Support | MP-B09 | Authorized user → private case → permitted reply and status | Misaddressed recipient, attachment denial and failed delivery |

## Evidence for each affected row

Identify task, responsible initiator, reviewer if required, visibility and mutation boundaries, authoritative record and prerequisites. Use stable synthetic identities across steps. Record the actual action and source state, observed persistence, affected roles after reload, open-tab response, required audit and delivery status. Compare against a denied identity. Exercise one relevant failure and recovery using the original operation. Check return context. Record skipped effects honestly.

Distinguish normal product action, API-only step, fixture seeding, synthetic transport, actual local persistent data, hosted proof and uncoached observation. If a helper substitutes for a required customer action, leave that action open. Never count an email as delivered from an invitation record. No live messages, money, provider actions or irreversible effects.


## December 22 proposal · J01

- title — Identity and context
- actors — All roles
- operations — Sign in; recover account; choose academy/role; switch context; sign out
- screen scope — S01–S04
- failure cases — Wrong account; revoked membership; interrupted edit

## December 22 proposal · J02

- title — Academy admission
- actors — Platform Owner; Academy Owner
- operations — Review admission; create academy; appoint owner; activate/suspend
- screen scope — S06–S07; S13
- failure cases — Duplicate create; rejected admission; suspended tenant

## December 22 proposal · J03

- title — Invitation lifecycle
- actors — Owner; Manager; Trainer; Guardian
- operations — Invite; accept; expire; resend; revoke
- screen scope — S02; S21
- failure cases — Wrong recipient; expired link; delivery pending

## December 22 proposal · J04

- title — Academy setup
- actors — Academy Owner
- operations — Set branches; sports; timezone; contacts; resume checklist
- screen scope — S13–S15
- failure cases — Partial setup; referenced branch; changed timezone

## December 22 proposal · J05

- title — Authority lifecycle
- actors — Academy Owner; Manager
- operations — Grant scope; change role; suspend/revoke; review history
- screen scope — S20–S21
- failure cases — Last owner; stale sessions; self-escalation

## December 22 proposal · J06

- title — Player records
- actors — Owner; Manager
- operations — Search; duplicate review; register; edit; archive; restore
- screen scope — S16–S18
- failure cases — Lost save response; duplicate; restricted fields

## December 22 proposal · J07

- title — Family relationships
- actors — Owner; Manager; Guardian; Player
- operations — Link/verify guardian; unlink; review relationship; age transition
- screen scope — S17–S19
- failure cases — Disputed authority; revoked link; sibling privacy

## December 22 proposal · J08

- title — Staff records
- actors — Owner; Manager; Trainer
- operations — Invite staff; update profile; assign branches; transfer/archive
- screen scope — S20–S21
- failure cases — Private compensation; pending provision; revoked QR

## December 22 proposal · J09

- title — Program setup
- actors — Owner; Manager
- operations — Create program; review generated sessions; publish/archive
- screen scope — S22–S25
- failure cases — Date generation failure; timezone; historic records

## December 22 proposal · J10

- title — Enrollment and capacity
- actors — Owner; Manager
- operations — Enroll; remove; assign roster; resolve capacity
- screen scope — S24; S26
- failure cases — Concurrent final place; financial effects; duplicate request

## December 22 proposal · J11

- title — Session changes
- actors — Owner; Manager; Trainer
- operations — Assign/substitute trainer; reschedule; cancel; resolve coverage
- screen scope — S23–S27
- failure cases — Stale review; affected recipients; overnight conflicts

## December 22 proposal · J12

- title — Attendance capture
- actors — Trainer; Manager
- operations — Open Today; scan/manual mark; complete session
- screen scope — S24; S27; attendance screens
- failure cases — Lost response; repeated scan; unassigned trainer

## December 22 proposal · J13

- title — Attendance corrections
- actors — Trainer; Owner; authorized Manager
- operations — Request; review; approve/reject correction
- screen scope — Attendance review screens
- failure cases — Stale register; duplicate approval; changed authority

## December 22 proposal · J14

- title — Offline attendance
- actors — Trainer
- operations — Queue locally; reopen; synchronize; resolve conflict
- screen scope — S27; offline states
- failure cases — Account switch; storage pressure; rejected sync

## December 22 proposal · J15

- title — Family daily use
- actors — Guardian; Player
- operations — Choose child; view next session; attendance and required actions
- screen scope — Family portal screens
- failure cases — No verified link; cancelled session; stale update

## December 22 proposal · J16

- title — Development evaluation
- actors — Trainer; reviewer; Guardian; Player
- operations — Draft; review; reject; publish; revise; view progress
- screen scope — Evaluation screens
- failure cases — Private notes; unpublished draft; withdrawn access

## December 22 proposal · J17

- title — Family billing
- actors — Owner; authorized finance operator; Guardian
- operations — Set fees; issue bill; allocate receipt; view balance
- screen scope — Family finance screens
- failure cases — Rounding; payer authority; duplicate receipt

## December 22 proposal · J18

- title — Payment recovery
- actors — Authorized finance operator; payer
- operations — Verify pending payment; reconcile; reverse/refund
- screen scope — Payment and reconciliation screens
- failure cases — Provider timeout; duplicate webhook; unknown settlement

## December 22 proposal · J19

- title — Trainer compensation
- actors — Owner; Trainer
- operations — Set contract; calculate; review; approve; record payout; view statement
- screen scope — Compensation screens
- failure cases — Effective dates; rejected request; duplicate payout

## December 22 proposal · J20

- title — Platform commerce
- actors — Platform Owner; Academy Owner
- operations — Assign plan; manage entitlement/trial; invoice; review proof
- screen scope — S08–S09
- failure cases — Incompatible downgrade; unknown settlement; scope confusion

## December 22 proposal · J21

- title — Private media
- actors — Authorized staff; Guardian; Player
- operations — Upload; tag; review consent; view; remove/restore where permitted
- screen scope — S33; broader media screens planned
- failure cases — Partial upload; expired access; revoked consent

## December 22 proposal · J22

- title — Communications
- actors — Authorized sender; recipients
- operations — Select audience; preview; send; view delivery; manage preferences
- screen scope — S05; communication screens
- failure cases — Wrong child link; bounced delivery; retry

## December 22 proposal · J23

- title — Support
- actors — All authorized roles; scoped support operator
- operations — Open ticket; reply; attach; resolve; reopen
- screen scope — S35; broader support screens planned
- failure cases — Private internal reply; expired object; restricted support

## December 22 proposal · J24

- title — Inventory
- actors — Authorized branch staff
- operations — Receive; move; adjust; review quantities
- screen scope — Inventory screens
- failure cases — Concurrent movement; unavailable balance; wrong branch

## December 22 proposal · J25

- title — Reports and export
- actors — Owner; authorized Manager; Platform Owner within scope
- operations — Filter; inspect source; export complete snapshot
- screen scope — Reports and export screens
- failure cases — Partial dataset; stale metrics; export expiry

## December 22 proposal · J26

- title — Privacy requests
- actors — Authorized subject/guardian; reviewer
- operations — Review consent; request export/deletion; apply hold; track outcome
- screen scope — Privacy and consent screens
- failure cases — Disputed authority; financial hold; irreversible deletion

## December 22 proposal · J27

- title — Services and operations
- actors — Platform Owner
- operations — Inspect health/usage/costs; trace impact; investigate incident; review recovery
- screen scope — S51–S58
- failure cases — Stale collector; service outage; estimated costs

## December 22 proposal · J28

- title — Personal preferences
- actors — All roles
- operations — Set language/theme; notification preferences; review account security
- screen scope — S04–S05
- failure cases — RTL reflow; failed save; external authentication handoff

## December 22 proposal · XP01 Shell

- desktop — Carbon navigation, active identity and scope, workspace tabs, search, command area, canvas. One selected destination.
- phone keyboard — Compact identity switcher and role-specific bottom navigation. Keyboard reaches overflow and current tab.
- failure acceptance — Switch academy mid-request. No old data flashes. Guard dirty edits and close only the intended tab.

## December 22 proposal · XP02 Executive overview

- desktop — Short heading, period and freshness, meaningful metrics, exception list, comparable trend when available, portfolio.
- phone keyboard — Two metrics per row or stack for currency. Urgent item first. Text alternative to graph.
- failure acceptance — Drill to precisely matching population. Partial source cannot yield an all-clear.

## December 22 proposal · XP03 Daily operations

- desktop — Date and branch, next commitment, timeline, urgent actions and recent changes.
- phone keyboard — Next action first. Agenda in chronological reading order.
- failure acceptance — Verify midnight, branch change, empty day versus failed read and rescheduled event.

## December 22 proposal · XP04 Attention

- desktop — Severity, consequence, scope, age, reason and one safe action. Stable domain identity.
- phone keyboard — Plain-language summary and next step. Focus next item after resolution.
- failure acceptance — Deduplicate. Refresh authoritative state after action. Reading a notice never resolves work.

## December 22 proposal · XP05 Directory

- desktop — Title and create, filters and count, sortable stable rows, pagination, optional inspector.
- phone keyboard — Prioritize identity, status, exception and disclosure. Filter sheet shows applied count.
- failure acceptance — Page two, filter, clear, no matches, deleted selection, failed cursor retry and Back.

## December 22 proposal · XP06 Inspector

- desktop — Trailing detail with identity, key facts, primary action and open-full link. Hide when unused.
- phone keyboard — Focused screen. Keyboard resize or reset, Escape restores trigger.
- failure acceptance — Select A then B under slow reads. Never pair A data with B header.

## December 22 proposal · XP07 Profile

- desktop — Breadcrumb, durable identity, lifecycle, one next action, scoped section tabs and history.
- phone keyboard — Identity remains visible while changing section. Preserve parent search.
- failure acceptance — Direct link, changed scope, archived record, vanished permission, refresh.

## December 22 proposal · XP08 Guided edit

- desktop — Bounded aligned form, required fields, dependent choices, consequence summary and safe cancel.
- phone keyboard — Single column, accessible labels, errors next to field, keyboard-safe submit.
- failure acceptance — Invalid, duplicate, pending, dirty close, lost response and confirmed reopening.

## December 22 proposal · XP09 Scheduling

- desktop — Period, branch, resource filters, calendar and selected event. Show timezone and recurrence scope.
- phone keyboard — Agenda first, accessible list equivalent and explicit move control.
- failure acceptance — Overlap, unavailable resource, one occurrence vs series, stale revision and return to day.

## December 22 proposal · XP10 Session

- desktop — Program, time, facility, trainer, lifecycle, roster summary, allowed actions and changes.
- phone keyboard — Next permitted task and session identity above roster.
- failure acceptance — Cancelled, reassigned, unpublished and completed states must guard edits.

## December 22 proposal · XP11 Register

- desktop — Eligible roster, named statuses, unresolved count, correction and review.
- phone keyboard — One-handed controls, sticky progress and submit with content clearance.
- failure acceptance — Mixed marks, partial input, ambiguous scan, interrupted save and verified correction.

## December 22 proposal · XP12 Development

- desktop — Player and template, period, assessed categories, observations, draft and publication boundary.
- phone keyboard — One athlete or category at a time with explicit context and review.
- failure acceptance — Different scale, no baseline, private draft, withdrawn sharing, unpublished result.

## December 22 proposal · XP13 Finance

- desktop — Entity, period, currency, separate invoices, cash, allocations, balance and exceptions.
- phone keyboard — Label each figure and link to ledger detail.
- failure acceptance — Reconcile paginated totals, partial payment, credit and currency boundaries.

## December 22 proposal · XP14 Invoice

- desktop — Responsible entity, lines, due dates, adjustments, receipts, allocations and balance.
- phone keyboard — Summary first, expandable calculation and receipt history.
- failure acceptance — Wrong payer, closed period, refund, stale amount, unauthorized sibling.

## December 22 proposal · XP15 Decision

- desktop — Filtered queue, selected case, evidence beside expected result, reason and consequences.
- phone keyboard — Summary → evidence → decision → restored queue.
- failure acceptance — Conflict, denial, duplicate submission, lost reply, audit and refreshed destination.

## December 22 proposal · XP16 Compensation

- desktop — Approved agreement, actual coverage, effective rate, adjustments, paid and remaining.
- phone keyboard — Own statement first, drill to source sessions.
- failure acceptance — Substitute, retroactive change, partial settlement and another trainer denied.

## December 22 proposal · XP17 Subscription

- desktop — Current terms, coverage, renewal mode, usage and next action. History on demand.
- phone keyboard — Price and currency, coverage and due state before plan details.
- failure acceptance — Unlimited vs unavailable, at limit, renewal disabled, pending proof and restriction.

## December 22 proposal · XP18 Catalog

- desktop — Product, plan versions, entitlements, dates, comparison and impact.
- phone keyboard — Select version, compare labeled old/new values, review.
- failure acceptance — Published terms remain historical. No provider activation.

## December 22 proposal · XP19 Monitoring

- desktop — Environment, timestamp, affected capability, impact, source and safe investigation.
- phone keyboard — Highest impact first with expandable redacted evidence.
- failure acceptance — Stale feed, unavailable service, operation running, backup without restore proof.

## December 22 proposal · XP20 Mobile task

- desktop — Provide equivalent desktop entry and contextual return.
- phone keyboard — One clear task, identity, reachable primary action and preserved progress.
- failure acceptance — Keyboard, rotation, rapid taps, interruption, zoom and safe-area overlap.

## December 22 proposal · XP21 Family

- desktop — Explicit academy and child, next training, shared progress, authorized financial summary.
- phone keyboard — Persistent child identity and accessible switcher when needed.
- failure acceptance — Multiple children with different grants. Stale response, withdrawn link and separate payer.

## December 22 proposal · XP22 Entry

- desktop — Explain destination, invitation state and identity, next required step and recovery.
- phone keyboard — Short form, password-manager support and return after supported handoff.
- failure acceptance — Expired invitation, wrong account, sign-in interruption, inaccessible destination.

## December 22 proposal · XP23 Preferences

- desktop — Group by personal, academy or platform scope. Preview supported changes and reset.
- phone keyboard — Compact groups with discoverable restore and explicit effect.
- failure acceptance — Reload, shared-device scope, theme contrast, language and dirty changes.

## December 22 proposal · XP24 Recovery

- desktop — Keep known-safe context, identify uncertain operation, show true status and next safe move.
- phone keyboard — Persistent inline state surviving navigation where supported.
- failure acceptance — Reopen after lost reply. Reconcile original operation. No duplicate effect or unsupported offline promise.

# Academy Owner and Academy Manager

Use the existing [people](../phases/07-people.md), [operations](../phases/08-operations.md), [domain](../phases/09-domains.md) and [commercial](../phases/05-commercial.md) contracts. Paths below are relative to /[locale]/workspace/[academy]. Match actual source before changing routes. A page concept can be a view or section. Never infer a permission, approval threshold or fee from a design.

## Navigation and composition

Owner daily destinations are Today and Calendar. People groups Players, family relationships and Staff. Training groups Programs, Attendance and Development. Business groups Finance, Compensation and authorized Reports. Operations groups Inventory when delivered, Communications and Support. Management groups Academy settings and AcademyOS subscription. Contextualize media and documents on the relevant authorized record. Show a single current branch when only one is valid. Expose a switch when more are permitted. Do not hide scope on financial or bulk actions.

Desktop Today has date, authorized branch and quick create above summary figures. Place today's timeline in the broad column and actionable exceptions in the trailing column. Put history below. Phone Today starts with the next session or the most consequential interruption, then remaining agenda, attention and actions. Keep quick creation scoped to the visible context. Avoid duplicate dashboard and tasks pages.

## Owner screen recipes

| Screen and entry | First decision and layout | Required action, recovery and return |
| --- | --- | --- |
| A01 Today · home | Date and branch, scheduled sessions, expected players, permitted collection facts and unresolved count. Define whether repeat attendance is counted per event or person. | Open the right event, complete one allowed action, return to same day with updated state. A failed branch read must not produce an empty day. |
| A02 Attention · Today | Rank unresolved schedule, attendance, access, payment and capacity exceptions by impact and time. Each item links to one domain record. | Resolve at source, reconcile list and counts. A filter or dismissal cannot resolve an operational defect. |
| A03 Calendar · calendar | Date navigation, day/week/agenda where supported, program, resource and trainer filters. Inspector shows event, headcount and next allowed change. | Preserve date and scroll. Check conflicts before commit. Show recurrence scope and publication consequences. Keep S23 unresolved exceptions visible under existing policy. |
| A04 Players · players | Search by permitted identifiers, filter group and lifecycle, show result scope, stable rows and inspector. Keep Create adjacent to title. | Page, select, open profile and restore exact query. Test same names, no result and stale membership. Distinguish loaded subset from complete search. |
| A05 Player · players/[player] | Name, permitted identifier, active enrollment, next event, family links, attendance, progress, permitted finance, private documents and history by section. Card is a contextual identity action. | Open the relevant program or player card and return. Avoid unrelated medical or payer detail. Protect QR material. Test archived and out-of-branch access. |
| A06 Add or edit · Players | Identity first, required academy fields next, duplicate candidates before creation. Family link and enrollment are separate recoverable steps. | Save once and reopen the same record. Preserve valid fields on errors. Import preview when authorized separates invalid rows and collisions before any write. |
| A07 Family · players/[player]/guardians | Relationship, invitation, access state, child scope, training opt-in and payer grant are distinct facts. | Verify correct person and child before change. Revoke one relationship and retest sibling, payer and direct links. Never infer consent from acceptance. |
| A08 Programs · programs/[program] | Program identity and sport, season where supported, current roster, capacity, assignment, plan and schedule. | Open plan → review → publish through approved synthetic path. Invalid combinations preserve draft. Return from day change to same program and date. |
| A09 Groups and enrollment · Program | Roster, group, effective dates, eligibility, occupied places and remaining capacity. | Check duplicate enrollment, full capacity and concurrent change. Confirm the same published athlete on assigned roster. Waitlists and transfers require an existing contract. |
| A10 Session · programs/[program]/[day] | Event identity, location, trainer, publication, roster and next permitted operation. Handle multiple events on the same date explicitly. | Use the event ID for attendance. Show change impact. Correctly handle replacement, cancellation and existing attendance. Do not equate a day and a session. |
| A11 Attendance · attendance/[event] | Eligible register and totals. Expose corrections, scan and settings only by authority. | Review pending marks, ambiguous scan and correction history. Confirm the persisted total on reopen. Never auto-resolve an uncertain operation. |
| A12 Development · development | Select athlete and comparable template, period, trainer observation, draft, review and publication state. | Only approved publishable fields reach a permitted relationship. Withhold drafts, internal notes and incomparable trends. Test withdrawal. |
| A13 Finance · billing | Period, currency, invoiced, collected, allocated, outstanding and unapplied amounts. Link each total to its population. | Reconcile all pages. Distinguish missing data, credit and zero. Test another branch and unauthorized account. |
| A14 Family account · billing | Fee assignment → bill generation review → invoice lines → receipts → allocation → remaining balance. | Explain calculation. Test partial receipt, wrong bill, reversal and authorized refund history. Confirm the payer statement without leaking siblings. |
| A15 Compensation · trainer-compensation | Agreement version, applicable dates, actual coverage, effective rate, exclusions, adjustments, approval, settlement and statements. | Explain each rate and total from source sessions. Reconcile substitute and partial payout to own-statement view. Guard duplicate settlement. |
| A16 Staff · staff | Directory, capability, branch, assignments, invitation and access status. Separate employment record from account. | Check expired invite, role and branch changes, revocation, protected ownership and stale tabs. Pay details require separate authority. |
| A17 Subscription · platform-plan | Plan name, current price with currency, paid-through date, renewal method, next action and capacity. Group invoices, claim history, add-ons and billing profile below. | Preserve commercial redirect. Distinguish automatic renewal from manual coverage. At limit explain resolution. Never offer an invalid cancellation. |
| A18 Mobile Today | Branch and date above urgent action, chronological sessions, compact counts and More. No simultaneous empty inspector. | Open an event, switch language, return and recover after interruption. Check long Arabic program and facility names with keyboard visible. |

## Academy operations and settings

- Setup S13–S15. Show required setup as resumable steps. Academy profile, branch, sport, resources, operating rules and season follow the actual sport model. A football pitch is an example, not a universal required field. Protect historical program terms when defaults change.
- Media S33 and privacy S49. Enter through the class event or gallery. Confirm audience, purpose and current consent before display. Recheck access after withdrawal, including direct URLs, thumbnails and caches. No automatic family access to other children.
- Communications S65 and support S35. Preview the effective recipient set privately. Preserve failed delivery versus unread. Restrict ticket context and attachments to authorized viewers. No live sends.
- Reports S48 and privacy operations belong to EX-26. Preserve dimensions, totals, date scope, complete export, holds, request status and access recheck at download. Inventory S34 belongs to EX-27. Preserve branch, unit, movement identity, quantity, correction, concurrency, retry and audit. Do not infer accounting entries.

## Manager S12

Use the same components with server-authorized capabilities. This is a delegated operational view. Confirm actual actor and action links first. If unresolved, document the missing mapping and exercise independent Owner outcomes. Do not create a new grant.

| Surface | Adaptation and negative control |
| --- | --- |
| Today and Calendar | Start in assigned scope. Check branch restrictions on counts, filters, search and deep links. No leakage through All branches. |
| People and staff | Limit fields and edits to delegated responsibilities. Do not expose compensation or sensitive documents through inspector previews. |
| Training | Preserve actual assignment and publication rules. Verify attempts outside scope fail even with a bookmarked event. |
| Finance | Render only explicitly delegated operations. Separate view, record, approve, refund and export permissions. Never inherit ownership or subscription control. |
| Settings and access | Protect sole owner, grants and threshold decisions. Test removal while a form is open, zero scope and return to allowed landing. |

Use Owner and scoped Manager against the same synthetic records. Compare authorized fields, disabled reasons, server response and resulting audit. No new accountant, receptionist or branch administrator roles by implication.


# Guardian and Player · identity before content

Use [role journeys](../phases/10-roles.md) and [permissions](../../../01-product/roles-and-permissions.md). Start with guardian/home, guardian/calendar, guardian/training, guardian/development and guardian/billing. Group Home, Schedule, Progress, permitted Payments and More. Avoid an empty Payments tab for a non-payer. Keep the selected academy and child visible, including when there is one child. Identify family-level obligations separately from child-level content.

Phone shows next session or cancellation first, one important change, latest permitted feedback and a permitted financial summary. Desktop places the same child's upcoming training and published history beside relevant secondary facts. Use calm readable spacing, plain wording and explicit dates. Avoid competitive rankings, unsupported percentages and private coach remarks.

| Reference | What the user should see and do | Negative or recovery case |
| --- | --- | --- |
| F01 Home | Selected child, next published event, material change, available assessment and entitled balance. | Partial failure in progress must not imply no training. |
| F02 Switcher | Identify same-name children with allowed context. Change child without restarting the app. | Clear previous details immediately and reject late responses. Test two children with unequal permissions. |
| F03 Profile | Academy, program, current group and permitted relationship facts. | Removed relationship, wrong academy and inaccessible sibling. |
| F04 Schedule | Upcoming agenda and calendar with changed times and cancellations. | Refresh while event is moved. Keep selected day and correct timezone. |
| F05 Session | Date, location, permitted staff, training instructions and confirmed changes. | Do not expose the complete roster. Cancelled event must not look active. |
| F06 Attendance | Published eligible history with understandable status meanings. | Unknown and unmarked never become absence. Respect correction visibility. |
| F07 Progress | Latest permitted result, period, scale, comparable history and next goal if authorized. | No prior baseline means no invented trend. Withheld result remains private. |
| F08 Assessment | Author-approved feedback, category meaning and published date. | Draft or withdrawn assessment unavailable through direct URL and stale cache. |
| F09 Family balance | Explain responsible payer, period, currency, outstanding, applied and credit. | A training grant never grants finance. A payer grant never grants development. |
| F10 Invoice | Itemized charges, adjustments, amount remaining, dates and permitted receipts. | Wrong payer denied. Do not expose sibling details outside grant. |
| F11 Payment instructions | Show only supported family methods and permitted next action. Evidence upload is conditional on a separate approved family flow. | No borrowed platform prepaid process, external transfer or unsupported payment action. |
| F12 Payment status | Distinguish submitted, confirmed, allocated and outstanding where those states exist. | Reconcile partial receipt, correction and failed refresh. No false confirmation. |
| F13 Documents and consent | Identify child, purpose, scope, audience, current authorization and withdrawal implications. | Test media access after withdrawal. Do not assume authority for all documents. |
| F14 Family settings | Relationships, permitted preferences, account and support. | Scope changes recheck the selected child. No silent sibling fallback or automatic relinking. |

## Grant decision and verification

Model identity, accepted relationship, training/development permission, published item visibility, financial responsibility and media consent as separate checks. Before implementing an unresolved grant establish who can initiate it, subject and academy, exact fields, consent and evidence, effective dates, revocation, audit and recovery. Preserve the current denial until authorized. A fixture-inserted grant can prove a downstream projection only. Never count that as ordinary onboarding.

Use two linked children, an unrelated child, two adults with different scopes, a payer-only case and a revoked link. Verify the next session, published result and balance separately. Test navigation, direct reads, open tab after revocation and subsequent export or media access. Show a safe return without leaked identity. Keep prohibited actions out of search and notifications.

## Player S47

A player record can exist without login. Treat direct access as gated by age, identity, consent, published fields and self-scope policy. No inferred new account, messaging, medical access or payment authority. When approved, reuse the family patterns with self identity only. My Day leads to the next assigned activity. Schedule shows own published sessions. Training and Progress show approved instructions and published feedback. Profile shows permitted self information. Achievements require an actual approved source. Never show sibling switcher, parent billing, other athletes, private notes or team rankings. Verify another player ID, withdrawn access, stale link and account switch. Keep blocked until policy and real routes support the scenario.


# Platform Owner · navigation and pattern alignment

[P1–P6](../phases/11-7-platform-owner.md) owns sequence, [G1–G8](../phases/platform-owner-design.md) owns composition and [Phase 5](../phases/05-commercial.md) owns commercial requirements. The following twelve experiences reuse those references. Preserve existing links and all six commercial destinations. No relabeling of previous G evidence. Additional surfaces require actual projections under the [operations contract](../../platform-owner-services-and-operations.md).

| Experience | Reference | Exact navigation and acceptance |
| --- | --- | --- |
| Overview | G1 · XP02 | Existing commercial overview first. Keep admission reachable. Claims summary opens filtered queue and restores previous state. |
| Attention | G1/G4 · XP04 | Order real unresolved items by impact, urgency and age. Each links to an authoritative queue. Reading cannot mark a claim resolved. |
| Academies | G2 · XP05/06 | Admission and Demos are contextual views. Preserve population differences. Selection opens inspector. |
| Profile | G3 · XP07 | Permitted platform relationship only. Link agreement, invoice and setup. No routine tenant content. |
| Create | G6 · XP08 | Admission review, invitation and provider delivery remain separate. Verify one record after interruption. |
| Subscriptions | G3 · XP17 | Filter lifecycle, renewal and restrictions. Show agreement version, coverage, payment arrangement and impact. No inferred activation. |
| Finance | G1/G4 · XP13/14 | Separate invoiced amount, cash, allocations, credits, refunds and recurring revenue. Reconcile periods and currencies. |
| Payment review | G4 · XP15 | Direct entry from Finance or Attention. Compare evidence, amount and invoice before a decision. Reopen both roles. |
| Catalog | G5 · XP18 | Preserve version comparison, draft and retirement impact. No real publication. |
| Services | G7 · XP19 | Jobs, usage, costs, incidents, dependencies and recovery are views. Keep unavailable projections open. |
| Audit | G7 · XP05/19 | Preserve filters, failed cursor retry, accessible event names and permission-redacted evidence. Commercial audit cannot establish general job coverage. |
| Mobile | G8 · XP20 | Home, Academies, Inbox and More. Keep exact desktop populations, permitted actions and return context. |

Use P4 groups for navigation ownership. Compact by nesting related views under their owning destination, preserving alternate deep links and user intent. People & Access and Integrations may be grouped under authorized settings. Keep reports distinct from controls. CRM pipelines, speculative risk scores, external automation and unverified monitoring remain proposals. Do not hide a required feature behind an unavailable dashboard.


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


# Trainer · the next assigned session

Read [role journeys](../phases/10-roles.md) and [operations](../phases/08-operations.md). Default to an agenda on phone. Group Today, Schedule, Players and More where supported. Keep trainer/home, trainer/schedule, trainer/calendar and trainer/compensation entry intent. Calendar and agenda can share navigation while retaining links. Restrict Players to current assigned rosters. A proposed destination without a handler stays off the menu.

Desktop keeps the agenda next to selected session detail. Phone shows academy, date, next session, location, time, group and expected players with Open session, followed by unfinished work. Use daylight-readable contrast, generous touch targets, short verbs, visible unsaved count and one reachable next step. Do not expose academy-wide billing, private family notes or full directories.

| Reference | Composition and behavior | Verification |
| --- | --- | --- |
| T01 Today | Next assigned event, changes and unresolved register. Distinguish no assignment from failure. | Verify two branches, midnight rollover, cancellation and stale data. |
| T02 Schedule | Agenda with date and calendar toggle. Show relevant resources and changes. | Reopen the selected day after details. Preserve timezone and localized dates. |
| T03 Preparation | Event, group, location, published roster and authorized instructions. | Missing roster or revoked assignment prevents unauthorized capture. |
| T04 Session | Lifecycle and eligible actions, roster, observations and summary. | Revalidate event and assignment before changing state. No automatic completion on navigation. |
| T05 Attendance | Search and explicit statuses with total, marked and remaining. Keep unmarked distinct. Review changes before consequential submission. | Check mixed marks, similar names, exception status and permitted bulk behavior. Keep hidden filtered players accounted for. |
| T06 Athlete | Authorized training identity and relevant history. Return to same roster row. | Direct link to an unassigned athlete and removed assignment must fail. |
| T07 Group assessment | Assigned template and period, athletes, incomplete count and review. Use existing supported editing only. | Prevent values crossing between athletes. Draft and submitted states remain distinct. |
| T08 Individual development | Athlete, rating meaning, goal when supported, observation, audience and draft status. | Validate range, compare only comparable scales, keep private notes out of family views. |
| T09 Completion | Unresolved marks, discrepancies, review and receipt. Show next allowed correction. | Verify current saved state after reload. Never settle unusual sessions outside S23 authority. |
| T10 Earnings | Period, eligible work, settled and outstanding amounts in correct currency. | No other trainer's pay or unsupported predicted settlement. |
| T11 Statement | Line-level event, coverage, applicable agreement, adjustment and payout. | Match the Academy Owner calculation, substitute and partial settlement. |
| T12 Recovery | Describe local edits, pending operation, confirmed result or conflict with distinct labels. | Reconcile original operation after lost reply. Avoid duplicate submission and cross-account drafts. |

## Primary acceptance scenario

Use an authorized synthetic published session with 18 eligible players. Start at Today on phone. Capture a mix of permitted statuses. Change a mark, search, clear and verify counts. Exercise ambiguous scan under the approved scan rules. Interrupt the acknowledgment after a confirmed save in an isolated test. Reopen, reconcile the same operation and compare all 18 entries and total. Correct an eligible mark through the supported correction path. Verify the authorized oversight view and permitted published family projection. Repeat denial with the wrong trainer. Keep actual offline-device testing separate from simulated connection faults.

Availability requests, coaching library, advanced analytics and new group editing remain proposals unless already approved. Never infer new bulk actions or offline writes from a visual reference.


## JSX candidates by source file · line column element event or destination attributes

### apps/web/src/app/[locale]/guardian-invitation/page.tsx

- 17 17 section
- 18 21 h1
- 25 12 GuardianWorkspace

### apps/web/src/app/[locale]/invitation/page.tsx

- 9 5 section
- 10 6 h1
- 15 9 OnboardingWorkspace

### apps/web/src/app/[locale]/layout.tsx

- 23 5 LocaleProvider
- 37 5 ClerkProvider
- 56 7 RegisterAccountBoundary

### apps/web/src/app/[locale]/not-found.tsx

- 12 7 section
- 18 9 h1
- 22 9 Link href

### apps/web/src/app/[locale]/page.tsx

- 29 7 WorkspaceLaunch
- 35 11 SkeletonPage
- 50 5 WorkspaceLaunch
- 55 7 ApexCinematicLanding

### apps/web/src/app/[locale]/platform/commerce/page.tsx

- 30 10 PlatformPortalApp

### apps/web/src/app/[locale]/platform/layout.tsx

- 17 5 ToastProvider
- 18 7 ConfirmDialogProvider
- 19 9 PlatformApexShell
- 21 60 UserButton

### apps/web/src/app/[locale]/platform/page.tsx

- 11 9 PlatformAdmissionApp

### apps/web/src/app/[locale]/service-setup/check-button.tsx

- 68 9 Button onClick
- 72 11 Button onClick
- 76 9 Button onClick
- 80 7 pre

### apps/web/src/app/[locale]/service-setup/page.tsx

- 14 7 section
- 15 9 h1
- 21 9 CheckButton

### apps/web/src/app/[locale]/sign-in/[[...sign-in]]/page.tsx

- 14 5 WorkspaceShell
- 22 7 section
- 36 11 h1
- 46 11 Link href
- 54 13 SignIn

### apps/web/src/app/[locale]/trainer-invitation/page.tsx

- 16 17 section
- 17 21 h1
- 24 12 TrainerWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx

- 12 243 AttendanceWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/attendance/corrections/page.tsx

- 19 21 CorrectionWorkspace
- 20 9 OwnerAttendanceHubApp

### apps/web/src/app/[locale]/workspace/[academy]/attendance/scan/page.tsx

- 3 363 OwnerAttendanceHubApp

### apps/web/src/app/[locale]/workspace/[academy]/attendance/settings/page.tsx

- 3 194 OwnerAttendanceHubApp

### apps/web/src/app/[locale]/workspace/[academy]/billing/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/billing/page.tsx

- 32 10 OwnerBillingApp

### apps/web/src/app/[locale]/workspace/[academy]/calendar/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/calendar/page.tsx

- 16 9 OwnerCalendarApp

### apps/web/src/app/[locale]/workspace/[academy]/class-media/[event]/page.tsx

- 26 10 ClassMediaWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/development/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/development/page.tsx

- 20 61 DevelopmentWorkspace
- 21 10 OwnerDevelopmentApp

### apps/web/src/app/[locale]/workspace/[academy]/error.tsx

- 30 9 section
- 34 11 h1
- 45 13 Button onClick
- 48 13 Link href

### apps/web/src/app/[locale]/workspace/[academy]/gallery/page.tsx

- 19 10 OwnerGalleryApp

### apps/web/src/app/[locale]/workspace/[academy]/guardian/billing/page.tsx

- 26 10 BillingWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/guardian/calendar/page.tsx

- 15 9 ExperienceWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/guardian/development/page.tsx

- 4 509 DevelopmentWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/guardian/home/page.tsx

- 15 9 ExperienceWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/guardian/page.tsx

- 24 12 GuardianWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/guardian/privacy/page.tsx

- 20 10 GuardianPrivacyWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/guardian/training/page.tsx

- 4 634 GuardianTrainingWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/home/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/home/page.tsx

- 13 9 OwnerHomeApp

### apps/web/src/app/[locale]/workspace/[academy]/layout.tsx

- 25 5 WorkspaceRuntime
- 26 7 ToastProvider
- 27 9 ConfirmDialogProvider
- 28 11 OwnerApexShell
- 31 32 UserButton

### apps/web/src/app/[locale]/workspace/[academy]/page.tsx

- 13 9 OnboardingWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/platform-plan/page.tsx

- 18 10 OwnerPlatformPlanApp

### apps/web/src/app/[locale]/workspace/[academy]/players/[player]/card/page.tsx

- 3 244 OwnerPlayerCardApp

### apps/web/src/app/[locale]/workspace/[academy]/players/[player]/guardians/page.tsx

- 19 12 OwnerPlayerGuardiansApp

### apps/web/src/app/[locale]/workspace/[academy]/players/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/players/page.tsx

- 21 7 OwnerPlayersApp

### apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/change/page.tsx

- 5 262 OwnerSessionChangeApp

### apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/page.tsx

- 6 618 OwnerDatePlanApp

### apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/page.tsx

- 4 232 OwnerProgramHubApp

### apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/plan/page.tsx

- 4 232 OwnerProgramHubApp

### apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/publish/page.tsx

- 4 347 OwnerProgramHubApp

### apps/web/src/app/[locale]/workspace/[academy]/programs/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/programs/page.tsx

- 15 12 OwnerProgramsApp

### apps/web/src/app/[locale]/workspace/[academy]/reports/page.tsx

- 20 10 OwnerReportsApp

### apps/web/src/app/[locale]/workspace/[academy]/staff/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/staff/page.tsx

- 22 62 h1
- 24 12 OwnerStaffApp

### apps/web/src/app/[locale]/workspace/[academy]/support/loading.tsx

- 4 10 SkeletonPage

### apps/web/src/app/[locale]/workspace/[academy]/support/page.tsx

- 20 10 OwnerSupportApp

### apps/web/src/app/[locale]/workspace/[academy]/trainer-compensation/page.tsx

- 18 10 OwnerTrainerPayApp

### apps/web/src/app/[locale]/workspace/[academy]/trainer/calendar/page.tsx

- 13 9 ExperienceWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/trainer/compensation/page.tsx

- 18 10 TrainerCompensationWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/trainer/home/page.tsx

- 13 9 ExperienceWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/trainer/page.tsx

- 22 62 h1
- 25 12 TrainerWorkspace

### apps/web/src/app/[locale]/workspace/[academy]/trainer/schedule/page.tsx

- 4 188 PublicationWorkspace

### apps/web/src/app/[locale]/workspace/page.tsx

- 16 5 ToastProvider
- 17 7 ConfirmDialogProvider
- 18 9 WorkspaceChooserApp

### apps/web/src/app/global-error.tsx

- 18 9 NextError

### apps/web/src/app/not-found.tsx

- 6 7 section
- 12 9 h1
- 16 9 Link href

### apps/web/src/app/prepared-register/page.tsx

- 9 5 PreparedRegisterStartup

### apps/web/src/app/prepared-workspace/page.tsx

- 8 53 PreparedWorkspaceStartup

### apps/web/src/components/admission-directory.tsx

- 83 167 aside
- 86 9 h2
- 96 9 a href
- 100 33 section
- 100 159 h3
- 101 31 Button onClick
- 102 9 Button onClick
- 103 105 Button onClick
- 105 125 h3
- 106 12 WorkspacePanes onBack
- 106 854 Button onClick
- 106 1105 section
- 132 11 h2
- 133 11 p
- 137 7 div
- 137 149 Button onClick
- 138 173 Input onChange
- 142 137 h3
- 142 342 Button onClick
- 143 69 table
- 151 17 Button onClick
- 167 5 dialog onCancel

### apps/web/src/components/apex/apex-appearance-studio.tsx

- 302 5 div
- 316 11 h2
- 319 9 button onClick
- 343 9 div
- 347 11 button onClick
- 350 25 p
- 422 9 section
- 424 13 h3
- 432 17 button onClick
- 442 19 PresetThumb
- 458 9 section
- 460 13 h3
- 467 17 button onClick
- 493 21 button onClick
- 515 21 button onClick
- 537 13 input onChange
- 560 13 input onChange
- 579 9 section
- 581 13 h3
- 582 13 button onClick
- 605 21 input onChange
- 628 9 section
- 630 13 h3
- 639 21 button onClick
- 661 21 button onClick
- 679 9 section
- 681 13 h3
- 696 21 button onClick
- 724 23 div
- 725 25 button onClick
- 743 25 button onClick
- 752 23 button onClick
- 777 15 div
- 788 13 input onChange
- 797 13 button onClick
- 807 13 button onClick
- 818 11 p
- 826 11 button onClick
- 836 11 button onClick
- 847 9 button onClick

### apps/web/src/components/apex/apex-cinematic-landing.tsx

- 663 7 a href
- 668 9 Link href
- 678 9 nav
- 679 11 a href
- 680 11 a href
- 681 11 a href
- 682 11 a href
- 687 11 a href
- 691 13 Link href
- 696 13 span
- 704 9 section
- 720 15 h1
- 732 21 Link href
- 736 21 a href
- 747 21 a href
- 803 15 div
- 814 15 div
- 816 19 button onClick
- 832 17 button onClick
- 857 9 section
- 862 17 h2
- 877 17 h3
- 883 17 button onClick
- 911 17 h3
- 917 17 button onClick
- 938 9 section
- 943 17 h2
- 951 15 div
- 952 17 button onClick
- 962 17 button onClick
- 975 13 div
- 977 17 button onKeyDown onClick
- 1007 13 div
- 1046 17 h3
- 1051 21 button onClick
- 1067 19 button onClick
- 1075 19 button onClick
- 1086 19 button onClick
- 1109 9 section
- 1112 13 h2
- 1160 19 button onClick
- 1188 9 section
- 1193 17 h2
- 1206 17 article
- 1211 19 h3
- 1219 9 section
- 1224 17 h2
- 1231 17 div
- 1232 19 button onClick
- 1240 19 button onClick
- 1248 19 button onClick
- 1260 21 Link href
- 1265 21 a href
- 1295 19 h3

### apps/web/src/components/apex/apex-command-search.tsx

- 165 7 button onClick
- 194 7 dialog onCancel onClose onClick onKeyDown
- 220 11 button onClick
- 242 9 h2
- 244 9 input onChange
- 268 9 div
- 277 17 Link href onMouseEnter onClick

### apps/web/src/components/apex/apex-tabs.tsx

- 47 5 nav
- 57 11 Link href onClick
- 71 13 button onClick

### apps/web/src/components/appointment-directory.tsx

- 24 12 section
- 25 42 h2
- 27 25 Input onChange
- 29 13 Select onChange
- 31 17 option
- 32 17 option
- 33 17 option
- 34 17 option
- 35 17 option
- 36 17 option
- 38 13 span
- 42 31 table
- 48 29 Button onClick
- 49 40 Button onClick

### apps/web/src/components/attendance-workspace.tsx

- 40 7 WorkspaceShell
- 49 18 UserButton
- 51 9 SkeletonPage
- 58 7 WorkspaceShell
- 67 18 UserButton
- 69 9 section
- 70 11 p
- 72 13 Link href
- 83 7 WorkspaceShell
- 92 18 UserButton
- 94 9 section
- 95 11 p
- 101 10 AttendanceEntry
- 125 7 WorkspaceShell
- 134 18 UserButton
- 136 9 SkeletonPage
- 142 5 PreparedRegisterPanel onInspect onCancel
- 146 16 UserButton
- 152 5 AttendanceJourney onSetup onInspect onLocalReturn
- 306 66 p
- 306 374 p
- 306 548 p
- 307 15 section
- 307 114 h2
- 307 267 Button onClick
- 307 453 Button onClick
- 307 629 h2
- 307 1134 form onSubmit
- 307 1476 Select onChange
- 307 1561 option
- 307 1613 option
- 307 1750 Input onChange
- 307 1847 Button
- 307 2191 input onChange
- 307 2393 Button
- 307 2511 Button onClick
- 307 2829 Button onClick
- 307 3141 a href onClick
- 307 3315 Button onClick
- 307 3458 p
- 307 4045 Button onClick
- 307 4259 h2
- 307 4830 section
- 307 4880 h3
- 317 19 a href onClick
- 318 4 details
- 319 6 summary
- 321 8 a href onClick
- 322 8 a href onClick
- 323 8 a href onClick
- 324 32 Button onClick
- 329 56 PreparedRegisterPanel onCancel onInspect
- 329 143 UserButton
- 333 28 nav
- 334 4 a href onClick
- 335 4 a href onClick
- 336 4 a href onClick
- 337 4 a href onClick
- 339 43 WorkspaceShell onNavigate
- 339 497 UserButton
- 339 552 SkeletonPage
- 339 647 WorkspacePanes onBack
- 339 1003 h1
- 339 1052 span
- 339 1414 Button onClick
- 339 1645 p
- 339 2018 p
- 339 2062 div
- 340 100 Input onChange
- 340 227 Select onChange
- 340 290 option
- 340 351 option
- 340 399 option
- 340 459 option
- 342 20 Button onClick
- 344 119 Button onClick
- 345 120 Button onClick
- 345 301 div
- 345 419 Button onClick
- 346 29 Button onClick
- 348 14 Button onClick
- 349 213 Button onClick
- 350 261 p
- 350 369 Button onClick
- 351 2 dialog onCancel onKeyDown
- 351 254 h2
- 351 1020 Button onClick
- 351 1106 Button onClick

### apps/web/src/components/billing-workspace.tsx

- 326 7 WorkspaceShell
- 345 18 UserButton
- 348 11 SkeletonPage
- 356 15 p
- 360 17 Link href
- 371 5 Billing
- 1109 5 WorkspaceShell
- 1128 16 UserButton
- 1138 13 h1
- 1158 11 nav
- 1162 13 Link href
- 1169 13 Link href
- 1175 13 Link href
- 1184 11 div
- 1195 17 Link href
- 1201 17 Button onClick
- 1216 11 section
- 1224 15 Button onClick
- 1231 11 SkeletonPage
- 1238 9 section
- 1241 15 div
- 1247 19 button onClick
- 1261 17 Select onChange
- 1262 19 option
- 1264 21 option
- 1276 19 Select onChange
- 1281 21 option
- 1285 23 option
- 1296 21 Select onChange
- 1301 23 option
- 1305 25 option
- 1317 11 nav
- 1325 15 Link href
- 1337 11 section
- 1340 15 h2
- 1348 15 Input onChange
- 1361 15 Button onClick
- 1367 15 Button onClick
- 1380 21 Button onClick
- 1396 15 div
- 1397 17 h3
- 1423 19 Button onClick
- 1434 15 div
- 1439 17 Button onClick
- 1445 15 div
- 1446 17 h3
- 1480 19 Button onClick
- 1487 19 Button onClick
- 1494 15 div
- 1497 19 Link href
- 1505 36 section
- 1514 15 h2
- 1516 17 Button onClick
- 1544 36 section
- 1545 15 h2
- 1548 17 Input onChange
- 1556 17 Input onChange
- 1564 17 Input onChange
- 1571 17 Button onClick
- 1591 37 section
- 1592 15 h2
- 1597 17 Button onClick
- 1629 21 Button onClick
- 1645 40 section
- 1646 15 h2
- 1649 17 Input onChange
- 1660 17 Select onChange
- 1667 19 option
- 1668 19 option
- 1675 17 Input onChange
- 1685 17 Input onChange
- 1694 15 h3
- 1699 21 Select onChange
- 1710 23 option
- 1714 25 option
- 1724 21 Input onChange
- 1738 21 Button onClick
- 1750 17 Button onClick
- 1780 17 input onChange
- 1791 17 Button onClick
- 1834 21 Button onClick
- 1856 43 section
- 1857 15 h2
- 1860 17 Input onChange
- 1868 17 Input onChange
- 1877 21 Select onChange
- 1881 23 option
- 1885 25 option
- 1892 21 Button onClick
- 1916 21 Select onChange
- 1920 23 option
- 1924 25 option
- 1931 21 Button onClick
- 1957 11 section
- 1966 19 h2
- 1970 17 Button onClick
- 2003 13 div
- 2009 15 table
- 2073 11 GuardianPaymentProofPanel

### apps/web/src/components/calendar-roster-disclosure.tsx

- 54 5 Button onClick
- 58 14 p
- 59 15 p
- 60 15 Button onClick
- 64 21 Button onClick

### apps/web/src/components/change-preview-screen.tsx

- 32 5 section
- 35 9 h3
- 48 9 h4
- 60 9 h4
- 76 9 Button onClick
- 79 9 Button onClick

### apps/web/src/components/class-media-gallery.tsx

- 28 7 WorkspaceShell
- 37 18 UserButton
- 39 9 SkeletonPage
- 46 7 WorkspaceShell
- 55 18 UserButton
- 57 9 section
- 58 11 p
- 60 13 Link href
- 69 10 Gallery
- 147 5 WorkspaceShell
- 157 16 UserButton
- 160 9 SkeletonPage
- 168 15 h1
- 173 13 nav
- 174 15 Link href
- 175 15 Link href
- 180 11 section
- 182 15 div
- 188 17 Button onClick
- 199 23 Link href
- 222 21 Button onClick

### apps/web/src/components/class-media-workspace.tsx

- 82 7 WorkspaceShell
- 91 18 UserButton
- 93 9 SkeletonPage
- 100 7 WorkspaceShell
- 109 18 UserButton
- 111 9 section
- 112 11 p
- 114 13 Link href
- 123 10 ClassMedia
- 506 10 WorkspaceShell
- 510 38 UserButton
- 511 23 SkeletonPage
- 517 11 h1
- 522 15 Link href
- 524 15 Link href
- 525 15 Link href
- 526 28 Link href
- 529 37 nav
- 530 9 Link href
- 531 9 Link href
- 533 27 p
- 534 17 p
- 535 38 p
- 538 19 section
- 539 9 Button onClick
- 540 82 Button onClick
- 542 9 section
- 544 13 h2
- 548 101 Input onChange
- 551 15 Button onClick
- 553 15 Button onClick
- 572 29 p
- 575 15 Button onClick
- 578 9 section
- 580 13 h2
- 581 42 Button onClick
- 592 53 Button onClick
- 598 63 Button onClick
- 599 91 Button onClick
- 601 93 Button onClick
- 606 20 section
- 608 13 Button onClick

### apps/web/src/components/correction-workspace.tsx

- 44 7 WorkspaceShell
- 53 18 UserButton
- 55 9 SkeletonPage
- 62 7 WorkspaceShell
- 71 18 UserButton
- 73 9 section
- 74 11 p
- 76 13 Link href
- 86 5 CorrectionJourney
- 487 9 p
- 492 9 p
- 501 5 section
- 505 11 h2
- 507 11 Button onClick
- 511 11 Button onClick
- 516 13 h2
- 522 13 form onSubmit
- 552 25 Select onChange
- 553 27 option
- 554 27 option
- 560 23 textarea onChange
- 563 21 Button
- 578 23 input onChange
- 582 23 Button
- 585 23 Button onClick
- 611 21 h3
- 615 25 h3
- 621 25 Button onClick
- 629 23 Button onClick
- 632 37 p
- 644 25 Button onClick
- 655 21 Button onClick
- 659 21 Button onClick
- 674 17 a href onClick
- 696 5 nav
- 698 9 Link href onClick
- 702 7 Link href onClick
- 705 7 Link href onClick
- 713 7 Link href onClick
- 722 5 WorkspacePanes
- 730 11 p
- 735 15 Button onClick
- 742 14 h1
- 745 13 a href onClick
- 749 11 a href onClick
- 774 5 WorkspaceShell onNavigate
- 783 16 UserButton
- 787 9 SkeletonPage
- 791 13 WorkspacePanes onBack
- 813 22 h1
- 820 17 p
- 831 23 Button onClick
- 834 21 section
- 837 25 Select onChange
- 854 27 option
- 855 27 option
- 862 31 Button onClick
- 877 25 Button onClick
- 894 25 Button onClick

### apps/web/src/components/date-planning-workspace.tsx

- 62 7 WorkspaceShell
- 71 18 UserButton
- 73 9 SkeletonPage
- 80 7 WorkspaceShell
- 89 18 UserButton
- 91 9 section
- 92 11 p
- 94 13 Link href
- 104 5 PlanningJourney
- 620 17 p
- 641 5 section
- 645 11 h3
- 647 11 Button onClick
- 651 11 Button onClick
- 666 23 p
- 680 21 Button onClick
- 686 63 p
- 688 19 Button onClick
- 692 21 Link onClick href
- 697 21 Link onClick href
- 701 19 Link onClick href
- 704 19 Link onClick href
- 713 17 Button onClick
- 718 17 form onSubmit
- 721 21 Input onChange
- 723 21 Button onClick
- 729 27 input onChange
- 741 37 Button onClick
- 744 23 Button onClick
- 747 23 Button onClick
- 752 21 Input onKeyDown onChange
- 760 23 Button onClick
- 763 23 p
- 773 27 Button onClick
- 776 29 input onChange
- 788 36 Button onClick
- 792 21 Button
- 797 19 h3
- 812 21 input onChange
- 816 21 Button onClick
- 819 21 Button onClick
- 833 5 WorkspaceShell onNavigate
- 842 16 UserButton
- 846 9 SkeletonPage
- 848 9 WorkspacePanes onBack
- 869 15 h1
- 874 13 p
- 876 13 section
- 877 29 p
- 879 17 Button onClick
- 883 15 table
- 890 25 Link onClick href
- 908 31 Button onClick
- 909 30 Button onClick
- 911 18 Link onClick href

### apps/web/src/components/demo-conversion-flow.tsx

- 102 5 section
- 110 9 h2
- 115 50 Input onChange
- 116 9 Button onClick
- 119 19 p
- 124 55 Input onChange
- 125 9 Button onClick
- 128 19 p
- 133 54 Input onChange
- 134 41 Select onChange
- 135 11 option
- 136 11 option
- 138 40 Select onChange
- 139 11 option
- 140 11 option
- 145 9 Button onClick
- 148 19 p
- 151 33 p
- 152 27 p

### apps/web/src/components/development-workspace.tsx

- 51 46 WorkspaceShell
- 51 534 UserButton
- 53 6 SkeletonPage
- 54 6 section
- 54 86 p
- 54 231 Link href
- 57 9 Journey
- 338 139 section
- 338 185 h3
- 340 152 h3
- 341 77 h3
- 342 27 section
- 344 110 Select onChange
- 344 208 option
- 344 243 option
- 344 573 textarea onChange
- 344 832 Button onClick
- 344 933 Button onClick
- 344 1193 section
- 344 1246 h3
- 344 1333 section
- 344 1694 Button onClick
- 344 1839 Button onClick
- 345 60 section
- 346 128 Button onClick
- 347 105 Button onClick
- 348 93 Button onClick
- 348 280 Button onClick
- 349 69 p
- 349 177 p
- 350 85 Button onClick
- 351 21 section
- 351 78 h3
- 351 451 Button onClick
- 351 606 Button onClick
- 352 41 section
- 352 98 h3
- 352 260 textarea onChange
- 352 677 Button onClick
- 352 911 Button onClick
- 354 14 section
- 354 93 Button onClick
- 354 345 p
- 354 425 p
- 354 826 details
- 354 835 summary
- 354 992 section
- 354 1223 Button onClick
- 365 45 WorkspaceShell onNavigate
- 365 986 UserButton
- 369 4 h1
- 374 18 Link href onClick
- 375 16 Link href onClick
- 376 4 Button onClick
- 379 2 section
- 380 12 section
- 380 247 Button onClick
- 381 10 p
- 382 47 div
- 382 124 Button onClick
- 383 44 section
- 383 241 Button onClick
- 384 18 SkeletonPage
- 385 3 WorkspacePanes
- 387 3 WorkspacePanes onBack
- 389 53 Button onClick
- 389 273 Button onClick
- 390 131 input onChange
- 390 228 Button onClick
- 391 73 Select onChange
- 391 279 option
- 391 363 option
- 392 30 Button onClick
- 395 4 Button onClick
- 398 67 h2
- 398 417 section
- 398 466 h3
- 398 1067 Button onClick
- 398 1853 Button onClick
- 398 2044 Button onClick

### apps/web/src/components/experience-workspace.tsx

- 46 40 WorkspaceShell
- 46 375 UserButton
- 46 390 SkeletonPage
- 47 21 WorkspaceShell
- 47 356 UserButton
- 47 371 section
- 47 421 p
- 47 525 Link href
- 48 9 ExperienceJourney
- 448 4 Button onClick
- 552 98 input onChange
- 558 55 p
- 570 34 section
- 573 5 h3
- 578 4 Button onClick
- 584 3 ScheduleBriefing onSelect
- 613 4 h3
- 623 5 CalendarRosterDisclosure
- 626 5 div
- 628 9 Link href
- 631 9 Link href
- 637 144 Link href onClick
- 645 4 h3
- 656 6 Link href onClick
- 659 9 div onClickCapture
- 659 730 WorkspaceShell onNavigate
- 677 30 UserButton
- 677 52 WorkspaceDeviceTools
- 678 18 SkeletonPage
- 678 100 WorkspacePanes onBack
- 681 110 p
- 681 233 h3
- 682 378 h1
- 684 5 Link href
- 686 34 Link href
- 687 52 CalendarOptions
- 694 2 Button onClick
- 696 34 nav
- 697 3 Link href
- 698 3 Link href
- 700 22 section
- 700 97 Select onChange
- 700 219 option
- 700 317 option
- 700 423 Button onClick
- 700 595 Button onClick
- 701 27 p
- 701 453 Button onClick
- 702 40 section
- 702 74 h2
- 702 217 Link href
- 703 52 section
- 703 86 h2
- 705 28 section
- 706 3 div
- 707 4 Button onClick
- 708 4 h2
- 709 4 Button onClick
- 711 3 div
- 712 4 Button onClick
- 713 4 Button onClick
- 714 4 Button onClick
- 715 4 Button onClick
- 718 4 Button onClick
- 719 59 input onChange
- 721 13 section
- 721 101 Button onClick
- 721 264 Button onClick
- 721 428 Button onClick
- 721 617 Button onClick
- 721 734 Button onClick
- 721 965 input onChange
- 722 21 nav
- 733 4 a href
- 741 4 a href
- 763 3 nav
- 765 2 section
- 768 4 Select onChange
- 769 5 option
- 770 5 option
- 771 5 option
- 772 5 option
- 775 17 div
- 776 4 Button onClick
- 777 4 Button onClick
- 780 16 h2
- 780 521 Link href
- 783 20 p
- 784 725 Button onClick
- 789 22 Button onClick
- 795 111 MonthWorkload
- 799 64 section
- 800 5 h3
- 808 5 div
- 809 6 Button onClick
- 811 6 Button onClick
- 814 16 ResourceSchedule
- 820 15 ScheduleAxis
- 825 13 section
- 826 15 h3
- 827 89 button onClick
- 833 35 button onClick
- 847 203 section
- 847 247 h3
- 848 52 Button onClick
- 848 249 Button onClick
- 849 30 Link href
- 851 14 section
- 852 3 h2
- 857 11 section
- 859 48 h3
- 860 11 h3
- 861 35 Link href
- 863 6 Link href
- 867 19 Link href
- 872 30 section
- 872 246 section
- 872 380 h2
- 872 670 h3
- 872 1139 Link href

### apps/web/src/components/guardian-payment-proof-panel.tsx

- 157 5 section
- 158 7 h3
- 191 13 select onChange
- 192 15 option
- 193 15 option
- 194 15 option
- 195 15 option
- 200 13 input onChange
- 204 13 input onChange
- 208 13 input onChange
- 210 11 button onClick
- 224 19 button onClick

### apps/web/src/components/guardian-privacy-workspace.tsx

- 217 11 h1
- 227 9 Link href
- 242 11 section
- 243 13 h2
- 251 19 article
- 271 23 button onClick
- 279 23 button onClick
- 294 11 section
- 295 13 h2
- 309 17 select onChange
- 315 21 option
- 323 17 select onChange
- 329 21 option
- 338 15 textarea onChange
- 346 13 button onClick
- 364 11 section
- 366 15 h2
- 369 15 button onClick
- 384 19 article
- 408 27 button onClick
- 446 11 details
- 447 13 summary

### apps/web/src/components/guardian-training-workspace.tsx

- 34 13 WorkspaceShell
- 34 269 UserButton
- 36 23 SkeletonPage
- 37 93 p
- 37 245 Link href
- 41 12 FamilyJourney
- 130 94 Skeleton
- 130 141 Skeleton
- 130 177 Skeleton
- 130 285 p
- 130 417 Button onClick
- 130 511 section
- 130 608 h3
- 130 829 section
- 130 882 h3
- 135 12 WorkspaceShell
- 135 244 UserButton
- 135 448 h1
- 135 725 p
- 135 964 SkeletonPage
- 135 1150 p
- 135 1294 Button onClick
- 135 1389 section
- 135 1462 div
- 135 1568 button onClick
- 135 1847 Select onChange
- 135 1974 option
- 135 2095 option
- 135 2570 Button onClick
- 135 2860 Button onClick
- 135 3162 WorkspacePanes onBack
- 135 3412 section
- 135 3465 h2
- 135 3572 h3
- 135 3652 Button onClick
- 135 3772 Button onClick
- 135 3920 SkeletonPage
- 135 4106 p
- 135 4250 Button onClick
- 135 4468 section
- 135 4635 h3
- 135 4813 Button onClick
- 136 172 section
- 136 686 section
- 136 772 Button onClick
- 136 889 Button onClick
- 136 1287 Button onClick
- 136 1473 Button onClick
- 136 2250 Button onClick
- 137 396 Button onClick
- 137 606 Button onClick

### apps/web/src/components/guardian-workspace.tsx

- 82 20 PublicWorkspace
- 82 117 p
- 84 20 PublicWorkspace
- 84 117 SkeletonPage
- 84 271 Button onClick
- 86 20 PublicWorkspace
- 88 21 aside
- 94 21 section
- 96 25 h1
- 99 29 SignInButton
- 99 101 Button
- 100 29 SignUpButton
- 100 101 Button
- 109 16 WorkspaceShell
- 109 494 UserButton
- 110 34 SkeletonPage
- 110 126 section
- 110 197 p
- 110 315 Link href
- 113 12 GuardianJourney
- 399 86 section
- 399 217 h2
- 399 404 form onSubmit
- 399 636 Input onChange
- 399 813 input onChange
- 399 1269 Button
- 400 69 section
- 400 201 h3
- 404 65 p
- 406 26 p
- 408 13 section
- 408 143 h2
- 408 214 Button onClick
- 411 59 section
- 411 187 h2
- 411 383 form onSubmit
- 412 223 Input onChange
- 412 354 Button
- 414 74 section
- 416 3 h2
- 418 3 form onSubmit
- 425 9 input onChange
- 429 9 input onChange
- 434 9 Button
- 435 9 Button onClick
- 441 37 section
- 441 170 h2
- 441 1590 Button onClick
- 441 2030 Button onClick
- 445 12 WorkspaceShell onNavigate
- 445 405 UserButton
- 446 2 WorkspacePanes onBack
- 450 7 h1
- 454 37 Link onClick href
- 459 7 Button onClick
- 468 55 p
- 468 165 SkeletonPage
- 468 346 section
- 468 495 h2
- 468 597 Link href
- 468 744 Button onClick
- 469 90 section
- 472 6 div
- 474 10 button onClick
- 487 6 article
- 489 8 h2
- 491 8 Link href
- 493 6 article
- 495 8 h2
- 497 8 Link href
- 499 6 article
- 501 8 h2
- 503 8 Link href
- 505 6 article
- 507 8 h2
- 509 8 Link href
- 513 95 h2
- 513 142 Button onClick
- 514 13 Button onClick
- 516 82 p
- 520 2 AppointmentDirectory onFilter
- 523 13 Button onClick
- 526 10 Button onClick
- 539 10 Button onClick
- 540 50 Button onClick
- 542 10 Button onClick
- 543 10 Button onClick

### apps/web/src/components/locale-context.tsx

- 16 10 LocaleContext.Provider

### apps/web/src/components/mrr-dashboard.tsx

- 50 21 p
- 57 11 h2
- 59 9 Button onClick
- 64 7 section
- 84 9 section
- 85 11 h2
- 110 9 section
- 111 11 h2

### apps/web/src/components/onboarding-workspace.tsx

- 35 10 WorkspaceHandoff
- 58 10 JourneyWorkspace
- 184 37 section
- 186 15 h2
- 188 58 form onSubmit
- 190 17 Input onChange
- 192 17 Input onChange
- 195 19 Button
- 198 17 h3
- 202 19 Button onClick
- 203 19 Button onClick
- 208 78 section
- 210 15 h2
- 212 48 Button onClick
- 213 15 Button onClick
- 216 104 section
- 217 20 h2
- 217 230 Button onClick
- 218 20 p
- 218 177 Button onClick
- 221 37 h3
- 225 99 WorkspaceShell onNavigate
- 245 27 UserButton
- 246 9 WorkspacePanes
- 247 118 h1
- 249 11 nav
- 250 13 Link href onClick
- 253 13 Link href onClick
- 258 19 div
- 259 110 section
- 260 11 h1
- 264 11 Button onClick
- 266 20 span
- 267 40 span
- 268 35 span
- 269 83 section
- 270 11 h2
- 272 11 Button onClick
- 274 434 Button onClick
- 275 38 Button onClick
- 276 37 section
- 294 39 SignUpButton
- 295 15 Button
- 297 13 SignInButton
- 298 15 Button
- 302 94 SkeletonPage
- 304 111 Button onClick
- 306 13 section
- 307 15 aside
- 309 17 h1
- 313 15 section
- 316 21 h2
- 317 50 Button onClick
- 341 49 Link href
- 348 21 Link href
- 351 34 Button onClick
- 352 17 details
- 352 56 summary
- 357 13 AdmissionDirectory onViewChange onReview onRetry onCancelReview onCreate onClose
- 357 42 h1
- 357 133 Button onClick
- 357 408 Button onClick
- 359 76 p
- 361 47 section
- 376 13 h2
- 378 15 p
- 379 15 Link href
- 382 15 Button onClick
- 410 13 section
- 411 15 h2
- 420 19 Link onClick href
- 421 19 Link onClick href
- 422 19 Link onClick href
- 423 19 Link onClick href
- 425 17 Button onClick
- 426 17 Button onClick
- 429 48 section
- 430 15 h2
- 434 19 Button onClick
- 440 38 section
- 441 15 h2
- 442 15 form onSubmit
- 444 17 Input onChange
- 445 17 TimezoneSelect onChange
- 447 19 Button
- 448 19 Button onClick
- 452 37 section
- 453 15 h2
- 454 15 form onSubmit
- 456 17 Input onChange
- 458 17 Input onChange
- 460 19 Button
- 461 19 Button onClick
- 465 64 section
- 466 15 h2
- 470 15 Button onClick

### apps/web/src/components/owner-workspace-device.tsx

- 168 28 StatusBadge
- 171 12 details
- 172 7 summary
- 176 9 Button onClick
- 177 35 p
- 188 10 details
- 189 5 summary
- 192 22 p
- 193 33 p
- 194 7 Button onClick
- 195 7 Button onClick

### apps/web/src/components/owner/OwnerApexShell.tsx

- 108 7 PersistentWorkspaceShell
- 115 5 OwnerApexShellProvider
- 116 7 OwnerShellChrome
- 231 5 Link href onClick
- 246 7 aside
- 253 11 button onClick
- 269 11 Link href
- 274 9 nav
- 302 15 Link href
- 309 17 Link href
- 319 13 button onClick
- 322 13 a href
- 331 7 nav
- 333 11 Link href
- 343 9 button onClick
- 350 9 div onClick
- 354 15 button onClick
- 357 13 Link href onClick

### apps/web/src/components/owner/OwnerAttendanceHubApp.tsx

- 51 10 AttendanceWorkspace
- 443 11 h1
- 449 11 input onChange
- 456 11 button onClick
- 459 11 Link href
- 466 7 nav
- 467 9 Link href
- 470 9 Link href
- 473 9 Link href
- 503 9 div
- 505 11 button onClick
- 529 9 div
- 531 11 button onClick
- 536 9 SkeletonPage
- 541 13 section
- 544 19 h2
- 568 23 Link href
- 578 13 section
- 581 19 h2
- 584 17 button onClick
- 595 21 QrCamera onCode onStop
- 606 19 input onChange
- 613 19 button onClick
- 630 25 button onClick
- 642 11 section
- 645 17 h2
- 650 15 div
- 651 17 button onClick
- 654 17 button onClick
- 657 17 button onClick
- 665 21 p
- 670 23 input onChange
- 678 23 button onClick
- 693 25 button onClick
- 705 23 button onClick
- 719 25 select onChange
- 720 27 option
- 721 62 option
- 723 25 select onChange
- 724 27 option
- 725 46 option
- 727 25 input onChange
- 734 25 button onClick
- 754 23 select onChange
- 755 25 option
- 757 27 option
- 767 29 button onClick
- 771 31 button onClick
- 780 27 QrPrintCard
- 794 23 select onChange
- 795 25 option
- 798 34 option
- 812 33 select onChange
- 818 35 option
- 819 70 option
- 823 29 input onChange
- 830 29 button onClick
- 849 9 section
- 852 15 button onClick
- 855 15 button onClick
- 866 15 table
- 878 21 tr onClick
- 888 25 button onClick
- 900 9 section
- 903 15 h2
- 910 15 select onChange
- 926 17 option
- 928 19 option
- 935 17 input onChange
- 939 17 input onChange
- 942 13 button onClick
- 950 7 OwnerDrawer onClose
- 959 13 button onClick
- 962 13 button onClick
- 981 17 input onChange

### apps/web/src/components/owner/OwnerBillingApp.tsx

- 144 10 BillingWorkspace
- 864 11 h1
- 873 11 button onClick
- 884 11 button onClick
- 900 11 button onClick
- 915 22 div
- 922 15 button onClick
- 935 15 button onClick
- 949 15 button onClick
- 958 9 div
- 965 11 button onClick
- 972 9 div
- 974 11 button onClick
- 981 9 section
- 982 11 p
- 985 15 button onClick
- 989 17 button onClick
- 993 15 button onClick
- 1002 9 div
- 1003 11 button onClick
- 1010 9 OwnerBillingDeskPanel onReload onGoToCatalog onStatementChange
- 1020 9 OwnerBillingDeskPanel onReload onGoToCatalog onStatementChange
- 1030 9 section
- 1031 11 h2
- 1041 15 button onClick
- 1051 11 section
- 1054 17 h2
- 1066 21 button onClick
- 1078 15 input onChange
- 1100 17 table
- 1160 25 tr onClick
- 1165 27 td onClick
- 1174 35 input onChange
- 1223 29 div onClick
- 1224 31 button onClick
- 1236 33 a href
- 1251 31 button onClick
- 1267 19 button onClick
- 1276 21 select onChange
- 1277 23 option
- 1278 23 option
- 1279 23 option
- 1285 23 select onChange
- 1286 25 option
- 1287 25 option
- 1288 25 option
- 1289 25 option
- 1295 21 input onChange
- 1299 21 input onChange
- 1303 21 input onChange
- 1305 19 button onClick
- 1318 11 OwnerBillingDeskPanel onReload onGoToCatalog onStatementChange
- 1331 7 OwnerDrawer onClose
- 1373 25 button onClick
- 1383 25 Link href
- 1409 23 button onClick
- 1426 23 button onClick
- 1445 21 button onClick
- 1512 31 button onClick
- 1562 19 button onClick
- 1565 19 button onClick
- 1568 19 button onClick
- 1571 19 button onClick
- 1574 19 button onClick
- 1577 19 button onClick
- 1586 25 button onClick
- 1627 23 input onChange
- 1631 23 input onChange
- 1635 23 input onChange
- 1637 21 button onClick
- 1658 23 input onChange
- 1660 21 button onClick
- 1674 25 button onClick
- 1695 19 div onChangeCapture
- 1698 23 input onChange
- 1702 23 input onChange
- 1706 23 select onChange
- 1707 25 option
- 1708 25 option
- 1713 23 input onChange
- 1725 31 input onChange
- 1741 23 input onChange
- 1744 21 button onClick
- 1774 23 select onChange
- 1775 25 option
- 1777 27 option
- 1783 23 input onChange
- 1787 23 input onChange
- 1789 21 button onClick
- 1810 23 select onChange
- 1811 25 option
- 1813 27 option
- 1819 23 input onChange
- 1823 23 input onChange
- 1825 21 button onClick
- 1848 7 OwnerDrawer onClose
- 1867 15 button onClick
- 1877 13 input onChange
- 1879 11 button onClick
- 1892 17 button onClick
- 1908 15 button onClick
- 1921 17 button onClick

### apps/web/src/components/owner/OwnerBillingDeskPanel.tsx

- 569 7 section
- 572 13 h2
- 578 13 button onClick
- 588 15 select onChange
- 600 19 option
- 608 15 select onChange
- 610 19 option
- 618 15 select onChange
- 619 17 option
- 620 17 option
- 629 17 select onChange
- 630 19 option
- 632 21 option
- 641 15 input onChange
- 643 13 button onClick
- 671 21 button onClick
- 674 21 a href
- 719 25 input onChange
- 728 21 button onClick
- 732 23 button onClick
- 746 23 button onClick
- 750 23 button onClick
- 755 23 button onClick
- 765 21 select onChange
- 767 25 option
- 772 21 button onClick
- 784 21 input onChange
- 785 21 input onChange
- 786 21 input onChange
- 787 21 button onClick
- 802 7 section
- 805 13 h2
- 815 13 select onChange
- 816 46 option
- 821 13 select onChange
- 822 15 option
- 823 15 option
- 824 15 option
- 825 15 option
- 830 13 input onChange
- 834 13 input onChange
- 836 11 button onClick
- 860 21 button onClick
- 863 21 button onClick
- 868 19 button onClick
- 896 7 section
- 898 11 h2
- 909 13 input onChange
- 913 13 input onChange
- 917 13 input onChange
- 921 13 input onChange
- 925 13 input onChange
- 929 11 button onClick
- 936 7 section
- 938 11 h2
- 942 11 input onChange
- 943 11 select onChange
- 944 13 option
- 945 13 option
- 946 13 option
- 948 11 input onChange
- 950 13 input onChange
- 952 11 button onClick
- 970 7 section
- 972 11 h2
- 976 11 input onChange
- 977 11 input onChange
- 978 11 select onChange
- 979 13 option
- 980 13 option
- 982 11 input onChange
- 984 13 input onChange
- 987 11 button onClick

### apps/web/src/components/owner/OwnerCalendarApp.tsx

- 488 11 h1
- 495 11 button onClick
- 498 11 button onClick
- 501 11 div
- 503 15 button onClick
- 508 11 button onClick
- 509 11 button onClick
- 518 11 button onClick
- 519 11 Link href
- 528 11 Link href
- 533 9 div
- 535 34 button onClick
- 539 7 OwnerCalendarOpsDrawers onClose onExtrasLoaded onCalendarChange
- 552 9 SkeletonPage
- 555 11 section
- 557 15 div
- 558 17 button onClick
- 561 17 button onClick
- 564 17 button onClick
- 567 17 button onClick
- 570 17 button onClick
- 574 15 input onChange
- 616 23 div onClick
- 626 27 button onClick
- 669 25 button onClick
- 690 21 button onClick
- 715 17 button onClick
- 723 11 aside
- 726 17 h2
- 730 17 button onClick
- 783 21 button onClick
- 790 25 button onClick
- 810 7 OwnerDrawer onClose
- 822 15 button onClick
- 827 15 Link onClick href
- 831 13 Link onClick href
- 834 13 Link onClick href
- 839 17 Link href
- 842 17 Link href
- 848 15 Link href
- 885 19 button onClick
- 906 25 input onChange
- 911 41 button onClick
- 913 23 input onChange
- 922 27 Link href
- 931 25 button onClick
- 956 31 button onClick
- 968 25 button onClick
- 998 23 input onChange
- 1007 29 button onClick
- 1018 27 button onClick

### apps/web/src/components/owner/OwnerCalendarOpsDrawers.tsx

- 301 9 section
- 303 13 button onClick
- 309 7 OwnerDrawer onClose
- 333 15 input onChange
- 335 17 input onChange
- 336 17 input onChange
- 338 15 button onClick
- 361 15 select onChange
- 362 49 option
- 364 15 input onChange
- 366 17 input onChange
- 367 17 input onChange
- 369 15 button onClick
- 378 7 OwnerDrawer onClose
- 388 13 div
- 395 13 input onChange
- 400 15 select onChange
- 401 17 option
- 402 17 option
- 403 17 option
- 404 17 option
- 409 15 input onChange
- 415 15 input onChange
- 419 15 input onChange
- 425 15 select onChange
- 426 49 option
- 431 15 select onChange
- 432 17 option
- 433 44 option
- 440 15 select onChange
- 441 17 option
- 442 50 option
- 447 15 select onChange
- 448 17 option
- 449 50 option
- 455 15 input onChange
- 461 13 input onChange
- 463 11 button onClick

### apps/web/src/components/owner/OwnerDatePlanApp.tsx

- 40 10 DatePlanWorkspace
- 198 11 h1
- 208 20 Link href
- 209 11 Link href
- 213 13 Link href
- 217 11 Link href
- 221 13 button onClick
- 249 9 div
- 251 11 button onClick
- 280 9 div
- 282 11 button onClick
- 287 9 SkeletonPage
- 289 9 section
- 292 15 h2
- 302 15 button onClick
- 320 21 Link href
- 330 7 OwnerDrawer onClose
- 345 11 button onClick
- 353 13 input onChange
- 359 15 input onChange
- 360 15 button onClick
- 365 17 button onClick
- 369 15 button onClick
- 378 15 input onChange
- 379 15 button onClick
- 386 19 button onClick
- 399 17 button onClick
- 406 17 button onClick

### apps/web/src/components/owner/OwnerDevelopmentApp.tsx

- 181 11 h1
- 187 11 button onClick
- 194 9 div
- 199 11 button onClick
- 206 9 div
- 212 9 SkeletonPage
- 214 9 section
- 216 13 div
- 217 15 button onClick
- 220 15 button onClick
- 231 17 button onClick
- 255 15 button onClick
- 264 7 OwnerDrawer onClose
- 276 17 button onClick
- 279 17 button onClick
- 285 15 button onClick
- 316 17 input onChange
- 318 19 button onClick
- 321 19 button onClick

### apps/web/src/components/owner/OwnerDrawer.tsx

- 86 7 div onClick
- 87 7 aside
- 91 13 h2
- 94 11 button onClick
- 97 11 div
- 113 15 button onClick
- 116 15 button onClick

### apps/web/src/components/owner/OwnerGalleryApp.tsx

- 67 11 h1
- 73 11 Link href
- 76 11 button onClick
- 83 9 div
- 89 11 button onClick
- 95 7 section
- 114 17 Link href
- 156 17 button onClick

### apps/web/src/components/owner/OwnerHomeApp.tsx

- 153 11 h1
- 159 11 Link href
- 160 11 Link href
- 161 11 Link href
- 162 11 Link href
- 163 11 button onClick
- 166 11 Link href
- 173 66 p
- 177 9 div
- 179 11 button onClick
- 186 11 Link href
- 191 9 section
- 214 19 Link href
- 234 9 SkeletonPage
- 252 21 button onClick
- 256 23 Link href
- 270 13 Link href
- 276 13 Link href
- 282 13 Link href
- 288 13 Link href
- 296 13 section
- 299 19 h2
- 302 17 Link href
- 309 21 button onClick
- 332 13 section
- 335 19 h2
- 344 21 button onClick
- 353 21 button onClick
- 362 21 Link href
- 378 7 OwnerDrawer onClose
- 389 15 Link href
- 393 13 Link href
- 397 15 Link href
- 428 15 CalendarRosterDisclosure

### apps/web/src/components/owner/OwnerPlatformPlanApp.tsx

- 312 11 h1
- 318 11 button onClick
- 321 11 button onClick
- 325 13 button onClick
- 335 9 section
- 336 11 h2
- 350 9 section
- 351 11 h2
- 356 15 select onChange
- 357 17 option
- 358 46 option
- 362 30 button onClick
- 373 88 button onClick
- 381 9 div
- 383 11 button onClick
- 390 9 div
- 392 11 button onClick
- 397 7 section
- 398 9 h2
- 433 11 section
- 434 13 h2
- 471 11 section
- 472 13 h2
- 482 19 button onClick
- 485 19 button onClick
- 512 7 OwnerDrawer onClose
- 516 99 input onChange
- 517 92 select onChange
- 517 200 option
- 517 242 option
- 518 97 input onChange
- 519 90 input onChange
- 520 133 input onChange
- 521 91 input onChange
- 522 15 button onClick
- 528 15 input onChange
- 532 15 input onChange
- 534 13 button onClick
- 553 7 OwnerDrawer onClose
- 557 13 input onChange
- 561 13 input onChange
- 564 13 input onChange
- 567 11 button onClick
- 595 17 button onClick
- 600 19 button onClick
- 614 19 button onClick
- 625 7 OwnerDrawer onClose
- 631 17 input onChange
- 644 11 button onClick

### apps/web/src/components/owner/OwnerPlayerCardApp.tsx

- 113 11 h1
- 119 11 Link href
- 123 13 button onClick
- 131 9 div
- 133 11 button onClick
- 153 9 div
- 155 11 button onClick
- 160 9 SkeletonPage
- 166 15 QrPrintCard
- 192 11 section
- 195 17 h2
- 206 19 button onClick
- 211 21 button onClick
- 214 21 button onClick

### apps/web/src/components/owner/OwnerPlayerGuardiansApp.tsx

- 221 11 Link href
- 224 11 h1
- 230 11 button onClick
- 231 11 button onClick
- 238 9 div
- 243 11 button onClick
- 250 9 div
- 256 9 SkeletonPage
- 258 9 section
- 261 15 h2
- 271 17 button onClick
- 302 15 button onClick
- 311 7 OwnerDrawer onClose
- 330 19 input onChange
- 334 19 input onChange
- 340 17 button onClick
- 348 17 button onClick
- 353 17 button onClick
- 358 17 button onClick
- 367 17 input onChange
- 369 19 button onClick
- 372 19 button onClick
- 381 7 OwnerDrawer onClose
- 391 15 button onClick
- 392 15 button
- 396 15 button onClick
- 397 15 button onClick
- 403 11 form onSubmit
- 406 15 input onChange

### apps/web/src/components/owner/OwnerPlayersApp.tsx

- 758 11 h1
- 764 11 button onClick
- 767 11 button onClick
- 779 9 div
- 784 11 button onClick
- 791 9 div
- 793 34 button onClick
- 825 9 SkeletonPage
- 827 9 section
- 830 15 div
- 831 17 button onClick
- 835 19 button onClick
- 841 17 div
- 849 21 button onClick
- 856 13 input onChange
- 868 13 input onChange
- 876 13 select onChange
- 882 15 option
- 883 15 option
- 884 15 option
- 885 15 option
- 886 15 option
- 887 15 option
- 889 13 select onChange
- 890 15 option
- 891 15 option
- 892 15 option
- 895 15 select onChange
- 896 17 option
- 898 19 option
- 902 13 select onChange
- 903 15 option
- 904 15 option
- 905 15 option
- 906 15 option
- 907 15 option
- 910 15 select onChange
- 911 17 option
- 913 19 option
- 918 15 button onClick
- 996 19 div onClick onKeyDown
- 1034 21 div onClick
- 1035 23 button onClick
- 1038 23 button onClick
- 1041 23 button onClick
- 1044 23 Link href
- 1048 25 a href
- 1072 15 button onClick
- 1081 7 OwnerDrawer onClose
- 1092 13 div
- 1093 15 button onClick
- 1096 15 button onClick
- 1099 15 button onClick
- 1102 15 button onClick
- 1127 25 input onChange
- 1140 25 button onClick
- 1166 27 input onChange
- 1175 27 select onChange
- 1180 29 option
- 1181 29 option
- 1182 29 option
- 1189 27 select onChange
- 1194 29 option
- 1196 31 option
- 1202 27 select onChange
- 1207 29 option
- 1208 29 option
- 1209 29 option
- 1210 29 option
- 1211 29 option
- 1216 25 button onClick
- 1226 25 input onChange
- 1227 25 input onChange
- 1229 27 button onClick
- 1244 31 input onChange
- 1248 31 input onChange
- 1255 29 input onChange
- 1259 29 input onChange
- 1266 31 input onChange
- 1270 31 input onChange
- 1276 27 input onChange
- 1283 31 button onClick
- 1288 29 input onChange
- 1293 27 textarea onChange
- 1296 27 button onClick
- 1314 25 button onClick
- 1328 19 button onClick
- 1334 19 form onSubmit
- 1336 21 input onChange
- 1345 21 button
- 1372 31 input onChange
- 1380 31 input onChange
- 1388 31 button onClick
- 1398 31 button onClick
- 1401 31 button onClick
- 1407 29 button onClick
- 1415 29 input onChange
- 1422 31 button onClick
- 1430 31 button onClick
- 1460 25 QrPrintCard
- 1477 25 button onClick
- 1482 27 button onClick
- 1485 27 button onClick
- 1490 23 Link href
- 1505 21 Link href
- 1517 7 OwnerDrawer onClose
- 1528 15 button onClick
- 1529 15 button
- 1535 15 button onClick
- 1536 15 button onClick
- 1549 11 form onSubmit
- 1552 15 input onChange
- 1556 15 input onChange
- 1560 15 input onChange
- 1576 19 input onChange

### apps/web/src/components/owner/OwnerProgramHubApp.tsx

- 40 10 ProgramWorkspace
- 682 11 h1
- 695 11 Link href
- 699 13 button onClick
- 704 13 button onClick
- 713 9 button onClick
- 733 9 button onClick
- 754 9 button onClick
- 775 9 button onClick
- 797 9 section
- 825 15 button onClick
- 830 15 button onClick
- 835 15 button onClick
- 841 17 Link href
- 842 17 Link href
- 850 9 div
- 852 11 button onClick
- 872 9 div
- 874 11 button onClick
- 894 9 div
- 896 11 button onClick
- 902 9 SkeletonPage
- 904 9 section
- 910 9 section
- 912 13 div
- 913 15 button onClick
- 916 15 button onClick
- 919 15 button onClick
- 922 15 button onClick
- 926 13 button onClick
- 935 15 table
- 948 21 tr onClick
- 978 23 td onClick
- 980 27 button onClick
- 988 29 button onClick
- 998 29 Link href
- 1003 29 button onClick
- 1013 29 Link href
- 1031 9 details
- 1032 11 summary
- 1053 7 OwnerDrawer onClose
- 1064 15 button onClick
- 1069 15 Link onClick href
- 1074 15 Link onClick href
- 1115 19 button onClick
- 1121 21 input onChange
- 1128 21 button onClick
- 1136 23 Link href
- 1142 21 button onClick
- 1154 17 input onChange
- 1177 27 button onClick
- 1189 21 button onClick
- 1221 21 input onChange
- 1228 21 button onClick
- 1233 25 button onClick
- 1243 23 button onClick
- 1256 7 OwnerDrawer onClose
- 1264 11 button onClick
- 1273 15 input onChange
- 1277 15 input onChange
- 1282 13 input onChange
- 1288 15 input onChange
- 1289 15 button onClick
- 1297 17 button onClick
- 1303 17 Link href
- 1309 15 button onClick
- 1318 15 input onChange
- 1319 15 button onClick
- 1324 19 button onClick
- 1331 15 button onClick
- 1340 7 OwnerDrawer onClose
- 1349 13 button onClick
- 1352 13 button onClick
- 1380 7 OwnerDrawer onClose
- 1388 11 button onClick
- 1401 13 input onChange
- 1405 13 input onChange
- 1411 7 OwnerDrawer onClose
- 1420 13 button onClick
- 1423 13 button onClick

### apps/web/src/components/owner/OwnerProgramSquadModal.tsx

- 887 5 div onClick
- 904 7 div onClick
- 934 15 h2
- 969 15 button onClick
- 978 13 button onClick
- 986 11 div
- 1011 15 button onClick
- 1014 15 button onClick
- 1027 11 details
- 1029 13 summary
- 1039 15 button onClick
- 1049 13 button onClick
- 1085 15 button onClick
- 1107 17 input onChange
- 1114 17 input onChange
- 1118 17 input onChange
- 1122 17 input onChange
- 1126 17 input onChange
- 1130 17 select onChange
- 1131 19 option
- 1132 19 option
- 1133 19 option
- 1138 17 select onChange
- 1139 19 option
- 1140 19 option
- 1141 19 option
- 1142 19 option
- 1143 19 option
- 1150 17 input onChange
- 1152 15 button onClick
- 1155 15 button onClick
- 1210 31 button onClick
- 1229 25 select onChange
- 1230 27 option
- 1240 31 option
- 1250 23 input onChange
- 1315 29 button onClick
- 1355 33 button onClick
- 1382 27 button onClick
- 1394 23 input onChange
- 1405 25 input onChange
- 1414 25 select onChange
- 1421 27 option
- 1422 27 option
- 1423 27 option
- 1425 25 select onChange
- 1432 27 option
- 1433 27 option
- 1434 27 option
- 1435 27 option
- 1436 27 option
- 1450 27 button onClick
- 1479 31 button onClick
- 1498 27 input onChange
- 1513 23 button onClick
- 1542 19 select onChange
- 1544 23 option
- 1547 19 button onClick
- 1560 25 button onClick
- 1563 25 button onClick
- 1584 19 button onClick
- 1603 21 div onClick onKeyDown
- 1643 25 div onClick
- 1645 29 button onClick
- 1656 29 Link href
- 1661 29 button onClick
- 1672 29 Link href
- 1700 13 button onClick
- 1704 15 button onClick
- 1708 15 button onClick
- 1714 17 button onClick
- 1718 17 button onClick
- 1729 13 button onClick

### apps/web/src/components/owner/OwnerProgramsApp.tsx

- 352 11 h1
- 358 11 button onClick
- 361 11 button onClick
- 368 9 div
- 373 11 button onClick
- 380 9 div
- 409 9 SkeletonPage
- 411 9 section
- 414 15 div
- 415 17 button onClick
- 418 17 button onClick
- 423 17 div
- 430 21 button onClick
- 437 13 input onChange
- 450 15 select onChange
- 451 17 option
- 453 19 option
- 457 13 select onChange
- 458 15 option
- 459 15 option
- 460 15 option
- 461 15 option
- 463 13 input onChange
- 471 13 select onChange
- 472 15 option
- 473 15 option
- 474 15 option
- 475 15 option
- 476 15 option
- 479 15 button onClick
- 509 19 div onClick onKeyDown
- 645 15 button onClick
- 655 9 OwnerProgramSquadModal onClose onChanged
- 670 7 OwnerDrawer onClose
- 680 15 button onClick
- 681 15 button
- 685 15 button onClick
- 686 15 button onClick
- 692 11 form onSubmit
- 695 15 input onChange
- 700 17 select onChange
- 701 41 option
- 708 17 input onChange
- 712 17 input onChange
- 720 40 button onClick
- 724 17 select onChange
- 725 43 option
- 727 17 input onChange
- 728 17 input onChange
- 729 17 button onClick

### apps/web/src/components/owner/OwnerReportsApp.tsx

- 519 11 h1
- 530 11 button onClick
- 545 11 button onClick
- 568 11 section
- 581 15 button onClick
- 605 17 input onChange
- 613 17 input onChange
- 620 17 button onClick
- 638 15 button onClick
- 666 19 article
- 679 25 h2
- 702 23 p
- 727 23 button onClick
- 735 23 button onClick
- 743 23 Link href
- 759 9 section
- 773 15 h2
- 780 13 Link href
- 799 17 h2
- 808 15 button onClick
- 856 21 button onClick
- 870 13 h2
- 880 15 table
- 933 11 details
- 934 13 summary
- 952 7 OwnerDrawer onClose
- 965 15 button onClick
- 973 15 button onClick
- 983 15 p
- 986 15 details
- 987 17 summary
- 1001 15 table
- 1039 7 OwnerDrawer onClose
- 1062 15 h3
- 1075 25 select onChange
- 1085 27 option
- 1086 27 option
- 1087 27 option
- 1088 27 option
- 1089 27 option
- 1091 25 input onChange
- 1104 25 button onClick
- 1122 17 input onChange
- 1132 17 textarea onChange
- 1141 17 button onClick
- 1149 17 button onClick
- 1157 17 button onClick
- 1174 17 button onClick

### apps/web/src/components/owner/OwnerSessionChangeApp.tsx

- 152 11 h1
- 160 11 Link href
- 163 11 Link href
- 168 15 button onClick
- 171 15 button onClick
- 212 9 div
- 214 11 button onClick
- 234 9 div
- 236 11 button onClick
- 241 9 SkeletonPage
- 243 9 section
- 246 15 h2
- 276 7 OwnerDrawer onClose
- 283 11 button onClick
- 299 17 input onChange
- 304 19 input onChange
- 308 19 input onChange
- 315 13 textarea onChange

### apps/web/src/components/owner/OwnerStaffApp.tsx

- 386 11 h1
- 392 11 Link href
- 395 11 button onClick
- 398 11 button onClick
- 410 9 div
- 415 11 button onClick
- 422 9 div
- 425 36 button onClick
- 426 13 button onClick
- 455 9 SkeletonPage
- 457 9 section
- 459 13 div
- 467 17 button onClick
- 472 13 input onChange
- 484 15 select onChange
- 485 17 option
- 487 19 option
- 491 13 select onChange
- 492 15 option
- 493 15 option
- 494 15 option
- 497 15 select onChange
- 498 17 option
- 500 19 option
- 505 15 button onClick
- 528 19 div onClick onKeyDown
- 559 21 div onClick
- 561 25 button onClick
- 571 25 a href
- 581 25 button onClick
- 590 23 Link href
- 596 23 button onClick
- 608 15 button onClick
- 617 7 OwnerDrawer onClose
- 626 11 Link href
- 644 19 input onChange
- 658 21 input onChange
- 664 25 a href
- 674 21 input onChange
- 679 23 select onChange
- 680 25 option
- 681 25 option
- 682 25 option
- 687 23 select onChange
- 688 25 option
- 690 27 option
- 697 21 input onChange
- 701 21 textarea onChange
- 709 25 input onChange
- 718 19 button onClick
- 732 17 button onClick
- 742 17 button onClick
- 747 17 button onClick
- 752 17 button onClick
- 761 17 input onChange
- 769 19 button onClick
- 772 19 button onClick
- 783 7 OwnerDrawer onClose
- 794 15 button onClick
- 795 15 button
- 799 15 button onClick
- 800 15 button onClick
- 806 11 form onSubmit
- 809 15 input onChange
- 813 15 input onChange

### apps/web/src/components/owner/OwnerSupportApp.tsx

- 222 11 h1
- 228 11 button onClick
- 231 11 button onClick
- 237 7 section
- 256 9 div
- 258 11 button onClick
- 265 9 div
- 267 11 button onClick
- 271 7 section
- 274 13 button onClick
- 277 13 button onClick
- 280 13 button onClick
- 295 13 table
- 306 19 tr onClick
- 315 23 button onClick
- 328 7 OwnerDrawer onClose
- 332 13 input onChange
- 336 13 textarea onChange
- 338 11 button onClick
- 350 7 OwnerDrawer onClose
- 377 19 textarea onChange
- 380 19 button onClick
- 383 19 button onClick
- 389 15 button onClick

### apps/web/src/components/owner/OwnerTrainerPayApp.tsx

- 434 5 button onClick
- 443 11 h1
- 450 13 button onClick
- 453 13 button onClick
- 458 13 input onChange
- 460 13 input onChange
- 462 11 select onChange
- 468 13 option
- 470 15 option
- 473 11 button onClick
- 493 13 button onClick
- 515 15 button onClick
- 519 15 button onClick
- 534 15 button onClick
- 538 15 button onClick
- 542 15 button onClick
- 553 13 button onClick
- 586 9 div
- 588 11 button onClick
- 595 9 div
- 597 11 button onClick
- 608 9 section
- 611 15 h2
- 622 13 div onKeyDown
- 623 15 table
- 637 21 tr onClick
- 647 23 td onClick
- 648 25 button onClick
- 660 9 section
- 663 15 h2
- 670 15 button onClick
- 684 15 button onClick
- 692 13 div onKeyDown
- 693 15 table
- 717 9 section
- 720 15 h2
- 725 17 button onClick
- 732 15 button onClick
- 746 13 div onKeyDown
- 747 15 table
- 774 27 button onClick
- 790 29 button onClick
- 798 27 button onClick
- 823 15 button onClick
- 830 9 section
- 833 15 h2
- 839 15 button onClick
- 854 19 button onClick
- 857 19 button onClick
- 875 23 button onClick
- 898 15 div onKeyDown
- 899 17 table
- 913 29 button onClick
- 931 9 section
- 934 15 h2
- 940 19 button onClick
- 943 19 button onClick
- 953 13 div onKeyDown
- 954 15 table
- 978 7 OwnerDrawer onClose
- 988 13 select onChange
- 989 15 option
- 990 15 option
- 991 15 option
- 997 15 input onChange
- 1004 17 input onChange
- 1008 17 select onChange
- 1009 19 option
- 1010 19 option
- 1017 13 select onChange
- 1018 15 option
- 1019 15 option
- 1024 13 input onChange
- 1028 13 input onChange
- 1030 11 button onClick
- 1057 7 OwnerDrawer onClose
- 1067 13 input onChange
- 1069 11 button onClick
- 1087 7 OwnerDrawer onClose
- 1096 13 select onChange
- 1097 15 option
- 1099 17 option
- 1105 13 input onChange
- 1109 13 input onChange
- 1111 11 button onClick
- 1134 7 OwnerDrawer onClose
- 1144 13 select onChange
- 1145 15 option
- 1147 17 option
- 1153 13 input onChange
- 1155 11 button onClick
- 1173 7 OwnerDrawer onClose
- 1179 9 div onChangeCapture
- 1182 13 input onChange
- 1186 13 select onChange
- 1191 15 option
- 1192 15 option
- 1193 15 option
- 1194 15 option
- 1199 13 input onChange
- 1203 13 input onChange
- 1210 34 p
- 1212 13 input onChange
- 1217 11 button onClick

### apps/web/src/components/owner/owner-apex-context.tsx

- 9 5 OwnerApexShellContext.Provider

### apps/web/src/components/people-workspace.tsx

- 97 16 WorkspaceShell
- 97 291 UserButton
- 97 307 SkeletonPage
- 99 16 WorkspaceShell
- 99 291 UserButton
- 99 307 section
- 99 357 p
- 99 462 Link href
- 100 12 PeopleJourney
- 825 9 nav
- 830 24 Link href onNavigate
- 843 40 p
- 846 62 p
- 847 63 p
- 848 30 section
- 848 167 h2
- 850 11 form onSubmit
- 852 13 Input onChange
- 854 13 Input onChange
- 856 13 Input onChange
- 858 46 Button
- 858 175 Button onClick
- 867 36 section
- 867 191 h2
- 869 46 section
- 869 99 h3
- 869 454 section
- 869 491 h3
- 869 681 Button onClick
- 870 29 Button onClick
- 870 228 input onChange
- 871 44 Button onClick
- 871 211 Button onClick
- 873 32 section
- 873 184 h2
- 876 44 Button onClick
- 876 163 Button onClick
- 878 32 section
- 878 170 h2
- 878 396 Button
- 879 33 section
- 879 164 h2
- 879 408 Button onClick
- 881 90 p
- 882 71 Button onClick
- 883 45 section
- 887 15 h2
- 891 11 p
- 892 27 div onKeyDown
- 905 28 Button onClick
- 909 11 div
- 911 13 section
- 912 15 h3
- 921 13 section
- 922 15 h3
- 928 86 PlayerPrivateDetails onFailure onClose
- 932 19 PlayerNameCorrection onConfirmed onFailure onClose
- 937 19 Button onClick
- 941 41 Button onClick
- 943 25 div
- 946 25 div
- 949 25 div
- 952 13 PlayerLifecycle onFailure onConfirmed
- 956 144 Button onClick
- 959 33 section
- 959 149 h3
- 965 5 WorkspaceShell onNavigate
- 984 36 UserButton
- 984 59 WorkspaceDeviceTools
- 985 25 SkeletonPage
- 985 92 WorkspacePanes onBack
- 989 9 h1
- 991 104 h1
- 993 122 Button onClick
- 994 43 nav
- 995 9 Link href
- 996 9 Link href
- 999 27 p
- 1000 119 p
- 1001 62 p
- 1002 18 p
- 1003 155 p
- 1004 38 a href
- 1005 22 section
- 1007 9 h2
- 1009 9 Button onClick
- 1011 27 section
- 1016 17 Input onChange
- 1019 17 Button onClick
- 1022 60 Button onClick
- 1025 15 Button onClick
- 1028 13 Button onClick
- 1030 101 PlayerMemberLookup onFailure
- 1032 27 p
- 1033 51 p
- 1036 21 p
- 1037 38 p
- 1038 72 p
- 1047 11 table
- 1047 587 Button onClick
- 1052 81 Button onClick
- 1052 313 Button onClick

### apps/web/src/components/plan-change-acceptance.tsx

- 41 5 section
- 44 9 h3
- 61 11 input onChange
- 67 9 Button onClick
- 70 9 Button onClick

### apps/web/src/components/platform-academy-billing-settings.tsx

- 250 10 section
- 253 7 h2
- 255 17 p
- 256 15 div
- 258 7 Button onClick
- 262 7 form onSubmit
- 263 51 Input onChange
- 265 66 Input onChange
- 268 44 input onChange
- 271 25 div
- 277 13 Button onClick
- 278 13 Button onClick
- 285 9 Button
- 291 7 section
- 292 9 h3
- 305 7 section
- 306 9 h3
- 308 13 p
- 313 11 Button onClick
- 315 61 div
- 320 13 Button onClick
- 321 13 Button onClick
- 330 7 section
- 332 11 h3
- 333 11 Button onClick
- 339 30 p
- 340 28 p
- 344 44 article
- 355 5 details onToggle
- 356 7 summary
- 358 11 p
- 360 13 p
- 363 15 h3
- 374 13 form onSubmit
- 378 19 input onChange
- 384 15 Button
- 390 15 h3
- 391 39 p
- 402 23 Button onClick

### apps/web/src/components/platform-commerce-workspace.tsx

- 99 7 WorkspaceShell
- 111 18 UserButton
- 114 11 SkeletonPage
- 118 15 p
- 120 17 Link href
- 134 10 Commerce
- 614 7 Select onChange
- 615 9 option
- 616 40 option
- 623 7 Select onChange
- 624 40 option
- 655 37 PlatformOwnerCommercialOverview onQueryChange onStatusFilterChange onQueueFilterChange onAcademyOpen
- 685 13 p
- 687 7 Button onClick
- 701 17 CommercialAuditDisclosure
- 721 10 WorkspaceShell onNavigate
- 728 66 UserButton
- 735 11 h1
- 742 13 p
- 758 28 span
- 759 61 a href
- 764 11 a href
- 765 11 a href onClick
- 781 9 nav
- 782 11 Link href
- 785 11 Link href
- 788 11 Link href
- 793 36 WorkspacePanes onBack
- 807 29 p
- 808 19 div
- 812 15 Link href
- 813 27 Button onClick
- 815 21 section
- 815 233 Button onClick
- 816 28 SkeletonPage
- 818 46 section
- 819 11 h2
- 821 81 div
- 827 30 Button onClick
- 831 9 div
- 838 13 button onClick
- 850 27 p
- 851 17 div
- 858 44 Link href
- 860 44 Button onClick
- 865 19 section
- 865 231 Button onClick
- 866 26 SkeletonPage
- 868 166 section
- 869 11 h2
- 876 11 section
- 878 15 h2
- 892 30 a href
- 894 36 a href onClick
- 900 11 aside
- 901 13 h2
- 913 44 a href
- 914 15 a href
- 915 15 a href
- 916 51 a href
- 919 11 section
- 920 13 h2
- 926 11 section
- 927 13 h2
- 941 67 section
- 942 13 h2
- 944 13 a href
- 946 68 section
- 947 13 h2
- 951 104 PlatformCommercialCatalog onKindChange
- 958 65 section
- 958 129 h2
- 960 35 Button onClick
- 963 15 Button onClick
- 966 24 section
- 969 17 h2
- 976 59 Input onChange
- 977 61 Input onChange
- 978 61 Input onChange
- 980 19 Button onClick
- 992 36 article
- 995 23 h3
- 1007 48 PlatformDemoPreview
- 1009 105 Button onClick
- 1010 21 PlatformDemoLifecycleActions
- 1013 23 Button onClick
- 1024 21 DemoConversionFlow onConverted
- 1038 48 section
- 1038 127 h2
- 1039 55 Select onChange
- 1040 15 option
- 1041 42 option
- 1043 65 Input onChange
- 1044 13 Button onClick
- 1049 24 section
- 1050 11 h2
- 1070 19 a href onClick
- 1082 75 Button onClick
- 1088 131 PlatformPrepaidBilling
- 1090 38 a href
- 1093 11 details
- 1094 13 summary
- 1102 69 PlatformAcademyBillingSettings
- 1104 106 PlatformReceivables
- 1106 31 CapacityException
- 1108 101 section
- 1110 13 h2
- 1124 78 Input onChange
- 1125 57 Input onChange
- 1127 17 Button onClick
- 1132 13 Button onClick
- 1136 11 h3
- 1139 45 Select onChange
- 1140 15 option
- 1141 55 option
- 1143 46 Input onChange
- 1144 59 Input onChange
- 1145 13 Button onClick
- 1149 11 h3
- 1150 327 Button onClick
- 1152 41 Select onChange
- 1152 142 option
- 1152 215 option
- 1152 285 option
- 1153 42 Input onChange
- 1154 96 Input onChange
- 1155 13 Button onClick
- 1160 121 section
- 1162 13 h2
- 1179 15 p
- 1180 44 section
- 1180 107 h3
- 1182 59 Input onChange
- 1183 13 Button onClick
- 1186 130 section
- 1188 13 h2
- 1191 40 article
- 1208 67 Select onChange
- 1209 15 option
- 1210 87 option
- 1212 46 Select onChange
- 1213 15 option
- 1213 70 option
- 1216 15 p
- 1228 57 Input onChange
- 1229 20 input onChange
- 1239 13 Button onClick
- 1245 95 section
- 1246 11 h2
- 1248 48 article
- 1252 15 Button onClick
- 1253 15 Button onClick
- 1257 53 Select onChange
- 1258 15 option
- 1259 42 option
- 1261 59 Input onChange
- 1262 13 Button onClick
- 1265 68 section
- 1266 11 h2
- 1269 45 Input onChange
- 1270 59 Input onChange
- 1271 13 Button onClick
- 1275 92 details
- 1276 11 summary
- 1279 46 table

### apps/web/src/components/platform-commercial-catalog.tsx

- 166 10 section
- 169 11 h2
- 173 11 div
- 174 13 Button onClick
- 178 13 Button onClick
- 183 11 Button onClick
- 189 5 dialog onCancel
- 191 15 form onSubmit
- 206 11 h2
- 208 9 Button onClick
- 210 7 p
- 212 53 Input onChange
- 214 37 Input onChange
- 215 53 Input onChange
- 217 55 Input onChange
- 220 53 Input onChange
- 222 69 Input onChange
- 224 53 Input onChange
- 227 51 Input onChange
- 230 52 Input onChange
- 235 54 Select onChange
- 236 13 option
- 237 13 option
- 238 13 option
- 240 78 Input onChange
- 245 9 Button onClick
- 246 9 Button
- 257 9 Input onChange
- 262 9 Select onChange
- 263 11 option
- 264 11 option
- 265 11 option
- 266 11 option
- 277 62 Button onClick
- 290 7 table
- 291 9 thead
- 291 32 tr
- 292 11 th
- 293 11 th
- 294 11 th
- 295 11 th
- 296 11 th
- 298 9 tbody
- 298 58 tr
- 299 11 th
- 304 11 td
- 308 11 td
- 309 11 td
- 310 11 td
- 312 15 Button onClick
- 315 45 Button onClick
- 319 69 details
- 320 15 summary
- 321 15 CatalogProviderIdsForm
- 327 5 dialog onCancel
- 332 13 h2
- 334 11 Button onClick
- 336 45 section
- 337 11 h3
- 339 13 div
- 340 15 span
- 341 15 strong
- 342 15 strong
- 349 26 div
- 350 15 strong
- 351 15 span
- 352 15 span
- 370 11 Button onClick
- 371 11 Button onClick
- 398 10 form onSubmit
- 410 56 Input onChange
- 413 52 Input onChange
- 416 7 Button

### apps/web/src/components/platform-demo-lifecycle-actions.tsx

- 49 36 Button onClick
- 53 27 Button onClick
- 56 9 Button onClick

### apps/web/src/components/platform-demo-preview.tsx

- 20 10 ScopedDemoPreview
- 52 5 Button onClick
- 53 14 section
- 58 11 h3
- 61 11 Button onClick
- 65 11 Button onClick
- 68 37 p
- 69 35 div
- 69 173 Button onClick
- 71 9 h4
- 78 9 details
- 79 11 summary
- 84 9 details
- 85 11 summary
- 86 11 h4
- 88 11 h4
- 91 9 details
- 92 11 summary
- 102 9 details
- 103 11 summary
- 107 9 details
- 108 11 summary

### apps/web/src/components/platform-owner-commercial-overview.tsx

- 216 23 a href
- 220 15 span
- 222 17 span
- 222 43 Button onClick
- 228 7 section
- 230 11 h2
- 231 11 a href
- 236 13 Input onChange
- 241 13 Select onChange
- 243 15 option
- 244 15 option
- 245 15 option
- 246 15 option
- 247 15 option
- 248 15 option
- 252 9 p
- 260 15 Button onClick
- 261 62 table
- 273 21 a href onClick
- 294 7 section
- 296 11 h2
- 309 19 a href onClick
- 332 96 p
- 340 5 section
- 343 11 h2
- 349 9 a href
- 354 11 Input onChange
- 359 11 Select onChange
- 361 13 option
- 362 13 option
- 363 13 option
- 364 13 option
- 365 13 option
- 366 13 option
- 371 7 p
- 378 44 Button onClick
- 379 60 table
- 391 19 a href onClick
- 418 9 div
- 424 13 button onClick
- 438 9 a href
- 440 7 section
- 442 11 h2
- 449 15 a href onClick
- 468 7 section
- 470 11 h2
- 477 15 a href onClick
- 497 35 section
- 498 7 h2
- 499 7 CommercialFinance
- 501 39 CommercialAuditDisclosure
- 531 35 p
- 532 51 p
- 533 5 Button onClick
- 566 7 h3
- 586 10 details onToggle
- 589 5 summary
- 592 7 CommercialAudit
- 661 29 p
- 662 65 p
- 663 7 Button onClick
- 668 11 Select onChange
- 674 13 option
- 675 61 option
- 683 11 details
- 684 13 summary
- 690 17 Button onClick
- 697 28 a href
- 699 22 p
- 701 34 Button onClick
- 703 11 Button onClick

### apps/web/src/components/platform-prepaid-billing.tsx

- 52 45 table
- 114 10 form onSubmit
- 115 5 h4
- 116 49 Select onChange
- 118 7 option
- 119 28 option
- 121 56 Input onChange
- 123 54 Input onChange
- 125 47 Input onChange
- 127 90 Input onChange
- 129 48 Input onChange
- 132 45 p
- 135 5 Button
- 189 10 article
- 192 9 h4
- 203 7 span
- 213 9 Button onClick
- 218 55 Button onClick
- 221 15 p
- 224 7 Button onClick
- 227 51 Input onChange
- 229 14 input onChange
- 232 9 Button onClick
- 234 9 Button onClick
- 295 21 section
- 295 61 h2
- 296 5 p
- 310 10 section
- 314 9 h2
- 328 75 Button onClick
- 331 54 Select onChange
- 333 9 option
- 334 38 option
- 337 26 p
- 339 9 h3
- 342 9 Lines
- 345 9 Button onClick
- 351 99 Select onChange
- 357 7 option
- 358 34 option
- 360 5 PrepaidHistory onInvoice
- 364 11 h3
- 371 25 Button onClick
- 393 7 details
- 393 16 summary
- 393 72 Lines
- 394 7 PrepaidDocuments
- 396 33 ClaimReview
- 399 9 ClaimForm
- 401 36 section
- 403 9 h3
- 411 42 table
- 418 18 PrepaidHistory onInvoice

### apps/web/src/components/platform-prepaid-history.tsx

- 43 10 details onToggle
- 44 5 summary
- 47 20 p
- 48 36 div
- 50 9 Button onClick
- 66 11 Button onClick
- 71 9 Button onClick
- 73 9 Button onClick
- 120 5 Button onClick
- 121 17 Button onClick
- 123 16 span
- 124 15 span

### apps/web/src/components/platform-receivables.tsx

- 134 5 details onToggle
- 135 7 summary
- 137 11 p
- 141 13 p
- 143 5 details onToggle
- 144 7 summary
- 146 11 p
- 148 13 CreditsAndRefunds onUpdated
- 150 13 p
- 152 17 details onToggle
- 153 7 summary
- 155 11 p
- 157 13 RetentionLifecycle onUpdated
- 159 13 p
- 203 5 section
- 204 7 h3
- 227 5 form onSubmit
- 238 7 h3
- 240 52 Select onChange
- 242 41 option
- 244 55 Input onChange
- 247 11 Button
- 309 5 section
- 310 7 h3
- 318 13 Button onClick
- 332 5 form onSubmit
- 349 7 h3
- 350 64 Input onChange
- 352 67 Input onChange
- 354 38 Input onChange
- 356 7 Button
- 361 5 form onSubmit
- 385 7 h3
- 386 53 Select onChange
- 388 9 option
- 389 9 option
- 390 9 option
- 393 68 Input onChange
- 395 70 Input onChange
- 397 38 Input onChange
- 399 54 Select onChange
- 401 9 option
- 402 9 option
- 403 9 option
- 405 58 Input onChange
- 407 37 Input onChange
- 409 7 Button
- 415 36 section
- 416 7 h3
- 444 10 details
- 445 5 summary
- 447 5 form onSubmit
- 454 39 Select onChange
- 455 73 option
- 457 61 Input onChange
- 459 73 Input onChange
- 461 63 Input onChange
- 463 7 Button

### apps/web/src/components/platform/AcademiesView.tsx

- 70 11 h1
- 76 11 Link href
- 80 7 section
- 82 11 div
- 84 15 button onClick
- 95 11 input onChange
- 109 13 table
- 130 21 tr onClick
- 153 25 PlatformQuotaBar
- 156 25 PlatformQuotaBar
- 164 23 td onClick
- 165 25 button onClick

### apps/web/src/components/platform/AcademyBillingView.tsx

- 252 11 button onClick
- 256 13 h1
- 267 11 select onChange
- 275 15 option
- 282 9 section
- 283 11 h2
- 291 13 button onClick
- 299 9 nav
- 301 13 button onClick
- 311 13 section
- 314 19 h2
- 322 21 select onChange
- 323 23 option
- 324 47 option
- 329 21 input onChange
- 331 19 button onClick
- 365 23 button onClick
- 370 23 button onClick
- 382 15 section
- 383 48 h2
- 394 23 select onChange
- 395 25 option
- 396 49 option
- 401 23 input onChange
- 403 21 button onClick
- 410 15 section
- 411 48 h2
- 422 23 input onChange
- 426 23 input onChange
- 428 21 button onClick
- 449 13 section
- 450 46 h2
- 468 23 select onChange
- 469 25 option
- 471 27 option
- 477 23 input onChange
- 481 23 input onChange
- 483 21 button onClick
- 506 13 section
- 509 19 h2
- 513 19 button onClick
- 522 21 select onChange
- 539 23 option
- 540 23 option
- 541 23 option
- 542 23 option
- 552 21 button onClick
- 592 27 button onClick
- 610 29 button onClick
- 623 11 section
- 626 17 h2
- 660 21 select onChange
- 661 23 option
- 662 47 option
- 667 21 select onChange
- 668 23 option
- 669 23 option
- 674 21 input onChange
- 677 21 input onChange
- 680 19 button onClick
- 701 13 section
- 702 46 h2
- 722 25 button onClick
- 753 21 input onChange
- 757 21 input onChange
- 761 21 input onChange
- 763 19 button onClick
- 783 21 select onChange
- 784 23 option
- 785 23 option
- 786 23 option
- 791 21 input onChange
- 795 21 select onChange
- 796 23 option
- 797 23 option
- 798 23 option
- 803 21 input onChange
- 807 21 input onChange
- 811 21 input onChange
- 813 19 button onClick
- 836 13 section
- 837 46 h2
- 845 21 button onClick
- 853 21 select onChange
- 854 23 option
- 855 23 option
- 860 21 input onChange
- 865 23 input onChange
- 868 19 button onClick
- 886 11 section
- 889 17 h2
- 912 25 PlatformQuotaBar
- 922 13 section
- 923 46 h2
- 928 21 select onChange
- 929 23 option
- 930 23 option
- 931 23 option
- 932 23 option
- 937 21 input onChange
- 941 21 input onChange
- 945 21 input onChange
- 947 19 button onClick
- 967 11 section
- 968 44 h2
- 973 19 input onChange
- 977 19 input onChange
- 979 17 button onClick
- 1003 11 section
- 1004 44 h2
- 1009 19 input onChange
- 1013 19 input onChange
- 1016 19 input onChange
- 1019 17 button onClick
- 1033 17 button onClick
- 1042 21 button onClick
- 1053 21 button onClick
- 1062 11 section
- 1064 15 h2
- 1065 15 button onClick
- 1090 19 select onChange
- 1091 21 option
- 1093 23 option
- 1099 19 input onChange
- 1101 17 button onClick
- 1138 7 PlatformDrawer onClose
- 1147 13 button onClick
- 1164 13 button onClick
- 1205 17 input onChange

### apps/web/src/components/platform/CatalogView.tsx

- 109 11 h1
- 115 11 div
- 116 13 button onClick
- 119 13 button onClick
- 123 11 button onClick
- 134 7 section
- 136 11 h2
- 147 13 table
- 177 25 button onClick
- 181 27 button onClick
- 191 27 button onClick
- 215 7 PlatformDrawer onClose
- 224 13 button onClick
- 225 13 button
- 232 11 form onSubmit
- 235 15 input onChange
- 239 15 input onChange
- 244 17 input onChange
- 248 17 input onChange
- 256 19 input onChange
- 260 19 input onChange
- 264 19 input onChange
- 268 19 input onChange
- 272 19 input onChange
- 279 19 select onChange
- 280 21 option
- 281 21 option
- 282 21 option
- 287 19 input onChange
- 296 7 PlatformDrawer onClose
- 305 13 button onClick
- 306 13 button onClick
- 351 7 PlatformDrawer onClose
- 360 13 button onClick
- 361 13 button onClick
- 384 13 input onChange
- 388 13 input onChange

### apps/web/src/components/platform/DemosAuditView.tsx

- 72 11 h1
- 80 9 section
- 83 15 h2
- 93 17 input onChange
- 97 17 input onChange
- 101 17 input onChange
- 103 15 button onClick
- 146 25 button onClick
- 151 25 button onClick
- 156 25 button onClick
- 161 25 button onClick
- 166 25 button onClick
- 171 25 button onClick
- 183 23 DemoConversionFlow onConverted
- 196 9 section
- 199 15 h2
- 202 13 select onChange
- 209 15 option
- 211 17 option
- 234 7 PlatformDrawer onClose
- 248 29 button onClick

### apps/web/src/components/platform/FinanceView.tsx

- 21 11 h1
- 29 35 div
- 33 9 div
- 35 11 button onClick
- 68 11 section
- 71 17 h2

### apps/web/src/components/platform/OverviewView.tsx

- 104 11 h1
- 110 11 Link href
- 111 11 button onClick
- 117 7 PlatformHeroStrip
- 165 9 div
- 167 11 button onClick
- 189 9 section
- 192 15 h2
- 195 13 button onClick
- 199 13 input onChange
- 207 13 select onChange
- 208 15 option
- 209 15 option
- 210 15 option
- 211 15 option
- 212 15 option
- 213 15 option
- 214 15 option
- 226 15 table
- 246 23 tr onClick
- 270 27 PlatformQuotaBar
- 291 9 section
- 294 15 h2
- 297 13 button onClick
- 309 19 button onClick

### apps/web/src/components/platform/PaymentReviewView.tsx

- 32 11 h1
- 38 11 div
- 39 13 button onClick
- 42 13 button onClick
- 45 13 button onClick
- 49 11 button onClick
- 55 11 section
- 58 17 h2
- 76 21 button onClick
- 87 11 section
- 90 17 h2
- 107 21 button onClick

### apps/web/src/components/platform/PlatformAdmissionApp.tsx

- 48 10 AdmissionSession
- 205 11 h1
- 211 11 button onClick
- 214 11 button onClick
- 226 9 div
- 233 11 button onClick
- 240 66 p
- 244 9 div
- 246 11 button onClick
- 275 9 SkeletonPage
- 277 9 section
- 280 15 h2
- 286 13 div
- 293 17 button onClick
- 298 13 input onChange
- 312 15 table
- 323 21 tr onClick
- 361 15 button onClick
- 370 7 PlatformDrawer onClose
- 378 11 Link href
- 419 17 button onClick
- 423 19 button onClick
- 428 19 button onClick
- 446 19 button onClick
- 449 19 button onClick
- 460 7 PlatformDrawer onClose
- 470 15 button onClick
- 471 15 button
- 475 15 button onClick
- 476 15 button onClick
- 484 11 form onSubmit
- 487 15 input onChange
- 491 15 input onChange

### apps/web/src/components/platform/PlatformApexShell.tsx

- 168 9 a href onClick
- 191 7 Link href onClick
- 211 7 aside
- 218 11 button onClick
- 238 11 Link href
- 243 9 nav
- 260 13 button onClick
- 263 13 a href
- 279 13 button onClick
- 282 13 a href
- 293 7 nav
- 297 13 Link href onClick
- 318 9 button onClick
- 325 9 div onClick
- 329 15 button onClick
- 332 13 Link href onClick

### apps/web/src/components/platform/PlatformDrawer.tsx

- 56 7 div onClick
- 57 7 aside
- 61 13 h2
- 64 11 button onClick

### apps/web/src/components/platform/PlatformHeroStrip.tsx

- 67 11 a href

### apps/web/src/components/platform/PlatformPortalApp.tsx

- 67 7 SkeletonPage
- 71 11 p
- 72 16 Link href
- 78 10 SignedInPlatformPortal
- 330 11 div
- 337 13 button onClick
- 346 15 p
- 352 11 div
- 354 13 button onClick
- 359 11 SkeletonPage
- 363 11 AcademyBillingView onTabChange onSelectAcademy onBack onCommand
- 386 11 OverviewView onRetryFinance onQueryChange onStatusFilterChange onInspectAcademy onOpenBilling onNavigate
- 409 11 AcademiesView onQueryChange onStatusFilterChange onInspectAcademy onOpenBilling
- 428 11 PaymentReviewView onQueueFilterChange onOpenBilling onBackOverview
- 441 11 FinanceView onRetry
- 452 11 CatalogView onRun
- 465 11 DemosAuditView onCommand onConverted
- 480 7 PlatformDrawer onClose
- 491 11 button onClick
- 545 23 PlatformQuotaBar

### apps/web/src/components/player-lifecycle.tsx

- 112 12 section
- 114 29 p
- 115 21 p
- 116 20 Button onClick
- 120 43 Button onClick
- 126 17 Button onClick
- 127 17 Button onClick
- 129 15 Button onClick

### apps/web/src/components/player-name-correction.tsx

- 159 12 section
- 161 18 p
- 162 18 Button onClick
- 165 26 form onSubmit
- 167 17 Input onChange
- 170 17 Input onChange
- 172 31 Button onClick
- 174 27 Button
- 176 39 Button onClick
- 197 31 Button onClick
- 201 25 input onChange
- 204 21 Button onClick
- 211 13 Button onClick

### apps/web/src/components/player-private-details.tsx

- 202 12 section
- 204 52 p
- 205 46 p
- 206 30 p
- 207 28 Button onClick
- 208 34 Button onClick
- 209 23 form onSubmit
- 216 37 Button onClick
- 221 42 Input onChange
- 226 49 p
- 227 38 Button onClick
- 238 25 Button
- 240 41 section
- 242 21 h3
- 243 31 Button onClick
- 250 29 Input onChange
- 252 64 p
- 254 33 Button onClick
- 255 49 Button onClick
- 259 17 Button onClick
- 294 12 details
- 295 9 summary
- 296 9 form onSubmit
- 298 13 select onChange
- 299 17 option
- 300 17 option
- 303 13 Input onChange
- 305 13 Button
- 306 38 p
- 307 37 p

### apps/web/src/components/prepared-register-panel.tsx

- 355 31 p
- 357 17 section
- 358 153 h2
- 359 21 p
- 360 24 p
- 360 112 p
- 361 62 p
- 365 48 a href
- 368 57 input onChange
- 370 43 Button onClick
- 373 11 Button onClick
- 374 24 Button onClick
- 375 42 a href
- 378 15 div
- 383 60 Button onClick
- 388 14 h3
- 389 41 p
- 389 188 div
- 389 713 Input onChange
- 389 820 Select onChange
- 389 936 option
- 389 997 option
- 389 1044 option
- 389 1104 option
- 392 34 p
- 396 134 Button onClick
- 397 11 div
- 398 13 Button onClick
- 404 46 Button onClick
- 406 19 Button onClick
- 407 210 Button onClick
- 410 5 dialog onCancel onKeyDown
- 411 7 h3
- 414 7 Button onClick
- 415 7 Button onClick
- 449 17 section
- 449 67 h2
- 452 37 Button onClick
- 460 44 WorkspaceShell onNavigate
- 463 47 span
- 465 21 SkeletonPage
- 465 114 WorkspacePanes onBack
- 468 9 a href onClick
- 469 9 a href onClick
- 472 41 h1
- 473 26 nav
- 474 9 a href onClick
- 475 9 a href onClick
- 476 9 a href onClick
- 477 9 a href onClick

### apps/web/src/components/prepared-register-session.tsx

- 87 12 RegisterSessionContext
- 88 19 ClerkProvider
- 88 50 Session

### apps/web/src/components/prepared-register-startup.tsx

- 52 7 h1
- 54 61 p
- 58 7 PreparedRegisterPanel
- 60 40 p
- 62 36 a href

### apps/web/src/components/prepared-workspace-startup.tsx

- 49 10 ToastProvider
- 49 41 PreparedWorkspaceView
- 94 27 WorkspaceLaunch
- 98 7 p
- 104 7 h1
- 107 7 p
- 109 25 a href
- 114 52 PreparedRegisterSession
- 115 60 PreparedRegisterPanel
- 118 53 div
- 121 7 button onClick
- 122 7 button onClick
- 127 29 PeopleJourney
- 128 7 ExperienceJourney

### apps/web/src/components/program-planning-workspace.tsx

- 39 7 WorkspaceShell
- 48 18 UserButton
- 50 9 SkeletonPage
- 57 7 WorkspaceShell
- 66 18 UserButton
- 68 9 section
- 69 11 p
- 71 13 Link href
- 81 5 ProgramPlanningJourney
- 410 40 Input onChange
- 412 9 Button onClick
- 415 11 Button onClick
- 420 11 Button onClick
- 423 11 Button onClick
- 473 5 section
- 474 7 h3
- 476 7 Input onChange onKeyDown
- 485 9 Button onClick
- 488 9 p
- 493 29 Button onClick
- 497 9 Button onClick
- 545 5 section
- 547 9 p
- 557 11 p
- 559 13 Button onClick
- 567 11 h3
- 568 11 Button onClick
- 576 15 h3
- 580 50 Input onChange
- 581 49 Input onChange
- 586 19 input onChange
- 595 15 input onChange
- 599 15 details
- 600 17 summary
- 602 19 input onChange
- 622 13 Button onClick
- 642 11 Button onClick
- 650 15 h3
- 692 15 p
- 695 11 details
- 696 13 summary
- 697 13 table
- 706 23 Link onClick href
- 713 15 Button onClick
- 714 28 Button onClick
- 719 15 details
- 720 17 summary
- 721 17 h3
- 724 19 Select onChange
- 725 54 option
- 731 21 input onChange
- 736 19 Button onClick
- 737 40 Button onClick
- 741 31 Button onClick
- 743 17 Button onClick
- 753 23 p
- 754 23 Button onClick
- 757 21 Button onClick
- 766 21 input onChange
- 769 19 Button onClick
- 775 17 Button onClick
- 796 13 Button onClick
- 808 5 WorkspaceShell onNavigate
- 817 16 UserButton
- 821 9 SkeletonPage
- 824 11 WorkspacePanes onBack
- 843 15 h1
- 846 15 p
- 850 19 section
- 852 23 h2
- 870 19 section
- 872 23 Button onClick
- 875 23 Button onClick
- 879 35 p
- 883 27 Button onClick
- 890 23 Button onClick
- 897 22 Link onClick href

### apps/web/src/components/program-workspace.tsx

- 56 7 WorkspaceShell
- 65 18 UserButton
- 67 9 SkeletonPage
- 74 7 WorkspaceShell
- 83 18 UserButton
- 85 9 section
- 86 11 p
- 88 13 Link href
- 98 5 ProgramJourney
- 720 5 p
- 722 5 table
- 734 19 Link onClick href
- 747 15 details
- 748 17 summary
- 770 9 Button onClick
- 771 9 Button onClick
- 780 9 Button onClick
- 781 9 Button onClick
- 786 32 p
- 788 45 Link onClick href
- 792 5 p
- 798 9 section
- 799 11 h2
- 801 11 Button onClick
- 805 9 section
- 807 11 h2
- 814 13 input onChange
- 817 11 Button onClick
- 823 9 section
- 825 11 h2
- 832 13 p
- 838 13 p
- 844 15 Button onClick
- 848 15 Button onClick
- 852 13 Button onClick
- 857 9 section
- 859 13 h2
- 865 15 Link onClick href
- 868 15 Link onClick href
- 878 9 section
- 879 11 h3
- 885 15 h3
- 888 15 p
- 900 5 WorkspaceShell onNavigate
- 909 16 UserButton
- 913 9 SkeletonPage
- 915 9 WorkspacePanes onBack
- 935 13 h1
- 939 15 Button onClick
- 944 11 nav
- 945 13 Link href onClick
- 948 13 Link href onClick
- 954 13 p
- 958 17 section
- 960 21 h2
- 961 21 Button onClick
- 978 19 div
- 979 21 Button onClick
- 982 21 Button onClick
- 987 21 section
- 989 23 Input onChange
- 991 25 Button onClick
- 992 25 Button onClick
- 993 25 Button onClick
- 1002 25 table
- 1013 35 Button onClick
- 1021 38 Button onClick
- 1032 25 table
- 1037 49 Button onClick
- 1046 34 Button onClick
- 1047 25 Button onClick
- 1054 17 section
- 1056 19 details
- 1057 21 summary
- 1061 19 form onSubmit
- 1066 27 Select onChange
- 1067 29 option
- 1068 56 option
- 1073 23 Input onChange
- 1077 27 Input onChange
- 1081 27 Input onChange
- 1089 31 input onChange
- 1103 23 h3
- 1110 31 Input onChange
- 1114 31 Input onChange
- 1121 25 Button
- 1122 25 Button onClick
- 1129 17 section
- 1131 19 h2
- 1137 23 h3
- 1140 25 p
- 1145 27 p
- 1146 27 Button onClick
- 1149 23 details
- 1150 25 summary
- 1153 23 details
- 1154 25 summary
- 1162 23 Button onClick
- 1165 23 Button onClick
- 1171 17 section
- 1172 19 h2
- 1180 17 section
- 1181 19 h2
- 1185 21 Button onClick

### apps/web/src/components/publication-workspace.tsx

- 140 7 WorkspaceShell
- 149 18 UserButton
- 151 9 SkeletonPage
- 158 7 WorkspaceShell
- 167 18 UserButton
- 169 9 section
- 170 11 p
- 172 13 Link href
- 183 5 OwnerPublication
- 185 5 TrainerSchedule
- 538 5 details
- 539 7 summary
- 540 7 table
- 552 19 details
- 553 21 summary
- 564 17 Link href onClick
- 571 9 Button onClick
- 572 22 Button onClick
- 604 19 p
- 605 19 Button onClick
- 608 17 Button onClick
- 616 17 input onChange
- 619 15 Button onClick
- 633 11 Button onClick
- 651 7 Button onClick
- 656 5 section
- 657 7 h3
- 659 7 Button onClick
- 662 5 section
- 664 9 h3
- 669 46 Input onChange
- 670 45 Input onChange
- 676 13 input onChange
- 686 7 Button onClick
- 691 5 section
- 692 7 p
- 693 7 Button onClick
- 697 7 section
- 699 11 h3
- 730 5 section
- 739 7 WorkspaceShell onNavigate
- 748 18 UserButton
- 753 11 SkeletonPage
- 755 11 WorkspacePanes onBack
- 769 90 p
- 775 15 h1
- 778 35 Link href onClick
- 779 19 Link href onClick
- 784 15 div
- 786 30 Button onClick
- 790 15 Button onClick
- 794 17 section
- 795 53 h2
- 800 21 Button onClick
- 801 21 Button onClick
- 804 17 section
- 807 23 p
- 808 23 Button onClick
- 811 21 table
- 825 33 Button onClick
- 828 33 a href onClick
- 837 36 Button onClick
- 838 35 Button onClick
- 841 17 section
- 842 19 h3
- 845 23 p
- 846 23 Button onClick
- 852 27 Button onClick
- 861 32 Button onClick
- 862 22 a onClick href
- 973 5 p
- 976 7 p
- 979 9 p
- 980 9 Button onClick
- 984 43 h3
- 987 9 h3
- 992 11 Button onClick
- 993 27 Button onClick
- 995 12 a onClick href
- 1007 5 WorkspaceShell onNavigate
- 1016 16 UserButton
- 1026 9 SkeletonPage
- 1028 9 WorkspacePanes onBack
- 1044 29 p
- 1049 60 h1
- 1052 15 p
- 1053 15 Button onClick
- 1056 13 section
- 1059 17 Button onClick
- 1062 17 Button onClick
- 1067 17 form onSubmit
- 1068 89 Input onChange
- 1069 19 Button
- 1074 19 p
- 1075 19 Button onClick
- 1080 21 table
- 1087 31 Button onClick
- 1096 21 p
- 1098 33 Button onClick

### apps/web/src/components/qr-camera.tsx

- 135 12 section
- 135 439 Select onChange
- 135 522 option
- 135 615 option
- 135 748 p
- 135 1008 Button onClick

### apps/web/src/components/qr-print-card.tsx

- 63 12 section
- 63 69 h3
- 63 350 Button onClick
- 63 467 p
- 63 673 Button onClick
- 63 772 p
- 63 852 details
- 63 861 summary

### apps/web/src/components/qr-workspace.tsx

- 61 13 WorkspaceShell
- 70 26 UserButton
- 72 17 SkeletonPage
- 78 13 WorkspaceShell
- 87 26 UserButton
- 89 17 section
- 90 21 p
- 92 25 Link href
- 98 12 Journey
- 492 81 h3
- 492 350 Button onClick
- 492 630 p
- 492 839 p
- 492 984 p
- 492 1082 Button onClick
- 497 246 h3
- 497 595 QrPrintCard
- 497 1463 input onChange
- 497 1685 Button onClick
- 497 1810 Button onClick
- 497 1992 Button onClick
- 497 2214 Button onClick
- 497 2442 h3
- 497 3014 input onChange
- 497 3211 Button onClick
- 497 3346 Button onClick
- 497 3586 h3
- 497 4046 h3
- 497 4343 p
- 497 4549 p
- 497 5186 Button onClick
- 497 5361 Button onClick
- 497 5889 Button onClick
- 497 6100 form onSubmit
- 497 6223 input onChange
- 497 6495 Button
- 497 6909 a onClick href
- 503 9 nav
- 504 23 Link href onClick
- 505 13 Link href onClick
- 506 13 Link href onClick
- 507 13 Link href onClick
- 510 42 WorkspaceShell onNavigate
- 510 463 UserButton
- 510 521 SkeletonPage
- 510 671 h1
- 510 720 p
- 510 1040 Button onClick
- 510 1142 WorkspacePanes onBack
- 510 1549 QrCamera onCode onStop
- 534 310 Button onClick
- 534 433 section
- 534 887 a onClick href
- 534 1023 section
- 534 1263 input onChange
- 546 143 Select onChange
- 558 20 option
- 558 133 option
- 558 306 input onChange
- 558 663 input onChange
- 558 1151 Button onClick
- 558 1535 Select onChange
- 558 1703 option
- 558 1824 option
- 558 2342 input onChange
- 558 3013 a href onClick
- 558 3184 Button onClick
- 559 57 TrainerArrivalPanel onBlocked
- 564 42 Button onClick
- 574 68 Button onClick

### apps/web/src/components/register-account-boundary.tsx

- 74 7 h1
- 78 9 p
- 80 9 Button onClick
- 87 9 p
- 90 10 RegisterAccountContext

### apps/web/src/components/register-account-context.tsx

- 20 10 details
- 21 5 summary
- 23 7 Button onClick
- 24 7 Button onClick

### apps/web/src/components/schedule-briefing.tsx

- 57 10 section
- 60 7 h3
- 81 24 button onClick
- 84 24 button onClick

### apps/web/src/components/schedule-views.tsx

- 61 14 button onClick
- 100 11 button onClick
- 106 14 section
- 107 17 h3
- 111 34 h4
- 182 10 details onToggle onBlur onKeyDown
- 186 5 summary
- 191 7 button onClick
- 192 7 button onClick
- 193 19 p

### apps/web/src/components/session-change-workspace.tsx

- 40 7 WorkspaceShell
- 49 18 UserButton
- 51 9 SkeletonPage
- 58 7 WorkspaceShell
- 67 18 UserButton
- 69 9 section
- 70 11 p
- 72 13 Link href
- 82 5 ChangeJourney
- 371 9 p
- 376 9 p
- 381 9 p
- 389 5 section
- 395 15 h2
- 405 13 Button onClick
- 408 13 Button onClick
- 416 15 a onClick href
- 425 11 h2
- 427 11 Button onClick
- 431 11 Button onClick
- 434 9 form onSubmit
- 435 11 h2
- 439 57 Input onChange
- 440 56 Input onChange
- 441 78 Input onChange
- 444 42 Input onChange
- 451 15 Button
- 452 15 Button onClick
- 458 11 h2
- 460 62 h3
- 461 62 h3
- 469 13 input onChange
- 473 13 Button onClick
- 476 13 Button onClick
- 481 11 h2
- 483 13 article
- 484 15 h3
- 496 13 Button onClick
- 497 27 Button onClick
- 505 5 WorkspaceShell onNavigate
- 514 16 UserButton
- 518 9 SkeletonPage
- 520 9 WorkspacePanes onBack
- 544 13 h1
- 547 13 p
- 549 13 section
- 552 19 h2
- 568 17 a onClick href
- 575 15 Button onClick

### apps/web/src/components/support-workspace.tsx

- 49 10 SupportThread
- 404 11 div
- 408 17 Button onClick
- 409 17 Button onClick
- 410 45 Button onClick
- 416 23 div
- 418 11 Button onClick
- 421 18 section
- 426 21 h2
- 428 19 div
- 430 66 Skeleton
- 430 102 Skeleton
- 434 25 article
- 443 23 textarea onChange
- 449 23 Button onClick
- 453 27 Button onClick
- 454 27 Button onClick
- 464 5 WorkspaceShell onNavigate
- 474 16 UserButton
- 476 7 WorkspacePanes onBack
- 478 9 section
- 482 15 h1
- 488 13 Button onClick
- 495 15 p
- 496 15 SkeletonPage
- 500 15 section
- 501 15 h2
- 504 17 Input onChange
- 508 17 textarea onChange
- 511 17 Button onClick
- 514 40 Button onClick
- 521 13 section
- 522 15 h2
- 529 23 button onClick
- 544 11 Link href onClick

### apps/web/src/components/theme-toggle.tsx

- 30 5 Button onClick

### apps/web/src/components/timezone-select.tsx

- 18 5 Input onChange
- 22 5 Select onChange
- 24 7 option
- 25 28 option
- 27 30 p

### apps/web/src/components/trainer-arrival-panel.tsx

- 163 10 section
- 167 9 h2
- 169 19 Button onClick
- 171 17 p
- 172 16 p
- 173 50 Button onClick
- 177 52 Input onChange
- 178 9 Button onClick
- 181 34 Button onClick
- 182 13 Button onClick
- 186 7 details
- 186 44 summary
- 187 40 Select onChange
- 188 11 option
- 188 103 option
- 192 13 Button onClick
- 196 30 Button onClick
- 198 22 QrPrintCard
- 199 57 Select onChange
- 200 13 option
- 201 33 option
- 203 67 Input onChange
- 204 11 Button onClick
- 209 50 Select onChange
- 210 11 option
- 211 41 option
- 215 13 Select onChange
- 217 15 option
- 218 44 option
- 220 86 Input onChange
- 221 11 Button onClick

### apps/web/src/components/trainer-compensation-workspace.tsx

- 84 7 WorkspaceShell
- 93 18 UserButton
- 96 11 SkeletonPage
- 100 15 p
- 102 17 Link href
- 110 10 Compensation
- 316 10 WorkspaceShell
- 319 110 UserButton
- 322 9 nav
- 323 11 Link href
- 326 11 Link href
- 329 11 Link href
- 339 11 h1
- 344 20 nav
- 350 42 Link href
- 355 27 p
- 356 17 div
- 359 44 Link href
- 361 44 Button onClick
- 364 19 section
- 367 11 Button onClick
- 371 9 SkeletonPage
- 374 7 section
- 377 84 Input onChange
- 380 107 Input onChange
- 385 98 Select onChange
- 385 289 option
- 385 380 option
- 391 11 section
- 392 13 h2
- 395 22 article
- 396 17 h3
- 397 81 Button onClick
- 401 106 Select onChange
- 401 273 option
- 401 328 option
- 402 136 Select onChange
- 402 277 option
- 402 370 option
- 404 19 Button onClick
- 408 63 Button onClick
- 410 21 section
- 411 13 h2
- 418 95 Input onChange
- 419 93 Select onChange
- 420 15 option
- 420 78 option
- 421 15 option
- 423 118 Input onChange
- 425 101 Input onChange
- 426 110 Select onChange
- 427 17 option
- 427 64 option
- 430 103 Select onChange
- 431 15 option
- 432 15 option
- 432 62 option
- 434 120 Input onChange
- 436 15 Button onClick
- 446 65 section
- 447 11 h2
- 449 45 Link href
- 453 17 section
- 458 17 h2
- 461 45 Button onClick
- 477 29 p
- 478 25 p
- 481 85 Button onClick
- 484 11 div
- 485 13 table
- 489 21 Button onClick
- 500 53 section
- 501 101 Input onChange
- 503 15 Button onClick
- 507 13 section
- 508 15 h3
- 509 101 Select onChange
- 509 204 option
- 509 291 option
- 510 118 Input onChange
- 511 104 Input onChange
- 512 59 Button onClick
- 513 135 Select onChange
- 513 225 option
- 513 360 option
- 515 19 Button onClick
- 519 45 section
- 520 15 h3
- 521 100 Input onChange
- 522 100 Select onChange
- 522 203 option
- 522 253 option
- 523 98 Input onChange
- 524 103 Input onChange
- 525 57 input onChange
- 526 47 p
- 528 17 Button onClick
- 533 22 section
- 534 11 h2
- 537 100 Select onChange
- 538 17 option
- 539 92 option
- 541 115 Input onChange
- 543 17 Button onClick
- 548 15 Button onClick
- 552 22 section
- 558 19 h2
- 561 17 Button onClick
- 572 13 div
- 573 15 table
- 583 17 div
- 584 13 h2

### apps/web/src/components/trainer-workspace.tsx

- 76 20 PublicWorkspace
- 76 117 p
- 78 20 PublicWorkspace
- 78 117 SkeletonPage
- 78 271 Button onClick
- 80 20 PublicWorkspace
- 80 117 section
- 80 248 h1
- 80 528 SignInButton
- 80 599 Button
- 80 661 SignUpButton
- 80 732 Button
- 85 16 WorkspaceShell
- 85 446 UserButton
- 86 34 SkeletonPage
- 86 126 section
- 86 197 p
- 86 315 Link href
- 89 12 TrainerJourney
- 363 86 section
- 363 218 h2
- 363 459 form onSubmit
- 364 57 Input onChange
- 365 75 Input onChange
- 366 34 input onChange
- 366 441 Button
- 367 69 section
- 367 201 h3
- 371 65 p
- 374 13 section
- 374 143 h2
- 374 214 Button onClick
- 377 32 section
- 377 160 h2
- 377 568 form onSubmit
- 377 817 Input onChange
- 377 946 Button
- 379 37 section
- 379 170 h2
- 379 883 Button onClick
- 379 1225 Button onClick
- 383 12 WorkspaceShell onNavigate
- 383 369 UserButton
- 384 2 WorkspacePanes onBack
- 385 338 h1
- 385 632 Button onClick
- 385 1208 Button onClick
- 385 1457 p
- 385 1567 SkeletonPage
- 385 1734 section
- 385 1864 h2
- 385 1986 Link href
- 385 2123 Button onClick
- 386 84 section
- 386 215 h2
- 386 365 Link href
- 386 558 Link href
- 386 756 Link href
- 386 959 Link href
- 386 1176 Link href
- 387 82 p
- 391 2 AppointmentDirectory onFilter
- 394 13 Button onClick
- 397 10 Button onClick
- 402 10 Button onClick
- 403 10 Button onClick
- 404 10 Button onClick

### apps/web/src/components/ui/apex-primitives.tsx

- 32 5 section
- 61 5 BentoCard
- 99 9 Heading
- 154 5 div
- 166 13 button onClick
- 195 7 table
- 265 5 div onClick
- 273 7 div
- 281 11 button onClick
- 304 9 h2

### apps/web/src/components/ui/confirm-dialog.tsx

- 150 5 ConfirmDialogContext
- 152 7 dialog onCancel onClick
- 170 13 h2
- 179 15 Button onClick
- 186 15 Button onClick

### apps/web/src/components/ui/controls.tsx

- 26 5 button
- 36 10 input
- 40 10 select

### apps/web/src/components/ui/drawer.tsx

- 80 5 dialog onCancel onClick
- 100 15 h2
- 107 13 Button onClick

### apps/web/src/components/ui/skeleton.tsx

- 82 13 Skeleton
- 83 13 Skeleton
- 84 13 Skeleton
- 87 13 Skeleton
- 88 13 Skeleton
- 95 15 Skeleton
- 96 15 Skeleton
- 97 15 Skeleton
- 101 17 Skeleton
- 102 17 Skeleton
- 103 17 Skeleton
- 104 17 Skeleton
- 107 17 Skeleton
- 108 17 Skeleton
- 109 17 Skeleton
- 118 15 Skeleton
- 119 15 Skeleton
- 120 15 Skeleton
- 125 19 Skeleton
- 126 19 Skeleton
- 127 19 Skeleton
- 137 15 Skeleton
- 138 15 Skeleton
- 143 19 Skeleton
- 145 21 Skeleton
- 146 21 Skeleton
- 148 19 Skeleton
- 158 15 Skeleton
- 159 15 Skeleton
- 160 15 Skeleton
- 163 15 Skeleton
- 165 17 Skeleton
- 174 15 Skeleton
- 175 15 Skeleton
- 176 15 Skeleton
- 177 15 Skeleton
- 180 15 Skeleton
- 181 15 Skeleton
- 182 15 Skeleton

### apps/web/src/components/ui/toast.tsx

- 96 5 ToastContext
- 105 11 div
- 113 13 button onClick

### apps/web/src/components/workspace-chooser-app.tsx

- 111 11 button onClick
- 114 11 a href
- 117 11 UserButton
- 123 11 aside
- 126 15 h1
- 135 11 section
- 138 17 h2
- 141 15 button onClick
- 153 15 SkeletonPage
- 159 17 button onClick
- 182 21 Link href
- 230 25 Link href
- 242 15 button onClick
- 247 13 details
- 248 15 summary

### apps/web/src/components/workspace-launch.tsx

- 22 7 h1
- 23 7 p
- 26 9 a href

### apps/web/src/components/workspace-layout.tsx

- 38 9 LayoutContext

### apps/web/src/components/workspace-panes.tsx

- 153 11 section
- 156 17 h2
- 160 19 button onClick
- 163 19 button onClick
- 182 11 aside
- 190 17 h2
- 194 19 button onClick
- 197 19 button onClick
- 211 17 nav
- 215 23 button onClick
- 233 68 Button onClick
- 234 46 Button onClick
- 238 5 nav
- 239 152 button onClick
- 242 22 h2
- 243 60 section
- 244 16 div onScroll
- 246 7 Button onClick
- 247 9 WorkspacePanelIcon
- 251 80 dialog onCancel
- 254 10 div onKeyDown
- 256 5 WorkspaceSeparator onResize
- 257 75 Button onClick
- 258 7 WorkspacePanelIcon
- 260 5 aside
- 261 121 Button onClick
- 261 347 Button onClick
- 261 583 Button onClick
- 262 9 WorkspacePanelIcon

### apps/web/src/components/workspace-runtime.tsx

- 33 10 RuntimeContext
- 83 7 SubjectContext
- 84 9 RuntimeContext
- 87 15 section
- 88 17 h1
- 89 17 p
- 99 21 button onClick
- 107 21 Link href
- 122 7 SubjectContext
- 123 9 RuntimeContext
- 129 5 SubjectContext
- 130 7 ScopedRuntime

### apps/web/src/components/workspace-separator.tsx

- 23 10 div onKeyDown onDoubleClick onPointerDown onPointerMove onLostPointerCapture

### apps/web/src/components/workspace-shell-context.tsx

- 598 5 Link href onClick
- 609 5 Link onClick href
- 761 5 nav
- 770 11 Link href onClick
- 779 13 NavIcon href
- 785 9 button onClick
- 807 5 Link onClick href
- 821 5 ThemeToggle onToggle
- 830 5 details
- 831 7 summary
- 850 9 button onClick
- 865 9 button onClick
- 873 5 RegisterAccountControl
- 877 5 WorkspaceConnection
- 910 7 a href
- 919 13 button onClick
- 957 11 aside
- 960 15 button onClick
- 971 17 WorkspacePanelIcon
- 996 11 WorkspaceSeparator onResize
- 1009 15 ApexTabs onSelect onCloseTab
- 1016 15 ApexCommandSearch onNavigate
- 1023 15 button onClick
- 1041 9 dialog onClose onCancel
- 1053 13 h2
- 1054 13 button onClick
- 1060 23 section
- 1061 15 h3
- 1072 9 ApexAppearanceStudio onClose
- 1234 5 WorkspaceShellBridgeContext
- 1235 7 WorkspaceLayoutProvider
- 1236 9 WorkspaceShellFrame onNavigate

### apps/web/src/components/workspace-shell.tsx

- 107 12 PersistentShellRouteBridge
- 110 5 WorkspaceLayoutProvider
- 111 7 WorkspaceShellFrame
- 126 5 WorkspaceShell
- 139 7 section

### apps/web/src/lib/platform-prepaid-document.tsx

- 63 5 View
- 64 7 Text
- 64 48 Text
- 68 25 Document
- 69 5 Page
- 70 7 Text
- 71 7 Text
- 84 7 View
- 85 9 Text
- 92 7 Text
- 93 7 View
- 94 9 Text
- 95 9 Text
- 96 9 Text
- 98 26 View
- 100 9 View
- 101 11 Text
- 102 11 Text
- 104 9 Text
- 105 9 Text

### apps/web/src/lib/trainer-payslip.tsx

- 49 5 View
- 50 7 Text
- 51 15 Text
- 52 7 Text
- 55 25 Document
- 56 5 Page
- 57 7 Text
- 65 7 Text
- 68 7 Text
