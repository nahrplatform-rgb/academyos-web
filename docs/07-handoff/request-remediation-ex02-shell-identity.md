# EX-02 — shell versus identity measurement

2 November2026. Authorized living continuation from [dated-resume checkpoint](request-remediation-ex02-dated-resume.md). J01-A01/IMP-J01-A01 and J09-A01/IMP-J09-A01, existing S03/S22/S23/S25, L01/L04/L07, SEC-J01/SEC-J09 and AO/AT joins retained. NR04/G01 measurement only: no app, API, database, permission, cache, dependency or deployment-setting change.

## Question and method

Does the visible wait prove every navigation reloads the document, shell or identity provider? Inspect source first: `apps/web/src/app/layout.tsx` places the real ClerkProvider at the root; `workspace-shell.tsx` places WorkspaceLayoutProvider inside each shell; Experience and date-planning journey wrappers render PublicWorkspace while `useUser().isLoaded` is false. Those are distinct ownership boundaries. A shell remount does not itself prove a Clerk network lookup, server auth call or SQL query.

Extended the isolated actual Next production routing harness with opt-in `EX02_SHELL_MEASURE=1`. Its existing fictional identity/HTTP adapters remain explicit. At bundle time only, an esbuild onLoad transform adds a mount/unmount effect to the actual WorkspaceShell wrapper. The repository product file is unchanged; no diagnostic counter, synthetic event handler or telemetry enters the product build. The identity fixture can deliberately toggle pending/ready through its external store to exercise the existing wrapper branch. It does not implement or measure ClerkProvider, FAPI, BAPI or token behavior. The ordinary harness mode remains uninstrumented.

Each EN/AR scenario waits for route heading, current projection and expected read completion before snapshotting. Initial row visibility alone can still belong to the departing route, so it is not used to infer transition completion. Recorded document marker and document request counts distinguish client route transitions from document loads. Existing dirty/busy/unknown, long-list/history, event-pair and local-control assertions run afterward unchanged.

Run locally:

```sh
EX02_SHELL_MEASURE=1 UI_EVIDENCE_DIR=/tmp/academyos-shell-identity node scripts/navigation/test_next.mjs
```

The opt-in diagnostic is not a newly enforced CI gate. Current default CI still executes the ordinary actual Next suite. No mutation/load test or access restoration is authorized by this measurement.

## Results

Both EN/AR sequences are the same:

| Step | Shell mounts / unmounts | Cumulative domain reads | Documents |
|---|---:|---:|---:|
| Home | 1 / 0 | 1 | 1 |
| Calendar | 2 / 1 | 2 | 1 |
| Selected date | 3 / 2 | 3 | 1 |
| Same-date focus | 3 / 2 | 4 | 1 |
| Local language | 3 / 2 | 4 | 1 |
| Calendar return | 4 / 3 | 5 | 1 |
| Forced identity pending | 5 / 4 | 5 | 1 |
| Identity ready | 6 / 5 | 6 | 1 |

Route-level shells really do remount in this scoped actual-router fixture. Same-page authority refresh and locale controls do not. The browser document survives and only one shell exists at each snapshot. Forced identity pending replaces the private shell with its public sign-in placeholder; readiness creates a fresh scoped projection. That last experiment proves the code branch's mechanism, **not that real Clerk toggles pending on every route or resume**.

These counts do not establish that remounting causes the perceived wait. The required domain reads continue independently, and prior checkpoints already measured height collapse and redundant lifecycle reads without same-route shell remount. No shared authenticated-layout rewrite is justified from this count alone; root identity stability, focus/scroll/geometry effects and actual provider requests need correlated evidence before such a change.

## Hosted attempt and limits

Read-only native Chrome attempt used the existing synthetic Academy Owner dated task. DevTools was intended to filter `accounts.dev` after clearing prior requests, without exporting headers, cookies, tokens, private bodies or HAR. Native focus transitions between DevTools and the app triggered additional current-authority checks and interrupted the intended clean route sample. Early attempted text input did not update the filter; direct AX setValue then confirmed it, but there was no clean completed route interval. **No hosted auth request rate, route-to-provider causality, positive zero, latency, shell mount count or backend cost is reported from this attempt.** Diagnostic tools were closed; no operating save or access grant was performed. The prior dated-resume native1request evidence remains valid in its original scope.

G01 therefore remains partial. A future hosted capture needs reliable focus/input ownership, exact interval and URL-path-only sanitization; observed accounts.dev browser traffic still would not reveal server Clerk BAPI/SQL/Redis work. No credentials, private payload or production counters should be introduced to make this easier.

## Decision and next work

Keep current production implementation unchanged at this checkpoint. Shell ownership is confirmed locally; identity-refetch causality and harmful remount cost are not. Continue the concrete EX-04 unhinted cold Calendar/read-dependency measurement while preserving remaining EX-02 hosted role/history and shell/identity gaps. Neither the whole redesign nor NR04 is declared complete. Owner acceptance and independent security remain open; there is no new feature to approve or deploy.

PYSA remains read-only reference: scheduling review, Player schedule's local filtering and EV-0025 historical weekday-loss evidence were rechecked. They support preserving orientation and verifying actual outcomes; they do not establish AcademyOS's provider lifecycle or authorize copying source/permission assumptions. No PYSA behavior was freshly tested live.

