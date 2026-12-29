# Phase 10 — Entry, portals and devices

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** Each person lands in a meaningful first task, understands their scope and can return or recover on the devices the app supports. Prove the real language and responsive transformations in each role. Keep new offline or native capabilities in their existing delivery sequence.

**Contracts.** D01/D02/D09/D19. IMP-J01-A01/A02, IMP-J03-A01, IMP-J14-A01, IMP-J15-A01 and associated specialist groups. Use the [staging role separation plan](../../../06-delivery/staging-role-separation-plan.md), [local verification manual](../../../06-delivery/local-development-and-verification.md), [PWA readiness contract](../../../06-delivery/pwa-delivery-and-readiness.md) and [working-day case table](../../../06-delivery/academy-working-day-cases.csv). Verify each actual identity, membership, role, scope and environment in the permitted evidence layer.

## 10.1 Public entry and localization

Compare `apex-complete/landing.html` and `landing.png` with `apps/web/src/components/apex/apex-cinematic-landing.tsx` and the localized page. Check the root redirect, direct English and Arabic URLs, repeat entry, keyboard scrolling, normal scrolling, reverse scrolling, reduced motion and skip paths. Honor real deep links and keep the public page usable when enhancement is unavailable.

1. Inspect the opening message, sport and audience context, headline length, text legibility, primary action and secondary route. Verify the intended football and swimming and age-group positioning using approved copy. No fictional testimonials, commercial commitments or measured return claims.
2. Compare each major scene at one actual viewport, then repeat with a narrow phone and reduced motion. Text must stay readable while scrolling and with animations disabled. Do not require a precise gesture or a completed animation to reach an essential action.
3. Follow each existing call to action to the actual destination. Distinguish preview, invitation, sign-in and account setup. Check cancel, Back and unsupported enrollment. A simulated public selection cannot create a real agreement, payment or business account.
4. Inspect the actual locale router and document direction. Repeat entry in Arabic, navigate into a permitted workspace and return. Keep the intended location, language and meaningful selection when supported. Record any provider-owned step outside product control.

## 10.2 Authenticate and enter the correct workspace

| Fixture | Trigger and expected result |
| --- | --- |
| Signed out with a permitted target | Follow the real protected entry, use the required user handoff and confirm the safe destination after sign-in. Verify locale. |
| No active membership | Show a precise state and valid next action. Distinguish an empty response from a failed scope check. |
| Exactly one permitted workspace | Check the supported entry behavior and visible academy and role. Do not manufacture a choice or skip an existing required setup step. |
| Several academies or roles | Choose A, start a scoped task, enter B and return. No stale data, unauthorized recent item or shared draft. |
| Intended, wrong or expired invitation | Test the supported guarded flows using controlled invitations. Do not copy invitation URLs, tokens or addresses into receipts. |
| Expired authentication during a task | Preserve recoverable original or draft according to policy. Use the appropriate sign-in handoff. Recheck the selected identity after return. |
| Revoked role | Remove private details from page and context, guard direct routes and reject stale responses. Verify refusal below the UI. |

For the user's browser create an individually named session using the preferred browse MCP, pass its session ID on every call, restrict origins, snapshot before acting and verify afterward. The Owner handles login, 2FA, passkeys, payments and CAPTCHAs under the applicable rules. A browser profile label cannot establish the actual account. Use a separate context per synthetic role and never treat a demo role switch as authorization evidence. Retain existing frame protections.

Check `service-setup` separately. Its staging guard and authentication are part of its classification. No live diagnostic command is necessary during an ordinary user journey.

## 10.3 Trainer day

Use S27–S29 and S44, WD-28, MP-B04/B05/B07. Verify the appointment and current assignment. Inspect `trainer-workspace.tsx`, `experience-workspace.tsx`, `publication-workspace.tsx` in Trainer mode, the register and own compensation views.

1. Enter Trainer Home. The first usable work should identify the next assigned session, branch and time, current responsibility and any permitted review or feedback to resume. Test an empty day and expired appointment.
2. Navigate between Calendar and the published schedule. Verify the same session and effective changes, no access to draft planning and no unrelated cohort. Test substitution and a cancelled session.
3. Open the assigned event by a real action. Use a controlled attendance or correction path from Phase 8. Confirm the exact event on return. Preserve selection and the user's ability to finish the next task.
4. Open the development task for an eligible athlete. Verify saved draft and returned feedback behavior. Check scope after appointment change or assignment withdrawal.
5. Open own compensation. Verify approved facts and permitted correction path. Attempt a fixture with another Trainer's record through the proper boundary checks. No exposure of employer-only controls, academy-wide financial detail or private notes.

**Phone inspection.** Identify the next class, open the roster and return with one hand. Inspect action reachability when the keyboard is raised. Prioritize session identity and the real task over decorative status.

## 10.4 Guardian day

