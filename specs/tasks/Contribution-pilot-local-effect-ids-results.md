# Local effect-ID and digital privacy pilot results

PR136 merged at `edca75d218ba982c5a413175e405950665b36599`. Under the author's new $0 allowance, the one-shot runner sent the six exact [local-ID revision](Contribution-pilot-local-effect-ids.md) bodies once each, between 23:52 and 23:54 Kyiv time on 13 December 2026. It reserved each attempt before sending, with at least 21 seconds between request starts. There were no probes, retries, replacements, paid calls or provider-side publishing operations.

## Free project and usage

Cloud Billing was confirmed disabled twice before dispatch. The post-run administrative status read was rate-limited by Cloud Billing, so it did not independently confirm post-run status. No billing settings were changed, and the six Gemini replies completed normally. The project showed Free Gemini 3.1 Flash-Lite limits of 500 daily requests, 15 per minute and 250,000 input tokens per minute. Cloud Monitoring showed 517 project-wide generateContent requests since the Pacific reset and no recent activity. Rounding the aggregate to 518 and subtracting only the [48 verified 3.5-only-window calls](Contribution-assisted-free-pilot-results.md) conservatively bounded 3.1 usage at 470, leaving at least 30 daily requests for the six-call run. Values regeneration was idle with its next scheduled check after the pilot window. The monitoring metric is project-wide; the model attribution is from the timestamped ledger reconciliation.

| Case | Input / output tokens | Local status | Evidence review |
|---|---:|---|---|
| P01, market safety | 4,030 / 211 | Draft | General bodily-harm item 3.1.1.a with the observed decrease in close contacts. Keep the claim scoped to trial sessions. |
| P02, child safety | 4,110 / 217 | Draft | Child-safety item 7.1.1.a with decision and implementation references. The report of eliminating conflicts applies to the two observed junior sessions only. |
| P03, receipt | 3,987 / 161 | Needs evidence | Non-engagement and missing time are handled correctly. The model used the time_hours key but merely stated that the log lacked time. The required request for an active-time record or estimate basis was generated locally. |
| P04, ambiguous arrival | 4,041 / 327 | Needs evidence | It retained both access candidates and asked the distinguishing question. The top-level scope question duplicates the inline question. The evidence documents one affected visitor; the broader group still needs scoping. |
| P05, ballot sheet | 4,121 / 324 | Draft | Positive informed choice, 1.1.2.a, and negative digital privacy, 10.1.1.a, were kept as distinct effects with separate evidence. Neither ownership nor surveillance was inferred. |
| P06, assistance | 4,032 / 214 | Draft | Individual accommodation, 1.4.2.a, with the booking as evidence. The board's disclosure is outside the assessed actor's effect. |
| **Total** | **24,321 / 1,454** | **6 of 6 valid** | **25,775 reported tokens, $0** |

All six responses returned HTTP 200 and STOP from the expected model with exact request bindings. The validator assigned IDs to all six effects (P03 has no effect, and P05 has two). No response supplied an effect ID or an actor, referenced third-party evidence, or attempted to calculate or approve an assessment. The [first-response export](Contribution-assisted-free-pilot/local-effect-ids-first-responses.json) retains the exact candidate text, usage and local worksheets.

## Disposition

The revised contract passed structural validation and produced the expected four drafts and two pending cases. The selected items and directions also match the withheld reference. The full pilot gate still requires review of scope and evidence wording, and **P03 missed its predeclared model-generated evidence request**. Its local worksheet did generate that request and stayed pending. P04 successfully asked the required access clarification. Treat draft admission and semantic evidence quality as separate outcomes.

Local effect assignment and the P05 privacy mapping worked in this run. The remaining observed workflow problem is that the structured question can carry a statement about a missing fact without making an actionable request. Nothing was approved, scored or published.

The [offline measurement-question revision](Contribution-pilot-local-measurement-questions.md) assigns evidence requests to the local validator while preserving this pilot and its original criteria.

## Verification and status

- 2026-12-13. Completed the six authorized Free requests with no retries or paid calls. Sealed all first responses and checked binding, effect IDs, worksheet states and exact usage.
- Mocked transport rejected old manifest verification and old request bodies. The local Python suite ran 399 tests with four skipped. Local Node reported 466 passed, seven skipped and the six recurring E1 checkpoint failures.
