# E1 startup correction and bounded continuation proposal

2026-11-30. The approved attempt at sourcef89f3866f2277059dad783ee1d213c70b26d1456 stopped with emulator_start_failed after35.64s. No worker/case metadata or RPC journal exists, no emulator case was admitted, all ten cases remain unrun, and all target ports closed. [Retained report](Contribution-emulator-e1-evidence/startup-refusal.json). No data/provider/production write occurred.

The launcher fuse refused Node's numeric loopback DNS identity lookup while Firebase checked its configured ports. It reported unavailable ports despite preflight observing them free. Fix: return only the literal127.0.0.1 IPv4 identity locally (callback/all/promises forms); still refuse localhost aliases, external DNS, TLS and all off-allowlist sockets. Both launcher and worker share this tested lookup rule. No target/path/budget/score change.

Approval requested: one corrected startup and the same ten cases, within the original limits/allocation, retaining35.64s already spent. Remaining whole-session ceiling is1464.36s (about24m24s); each never-admitted case still has at most120s, including the planned case3 controlled interruption/restart under its original deadline. No old files or counters are reset or deleted. All old artifacts and the original admission/source pins remain immutable. File reservations remain256MiB total across old/new runtime folders, unit files and preparation; no new allocation.

The new [continuation admission](Contribution-emulator-e1-continuation-admission.json) pins corrected sources and the exact old report hash/time. Before startup, the supervisor verifies the stopped source/head, zero admitted cases/RPC journal, closed ports, retained charges and new prerequisites. It creates only a fresh continuation-1 subfolder under the same approved session; the demo project, namespaces, ports and remaining ten-case schedule are unchanged. Worker deadlines/counters persist normally across the planned case3 restart. Any new technical/capacity failure stops the remainder again.

Prepared PowerShell command (not run):

    Set-Location A:\BackUp\isr-mvp\worktrees\wt-contribution-emulator-e1
    python -B scripts/run_contribution_emulator.py --continue-startup

No merge is needed just to approve this branch rehearsal. Suggested authorization: **Approve E1 startup correction and bounded continuation, retaining all prior charges and the original limits.** Existing approved sections3-5 apply. Sol Medium sufficient, cost0. This does not authorize application scoring, UI, rules, source regeneration, production access or deployment.
