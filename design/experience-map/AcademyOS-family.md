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
