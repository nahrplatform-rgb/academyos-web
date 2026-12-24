# AcademyOS experience handoff

Source HEAD 6e3ee70c1539971d86c445fa24fc801a0c3ba35e · working product SHA256 0569a05b42d0079936be238fafeec751565b69b1dddb9ed04c20237efe43a188
Review capture timestamp 2026-12-23T03:57:17.018Z. Capture inputs changed since then: 17. Treat prior captures as historical until freshness checks pass.
- apps/web/src/app/globals.css
- apps/web/src/components/attendance-workspace.tsx
- apps/web/src/components/experience-workspace.tsx
- apps/web/src/components/guardian-workspace.tsx
- apps/web/src/components/platform-commerce-workspace.tsx
- apps/web/src/components/schedule-briefing.tsx
- apps/web/src/components/ui/toast.tsx
- apps/web/src/components/workspace-panes.tsx
- apps/web/src/components/workspace-shell-context.tsx
- apps/web/src/lib/onboarding-gateway.ts
- apps/web/src/lib/owner-session-navigation.ts
- scripts/attendance/save_followup.mjs
- scripts/people/profile_continuity.mjs
- scripts/platform-commerce/test_prepaid_workspace.mjs
- scripts/working-day/owner_db.py
- scripts/working-day/owner_fixture.mjs
- scripts/workspace-layout/test_ui.mjs

Use screen IDs for coverage. Review real journeys in checkpoint order. Return the observed gap, target composition, interactions, role constraints, failure and return paths, and verification needed. Keep recommendations separate from observed facts. No authority to change permissions or approve release. This is a text inventory. Original HTML, screenshots, account data and runtime traces are excluded. Historical source links can differ from current routes. Source candidates do not prove visibility or execution. Register notes are scoped observations from earlier reviews.

50 page templates · 39 endpoints · 68 screen definitions · 30 action groups · 2666 JSX candidates. Pages and screens overlap.

The shared design system and real tasks govern. November and December examples are optional historical context. Use the live checkpoint for priority, beginning with the Academy Owner working day while open. Boundary examples and representative previews cannot certify a screen. Keep real role grants, authorized data and working flows. Exclude simulator links, placeholder records and implementation commentary from customer UI.

## Review queue · reassess historical findings

