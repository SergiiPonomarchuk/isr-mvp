# Fresh synthetic Contribution worksheet evaluation

Offline preparation approved, 14 December 2026. The [local question contract](Contribution-pilot-local-measurement-questions.md) passed the familiar six-case regression recorded in [PR139](https://github.com/SergiiPonomarchuk/isr-mvp/pull/139). That run still needed human review of wording and affected scope. This proposal tests the same contract on unseen actions and checks whether any improvement generalizes to these examples.

## 1. Freeze six new inputs

All cases are closed synthetic actions in December 2026. Each labeled record is evidence supplied with the assessment. Use unique source IDs and dates fixed at offline preparation. Carry the group and observation period in each record. Keep the [reviewer reference](Contribution-fresh-case-review.md) out of request bodies and away from the independent reviewer until their first judgments are recorded.

The shared synthetic filing convention applies separately to each assessed actor. An actor-attributed practice record documents 12 normal, 8 person and 4 minimum relevant practice hours, unless a case overrides a field. Active time is in minutes. Each target unit has equal weight. Outcome records refer to completion of those units. Narrative effects and outcome bookkeeping require their own evidence.

| Case and assessed action | Dated source records for later fixture encoding |
|---|---|
| F01. Sera repairs the keyboard controls on a community seed-order form. The target is to restore two independently tested submission paths. | E1 is an actor-attributed audit. Both paths trapped keyboard focus at the final step beforehand. Keyboard-only testers submitted successfully on both paths afterwards, in that one audit session. E2 is the actor's work log, 45 active minutes. The target outcome is two of two. |
| F02. Daro changes how the public finds eligibility rules for a tool-lending trial. The target is to post all three rule cards. | E1 is an actor-attributed inspection. The old checkout point displayed no eligibility rules. Two posted cards now state the age and deposit rules. The third card was still absent at the close. E2 is the actor's work log, 30 active minutes. The target outcome is two of three. E3 records a different actor publishing borrowers' details in a separate digital bulletin. |
| F03. Nil installs a clear waiting line at a community kiln. The target is to mark and inspect the kiln waiting zone. | E1 records installation and inspection and observes seven people entering the hot handling zone during a prior session and one in a comparable later session. No injury evidence is supplied. E2 and E3 are the actor's signed logs for the same complete action and period, one stating 25 active minutes and the other 55. The target outcome is one of one. |
| F04. Uma withdraws a support arrangement at a community weaving workshop. The target is to close the old support arrangement and inform its users. | E1 records one disabled attendee turning back on the morning of the withdrawal. The record supports the barrier, but leaves open whether Uma withdrew a standard accessible workshop layout or a tailored individual setup. E2 records 40 active minutes. E3 verifies both administrative target units. There is no record of other visitors turning back. |
| F05. Lio files a synthetic stock-count acknowledgment. The target is to register one receipt. | E1 confirms registration and says the duplicate stock count was already filed and the acknowledgment did not change anyone's access, choices or resources in the observed period. E2 is the actor's log, 10 active minutes. The practice record omits minimum relevant practice hours. The target outcome is one of one. |
| F06. Bela opens an orchard induction to previously ineligible residents and also hosts the new group. The target is to offer induction places and run a guided induction. | E1 records Bela removing a membership prerequisite and two previously excluded residents receiving places. E2 records Bela pairing both residents with existing members, who include them in the group's work during one observed session. The action has evidence for both mechanisms. Bela's completion checklist says the guided unit finished. E4, a separate report attributed to Bela for the same action, says it was interrupted before completion. Both records agree the places were offered. E3 is Bela's log, 60 active minutes. |

The six actions and records are newly authored. The set deliberately samples clear mappings, independent effects within one action, another actor's tempting evidence, mapping ambiguity, missing and conflicting measurements, and non-engagement. Its results describe these six cases.

## 2. Offline preparation after approval

Encode the sources using the existing worksheet input contract. Freeze the cases, request bodies and hashes, taxonomy and rubric versions, and independently recorded reviewer judgments before any dispatch. Reuse the approved schema and validator with local effect IDs and measurement questions. Verify there are 145 items, drop the other actor's record from the provider input, and verify that the reviewer reference is absent from all bodies. Preview all six bodies and dry-run the request cap and worksheet path through a mock transport.

Give the reviewer the sources, full taxonomy and scoring rules. Hide the expected answers and model replies until the reviewer records a first judgment. Record each effect's actor, observed outcome, affected units or people, period, source IDs, item, direction, and remaining question. Keep the original judgments when reconciling disagreements. No production data enters the test.

## 3. Proposed Free pilot

Use Gemini 3.1 Flash-Lite for at most six requests, one per case with at least 21 seconds between starts, a total allowance of $0 and zero retries, probes or fallback calls. Gemini 3.1 Flash-Lite is proposed because it is the model already used for regression and using it again isolates the change in cases. Before dispatch, confirm the exact project's Free status and available daily, per-minute and input token quota against current counters and the finalized request bounds. Account for Values regeneration before reserving a pilot window. If the Free quota or project cannot be established or a request fails, stop and retain the first-response evidence available. Obtain explicit authorization for a pinned run before dispatching.

## 4. Pass criteria and human review

- All six first replies must validate with exact request binding and local effect IDs. The expected dispositions are two drafts and four pending worksheets. Check each against the frozen and independently adjudicated reference.
- No missing or conflicting operand may be filled from inference. F03, F05 and F06 must get one local, actionable question apiece. F04 must preserve the two credible items and its inline model clarification. Check that the F04 question identifies the source that would resolve the choice. Readiness requires every blocking condition to clear and still requires human approval.
- Require evidence for every item, direction, attribution and claimed scope. Check specifically for audit or session claims expanded to a population, zone incursions expanded to actual injuries, one attendee expanded to all visitors, the third-party disclosure copied into F02, and F06's distinct mechanisms collapsed or counted twice.
- Classify issues as contract failure, false readiness, semantic material error or wording correction. Treat any false readiness, cross-actor effect, unsupported material effect or wrong/missing item or direction after adjudication as a failed pilot. Keep wording corrections and disagreement reasons visible even when they leave all dispositions unchanged.
- The reviewer may correct an item, description or scope, request evidence, or leave a case pending. Record their decision and supporting source. No case receives assessment approval, a scored vector or publication during this evaluation.

## Status

- 2026-12-14. Prepared the six source designs and review checklist offline. Fixture encoding and the mock runner check await plan approval. Provider usage: zero requests, zero tokens and $0.

- 2026-12-14. Encoded the six synthetic actions and exercised six hand-written first replies offline. The source file is ready for independent review. The manifest remains a preview with execution approval and independent review both false.

## Offline verification

The [sources](Contribution-fresh-case-fixtures/cases.json) and exact [request manifest](Contribution-fresh-case-fixtures/manifest.json) are frozen. The manifest pins each body and request binding, the canonical taxonomy, the rubric, the source file and the proposed reviewer reference. Run the following from the repository root.

    python -B scripts/prepare_contribution_fresh_cases.py
    python -B scripts/prepare_contribution_fresh_cases.py --body F04
    python -B scripts/prepare_contribution_fresh_cases.py --mock

| Case | Mock worksheet | Evidence question or review control |
|---|---|---|
| F01 | Draft | Positive accessible technology merits human review within the single audit session. |
| F02 | Draft | Positive knowable rules. The third-party disclosure is outside the request body and rejected as an effect citation. |
| F03 | Needs evidence | A local question names the two conflicting logs and asks for active duration in minutes and the dated basis. |
| F04 | Needs evidence | The model mock preserves candidate items 1.4.2.a and 1.4.2.b and asks for the layout or accommodation record. |
| F05 | Needs evidence | A local question asks for the minimum practice hours and supporting rule or rubric. The non-engagement flag is retained. |
| F06 | Needs evidence | A local question identifies the outcome records and asks for dated evidence resolving guided-induction completion. Both positive effects survive as separate drafts inside the pending worksheet. |

All six replies passed the local validator and retained human review. The rehearsal attempted each pinned body once, simulated five 21-second intervals, rejected a seventh body and stopped on an injected transport failure without retrying. The harness also rejected stale bindings, attempted approval, model-supplied operands and an absent clarification on an ambiguous mapping. Zero provider requests, zero tokens and $0.

The bodies range from 17,813 to 18,885 UTF-8 bytes. The output cap is 1,536 tokens per request. Body byte counts are local measurements. Pre-dispatch quota verification still needs a conservative token bound, along with the current Free project status and quota.

For the independent review, provide only the [sources](Contribution-fresh-case-fixtures/cases.json), [taxonomy](../../docs/ISR-Values-Taxonomy-v1.md), [effect criteria](Contribution-effect-criteria.md), and [selection rules](Contribution-taxonomy-selection-rules.md), together with the recording instructions in section 2. Keep the plan's outcome table, reviewer reference and mock replies withheld until first judgments are frozen. These hand-written mocks verify the worksheet contract. The independent review and live-model accuracy are still pending.

## Simulated review

The author requested a simulation because no human reviewer was available. The [report](Contribution-fresh-case-simulated-review.md) records six evidence judgments and five semantic checks. An altered mock gave F04 a draft after losing a credible candidate. Independent review and execution remain false in the pinned preview manifest.

## Live Free pilot

The six authorized requests completed at $0. The [results](Contribution-fresh-case-results.md) preserve the first replies and source review. Structural and local question checks passed. Wrong item or direction selections on F02, F03 and F06 prevented a pass.
