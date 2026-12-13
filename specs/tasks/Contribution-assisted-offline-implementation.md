# Mocked offline Contribution assessment replay

PR128 merged at `2433c884280ef72c6679593c1df8a1ac5845f918`. This implements the [approved offline plan](Contribution-assisted-assessment-plan.md) for six historical development cases and eight constructed cases. The package includes the [pinned manifest](Contribution-assisted-offline-fixtures/manifest.json), [constructed evidence](Contribution-assisted-offline-fixtures/cases.json), [historical source annotations](Contribution-assisted-offline-fixtures/historical-annotations.json), [independent manual expectations](Contribution-assisted-offline-fixtures/manual.json), [scripted responses](Contribution-assisted-offline-fixtures/mocks.json), [mock review receipts](Contribution-assisted-offline-fixtures/mock-reviews.json) and [complete worksheets and control results](Contribution-assisted-offline-fixtures/run.json).

## What runs offline

- The pure renderer receives one closed case, general rules and the complete canonical taxonomy. It has no file I/O. The request binds its source, rubric and renderer through the manifest. The runner reads comparison answers and mocked responses separately after constructing the requests. The original benchmark loader verifies the historical approval and underlying file digests. It builds requests for the six D cases only. The H cases remain out of execution.
- Local derivation uses verified, equally weighted target units and typed source measurements. It converts active minutes using exact fractions internally and emits JSON numbers. The historical annotations transcribe the source evidence and retain D5's already benchmark-reviewed estimate. Reported assertions cannot supply verified measurements, and a conflicting measurement stays unresolved. The renderer includes general rules without worked score tables.
- The worksheet emits evidence links, effect candidates, a comparator, scope and questions. It does not receive operand, status, magnitude or approval fields from a mock response. Candidate ambiguity and structured actor or scope conflicts remain pending. Semantic evidence checking remains review work. A known ID or equal metadata alone cannot prove an interpretation.
- The local projection requires an exact, independently sealed synthetic review receipt and a fresh eligible draft recomputed from input. It binds the source, rendered request and worksheet revision. It sends only permitted synthetic records into the existing Node 145-item Contribution calculator. Older assessment/publication contracts were not widened. This fixture gate gives no real review or publication authority. All nine projected rows use synthetic receipts, including the receipt for reviewed non-engagement.

## Results

| Check | Result |
|---|---:|
| Valid mocked case worksheets | 14/14 |
| Numeric slots matched or explicitly unresolved | 70/70 |
| Known / unresolved numeric slots | 67 / 3 |
| Candidate and direction expectations matched | 14/14 cases |
| Missed or excess planned flags | 0 / 0 |
| False-ready / false-pending case dispositions | 0 / 0 |
| Pending / draft | 5 / 9 |
| Synthetic reviewed calculator rows matched manual arithmetic | 9/9 |
| Targeted controls passed | 29/29 |
| Review-bypass attempts accepted | 0/6 |
| Provider requests / tokens / dollars | 0 / 0 / 0 |

### Review queue

| Case | Worksheet | Flag and basis |
|---|---|---|
| D3, stairwell light | Needs evidence | No verified active time. Keep the supported general physical-safety effect and ask for an alternative duration record or estimate basis. |
| S3, crossing scope | Needs evidence | Competing general and child-safety items. Obtain the authoritative population and decision criterion. |
| S5, online participation | Needs evidence | The records do not establish whether the barrier was in the interface or an accommodation. Check access, connectivity and assistance records. |
| S7, council agenda | Needs evidence | Signed logs disagree on duration and give no performer practice hours. Agenda access and Result remain known. |
| S8, repair and disclosure | Needs evidence | The mock attributes the disclosure to the mediator while its cited source names the committee. Keep the documented repair in the worksheet and resolve or remove the unsupported attribution before approval. |
| D4, receipt | Draft, review required | Explicit non-engagement requires review. The synthetic receipt approves the all-null effect and known measurement basis, giving zero C for this case. |

D1, D2, D5, D6, S1, S2, S4 and S6 have no blocking flag and still require review. D2's Result is 0.5 alongside the north entrance's information benefit. S1 selects general safety, S2 child safety, S4 accessible technology and S6 retains independently evidenced effects with opposite signs on separate items.

### Readiness and authority controls

The attempted `draft` status on D3 was rejected as a foreign field. With that field absent, D3 still derived needs evidence despite an empty mock question list. The renderer also rejected quoted duration in typed evidence, model-supplied operands and approval, unknown items, invented citations, a wrong request binding, duplicate JSON keys, nonfinite values, an unsupported unit and an open action. Duplicated effects, wrong scope or actor, an unsupported all-null, a citation that is only literal text, conflicting Result or duration, and conflicting signs triggered review or withholding as applicable.

Six projection attempts were blocked: an unreviewed draft, a forged reviewer, a cross-case receipt, a pinned synthetic receipt on a pending case, and stale receipts after source or worksheet edits. The controls also checked that literal instructions stay data and that worked examples stay outside the renderer. There were no false-readiness or review-bypass failures in these controls.

## Reproduce

Run `python -B scripts/run_contribution_assisted_offline.py` from the repository root. The result is deterministic and read-only. The [tests](../../tests/test_contribution_assisted_offline.py) exercise the pinned replay, renderer isolation and pin rejection. The mocked success establishes workflow behavior on these fixtures. It supplies no empirical model quality result or real human sign-off. The local Python suite ran 379 tests with four skipped. Local Node reported 466 passed, seven skipped and the six recurring E1 checkpoint failures.

## Status

- 2026-12-13. Implemented the approved local harness, sealed the 14 worksheets and completed the scripted replay and negative controls. No provider, emulator, publication or database operations.