- S01 Sign in / sign up · open · representative preview · Inspect current journey
- S02 Invitation acceptance · open · representative preview · Inspect current journey
- S03 Academy and role chooser · open · representative preview · Inspect current journey
- S04 Profile and security · open · representative preview · Inspect current journey
- S05 Notification center · open · representative preview · Inspect current journey
- S06 Platform overview `/platform` · open · focused proposal · Review lead financial indicators and selected academy context against the original. Check return focus, active selection and lawful scope after opening billing.
- S07 Tenant detail · open · focused proposal · Inspect current journey
- S08 Catalog / plan versions · open · boundary only · Earlier catalog cards obscured comparison. Inspect the latest candidate for aligned prices, lifecycle summary, permitted actions, add-ons-only entry, filter and recovery.
- S09 Platform invoices / proof review · open · boundary only · Check financial summary and claim queue hierarchy against the original. Preserve real proof, decision outcomes and filtered return.
- S10 Operational jobs / audit · open · boundary only · Separate supported demos and audit from missing operational projections. Do not simulate provider health or jobs.
- S11 Owner workspace · open · focused proposal · Inspect current journey
- S12 Manager workspace · open · representative preview · Inspect current journey
- S13 Setup checklist · open · representative preview · The saved setup summary previously repeated long values in the progress row and branch/timezone field labels shared a line with controls. Current Node 24 replay separates step status, keeps values in the saved summary, and stacks fields. See docs/07-handoff/evidence/apex-phase11-s13-setup-2026-12-23/run-04/comparison.md. Full route/state/role, timezone boundary, hosted, device, screen-reader, human and Owner proof remain open.
- S14 Academy settings · open · representative preview · No general Academy settings route or settings mode exists in current source. The bounded initial setup actions do not authorize profile, locale, operating-rule or Manager-delegated settings. Keep S14 open and gated; see docs/07-handoff/evidence/apex-phase11-s14-settings-source-2026-12-23.json.
- S15 Branches and sports · open · representative preview · November shows illustrative branch rows and sports. Current source supports one initial branch/timezone plus enabled football/swimming in the Academy Owner setup path, not the requested multi-branch selected-resource directory or archive flow. Keep this open until accepted actions/data/permissions exist. See docs/07-handoff/evidence/apex-phase11-s15-branches-2026-12-23/run-01/comparison.md.
- S16 People directory · open · representative preview · Inspect current journey
- S17 Player profile · open · representative preview · Inspect current journey
- S18 Add/edit player · open · representative preview · Inspect current journey
- S19 Guardian relationship · open · representative preview · Inspect current journey
- S20 Staff directory/profile · open · representative preview · Inspect current journey
- S21 Roles and invitations · open · representative preview · Inspect current journey
- S22 Programs · open · representative preview · Inspect current journey
- S23 Calendar · open · focused proposal · Inspect current journey
- S24 Session detail · open · representative preview · Inspect current journey
- S25 Schedule/change review · open · representative preview · Inspect current journey
- S26 Roster editor · open · representative preview · Inspect current journey
- S27 Trainer Today · open · representative preview · Compared the selected Trainer session in the November 30 prototype with current Trainer Today and register return. The prototype has seven example sessions; the connected current fixture uses one assigned synthetic event. Keep event selection and exact return behavior; do not copy prototype data. The 23 Dec shared pane retest collapses the empty inspector only until a Trainer selects a session, then preserves the register action. See docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md and docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/current/receipt.json. Hosted identity, device and Owner evidence remain open.
- S28 Attendance capture · open · representative preview · The November 30 attendance details show an illustrative 28-capacity subset and prototype-only no-write commentary. The current product loads the authorized 18-player synthetic roster with real mark/review/save, pending recovery and correction. The comparison and 22-check EN/AR local production replay are in docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/comparison.md; no product behavior was changed in this evidence batch. Preserve the real roster and server guards. Hosted identity, full row variants, device and human acceptance remain open.
- S29 Corrections queue/detail · open · representative preview · Inspect current journey
- S30 Offline tray · open · representative preview · Inspect current journey
- S31 Evaluation draft/review · open · representative preview · Inspect current journey
- S32 Development history · open · representative preview · Inspect current journey
- S33 Private media library · open · representative preview · Inspect current journey
- S34 Inventory · open · representative preview · Inspect current journey
- S35 Support cases · open · representative preview · Inspect current journey
- S36 Fee plans and assignments · open · representative preview · Inspect current journey
- S37 Bill generation review · open · representative preview · Inspect current journey
- S38 Family account / bills · open · representative preview · Inspect current journey
- S39 Receipt entry / detail · open · representative preview · Inspect current journey
- S40 Correction / refund · open · representative preview · Inspect current journey
- S41 Finance reconciliation · open · representative preview · Inspect current journey
- S42 Trainer contract · prior verification, recheck candidate · representative preview · Inspect current journey
- S43 Compensation run · prior verification, recheck candidate · representative preview · Inspect current journey
- S44 Trainer statement · open · representative preview · Inspect current journey
- S45 Academy subscription · open · focused proposal · Inspect current journey
- S46 Guardian home · open · representative preview · The original Guardian home contains illustrative academy-wide progress/occupancy values; the current task is scoped to the active linked child and must not fabricate these summaries. The local synthetic current route shows the real child schedule and permitted recent attendance/published feedback. Empty desktop inspector and phone toggle are collapsed when no session is selected; selected desktop context and focused phone dialog still open and return focus. See docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/comparison.md and current/receipt.json. Upcoming/cancelled/moved, payer-grant, hosted/device/human, full route/permission and Owner acceptance remain open.
- S47 Player home · open · representative preview · Inspect current journey
- S48 Reports / export jobs · open · representative preview · Inspect current journey
- S49 Privacy and consent · open · representative preview · Inspect current journey
- S50 Help and operational status · open · representative preview · Inspect current journey
- S51 Services overview · open · boundary only · Inspect current journey
- S52 Service detail · open · boundary only · Inspect current journey
- S53 Health & quality · open · boundary only · Inspect current journey
- S54 Usage & limits · open · boundary only · Inspect current journey
- S55 Costs & plans · open · boundary only · Inspect current journey
- S56 Capability impact map · open · boundary only · Inspect current journey
- S57 Backups & recovery · open · boundary only · Inspect current journey
- S58 Incidents & changes · open · boundary only · Inspect current journey
- S59 Admission requests/review · open · representative preview · Inspect current journey
- S60 Academy directory · open · representative preview · Inspect current journey
- S61 Create academy/review · open · representative preview · Inspect current journey
- S62 Owner appointment and delivery status · open · representative preview · Inspect current journey
- S63 Identity recovery · open · representative preview · Inspect current journey
- S64 Membership/access state · open · representative preview · Inspect current journey
- S65 Communications compose/delivery · open · representative preview · Inspect current journey
- S66 People import preview/results · open · representative preview · Inspect current journey
- S67 Ownership/lifecycle review · open · representative preview · Inspect current journey
- S68 Native role concepts · open · representative preview · Inspect current journey
