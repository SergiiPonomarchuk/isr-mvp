# Offline Contribution correction contract

2026-12-03. The author merged PR88 and approved [section 4 of the correction policy](Contribution-correction-policy.md#4-proposed-offline-implementation-and-verification). Base main is `0f40372`.

## Admission and evidence

The fixture uses one closed synthetic notice issue and the same four members, captured events, report text, cards and rubric as PR87. It uses the existing source and review pins. The separate correction configuration supplies one independent reviewer ID and exact command hashes for evidence submissions and decisions. These pins are copied from the trusted fixture by the queue factory. Request payloads cannot create them. A reviewer who belongs to the four-member source public cannot decide a case in this prototype. The normal PR87 factory call retains its existing API and behavior.

A correction command uses a `contribution-correction-1` envelope with exact keys `version,operation_id,head,command`. The current source head and case revision are compare-and-swap inputs. Exact retries return immutable receipts with `version,operation_id,request_hash,source_head,result_hashes`. Operation identities are shared with ordinary queue transactions. Conflicts refuse before changing state. Use the original snapshot, card, revision and canonical byte limits across queue and correction records.

Commands share keys `kind,case_id,event_id,case_revision,approval`. Case revision is null only for `open`; otherwise it is the canonical hash of the full current case. Approval is the currently selected approval digest. Case IDs are unique and a performed action may have one unfinished case. A later case uses the then-selected approval and starts with at least one previously unsubmitted evidence record for that action.

- `open` and `evidence` add an `evidence` object. Its keys are `evidence_id,actor_uid,known_at,kind,text,basis,report_id,report_hash`. Kind is `logged_metric`, `supplied_synthetic_evidence` or `reviewed_estimate`. Submitter belongs to the original public. Known time is within original action availability and the current cutoff, and nondecreasing within the case. Report keys are both null for supplementary evidence. For a report they bind the raw row, submitter, target, literal text and known time. Evidence IDs are unique per case, with content lineage retained across cases.
- `candidate` adds a `revision` command using the existing card format and validation. Every new supporting evidence record matches an item in this case by ID, kind and literal text; inherited evidence remains intact. Record the candidate digest and its preparation cutoff. The existing four-revision limit includes all candidates across successive cases.
- `hold`, `keep`, `replace` and `source_review` add `reviewer,reviewed_at,published_at,reason,evidence_ids,disputed_fields,needed_evidence,candidate`. A hold names disputed fields and evidence needed to resolve it. Replacement names the latest complete candidate, with at least one linked new item of evidence. Its exact approved card binds the original event and rubric, through the existing revision digest. A source review records an unresolved identity/existence challenge and preserves any active hold. Resolving that challenge requires the separate source policy.

The evidence and decision pins bind the source head and the complete command. Envelope source head must be current. Review cannot precede cited evidence, the latest previous decision or a selected candidate's preparation. A decision's trusted publication timestamp is no earlier than review and strictly after the source cutoff used to stage it. One future decision per case may await availability. A pinned successor source makes the decision effective if its cutoff is at or after publication. In this offline fixture the timestamp is a constructed availability witness. There is no database persistence.

## Selection and Check

Project corrections in journal order at the verified source cutoff. A staged decision does not participate before its availability. A hold affects only Checks requesting history for the held action's performer. Such a refusal identifies the held event and reviewer reason. Other missing assessments still use the existing complete coverage gate. The correction fixture can supply a target with a subset of the original members for the independent Check control. Resolver actor filtering supplies the matching history and keeps its exclusion reasons.

A keep decision selects the previous approved card and releases the hold from its availability. A replacement simultaneously releases the hold and selects the new card with its own availability time and review digest. Keep all superseded cards and receipts. A replacement preserves event and context provenance and uses the new source's eligible mark records. A source review preserves any hold and leaves the case open.

Use an in-process two-step Check for the concurrency control. Begin captures the current review state and source head and computes an immutable preview. Finish compares the private token against both the current head and the current review state version. If either changed, the caller can start a fresh Check. The synchronous preview uses those same steps in the correction variant. Historical previews and frozen voting rounds retain their original hashes. Neither the calculation nor the existing resolver is changed.
## Reproduce the synthetic control

Run these commands in PowerShell from the feature worktree.

```powershell
Set-Location 'A:/BackUp/isr-mvp/worktrees/wt-contribution-correction'
node functions/experiments/contribution-correction/example.js
python -m unittest discover -s tests -p test_contribution_correction.py -v
```

The case shows an available initial approval, a hold at its exact cutoff, a Check for unrelated members, release without change, and a later replacement. The new posting Contribution is 0.5 versus the initial 1. Independent Python resolution and arithmetic agree. The earlier generation, round and winner remain fixed. The focused negative cases cover incorrect or missing evidence, source identity escalation, conflict of interest, backdating, stale decisions and a Check crossing a state change.
