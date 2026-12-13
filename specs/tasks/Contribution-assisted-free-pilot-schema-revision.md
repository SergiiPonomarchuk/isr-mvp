# Offline revision of the Gemini worksheet schema

PR131 merged at `1c917c86a3b8c713b144e6680b882837a52c0205`. This revision addresses the [six first-response failures](Contribution-assisted-free-pilot-results.md). Provider requests, token usage and spend for the revision are all zero.

## Root cause in the sent bodies

The local worksheet schema builds many string fields from the same Python dictionary, defined as TEXT. The original Gemini body builder used deepcopy on that schema. A deep copy preserves the links between repeated references inside one object graph. Adding a singleton enum through the copied request_hash field therefore added the same enum to every field backed by the copied TEXT dictionary.

This is visible in all six exact original bodies. Each has **13** singleton enum placements containing the case's request hash. Besides request_hash, the hash constrains effect ID, actor, group, comparator, period, candidate item strings, statement, reference strings, question key and prompt, non-engagement reason and its reference strings. The nullable effect question and numeric direction have separate definitions. The recorded 60 content strings outside request_hash each conform to the accidental hash constraint on the relevant field. Thus the request builder itself supplied the repeated-hash constraints. There is no need to posit a provider-side enum propagation bug to explain them.

## Revised bodies and local gate

The preview now materializes an independent JSON tree and uses `{"type":"string"}` for request_hash. Comparing each pair of original and revised bodies gives exactly 13 singleton enum deletions and no other JSON differences. Each body is **988 bytes smaller**. The envelope, evidence, canonical taxonomy order, prompt, model, output limits and direction enum remain byte-for-byte or structurally identical as applicable. The six bindings themselves stay the same. The body SHA-256 pins are new and separate in the [revision manifest](Contribution-assisted-free-pilot/schema-revision-manifest.json). The original manifest and recorded first responses remain valid audit artifacts.

The existing worksheet parser still compares request_hash with the locally recomputed exact hash. It also still validates evidence IDs, taxonomy items, payload shape and readiness, and requires review. The enum's removal from the provider schema does not relax any local validation.

## Offline results

| Check | Result |
|---|---|
| Original request reproduction | 6/6 matched original manifest and stored request hashes |
| Revised request comparison | 6/6 plain hash strings with no other changes beyond the 13 enum deletions per body |
| Exact hash with constructed valid responses | 6/6 accepted for drafting or pending review |
| Empty, arbitrary, cross-case, space-suffixed or numeric hashes, missing keys, duplicate hash keys | 42/42 rejected across the six cases |
| Archived malformed first replies | 6/6 rejected for the original reasons |
| Expected local dispositions | P01, P02, P05 and P06 remained drafts. P03 stayed pending on duration and reviewed non-engagement. P04 stayed pending on the unresolved access mapping. |
| Provider traffic | 0 requests, 0 tokens, $0 |

The [machine-readable check](Contribution-assisted-free-pilot/schema-revision-offline.json) records each comparison. Mocks exercise the actual local worksheet validator and are separate from requests. These results establish the body change and local validator behavior. Model generation quality under the new schema remains untested.

Run `python -B scripts/prepare_contribution_free_pilot.py` for the offline revision preview, or add `--body P01` to see one exact revised body. Use `--original` for audit reproduction of the old bodies. The revised manifest is explicitly unapproved for execution. The existing transport remains tied to the original manifest and was not called.

## Status

- 2026-12-13. Verified the schema aliasing defect against all original body hashes, sealed six corrected preview bodies, and ran local acceptance and rejection tests. No new provider allowance or calls.
