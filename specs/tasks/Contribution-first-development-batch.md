# First development batch for Contribution drafts

2026-12-04. Proposed after PR101 at `cccc9537f5d4704b0af55a924540fbe067ea7fe9`. The [trial plan](Contribution-draft-assessment-trial-plan.md), [PR98 schema revision](Contribution-batch-offline.md) and [completed counts](Contribution-count-only.md) govern this step. The author approved section 2 after merging PR102. A paid submission needs a separate decision on the reviewed runner and its allowance.

## 1. Verified inputs and proposed reservation

Rebuilt the [manifest](Contribution-batch-manifest.json) and compared the six [receipts](Contribution-development-counts.json) with the exact count and generation hashes. D1 through D6 contain 3,677, 3,676, 3,669, 3,667, 3,682 and 3,684 input tokens respectively. Reuse those counts only for the identical requests. The one-time count allowance is spent.

| Artifact | SHA-256 |
|---|---|
| Manifest, LF normalized | `6732e6195c3fbbc30285ff3cb00f896d97aafff4a68d85750bfbcc79f2c73547` |
| Receipt file, LF normalized | `ddef9a40655a66ac259b2feb9680f4d8d3f46a8f982eea5f0ab1dc573622124e` |
| D job, 95,154 compact UTF-8 bytes | `d36d3c6baac719e0d40dd1ac3ffd1492d79f7165dc6fe6697a621f2f57bd980d` |

One inline v1beta Batch job on isr-mvp-ai-dev, model gemini-3.1-flash-lite. Six independent first responses, one candidate each, temperature zero, minimal thinking, JSON mode with schema in system instructions. Use the pinned body verbatim. Keep examples, expected answers, case labels and review feedback outside the prompt.

[Google Batch pricing](https://aistudio.google.com/docs/pricing) checked 2026-12-04 gives USD 0.125 per million input and 0.75 per million output tokens. At measured input and the proposed combined output cap, 22,055 Г— 0.125 / 1,000,000 plus 9,000 Г— 0.75 / 1,000,000 gives USD 0.009506875. Reserve the original USD 0.01575 for the whole job before dispatch, counting 12,000 input and 1,500 output per case. The broader USD 0.05 proposal grants no spending authority.

## 2. Approved offline implementation

1. Build a development-only runner with disabled admission. Recompute all three hashes and six receipt bindings before loading credentials. Refuse altered sources, project, model, count, prompt, configuration, job bytes or scope. Pin the reviewed runner externally. Use the existing file-only loader and fixed HTTPS host. Keep the detached preview, application, profiles and evaluation outside the run.
2. Test one POST and bounded GETs with a fake connection and clock. Check the serialized body, single endpoint, response size limit, timeout, no redirects, no automatic retry, and no credentials in logs. Use a new fixed directory on A shared by worktrees. Persist the reservation exclusively and flush it before submitting. Bind the returned operation name to that reservation and permit reads only on the matching batch resource.
3. Persist each read reservation, timestamps and deadline before polling. Resume only a known pending job with an intact ledger. Never resubmit. Stop on uncertain dispatch, torn records, an interrupted read, identity drift, unexpected state, transport error or deadline. Preserve the full reservation on uncertainty. Exercise concurrent starts and process interruption at each boundary.
4. Retain sanitized first texts, per-key finish status, returned model version, usage including thinking and cost before comparison. Reject missing, repeated and foreign keys, malformed content, truncation and usage anomalies. Keep failures and unrun cases visible. Test reversed order, partial success, provider errors and lost replies. Verify the six rows independently from saved evidence. No repair, scoring, publication or fallback.
5. Run focused, Node and Python tests and present a separate implementation PR with exact commit, mock evidence, proposed run directory and authorization scope. Keep the live path disabled.

## 3. Conditions for a later paid decision

Confirm Paid tier, available budget, key association, exact model availability and rates. Confirm the 1,500 limit covers visible and thinking tokens for this model. The [Google forum discussion](https://discuss.ai.google.dev/t/gemini-3-1-pro-preview-does-maxoutputtokens-include-thinking-tokens/198591) addresses another model. The [Batch guide](https://aistudio.google.com/docs/batch-api) describes polling and a 24-hour target. Explicit confirmation that status and result reads are free remains open. Resolve both billing questions before execution or return to the author for a revised plan.

A later authorization would cover one D job and at most 48 status/result reads, spaced at least 30 minutes apart within 24 hours of submission. No additional counts, probes, second pass, evaluation, embeddings or production writes. If the job is still pending at the deadline, preserve its identity and stop. A local deadline does not cancel provider work.

Report valid drafts, false-ready and false-pending decisions with denominators, citations, operand and unit differences, effects and question adequacy. The author reviews all six for evidence support, affected groups and time windows. Stop after D. Any prompt revision or H evaluation requires a later decision under the original trial rules.

## Status log

- 2026-12-04 вЂ” Verified PR101 evidence offline. Planning used zero new provider requests and USD 0. Section 2 awaits approval.

## Offline implementation and reproduction

PR102 merged at ee5b387. The [runner](../../scripts/contribution_first_batch.py) uses the reviewed count and batch builders, the existing file-only loader and the fixed host. Its live entry calls a disabled authorization function first. Future admission must bind the exact reviewed runner externally and verify tracked sources, including the verifier. The proposed single-use directory is A:/BackUp/isr-mvp/contribution-first-D-v1. A later authorization would cover one D POST, up to 48 matching GETs and the USD 0.01575 reservation. Section 3 still applies.

Run these from the repository root with Python 3.11.

```powershell
python -m unittest discover -s tests -p test_first_batch.py
python scripts/verify_first_batch.py specs/tasks/Contribution-first-batch-evidence
```

The four [saved events](Contribution-first-batch-evidence/000.json) cover a reservation, a pending acknowledgement, a read reservation and a reversed [synthetic response](Contribution-first-batch-evidence/003.json). Each file is exclusively created and flushed. Every event binds its predecessor and its own payload. A pending acknowledgement permits a later poll. An outstanding reservation, malformed chain, failed operation or terminal result prevents further dispatch. Retain the entire directory on failure. The chain detects torn entries and internal gaps. It relies on preserving the directory against deletion or rollback.

The [verifier](../../scripts/verify_first_batch.py) reads the ledger offline, matches opaque keys to all six cases, independently checks input counts and usage arithmetic, then reuses the approved worksheet comparison. The [expected report](Contribution-first-batch-mock.json) uses copied benchmark judgments with 500 simulated visible and 100 simulated thinking tokens per case. Its cost field is a test value. The six clean rows demonstrate comparison and accounting only. Reviewers still judge citation support, question quality, population and time scope. The [tests](../../tests/test_first_batch.py) cover concurrent starts, interruption, time limits, partial and malformed outcomes, drift and disabled admission.

- 2026-12-04 — Section 2 implemented and exercised offline. All 13 focused tests passed. Zero new provider requests, output tokens or spend. Paid execution awaits separate review and authorization.

- 2026-12-04 - Author approved one paid D batch and polling assumption. [First results](Contribution-D-first-results/README.md) verified. One submission, one status read, 22,055 input and 3,056 output tokens. Estimated USD 0.005048875. Allowance spent. Zero of six fully matched. Await author review.
