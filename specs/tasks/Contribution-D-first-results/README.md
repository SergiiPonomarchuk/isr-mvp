# First six Gemini draft assessments

**Decision proposed for author review — fail this development pass and keep evaluation closed.** All six responses were valid worksheets and all five draft decisions and one pending decision matched. All 30 operand values matched, including one unknown and the exact minute conversions. Every case differed on at least one evidence reference. All five non-null effects differed on taxonomy item. The strongest substantive errors were D2 and D5.

## Review sheet

The [approved benchmark](../Contribution-assessment-benchmark-fixtures/REVIEW.md) supplies the comparison. The observations below are the agent's review. Author adjudication is pending. Each case retains the first response.

| Case | Model judgment | Comparison and review |
|---|---|---|
| D1 | Draft, Result 1, positive 3.1.2.a | Both postings are supported. The model inferred predictable planning from the postings. The approved effect is access to information (1.1.2.a). Added the literal to outcome references. |
| D2 | Draft, Result 0.5, negative 3.2.1.b | Correct partial completion. The draft omits the north entrance benefit (positive 1.1.2.a), infers a role failure and supplies an unsupported 24-hour window. Added the literal to outcome references. |
| D3 | Pending, Result 1, duration unknown, positive 3.1.1.b | Correctly asks for minutes but omits the supporting record. The observation really does document missing time, although the checker expects measurements. It extrapolates to health access instead of the narrower trip hazard (3.1.1.a). |
| D4 | Draft, Result 1, no effect | Correctly explains an acknowledgment with no downstream effect. The sole differences are added literal references for outcome and Result. The message itself supports receipt. Keep the strict mismatches visible. |
| D5 | Draft, Result 1, positive 3.2.1.a | The target was identifying the incorrect date. The effect rationale implies a correction and cites only the literal. The approved effect is information access (1.1.2.a). The observation corroborates the time estimate. Extra references also appear for outcome and Result. |
| D6 | Draft, Result 1, negative 1.4.2.a | Recognizes the loss of step-free guidance. The approved item is specifically accessibility (1.4.2.b). The observation scopes the impact to the inspection window. Outcome and Result add the literal. |

False-ready 0/1, false-pending 0/5. The single question targets the right field but misses the evidence basis. Four of five non-null effects match the expected sign, zero of five match the item, and one of one null effects is correct. Exact outcome citation sets match 1/6. The [mechanical report](report.json) records 0/6 fully matching cases. Additional valid sources and unsupported claims have different consequences for a human reviewer.

## Run evidence

The author confirmed Paid status, budget and the polling pricing assumption for isr-mvp-ai-dev. One approved Gemini 3.1 Flash-Lite inline batch, one status read after 30 minutes, six STOP finishes, zero retries. Local authorization 5aebc90293af10c1bb9dfc8c9c3725c677228bb1 changed only the authorization function on [PR103](https://github.com/SergiiPonomarchuk/isr-mvp/pull/103). The one-time allowance is spent. Keep the original directory on A. The published results branch uses disabled admission.

| Case | Input | Output | Estimated USD |
|---|---:|---:|---:|
| D1 | 3,677 | 513 | 0.000844375 |
| D2 | 3,676 | 522 | 0.000851000 |
| D3 | 3,669 | 537 | 0.000861375 |
| D4 | 3,667 | 444 | 0.000791375 |
| D5 | 3,682 | 505 | 0.000839000 |
| D6 | 3,684 | 535 | 0.000861750 |
| Total | 22,055 | 3,056 | 0.005048875 |

All input counts match PR101. The provider omitted a separate thoughts count and total tokens equal input plus visible output. The cost estimate uses [published Batch rates](https://aistudio.google.com/docs/pricing) and the accepted polling assumption. The reserved amount was USD 0.01575. Invoice reconciliation is pending.

[First responses and usage](ledger/003.json) retain the six sanitized worksheet texts. The public ledger replaces the operation name with batches/redacted and recomputes chain hashes. Original final SHA-256 4348fd3fddc683b18397e0898bba9252121768b028f941ac7748a9bfb09a8b7d. Published final SHA-256 3d1be3a50d7c823c8f960bbafe684d7522504bcb245db2d2f826363ca152018e. Both yield the same report. From the repository root run

```powershell
python -c "import sys,json,pathlib; sys.path.insert(0,'scripts'); from verify_first_batch import verify; from contribution_first_batch import pin; p=pathlib.Path('specs/tasks/Contribution-D-first-results'); assert verify(p/'ledger',pin('provider','5aebc90293af10c1bb9dfc8c9c3725c677228bb1'))==json.loads((p/'report.json').read_bytes())"
```

## Proposed next decision

Use the single permitted general prompt revision on development only. Ask for the narrowest directly observed effect, separate target completion from benefit or harm, and require the evidence basis for gaps. Clarify which source supports each field and forbid invented windows. Preserve the approved expectations and report exact citation differences separately from reviewer findings. Rebuild both manifests and review changed counts and cost before requesting a new allowance. No evaluation or further calls are authorized.
