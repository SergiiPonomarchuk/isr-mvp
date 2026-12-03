# Contribution assessment corrections and disputes

Proposed 2026-12-03 after PR87 merged at `f18cb91`. This proposal covers corrections to an approved assessment of a captured action. The [offline review queue](Contribution-review-queue-implementation.md) already preserves the approved assessment and flags contradictory evidence. This policy defines how to review the contradiction and which assessment a new Check can use.

Read with the [worked review example](Contribution-review-queue-example.md), [assessment contract](Contribution-assessment-implementation.md), [source history rules](Contribution-source-history-implementation.md), [voting boundary](Contribution-voting-boundary.md) and [closure and feedback policy](../decisions/PD-10-automatic-closure-feedback.md).

## 1. What the reviewer decides

The approved posting assessment says both entrances received a notice. A member later reports that the south entrance board was empty. That observation challenges the outcome, but the reviewer needs to know when the member checked and whether someone had already removed the notice. Ask for the observation time, the agreed posting window and the evidence for what happened at each entrance. Preserve the original report and the performer's explanation with their sources and dates.

| Finding | Decision |
|---|---|
| The report adds no material evidence about the approved assessment. For example, the member checked outside the agreed window. | Keep the approved assessment and record why the report does not support a change. |
| Credible evidence challenges a specific approved input, and the reviewer cannot yet defend the original value or approve a replacement. | Put the affected assessment on hold for future Checks. Record the disputed input, evidence and what would resolve the hold. |
| Evidence supports an amended assessment of the same performed action. | Approve the exact replacement and publish it with a link to the prior approval. |
| Evidence calls the existence or identity of the performed action into question. | Escalate for a source correction decision. An assessment amendment cannot remove, merge or rewrite captured events. An eligible hold stays in force until resolved. |

For example, a contemporaneous record may show that the south board was never posted during the agreed window. If the original target treats both entrances equally and only one was posted, the reviewer could approve Result = 0.5 instead of 1. They must also check whether the evidence changes the domain and item judgments. The review records those judgments explicitly. The report alone supplies no new duration, practice estimate or domain score.

## 2. Who can act and what to retain

A member can submit evidence or a report using the applicable original source permissions. The performer can add a response. The offline prototype uses a pinned constructed reviewer, with the exact decision supplied by the trusted harness. A future runtime must verify reviewer authorization independently of reporter identity and client-supplied roles. The person whose assessment is disputed cannot approve that case. A conflict of interest goes to another authorized reviewer.

Link the case to the original event, original context and membership, current approved card and the exact reports or evidence. Record each decision with an immutable identifier, previous decision reference, reviewer, reason, trusted availability time and referenced evidence. A replacement also binds its complete candidate card and the original rubric. Preserve literal text, individual claims, their sources and the reasons for each revised operand and judgment. Corrections to estimates carry the same unit, evidence and completeness checks as the original assessment.

Use one open correction case per action and current approval. Append related evidence to it, including reports that arrived after triage. Keep report-level dispositions separate from the final assessment decision. If new evidence arrives after the assessment was kept or replaced, open a new case against the then-current approval. Repeated submission of the same operation returns the original receipt. Conflicting retries and decisions against stale case or approval revisions refuse.

## 3. Effect on Contribution and votes

- **Pending review.** A filed report or escalation is visible in the queue. The currently approved assessment remains available for new Checks. This prevents an unreviewed allegation from blocking a public. Only an explicit, reasoned hold by an authorized reviewer can suspend selection for future Checks.
- **Active hold.** A new Check whose history requires that action reports incomplete coverage and identifies the affected action and reason. It does not omit the action, use an older assessment, or substitute zero. A hold affects only Checks whose required history includes the held action. Existing views can still show their original history with its cutoff.
- **Resolution.** The reviewer may confirm the existing approval and release the hold, or approve a complete replacement. A rejected or incomplete candidate does not resolve a hold. Selecting the replacement and closing the hold happen together in one verified publication. The replacement retains the original performed event, its date and ordinal and its historical context and membership provenance. It uses marks eligible at the new Check's cutoff under the existing mark rules. The replacement can change evidence-based calculation inputs under the existing rubric.
- **Effective time.** A decision can apply only once it is both approved and available in the verified source. Define availability as the later of trusted review time and verified publication time. A hold or resolution applies at equality with the cutoff. It cannot backdate into a prior preview. A new Check reads the current verified head and validates it again before publication. If the head changes during Check, refresh and recompute against the new head or report its coverage block.
- **Historical evaluations.** An already completed Check keeps its bound history and results. A discussion can take up the resolution through a fresh explicit Check where supported by the existing workflow. The established voting boundary pins one generation at Start Voting. An active or completed round keeps that generation, tally and outcome. A correction neither reopens completed work nor awards credit for filing, reviewing or resolving a report.

## 4. Proposed offline implementation and verification

Add a separately versioned correction decision layer to the offline review queue. Reuse the source resolver, complete-coverage gate, assessment validators and existing voting helpers. Keep the original action records, approvals and historical projections readable. Before code, finalize fields for case/evidence, hold, resolution, availability and receipts. Bind review and publication to the expected current source, case and approval revisions. Apply duplicate and stale-operation checks before making a correction visible.

Use one constructed issue and four original members within PR87's existing event, report, revision and byte limits. Test the notice dispute and review boundaries as follows.

| Case | Expected behavior |
|---|---|
| Report filed and material contradiction flagged | Original approval remains eligible and the unresolved case is visible. |
| Explicit hold at the cutoff | The affected new Check gives a coverage refusal. A cutoff before the hold and an independent Check that does not require the action remain valid. |
| Hold resolved without change | Original card becomes usable for new Checks and the case retains the hold and release reasons. |
| Amended posting assessment published | One assessment is selected for the original action. The new preview uses it at or after verified availability. The earlier preview, generation and winner still match their recorded hashes. |
| Incomplete or conflicted correction | Missing evidence keeps the candidate incomplete. A report suggesting no action took place reaches source review without silently deleting the event. An unapproved request, stale case update, conflicting retry or partial publication cannot change selected history. |
| Competing decisions and a concurrent Check | A single valid current decision wins. A Check crossing a source-head change cannot publish a stale result as current. |

Compare full-precision rows with the independent Python check. Reverify retained PR85 and PR87 fixtures, then run both repository test suites. This proposal requests approval for a synthetic offline implementation. Emulator and UI integration, live roles, source event retraction and reopening decisions are separate.

## Status log

- 2026-12-03 — The author requested a correction policy draft after PR87 merged and passed main CI. Proposed for author review. No runtime work has started.

- 2026-12-03 — Author merged PR88 and approved section 4. The [contract and offline controls](Contribution-correction-implementation.md) implement correction review, verified availability and frozen prior vote checks. Implementation review pending.
