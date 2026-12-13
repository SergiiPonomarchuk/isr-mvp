# Revised question-contract Contribution pilot results

PR134 merged at `aad84fd7339075f8a93c122897e0f7cd1358d5af`. The author approved the six pinned [question-contract bodies](Contribution-pilot-question-contract.md) with a $0 allowance and no retries. The six requests ran once each on 13 December 2026, 23:39 to 23:40 Kyiv time. The one-shot ledger recorded the new manifest pin and reserved each request before sending. Every start was at least 21 seconds after the preceding start. No probe, retry, fallback or additional Gemini request was sent.

## Free project and usage

Cloud Billing reported disabled before and after the run. Cloud Quotas showed a Free limit of 500 requests/day, 15 requests/minute and 250,000 input tokens/minute for the exact model. Cloud Monitoring showed 511 project-wide requests since the Pacific reset and no recent requests. The [earlier reconciliation](Contribution-assisted-free-pilot-results.md) established at least 48 Flash-Lite 3.5 successes within a separate window. Rounding the total to 512 and subtracting only those 48 gave a conservative upper bound of 464 requests for 3.1 and at least 36 remaining. Values regeneration was idle and scheduled after the pilot window. The accounting uses aggregate cloud usage and the independently timestamped ledger rather than treating the cloud measure as model-specific.

| Case | Input / output tokens | Local result | First-response review |
|---|---:|---|---|
| P01, market safety | 3,879 / 214 | Draft | Selected only general harm prevention and cited the observed reduction in close contacts. It did not claim injury counts. |
| P02, child safety | 3,965 / 233 | Rejected, identifier | Selected child safety and cited the decision and implementation. It used `7.1.1.a` as an effect ID. The taxonomy item is valid in the candidate list but the local identifier grammar excludes dots in effect IDs. |
| P03, receipt | 3,845 / 163 | Needs evidence | Preserved non-engagement and used the valid time_hours key. The supplied prompt describes the absent log field without asking for a record or estimate. Local derivation generated the actionable request. |
| P04, ambiguous arrival | 3,897 / 338 | Needs evidence | Retained both accessibility candidates and asked the distinguishing question. The top-level scope question repeats it. The reply describes the scope as visitors needing step-free access, while the observation gives one visitor's difficulty and leaves the actual arrangement unclear. |
| P05, ballot sheet | 3,977 / 411 | Rejected, identifier | Preserved the positive information and negative privacy directions but used dotted effect IDs. Its privacy candidates address data ownership and surveillance, not the evidenced online disclosure. The privacy candidate 10.1.1.a was absent. |
| P06, individual accommodation | 3,877 / 224 | Rejected, identifier | Selected the expected individual accommodation and cited the booking. It excluded the board disclosure and made no approval claim. It used a dotted taxonomy code as an effect ID. |
| **Total** | **23,440 / 1,583** | **3 of 6 valid** | **25,023 reported tokens, $0** |

Every response was HTTP 200 with STOP, the expected model version and exact request binding. The [first-response export](Contribution-assisted-free-pilot/question-contract-first-responses.json) preserves exact candidate text, parser outcomes and usage metadata. No corrections were applied and no response was scored, approved or published.

## What changed in the observed replies

All top-level question keys were valid. Both responses that offered two candidates supplied an inline clarification. No response included another actor or cited a third-party observation. In particular, P06 retained the coordinator's assisted arrival without importing the separate board disclosure. Those were the repeated problems the new contract targeted.

The pilot still failed the all-six pass criterion. Only one draft and two correctly pending worksheets entered the local review queue. The remaining three were rejected at the effect identifier check. The model-facing schema permitted a string for id without expressing the local grammar, so Gemini sometimes reused the dotted taxonomy label. The three invalid replies are forensic evidence only. Separately, P05's privacy mapping needs semantic correction, and P03's model question needs a concrete request for evidence even though the local gate kept it pending.

For future offline design, effect IDs can be assigned by local code since the question contract no longer uses model-generated effect IDs as question keys. That would remove this format mismatch while retaining taxonomy validation, exact request binding and actor-scoped evidence. The remaining evidence-quality problems should be checked independently. This run does not authorize another request.

The [offline local-ID revision](Contribution-pilot-local-effect-ids.md) tests this change and clarifies the privacy mapping without editing those first responses.

## Verification and status

- 2026-12-13. Completed the six-request question-contract replay. All first results are sealed. No retries, no paid requests and no publication.
- Offline transport tests verified the new manifest and rejected old verification and request bytes. The Python suite ran 394 tests with four skipped. Local Node reported 466 passed, seven skipped and the six recurring E1 checkpoint failures.
