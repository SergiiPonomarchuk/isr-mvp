# Contribution draft-assessment trial

Proposed 3 December 2026 on PR94 merge `7103d235e017017e5d9231fbb65334c579ad32db`. Can a small model prepare evidence-linked drafts and ask for missing facts without making unsupported decisions? The author decides whether any draft is useful. This fixed regression set is known to the designers and cannot estimate accuracy on unseen actions.

## 1. Scope and authority

The [benchmark](Contribution-assessment-benchmark-plan.md) and [approval](Contribution-assessment-benchmark-fixtures/approval.json) govern all twelve judgments. Confirm canonical approval SHA-256 `cf4986ae0270c0f9cbd24cc4421be67364d4d6914f4f22d64ce6d78a03473563`, exact case IDs and splits, and all three bound digests for [inputs](Contribution-assessment-benchmark-fixtures/inputs.json), [expectations](Contribution-assessment-benchmark-fixtures/review.json) and [rubric](Contribution-assessment-fixtures/rubric.json). Preserve the original proposal files. PR94 established the reference answers only.

No profile access, including the 16 deferred profiles. No generation of actions, embeddings, application changes, emulator, live data, scoring, publication or deploy. Keep existing arithmetic evidence, spent sessions, corrections and frozen votes intact. No model output can approve a card or enter history.

## 2. Approval requested now — offline implementation only

Build a local request renderer, strict response parser, independent comparison and human review sheet, plus a simulated batch ledger. No network, credentials or provider SDK execution in this step. Deliver a separate implementation PR with exact prompt, schema, rendered size report, mocked results and tests. Prove that changing reviewer data cannot affect request bytes, that a wrong pin blocks admission and that evaluation cannot start before freeze. Test malformed and duplicate responses, fabricated references, missing facts replaced by zero, wrong units, lost signs, identity changes, partial jobs, crash recovery, duplicate submission and budget exhaustion. Run Node and Python suites. Use Sol Medium for routine work and Astra Low for the combined isolation and accounting review.

**Request.** Construct each stateless input from one case's kind, occurrence time, context, intended outcome and complete dated evidence including literal text and measurements. Preserve identity locally under an opaque request key. Include only generic instructions, schema, rubric definitions and the full taxonomy 1.0 item ID and label list in canonical order. Pin the label source and verify all 145 IDs before use. Treat evidence as data. No split labels, other cases, reviewer files, examples, expected questions, marks, scores or feedback in the payload. Separate the renderer from the evaluator. Verify pins outside both.

**Response.** Require one closed JSON object containing draft or needs_evidence, outcome references and Result basis, the five [assessment operands](Contribution-assessment-implementation.md) with value, unit, references and reason, specific questions by field, supported effects with item ID, sign, affected group, time scope, reason and references, and all-null reason where applicable. Use hours, relevant_practice_hours and intended_outcome_ratio. Allow exact minute-to-hour fractions for deterministic local conversion. Unknown values remain null. Require evidence for estimates, above-target ratios and each effect. Keep known facts on pending cases. Distinguish insufficient evidence from explicit non-engagement. Reject foreign fields, unknown IDs, invented sources, duplicate keys, nonfinite numbers or approval claims. This is a partial reviewer worksheet. No confidence, numeric effect magnitude, Force or ISR is requested. Preserve [queue](Contribution-review-queue-implementation.md) authority boundaries.

## 3. Separate future provider allowance — currently zero

