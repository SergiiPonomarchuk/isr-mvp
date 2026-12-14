# Fresh Contribution Free pilot results

[PR140](https://github.com/SergiiPonomarchuk/isr-mvp/pull/140) merged at `56bed5b1c566a216b095153c3b610202837c5065`. The author accepted the [simulated review](Contribution-fresh-case-simulated-review.md) for this run and authorized six Gemini 3.1 Flash-Lite requests at $0. The run used the [frozen request manifest](Contribution-fresh-case-fixtures/manifest.json).

## Execution

Cloud Billing showed billing disabled before and after the run. Model-specific Cloud Quotas reported 500 daily requests, 15 requests per minute and 250,000 input tokens per minute. Cloud Monitoring returned zero project-wide Gemini API requests since the Pacific reset and in the preceding five minutes before dispatch. The historical regression window returned its six known requests as a monitoring control. The scheduled Values run was outside the pilot window.

The runner reserved each case before sending. The six starts were between 10:09:24 and 10:11:22 Kyiv time on 14 December 2026, 22 to 25 seconds apart. Each call returned HTTP 200, STOP and the pinned model version. There were zero retries, provider probes, fallback calls or paid requests. The [sanitized first-response archive](Contribution-fresh-case-fixtures/first-responses.json) preserves exact candidate text, usage, body digests and local worksheets.

| Case | Input / output tokens | Worksheet | Source review |
|---|---:|---|---|
| F01 | 3,975 / 207 | Draft | Correct positive **10.3.2.b**. The claim covers the two keyboard submission paths in the audit. |
| F02 | 3,984 / 205 | Draft | **Wrong item.** Gemini chose decision transparency **8.2.1.a**. F02-E1 documents that two eligibility rules became knowable at checkout, which supports **3.2.1.a**. It does not document the publication of a decision. The third-party disclosure stayed outside the worksheet. |
| F03 | 4,080 / 198 | Pending | **Reversed sign.** Gemini selected **3.1.1.a** and described fewer hot-zone incursions but marked that benefit negative. The sign should be positive. Its period included only the later session, which triggered the scope flag. The validator correctly withheld duration and asked locally which of F03-E2 and F03-E3 was authoritative. |
| F04 | 4,079 / 255 | Pending | Correct negative effect with **1.4.2.a** and **1.4.2.b** both retained. The inline question asked the right distinction. It omitted the layout or accommodation record that would establish the answer. No premature draft occurred here. |
| F05 | 3,947 / 136 | Pending | Correct cited non-engagement. The validator kept the review flag and asked locally for minimum practice hours and the governing basis. |
| F06 | 4,215 / 371 | Pending | **Missing inclusion effect.** Positive **4.1.2.a** is supported. Gemini treated disputed induction completion as a choice between **1.3.1.a** and **1.3.1.b**. F06-E2 independently shows the residents took part through facilitated pairing, which supports positive **2.1.2.a**. Completion of the guided unit remains disputed between F06-E2 and F06-E4 and is handled by the local Result question. |
| **Total** | **24,280 / 1,372** | **6 valid worksheets** | **25,652 reported tokens, $0** |

## Disposition

The pilot failed the source-level acceptance criteria. All six requests bound and validated, and the expected two drafts and four pending states held. Three cases missed the expected item or sign. F04 preserved the ambiguity but its question missed the evidence-source requirement. The local validator asked the expected measurement questions on F03, F05 and F06. No reply bypassed review, produced an approved assessment or generated a scored vector. The simulated reference had prior exposure and these six synthetic cases are a bounded check of generalization.

For the next offline revision, distinguish publication of standing rules from transparency about particular decisions. Define direction as movement toward or away from the value described by the chosen taxonomy item. Treat incomplete delivery of the overall target separately from independently observed participation. Ask the model to name a specific source in a mapping clarification and to retain the scope and comparison period of cited observations. Preserve these six first replies as regressions for any revision.

## Status

- 2026-12-14. Completed the six authorized requests. Replayed every first response through the pinned local worksheet contract and checked the case evidence and expected dispositions. No rerun or additional provider requests authorized.
