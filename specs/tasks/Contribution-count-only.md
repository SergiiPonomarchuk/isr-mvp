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
