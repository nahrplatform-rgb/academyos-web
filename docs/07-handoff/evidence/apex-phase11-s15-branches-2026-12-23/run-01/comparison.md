# S15 branches and sports comparison

## Matched reference and current state

The November 30 interactive Apex reference was opened at S15, Owner role, English, light theme and 1440×900. It shows an Academy administration directory with two illustrative branch rows and their sports. A warning explicitly says the sample is read-only and must not change an academy or grant authority. Those row values are not current AcademyOS data.

The December 22 S15 contract calls for a real branch and sport directory with selected-resource context, only where the data model supports it. It requires dependency review before archive, no silent removal of referenced resources, explicit role permission, and preservation of historical program meaning.

- [November 30 S15 reference](original-nov30-s15-en-1440.png)
- [Current enabled sports, English desktop](review/s15-enabled-sports-en-1440.png)
- [Current enabled sports, Arabic RTL phone](review/s15-enabled-sports-ar-360.png)
- [Current test receipt](component-receipt.json)

## What current source supports

The current academy root route enters the bounded Academy Owner setup flow. It stores one initial branch and timezone, an initial bilingual sport, and a completed setup receipt. After completion the existing `enable_sport` action can enable supported catalog sports. The current catalog is limited to football and swimming. The displayed two-sport result survived reload in the focused current-component test. The EX-17 disposable database test verified the supported enable action, repeat-operation idempotency, foreign-owner denial, rejection of an unsupported sport key, and preservation of a previously created program. The 16-case M1 database boundary suite also passed wrong-role and wrong-academy denial, revoked membership, version conflict, rollback and operation recovery checks.

The current presentation is setup with an enabled-sports list. It does not provide a multi-branch directory, selected branch inspector, branch creation/selection workflow, resource archive/dependency review, or Manager delegation. The original preview's two branch rows do not authorize those product operations. The accepted M1 action scope only supports initial branch/timezone and initial sport setup; archive and broader resource policy remain open. No new branch, sport, permission or policy was created for this review.

## Decision and remaining gaps

Keep S15 open. Preserve and verify the implemented supported-sport enable path, and do not build general multi-branch administration or archive controls without accepted action, schema and permission contracts. This is a documented capability gap, not an assertion of visual parity. Hosted current-identity/RLS, device, human, Owner, complete route/state and archive-dependency evidence are not supplied by these local tests.
