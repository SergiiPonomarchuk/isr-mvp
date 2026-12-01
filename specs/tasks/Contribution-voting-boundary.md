# Contribution application boundary: signed scores and voting power

2026-12-01. Author approved both proposed voting/temporal policies with ok, go. Based on main77fb794; PR71 merged, SDK-only acceptance unchanged.

## Authorized increment and plan

Implement a pure, default-off, versioned boundary and independent checks, reusing the proven Contribution calculator and frozen pilot. No production dispatcher, legacy ISR/Lifecycle behavior, R/E math, docs/, provider or DB operations change. No new emulator execution is authorized. Prepare a separate concrete emulator proposal after the pure boundary is reviewable.

1. Strict member/weight/result validation and ordered R/E/C aggregation; signed ISR retained separately from nonnegative voting_weight. Unknown formats and inconsistent/missing inputs refuse, never legacy-fallback.
2. One new-format option/management/turnout boundary consuming only voting_weight. Zero-power ballots are explicitly excluded from counted votes, remain members, cannot establish a winner or turnout; zero pool cannot pass. Reuse unchanged lifecycle rules on the same effective map.
3. Pure frozen history/generation helpers: immutable canonical cutoff/source binding; reject future/open source actions, retain original context hashes, use same history token on discussion Join. Freeze complete score generation for voting; no mutation/recompute of a frozen round. This models temporal/version behavior only, not authenticated snapshot capture or a DB concurrency transaction.
4. Reuse existing120 synthetic actions/3 publics and independent Python calculator; no new behavioral histories. Test signed/zero/no-history scores, snapshot tampering, zero pool, Join, freeze and mixed versions. Full Node/Python suites and fresh CI.
5. Record evidence/status/CHANGES/handoff, open PR, explicit author merge. Any application SDK integration still needs exact path/resource approval and human UI acceptance later.

## Contract

Version contribution-voting-1; calculation contribution-offline-1; mapping cr-domains-1; Values schema1.0 unchanged. Supply stored rounded R/E (same current3-decimal convention), raw C from the proven calculator; C_norm=C/(mean(abs(C))+1), independently of R/E special cases. Sum weights=1 within1e-12; no implicit defaults/string coercion/duplicate members/nonfinite arithmetic. Preserve caller member order for normalization and legacy sorted-voter order for tally.

signed_isr=wR*R_norm+wE*E_norm+wC*C_norm; voting_weight=max(0,signed_isr). Do not clip signed_isr or remove zero-power members. No new rounding of the intermediate scores in this pure increment; later persistence must explicitly preserve/version existing storage rounding. Both fields and the calculation/consumer version are mandatory. New-format readers reject a missing version or altered mapping rather than using legacy isr_score.

History is a frozen supplied closed-ledger snapshot with explicit cutoff and source ID; this increment validates occurrence<=cutoff, closed=true, duplicate/source context constraints via existing calculator and immutable content binding. Supplied closed status is provenance, not verified closure time/authentication: online source capture must attest which issue/context/mark revisions were effective at cutoff. Discussion Join uses the same frozen ledger and recomputes public Values/current preparation, C and normalization for all current members. Start Voting pins exactly one complete generation. Future actions do not enter the frozen ledger. Open/future/cross-issue/conflicting records cannot be repaired or guessed.

Public Values use declared member Relevance weights and the proven null/coverage aggregator before C. To avoid inventing profile data, end-to-end fixtures explicitly label any synthetic Values/R/E projections derived from the existing frozen public input; they are not new source observations. The calculator/context math stays unchanged.

## Acceptance and status

Implemented pure boundary with immutable in-process history/generation identities. Persisted deserialization/revalidation is deliberately a later adapter task; no serialization/authentication/concurrency claim. Six focused Node checks pass. Full Node387 passed/seven optional skips; Python267 tests passed/four optional skips. Independent Python compares all action diagnostics across3 retained publics (360 readings), then signed score/voting rows (72 members), with1e-12 tolerance. Additional contextual negative and zero controls pass. No app wiring, emulator, browser, live migration, source export, paid call or new action generation in this increment. C3 population/X policy, deferred16 Values cases, security, ledger correction and actual snapshot capture remain separate. Standalone continuation handoff is C:/isr-mvp/scratch/AI-AGENT-HANDOFF-2026-12-01.md; update it for each substantive move.

Next proposal: [tiny SDK integration](Contribution-voting-emulator-proposal.md), including exact new paths and finite limits. This is prepared only, not approved/executed. Final source-head full CI is checked before handoff.

2026-12-01 continuation: author explicitly approved emulator integration including sections3-5. Implementation/preflight/admission are on codex/contribution-voting-emulator; see Contribution-voting-emulator-implementation.md. This supersedes earlier pending-approval text for this exact tiny session only. No actual run at this checkpoint.

2026-12-01 result: the approved tiny SDK six-case session ran once at9a0d8b5; all passed including real race and forced recovery, original limits held, ports closed. See Contribution-voting-emulator-evidence/README.md. Approval spent; no automatic rerun or application/live change.