## 7 December portal sidebar follow-up

The Owner reported the same sidebar flicker across portals. The staging read-only Platform Owner navigation from Academy Admission to Platform Billing changed the rail's React-generated DOM ID, confirming that the existing page-local Platform shell was recreated. The November routing measurements above cover the earlier Academy Owner behavior.

Candidate product source `c1ffb27c5b65193bc493342d83a6e9290a13d09f` extends the Academy layout work from PR #33 to the Platform layout. It keeps the same navigation frame through Academy Owner, Trainer, Guardian and linked class-media route changes. Shared routes retain same-academy navigation while their role is pending and use the resolved route metadata when it arrives. A terminal neutral role clears the retained role. Role navigation remains presentation only. Protected pages and APIs retain current authority. Navigation entries keep the same DOM key when permitted Calendar or Guardian query hints change.

The webpack production build, lint, typecheck, 169 unit tests and tracker and implementation validators passed locally. The sandbox denied the local fixture's loopback listener. [GitHub's disposable runtime job](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47751996903/job/146406739888) ran the actual Next production routing fixture on `acb9444`, which adds only the diagnostic workflow to PR head `f13cbc4`. The rail stayed mounted across a pointer navigation and a keyboard return for Platform Owner, Academy Owner, Trainer and Guardian at desktop width in English and Arabic. Live staging confirmation, linked Manager Gallery transitions and phone layouts remain open.

[Foundation on `f13cbc4`](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47750865989) stopped at experience-review freshness after passing build, lint, typecheck, unit tests and traceability. The disposable runner let browser tests start and exposed outdated Next fixture adapters and API tests tied to the previous entry limiter. The Owner selected completion of the full performance PR. Revision `d801f385` runs all 16 Foundation API scripts against the actual signed gateway with synthetic providers, retains pre-provider refusal for invitation directory reads and image processing, and passes all 16 locally. [The hosted retest](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47752944330) passed the sidebar test again, along with the register-download and original-dispatch cases. It exposed remaining fixture and journey failures. Fresh captures, source-bound runtime receipts, green Foundation and merge are open. See WD-58/68 and [PR #33](https://github.com/nahrplatform-rgb/academyos-web/pull/33).

### Loading-state verification

The Owner's staging recording showed the full menu disappearing on Academy Setup, collapsing to a short list on Attendance and Academy Plan, and temporarily displaying a Trainer heading on Player Development. A separate Platform Owner check confirmed both shell replacement and a generic workspace heading while Billing loaded and when its read failed.

The local PR #33 candidate keeps the setup route in the Owner shell and sets Gallery availability from the layout's existing deployment gate. It keeps the academy name and reserves space for the sidebar identity while a page resolves its role. Transient failures preserve the navigation role for the current academy. A resolved neutral role clears the saved role and academy name. Authorization still runs in the destination and its APIs.

The synthetic production-mode Next fixture compiled and was exercised in Chrome with 4.5-second response delays. All 16 loading transitions across Platform Owner, Academy Owner, Trainer, and Guardian in English and Arabic kept their navigation node, role, link positions, and scroll offset, with the expected active link. A separate follow-up observed stable navigation after the synthetic failure response on Platform Billing, Academy Setup, Session Scanner, Academy Plan, and Owner and Trainer Development. Lint, type checking, and all 170 unit tests passed. These are desktop fixture observations. The automated Chromium run and the experience-review capture could not launch Chromium under the local macOS sandbox. Source-bound review artifacts, Foundation CI, merge, and signed-in staging acceptance remain pending.

### Performance verification resume

The [7 December runner](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47873018919) passed the held and failed navigation checks for all four portals in English and Arabic. Its workspace, platform-commerce and class-media capture jobs passed. Six runtime receipts passed. The separate [main run for PR #34](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47744737128/attempts/2) passed on retry.

The next candidate uses the cached Today and Calendar data for warm dated-session returns and requires a current read before restoring Today queue focus. A background refusal now tells the affected view to hide cached private content. It also keeps the first Arabic register controls above the phone dock and carries the selected player across a language change, subject to a fresh authorized profile read. Type checking, traceability and 171 library tests passed. The [candidate run](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47874694883) is the evidence source for those latest browser changes.

The release checkpoint still requires current capture and runtime receipts, green Foundation checks on PR #33, merge, and signed-in staging verification. Main's PR #34 documentation is ahead of the performance branch and must be included when publishing the checked candidate.

The interruption also exposed a shared language-control regression. Several journeys had changed an in-place language control into route navigation. That restarted checked reads and hit leave-draft guards even though the user only wanted different labels. The follow-up keeps the mounted task and its navigation selection during a language switch, including an unsaved draft or an open profile. New-tab links still use the actual language route.

The [next hosted candidate](https://github.com/nahrplatform-rgb/academyos-web/actions/runs/47878932404) passed the four-portal sidebar checks again. The workspace transfer receipt also passed after the public offline view began offering a single live-switch action per reconnect, leaving the current view in place until the user chooses it. A confirmed write in onboarding, attendance corrections, development, and QR now has a distinct status while the checked result is loading. The verification fixtures exercise the actual toast provider and the 45-second freshness lease. These runs use fictional authorities and cannot establish staging latency or provider request counts.
