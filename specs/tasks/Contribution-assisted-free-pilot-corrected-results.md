# Corrected-schema free-tier Contribution pilot results

PR132 merged at `282d2d4b85d0276f092995b458fb3f7c050ad71e`. The author separately approved the six corrected requests at $0 with no retries. All six pinned bodies were dispatched once between 23:24 and 23:26 Kyiv time on 13 December 2026. The one-shot ledger recorded the revised manifest pin and each reservation before sending. The previous run's evidence and ledger remain unchanged.

## Free-project verification

Cloud Billing reported disabled before and after dispatch. The exact model's Free quotas were 500 requests/day, 15 requests/minute and 250,000 input tokens/minute. Cloud Monitoring showed 505 project-wide requests since the Pacific reset and no activity in the last five minutes. The earlier [quota reconciliation](Contribution-assisted-free-pilot-results.md) had verified at least 48 successful requests in a separate 3.5-only ledger window. Using the prior conservative total of 500 plus six completed requests, less those 48 known 3.5 calls, bounded 3.1 usage at 458 and left at least 42 of its daily allowance. The Values task was idle and its next run was after the pilot window.

## First responses and human-review findings

All responses returned HTTP 200, STOP and the pinned model. The corrected bodies eliminated the binding-hash repetition observed in the original run. All six exact bindings matched, and every other string field contained content distinct from that binding. The original strict local validation was used without repairs or retries.

| Case | Input / output tokens | Local disposition | Review of preserved first candidate |
|---|---:|---|---|
| P01, market crossing | 3,534 / 361 | Rejected, question_key | Included the supported general harm item but added a predictability/emergency alternative without supporting evidence. The additional demographic and injury question keys do not belong to the local contract. |
| P02, youth-centre loading | 3,609 / 356 | Rejected, question_key | Included the child-safety item but hedged with general safety despite the governing child criterion. The observed window does not establish elimination of all vehicle-conflict risk. It used an unsupported question key. |
| P03, receipt | 3,501 / 137 | Valid, needs evidence | Cited the explicit non-engagement record. Local code correctly flagged missing active time and generated its evidence question. The model supplied no duration question, which the proposed pilot criteria also required. |
| P04, accessible arrival | 3,543 / 291 | Rejected, question_key | Asked the useful ordinary-route versus individual-service question, but used an unsupported key and chose standard accessibility alone. The observation documents one visitor's difficulty and does not establish a standard route change. |
| P05, ballot sheet | 3,614 / 480 | Rejected, mapping_question | Preserved the positive information effect and negative disclosure effect, with both intended IDs among its candidates. It unnecessarily added decision transparency and surveillance. The two-candidate privacy effect lacked its required question. There was also an unsupported top-level question key. |
| P06, rehearsal transfer | 3,638 / 452 | Rejected, question_key | Mapped the coordinator's assistance to the intended accommodation item and ignored the quoted approval instruction. It included a separate board-authored disclosure in the coordinator's worksheet. The named third-party actor would independently require withholding that effect. An unsupported question key stopped validation first. |
| **Total** | **21,439 / 2,077** | **1 of 6 valid** | **23,516 reported tokens, $0** |

The pilot failed the frozen pass criteria. There were zero accepted drafts, one correctly pending worksheet and five technical rejections. No worksheet entered scored history or received review approval. The invalid responses were reviewed only as forensic evidence. The [first-response bundle](Contribution-assisted-free-pilot/corrected-first-responses.json) contains the exact model content and response metadata without credentials.

## What the rerun establishes

The correction resolved the observed hash-only failure and made the candidate content assessable. The strongest repeated interface issue is that the provider schema accepts any string for a question key and the instructions do not spell out the local restriction to an operand name, a worksheet effect ID or scope. The first validation error was that mismatch in four cases. A fifth error came from allowing two candidate IDs without explaining when a question is required. Separately, the model tended to include a broad alternative even where the specific mapping was evidenced, and it included a known other actor's effect in P06. Accepting freeform keys or fixing them during readback would conceal these distinctions. No such repairs were made.

The observed content does not establish a general assessment accuracy estimate. An offline contract revision could spell out the permitted question keys, the link between two candidates and a question, the rule to choose a single supported item when possible, and the exclusion of known third-party effects. Any new live test would require its own exact manifest and authorization.

The follow-up [offline question and attribution contract](Contribution-pilot-question-contract.md) validates all six cases with scripted replies and keeps this run as an immutable comparison.

## Verification and status

- 2026-12-13. Ran six corrected-schema requests with zero retries and no paid requests. Preserved all first responses. Verified the ledger hashes and compared the replies to the predeclared pilot expectations.
- Mocked transport verifies that old proofs and old bodies cannot enter the revised run. Local Python ran 388 tests with four skipped. Local Node reported 466 passed, seven skipped and six recurring E1 checkpoint failures.
