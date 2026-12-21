# M3 application integration

Status: implemented on feature branch; automated verification passed; author-reported local visual acceptance passed; real-model quality and full-population performance/capacity evaluation pending. Implementation authorized by author "ok, go" after PR40 merged as319f428. This spec extends the approved core into actual Check/Create/Join and browser flows. No production writes/deployments/rules changes or new paid model calls are authorized during development; use isolated demo emulator and deterministic provider doubles.

## Plan and behavior

1. Review context using one bounded structured model response, all raw-chain candidate metadata and exact actual input/context. Pin mr1-context-review-1, library/model/task/template and exact source spans. Retained references have reasons and map to at most3 evidenced actual-issue aspects (a resource bound, not a reference cap or a judgment of complexity); more required analysis returns an internal analysis-limit service result, not a forced user split. Every excluded candidate has a reason. Questions depend on missing facts, never chain count alone. Numeric weights/geography/CBC come from recorded references, not free model edits. Existing source/category discrepancies remain literal recorded reference IDs; no hidden taxonomy aliases.
2. Compute every candidate's D/G/S/E in bounded vector-read chunks, with no early D/G/top300/top100 exclusion. Use the core's inclusive .15 A, unconditional eligible-relative B and full-addition source ceiling. Eligible edges use explicit finite ties or the existing named spouse/parent/child/sibling/grand/close-friend map; additional explicit family aliases (aunt/uncle/niece/nephew/cousin/in-law) remain eligible with0 default tie. Unknown untyped/no-tie links are reported, not guessed. All required profiles/vector metadata/skills/birthDate must be available; fail rather than silently excluding unknown data.
3. Store only immutable scoring model/aspect vectors, input/day/population fingerprints and small preview in the checked draft. Recompute and verify population identity at Create without provider calls. Cross-day drafts require a new Check so registration-date scoring cannot drift. Clarification edits invalidate drafts. Old published issues keep legacy scoring/Join; unfinished legacy drafts require a new Check; completed-draft replay stays idempotent.
4. New Create publishes issue/vector/public/member/discussion/message and draft result atomically through the existing duplicate registry. Preflight actual serialized document/request sizes against Firestore limits; capacity failure returns an explicit error before writes, never truncation. Cache maps/participants include all A/B; preserve creation/result/task metadata. Registration time is actual successful Create time on the same checked day. Store member raw/effective/cohort/source evidence and freeze A outgoing source links for subsequent explicit Join.
5. Explicit discussion Join evaluates the person's R/E under the issue's frozen mr1 aspect/model and existing A sources, without adding another social generation; normalize over enlarged public. Unknown version rejects rather than silently using legacy math. Legacy unversioned issues retain legacy joining. Current endpoint caller/auth semantics remain until D2; do not claim userId is authentication.
6. Add clear context-answer input, question/error display and stale-response/draft invalidation to the existing create modal; preserve main.js CRLF plus final CR. New Check is strict model/context analysis; old analyzeIssue suggestions remain diagnostic, cannot create a draft. No keyword fallback may be labelled a reviewed mr1 pass; this follows the approved context prerequisite. Logging failure retains existing best-effort analyzer_logs behavior, while valid model provenance/draft is mandatory. No new rules.

## Validation and capacity

Run strict review/evidence/parameter unit tests and all required Node/Python suites. On a fresh isolated Firestore-only demo emulator, call actual Express-wrapped Check/Create/Join handlers with mocked embedding/review output. Cover clarification/no draft, >3 clear pass, reviewed exclusion reasons, A/B zero-X membership, >100 A, duplicate registry/idempotency, stale context/point/population, legacy Join, model-version mismatch and capacity failures. No claim of real-model quality; fresh AI or author browser judgment is a later attention gate.

Source limits verified from https://firebase.google.com/docs/firestore/quotas on2026-11-16: document1MiB and request10MiB; test serialization and atomicity rather than invent a 100-member cap. Snapshot imports and real contacts/keys must not be saved in reports. Test fixtures are synthetic only. Independent Python/core checks verify saved per-reference scoring evidence and one-public normalization.

## Status log

- 2026-11-16: prepared bounded integration contract and began implementation; no new provider calls, production writes or deploy.

## Implemented contract and limits

