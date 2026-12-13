# Contribution alignment sensitivity to taxonomy remapping

## Comparison

The [full-taxonomy review](Contribution-blind-taxonomy.md) proposed three independent remaps. This paired offline replay holds the signed [PR122 assessment scores](Contribution-completion-evidence.md) fixed. The four-action ranking is by cosine alignment, with ties retained at a tolerance of 1e-9. It uses the shared non-null item set and the production arithmetic module. Like the [earlier sensitivity experiment](Contribution-item-alignment.md), this replay uses equal member weights and unadjusted public items. It does not apply contextual shifts, conflict factors, Force, marks or voting normalization.

| Action | Effect | Fixed score | Original item | Revised item |
|---|---|---:|---|---|
| A, library consultation | Keyboard-only submission blocked | -80 | 1.4.2.a | 10.3.2.b |
| B, school street | Step-free drop-off detour | -40 | 1.4.2.a | 1.4.2.b |
| C, repair agreement | No remap | +80 repair, +80 actual return | 4.3.2.b, 5.2.1.a | Same items |
| D, hall rotation | Initial entry for excluded groups | +60 | 2.1.2.a | 4.1.2.a |

The other A effects are +40 for informed choice and -60 for lost meetings. B keeps +60 for child safety and +40 for knowable rules. D keeps -60 for disrupted observances and +40 for transparent decisions. The committee's publication outcomes remain outside the mediator's action. The secondary lineup replaces A2, B3, D1 and D3 with their strengthened scores in **both** mappings. It keeps the remap for the strengthened hall access effect at +80. The primary and secondary lineups are separate comparisons.

Both mappings receive the very same public vectors. The sampler reuses the seed, order, pools and 500 draws per available size from the earlier analysis. Clean draws use 18 accepted pilot profiles. Diagnostic draws use 30 profiles, retaining individually verified items from 12 held profiles. The full 30-person public is a single draw. The sizes reuse the same pools and are descriptive sensitivity estimates.

## Ranking changes

A ranking change means at least one action pair reverses or enters/leaves a tie. A strict reversal excludes ties. A top-set change includes any change in membership of the tied or sole leaders. Counts are publics affected, so a public with several reversed pairs counts once.

| Pool and public size | Draws | Ranking changed | Strict reversal | Top set changed | Strengthened ranking changed | Strengthened top set changed |
|---|---:|---:|---:|---:|---:|---:|
| Clean, 2 | 500 | 201 | 163 | 168 | 140 | 111 |
| Clean, 5 | 500 | 143 | 127 | 79 | 193 | 94 |
| Clean, 10 | 500 | 77 | 77 | 11 | 191 | 12 |
| Diagnostic, 2 | 500 | 267 | 209 | 216 | 219 | 178 |
| Diagnostic, 5 | 500 | 168 | 166 | 82 | 232 | 93 |
| Diagnostic, 10 | 500 | 90 | 90 | 6 | 192 | 18 |
| Diagnostic, 20 | 500 | 158 | 158 | 0 | 85 | 0 |
| Diagnostic, 30 | 1 | 0 | 0 | 0 | 0 | 0 |

In the clean draws, the most frequent strict reversal is between the hall rotation and repair agreement at sizes 2 and 5 (136 and 70 draws). At size 10, the school street and hall rotation reverse most often (64 draws). In the original lineup all 158 reversals at size 20 are between those same two actions. The repair agreement itself has the same alignment in every paired draw.

| Action | Clean draws with alignment change, sizes 2 / 5 / 10 | Clean draws with opposite nonzero signs, sizes 2 / 5 / 10 | Full diagnostic 30-person public, original to revised |
|---|---:|---:|---:|
| A | 47 / 114 / 280 | 4 / 6 / 4 | -0.595940 to -0.559668 |
| B | 111 / 200 / 260 | 11 / 5 / 0 | +0.347225 to +0.369063 |
| C | 0 / 0 / 0 | 0 / 0 / 0 | +0.999503 to +0.999503 |
| D | 323 / 451 / 471 | 58 / 113 / 42 | +0.326071 to +0.325299 |

The full 30-person ranking stays C, B, D, A. In the strengthened lineup the full-public ranking also stays fixed across mappings, at C, D, B, A. Those lineups have different fixed scores, so compare mappings within each lineup.

## Why the rankings move

- **Coverage changes.** Clean five-person draw 130 has public scores of 75 on informed choice and 100 on the original disability item, with the revised technology item and face-to-face item both null. Library alignment changes from -0.447214 with two overlaps to +1 with one overlap. The -80 effect still exists in the action vector. The public has no known value on the new slot, so it drops out of the cosine. The library moves from last to first in that draw. A single nonzero overlap gives the sign regardless of magnitude.
- **Known values change with identical overlap counts.** All three slots stay shared for the school-street and hall actions in diagnostic 20-person draw 3. The school street's negative slot moves from a public value of 87.5 to 83.333333 and its alignment rises from 0.348051 to 0.370034. The hall's positive slot moves from 85 to 78.571429 and its alignment drops from 0.385791 to 0.365917. Their order reverses. The replacement public values change both the dot product and the public norm while coverage stays fixed.
- **An added overlap can lower a cosine.** Clean two-person draw 1 originally places the hall in a three-way top tie with one shared positive item. The new hall entry slot is known at 75, adding a second shared item. Their public values are 75 and 75, and the two action effects are +60 and +40, so the vectors are no longer proportional. Hall alignment goes from +1 to 0.980581 and the top tie loses the hall.

## Reproduce and verify

Run `python -B scripts/analyze_values_coverage.py --recover --mapping-sensitivity` with the existing local pilot ledger. It opens the ledger read-only. The output reports pairwise reversals and tie changes, per-action score changes and examples identified only by pool, draw size and index. The existing `--broader` replay reproduced the earlier published clean-pool results. The unchanged repair action is checked in every comparison and the action score multisets are asserted equal. Repeating the paired run produced identical output. The local Python suite passed with four skips. The local Node suite had six recurring E1 checkpoint failures and seven skips.

## Status

- 2026-12-13. Replayed the original and strengthened case lineups against identical synthetic publics using both taxonomy mappings. Recorded changes in cosine alignment and ranking. This is offline sensitivity evidence, with no new assessments or live writes.
