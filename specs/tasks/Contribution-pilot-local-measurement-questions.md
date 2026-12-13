# Local measurement questions for the Contribution worksheet

PR137 merged at `0a147d4644a7bed7c568db2f2586a423fe18a98e`. In the [completed pilot](Contribution-pilot-local-effect-ids-results.md), all six replies passed validation. P03 correctly stayed pending but Gemini described missing time without asking for the evidence needed to settle it. This revision assigns all measurement prompts to the local validator.

## Responsibility boundary

The model no longer has a top-level questions field. The schema requires a nonblank inline clarification when an effect has two plausible taxonomy items. It requires null for that question when there is a single candidate. Exact request binding, locally assigned effect IDs, actor-scoped citations and the digital-privacy instruction stay in place. Scope flags derived from evidence and human review stay available without an open-ended model question field.

The validator derives missing and conflicting states for active duration, the three practice inputs and Result from the pinned source. It then generates an actionable request per unresolved field. A conflict question refers to the records that disagree. Known facts remain in the worksheet, and the action stays pending until the missing or conflicting evidence is addressed. The local question is stored separately from the original model response.

For P03 the validator asks:

> What was the active duration in minutes, and which dated work record or documented estimate supports it?

A source revision confirming 15 minutes computes 0.25 hours and clears that question. The receipt still carries its non-engagement review flag and needs human approval before any scoring. P04 retains its inline question asking whether the withdrawal affected the ordinary step-free route or an individually booked accommodation.

## Offline results

| Case | Mocked status | Question source |
|---|---|---|
| P01, market safety | Draft | None |
| P02, child safety | Draft | None |
| P03, rehearsal receipt | Needs evidence | Local active-duration question |
| P04, ambiguous arrival | Needs evidence | Model inline taxonomy clarification |
| P05, ballot sheet | Draft | None. Separate informed-choice and digital-privacy effects. |
| P06, individual accommodation | Draft | None. The board's disclosure remains outside the worksheet. |

The same four draft and two pending outcomes held in an offline counterfactual using copies of the six archived first replies. That comparison removed their retired top-level question field and applied the new test binding. It preserved the effect content and original inline clarification. No archived response was edited, accepted as a new provider reply, or scored.

Independent JSON Schema validation accepted all six mock replies and rejected eight prohibited variants. Local tests cover invented top-level questions, stale bindings, a single-item effect with a model question, missing or blank two-item clarifications, all five missing numeric inputs, conflicting measurements and a confirmed duration. All six worksheet outcomes are in the [offline report](Contribution-assisted-free-pilot/local-measurement-questions-offline.json) and the preview bodies are pinned by a [separate manifest](Contribution-assisted-free-pilot/local-measurement-questions-manifest.json).

Run `python -B scripts/prepare_contribution_question_contract.py` to verify the six preview bodies. Add `--body P03` to inspect one. Use `--local-ids` to inspect the completed prior run's bodies. The new manifest is offline-only and the provider dispatcher remains pinned to the previous revision.

## Status

- 2026-12-14. Prepared and tested the six-case revision offline. Zero provider requests, zero tokens and $0. Live model behavior under the revised schema remains untested.
