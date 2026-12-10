# Contribution draft assessments: why both development passes failed

**Keep evaluation closed.** Neither pass met the [trial plan](Contribution-draft-assessment-trial-plan.md). The revision improved source selection but introduced two invalid worksheets and a false ready. The most persistent failure was assigning a supported observation to the approved taxonomy item. Even perfect formatting and citations would leave at least five cases per pass with an effect disagreement.

## Evidence and method

On 2026-12-10, replayed both published ledgers at main `a31a1bc` using the commands in the [first report](Contribution-D-first-results/README.md) and [revised report](Contribution-D-revised-results/README.md). Both matched the stored reports exactly. Matched each response by its own revision's opaque key, then compared the same six D cases with the [approved judgments](Contribution-assessment-benchmark-fixtures/REVIEW.md). No answers were repaired or rescored.

| Measure | First | Revised |
|---|---:|---:|
| Strict matches | 0/6 | 0/6 |
| Valid worksheets | 6/6 | 4/6 |
| False ready among required pending cases | 0/1 | 1/1 |
| Exact outcome citation sets | 1/6 | 6/6 |
| Exact Result citation sets | 3/6 | 5/6 |
| Exact time and practice citation sets | 22/24 | 23/24 |
| Expected non-null effects with correct sign | 4/5 | 4/5 |
| Expected non-null effects with correct item | 0/5 | 0/5 |
| Correct no-effect case (D4) | 1/1 | 1/1 |

The citation and effect rows are field-level inspection of all first replies, including invalid D1 and D2. They give no partial credit under the strict gate. Compare citation IDs as sets against observation for outcome and Result, measurements for each of four other operands. D2 changed from a negative effect to no effect. Both miss the expected positive effect. The same six cases were reused after feedback, with one response per prompt. These differences cannot establish causation or predict unseen performance.

## What changed in each case

| Case | First to revised | Interpretation for human review |
|---|---|---|
| D1, notices at both entrances | Planning to rule clarity | Both miss access to information (1.1.2.a). A readable posting does not establish changed plans or clearer rules. Revised duration was the string `"1"`. |
| D2, one of two notices | Harm to no effect | Result 0.5 is correct in both. Missing the south target does not establish harm, and the north posting still supplied information. The revised all-null explanation overlooks that benefit. Duration was `"0.5"`. |
| D3, stairwell lighting | Pending to draft | Both retained unknown time. The new question asks for a supporting log but the status contradicts it. The observation already says that log lacks start and finish times. Ask whether an alternative documented basis exists. Both chose health access (3.1.1.b) over the benchmark's physical safety interpretation (3.1.1.a). |
| D4, receipt acknowledgment | Two extra citations to one | Both recognized no downstream effect. The revised Result still includes the literal alongside observation. This is a citation convention mismatch with plausible corroboration. It alone prevents a strict match here. |
| D5, reporting a date error | Rule clarity to transparency about people | The second answer avoids claiming a correction but applies a label about knowing people to a notice. The benchmark credits information access. The observation corroborates the time estimate, so its extra citation differs from an invented source. |
| D6, removal of guidance | Accommodation to accommodation | Both captured harm and its direction. The benchmark selects standard accessibility (1.4.2.b) over accommodation (1.4.2.a). Review this close distinction separately from D2's missed benefit. The observation limits the claim to the inspection window. |

## What the interface and verifier explain

1. **Duration representation.** The [rendered schema](../../scripts/contribution_trial_request.py) permits a number, string or null for time. The [revised instructions](../../scripts/contribution_prompt_v2.py) specify a number or exact N/60 string. Only the [local validator](../../scripts/contribution_trial.py) enforces the digit pattern on strings. The schema travels as [instruction text](../../scripts/contribution_batch.py). The two quoted decimals represent the correct magnitudes but violate the local contract. That mismatch can explain their rejection, not why the model chose those strings. All 30 first-pass operands matched. The four valid revised rows matched all 20 operands, including the unknown.
2. **Readiness.** Status and questions are separate fields. The schema permits a draft with a null time and an open question. The benchmark catches D3 by comparing with a known answer. A future workflow would need an independent rule blocking readiness whenever a required operand is unresolved, even if the prose sounds confident.
3. **Taxonomy and scope.** The requests provide item IDs and labels. The benchmark supplies the preferred mapping only to reviewers. Three expected effects share 1.1.2.a, so five misses do not represent five independent taxonomy boundaries. D3 and D6 repeated the same adjacent choices. A human should adjudicate the strength of those distinctions. The checker compares item and sign but cannot establish causal support, group, window or question quality. A matching source ID alone cannot establish those either.

## Recommended decision

Close this experiment under its current rules. The one permitted revision is consumed. Preserve the benchmark and both first-response sets. Do not open evaluation, retry, relax the validator or change scoring.

If a new design is approved, start offline with a narrower assistant role. Derive measured values, unit conversion and missing-field status deterministically when structured facts permit. Retain uncertainty and request evidence for gaps. Let the assistant propose a short evidence-linked description for a human to classify. First test the duration contract and the missing-time invariant with constructed examples. Separately have reviewers explain the boundaries in D3 and D6 before considering another model trial. These are proposals only.

## Status

- 2026-12-10 - Offline review complete. Author adjudication pending. No provider requests, billable tokens or additional spend. No evaluation responses generated. Historical estimates total USD 0.01039625 across the two development jobs.
