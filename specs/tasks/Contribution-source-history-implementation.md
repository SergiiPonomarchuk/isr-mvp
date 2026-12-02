# Contribution source-history implementation contract

2026-12-02. PR76 merged a300c36d30decd510b9ecb5af3d781f765a6691a with equal reviewed tree/passing main CI. Author explicitly approved the offline resolver prototype including sections3-6. Governing Contribution-source-history-plan.md read fully. Branch codex/contribution-source-resolver. No new model/provider/DB/browser/live authority; old experiments remain spent. docs/ unchanged.

Plan: finalize the following strict JSON schema; implement isolated pure JS selection and an independent Python resolver/hash checker; reuse four retained actions with explicitly synthetic source wrappers; run focused cases and full standard CI; commit exact source/32-case admission before the one120s offline smoke, retain its input/result/checker evidence; update Status/CHANGES/HANDOFF/standalone handoff and open PR. No source writer/capture or prototype UI change.

## Concrete schema before code

All records are plain JSON objects with exactly their declared fields. IDs use ASCII letters/digits/underscore/hyphen,1-64 characters, excluding prototype/constructor names. Times are exact UTC YYYY-MM-DDTHH:mm:ss.sssZ with Gregorian years0001-9999. Integral numbers are safe binary64 integers regardless of decimal spelling; string lengths use UTF-16 code units. All numbers finite, operands nonnegative except unchanged signed domains. No coercion/defaults; booleans are actual booleans. No arbitrary trusted flags, narratives/contact fields or extra keys. Root serialized input<=1MiB, a tighter guard inside the approved16MiB aggregate artifact ceiling.

Root: manifest,issues,events,publics,contexts,memberships,assessments,marks (arrays except manifest). Per-fixture ceilings:8 actors,4 issues,24 events/assessments,12 contexts/public snapshots,8 membership+mark records combined. Supplied unreferenced rows are still validated. Every reference includes/checks an exact content hash. No partial-success token is returned.

Manifest fields: version=contribution-source-1, selection_version=contribution-source-selection-1, hash_version=contribution-source-hash-1, calculation_version=contribution-offline-1, context_version=value-context-1, mapping_version=cr-domains-1, taxonomy_version=1.0, source_kind=synthetic_fixture, source_id, source_revision, cutoff, actor_ids, coverage, limits, record_hashes. Coverage has issues/events/contexts/memberships/assessments/marks, all exactly true. Limits are exact compiled actor/issue/event/context/membership_mark ceilings. record_hashes maps group/issue_id/record_id to its content hash; expected keys must match every input row exactly. Manifest actor_ids is the complete declared source actor set; resolve may request an ordered unique subset, but validates all source events/ordinals before filtering.

| Group | Exact fields |
|---|---|
| issues | issue_id,public_id,initial_context_id,lifecycle |
| lifecycle entry | state,effective_at,known_at,revision |
| events | event_id,action_id,issue_id,actor_uid,kind,occurred_at,completed_at,ordinal,known_at,membership_id,membership_hash,content_hash |
| publics | public_snapshot_id,issue_id,public_id,public_vov_version,effective_at,known_at,preferences |
| contexts | context_id,issue_id,public_snapshot_id,public_snapshot_hash,known_at,value_context |
| memberships | membership_id,issue_id,effective_at,known_at,member_ids |
| assessments | assessment_id,issue_id,event_id,event_hash,known_at,domains,time_hours,experience_normal,experience_person,experience_min,result,evidence_hash |
| marks | mark_id,issue_id,event_id,event_hash,membership_id,membership_hash,known_at,entries |
| mark entry | uid,tag |

value_context preserves existing exact fields version,snapshot_id,issue_id,taxonomy_version,parameters_version,public_vov_version,effective_from,preferences,activation,provenance. The provenance string is the retained synthetic-source label, never authentication. Activation has cr[36] and cs{work,family,private,crisis}; lengths/ranges follow the unchanged calculator. Public/context preferences agree exactly; public effective/known times cannot follow the bound context's effective/known times. Initial context is effective at opening.

Lifecycle is one open entry, optionally followed by exactly one closed entry. Effective times ordered, known_at>=effective_at; closed known time cannot precede opening known time. Other states, reopening/correction or duplicate closure refuse. Event occurrence>=opening; completed task occurrence means completion, so completed_at must equal occurred_at. A supplied planned task uses completed_at=null and ordinal=null and is excluded as task_not_completed; it is not the issue's first performed action. Other events use completed_at=null and positive ordinal. Per-issue performed ordinals are contiguous1..N and nondecreasing in occurrence time; equal times are allowed. All ordinals are checked before actor/cutoff filtering. A late completed task is excluded by completion time, never recast as its planned creation time.

Event kind is the unchanged task/vote_msg/task_msg/chat_msg/vote enum. Event known_at>=occurrence. Its event-time membership must already be effective/published and include its actor. Source members are limited to the8 declared actors; mark membership is a separate reference and may differ, including empty for no-rater marks. A public/member snapshot is supplied evidence, not a live query.

