# Contribution source history: offline resolver proposal

2026-12-02. Documentation only, based on main a50b86173ba579d2c76f56092e7dfb259c4ff666 after PR75 merged with matching reviewed tree and passing main Node/Python CI. The author asked to continue. This proposal does not approve implementation, source acquisition, database/emulator work, generation, model calls or deployment. Sol Medium is sufficient; proposed provider cost0. docs/ remains unchanged.

## 1. Why this is the next Contribution increment

PR69-75 establish the calculation, independent checks, frozen voting and an accepted actual-page rehearsal using supplied synthetic history. They do not establish which original source records may enter a new public's history. [functions/contribution-voting.js](../../functions/contribution-voting.js) freezeHistory accepts supplied closed=true and occurrence<=cutoff; it cannot prove closure happened by cutoff or that a supplied snapshot was the right one. [functions/contribution-offline.js](../../functions/contribution-offline.js) validates supplied historical context but does not select it from an event history.

The ordinary prototype task-status handler changes pending/done in a browser transaction. That checkbox does not capture an authoritative completion timestamp, issue closure, effect vector, Force inputs, source membership or historical snapshot. A task reaching To Do is a planned action, not evidence it was performed. Direct profile adoption is not authentication.

First build a pure versioned resolver from explicitly supplied immutable source timelines to the existing frozen-history interface. Test closure/cutoff, actor/event binding, context selection and completeness independently. Actual capture/writer authority and any closed-status mapping follow in a separate reviewed increment. This order advances Contribution without pretending the current fixture history is authentic source capture. PR68's population efficiency/C3 track remains independently pending; this proposal neither approves nor replaces it.

## 2. Authority and unchanged math

Read [Contribution](../05-contribution.md), [offline pilot](Contribution-offline-pilot.md), [voting boundary](Contribution-voting-boundary.md), [UI integration](Contribution-application-ui-integration.md) and its [completed evidence](Contribution-ui-evidence/README.md). The accepted CR/CS amendment and later current-only-CS override govern over older protocol examples.

Preserve contribution-offline-1, cr-domains-1, value-context-1, contribution-voting-1 and taxonomy1.0. No changed arithmetic, order, R/E, rounding, C normalization or voting policy. Current CS/current CR prepare the target public once; historical CR is read separately for each action; historical CS remains validated provenance only. Signed ISR and voting_weight=max(0,signed ISR) remain distinct. History cutoff is reused on discussion Join; Start Voting freezes one complete generation.

The calculator's explicit historical_snapshot=null diagnostic remains available to its existing callers. The proposed strict source adapter must not silently label such an unbound record complete. It refuses missing required provenance under its own new version rather than changing legacy arithmetic or inventing historical preferences. No no-history C=0 is inferred from incomplete source coverage.

## 3. Proposed source envelope and assurance

New adapter discriminator contribution-source-1; output assurance fixture_bound. Version the selection policy separately as contribution-source-selection-1. Neither changes Values1.0. Initial implementation accepts only explicit repository synthetic fixtures. It must reject a caller-supplied trusted/authenticated flag or claims of server_verified authority. A content hash proves immutable identity, not real-world truth or writer authorization.

The immutable input contains these logical records, with strict snake_case fields and exact IDs/hashes in a manifest. Concrete field schemas must be finalized before implementation; this is a contract, not a collection/path exception.

| Record | Required binding |
|---|---|
| Source manifest | Schema/policy/calculation versions, source ID/revision, requested cutoff, ordered actor IDs, declared complete issue/event/context/membership coverage and content hashes. Include limits; reject unknown fields/versions or duplicate/conflicting IDs. |
| Issue lifecycle timeline | Issue ID, explicit initial snapshot ID, ordered lifecycle evidence, closed_at and its source revision/known_at when available. No inference of closed from tasks/approved/cancelled/inactive/archived alone. |
| Original event | Stable action/event IDs, origin issue, actor, kind, occurrence time, per-issue action ordinal and bound event-time source membership (separate from the frozen mark denominator). Tasks additionally bind actual completion time; a planned/unchecked task cannot masquerade as a completed action. |
| Context timeline | Immutable value-context-1 payload, original issue/public/VoV/parameters versions, effective time and source revision/known_at (first authoritative publication time, not a later reader query time). Link payload preferences to the exact supplied original-public snapshot; no preference recovery from current Values. |
| Effect/Force assessment | Existing signed domains, magnitude operands and preserved evidence identity, bound to exact event content/version. No model call, fabricated result/time/experience, arbitrary precomputed Force or use of the actor's ideals as effects. |
| Frozen mark record | Exact source membership ID/hash and member_ids, bound raters/tags and assessment revision/as-of. Preserve the source denominator; never substitute the target public or a current population. |