Use S46, S32, applicable S38, IMP-J15-A01 and WD-29. Inspect `guardian-workspace.tsx`, `guardian-training-workspace.tsx`, Guardian Home and Calendar, the published-development view and the payer-scoped billing workspace.

1. Start with no linked child, one child and two children. Confirm the currently selected child is unmistakable. Avoid implying that the first person in an unordered response is always the intended selection.
2. Select child A. Follow Home → Calendar → training or attendance → published development. Verify the same child, period and relevant record throughout. Use Back and browser refresh.
3. Start a slow A read, switch to child B and release A. Verify labels, record details, metrics, attachments and history remain scoped to B. Check selection after a locale change and on a narrow device.
4. Give A and B different financial grants. Verify payer scope separately. A Guardian relationship alone cannot authorize bills. Check an inaccessible child does not influence shown counts or balances.
5. End the relationship in an isolated test. Exercise direct entry, recent tab and Back. Mask inaccessible details and preserve only authorized content. Distinguish revoked access from a temporary network failure.

For class-granted Managers exercise only actual implemented scope. Record future Player, Manager, notification and native concepts under MP-Q04, MP-Q05, MP-Q11, MP-Q16 and the appropriate delivery gates. No concept screen grants a real role.

## 10.5 Responsive and bilingual closure

| Check area | Concrete check |
| --- | --- |
| Device and layout | Complete [Phase 4 variants](04-verification.md#43-build-a-variant-matrix-for-the-actual-screen). Include 320, 360 and 390 px widths, tablet, desktop, 200% zoom, landscape, safe insets and open keyboard. Test both sides of actual breakpoints. |
| Direction | Check the real route locale and document direction. Inspect rail, tabs, close and Back placement, breadcrumb sequence, horizontal scrolling and focus progression. |
| Text | Use long Arabic and English names and multi-line errors. Check joining, truncation, line height, bilingual fallback and meaningful language. Avoid internal operation identifiers as translated copy. |
| Numbers and identifiers | Use money, dates, mixed Arabic/Latin references and phone-like identifiers. Keep signs, units and sequence readable. Never reverse the underlying value to mirror a layout. |
| Interaction | Keyboard-only, touch, visible focus, screen reader where available, appropriate accessible names, error recovery and reduced effects. No hover-only commands or actions hidden beneath overlays. |
| Appearance | Light, Dark, customized accents, compact and comfortable spacing. Verify that status, warning and command priority survive theme changes. |

Example inspection strings can include `أكاديمية التدريب الرياضي – فرع القاهرة`, `INV-2048` and a multi-line Arabic error. These illustrate size and bidirectional stress only. Use the application's actual localization and data formatting for acceptance.

## 10.6 Prepared workspaces and device limits

Preserve the current offline contract. Maintain WD-33–57, WD-58–71 and the separate installed cases WD-72–86. Distinguish supported regression checks from unbuilt expansion. Do not add a competing worker, cache private HTML, clear storage to force a pass or invent a new unlock policy.

1. Verify preparation status, revision, permitted coverage and freshness. Show the difference between covered empty, missing data, partial preparation, interrupted download and unknown status. Test ordinary workspace and prepared entry separately.
2. Open a covered task offline and then an uncovered period. Confirm supported reads and disabled server-only commands. A prepared entry cannot activate commercial operations. Never present a locally pending action as server confirmed.
3. Exercise the authorized offline register scope in disposable state. Save, close, restart, reconnect and reconcile the same original. Verify no duplicate after retry, changed deadline or second-device conflict. Keep protected data and binding rules intact.
4. Test account change, confirmed denial, missing key, unavailable storage, quota failure, older tab and incompatible update under the approved fixtures. Preserve dirty and unknown work. Do not expose another account's data while recovering.
5. For worker behavior use current local production-mode assets. For an installed claim record OS, browser engine, installation identity, actual launch, independent storage, permission and offline or update outcome. Emulation proves only the emulation. No reliable background execution claim from an open browser.

**Checks and owners.** Inspect `scripts/onboarding/test_ui.mjs`, `scripts/workspace-launch/test.mjs`, `scripts/guardian-training/test_ui.mjs`, `scripts/working-day/test_family_development_day.mjs`, `scripts/working-day/test_device_lifecycle.mjs`, `scripts/offline-register/test_dispatch.mjs` and relevant build and receipt prerequisites. Scripts drive variants and compare scope. A qualified lower-cost model can inspect repeated wrapping and labels. The coordinator handles access transitions, protected data and evidence boundaries.

**Exit.** Record end-to-end role entry, task, recovery and return plus a scoped denial for each supported role. Deliver the remaining variant, device and provider gaps to Phase 11 with the exact fixture or external capability needed. No claim of universal device coverage.

---

Previous · [9 · Finance and specialist workflows](09-domains.md)  /  Next · [11 · Whole-app acceptance](11-closure.md)
