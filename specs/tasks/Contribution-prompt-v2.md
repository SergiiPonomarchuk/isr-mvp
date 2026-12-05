# Contribution draft prompt revision

The author approved offline preparation of the single general instruction revision after [the first development pass](Contribution-D-first-results/README.md). Base PR104 main 801879837655583c5847f9ca98c45e53a66e2a45. The [trial plan](Contribution-draft-assessment-trial-plan.md) governs review and limits.

## Development rationale

| First-pass finding | Change to instructions |
|---|---|
| D1 and D3 inferred broader downstream benefits. D6 selected an adjacent item. | Describe only the immediate observed change. Compare the full meanings of neighboring labels and require direct support for the chosen one. |
| D2 converted a missed target into harm and invented a duration. | Evaluate completion separately from effects. Bound each effect to documented people, places and times. |
| D3 asked for a number without its basis. | Ask for the missing quantity, unit and supporting source together. |
| D4 added the literal as corroboration. D5 cited the claim alone and implied a later remedy. | Name the canonical source per field. Preserve the distinction between reporting and subsequent action. |

## Scope

Prepare both six-request manifests mechanically using a single instruction text derived from D only. Preserve every other model input, model setting, local check, benchmark judgment and old artifact. Generate new opaque keys and request hashes. Treat every previous token count as historical. Keep human review of citation adequacy separate from exact comparisons. Reproduce the first report and test structural isolation offline. No provider access or paid authorization. The evaluation split stays closed.

## Status log

- 2026-12-04 — PR104 merged. Offline preparation authorized.


## Review and reproduction

Run `python scripts/contribution_prompt_v2.py` from the repository root to print the [offline manifest](Contribution-batch-manifest-v2.json). The [exact prompt](../../scripts/contribution_prompt_v2.py) replaces the instructions in each previously rendered input. The worksheet schema, action, evidence, full taxonomy, rubric, model and generation settings stay fixed. New keys separate these requests from the first run. The old runner continues to bind only the original manifest. The new manifest does not authorize dispatch.

| Item | UTF-8 bytes | SHA-256 |
|---|---:|---|
| D batch | 103,464 | `4ab51911eddee9ec57068e6ba9a5a9190acf83f9c3c880eb6ce2bfd7957d2f68` |
| H batch, offline only | 103,701 | `bbe988245f53c30e8e83732fa46f0fc0cd63a68f08ca400fa24f44d9f6607472` |

The manifest SHA-256 after LF normalization is `a5533a3329697836d06b30d4706757b829bb35be5e22b30f968f8e7a16f6f658`. The [four checks](../../tests/test_contribution_prompt_v2.py) cover the instruction-only change, split and key isolation, budget and manifest reproduction, historical report replay and rejection of a repeated revision. Run `python -m unittest discover -s tests -p test_contribution_prompt_v2.py`.

The first job consumed six count calls and one submission. Keep its full USD 0.01575 reservation in the cumulative budget. A second D pass and a later H pass would each need six fresh counts and at most USD 0.01575, bringing the maximum to USD 0.04725 across the proposed trial. Each needs separate authorization. Next, review this prompt before preparing a count-only admission for the six revised D inputs. Keep the first results and report every new first response. Require six passing cases and author review before the H freeze.

The stricter citation convention may improve exact matches even when the first answer already cited useful corroboration. Judge factual grounding and taxonomy selection separately. The model has yet to run on this revision.

- 2026-12-04 — Both request sets generated offline. Four focused checks passed. Zero new count calls, generations or spend.


## Revised development counts, 2026-12-05

PR105 merged at fd3e4b6. The author authorized six fresh development counts. The local runner d031e43 used the PR105 RevisedRequests builder and the development-v2 scope. It passed 14 offline checks before admission 684c3f2. The [six receipts](Contribution-development-counts-v2.json) matched the manifest, count and request hashes, and the original per-case figures plus 282 tokens each. The exclusive run directory on A is contribution-count-D-v2. Preserve it. Both local commits stay outside the published results branch.

| Case | Original | Revised |
|---|---:|---:|
| D1 | 3,677 | 3,959 |
| D2 | 3,676 | 3,958 |
| D3 | 3,669 | 3,951 |
| D4 | 3,667 | 3,949 |
| D5 | 3,682 | 3,964 |
| D6 | 3,684 | 3,966 |
| Total | 22,055 | 23,747 |

At the planned Batch rates, 23,747 input and up to 9,000 combined output tokens imply USD 0.009718375. Retain the proposed USD 0.01575 job reservation. Reuse these counts only with the matching revised D batch. The original runner still targets the original receipts. A revised batch runner and separate authorization are required before generation.

- 2026-12-05 — Six successful countTokens calls, zero retries, zero generations, zero output tokens and USD 0 additional cost. Twelve of eighteen planned counts consumed. Reserve the remaining six for evaluation after the development gate. The revised D job remains unspent.