Source event IDs are globally unique within the input; context IDs are unique within an issue. One identity with different content refuses, including duplicated action IDs with identical content: idempotence belongs to a later writer, not duplicate action counting. Invalid numeric or temporal fields refuse. Unknown/partial coverage produces source_incomplete and no complete history token; an explicitly complete empty actor history can produce C=0. Treat completeness as fixture-declared evidence, not as proof a future database scan was complete.

Do not retain contact fields, narratives or secrets in test reports. IDs, content hashes, declared source kind, fixed diagnostics and calculator inputs suffice. No live, backup, ADC or key access is required.

## 4. Deterministic selection and compatibility boundary

1. Bind one requested cutoff and source revision. Validate every reachable record and all cross-record hashes before emitting a complete result. Do not accept a valid prefix while ignoring a malformed reachable suffix.
2. Determine closure as of cutoff from explicit lifecycle evidence, including its effective/known time. An issue still open at cutoff is ineligible, even if an earlier message or completed task exists. Closure exactly at cutoff qualifies. A closure first recorded after cutoff must not be backdated into that history. Valid later/open records are excluded with fixed reasons; contradictory/forged bindings refuse. Reopened/corrected/ambiguous lifecycle histories are unsupported and refuse until separately specified.
3. Admit only source events whose relevant occurrence/completion and required assessment availability are at or before cutoff, from an eligible closed issue. Keep excluded IDs/reasons deterministic. Do not use a later assessment as if it were known at Check. An assessment missing for an otherwise eligible event blocks complete coverage; it is not a zero action.
4. Messages use occurrence time; tasks use completion time. Preserve the already stated special rule: the first action of an issue uses that issue's initial public snapshot. Its ordinal must come from the complete source history, not from filtering to one actor or the first selected action. Do not silently simplify this exception to the latest snapshot.
5. Other events select the latest uniquely effective snapshot at or before the event time, already published by that event time and bound to the same issue/public. A later capture with a backdated effective time cannot rewrite the original event context; without attested prior publication this strict adapter refuses it. Effective time exactly equal to occurrence/completion is eligible. Two differing candidates with the same effective time are ambiguous in this first prototype and refuse; do not invent an ID tie-break or infer wall-clock ordering. A later server capture design can bind authoritative event revisions explicitly.
6. Keep the exact frozen source mark revision and membership attached to the selected action. Validate every supplied rater/tag against that declared source membership using the existing per-category uniqueness rule. The adapter does not decide how later mark changes or Result corrections update history. More than one competing assessment/mark revision without an already selected immutable source epoch refuses.
7. Project selected records into the existing action schema, preserving signed effects and magnitude operands. Set closed=true only after the closure checks. Selection may determine the historical snapshot; it may not change its preferences/activation or an action's effect signs. Canonical output action order remains occurred_at then action_id; no issue-ordinal reduction or page-sum reassociation.
8. Return a deeply immutable source-bound token and complete selection diagnostics. The token must bind the input revision/cutoff/IDs/content hashes, selected context/membership/assessment IDs, and the exact ordered projected actions. Re-evaluating a different current public cannot alter it. Reuse it unchanged for Join and freeze its resulting generation for votes; a changed source epoch creates a new token, never edits an existing vote.

This adapter validates supplied fixture evidence. It does not create a production trust boundary, recognize a client closed=true as authority, scan live data or repair a legacy event. A future server writer must enforce ownership, authorize lifecycle/context publication and capture event revisions transactionally. Adoption, hashes and Admin SDK access are insufficient proof.

