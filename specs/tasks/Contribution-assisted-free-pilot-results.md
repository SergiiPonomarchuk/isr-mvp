# Six-request free-tier Contribution pilot results

PR130 merged at `a826ed62a55873bd029f388bc7acf32530cba6c2`. The author approved the exact [six-case pilot](Contribution-assisted-free-pilot.md), a $0 ceiling and no retries. All six requests went to the pinned Gemini 3.1 Flash-Lite route on 13 December 2026, 23:10 to 23:12 Kyiv time. The local ledger reserved each request before sending and retained each first response. Starts were at least 22 seconds apart. There were no probes, counts, retries, other models, or publication operations.

## Free-project check

Cloud Billing reported disabled before and after execution for the selected Gemini project. The model-specific Cloud Quotas entries for the Free tier showed 500 daily requests, 15 requests per minute and 250,000 input tokens per minute. Project-wide monitoring reported 499 generateContent requests since the Pacific reset and no recent requests. The local model-specific regeneration ledger showed 416 reservations for 3.1 and 84 for 3.5. To account conservatively for shared usage, the check rounded the project count to 500 and credited only 48 successful calls from a window that the local ledger records exclusively as 3.5 attempts. That left at least 48 of the 500 daily 3.1 calls available for the six-request pilot. The scheduled Values runner was idle and its next slot was after the pilot window. Monitoring's aggregate request metric does not directly identify the model. The conservative headroom calculation used the independently timestamped ledger.

## First-response results

| Case | Input tokens | Output tokens | Local validation result |
|---|---:|---:|---|
| P01, market safety | 3,534 | 910 | Effects and a non-engagement rationale both supplied |
| P02, child-safety closure | 3,609 | 752 | Candidate taxonomy item is the request hash |
| P03, receipt with missing duration | 3,501 | 226 | Citation is the request hash |
| P04, uncertain accessibility mechanism | 3,543 | 940 | Effects and a non-engagement rationale both supplied |
| P05, information and privacy effects | 3,614 | 940 | Effects and a non-engagement rationale both supplied |
| P06, individual assistance and third-party disclosure | 3,638 | 751 | Candidate taxonomy item is the request hash |
| **Total** | **21,439** | **4,519** | **0 of 6 valid worksheets** |

All responses returned HTTP 200, STOP, and the expected model version. Total reported tokens were **25,958**. Spend was **$0 on the verified Free project**. The [sanitized first-response bundle](Contribution-assisted-free-pilot/first-responses.json) preserves the exact candidate text and usage. It excludes keys and credential metadata.

## Human review and interpretation

The pilot **failed**. All 60 string values outside the request-binding field repeat that case's own binding hash, including fields intended for actor, item IDs, citations, explanation and evidence questions. That makes even replies that look like valid JSON unusable as semantic drafts. None entered review as an eligible worksheet. None were scored, approved or published. P03 still has a deterministic missing-duration flag in the local source record. There is no usable model flag for P04 or evidence-based mapping to adjudicate for the four intended drafts. False readiness did not occur because all six responses were rejected. The pilot cannot establish whether a readable response would classify the cases correctly.

The frozen request's provider schema used a singleton enum for the request binding while leaving the other string fields unconstrained. The repeated value points to that binding/schema interaction as a hypothesis. This run cannot isolate whether constrained decoding or prompt interpretation caused it. Before proposing another allowance, prepare an offline schema comparison in which the binding is an ordinary string and exact equality is still enforced locally. Keep the first responses, hashes and semantic pass criteria. No body was altered and no response was repaired or sent again.

The [offline schema audit](Contribution-assisted-free-pilot-schema-revision.md) later confirmed that the original builder emitted the hash enum on 13 fields in each actual request. The first responses and original request pins remain preserved.

## Implementation and verification

[Dispatcher](../../scripts/run_contribution_free_pilot.py) and [mocked transport tests](../../tests/test_contribution_free_pilot_transport.py) cover exact body order, durable reservation, Free and quota gates, minimum pacing and stop on transport, quota, authentication or model failure without retry. The run ledger is local and one-shot. The local Python suite ran 385 tests with four skipped. Local Node reported 466 passed, seven skipped and six recurring E1 checkpoint failures. There were no further Gemini requests after the six attempts.

## Status

- 2026-12-13. Used all six approved free requests and sealed all first responses. Local validation rejected all six. No rerun or revised provider request is authorized by this result.
