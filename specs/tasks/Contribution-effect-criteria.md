# How to score each effect of a completed action

**Draft for author review, 13 December 2026.** This proposal applies to new offline assessments only. It leaves the [twelve controls](Contribution-assessment-benchmark-fixtures/REVIEW.md), their arithmetic inputs and the [four draft actions](Contribution-multi-item-examples.md) intact. It implements no change to [protocol §§3.4 and 4.1](../../docs/ISR-Action-Vectorization-Contribution-Calculation-protocol.md).

## Decision procedure

1. Before looking at a public's preferences, identify the responsible actor, decision, affected group, place, period and comparison point. Use the previous arrangement or an explicit agreed standard. Keep the original scope fixed. Record limits on attribution.
2. Write one sentence per observable change. Cite the evidence and match the most specific of the 145 items. Check for harms as well as benefits. One observation may support distinct changes, such as explaining a decision and exposing private details. Count a single change once, even if a broader item also fits.
3. Choose the sign from the item wording. Advancing the value is positive. Obstructing it is negative. Assess each affected group separately before assigning one score per item. If groups experience opposing changes on the same item, retain both accounts and refer the conflict for review. Do not silently average or select the larger group.
4. Select the highest threshold established below and state why the next one fails. Apply the same thresholds in either direction. Use the five anchors only during calibration. A proposed +65 does not automatically round to +60.
5. Record the item ID, source IDs, comparison, affected group and period, signed anchor, reason, missing evidence and reviewer decision. If a disputed fact could change the sign, attribution or threshold, leave that decision pending. A second reviewer should be able to reconstruct the choice without seeing the initial score.

## Choosing the magnitude

The number describes how far the action advanced or obstructed **this particular value** in the observed setting. Read the table from the bottom up. These are proposed judgment conventions. They are not measured percentages or empirical estimates of social utility.

| Absolute score | Required observation | Example of the boundary |
|---:|---|---|
| 20 | A small concrete change in convenience or burden. The same option remains readily usable. | Moving a readable notice to a less convenient board adds a short walk. |
| 40 | A material change in information, procedure or effort. The evidence still leaves practical options open or shows no change in actual use. | Posting operating rules makes them knowable. No change in compliance has been measured. |
| 60 | A meaningful option becomes available or disappears, a substantial barrier is documented, or a directly relevant outcome changes materially. | A verified 240-metre detour burdens step-free access. The route stays open. |
| 80 | The relevant outcome is achieved or prevented in full for the identified case, or a protected boundary is actually breached. Require direct confirmation. | A submission is impossible through the only channel, or the recipient accepts a fully restored workbench. |
| 100 | The 80 test holds across the entire independently defined scope, with evidence of permanence or irreversibility and no effective remedy. | A temporary closure, even for everyone, fails this test. Reserve the endpoint when follow-up is missing. |

For example, compare a posted list of options (+40), a genuinely new usable choice (+60), and confirmed restoration of the only means of participation (+80). More documents supporting the same fact do not increase the score. Record reach, duration and uncertainty separately. No multiplier for headcount, confidence, effort, task completion, marks, domain scores or public preferences applies here. Force and marks keep their existing roles.

**Unengaged, neutral and unresolved are different.** Leave an unrelated item null. Use a known zero only when a comparison establishes no net change on an engaged item, such as equal step-free access before and after a move verified by a route audit. A missing audit cannot establish zero. If a credible claim lacks decisive evidence, record a pending question outside the numeric vector and withhold the disputed assessment from approval. Do not infer a benefit from intent or infer a harm from silence.

## Calibration exercise for the four drafts

These are independent suggestions for review. Keep the original numbers visible for comparison. Each row assumes the stated action is attributable to the assessed actor. Verify that assumption especially in C.

| Case and item | Draft | Proposed | Decisive observation and limit |
|---|---:|---:|---|
| A1 · 1.1.2.a | +60 | +40 | The comparison makes costs and hours easier to obtain. The same information was already available on request. |
| A2 · 10.2.2.a | −50 | −60 | Both remaining meetings disappeared. The log establishes a lost option, without showing a particular person lost all contact. |
| A3 · 1.4.2.a | −75 | −80 | Two users could not vote through the sole remaining channel. The record covers this consultation only. |
| B1 · 7.1.1.a | +65 | +60 | Observed conflicts fell from 19 to 4 in comparable periods. Conflicts persisted. No injury reduction or lasting effect is established. |
| B2 · 1.4.2.a | −55 | −60 | The only step-free route now requires the measured detour. Nobody is documented as unable to enter. |
| B3 · 3.2.1.a | +40 | +40 | Advance signs made the rules knowable. Consistent scheduling alone cannot establish improved understanding. |
| C1 · 4.3.2.b | +80 | +80 | The recipient accepted the completed repair of this bench. No enduring workshop-wide outcome was measured. |
| C2 · 5.2.1.a | +70 | +80 | The register confirms both reinstatement and actual return. Long-term inclusion remains unknown. |
| C3 · 8.2.2.a | +45 | +40 | The summary explains the criteria. The record gives no instance of the reasons resolving a disputed decision. |
| C3 · 10.1.1.a | −70 | −80 | Publication breached the agreed confidentiality boundary. Extent of redistribution and prospects for remedy are unknown. |
| D1 · 2.1.2.a | +60 | +80 | Both previously excluded groups actually held their first meetings. This confirms entry for those groups only. |
| D2 · 9.2.1.a | −50 | −60 | The record confirms cancellations at this hall. Ask whether either observance took place elsewhere before assigning −80 for complete prevention. |
| D3 · 8.2.1.a | +55 | +40 | The log exposes the rule, slots and decisions. No independent reconstruction or correction is documented. |

**Attribution check for C.** A mediator helped arrange the repair. The committee published the summary. Do not assign the committee's disclosure or explanation to the mediator without evidence of responsibility. If the assessment is personal, separate the publication from the mediation and verify who performed each action. The table illustrates effects before this decision.

## Review before adoption

Have two reviewers independently classify the four records with both score columns hidden. Compare item selection, sign and exact anchor separately. Report disagreements by item and resolve each against the cited observation. Never average disagreements. Retain a pending question if the evidence cannot decide. Four examples cannot validate the scale.

Repeat after removing A3 and C2 in turn. The unsupported disability and reintegration claims lose their scores. Redacting C3 before publication removes the privacy breach while leaving the explanation. A verified alternative venue in D2 limits the claim to disruption at this hall. A receipt alone can still have an all-null vector. No item count target applies.

Under [145-item alignment](Contribution-item-alignment.md), multiplying every action score by the same positive constant leaves cosine unchanged. A single shared nonzero pair gives only its sign. Relative magnitudes matter when several items overlap. Never add effects to improve coverage. Test public sensitivity separately after review.

## Status

- 2026-12-13 — Proposed scale and 13 worked decisions prepared for author review. No examples approved, controls changed, provider calls made or calculator changes implemented by this task.
