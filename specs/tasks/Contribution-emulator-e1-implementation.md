# Contribution E1 implementation

2026-11-30. Author explicitly approved merge PR70 and E1 sections3-5. PR70 merged8c386c8; reviewed tree matched and main CI passed. Governing [proposal](Contribution-emulator-e1-proposal.md) fully applies; this task does not increase any limit or path authority. No application-score/rules/UI/source Values changes.

## Concrete implementation

1. Isolated guard enforces target, paths, typed logical hashing, installed-SDK wire/doc limits and fsynced append-only pre-RPC reservations. Torn journals, changed bindings, exhausted attempts, changed deadlines and non-passing prior cases refuse. SDK retries are explicitly disabled; controlled case3 restarts retain the original counters/deadline.
2. Store original actions with immutable context references, six historical contexts and three revisioned target inputs. Validate exact read-back source digest before sealing inputs. Each diagnostic run binds source epoch/hash and its explicit derived control. Stage at most four result rows with the cursor update atomically; verified complete outputs and receipt publish together only after a final source CAS.
3. Independent Python checks actual SDK read-back member/action rows and once-prepared public values. No direct in-memory comparison substitutes for stored reads. Preserve original/frozen receipt and incomplete builds.
4. Parent owns the exact hidden Firebase launcher tree and Node workers, monitors original case/session deadlines,512MiB worker RSS,1GiB worker memory prerequisite and256MiB combined files (pre-reserved as a whole before launch). Java uses1GiB heap and a dedicated temp folder; no accepted snapshot import/export. Only occupied approved ports are inspected; no unrelated process termination.
5. Exact [admission](Contribution-emulator-e1-admission.json) and source pins are committed before any emulator write. [Offline inventory](Contribution-emulator-e1-evidence/offline-inventory.json) proves conservative matrix totals4980 reads/2418 writes/3833167 bytes/551 commits/1893 documents; max sampled request16348B under16384. It is not emulator acceptance. Preflight/unit files count within the new256MiB allocation; prior C3/E1 budgets remain unchanged.

## Status

- Offline guard6 and fake-store lifecycle4 checks pass. No actual SDK writes or emulator cases have run at this source checkpoint. Initial RAM inventory was below2GiB; author freed memory and a later check observed3.42GiB. Supervisor still rechecks all prerequisites at actual startup/each worker.
- Next: required suites/CI and fixed-session admission once. Actual failure stops remaining cases, with all failed/unrun evidence retained and no automatic retry for acceptance. Zero provider/credential-loader calls; no production data or deployment.

- Actual attempt at f89f386 stopped during emulator startup after35.64s: no case or RPC admitted, ten unrun, all ports closed. Network fuse blocked numeric loopback lookup. Correction and regression implemented; no automatic rerun. See Contribution-emulator-e1-startup-continuation.md for the reviewed bounded continuation. E1 incomplete.

- Startup correction focused Node12 checks pass; full Python259 tests/4 optional skips pass. Draft PR71 retains original source/run evidence. Corrected startup is prepared but not executed; explicit continuation approval is required by the original stop rule. Final source-head standard CI checked before handoff.

- Approved startup continuation ran once at60fe651. Startup passed, first case failed because the guard made the gRPC resolver non-constructable. Retain1 read, zero writes/commits,64.296s total and11.828s case time;9 cases unrun/all ports closed. Constructor-preserving query refusal and primary-error reporting are fixed/tested offline. See Contribution-emulator-e1-resolver-continuation.md for the explicit remaining-time/counter-carry proposal. Not executed.

- Resolver correction:15 focused Node tests pass (including installed-gRPC zero-socket initialization, charged-read/time carry, and primary-error reporting through cleanup failure); full Python260 tests/4 optional skips pass. No repeat executed. Final standard Node/Python CI is checked on the correction head; draft PR71 remains incomplete.

- Approved remaining-time continuation ran once at a42e486:10 harness passes;1446 action readings/297 member rows independently match exactly, all caps recounted with prior charges and all ports closed. Evidence review found parent-forced termination unproven in case3 (natural exit possible/no taskkill receipt). Preserve raw flags; E1 incomplete pending one explicit kill-proof case. Keepalive/termination-proof correction and offline owned-process regression added. No additional emulator run.

- Final evidence/correction verification: full Node suite 378 passed, 7 optional skips; full Python suite 262 tests passed, 4 optional skips; focused Node suite 16 passed. Archived actual-SDK evidence hashes and independent read-back audits verified. No additional emulator run.

- Author approved one additional parent-kill case. Implemented completed-session carry, exact-case admission, offline combined inventory, stored-cursor resume check and recorded termination proof. Original ten-case evidence stays immutable. Focused Node 18 passed; Python 263 tests passed with 4 optional skips. Full final source-head Node/Python CI precedes the single emulator attempt. See Contribution-emulator-e1-kill-proof-proposal.md.

- Local full Node run: 379 passed, 7 optional skips, 1 failure in the unrelated retained C3 regression pool (`regression_file_limit`). Preserve that pool; do not clear or expand it. The 18 focused E1 checks pass. Fresh full standard CI must pass on this head before actual admission; no emulator attempt was made because of this local test result.

- Approved additional case executed once at 95c69ad after fresh full Node/Python CI passed. Parent forced termination proved (successful command/exit 1), resume verified from persisted cursor 4 under original new-case deadline/counters; independent SDK read-back 360/72 exact. Case 13.453s; ports closed. All original charges retained and limits met; final totals 5,882 reads / 3,011 writes / 4,582,667 bytes / 597 commits / 2,327 paths. E1 SDK-only acceptance complete. See final-sdk-summary.json and run-95c69ad evidence; application scoring remains unchanged.

- Final archived-evidence verification: 19 focused Node checks pass; full Python 264 tests pass with 4 optional skips. Raw artifact hashes, retained carry counters/cases/steps/paths, actual kill receipt, same-deadline recovery and independent numerical read-back are replayed offline. Required fresh full standard CI is verified on the final evidence head before review handoff; no further emulator execution.