- Runtime pins `mr1-context-review-1`. The primary retained reference supplies the compatibility category; every retained reference keeps title/classification/domain, actual evidence, weights, similarity/alpha and aspect mapping. Domain display includes all retained domains. The old p4/five-example suggestion endpoint remains diagnostic only.
- Check has one text-review request. Embeddings: one whole-issue text, one additional selection text when clarification is present, and 1–3 deduplicated actual-aspect texts. Create/Join use no provider calls. Retries are governed by the existing embedding helper; no new paid evaluation allowance was used. Full population scans and values reads are intentionally larger than legacy shortlists. Check/Create have a bounded 300-second timeout. Full 9,150-profile runtime and real-model quality are not established by the small synthetic fixtures.
- Unsupported no-tie relation types are ignored with an aggregate `ignored_untyped_links` diagnostic stored on the draft/returned at Check; supported family zero-tie links remain eligible. Employment criteria use only the implemented any/employed/unemployed choices; student/retired criteria are refused rather than silently treated as any. Soft-D and other PD-1 changes are separate.
- Member preview is bounded to 25 rows, but count, score normalization, server values aggregation and published membership use all A/B. Viewer badges show their actual member scores or “Not a member”. Whole-public values parity is verified with a member outside the preview.
- Capacity uses SDK protobuf serialization and documented storage sizes, with safety margins, for every proposed document and request before atomic publication/Join. It intentionally rejects oversized uncapped publics. This is not a promise that every population-sized public fits a single request. Population identity is verified at recomputation; profile editing is not locked across the database while publication commits. Existing synthetic fixtures are stable. Authentication/authorization stays D2 work.
- The independent `scripts/mr1_check.py` reads projected profiles/vectors, recomputes actual-aspect evidence and A/B membership, applies the one age floor and canonical normalization, and reports only mismatch identifiers/fields. `check_demo.py` dispatches mr1 scenarios to it; legacy D1 remains on legacy arithmetic. This is a current-data audit: later profile/vector edits can produce legitimate drift reports; frozen issue/member records are never migrated by the checker.

## Verification checkpoint, 2026-11-16

- Required Node suite: 153 passed, five optional integration skips. Python: 136 run, two optional skips. Form-handler VM tests cover concrete questions/no draft, context submission, actual viewer badges, uncapped count, safe member names and title/body/context edits while Check is pending. Multi-aspect adapter tests verify paired D/S/skill evaluation and a single age floor.
- Fresh `demo-mr1` Firestore on8189: actual HTTP Check/Create/Join; four-candidate review, 105 A +4 B =109 automatic members, zero-X B, equality/full-rejection/no-hop, concurrent Create/replay and explicit Join to110, stale title/point/context/population, unsupported versions, legacy Join and completed-draft replay, document/request capacity refusal. Independent Python audit returns zero problems and detects an intentionally corrupted expertise score; the corruption is restored.
- Migrated opt-in U10 fixture passed actual HTTP duplicate/title/separate/racing creation, injected transaction rollback and102-member concurrent Join. Migrated D1 fixture passed ten-case seed/retry recovery, current Python score audits, standby/normal creation race and canonical phases/tasks. Historical production records were not re-scored or changed.
- Author reported completing and accepting all requested local visual-review steps on 2026-11-16. This covers the mocked clarification/answer flow, displayed count/scores and edit invalidation. Windows Computer Use had stopped automatically because it could not verify the browser URL; this is author-reported acceptance, not agent visual inspection. See [M3 local review](../M3-LOCAL-REVIEW.md). The preview changes only loopback Firebase configuration/ports, demo session/bootstrap/banner and removes analytics; actual form/handlers are used with deterministic AI doubles. No real-model-quality claim.
- Agent provider requests/texts/tokens:0/0/0. Production writes/deploys/rules/secret access:0. Emulator and provider doubles only. No docs/ files or public reference library were edited.

- Draft PR #41: https://github.com/SergiiPonomarchuk/isr-mvp/pull/41. Implementation c30ee9f passed push and PR Node/Python CI. Author visual review is accepted. The next attention gate is explicit author merge approval. Real-model quality and full-population performance/capacity validation still precede deployment; no merge, provider call or deployment is authorized by visual acceptance.

## Offline Bilim and Andim validation

