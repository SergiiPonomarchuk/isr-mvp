# Full offline Contribution and vote-weight replay

Replay the [PR124 paired public draws](Contribution-mapping-sensitivity.md) using the [offline Contribution and voting path](Contribution-item-alignment.md). The two arms have identical public members, Values profiles, actor assignments, action effect numbers, marks, Force inputs, relevance, expertise, activation and historical snapshots. Only the item assignments for the keyboard barrier, step-free detour and initial hall access differ. The item module derives the corresponding domain engagement masks. The unremapped repair action is a control.

## Synthetic fixture and checks

- Use the same seeded clean and diagnostic draws, including held diagnostic profiles only through individually verified items. Set R = E = 1 for every member to isolate Contribution and preserve equal relevance weighting of public profiles. The vote blend is 0.40 R, 0.30 E, 0.30 C, matching the prototype's displayed defaults.
- Assign the four actions A library, B school street, C repair and D hall to the first four seats in draw order when available. In two-person draws, seat 1 gets A and C and seat 2 gets B and D. Remaining members have no action in this closed history. This synthetic actor assignment is required because the public profile draws carry no actors or task history for these cases.
- Use closed tasks dated 11 December 2026, one hour, equal normal/personal/minimum experience, full result and no marks. The full calculation therefore uses Force 1 and marks 0. The active scenario applies the public's work shifts at 0.5 and current conflict activations 1 and 31 at 0.5. Each historical snapshot uses conflict 31 at 0.25 with a synthetic preference of 65. The active scenario uses these assumptions equally across cases. They are test fixtures rather than observed issue conditions.
- Use the same neutral-activation fixture as a control with both contextual and conflict activations inactive. Replay a separate strengthened lineup under the active fixture with the PR124 higher anchors fixed on both sides.
- Use the existing history freeze and voting board build to aggregate Values, apply current and historical adjustments, compute action Contribution, sum it by actor and normalize across all members. With equal R and E the fixture gives vote weight `max(0, 0.7 + 0.3 * C_norm)` and `C_norm = C / (1 + mean(abs(C)))`.

## Active fixture, original case scores

Each row counts paired draws. A strict reversal excludes ties. A vote order change includes ties opening or closing, and a top-set change includes changes in the set of tied leaders.

| Public pool and size | Draws | Action C strict reversal | Member C and vote strict reversal | Vote order changed | Vote top set changed | Any vote weight changed |
|---|---:|---:|---:|---:|---:|---:|
| Clean, 2 | 500 | 141 | 27 | 33 | 33 | 354 |
| Clean, 5 | 500 | 138 | 216 | 230 | 78 | 474 |
| Clean, 10 | 500 | 54 | 90 | 90 | 11 | 500 |
| Diagnostic, 2 | 500 | 208 | 68 | 74 | 74 | 395 |
| Diagnostic, 5 | 500 | 175 | 244 | 262 | 83 | 493 |
| Diagnostic, 10 | 500 | 98 | 110 | 111 | 11 | 500 |
| Diagnostic, 20 | 500 | 101 | 101 | 101 | 0 | 500 |
| Diagnostic, 30 | 1 | 1 | 1 | 1 | 0 | 1 |

Member C and vote order coincide in all three fixtures because R and E are equal and clipping causes no rank change. No member crossed zero effective vote weight. Members without assessed actions stayed at weight 0.7. Members with unchanged raw C can still move in weight if another action changes the public mean absolute C used for normalization. The table describes synthetic draws and does not imply an election outcome.

### Full 30-person public

| Action / actor | Original mapping C | Revised mapping C | Original vote weight | Revised vote weight |
|---|---:|---:|---:|---:|
| Library | -0.566556 | -0.476461 | 0.541604 | 0.566510 |
| School street | +0.308564 | +0.326550 | 0.786268 | 0.791490 |
| Repair | +0.999159 | +0.999159 | 0.979342 | 0.979935 |
| Hall | +0.317172 | +0.321072 | 0.788674 | 0.789955 |

School street overtakes the hall. All their action slots are shared on both sides. With the active adjustments the school street's negative effect paired with a less strongly valued revised item, increasing its cosine enough to overtake the hall. Both actions gain C and weight, and the repair remains first. The repair's raw C stays fixed while its weight rises because the normalization denominator fell from 1.073048 to 1.070775. The other 26 members keep their weights; total effective voting weight moves from 21.295888 to 21.327890.

### Effect of histories and context

In clean two-person draw 31, the hall's remapped positive effect loses public overlap (three shared items become two). Its C falls from +0.211818 to -0.321296. The unchanged school action scored zero in that draw, so seat 2's combined C follows the hall. Seat 2's weight falls from 0.757200 to 0.617311 and seat 1 overtakes it at 0.697413. Seat 1's two raw action scores are unchanged. Both remain able to vote.

The neutral control exactly reproduces the earlier unadjusted action-ranking counts. In the full neutral public it preserves the earlier school-street-over-hall order under both mappings. The active case has a different starting order and the remap reverses it. The strengthened active lineup also shows reversals in smaller draws; its full 30-person ranking stays fixed across mappings, while all four actors' weights change.

## Reproduce and verify

Run `python -B scripts/analyze_values_coverage.py --recover --vote-weights` against the existing local pilot ledger. It opens SQLite read-only. No voting preference or ballot is needed to compute these weights. The runner asserts identical public inputs, historical factors and R/E normalization across each pair, unchanged repair C and fixed marks and Force. The earlier mapping-only replay was also reproduced byte for byte after sharing the action fixture. Independently checked sample arithmetic against the returned action contributions and board weights. The local Python suite passed with four skips. Local Node reported six recurring E1 checkpoint failures and seven skips.

## Status

- 2026-12-13. Completed paired full-calculation replay on the existing public draws. Recorded rankings under the active, neutral and strengthened fixtures and effective vote weights without any live service access.