### Worked temporal example

A synthetic repair issue has initial context at10:00, a revised context effective10:20, a first chat action at10:05, and a task completed10:30. Explicit closure and its availability are both11:00. All times refer to one specified UTC date.

- At cutoff10:45, neither action enters closed-issue history. A checked task alone cannot make the issue closed.
- At cutoff11:00 with complete available assessments, the first chat action binds the initial context and the task binds the10:20 context. A context published at10:40 does not replace the task's10:30 context.
- A second context also effective10:20 is ambiguous and refuses in this first source policy. A task completion at10:20 uses a unique context effective at10:20.
- If the issue's first action happened after a context revision, the explicit first-action/initial-snapshot rule still applies. A proposed change to that rule would need author approval; the prototype cannot silently reinterpret it.
- A different target public later reads those same unchanged action effects and historical CR snapshots through its own prepared Values; source history is not regenerated to match it.

## 5. Proposed implementation and acceptance

After approval, add a pure isolated JS resolver and an independent Python selection checker; no SDK/network/provider imports. Reuse existing calculator/freezeHistory APIs without changing their historical behavior. Finalize strict field schemas and fixed diagnostic codes in this task before touching code. Cross-check selection and fields independently, then verify the resulting actions through the existing JS/Python Contribution calculators, tolerance1e-12. Hashes alone are insufficient numeric/field verification.

Use the four retained actions already admitted by PR75 for valid unchanged payload replay. Handwritten tiny temporal/invalid envelope fixtures may surround them for protocol tests; label constructed examples and do not generate a new behavioral pilot or fabricate original source authority. Keep existing120-action evidence immutable; do not run prior SDK/UI supervisors.

Required tests: exact closure/cutoff equality, open/late closure, late task completion, missing assessment/coverage, first-action ordinal across actors/filtering, initial-context exception, context effective equality and ambiguity, backdated context publication, cross-issue/cross-public/future/missing context, context/content tampering, source actor/member binding, duplicate IDs/marks, marks with source versus target denominators, zero/null/no-history, deterministic order/replay, changed source epochs, frozen Join/vote compatibility and no input mutation. Refusals must leave no complete token or partial success artifact.

Full npm test and python -m unittest discover -s tests run in standard fresh CI, preserving old C3/E1 quota files. Do not reset/delete or silently create an uncounted replacement for an exhausted local pool. Record optional skips and any local refusal honestly. Specification/Status/CHANGES/HANDOFF and the standalone handoff are updated; push promptly/open PR and merge only on explicit author instruction.

## 6. Proposed finite offline limits and exit

Pure prototype/unit tests only; no capacity/emulator experiment or SDK write. At most8 fixture actors,4 issues,24 source actions/events,12 context revisions and8 membership/mark snapshots in one protocol fixture; at most32 declared small protocol cases. Reuse retained action payloads. New fixture/private result/test artifacts at most16MiB combined, reports at most2MiB; no exported profiles or new vectors. One sequential offline diagnostic process, Node heap256MiB/RSS512MiB, at most120s for a single fixed smoke replay after focused tests/CI. No provider/credential loader/network calls. Source/evidence limits are checked before successful output; no automatic acceptance rerun after a technical stop or extension of its deadline.

Existing archives/admissions/pools stay untouched and charged. Ordinary fresh CI is validation, not a reset/refund of A-drive experiment accounts. Any local full-suite run must account its generated files inside an explicitly owned test allocation; otherwise use the standard fresh CI commands.

Exit: reviewed strict source envelope, independent exact event/context selection and calculator parity, declared missing-source refusals, no legacy score/source mutation and a source-pinned offline report. Output remains fixture_bound, not authenticated production history. A successful prototype is not approval for the next SDK/online capture increment.

## 7. Later decisions and paths to actual application Contribution