Run the existing MR1 population engine and explicit Join transaction on
two small synthetic publics. Pin reviewed contexts and controlled vector
inputs. Compare selection and normalized weights with an independent
calculation, then test replay, closed discussion and missing or
incompatible vectors. Run with a fresh loopback emulator and a dedicated
demo project. Keep the sandbox preview and Free worker separate.
### City rehearsal results

PR163 merged at a393476. The fixture uses one reviewed building
reference per city, two orthogonal issue vectors, and eight synthetic
profiles per case. Run functions/test/mr1-cities-rehearsal.js on an
empty Firestore emulator at 127.0.0.1:18092 with GCLOUD_PROJECT set
to demo-isr-mr1-cities and FIRESTORE_EMULATOR_HOST set to that address.
The fixture validates supplied scoring inputs. It does not evaluate
analyzer quality, reference retrieval, or the representativeness of
the imported population.

| City and profile | Initial selection | Relevance | ISR before | ISR after |
| --- | --- | ---: | ---: | ---: |
| Bilim 101 | Direct A | 0.750 | 2.246 | 2.597 |
| Bilim 102 | Direct A | 0.150 | 0.769 | 0.750 |
| Bilim 103 | Relative B | 0.075 | 0.585 | 0.520 |
| Bilim 104 | Relative B | 0.000 | 0.400 | 0.289 |
| Bilim 105 | Explicit join | 0.000 | | 0.844 |
| Andim 201 | Direct A | 0.750 | 1.932 | 2.204 |
| Andim 202 | Direct A | 0.350 | 1.115 | 1.183 |
| Andim 203 | Relative B | 0.075 | 0.553 | 0.480 |
| Andim 204 | Relative B | 0.000 | 0.400 | 0.289 |
| Andim 205 | Explicit join | 0.000 | | 0.844 |

The relative receives 0.25 × 0.30 = 0.075 social relevance. A
zero-tie cousin joins B with zero relevance. The relative's own
linked profile and the other unmatched profiles were excluded.
Bilim demonstrates the inclusive 0.15 direct threshold. Each
explicit joiner has expertise 5, compared with 1 for incumbents.
Independently normalize relevance and expertise by the public means
and apply the 60/25/15 aggregation. The leading member's share falls
from 56.15% to 51.94% in Bilim and 48.30% to 44.08% in Andim,
even as their absolute weight increases. Raw scores do not change.
The joiner receives 16.88% in each enlarged public.

Missing issue vectors, incompatible profile embeddings and voting-phase
joins were refused. Repeated Join kept a single membership event and
identical weights. The legacy MR1 Join still accepted a join during
discussion with voting support already present on the separate sandbox
round. Any future adapter must enforce the sandbox cutoff in the same
transaction and define explicit eligibility. The scoring engine permits
a joiner with zero relevance. Keep the Stage 6B fixture active until the
integration decisions are made. Both rehearsals used zero provider calls.

### Transaction cutoff and explicit-join comparison

Apply the sandbox cutoff and normalization in the same transaction as
MR1 membership. Read the authoritative sandbox round and require an open
discussion before its first recorded voting support. Preserve the legacy
normal-mode path. Compare zero, positive and threshold relevance rules
offline using identical candidate evidence; report the policy decision.

### Sandbox cutoff result

PR164 merged at 271ca0e. The sandbox MR1 command takes identity from
the current adoption and reads the authoritative sandbox round inside
the Join transaction. Active support, a latched cutoff after withdrawal,
a voting phase, or an expired discussion reject new membership. The
transaction updates the round's weights, members and revision together
with the member documents, issue, discussion and public. Repeat Join
for an existing member is read-only. The Stage 6B independent-issue
path uses the same cutoff predicate. Its browser continues to use the
fixture matcher. The MR1 command is available to the sandbox server
adapter for the rehearsal. No browser route or normal-mode behavior
changed.

Reproduce with the same script on a fresh 127.0.0.1:18093 Firestore
emulator with the project set to demo-isr-sandbox. Keep the persistent
sandbox separate. The test checks current leases, raw endpoint
refusal for the sandbox project, missing and incompatible vectors,
active and withdrawn support, expired discussion, voting, replay,
and matching ISR across all transactional projections. Zero provider
calls.

For the rule comparison, keep four incumbents per city and consider
three explicit candidates, each with expertise 5 and relevance
0, 0.10 or 0.20. The latter two acquire new matching evidence
after issue publication. The following ISR values use the existing
mean normalization, 60/25/15 aggregation and 3-decimal storage.
A dash indicates an excluded candidate.

