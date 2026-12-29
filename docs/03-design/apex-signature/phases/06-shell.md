# Phase 6 — Workspace and appearance

[Execution plan](../EXECUTION-PLAN.md) · [Current checkpoint](../../../07-handoff/apex-current-checkpoint.md) · [Universal prompt](../../../../CONTINUE.md)

**Outcome.** A person can switch tasks, inspect related records, customize the workspace and return to the same place without losing a draft or seeing data from the previous scope. Reuse the verified commercial examples as regression cases.

**Contracts.** D01/D19, IMP-J01-A01/A02, L01, L18, SEC-J01/J28. Prioritize WD-01–04, WD-07–08, WD-14–18, WD-21, WD-24 and WD-68–71. Inspect the [working behavior contract](../../academy-working-behavior-contract.md), [navigation requirements](../../../06-delivery/master-plan-v2/ui-ux-and-redesign.md) and [local data contract](../../../06-delivery/local-data-and-sync-plan.md). Apply current Apex visual authority to historical navigation guidance.

## 6.1 Inventory the existing shell

Inspect `workspace-shell.tsx`, `workspace-shell-context.tsx`, `workspace-runtime.tsx`, `workspace-layout.tsx`, `workspace-panes.tsx`, `workspace-separator.tsx`, `workspace-navigation.ts` and `owner-navigation.ts` under `apps/web/src/components/`. Inspect both localized platform and workspace layouts, `lib/owner-session-navigation.ts` and actual active route resolution. Record the lifecycle of each state before moving ownership.

| State | Expected scope | What invalidates it |
| --- | --- | --- |
| Signed-in identity, grant and active academy | Current verified context | Account switch, confirmed denial, scope or membership change |
| Locale and destination | Real URL and compatible internal links | Explicit route or locale change. A late read cannot reset language. |
| Filters, query, date, selected record and position | Correct workspace tab and authorized scope | Intentional reset, invalid record or scope change under the current contract |
| Panel history, pin, size and collapse | Current task and allowed presentation preference | Task close, explicit reset or responsive transformation with reversible state |
| Unsaved edits and uncertain operation | Actual form or protected original-operation store | Explicit supported discard or authoritative resolution. Closing a panel cannot silently erase work. |
| Appearance | Existing user and preference scope | Deliberate update, restore or change of signed-in identity |

## 6.2 Make orientation immediate

1. Compare rail width, visual rhythm, active indication, icons, workspace name and tab strip to Signature. Prefer distinct meanings for admission and billing icons. Remove duplicate context labels where they obscure the active page. Preserve the visible staging boundary where applicable.
2. Match navigation to available role and granted scope. Test direct entry, menu navigation and an expired shortcut. The same destination reached through three paths must resolve to the same role and appropriate content.
3. Keep high-frequency actions reachable without opening unrelated menus. Permit a compact rail only with obvious labels or accessible names. On touch, never require hover. Preserve tab names and the selected item when width decreases.
4. Check that changing presentation does not trigger unrelated data requests, duplicate form state or a blank loading screen. Identify the component mount responsible if state disappears.

## 6.3 Verify the tab and panel model

Use tab A for a filtered directory and tab B for a dated Calendar. Use a third authorized destination for a submitted operation. Repeat across desktop and phone.

| Case | Exact interaction | Must remain true |
| --- | --- | --- |
| SH01 | Filter A, scroll, open a record, switch to B, select a day, return to A | Search, scroll, record and related history remain independent from B. |
| SH02 | In A open record → relationship → return twice | One level closes per intended action. Main list retains position. Focus returns to the correct trigger. |
| SH03 | Pin, resize by pointer and keyboard, collapse, cross a breakpoint, expand | Central task remains operable. Separators have clear names and keyboard behavior. No duplicate focus targets. |
| SH04 | Open enough tabs to overflow. Select a hidden tab and close its neighbor. | Active tab stays reachable. Close selects a predictable remaining workspace. A dirty tab shows the accepted guard. |
| SH05 | Follow a direct URL into detail, use browser Back and Forward | Correct history without a redirect loop. When no list origin exists use a meaningful permitted fallback. |
| SH06 | Hold a detail response, switch record or role and release it | No obsolete record overwrites the latest selection. No retained private payload after confirmed access loss. |
| SH07 | Save with a delayed reply, then navigate or change locale | Resolve the same original. Returning must not create a second write. |
| SH08 | Reopen a previously authorized tab after a grant change | Revalidate before showing sensitive content. Meet the current access and protection contract. |

