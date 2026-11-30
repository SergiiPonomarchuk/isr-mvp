# E1 resolver-constructor correction and remaining-case continuation

2026-11-30. Author approved the startup continuation; it ran once at60fe651. Corrected Firebase startup succeeded, then case1 failed before any write because the guard replaced dns.promises.Resolver with a non-constructable function. gRPC constructs this resolver even for literal IP addresses. The first read was reserved before transport initialization failed; retain that one read/attempt with no refund. [Report](Contribution-emulator-e1-evidence/resolver-refusal.json), [charged journal](Contribution-emulator-e1-evidence/resolver-reserved-rpc.jsonl), [diagnosis](Contribution-emulator-e1-evidence/resolver-diagnosis.json).

Result:0 passes,1 technical failure,9 unrun; all target ports closed. Combined elapsed time is64.296s, including the first35.64s startup failure. Case1 used11.828s.256MiB remains the single pre-reserved file allocation, including previous attempts/unit/preparation files. No writes/commit bytes/commits were charged. No automatic repeat was made.

## Correction and offline verification

- Preserve native callback/promise resolver construction and locally resolve only literal127.0.0.1. Override every resolver query method to refuse; external DNS/TLS/UDP/off-target sockets remain blocked. Actual installed gRPC literal-IP channel construction is now covered offline with zero socket attempts, not just a standalone lookup test.
- Preserve primary failure and emit the worker report even if SDK cleanup also fails. Journal final status follows the real outcome. A fake-store regression covers simultaneous read and close failures.
- Disable SDK retries as before. A single request may use up to30s of its case's remaining time rather than the previous arbitrary3s timeout; the original case/session/RSS/work ceilings remain unchanged. No automatic retry or larger deadline results.

## Proposed bounded continuation (approval required)

Retry case1 once, with a renewed wall deadline of at most108.172s **remaining**, not a fresh120s. Cases2-10 each retain at most120s. All admitted case time, including the prior failed11.828s, stays within the original20-minute aggregate. Whole-session time, including both previous attempts, stays within25minutes, leaving1435.704s. No case/time/work/file allowance increases.

Use the exact same project, namespace, ports, actor/action/public IDs and ten-case controls. The [resolver admission](Contribution-emulator-e1-resolver-admission.json) pins corrected sources, previous report/journal hashes, previous manifest binding and consumed case time. The supervisor verifies that the only prior admitted case was case1's failed read; all writes/commit charges must be zero. A fresh continuation-2 folder retains all old files. Before any new RPC, a fsynced carry event preserves prior counters, paths and step-attempt counts; a separately authorized restart event records the new remaining-time deadline and preserves the old deadline/status. A fourth total attempt of a step still refuses. Old journals are never rewritten or silently reset; older readers reject new carry events. The original failed source/admissions remain frozen.

The source-pinned corrected admission is prepared but **not executed**. Any further technical/capacity failure stops the remainder again. No production data, scoring/rules/UI/provider/credential-loader/deploy changes. Negative-final-ISR and application integration remain separate. Sol Medium sufficient; cost0.

Prepared author-readable PowerShell command (agent may run after explicit approval):

    Set-Location A:\BackUp\isr-mvp\worktrees\wt-contribution-emulator-e1
    python -B scripts/run_contribution_emulator.py --continue-resolver

Suggested authorization: **Approve E1 resolver correction and bounded continuation, using the remaining108.17 seconds for case1 and retaining all prior charges and limits.** No merge is required to approve this branch rehearsal. Draft PR71 remains incomplete until actual acceptance is evaluated.