Each event has at most one assessment and one frozen mark record. Multiple revisions refuse. Required eligible records missing =>source_incomplete; known after cutoff =>deterministic assessment_after_cutoff/marks_after_cutoff exclusion. Supplied assessments validate all ten signed/null domains, finite Force operands/overflow and the existing min-experience rule even if ultimately excluded. Marks validate source membership/rater/tag uniqueness even if excluded; no current-public denominator. known_at cannot precede event occurrence or its bound membership publication. Scalar Force/M are recomputed by existing helpers, never accepted from input. Effects are never synthesized or tuned.

Hash version: SHA256 over compact UTF-8 JSON of recursively tagged values. Null=["null"], bool=["bool",value], number=["number",big-endian IEEE754 binary64 lowercase hex] with signed zero canonicalized to positive zero, string=["string",value], array=["array",tagged entries], object=["object",sorted [key,tagged value] entries]. Object keys sort in UTF-16 code-unit order, matching JS. Lone-surrogate strings/non-JSON values refuse. This avoids Python/JS decimal rendering differences; hashes do not establish truth/authorization. Shared conformance vectors precede selection tests.

## Selection/output and bridge

First validate shapes/links/hashes/completeness and globally unique event/action IDs. Then process events in occurred_at/action_id order: actor-not-requested, planned-task, future/unavailable event, open/late-closure issue, assessment/mark availability exclusions use fixed codes. Missing eligible provenance refuses. Select initial context for global performed ordinal1; otherwise latest effective<=event time, with ties refused and selected publication known_at<=event time. No fallback to an older context when a later effective candidate is backdated/unavailable. No selected future/cross-issue/public/mismatched context. Closure equality qualifies and closure known after cutoff excludes.

Result fields: version,selection_version,hash_version,assurance=fixture_bound,source_id,source_revision,cutoff,actor_ids,source_digest,actions,selected,excluded,binding. Every selected diagnostic binds event/action, context/public snapshot, event membership, assessment, mark and mark-membership IDs. Projection contains only existing calculator inputs (action/actor/issue IDs,closed=true,occurred_at,kind,magnitude fields,domains,marks,historical_snapshot); unchanged retained descriptive metadata is represented by input content/evidence hashes, not copied into reports. Output/action records are deeply immutable. Binding hashes the complete result excluding binding; source_digest hashes the entire verified input.

A private in-process identity set recognizes issued results. toHistory(result) refuses copied/forged tokens and calls unchanged freezeHistory with source_id formed from source ID, revision and binding (<=256 chars), cutoff and projected actions. Thus a changed source epoch cannot reuse a previous voting-history identity even if selected arithmetic is identical. Existing calculators, Join and voting retain their unchanged contracts.

## Validation/resource execution

Declare at most32 small protocol cases, including valid retained replay, boundary/exclusion/refusal/identity cases in the governing spec. Independent Python must validate source hashes, select all records itself and compare complete projected actions/diagnostics/binding; existing Python calculator verifies resulting scores within1e-12. Also verify immutable source/result and frozen Join/vote compatibility. No numerical check replaced by hash comparison.

New A-drive focused-test/smoke artifacts live only in scratch/contribution-source and final source-history evidence, together<=16MiB/reports<=2MiB. Focused tests emit no permanent payload pools beyond tiny reports. Full Node/Python suites run in fresh standard CI, no old local C3/E1 pool reset. Exact source/data/codec/checker/case IDs committed before a single fixed120s smoke, one sequential worker heap256MiB/RSS512MiB. Its parent holds the original deadline, checks cumulative file bytes/RSS and stops on technical failure; no automatic retry/new deadline. No SDK/emulator/provider/credentials/network on the smoke path. Provider cost0.

Status: schema finalized before code; implementation in progress. Keep standalone handoff synchronized. The strict schema is a fixture protocol, not production source authentication or a writer/closure policy for legacy statuses.

## Offline implementation checkpoint

Pure JS/Python schema/hash/selection and immutable history bridge implemented.32 declared protocol cases independently agree on full projection/diagnostics or exact expected refusal; unchanged retained calculator replay and Join/freeze/epoch isolation verified. Focused Node5 tests and Python4 tests pass, including independent actual public aggregation and IEEE754/Unicode hash conformance. A Windows stdin-encoding issue was fixed before admission; no smoke attempt occurred.

The exact32-case source/admission is prepared for commit/full fresh CI. No actual smoke, source capture, SDK/provider/browser/live operation yet. No existing calculator or input dataset changed.

## Accepted offline prototype result - 2026-12-02

At source7da0160 after full fresh Node/Python CI, the one120s admitted smoke passed all32 declared cases:17 complete selections/calculations,15 exact expected refusals. Independent44 action readings/4 bridge member rows max error0. Whole1.5s; Node52600832B/Python20283392B peak RSS, sequential under512MiB. [Raw evidence](Contribution-source-history-evidence/README.md) preserves exact pins,frames,readbacks,resources and hashes. Focused Node5/Python4 also passed. New artifacts remain under16MiB/reports2MiB; old pools/charges untouched.

No existing calculator/source dataset/dispatcher/UI/docs changes or DB/provider/key/live/deploy operation. Assurance fixture_bound is intentionally not source authentication. Smoke allowance complete/spent, no rerun. Final evidence-head CI/review/explicit merge follow. Next design concerns source writer/closure/correction/ownership before any actual capture; no online path allowance implied.
