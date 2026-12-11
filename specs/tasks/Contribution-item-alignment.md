# Contribution alignment on 145 items

2026-12-10. Author approves the full taxonomy, applying the existing domain adjustments to each known public item, and retaining shared non-null cosine. This supersedes the ten-domain decision in the [historical pilot](Contribution-offline-pilot.md) for new scores. Update [action protocol](../../docs/ISR-Action-Vectorization-Contribution-Calculation-protocol.md) sections 3.4 and 4.1, batching and the later cross-public procedure. Preserve archived evidence, Force, marks, R, E, normalization, review controls and the deployed path.

## Plan

1. Preserve reviewed item scores in a versioned assessment projection and source history. Require ten ordered groups with widths 18,17,8,18,6,6,21,18,6,27 in taxonomy 1.0 order. Null groups are unengaged. Reject missing item detail for engaged actions. Do not manufacture items from domain summaries.
2. Aggregate each public item independently by relevance over known entries. Keep per-item coverage. Add the parent domain's activated contextual shift, clamp to 0..100, multiply by its current conflict factor and clamp again. Apply the historical factor once with the same bounds and no repeated shift. Leave action scores signed and unchanged.
3. Compute cosine over shared known item slots only. Return zero for empty overlap or zero norm. Report shared count. A single nonzero shared item yields only the sign. This is a mathematical limitation, not evidence of strong agreement.
4. Propagate versioned results into the offline voting board, including recomputation on Join. Reject mixed inputs. Preserve old explicit versions for replay. Test nulls, coverage, adjustments, sensitivity within domains, history and voting. No historical reissue or deployment.

## Status

- 2026-12-10 - Approved specification. Implemented for offline scoring. Historical fixture harnesses select legacy replay explicitly. The review queue uses the version selected by the scoring target. No deployed path changed.
