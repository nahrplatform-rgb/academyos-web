# AcademyOS Full-App Map (Generated)

> Generated: `2026-12-26T22:13:56+00:00` by `scripts/build_app_map.py` (zero-Docker static scan).
> Query instantly with `python3 scripts/query_app_map.py --help`.

## Summary

| Metric | Count |
| --- | ---: |
| Page routes | 52 |
| API routes | 43 |
| Components | 120 |
| Lib modules | 91 |
| SQL functions (active / total) | 377 / 377 |
| SQL functions referenced by app | 218 |

### Routes by Portal

| Portal | Routes |
| --- | ---: |
| Academy Owner | 25 |
| Auth / Onboarding | 4 |
| Guardian | 9 |
| Platform Owner | 2 |
| Prepared / Offline | 2 |
| Public / Other | 3 |
| Trainer | 5 |
| Workspace Hub | 2 |

## Routes → Components → APIs

### Academy Owner

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/[locale]/workspace/[academy]/attendance/[event]` | attendance-workspace | attendance, billing, development, experience (+8) | 101 |
| `/[locale]/workspace/[academy]/attendance/corrections` | correction-workspace | attendance, billing, development, experience (+6) | 98 |
| `/[locale]/workspace/[academy]/attendance/scan` | — | — | 0 |
| `/[locale]/workspace/[academy]/attendance/settings` | — | — | 0 |
| `/[locale]/workspace/[academy]/billing` | OwnerBillingApp | billing, billing-desk, development, experience (+6) | 101 |
| `/[locale]/workspace/[academy]/calendar` | OwnerCalendarApp | billing, development, experience, guardians (+8) | 95 |
| `/[locale]/workspace/[academy]/class-media/[event]` | class-media-workspace | billing, class-media, development, experience (+6) | 91 |
| `/[locale]/workspace/[academy]/commercial` | — | — | 0 |
| `/[locale]/workspace/[academy]/development` | development-workspace, OwnerDevelopmentApp | billing, development, experience, guardians (+5) | 86 |
| `/[locale]/workspace/[academy]/gallery` | OwnerGalleryApp | class-media | 5 |
| `/[locale]/workspace/[academy]/home` | OwnerHomeApp | billing, development, experience, guardians (+6) | 92 |
| `/[locale]/workspace/[academy]/platform-plan` | OwnerPlatformPlanApp | billing, development, experience, guardians (+6) | 109 |
| `/[locale]/workspace/[academy]/players` | OwnerPlayersApp | billing, billing-desk, development, experience (+7) | 109 |
| `/[locale]/workspace/[academy]/players/[player]` | — | — | 0 |
| `/[locale]/workspace/[academy]/players/[player]/card` | — | — | 0 |
| `/[locale]/workspace/[academy]/programs` | OwnerProgramsApp | billing, development, experience, guardians (+6) | 94 |
| `/[locale]/workspace/[academy]/programs/[program]` | — | — | 0 |
| `/[locale]/workspace/[academy]/programs/[program]/[day]` | — | — | 0 |
| `/[locale]/workspace/[academy]/programs/[program]/[day]/change` | — | — | 0 |
| `/[locale]/workspace/[academy]/programs/[program]/plan` | — | — | 0 |
| `/[locale]/workspace/[academy]/programs/[program]/publish` | — | — | 0 |
| `/[locale]/workspace/[academy]/reports` | OwnerReportsApp | privacy, reports | 21 |
| `/[locale]/workspace/[academy]/staff` | OwnerStaffApp | billing, development, experience, guardians (+5) | 86 |
| `/[locale]/workspace/[academy]/support` | OwnerSupportApp | billing, development, experience, guardians (+5) | 86 |
| `/[locale]/workspace/[academy]/trainer-compensation` | OwnerTrainerPayApp | billing, development, experience, guardians (+6) | 101 |

### Auth / Onboarding

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/[locale]/invitation` | onboarding-workspace | billing, development, experience, guardians (+6) | 95 |
| `/[locale]/service-setup` | check-button | setup/email, setup/verify | 0 |
| `/[locale]/sign-in/[[...sign-in]]` | workspace-shell | appearance | 2 |
| `/[locale]/trainer-invitation` | trainer-workspace | billing, development, experience, guardians (+5) | 86 |

