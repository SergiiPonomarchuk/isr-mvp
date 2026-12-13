# Local measurement-question live regression

PR138 merged at `1347bd58059fd5b328c054833653eb336043c0fb`. The author approved the six-request Free regression. The one-shot runner used the exact [offline revision](Contribution-pilot-local-measurement-questions.md) and reserved each case before sending. Six calls ran between 00:20 and 00:22 Kyiv time on 14 December 2026. Calls started at least 21 seconds apart. There were no retries, probes, paid calls or publication operations.

## Project and allowance

Billing was confirmed disabled both before and after dispatch. The project had model-specific Free limits of 500 requests/day, 15/minute and 250,000 input tokens/minute. Cloud Monitoring counted 523 project-wide generation calls in the current Pacific quota day. Rounding to 524 and subtracting only the [48 calls established in the separate 3.5 window](Contribution-assisted-free-pilot-results.md) bounded 3.1 requests at 476 and left at least 24 before dispatch. The project showed no recent calls and Values regeneration was idle with its next check outside the pilot window. This combines the provider's aggregate counters with the model-specific local reconciliation.

## Exact first responses

All six returned HTTP 200 and STOP from the pinned model, with exact request bindings, locally assigned effect IDs and no model-generated top-level question field. The [first-response evidence](Contribution-assisted-free-pilot/local-measurement-questions-first-responses.json) contains their original candidate text, metadata and local worksheets.

| Case | Input / output tokens | Worksheet | Review point |
|---|---:|---|---|
| P01, market safety | 3,942 / 200 | Draft | General safety 3.1.1.a. The cited observation shows close contacts falling from eleven to two. Narrow the model's reference to preventing violence to fewer close contacts and associated bodily-harm exposure. |
| P02, child safety | 4,030 / 210 | Draft | Child safety 7.1.1.a. The model cites both the governing child-safety criterion and implementation. Scope the absence of conflicts to the two observed junior sessions. |
| P03, receipt | 3,911 / 124 | Needs evidence | Model supplies cited non-engagement only. The local validator asks for active duration in minutes and a dated work record or documented estimate. Nothing is invented and the case stays pending. |
| P04, ambiguous arrival | 3,956 / 246 | Needs evidence | The model retains both accessibility items and asks inline whether the arrangement was individualized or part of standard step-free provision. The source documents one visitor's difficulty. Verify the affected group before approving. |
| P05, ballot sheet | 4,039 / 312 | Draft | Positive informed choice 1.1.2.a and negative digital privacy 10.1.1.a, each with its own evidence. |
| P06, assisted arrival | 3,949 / 207 | Draft | Individual accommodation 1.4.2.a. The assessed actor's booking supports the effect. The other actor's disclosure stays out of the worksheet. |
| **Total** | **23,827 / 1,299** | **6 of 6 valid** | **25,126 reported tokens, $0** |

## Regression disposition and next evaluation set

The specified regression checks passed: four drafts, two correctly pending worksheets, exact local measurement-question ownership for P03, and an intact model mapping question for P04. All six item/direction sets match the frozen reviewer reference. The first responses contain no false ready, attempted approval or cross-actor effect. The narrative wording and scope observations above remain for human review. No assessment was approved, scored or published.

These six cases have been used across prompt revisions. They provide a regression result for the worksheet workflow, not an estimate of accuracy on unseen inputs. Use a genuinely fresh synthetic set and human adjudication for the next evaluation. Any additional provider stage needs its own approved manifest and allowance.

## Verification and status

- 2026-12-14. Completed and sealed six Free first responses, with zero retries and no paid calls.
- The mocked transport rejected the prior manifest proof and prior request bodies, then exercised all six new bodies and the resulting dispositions. Local Python ran 405 tests with four skipped. Local Node reported 466 passed, seven skipped and the six recurring E1 checkpoint failures.