## 6.4 Search and command navigation

Inspect `apex/apex-command-search.tsx`, `apex/apex-tabs.tsx` and the source of results. Test mouse or touch entry and the advertised keyboard shortcut. Verify focus starts in the query field, active result is apparent, keyboard traversal works, Enter opens only the selected destination, Escape restores focus and text editing shortcuts keep their normal meaning.

Exercise an empty query, no matches, similar academy names, long Arabic terms, stale results and unavailable destinations. Disambiguate matching titles by scoped context. After choosing a result, confirm actual route and context, clear obsolete selection, and test Back. No result text, count, recent item or suggestion may reveal records outside the current grant. A client-only visibility filter needs separate authority evidence.

## 6.5 Preserve the full Appearance Studio

Inspect `apex/apex-appearance-studio.tsx`, `lib/apex-appearance-schema.ts`, `lib/apex-appearance.ts`, `app/layout.tsx` and `app/api/appearance/route.ts`. Compare saved and effective values independently. Respect actual supported settings and account persistence.

1. Open the Studio while a form has a draft. Compare Signature, Light, Hybrid, Midnight, Pit Lane and After Hours against the approved thumbnails. Check Liquid glass, Titanium, Atmospheric and Matte. Confirm settings affect appropriate surfaces.
2. Alter theme, contrast, density, rail, strength, intensity and each editable color slot. Check contrast of selected tabs, charts, warning, disabled controls and focus. Dark and light must remain readable with a difficult custom accent.
3. Exercise the real preview and persistence mechanism. Test named save, reload, update, remove and restore where supported on a disposable profile. Observe actual validation and storage limits. Do not infer a new account quota from a prototype.
4. Hold the initial preference read while making a newer change, then release it. Simulate failed save, unavailable storage and a later sign-in. Verify appropriate error or fallback and that older responses cannot silently erase newer intent.
5. Check first paint, hydration, reload, a second tab and a separate user profile. Verify theme state is scoped and does not expose someone else's saved settings. Avoid changing account defaults on live users.
6. Reopen the original task. Verify draft, selection, position, original operation and focus. A design change should never change financial or operational state.

## 6.6 Readiness, integration and fallback

Run the affected workspace navigation, storage and appearance tests. Inspect `scripts/workspace-layout/test_ui.mjs` for control and direction assertions, `scripts/navigation/test_next.mjs` for actual routed evidence, `scripts/working-day/test_owner_next.mjs` for integration and the underlying build prerequisites. Check the measured mode in the current verification workflow when judging performance.

Measure cold entry, warm tab return, first useful interaction, duplicate requests, layout shift during hydration and held responses against existing budgets. Keep first launch and repeated visits separate. A blank panel during a legitimate safety check is different from losing the whole app during a background refresh. Preserve authoritative denial and uncertain-operation protections.

**Ownership.** The lead owns state lifetime, identity boundaries and shared layout. A bounded worker can inspect duplicate navigation labels or apply a settled icon and tooltip pattern. Script the state transition checks. A shared regression pauses replication. Narrow the change, replay the original failing navigation and check the commercial pilots, operational shell and family contexts.

**Exit evidence.** A paired A/B tab walkthrough, panel return, mobile or RTL equivalent, saved preference test, failure and role-loss evidence, measured request impact and consumer list. Keep any unproven storage or hosted behavior separate. Hand Phase 7 the verified workbench and panel contract.

---

Previous · [5 · Commercial workflows](05-commercial.md)  /  Next · [7 · People, staff and setup](07-people.md)
