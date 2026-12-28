# Bilim external testing, Stage 3B.1

The owner authorized the [offline increment](D2-external-testing-readiness.md) after PR180.
Retain the original interface, isolate identity handling, rehearse with synthetic accounts,
compare population reads and stop for review. The running previews and normal database
are outside this exercise.

## Server boundary and build evidence

The [service](../../scripts/stage2/service.js) uses the integrated readers for both identities.
Only the server chooses the adapter. The original local visitor still gets a temporary
identity and the existing local moderator grant also enables review. The account candidate
requires a server-supplied verifier, account policy and logout function. The verifier in the
exercise resolves an opaque test cookie against memory. There is no endpoint for signing
up, assigning roles or submitting identity assertions. This tests authorization after
verification. Google sign-in, token cryptography and real revocation remain untested.

[Build script](../../scripts/stage3/build.js) packages exactly 25 client routes in each
build. The [account manifest](D2-offline-account-manifest.json) records file hashes and
external runtime modules on the tested Windows checkout. Rebuild on each platform because
line endings affect hashes. The harness verifies the package bytes before use. Both builds
keep the same interface assets except the entry page, sign-in wording and session entry.
The account server has 47 project files. The local server has 48 including the separate
local grant handler. Neither serves an arbitrary directory. The account package excludes
the local entry point, local grants, test identities and harness. Dependencies must be
provided separately. These are loopback test packages with no deployment configuration.

## Command matrix

Every row requires a current identity and matching view. Signed-in users receive only
their own session. A participant must hold a current adoption. Membership, assignment,
operation, phase and revision checks still apply. Owner and reviewer are independent
grants layered on the participant checks.

| Minimum access | Commands |
| --- | --- |
| Signed in | `profiles adopt session` |
| Matching lease | `renew release` |
| Participant | `dashboard detail watch saveProfile` |
| Participant | `checkMr1 createMr1 findIndependent joinIndependent joinMr1` |
| Participant | `createFollowUp propose support ballot round post react` |
| Participant | `todo addTask assignTask progressTask completeTask reopenTask editTask` |
| Owner | `closeThread moderationAudit exportAudit previewCorrection applyCorrection` |
| Reviewer | `contributionEvidence reviewContribution` |

[Matrix tests](../../functions/test/sandbox-identity.test.js) cover all 35 commands under
each of the four role combinations. This is dispatch coverage. Successful operations
also depend on the domain checks. [Response contracts](../../scripts/stage2/responses.js)
list allowed top-level fields and block private bookkeeping fields in nested data.
The separate session controls are `identify`, `exit` and local-only `enter`. Unknown
and older alternate commands are refused.

Account access is checked on every request and checked again before returning privileged
results. Removal blocks subsequent requests. A change during a transaction cannot undo
a committed write. External activation needs a policy for in-flight role changes,
shared session invalidation, secure cookies, pending confirmations and multi-instance watches.

The owner can search activity by exact account ID or exact name at action time within
a UTC interval. Names can collide and change. Use the stable ID to follow historical
names. The restricted list alone adds those two fields. Export strips them including
the filters. Each new tested receipt binds the server account, name, adopted profile,
time, operation and target. A correction references its original receipt and a review
references the assessed task and performer. MR1 Join records a receipt atomically with
the membership event. Existing records remain intact. No historical backfill or deletion.

## Rehearsal

Run the project suites, then use the existing Firestore emulator binary with the sandbox
deny rules, an empty, disposable `demo-isr-sandbox` on `127.0.0.1:18149` and port 15149
free. Set `GCLOUD_PROJECT` and `FIRESTORE_EMULATOR_HOST` accordingly. Provide the
functions dependencies and Playwright through `NODE_PATH`, and Chrome via `STAGE_CHROME`.
Run `node scripts/stage7/journey.js --accounts` once per fresh emulator. The fixture
refuses a nonempty database. Never use a saved checkpoint. Stop the disposable process
after testing. No credentials or Google account are needed.

* Three simulated accounts, four synthetic profiles, desktop and mobile. The original
  UI covered adoption, Profile save and reload, follow-up, messages, reply, reaction,
  moderation, vote, task completion, Contribution approval and release. Two send
  attempts produced one durable post. The frozen vote result stayed identical.
* [Controls](../../scripts/stage3/controls.js) exercise anonymous, invalid, expired,
  disabled, revoked, wrong project, wrong issuer, missing name and non-Google refusals,
  forged fields, held profile, wrong session, sign-out, service restart and return.
  A stale view fails after restart. A new view restores the valid lease. The invitation
  gate was tested with mock policy only.
* Same-name and renamed users, owner-only filters, redacted export, role removal,
  Values save replay and independent MR1 Check, Create and Join passed. There were
  16 complete receipts including one for two Join attempts. The service restart uses
  the same test authority and emulator. Directory, edited profile and public data matched
  between local and account packages. It does not simulate cloud recovery.

## Firestore read preparation

Run `node scripts/stage3/reads.js`. The [offline comparison](../../scripts/stage3/reads.js)
generates 9,150 eligible profiles and calls the existing directory and MR1 code with
metered in-memory queries. Only the source fields for these two paths are combined.
The candidate loads one server-only immutable population per project, generation and
scoring day. It still recomputes at Create. Each directory, Check or Create operation
is charged one modeled version read. Leases, overlays, drafts, votes, reviews and
Contribution snapshots stay outside this projection.

| Cumulative workload on one cold instance | Existing population reads | Candidate including version reads |
| --- | ---: | ---: |
| Directory | 9,150 | 9,151 |
| Plus Bilim Check and Create, 40 selected | 27,450 | 9,153 |
| Plus Andim Check and Create, 60 selected | 45,750 | 9,155 |

All directory attributes, population hashes, selected IDs, order, cohorts, scores,
evidence and MR1 weights matched for these fixtures. Concurrent refresh shared one
load. Changed version or day refused a stale draft. An invalid population hash failed.
The second scenario saves 18,297 reads. The last saves 36,595, about 80%.
These are modeled population reads only. Directory-only use costs one more read.
Other queries, retries, cold instances, indexes, writes, storage and traffic are excluded.

**Keep this optimization disconnected.** Before integration, design atomic version
publication for immutable sources and a version read inside the Create transaction.
Prove parity on the approved population including changed skills, ties, large publics,
Join and reviewed Contribution. Measure title queries, repeated directory transfers,
memory, multi-instance cold starts and remaining costs. Preserve the original fresh
population check until all writers and invalidation paths are covered.

## Status log

2026-12-28. Offline rehearsal complete. Node passed 490 with 7 skipped. Python passed
437 with 4 skipped. Zero model requests and tokens. No live data, infrastructure,
rules, scheduled task or running preview changes. Values remains disabled.
Await review of 3B.1. Next prepare the sandbox configuration and role plan under
3B.2 for separate approval. Invitation limits, one participating profile per account
per round, independent review, retention and hosting remain undecided.
