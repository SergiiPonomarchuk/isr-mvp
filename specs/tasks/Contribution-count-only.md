# Development token counting

2026-12-04. The author approved preparing the integration and testing it offline. Follow the [trial plan](Contribution-draft-assessment-trial-plan.md) and [revised adapter](Contribution-batch-offline.md) at PR98 main bea7bc1. Scope is D1 through D6, in order, with the full schema in system instructions.

1. Rebuild the [manifest](Contribution-batch-manifest.json) and verify its LF-normalized SHA-256, source hashes, and all six request and count digests before dispatch. Support only the pinned Gemini countTokens endpoint. Use standard HTTPS with one attempt per case and no redirects. Supply a fake connection during testing.
2. Persist the run identity and reserve each call exclusively before dispatch. Reject reuse after interruption. Retain only case, model, manifest and request bindings, status and integer counts. Stop on ambiguous transport, non-200 response, malformed or duplicate JSON, or total outside 1 through 12,000. Preserve partial outcomes. Accept receipts for reuse only after complete verification.
3. Exercise the complete path with local responses, run both repository suites and submit for review. Leave the live entry point disabled. Provider authorization requires a reviewed runner revision, confirmed project and key-loading path, durable run location and separate six-count allowance. No generation, evaluation traffic, profiles or application changes.

## Status log

- 2026-12-04 — Offline preparation approved. Provider requests and spend zero.


## Reproduction and review

Run `python scripts/contribution_count.py` from the repository root for a temporary simulation. Each 12,000 value is a constructed upper-bound answer. The [runner](../../scripts/contribution_count.py) sends the exact pinned body to an injected connection. The CLI supplies only a mock. The [tests](../../tests/test_contribution_count.py) also capture standard-library HTTPS serialization before socket use. Run `python -m unittest discover -s tests -p test_contribution_count.py`.

The manifest digest is 6732e6195c3fbbc30285ff3cb00f896d97aafff4a68d85750bfbcc79f2c73547. Only POST to the v1beta gemini-3.1-flash-lite countTokens path is constructed. Each exchange has a 30-second socket timeout and a 64 KiB response limit. An exclusive directory, per-case reservations, completion hashes and verified receipts exercise recovery. A failed or interrupted directory stays closed. The CLI discards temporary mock data on exit. Mock receipts carry no authority for a provider run.

Before actual use, bind a reviewed commit, approved project, existing credential loader and fixed durable directory to a single authorization. Review the live connection wiring and keep its receipts distinct from simulations. The six proposed checks are part of the trial's 18-count maximum. Evaluation remains behind development review and freeze.

- 2026-12-04 — Eight offline checks passed, including captured HTTP serialization, count limits, partial failure, replay refusal, invalid replies and disabled live access. Zero Gemini requests, measured tokens and spend.


## Connection preparation approved 2026-12-04

Implement the provider path behind a disabled, separately reviewed admission module. Require a full reviewed Git revision, confirmed AI Studio project identifier, fixed PR98 manifest, model and D1-D6 scope. Check reviewed source before loading credentials. Use the existing loader with a fixed checkout root and ignore environment overrides for this path. Keep existing callers unchanged. Use a fixed directory on A shared across worktrees, exclusive reservations and a distinct provider identity bound to the review. Validate all six payloads before any credential or network access. Cover blocked admission, receipt separation, repeated execution, interruption and the real connection constructor using mocks only. A later explicit authorization must name the project and reviewed revision. Leave the handoff paused.


### Review and operating boundaries

The [admission module](../../scripts/contribution_count_admission.py) ships with APPROVAL set to None. The CLI defaults to simulation. The count-development option checks the admission before loading the key or opening a connection. The verify-development option reads completed provider receipts locally. Mock and provider identities are distinct.

A future author decision must bind the full reviewed revision, confirmed AI Studio project ID, PR98 manifest digest, gemini-3.1-flash-lite, D1 through D6 in order, countTokens and allowance development-v1. The project ID is an author attestation. The API key's project cannot be established by inspecting a count result. Confirm the association before approval. A separate committed admission change is required. The runner compares tracked scripts and functions/ai-config.js to the reviewed revision, except the admission module, which must itself match HEAD.

The loader uses the fixed C:/isr-mvp checkout for the count path only. Its existing default environment behavior remains available to other scripts. The exclusive run location is A:/BackUp/isr-mvp/contribution-count-D-v1 across worktrees. Preserve this directory even after a timeout or interruption. A failed attempt consumes its reservation. The receipt verifier checks the six bound records, completion hashes and run identity. The live path uses the same fixed POST and validation as the offline rehearsal.

- 2026-12-04 — Connection prepared with admission disabled. Fourteen focused tests passed, using a simulated credential source and HTTPS responses. Provider requests, measured tokens and cost zero. Subsequent provider access requires explicit author approval.

## Development counts completed 2026-12-04

The author approved six countTokens requests on isr-mvp-ai-dev. Local admission 9103f30 bound reviewed PR100 main cd109a7 and the PR98 manifest. All fourteen offline checks passed before use. The six sequential requests succeeded once each. Local verification read every reservation and receipt and independently matched the request hashes and receipt digests. The development-v1 allowance is spent. The results branch starts at PR100 with admission disabled. Preserve the exclusive directory on A. The separate local admission commit stays in the local repository.

[Verified receipts](Contribution-development-counts.json) give D1 3,677, D2 3,676, D3 3,669, D4 3,667, D5 3,682 and D6 3,684 input tokens. Total 22,055. All six fit the 12,000 per-request limit. Hash receipts using the compact UTF-8 encoding in contribution_trial_request.py, preserving key order. Reuse only for matching requests. Six of the proposed eighteen count operations have been used. Zero generation requests and zero output tokens. Count-only cost USD 0 under the [published clarification](https://discuss.ai.google.dev/t/gemini-api-counttokens/188451).

At the planned Batch rates, 22,055 input tokens and up to 9,000 output tokens would cost about USD 0.00951 for D. Keep the original USD 0.01575 reservation for that job. Generation and evaluation require separate decisions.
