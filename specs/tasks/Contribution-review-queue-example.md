# Offline review example

A four-member building association used a closed task to post a maintenance notice. The review record contains a completed task, two comments, one planned task and two reports. All statements, measurements and review decisions are constructed controls.

## Evidence packet

| Action | Evidence and assessment |
|---|---|
| Posting the notice | The captured statement claims a posting at both entrances. A synthetic log supplies one hour and two postings. The constructed assessment assigns +20 to the first domain and records one supported item. |
| Reporting the date error | The text identifies the error. The initial evidence leaves the duration unknown. A synthetic observer supplies 15 minutes, converted to 0.25 hours before the reviewer approves the revised card. The assessment assigns +20 to the first domain and records one supported item. |
| Acknowledging the notice | The evidence supplies one minute and a reason for an all-null domain judgment. The original marks are empty. |
| Planning a later notice | The planned task remains excluded. |

Practice inputs are one relevant practice hour each for typical, personal and minimum practice. The supplied synthetic evidence supports Result = 1 for each performed action. Review binds the exact operands, domain/item reasons and evidence in the machine-readable packet. One report supplies a partial observation and receives a no-change decision. The other challenges the posting at the south entrance and is flagged for a correction decision.

## Expected results

| Step | Coverage | Result |
|---|---|---|
| Approve the posting and acknowledgement | 2 of 3 | Duration question. Preview blocked. |
| Add the duration response | 2 of 3 | New draft awaits approval. |
| Approve the revised date-error card | 3 of 3 | Raw C by member is 1, 0.075, 0 and 0. Both reports can still be pending. |
| Add one eligible Good reaction to the acknowledgement | 3 of 3 | Its Force is 0.3 × 1/60 = 0.005. One of four marks contributes 0.00125. |
| Remove that reaction | 3 of 3 | Full arithmetic returns to the original values. The new preview keeps its own source revision. |
| Capture one more eligible comment | 3 of 4 | The next preview is blocked until review. |

The verification test recomputes source selection, action details, C normalization and signed ISR in Python and checks the earlier vote against the retained PR85 proof.

## Reproduce locally

Open PowerShell and run the following from the implementation worktree. The first command writes the complete synthetic packet, queue statuses and preview diagnostics to standard output. The second checks its source bindings and numbers.

```powershell
Set-Location 'A:\BackUp\isr-mvp\worktrees\wt-contribution-review-queue'
node functions/experiments/contribution-review-queue/example.js
python -m unittest discover -s tests -p test_contribution_review_queue.py -v
```