| Later gate | Decision/evidence needed |
|---|---|
| Source writer and issue closure | Define authoritative close/reopen/cancel/archive mapping and allowed actors. A task checkbox is not issue closure. Resolve same-timestamp event revision capture and mark/Result correction semantics. No policy inferred here. |
| Source persistence | Concrete versioned schema/ownership/CAS/receipt/path/resource spec, sealed source revision and correct context/membership capture; bounded synthetic SDK rehearsal and recovery. No path allowance supplied by this document. |
| Genuine assessments | Reviewed effect/Force inputs, outcome evidence and any AI calibration/budget; no constant/generated stand-in claimed authentic. No universal AI cost/accuracy estimate from old pilots. |
| Application wiring | Replace only an explicitly versioned default-off path with verified-source C; actual R/E/Values coverage and new-X policy remain their own gates. Preserve old issues/votes and refuse unsupported history. |
| Population and readers | Independently review/merge PR68 and approve E2 if desired; C3b/C3c source coverage, capacity, readers and restore remain pending. A four-actor source prototype proves none of those. |
| D2 and controlled live release | Authentication/write authorization/rules, fresh backup/recovery, migration/dry run and author apply/deploy. No automatic live C=1 replacement or historical rescore. |

## 8. Status and requested next instruction

Proposal prepared only after verified PR75 merge. No code, docs/, database, emulator/browser, source import/export, provider/key, paid call or deployment operation. Historical source documents/roadmaps are reconciled by explicit dated notes; old contracts/evidence remain unchanged. New development branch codex/contribution-source-plan from main a50b861. Keep C:/isr-mvp/scratch/AI-AGENT-HANDOFF-2026-12-01.md synchronized.

Review/explicit merge of this planning PR first. Recommended subsequent approval: **Approve the offline Contribution source-history resolver prototype, including sections3-6.** This authorizes only the bounded pure offline schema/selection prototype above, not actual source capture, authentication, DB paths, new history generation, population evaluation or deployment. Material ambiguity must be resolved before dependent implementation; routine reversible implementation decisions do not require repeated permission.

## Implementation approval - 2026-12-02

Author explicitly instructed merge PR76 and approved the offline resolver prototype including sections3-6. PR76 merged a300c36 with matching reviewed tree/passing main CI. Concrete schema and implementation: [Contribution-source-history-implementation.md](Contribution-source-history-implementation.md). Prepared32-case strict source validation/selection and independent checker; finite smoke/full CI/evidence precede acceptance. No actual source capture, SDK/provider/live or legacy arithmetic change authorized.

## Accepted offline prototype result - 2026-12-02

At source7da0160 after full fresh Node/Python CI, the one120s admitted smoke passed all32 declared cases:17 complete selections/calculations,15 exact expected refusals. Independent44 action readings/4 bridge member rows max error0. Whole1.5s; Node52600832B/Python20283392B peak RSS, sequential under512MiB. [Raw evidence](Contribution-source-history-evidence/README.md) preserves exact pins,frames,readbacks,resources and hashes. Focused Node5/Python4 also passed. New artifacts remain under16MiB/reports2MiB; old pools/charges untouched.

No existing calculator/source dataset/dispatcher/UI/docs changes or DB/provider/key/live/deploy operation. Assurance fixture_bound is intentionally not source authentication. Smoke allowance complete/spent, no rerun. Final evidence-head CI/review/explicit merge follow. Next design concerns source writer/closure/correction/ownership before any actual capture; no online path allowance implied.

## Subsequent closure/feedback decision - 2026-12-02

After PR77 merged, author chose automatic closure once all tasks complete and retained member comments/reaction marks afterward. [PD-10](../decisions/PD-10-automatic-closure-feedback.md) supersedes the earlier suggested closure-support vote/permanent feedback seal. [Capture plan](Contribution-capture-plan.md) proposes a new writer and explicit later epochs; existing strict source resolver/fixture_bound schema/calculation remain unchanged. No cancellation/reopening/correction policy or runtime allowance is inferred.

## Capture merged; assessment proposal - 2026-12-02

PR79 merged5f0e0f7/main CI passed after capture's six-case/manual/final stored audit acceptance. Existing source schema/selection/calculation remain unchanged. [Next assessment proposal](Contribution-assessment-plan.md) would populate only reviewed strict assessment rows in a newly available source snapshot, preserving original event/marks/context and frozen histories. No implementation/provider/emulator allowance yet; old source/capture admissions remain spent.
