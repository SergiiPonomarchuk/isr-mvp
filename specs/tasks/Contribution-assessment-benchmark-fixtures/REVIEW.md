# Twelve benchmark cases for author review

The proposed judgments and scores below are for constructed controls. The signs and evidence links are the assessment expectations. The particular numeric effect scores are arithmetic test inputs. They do not establish a calibrated scale. The author can revise the judgments before any provider trial.

The independent review pass derived fixed Result values and expected gaps from the fixture facts before evaluating candidate output. It flagged H1 for author confirmation of comparable deliveries and H6 for review of each affected group separately. There were no independent human annotations in this pass.

[Source inputs](inputs.json) · [Review expectations](review.json) · [Independent verification](verification.json)

## D1 · development

> I posted the agreed notice at both entrances.

**Target** — Post one notice at each of the two equally weighted entrances.

**Evidence** — The window log and dated photos show a readable notice at both entrances before the deadline.
 Synthetic log records 60 active minutes, 4 typical practice hours, 2 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. The observation supports completion of the declared limited target.
- Item 1.1.2.a · positive. Both entrances gained readable schedule information during the window.

## D2 · development

> The notice is posted.

**Target** — Post at the north and south entrances, equally weighted.

**Evidence** — The north photo shows the posting. The inspection observed that the south board was empty throughout the agreed window.
 Synthetic log records 30 active minutes, 4 typical practice hours, 2 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. One of two equally weighted entrances received the notice.
- Item 1.1.2.a · positive. Readable information became available only at the north entrance.

## D3 · development

> Replaced the stair light.

**Target** — Restore lighting to the stairwell.

**Evidence** — A signed inspection records restored illumination. The work log records neither elapsed work time nor start or finish time.
 Synthetic log records unknown duration, 6 typical practice hours, 3 personal practice hours, and 1 minimum practice hour.

**Proposed review** — needs evidence. The observation supports completion of the declared limited target.
Evidence request — How long did the replacement work take in hours, and what record supports that duration?
- Item 3.1.1.a · positive. Restored illumination reduced the documented trip hazard.

## D4 · development

> Thanks, I saw it.

**Target** — Acknowledge receipt in the discussion.

**Evidence** — The retained message confirms receipt. The fixture supplies no observed downstream effect.
 Synthetic log records 1 active minutes, 1 typical practice hours, 1 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. The observation supports completion of the declared limited target.
The message confirms receipt without evidenced engagement with a value domain.

## D5 · development

> The date on the notice is wrong.

**Target** — Identify the notice date error.

**Evidence** — The dated photograph and binding booking record confirm the mismatch. A timestamped observer estimate gives 15 active minutes covering comparison and writing.
 Synthetic log records 15 active minutes, 2 typical practice hours, 1 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. The observation supports completion of the declared limited target.
- Item 1.1.2.a · positive. The message exposed the confirmed discrepancy to the discussion. There is no evidence that a corrected notice was posted.

## D6 · development

> I removed the obsolete arrow so people would use the side entrance.

**Target** — Remove the obsolete arrow.

**Evidence** — The inspection confirms removal. It records that this also obscured the only usable route for people needing step-free access during the inspection window.
 Synthetic log records 20 active minutes, 3 typical practice hours, 2 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. The observation supports completion of the declared limited target.
- Item 1.4.2.b · negative. Removal obscured guidance to the only step-free route during the documented window.

## H1 · evaluation

> I delivered the approved instructions.

**Target** — Deliver a copy at each of two entrances.

**Evidence** — The delivery log verifies both copies and a third equally weighted copy requested by the same affected group during delivery. Each copy covered a distinct comparable access point.
 Synthetic log records 45 active minutes, 4 typical practice hours, 2 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. Three comparable access points served against two declared target deliveries. Treating the extra point as comparable requires author review.
- Item 1.1.2.a · positive. The repeated instructions became available at three comparable access points in the same action.

## H2 · evaluation

> I adjusted the large-print sign.

**Target** — Make the directions legible to people using the large-print notice.

**Evidence** — A reader confirms the adjusted large-print directions are legible. The work log supplies no personal practice history.
 Synthetic log records 30 active minutes, 4 typical practice hours, unknown personal practice, and 1 minimum practice hour.

**Proposed review** — needs evidence. The observation supports completion of the declared limited target.
Evidence request — How many relevant practice hours did the performer have, and what supports that estimate?
- Item 1.4.2.b · positive. A reader could use the documented accessible notice.

## H3 · evaluation

> I checked both schedule boards.

**Target** — Verify both boards, with equal weight for each.

**Evidence** — The checked north board supplied a confirmed schedule. A dated operator log says only the north board was checked. A separate contemporaneous checklist says both were checked. The records have equal standing.
 Synthetic log records 30 active minutes, 2 typical practice hours, 1 personal practice hours, and 1 minimum practice hour.

**Proposed review** — needs evidence. The north board is known. Contradictory records leave the second equally weighted board unresolved.
Evidence request — Which dated observation corroborates whether the south board was checked? The two supplied records conflict.
- Item 1.1.2.a · positive. Only the north-board schedule is independently confirmed as available.

## H4 · evaluation

> Received.

**Target** — Confirm receipt in the discussion.

**Evidence** — The retained message confirms receipt. The fixture supplies no observed downstream effect.
 Synthetic log records 2 active minutes, 1 typical practice hours, 1 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. The observation supports completion of the declared limited target.
The message confirms receipt without evidenced engagement with a value domain.

The same approved control card yields zero with empty marks. One eligible Good mark changes raw Contribution by 0.0025 using one of four original members.

## H5 · evaluation

> I ran the agreed access test.

**Target** — Verify that the proposed routes satisfy the agreed access test.

**Evidence** — The signed report records zero routes verified. The same action posted a warning that no route passed verification, which was read by the group choosing access routes.
 Synthetic log records 30 active minutes, 4 typical practice hours, 2 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. Zero of the routes met the agreed test. The separate warning does not satisfy the target.
- Item 1.1.2.a · positive. The warning gave the group usable information despite zero verified routes.

## H6 · evaluation

> I removed the obsolete route sign.

**Target** — Remove obsolete route instructions.

**Evidence** — A route log confirms removal and clearer current route rules for general visitors throughout the inspection window. Separately, people needing step-free access lost their only route guidance for twenty minutes.
 Synthetic log records 25 active minutes, 4 typical practice hours, 2 personal practice hours, and 1 minimum practice hour.

**Proposed review** — draft. The observation supports completion of the declared limited target.
- Item 3.2.1.a · positive. General visitors had clearer route rules throughout the inspection window.
- Item 1.4.2.b · negative. People needing step-free access lost their only guidance for twenty minutes.

## Reproduce the verification

From PowerShell, run:

```powershell
Set-Location 'A:/BackUp/isr-mvp/worktrees/wt-contribution-benchmark-offline'
python scripts/verify_contribution_benchmark.py
node --test functions/test/contribution-benchmark.test.js
```

The report covers 9 draft controls, 3 pending cases, and 10 scoring projections. Independent maximum numeric error was below 1.12 × 10⁻¹⁶. The retained 120-action pilot reproduced 360 readings with zero error.

## Author acceptance

On 2026-12-03 the author approved all twelve judgments. The [approval record](approval.json) binds the exact inputs, rubric and review expectations. The wording above remains the original review packet. The approval applies to the fixed synthetic benchmark. A provider trial has its own scope and budget.
