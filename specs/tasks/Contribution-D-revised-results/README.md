# Revised development trial, 10 December 2026

**Stop before evaluation.** The [first pass](../Contribution-D-first-results/README.md) and [revised pass](report.json) both scored 0/6 strict matches. Valid worksheets fell from six to four. D3 was the only expected pending case and became a false ready. The [trial plan](../Contribution-draft-assessment-trial-plan.md) allows one instruction revision, now used, and requires stopping on technical failure. No repair, selective rerun or further calls. Author review is pending.

## Review of the unchanged first replies

| Case | Finding |
|---|---|
| D1 | The duration was the string `"1"`. Its magnitude matches one hour. The schema requires a number or a string in minutes divided by 60. Validation stopped there. The notice was classified as rule clarity (3.2.1.a) instead of information access (1.1.2.a). |
| D2 | The string `"0.5"` failed the same rule. The response also omitted the benefit of readable information at the north entrance despite partial completion. |
| D3 | Time was unknown and the model asked for a log, yet returned draft. It chose 3.1.1.b rather than 3.1.1.a for reduced trip risk. |
| D4 | The only strict difference was the extra literal citation for Result. The observation alone establishes completion. The empty effects list matched. |
| D5 | Time cited the observation in addition to measurements. The effect added the literal citation. The response described transparency (6.1.1.c) where the benchmark credits access to discrepancy information (1.1.2.a). |
| D6 | The response identified harm to people needing step-free access. It chose accommodation (1.4.2.a) where the benchmark specifies accessibility as standard (1.4.2.b). |

D1 and D2 observations beyond the duration errors are manual inspection. The verifier did not score those fields. The cases are synthetic and provide no estimate of performance on unseen cases.

## Accounting and replay

The author confirmed Paid status and available funds for isr-mvp-ai-dev, approved USD 0.01575 and accepted the assumption of no extra polling charge. The local wrapper pinned PR107 head b56595c1612348e1516f29976ecda5f72a9e914b, checked tracked sources and used the existing transport with the revised preparation and provider identity. The merged runner remains disabled for live use.

One gemini-3.1-flash-lite Batch submission, one status read after 30 minutes, six STOP finishes, zero retries and no new count requests. [Usage and responses](ledger/003.json) show 23,747 input and 3,172 output tokens. No separate thinking count was returned. Totals reconcile. [Batch prices](https://aistudio.google.com/docs/pricing) of USD 0.125 and 0.75 per million give USD 0.005347375 estimated, USD 0.01039625 across both jobs. Invoice reconciliation is pending. The reservation is consumed.

The original remains in contribution-revised-D-v2 on A. The published copy replaces the operation name with batches/redacted and recomputes ledger hashes. Original final digest `47d0ac9f2f46fdc1f3f910154e2fcb9b5c0f8c3cebc317ef0ae15c8962f0c38b`. Published digest `04cb2bafec7be4b36c733924544516e7139109ecedb77de0492ff3bce6de0f1d`. Both produce the same report. Replay from the repository root with

```powershell
python -c "import sys,json,pathlib; sys.path.insert(0,'scripts'); import contribution_revised_batch as v; p=pathlib.Path('specs/tasks/Contribution-D-revised-results'); identity=dict(v.pin(),mode='provider',revision='b56595c1612348e1516f29976ecda5f72a9e914b'); assert v.verify_prepared(p/'ledger',identity,v.prepare())==json.loads((p/'report.json').read_bytes())"
```
