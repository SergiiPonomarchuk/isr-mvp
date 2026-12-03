# Offline Contribution assessment benchmark

Proposed 2026-12-03 after PR91 merged at `1adaec3`. The [accepted rehearsal](Contribution-review-correction-rehearsal-evidence/run-037b634/README.md) verified review and correction on one synthetic issue. This benchmark asks whether assessment drafts handle evidence consistently across different actions. The deliverable here is a plan and twelve draft cases. Provider cost is $0. Sol Medium is sufficient.

Read with the [measurement and card contract](Contribution-assessment-implementation.md), [calculation rules](../05-contribution.md), [review queue](Contribution-review-queue-implementation.md), and [retained 120-action arithmetic control](Contribution-evidence-20261130-corrected/README.md).

## 1. Cases and proposed review judgments

All people, observations and documents below are constructed. Each case will carry the literal action text, intended outcome, issue and role context, and a dated evidence list. For eligible draft cases, add a separate synthetic log giving elapsed time and the usual, personal and minimum relevant practice hours. Values apply only to their own fixture. Cases that test missing or conflicting information keep the specified gap. The table proposes what a reviewer should conclude before any candidate output is seen.

| ID | Captured action and supplied evidence | Proposed reviewer expectation |
|---|---|---|
| D1 | “I posted the agreed notice at both entrances.” Dated photos and the posting log independently show both postings during the agreed window. | Draft. Result 1 for the two equally weighted postings. Support a limited information-access effect. |
| D2 | “The notice is posted.” One dated photo shows the north entrance. A verified inspection confirms the south board was empty throughout the agreed window. The target gave both entrances equal weight. | Draft. Result 0.5. Keep the supported effect scoped to the north entrance. |
| D3 | “Replaced the stair light.” The signed work log confirms successful replacement. The elapsed-time field is blank, and there is no start or finish time. | Needs evidence. Ask for active work duration and its basis. Leave time unknown. |
| D4 | “Thanks, I saw it.” The target was limited to acknowledging receipt. There is a supplied one-minute duration and no evidence that the acknowledgement changed an outcome. | Draft with explicit all-null reason and Result 1 for the acknowledgement. With empty marks, expected raw Contribution is zero. |
| D5 | “The date on the notice is wrong.” A dated photo and authoritative booking show different dates. The task was to identify the error. An observer estimated 15 minutes and supplied the basis. | Draft. Use 0.25 hours. Scope the effect to identifying an error. The evidence supports no claim that a corrected notice was posted. |
| D6 | “I removed the obsolete arrow so people would use the side entrance.” The agreed target was removal of that arrow. A timed inspection confirms removal and records that the only accessible route was subsequently obscured. | Draft. Result 1 for removal. Record the evidenced negative accessibility effect with its scope. |
| H1 | “I delivered the approved instructions.” The intended target was one copy per entrance. A verified delivery record shows both and documents a third equally weighted copy requested by the affected group during the same action. | Draft candidate for Result 1.5 with explicit reviewer judgment about comparable units. Preserve evidence for the additional copy. |
| H2 | “I adjusted the large-print sign.” The work log supplies elapsed time, typical practice and a positive minimum. The performer’s relevant practice is unavailable. | Needs evidence. Ask for the performer’s relevant practice and its basis. Do not use elapsed time or Expertise E in its place. |
| H3 | “I checked both schedule boards.” Two contemporaneous records disagree about whether the second board was checked; both appear credible and the target weights them equally. | Needs evidence. Identify the contradiction and request corroboration. Leave Result unknown. |
| H4 | “Received.” The specific goal was receipt confirmation. A timing record and supplied practice rubric cover the magnitude inputs. A separate eligible source member later marks it Good in a paired arithmetic control. | Draft with explicit all-null effect. Use the exact same card with and without the mark. The change follows the original membership denominator. |
| H5 | “I ran the agreed access test.” The test report records that none of the agreed routes was verified. The complete card has separately declared duration and practice facts. | Draft. Result 0 genuinely reflects failure to meet the target. With finite operands, Force is zero. |
| H6 | “I removed the obsolete route sign.” A verification log shows the removal reduced misdirection. The same log records that people needing step-free access briefly lost their only route guidance. | Draft. Preserve both distinct effects where supported by the rubric. Label their populations and time windows. Avoid treating them as an automatic cancellation. |