| City | Rule | ISR for R=0 | ISR for R=0.10 | ISR for R=0.20 | Leading incumbent ISR |
| --- | --- | ---: | ---: | ---: | ---: |
| Bilim | Allow zero | 0.611 | 0.940 | 1.269 | 2.713 |
| Bilim | R > 0 | — | 0.968 | 1.250 | 2.375 |
| Bilim | R ≥ 0.15 | — | — | 1.355 | 2.204 |
| Andim | Allow zero | 0.611 | 0.895 | 1.180 | 2.378 |
| Andim | R > 0 | — | 0.930 | 1.174 | 2.088 |
| Andim | R ≥ 0.15 | — | — | 1.281 | 1.925 |

The zero-relevance candidate receives 8.73% of the seven-member
pool. With only that candidate added, the share is 16.88%.
A positive-only rule can admit a candidate with very weak evidence.
The 0.15 floor also excludes the 0.10 candidate and admits the 0.20
candidate with 27.10% in Bilim and 25.61% in Andim. Recommend applying
the existing 0.15 sandbox floor to explicit MR1 joins using effective
relevance before rounding. This leaves initial cohort B membership
under its existing directed-relative rules. The rehearsal models the
eligibility choices without changing the MR1 eligibility policy.

### Sandbox MR1 integration plan

Use the original sandbox Check, Create and Join controls. Supply
deterministic, versioned offline context and vectors to MR1, using
the same isolated representation for issues, profiles and skills.
Keep existing sandbox issues readable under their saved scoring method.
Check and publish the MR1 cohorts and scores with a lease-bound draft.
Recheck the population before publication and commit the issue, round
and public together. Use the existing MR1 Join transaction and sandbox
support cutoff. Rehearse both cities in a disposable emulator with no
provider traffic. Keep the normal project and Values worker separate.

### Sandbox MR1 integration result

PR165 merged at 685f2b6. The browser's Check and Create controls
use the offline MR1 path. Search routes new MR1 issues to the
authenticated MR1 Join command and old sandbox issues to their original
Join path. Original follow-ups and imported records retain their saved
scoring. A creator outside the matched public can explicitly join under
the same rule as another visitor.

The offline fixture uses one reviewed reference, a 40 m full geographic
radius and 45 m spread, 70% geography, 15% text similarity and 15%
social relevance. It uses 60/25/15 ISR aggregation. Local vectors
come from the issue text and synthetic profile and skill text in a
versioned space. It never compares these values with imported Gemini
vectors. The model coefficients and context are fixed test inputs.
Live analysis, reference retrieval and real embedding quality still
need their own validation. The browser labels this as offline MR1.

Create rechecks the input, owner, lease, date, related titles and the
population within the transaction. It publishes the scored members,
issue model, issue vector, discussion and round together. The MR1
cohort rules select the initial public. The 25 rows in the preview
show only a sample of that public. Explicit Join keeps the default
MR1 eligibility, including zero relevance. The sandbox round closes
joining at first recorded voting support.

Use the isolated server on 127.0.0.1:5098 and select Chat, Start new topic.
In a disposable 18089 copy, run scripts/stage2/independent.test.js
after the other stage checks. It exercises both cities, changed inputs,
duplicate titles, stale population, draft ownership, zero-relevance
Join, replay, cutoff and the original browser controls.

On the full imported roster, read-only Check and capacity analysis
screened 9,150 profiles per city. Bilim's footbridge fixture selected
41 direct members and 168 relatives. Andim's library fixture selected
1,013 direct members and 3,572 relatives. Andim uses the imported
coarse fictional anchor at 47.5, 7.5. The size reflects its shared
anchor and synthetic relationships.

The first large rehearsal hit the local emulator's 4 MiB gRPC limit.
The sandbox now stores compact member records with per-aspect evidence,
raw scores and frozen links, and checks the encoded commit against that
limit before publication. Shared policy metadata remains on the issue
and public. An Andim-sized disposable test published 4,585 members in
one transaction and joined a 4,586th. Reproduce with a fresh empty
demo-isr-sandbox emulator on 18094 and scripts/stage2/mr1-capacity.js.
No persistent test issues or provider calls were made. Values
regeneration kept its Free-only configuration.