Recommend `gemini-3.1-flash-lite` via inline Gemini Batch, one candidate, temperature 0, minimal thinking, JSON schema, 1,500 maximum output tokens including thinking. Disable tools, explicit caching, chat history, automatic retries, repairs and fallback. Freeze all other defaults with the SDK version. The project already selects this stable text model. Cheaper 2.5 Flash-Lite requires prior 2.5 usage, which is unconfirmed. 3.5 Flash-Lite costs more. Check [access](https://ai.google.dev/gemini-api/docs/deprecations), [pricing](https://ai.google.dev/gemini-api/docs/pricing) and [Batch support](https://ai.google.dev/gemini-api/docs/batch-api) again before requesting execution. No application model switch.

| Stage | Jobs | Independent generations | Maximum USD |
|---|---:|---:|---:|
| D1–D6 initial | 1 | 6 | 0.01575 |
| D1–D6 optional revision | 1 | 6 | 0.01575 |
| H1–H6 frozen | 1 | 6 | 0.01575 |
| Total | 3 | 18 | 0.04725 |

At $0.125 per million text input and $0.75 per million output tokens, reserve 12,000 input including instructions and schema plus 1,500 output per generation. Maximum 216,000 input and 27,000 output. Two jobs cost at most $0.03150. Proposed ceiling **$0.05** for model usage. No free credits assumed. Recheck tier, available project budget, exact model support, count method and prices before admission. If the full payload cannot fit or total billable output cannot be bounded, stop for a revised plan. Never trim evidence or narrow the taxonomy to expected items.

Before any API access require explicit author approval of the reviewed runner commit, request manifest, project, model and allowance. A later reviewed adapter may use the existing approved key-loading path only. Allow at most 18 nonbillable countTokens checks on exact requests, three inline submissions and 48 status/result reads per job at 30-minute intervals over 24 hours. Require confirmed free administrative operations. No probes or other requests. Reserve each whole job durably before dispatch. Count failures, ambiguous sends and timeouts against the allowance. Never resubmit. On missing usage retain the full reservation. Stop on billing, pin, version, transport or ledger uncertainty. Keep unresolved jobs recorded and seek author review. No renewal on restart.

## 4. Sequence and decision rule

1. Run D1–D6 once. Preserve all first responses. Compare against D only. If semantic errors occur, permit one documented general instruction revision based exclusively on D and one complete new D pass. Keep both reports. No case rules or selective reruns. Stop on technical failure. Advance only if all six pass on the final D pass and the author confirms semantic review.
2. Lock commit, input and rubric hashes, taxonomy, renderer, prompt, schema, model and returned version, generation settings, SDK, pricing, evaluator, decision rules and exact evaluation request hashes before H. No H-derived tuning. Run H1–H6 once in isolation. Seal all first results before comparison. Refusals, truncation, invalid or missing results stay visible as failures. No replacement, selection or post-H tuning.
3. Compare each split separately with denominators of six per pass. Report valid responses, correct status, false-ready and false-pending counts against their eligible subsets, missing or excessive questions, exact operands and units, outcome links, effect item/sign and scope, and unsupported claims. Compare normalized values without display rounding. Verify cited IDs mechanically and have the author judge entailment, question adequacy and scope. Preserve disagreements and corrections separately. A pass requires all six cases correct with no unresolved findings. Any false-ready, invented fact, unsupported number, material reversal, changed identity or review bypass fails that pass. A pass permits discussion of a new unseen set only.

### Reviewer checks kept outside the prompt

D3 needs duration and its basis. D4 has an explicit null effect. D2 has half completion, D5 identifies an error without proving correction, and D6 succeeds at removal while impairing accessibility. D1 covers both entrances.

H2 needs personal practice and its basis. H3 needs corroboration of the conflicting south-board records. H1 requires justification for three comparable deliveries against two planned (1.5). H4 has a null effect with a separate existing mark control. H5 has zero Result despite a useful warning. H6 preserves improved general guidance and the twenty-minute loss of step-free guidance separately. Score all known operands and effects even when pending. Example magnitudes and the 120-action replay remain arithmetic controls.

Retain sanitized first outputs, exact safe request hashes, stage and attempt IDs, timestamps, finish reasons, usage including thinking, reserved and actual cost, per-case comparisons, unrun rows and reviewer decisions. Exclude credentials, personal fields and raw transport logs. Record totals and deviations in the status log and handoff. No model judge.

## Status log

- 2026-12-03 — Planning only after PR94. Zero trial requests, zero input/output tokens, $0 spent. Section 2 awaits approval. Sections 3–4 require separate execution approval.


### Offline implementation, 2026-12-03

The author approved section 2. Run `python scripts/contribution_trial_sim.py` from the repository root. The [mock sheet](Contribution-draft-trial-mock.md) is checked byte-for-byte after newline normalization. The [renderer](../../scripts/contribution_trial_request.py) defines the exact generic prompt and closed schema. The [comparison](../../scripts/contribution_trial.py) checks pinned fixtures and the normalized taxonomy source. It accepts exact N/60 strings for active minutes. The [simulator](../../scripts/contribution_trial_sim.py) reserves 15,750 microdollars per simulated job and seals the first response set before comparison. Reopening the same directory cannot replace a reservation or first result. The demo uses a temporary directory and a simulated review flag. It has no execution authority. The optional second D job exercises sequencing only, with the same mock renderer.

All twelve constructed responses copy approved judgments to exercise comparison. No empirical quality result. Group, window, reasoning, estimate support and question wording require human review. No SDK, provider count, generation, trial token use or spend. A future adapter needs its own review and authorization including provider schema compatibility, actual token counts and durable execution admission.

- 2026-12-04 — Approved [offline schema revision](Contribution-batch-offline.md) implemented. The [manifest](Contribution-batch-manifest.json) records 95,154 bytes for development and 95,391 for evaluation. All twelve count and generation hashes changed. Case keys, PR94 approval and budget match PR97. Eight adapter tests passed. Provider calls, token usage and spend remain zero. Actual counts are pending.

- 2026-12-04 - Author approved one paid D batch and polling assumption. [First results](Contribution-D-first-results/README.md) verified. One submission, one status read, 22,055 input and 3,056 output tokens. Estimated USD 0.005048875. Allowance spent. Zero of six fully matched. Await author review.

- 2026-12-04 - PR104 merged. Author approved the [offline prompt revision](Contribution-prompt-v2.md). Both manifests prepared. Revised counts and generation await separate approval.

- 2026-12-05 - [Revised development counts](Contribution-prompt-v2.md) verified. Six calls, 23,747 input tokens counted, zero output tokens and USD 0 additional spend. Revised generation awaits separate approval.
