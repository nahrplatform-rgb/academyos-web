# Security and privacy design

**Current staging review policy — 4 November 2026:** [SDR-01](../00-governance/staging-delivery-and-review-policy.md) defers independent human/external security review; it is not a prerequisite for currently authorized synthetic staging work or otherwise-authorized private activation. Keep actual engineering checks, custody/configuration, explicit activation/access authority and unexecuted evidence separate. Earlier reviewer/disposition waits below are historical and superseded; no review is marked passed.

## Persistent local data and synchronization — LF-v2,2November2026

Private local data adds stored child/employee/financial/index metadata, shared-device, XSS/key, device-loss, local expiry and disconnected-revocation boundaries. [local-data and sync plan](../06-delivery/local-data-and-sync-plan.md) requires the applicable accepted LF-P01–LF-P06 policy and concrete engineering/storage/authority verification before private runtime storage. Independent human/external review is deferred and nonblocking for current synthetic staging under SDR-01. Native Keychain/file protection and Shift personal7day lease do not transfer to browser authorization; current server checks remain.

Requirements: AO-149–160. This is a threat-driven engineering plan, not a completed penetration test or legal compliance opinion. Country, age, retention and residency decisions remain open.

## Trust boundaries and threats

| Threat | Boundary / mitigation | Required evidence |
|---|---|---|
| Tenant ID substitution | Current membership + composite FKs + RLS + scoped storage | Two-tenant direct API/SQL/storage denials |
| Stale role or guardian relationship | Database authorization on use; short-lived caches with invalidation | Revoke while session remains open |
| Privileged server bypass | Isolated privileged adapters; constrained functions; actor/tenant verification | Forged context and direct function tests |
| Replayed financial command | Scoped idempotency key, payload hash, atomic ledger effect | Concurrent duplicate and lost-response tests |
| Forged webhook/job | Raw-body signature, issuer/destination/time checks, event dedupe | Invalid signature, altered body, replay |
| Uploaded malware/private leak | Private staging, verified ownership/type/size, quarantine policy | Malformed upload, foreign object, unauthorized download |
| XSS / unsafe content | Escaping, restricted rich text, CSP, no arbitrary HTML | Stored payload rendering and CSP validation |
| CSRF / cross-origin session misuse | Origin checks, CSRF protection, explicit allowed origins | External-origin mutation denied |
| Secret exposure | Environment separation, secret scan, redaction, no public-prefix secrets | Built assets/logs scan; rotation rehearsal |
| Export over-disclosure | Field/row policy and access recheck; private artifacts | Revoked user and multi-page export tests |
| Child data over-collection | Minimal fields, purpose-specific consent, retention controls | Data inventory and guardian authority review |
| Cross-account offline leakage | Identity/academy partition, retention/logout policy, reauth replay | Shared-device account switch tests |

## Identity and administrative access

Require MFA for provider owners and sensitive AcademyOS administrative roles under the approved policy. Use named accounts; keep recovery codes in a controlled vault with an accountable backup custodian. Avoid shared root credentials in CI. Record emergency access use and revoke it after the incident.

Clerk session validity does not establish academy permission. Verify the expected application issuer and allowed origins. Do not share AcademyOS production identity secrets with future NAHR products. Provider webhooks repair profile consistency; they cannot grant arbitrary owner authority from untrusted metadata.

Support preview remains disabled initially. If introduced, use explicit duration, reason, target, read-only enforcement, prominent banner and actor-preserving audit. No fixed shared impersonation key or unrestricted “login as user” endpoint.

## Data and application controls

Use least-privilege grants, RLS and transactionally enforced domain invariants. Protect storage with current relationships and private buckets. Signed URLs are bearer capabilities; redact them from logs and limit lifetime. If policy requires immediate revocation, route downloads through an authorization check rather than promising that every issued URL can be recalled.

Apply CSP after testing Clerk, required fonts/assets, upload and payment flows; start in report-only in staging and enforce after reviewing violations. Set appropriate content-type, referrer and framing policies. Keep auth/API/private response caching disabled or strictly user-scoped. Review service-worker caching explicitly so it never caches authenticated HTML or arbitrary API responses by accident.

Validate file content instead of trusting filename/MIME alone. Sanitize rich text through an approved allowlist. Neutralize spreadsheet formula injection on exports. Bound expensive searches, reports, uploads and batch sizes. Rate limiting complements authorization; it never supplies authority.

## Privacy inventory and retention matrix

Before real data, complete one row per data class: purpose, subject, controller/processor responsibilities to confirm, collection source, fields, recipients, storage regions, retention trigger/period, deletion method, legal hold, backup behavior and access roles. Include birth dates, safety notes, attendance, evaluations, photos, payment proofs, contact details, support attachments, device tokens, IP/security logs and provider event payloads.

Keep health/safety notes minimal and operationally necessary. Avoid analytics or replay on sensitive child/finance screens by default. Do not send names, emails, free-text messages, tokens or proof images to telemetry. Consent records name purpose and policy version and retain a revocation history where permitted.

### Synthetic platform payment proof

The Academy Owner submits a fictional JPEG or PNG of at most 1 MiB with the invoice claim. The authenticated same-origin route validates the image contents and normalizes the proof to a metadata-free JPEG before the database stores it in a restricted table. The claim retains the minimum transfer facts for reconciliation. Proof bytes stay out of operation receipts, audit details, feature telemetry and offline storage.

Only the current Academy Owner in the record's academy scope or the current Platform Owner in commercial scope can read the proof. Each read is audited and uses a fresh signed request with a no-store response. Pending claims retain their proof during review. The synthetic retention window is 90 days after a terminal decision. Read access ends at expiry. The Platform Owner can then purge the stored bytes through a separate audited operation. Invoice, settlement, reference and review history stay available under the financial-record policy. Real proof storage, legal holds, backup expiry and lawful deletion require the D-015 decision before real operating use. [Launch workflow](../02-workflows/platform-billing.md#manual-prepaid-launch-policy--29-november-2026)

## Security review and release evidence

Review dependencies, secret exposure, application authorization, database policies/grants, private storage, provider signatures, offline leakage and recovery. Automated dependency scanning is one layer; a zero-finding scan is not a full security review. Run a focused independent review before commercial launch if staffing/budget permits, and track findings with owner, severity, reproduction, fix and retest evidence.

Record accepted residual risks explicitly with owner and expiry. Do not mark a concern accepted merely because it was hard to reproduce locally. Keep production exploitability, source concerns and synthetic reproductions separate. An unresolved tenant-isolation, payment-integrity or child-privacy defect blocks the relevant launch scope.

## Continuous journey and milestone review

Apply the [journey security gates](journey-security-review.md) and [coverage matrix](journey-security-matrix.csv) under the [engineering charter](../00-governance/engineering-charter.md). Every affected action specifies prevention, detection, containment, recovery and proof; review design, implementation, staging, acceptance and subsequent changes. Family coverage is planned and must be expanded before build; no comprehensive audit is claimed.
