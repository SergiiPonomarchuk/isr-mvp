# Offline Gemini Batch adapter

2026-12-03. Author requested offline preparation after PR96, main 2e943fa. The [trial plan](Contribution-draft-assessment-trial-plan.md) governs all limits. Use only the twelve pinned controls. Keep the 16 deferred profiles outside this work.

1. Translate the approved worksheet renderer into v1beta REST bodies. Pin requests, count envelopes, batch bytes, sources and costs in a reproducible local manifest. Use a single reviewed prompt. Reserve the optional second development pass in the budget only. A revision requires a new manifest.
2. Simulate six counts and one inline job using supplied synthetic events only. Reserve before each operation. Persist the operation identity and first result before comparison. Exercise recovery, missing replies, malformed output, token ceilings, polling deadlines and version drift. Keep evaluation behind a freeze and simulated review.
3. Publish offline test evidence and budget for review. Provider access, a real transport, project confirmation, actual counts and execution admission require a subsequent author decision.

## Status log

- 2026-12-03 — Offline preparation authorized. Zero provider requests, input tokens, output tokens and spend.


## Review packet

Run `python scripts/contribution_batch.py` from the repository root to print the [manifest](Contribution-batch-manifest.json). The [adapter](../../scripts/contribution_batch.py) uses the standard library and v1beta REST JSON. Hash compact UTF-8 using the existing encoder and normalize CRLF to LF for source hashes. The manifest binds PR94 approval, five source files, each request and count envelope, and both inline jobs. Development is 92,034 bytes and evaluation is 92,271 bytes. Project and counts are unset. The reviewed Git commit must be pinned externally at execution admission.

The [Batch guide](https://ai.google.dev/gemini-api/docs/batch-api) and [REST reference](https://aistudio.google.com/api-reference/batch-api/batch-generate-content) describe POST models/{model}:batchGenerateContent, nested inputConfig.requests.requests and per-row metadata. The adapter accepts the documented output wrapper and the guide's direct inlinedResponses form. It maps by opaque key even if replies arrive out of order. The [count envelope](https://aistudio.google.com/api-reference/tokens/count-tokens) wraps the whole generation request including model, system instruction and schema. The [structured output](https://ai.google.dev/gemini-api/docs/structured-output) proposal uses responseJsonSchema, closed objects, required properties, arrays, enums and nullable unions. The [thinking setting](https://ai.google.dev/gemini-api/docs/thinking) is MINIMAL. One candidate, temperature zero, JSON MIME and maximum output 1,500. These checks compare local shapes to published documentation. Service acceptance of the exact schema, the returned version string and token accounting still require verification.

[Batch pricing](https://ai.google.dev/gemini-api/docs/pricing) checked 2026-12-03 for gemini-3.1-flash-lite at USD 0.125 input and 0.75 output per million. Six times (12,000 × 125 + 1,500 × 750) nanodollars gives USD 0.01575 per job. Two jobs reserve USD 0.03150. The optional revision brings the total to USD 0.04725 under USD 0.05. Keep the full reservation on uncertain replies. A new D prompt requires fresh D and H hashes and reconciliation of every earlier reservation before an additional job. This manifest only includes D and H.

## Verification and limits

Run `python -m unittest discover -s tests -p test_contribution_batch.py`. Seven [tests](../../tests/test_contribution_batch.py) cover request shape and manifest reproduction, development review and evaluation freeze, reordered results and restart, ambiguous submission, oversize counts, partial and surplus replies, version drift, missing usage, truncation, thought accounting and 48 half-hour reads. The simulated ledger uses exclusive files and virtual minutes. A lost acknowledgement blocks resubmission. A terminal read closes polling before interpretation. Preserve the directory on interruption. Synthetic answers are copied from the benchmark. Simulated review carries zero author authority.

Before actual use, review a separate transport and execution admission with an author-bound project, paid tier and budget confirmation, immutable run directory, trusted timing and review record, bounded counting and no retries. Require confirmation that counting covers the schema, administrative reads are free, and the output ceiling includes thinking. Stop if any limit cannot be established. Simulated identifiers, local flags and the synthetic text recorder are only for offline tests.

- 2026-12-03 — Offline adapter and manifest prepared for review. Seven focused tests passed. Trial usage remains zero.


## Approved offline revision, 2026-12-04

The author approved moving the same closed response schema into systemInstruction text. The [counting clarification](https://discuss.ai.google.dev/t/gemini-api-counttokens/188451) says generationConfig schemas are excluded from countTokens. This revision supersedes the PR97 schema placement and byte counts above. Keep application/json, all existing limits, evidence and judgments. Local validation now carries full responsibility for schema enforcement. Malformed first outputs are technical failures. No repair or retry.

Regenerate both job entries and their count and generation hashes. Verify identical instructions and user content in both envelopes, one complete schema in the instructions, and rejection of malformed responses before evaluation. This offline change precedes the first trial and consumes zero development passes.

- 2026-12-04 — Approved offline schema revision implemented. The [manifest](Contribution-batch-manifest.json) records 95,154 bytes for development and 95,391 for evaluation. All twelve count and generation hashes changed. Case keys, PR94 approval and budget match PR97. Eight adapter tests passed. Provider calls, token usage and spend remain zero. Actual counts are pending.
