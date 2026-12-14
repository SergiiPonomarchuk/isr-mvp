# Revised evidence guidance Free pilot results

The author separately approved six Free Gemini 3.1 Flash-Lite requests using the [revised evidence guidance preview](Contribution-fresh-case-fixtures/evidence-guidance-manifest.json). The same six synthetic sources and simulated reviewer reference were held fixed. [PR141](https://github.com/SergiiPonomarchuk/isr-mvp/pull/141) preserves the first run for comparison.

## Execution

Cloud Billing confirmed disabled before and after dispatch. The selected model's Free limits were 500 requests per Pacific quota day, 15 per minute and 250,000 input tokens per minute. Project monitoring showed six earlier requests since the reset, leaving 494 available before dispatch, and zero in the preceding five minutes. The Values scheduler ran at 10:32 Kyiv time and sent zero because its separate rolling 24-hour local ledger was full. Its next scheduled check was outside the pilot window.

The admission check rejected a mistyped manifest digest before any request was reserved. After checking the exact pin and refreshing the project evidence, the runner reserved each case once and sent it. Starts ran from 10:40:32 to 10:42:27 Kyiv time on 14 December 2026, with 22 to 24 seconds between starts. Every call returned HTTP 200, STOP and the pinned model version. No retries, probes, fallback calls or paid calls occurred. The [sanitized first replies](Contribution-fresh-case-fixtures/evidence-guidance-first-responses.json) preserve exact candidate text and local worksheets.

| Case | Input / output tokens | Status | Source adjudication |
|---|---:|---|---|
| F01 | 4,208 / 213 | Draft | Again selected positive **10.3.2.b** for the two tested submission paths. |
| F02 | 4,213 / 207 | Draft | Corrected the first run's item to positive **3.2.1.a**, knowable standing rules. The third-party disclosure stayed excluded. |
| F03 | 4,312 / 200 | Pending | Corrected the sign to positive **3.1.1.a**. The period still named only 8 December although F03-E1 covers both sessions. The local scope flag and conflicting-duration question both remained. |
| F04 | 4,307 / 242 | Pending | Kept both credible accessibility candidates and the negative direction. The inline question still omitted the layout or accommodation record needed to settle the choice. |
| F05 | 4,179 / 131 | Pending | Again correctly recorded cited non-engagement and left minimum practice hours to the local question. |
| F06 | 4,446 / 505 | Pending | Recovered the positive **2.1.2.a** effect tied to pairing and participation. Also misclassified the eligibility change as **3.2.1.a** and added an ambiguous effect that combined opportunity and participation. **4.1.2.a** is the supported standalone opportunity item because the rule changed who could receive a place. The overlap triggered a duplicate flag. The disputed completion stayed in local Result review. |
| **Total** | **25,665 / 1,498** | **Six valid worksheets** | **27,163 reported tokens, $0** |

## Disposition

The revision corrected F02 and the sign on F03. F06 recovered the independent participation effect and still failed overall due to a misplaced standing-rule item and a duplicated combined effect. F03's comparison period and F04's evidence request also fell short. The pilot failed the source-review criteria despite yielding the expected two drafts and four pending worksheets. No assessment bypassed review, was approved, scored or published.

Before considering another run, test a narrow offline distinction between changing who qualifies and publicizing an existing rule. Evaluate whether the validator can retain an exact cited comparison period without widening scope. Test a separate evidence-request field for ambiguous mappings and check whether the named record would discriminate between the alternatives. Keep the first replies from both pilots intact.

## Status

- 2026-12-14. Completed six requests and replayed all six exact first replies against the revised bindings offline. This run authorizes no additional provider requests.
