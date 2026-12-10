# Revised development batch

## Scope and plan

Rebuild the frozen [second prompt](Contribution-prompt-v2.md) and bind D1 through D6 to the [six revised counts](Contribution-development-counts-v2.json). Reuse the [first batch](Contribution-first-development-batch.md) transport and strict verifier with separate revision keys and ledger identity. Rehearse submission, delayed polling, reversed replies and replay offline. Preserve the first result and require human review of every future row. No evaluation, retries, new counts, profile changes or live admission.

## Proposed limits

One Gemini 3.1 Flash-Lite Batch job in isr-mvp-ai-dev. The 23,747 input tokens at 125 nanodollars each and at most 9,000 output tokens including thinking at 750 give USD 0.009718375. Reserve USD 0.01575 before dispatch. Including the first reservation this would commit USD 0.03150, leaving room for one separately gated evaluation job within USD 0.05. Use a new exclusive directory A:/BackUp/isr-mvp/contribution-revised-D-v2. Preserve uncertain reservations. Poll the same operation at most 48 times at 30-minute intervals within 24 hours. Require separate author approval of spend and the assumption that polling has no additional charge.

## Status

- 2026-12-05 - Offline preparation approved. Paid generation remains disabled.
- 2026-12-05 - Five offline tests passed. Reversed synthetic replies produced six clean controls and a simulated USD 0.005668375 with 600 output tokens each. Replay matched. Stale pins, old evidence, provider identity and duplicate submission after timeout were refused. Zero provider requests, zero billed tokens and USD 0 spent. The first trial remains at 0/6 strict matches. No revised model results exist yet.

- 2026-12-10 - Author confirmed billing and approved the revised job and polling assumption. [Results](Contribution-D-revised-results/README.md) show 0/6 strict matches, two invalid worksheets and one false ready. One submission and one read, 23,747 input and 3,172 output tokens, estimated USD 0.005347375. Stop before evaluation.