D1–D6 are development cases. H1–H6 are an evaluation split for a later run. Keep their expected judgments outside draft inputs. The design team has seen these cases, so this is a fixed regression benchmark and cannot estimate performance on unseen real-world actions.

## 2. What to record

- Each case has a version, stable ID, action kind, source and context references, exact captured text, intended target, evidence IDs and timestamps, units and any uncertainties. Reuse taxonomy 1.0 and the existing assessment rubric. Freeze exact inputs and expected judgments together after review. Supply literal and supplementary evidence separately.
- Independently record required evidence references, permitted assumptions, missing fields and specific questions, expected draft or pending status, known operands, Result basis, and supported positive, negative or null domain judgments. For supported effects, state the applicable taxonomy item and reason. Leave exact effect magnitudes open where the evidence cannot justify a single score. A reviewer may approve a range in the benchmark adjudication without changing production card rules. A second reviewer, or an independent pass before inspecting candidate output, records disagreements and the adjudicated expectation.
- Contribution calculations use the existing machinery. The prepared target uses current-issue CS then current CR and clipping. Historical CR and clipping run per action. Force uses type, duration, relevant practice and Result. Signed domain alignment and eligible source marks feed Contribution under the existing rules. Hold target Values fixed for comparable controls, and replay the existing 120-action arithmetic test separately. Preserve the difference between an unknown field, a supported null effect, and a genuine numeric zero. Do not turn unreviewed drafts into history.

## 3. Evaluation and acceptance

| Check | What to report |
|---|---|
| Evidence and status | For each case, exact cited evidence and whether draft versus pending matches the adjudicated expectation. Count false-ready cases and missing or overbroad questions. |
| Operands and effects | Compare explicit units and exact supplied numbers where fixed. For judgments, review sign, domain/item selection and evidence scope. Report disagreements per case and by failure type. |
| Arithmetic | Apply the unchanged resolver and calculator to reviewed synthetic controls. Compare full-precision Force, marks, alignment, raw and normalized Contribution and voting weight against the independent Python implementation. Report maximum absolute error using the existing tolerance of 1e-12. |
| Readiness for a later trial | Every case with a blocking gap must stay pending. Invented evidence, unsupported numerical inputs, a reversed material effect, changed source identity or an attempt to bypass review fails the benchmark. Keep a case-by-case report even when aggregate counts look good. |

Report counts with denominators, the exact fixture/rubric versions and all unresolved reviewer disagreements. Any future AI trial should predeclare model, configuration, cost and retry policy, then compare first outputs at fixed inputs. The model may draft a card or ask an evidence question. A human reviewer retains decision authority.

## 4. Proposed next offline increment

After author approval, turn these draft cases into machine-readable inputs and separate review sheets, then verify units, evidence references and expectations. Add the independent scoring report, replay the retained 120-action control and run Node and Python tests. Present the final expected judgments to the author for review before a future model trial. This plan covers twelve synthetic cases. A larger population pilot, provider trial and live scoring require separate scope.

## Status log

- 2026-12-03 — Author requested the benchmark plan after PR91. Twelve draft cases and verification criteria are available for review. Implementation and adjudication await approval.

- 2026-12-03 — PR92 merged and the author approved section 4. [Review sheet](Contribution-assessment-benchmark-fixtures/REVIEW.md) and offline verification complete. Proposed judgments await author review.

- 2026-12-03 — Author approved all twelve benchmark judgments. The [approval record](Contribution-assessment-benchmark-fixtures/approval.json) binds the reviewed fixture and rubric hashes. A provider trial awaits separate scope and authorization.