### Guardian

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/[locale]/guardian-invitation` | guardian-workspace | billing, development, experience, guardians (+5) | 86 |
| `/[locale]/workspace/[academy]/guardian` | guardian-workspace | billing, development, experience, guardians (+5) | 86 |
| `/[locale]/workspace/[academy]/guardian/billing` | billing-workspace | billing, billing-desk, development, experience (+6) | 101 |
| `/[locale]/workspace/[academy]/guardian/calendar` | experience-workspace | billing, development, experience, guardians (+7) | 89 |
| `/[locale]/workspace/[academy]/guardian/development` | — | — | 0 |
| `/[locale]/workspace/[academy]/guardian/home` | experience-workspace | billing, development, experience, guardians (+7) | 89 |
| `/[locale]/workspace/[academy]/guardian/privacy` | guardian-privacy-workspace | privacy | 14 |
| `/[locale]/workspace/[academy]/guardian/training` | — | — | 0 |
| `/[locale]/workspace/[academy]/players/[player]/guardians` | OwnerPlayerGuardiansApp | billing, development, experience, guardians (+5) | 86 |

### Platform Owner

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/[locale]/platform` | PlatformAdmissionApp | onboarding, platform-commerce | 32 |
| `/[locale]/platform/commerce` | PlatformPortalApp | billing, development, experience, guardians (+7) | 109 |

### Prepared / Offline

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/prepared-register` | prepared-register-startup | experience, register-download, register-key | 15 |
| `/prepared-workspace` | prepared-workspace-startup | billing, development, experience, guardians (+7) | 94 |

### Public / Other

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/` | — | — | 0 |
| `/[locale]` | apex-cinematic-landing, skeleton, workspace-launch | — | 0 |
| `/[locale]/[...unknown]` | — | — | 0 |

