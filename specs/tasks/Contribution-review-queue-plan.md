# Contribution review queue and offline implementation plan

Proposed 2026-12-03 against main `c79f2bc` after [PR85](https://github.com/SergiiPonomarchuk/isr-mvp/pull/85). This document requests approval for an offline prototype only. Sol Medium is sufficient. No provider costs.

## 1. What the reviewer needs

A reviewer should be able to open one list, see which actions lack evidence, finish independent assessments in any order and know exactly why the next Check can or cannot use the history. A report about an action belongs beside that action. Filing or reviewing it earns no Contribution.

[PR85 evidence](Contribution-pending-review-evidence/run-adda092/README.md) covers one particular comment, one report and five assessed actions. Its importer, authority and projection deliberately bind those identities and counts. Keep that proof reproducible. Build a separate queue that discovers work from a complete source snapshot. Never infer completeness from the cards a reviewer submits.

Read with the [assessment contract](Contribution-assessment-implementation.md), [one-comment contract](Contribution-pending-action-review-implementation.md), [source resolver](Contribution-source-history-implementation.md), [calculation rules](../05-contribution.md), [voting boundary](Contribution-voting-boundary.md) and [closure policy](../decisions/PD-10-automatic-closure-feedback.md).

## 2. Worked example

Use a new, explicitly constructed four-member fixture. A building association closed a task to publish a maintenance notice. Feedback stays open. These examples describe test inputs only.

| Source | What the reviewer sees | Expected handling |
|---|---|---|
| Completed task | “I posted the agreed notice in both entrances.” A separate log supplies time and supporting evidence. | Review the actual claim, intended outcome and evidence. Completion alone cannot establish impact. |
| First comment | “The date on the ground-floor notice is wrong.” The time spent checking it is unknown. | Ask for duration in hours and its basis. Keep other reviews moving. |
| Second comment | “Thanks, I saw it.” A complete synthetic card explains why no value domain is engaged. | With explicit test approval and no marks, show a selected action with zero contribution. |
| Report on the task | “I saw a notice at the north entrance.” | Review separately. This observation alone cannot establish what happened at both entrances. |

With the task and second comment approved, show **2 of 3 actions assessed**, one missing duration and a separate report count. Do not calculate a partial total. Add a traceable response for the first comment, review that revised card and verify **3 of 3**. A new preview can now use all three, even if the report still awaits triage. A separate test report contradicting an approved outcome must trigger escalation. The queue cannot adjudicate it.

## 3. Inputs, identity and boundaries

- Add a pure, versioned `contribution-review-queue-1` module. Before writing code, specify exact keys, limits, canonical hash inputs, state transitions, receipt and error codes in a companion implementation contract. Reuse `contribution-source-hash-1` and the existing strict card semantics. Keep both earlier four-card and five-action APIs strict and their approvals untouched.
- Accept a pinned, complete synthetic source manifest and its rows, independent of review submissions. Validate identity, revision, predecessor, row hashes, chronology, membership, context, public, lifecycle and mark provenance before deriving the queue. Use the existing resolver's event and cutoff rules. Do not call its complete-history path with fabricated assessments. Reconcile selection against that resolver when coverage is complete.
- Limit a fixture to one closed issue, four original members, up to eight event rows including planned tasks, four reports, four candidate revisions per item and 1 MiB of canonical UTF-8 input per snapshot including review records. Apply stricter existing field limits too. Reject excess or malformed input atomically, without truncation. Exercise completed tasks and task comments. Show planned tasks as excluded. Refuse unsupported performed kinds explicitly. No new capture writer or arbitrary native import.
- Identify each item by source lineage, issue, item kind and stable event or report ID. Preserve action ID, performer, original occurrence, performed ordinal and evidence provenance. Use authoritative event order, with a stable ID tie-break for display only. Never merge equal texts or assign ordinals from review order. Reject duplicate or conflicting identities, broken links, missing mark records and incomplete manifests.
- Use constructed inputs and test-only approvals for variable-size cases. Separately replay the retained PR85 example through its unchanged offline verification path as a compatibility control. No copying an approval onto a new event, inventing native timestamps or extending a spent session.

## 4. Review and evidence collection

Return an inspectable list and summary with action totals, missing fields, ready drafts, approvals, open reports, escalations and reasons blocking a future preview. Every row links to its source, current revision and prior decisions. Evidence text is inert data.

1. **Collect evidence.** Derive `needs_evidence` from specific missing operands, units, evidence links or semantic judgments. Return a concrete question for each gap. Preserve literal captured text. Append supplementary evidence with stable ID, source, basis, units where relevant and a link to the question and prior revision. Distinguish logged observations, supplied claims and synthetic estimates. Reject malformed data separately from an honest unknown.
2. **Prepare a draft.** Require intended outcome, basis for Result, time in hours, normal/personal/minimum practice in relevant practice hours, ten domain judgments and applicable taxonomy-ordered item evidence, reasons, grounding and confidence under the existing rubric. An explicit all-null judgment needs its own basis. No defaults, inferred motives or score tuning. A complete draft still gives no scoring authority.
3. **Review each item.** A reviewer can return a draft for evidence with a reason or approve the exact revision. Bind a separate decision to the item, immutable source facts, original context/public/membership, evidence, rubric, card hash, reviewer, time and prior decision. Check the expected item revision and current source head on submission. Preserve decisions for unrelated unchanged items. A batch is an explicit list of item decisions, never blanket approval. Validate the whole submission before committing any part.
4. **Preserve authority.** A trusted offline harness pins permitted constructed decisions outside the input. Recreate private capabilities after validation. Caller-supplied roles, flags, serialized capabilities and self-chosen digest pairs confer no authority. Exact operation replay returns the same receipt. Reusing an operation ID with different content refuses. An old revision cannot supersede a later one. New evidence on an approved assessment goes to correction review without editing the accepted card. A changed binding cannot silently reuse approval.
5. **Triage reports separately.** Preserve the raw report. Bind each reasoned disposition to its report and target hashes. Use `reviewed_no_change` or `requires_correction_decision` for an assessed target. Defer a decision requiring an absent target assessment. Surface a material challenge and stop the dependent correction path. Preserve prior results. Do not decide a new freeze, replacement, retraction or reopening policy here. Report status is independent of performed-action coverage.

No real new card or disposition is authorized. A future genuine batch requires the author to see and approve the exact proposed evidence, operands, judgments and item hashes.

## 5. Coverage and future Check

Derive the required performed event set from the current source before filtering by reviewer or actor. Track assessed IDs, unresolved IDs and exclusions with reasons. Require set equality, one valid assessment per required event and a valid mark snapshot for each. A reviewed zero counts as assessed. An unknown stays pending. Reports, reactions and decisions never add performed events.

Build an immutable in-memory projection only for a complete current snapshot. Bind the source revision, ordered event and assessment hashes, review decisions, mark snapshot and cutoff. Recheck the head before returning it. A new eligible action invalidates readiness immediately. A mark-only revision can reuse unchanged semantic approvals but needs a fresh projection. A previous complete version remains historical. No fallback to that version or to C = 0 or 1.

Use the existing source resolver and calculator for an explicit future preview. Preserve assessment availability, original membership denominator and cutoff rules. Use current-issue CS then current CR and clipping once during public preparation, then historical CR and clipping per action on a fresh copy. Keep Force, alignment, marks, normalization, signed ISR and voting weight unchanged. Compare full-precision action and member rows. Never recalculate an earlier vote, overwrite a generation or change a winner.

## 6. Implementation sequence and acceptance

1. Write the schema and fixture contract. Add the pure queue module, constructed sources and deterministic intake tests under `functions/`. Produce a readable offline review packet and a machine-readable summary. No server, browser or persistence layer.
2. Add evidence revisions, per-item decisions, report handling, retry and stale-write tests. Add an independent Python check under `tests/` for coverage, decision bindings and expected example results. Use fixed source facts and expected values independent of the queue output.
3. Connect complete projections to the unchanged offline helpers. Retain a small reproducible example and expected results, then update the status log, handoff, index and change log. Run both repository suites and check CI. Keep any subsequent emulator work separate.

| Acceptance case | Required result |
|---|---|
| Mixed queue and repeated text | Distinct actions survive shuffled input and review order. Planned tasks and reports earn no credit. |
| Missing duration and reply | Show 2/3, a precise question and no preview. A response creates a new draft. Only its separate approval permits 3/3. |
| Zero and missing evidence | Preserve the selected zero row. Removing its basis prevents approval. Missing operands never become zero. |
| Independent reviews | Decisions for unchanged items survive another item's revision. Stale, forged, conflicting or partially invalid batches change nothing. Exact retries are idempotent. |
| Report triage | Pending and no-change reports leave coverage unchanged. A material challenge is visible and cannot replace the accepted assessment. |
| Source advances | A new comment blocks current readiness. Mark add/remove changes only the new projection and restores the original arithmetic on removal. Reject stale heads and backdating. |
| Boundaries | Test one, three and eight event rows, exact limits and one over each limit. Detect missing, duplicate, foreign and unexpected records even when counts match. |
| Compatibility | Old strict APIs still reject widened inputs. Replay PR85 offline. Verify future rows against independent expectations and prove the earlier generation and winner hashes are unchanged. |

**Approval requested:** sections 3–6 for one offline implementation PR using synthetic controls only. No emulator, live reads or writes, provider calls, credentials for scoring, UI changes, production cutover, corrections, population pilot or work on the 16 deferred Values profiles. Live C remains 1.

## Status log

- 2026-12-03 — PR85 merged at `c79f2bc` with passing main Node and Python checks. Author requested this specification. Offline implementation and any new semantic approvals are pending.

- 2026-12-03 — Author merged PR86 and approved sections 3–6. The [contract](Contribution-review-queue-implementation.md), offline implementation and [reproducible example](Contribution-review-queue-example.md) are ready for implementation review. Seven focused Node cases and three independent Python checks passed.
