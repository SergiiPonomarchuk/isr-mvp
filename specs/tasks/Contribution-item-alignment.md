# Contribution alignment on 145 items

2026-12-10. Author approves the full taxonomy, applying the existing domain adjustments to each known public item, and retaining shared non-null cosine. This supersedes the ten-domain decision in the [historical pilot](Contribution-offline-pilot.md) for new scores. Update [action protocol](../../docs/ISR-Action-Vectorization-Contribution-Calculation-protocol.md) sections 3.4 and 4.1, batching and the later cross-public procedure. Preserve archived evidence, Force, marks, R, E, normalization, review controls and the deployed path.

## Plan

1. Preserve reviewed item scores in a versioned assessment projection and source history. Require ten ordered groups with widths 18,17,8,18,6,6,21,18,6,27 in taxonomy 1.0 order. Null groups are unengaged. Reject missing item detail for engaged actions. Do not manufacture items from domain summaries.
2. Aggregate each public item independently by relevance over known entries. Keep per-item coverage. Add the parent domain's activated contextual shift, clamp to 0..100, multiply by its current conflict factor and clamp again. Apply the historical factor once with the same bounds and no repeated shift. Leave action scores signed and unchanged.
3. Compute cosine over shared known item slots only. Return zero for empty overlap or zero norm. Report shared count. A single nonzero shared item yields only the sign. This is a mathematical limitation, not evidence of strong agreement.
4. Propagate versioned results into the offline voting board, including recomputation on Join. Reject mixed inputs. Preserve old explicit versions for replay. Test nulls, coverage, adjustments, sensitivity within domains, history and voting. No historical reissue or deployment.

## Status

- 2026-12-10 - Approved specification. Implemented for offline scoring. Historical fixture harnesses select legacy replay explicitly. The review queue uses the version selected by the scoring target. No deployed path changed.

### Offline sensitivity comparison

Run python -B scripts/analyze_values_coverage.py --recover --broader against the private pilot ledger. Ten illustrative four-item scenarios exercise all ten domains. Their signed effects are synthetic experimental assumptions. The approved cases remain the reference. Compare both sets on identical equal-weight draws using the existing unadjusted cosine. Each row below uses 500 draws from 18 structurally passing profiles and ten actions per draw.

| Public size | Reference with zero shared | Probes with zero shared | Probes with at least two shared | Mean within-action alignment SD, reference / probes | Probes spanning both signs |
|---|---:|---:|---:|---:|---:|
| 2 | 65.0% | 6.4% | 77.5% | 0.403 / 0.419 | 9/10 |
| 5 | 41.32% | 1.48% | 95.26% | 0.455 / 0.269 | 7/10 |
| 10 | 13.8% | 0.1% | 99.74% | 0.346 / 0.120 | 6/10 |

The exploratory 30-person public includes individually verified entries from held profiles. All ten probes share four items there. The scenarios change item choice, polarity and breadth together, so the comparison cannot isolate the effect of item count. Use only supported action effects. Inspect sign changes near zero separately before interpreting their practical importance.

[Four new review examples](Contribution-multi-item-examples.md) link individual effects to synthetic observations and include evidence-removal controls. They are drafts pending author review.