### Trainer

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/[locale]/workspace/[academy]/trainer` | trainer-workspace | billing, development, experience, guardians (+5) | 86 |
| `/[locale]/workspace/[academy]/trainer/calendar` | experience-workspace | billing, development, experience, guardians (+7) | 89 |
| `/[locale]/workspace/[academy]/trainer/compensation` | trainer-compensation-workspace | billing, development, experience, guardians (+6) | 101 |
| `/[locale]/workspace/[academy]/trainer/home` | experience-workspace | billing, development, experience, guardians (+7) | 89 |
| `/[locale]/workspace/[academy]/trainer/schedule` | — | — | 0 |

### Workspace Hub

| Route | Direct Components | API Calls | RPCs |
| --- | --- | --- | ---: |
| `/[locale]/workspace` | confirm-dialog, toast, workspace-chooser-app | onboarding | 14 |
| `/[locale]/workspace/[academy]` | onboarding-workspace | billing, development, experience, guardians (+6) | 95 |

## API Routes → Methods → Actions → RPCs

| API Route | Methods | Actions (sample) | RPCs | Callers |
| --- | --- | --- | ---: | ---: |
| `/api/appearance` | GET,PUT | — | 2 | 2 |
| `/api/attendance` | POST | correction_context, correction_decide, correction_detail, correction_history, correction_list (+7) | 12 | 5 |
| `/api/billing` | POST | assign, credit, generationPreview, generationProcess, generationRun (+11) | 8 | 31 |
| `/api/billing-desk` | POST | assign_subscription, bulk_renew_due, desk_context, direct_entry, direct_entry_checked (+10) | 15 | 7 |
| `/api/build-info` | GET | — | 0 | 0 |
| `/api/class-media` | GET,POST,PUT | assemble, cleanup, consent, context, delete (+5) | 5 | 5 |
| `/api/cron/commercial-lifecycle` | GET | cron_commercial_lifecycle | 3 | 0 |
| `/api/development` | POST | command, context, detail, family_detail, family_list (+6) | 11 | 31 |
| `/api/experience` | POST | owner_current_calendar | 7 | 46 |
| `/api/guardian-training` | POST | detail, links, schedule | 3 | 1 |
| `/api/guardians` | POST | accept, appoint, end, exchange, links (+7) | 7 | 33 |
| `/api/health` | GET | — | 0 | 0 |
| `/api/jobs/guardians` | POST | — | 7 | 0 |
| `/api/jobs/invitations` | POST | — | 1 | 0 |
| `/api/jobs/setup` | POST | — | 0 | 0 |
| `/api/jobs/trainers` | POST | — | 11 | 0 |
| `/api/local-runtime` | GET | — | 0 | 0 |
| `/api/onboarding` | POST | accept, context, create, exchange, operation (+7) | 9 | 7 |
| `/api/ops` | POST | cancel_extra_session, ops_context, readiness, save_branch, save_extra_session (+1) | 6 | 4 |
| `/api/people` | POST | archivedList, candidates, correctNames, create, extendedPrivateProfile (+11) | 17 | 31 |
| `/api/planning` | POST | candidates, dates, read, reconcile, review (+1) | 6 | 41 |
| `/api/platform-commerce` | POST | addon_add, addon_remove, apply_benefit_migration, assign, benefit_migration_apply (+35) | 23 | 9 |
| `/api/platform-commerce-webhook` | POST | — | 0 | 0 |
| `/api/platform-commerce/billing-notification-test` | POST | — | 1 | 0 |
| `/api/platform-commerce/demo-verification` | POST | demo_request_verification | 1 | 2 |
| `/api/privacy` | POST | build_request_packet, export_csv, guardian_context, guardian_export, guardian_list_requests (+14) | 14 | 4 |
| `/api/program-planning` | POST | candidates, change, context, create, list (+2) | 6 | 2 |
| `/api/programs` | POST | archive, create, dates, delete, list (+7) | 13 | 39 |
| `/api/publication` | POST | change, context, create, dates, jobs (+4) | 9 | 5 |
| `/api/qr` | POST | capture, card, card_change, context, reconcile (+3) | 8 | 5 |
| `/api/register-dispatch` | POST | history, mark, reconcile, register, roster | 13 | 1 |
| `/api/register-download` | POST | manifest, page | 6 | 4 |
| `/api/register-key` | POST | prepare, recover | 2 | 4 |
| `/api/reports` | POST | attendance_exceptions, build_request_packet, churn_risk, commercial_plan, evaluations (+20) | 10 | 2 |
| `/api/session-changes` | POST | read, reconcile, review, save | 4 | 2 |
| `/api/setup/email` | POST | — | 0 | 2 |
| `/api/setup/verify` | GET,POST | — | 0 | 2 |
| `/api/support` | POST | create_ticket, list_messages, list_tickets, reconcile, reopen (+2) | 7 | 31 |
| `/api/trainer-compensation` | POST | adjust, approve, context, coverage, default (+11) | 15 | 6 |
| `/api/trainers` | POST | accept, appoint, end, exchange, my-permissions (+10) | 11 | 31 |
| `/api/webhooks/clerk-email` | POST | — | 0 | 0 |
| `/api/workspace-download` | POST | complete, manifest, page, resume | 2 | 6 |
| `/api/workspace-key` | POST | prepare, recover | 1 | 6 |

## Quick Gap Signals (Heuristic)

- **API routes with no detected frontend caller (2):** `/api/local-runtime`, `/api/platform-commerce/billing-notification-test`
- **APIs with list/profile actions but no update/edit/toggle action (3):** `/api/guardians`, `/api/program-planning`, `/api/publication`
- **Active SQL functions not referenced directly by app (159):** run `python3 scripts/query_app_map.py --gaps` for details (includes triggers/helpers/internal RPCs).

## Common Queries

```bash
python3 scripts/query_app_map.py --summary
python3 scripts/query_app_map.py --route /players
python3 scripts/query_app_map.py --api /api/trainers
python3 scripts/query_app_map.py --rpc correct_player_names
python3 scripts/query_app_map.py --component OwnerProgramHubApp
python3 scripts/query_app_map.py --gaps
```
