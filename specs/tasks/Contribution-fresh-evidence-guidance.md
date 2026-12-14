# Offline evidence guidance revision for fresh Contribution cases

The [PR141 pilot](https://github.com/SergiiPonomarchuk/isr-mvp/pull/141) returned six structurally valid first replies and failed source adjudication. F02 confused standing rules with disclosed decisions. F03 described reduced harm exposure with a negative sign and narrowed the comparison period to the later session. F04 asked which arrangement was withdrawn without naming evidence to collect. F06 treated disputed target completion as a mapping question and missed participation that a separate observation verified.

The author approved the offline revision. Revise the instructions for this pinned fresh case set. Retain the six sources, 145-item taxonomy, rubric, provider schema, token cap, local effect identifiers, actor-scoped evidence and local measurement ownership. Add a separately versioned preview and leave historical bindings and first replies intact. Run corrected mocks and rebind copies of the six archived first replies only to test how the revised local contract handles unchanged content. Keep provider execution separately authorized.

## Status

- 2026-12-14. Offline guidance revision approved. Any further provider requests require distinct approval.

## Revised instructions and offline checks

The [revised preview](Contribution-fresh-case-fixtures/evidence-guidance-manifest.json) pins the same sources and schema with new instructions and bindings. Request bodies range from 19,050 to 20,122 UTF-8 bytes. The old preview still verifies under its original manifest. The new instructions carry general evidence rules without case IDs, reviewer judgments or model answers.

| Case | Revised mock | Archived first reply replay |
|---|---|---|
| F01 | Positive accessible technology, scoped to the two tested paths. Draft. | Same item, sign and draft. |
| F02 | Positive knowable rules, **3.2.1.a**. Draft. | Decision transparency, **8.2.1.a**, still passes the structural checker. Source adjudication catches the wrong item. |
| F03 | Positive bodily-harm prevention and the full comparison period. Local duration question keeps it pending. | Negative sign and later-only period preserved. The scope flag catches the period mismatch. Evidence review catches the reversed sign. |
| F04 | Both accessibility candidates remain pending. The inline question asks for the layout or accommodation record. | Both candidates remain pending. The question still omits the evidence source. |
| F05 | Pending on minimum practice hours, with cited non-engagement retained. | Same pending disposition and local question. |
| F06 | Separate opportunity and participation effects. The local Result question keeps the worksheet pending on the conflicting completion records. | The participation mapping is still missing. The original spurious item choice and its inline question remain visible. |

All six mock worksheets validated and still require review. Pairwise request inspection verified that only the instruction text, version and binding changed. An original reply with its old binding was rejected against each new body. The archive comparison verified each original reply against its original body and changed only the binding in an in-memory copy for replay. The unchanged semantic failures show what still requires evidence review. Mocked replies establish expected contract behavior. Changes in model behavior remain untested.

From the repository root, inspect the revised manifest, a request body, or the mocked worksheets.

    python -B scripts/prepare_contribution_fresh_cases.py --revision
    python -B scripts/prepare_contribution_fresh_cases.py --revision --body F04
    python -B scripts/prepare_contribution_fresh_cases.py --revision --mock

Use the exact preserved PR141 archive for a local replay.

    $archivePath = Join-Path $env:TEMP 'isr-pr141-pilot-first-responses.json'
    git show 5c20d63200a0ae4eb667bf1d54857b1c04298285:specs/tasks/Contribution-fresh-case-fixtures/first-responses.json | Set-Content -Encoding ascii -LiteralPath $archivePath
    python -B scripts/prepare_contribution_fresh_cases.py --replay-first $archivePath

## Verification status

- 2026-12-14. Verified six revised mocks and six exact archived first replies. Zero provider requests, zero tokens and $0. The preview remains unapproved for execution. A live rerun requires its own authorization and Free quota verification.

## Live rerun

The [six-request Free pilot results](Contribution-fresh-evidence-guidance-results.md) preserve the exact replies. The revision corrected the F02 item and F03 sign. The scope and evidence-question issues persisted, and F06 introduced a wrong item and a duplicate alongside the recovered participation effect.
