# Contribution voting tiny SDK acceptance

2026-12-01. Author explicitly approved proposal sections3-5. One actual six-case session ran at9a0d8b57c3b0e67cbdae46f2f43291a1ba5b3d03 after full push/PR Node/Python CI and RAM/disk/port gates passed. All six cases passed; no automatic repeat. [Summary](sdk-summary.json), [raw report](run-9a0d8b5/report.json), [raw hashes](run-9a0d8b5/artifact-hashes.json). The finite actual-session approval is spent.

## Actual results

1. Persisted3-member source/generation reload and independent Values/C/ISR/power checks: pass.
2. Fourth-member Join, fixed history cutoff, recomputation, immutable-source and changed command target/actor/content refusals, replay no-write: pass.
3. Actual concurrent Join/Start proposals: Join won; competing Start refused, new support collected on the new generation and Start then passed. One complete round, no mixed generation or late Join. Actual case12.312s.
4. Stored signed/zero control: negative ISR remains but positive-only power is consistent across tally/management/turnout; exact30% equality and all-zero/zero-only controls pass.
5. Actor-bound stored option/management votes, threshold-checked phase transition, stored winner and assigned task, replay/altered-command refusal: pass.
6. Stored corruption/incomplete visibility refusal; actual parent-forced termination (command success/exit1), second child resume from cursor1 under the same deadline/counters, independent read-back and activation: pass. Case8.281s.

Independent retained readbacks verify19 action readings and22 member rows (including3 primary signed-control rows), maximum actual numerical error0; threshold controls are also checked. A second offline audit captured every actual compare error rather than relying on a fixed report field. Final checker now reports the calculated maximum for future inputs; no math change or SDK rerun.

Cumulative attempted RPCs:1062 reads/153 writes/238016 reserved commit bytes/68 commits/103 paths. Every per-case/session cap respected, including failed racing transaction and both recovery attempts. Largest request16155B, document10975B; peak worker RSS110092288B (about105MiB). Whole86.578s/admitted46.734s; shutdown monitored files8735278B. All target ports closed. No provider, live or deployment operations.

## Retained planning discrepancy and offline correction

Original nominal fake-store inventory took Start-wins and listed97 paths. Actual Join-wins required more support/reads and103 paths; all runtime caps held. Preserve all old inventories/admission/report bytes. Post-run offline coverage now forces both race orders and takes per-case maxima plus headroom:1205 reads/199 writes/334721 bytes/103 commits/103 union paths, largest request16155B. This fits the unchanged approved caps. That post-run coverage is offline only; it is not a second emulator attempt or a rewrite of the executed source pins.

Final source adds only both-order offline coverage/a hook argument and precise audit-error reporting beyond the executed9a0d8b5 runtime. Numerical/phase rules unchanged. Tests replay all raw hashes/readbacks and charged journal, successful forced-stop receipt and six original deadlines. No full-population, authentication/source-capture, UI or production readiness claim. Application still uses its existing C=1 path.

Final local5 focused Node/4 focused Python and full Python271 pass (4 optional skips). A repeat local full Node hit the unrelated retained C3 regression pool cap:391 passed/7 skipped/1 capacity refusal. Pool unchanged; final full fresh CI is verified on review head. Final private scratch/evidence remain below approved128MiB and test32MiB/report16MiB subcaps.
