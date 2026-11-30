# E1: one additional parent-termination verification proposal

2026-11-30. The approved remaining-time continuation ran once at a42e486. All ten harness flags passed, actual SDK read-back independently matched1446 action readings and297 member rows with zero difference. [Audited summary](Contribution-emulator-e1-evidence/sdk-summary.json), [immutable raw report](Contribution-emulator-e1-evidence/run-a42e486/report.json). No production/scoring/rules/UI/provider changes.

## Acceptance gap

Case3 proves a real process boundary and successful checkpoint resume with retained deadline/counters and complete read-back. Its first child exit code was0, however. The supervisor recorded termination intent but not the taskkill outcome; the child's unresolved Promise had no referenced timer and can let Node exit naturally. Thus parent-forced termination is unproven. Preserve the original report unchanged; its ten passed flags are not relabeled as complete forced-kill acceptance. A local owned keepalive-process probe confirmed forced termination normally exits nonzero. This gap was found during evidence review, after the finite schedule; no extra emulator case has been run.

Correction now keeps the child alive at the checkpoint and only records controlled interruption after a successful exact-owned-process termination command and nonzero child exit. The termination outcome is retained. An offline real owned-process test verifies the helper; it is not a substitute for SDK hard-kill/recovery evidence.

## Proposed one-case follow-up (new explicit approval)

Add exactly one case, e1-11-parent-kill-proof, with at most120s whole-case time including reseeding/read-back and the planned two worker launches. First worker stages four diagnostics and cursor atomically, then remains alive. Parent verifies the checkpoint PID, forcibly stops that exact process and records command success/nonzero exit. Second worker resumes under the **same new case deadline and counters**, completes diagnostics and receives independent Python actual-SDK read-back verification. Fail/stop if the child exits on its own, termination cannot be proved, source changes, any cap is exhausted, or read-back disagrees. No automatic rerun.

The old emulator is stopped and there is no import/export. A fresh disposable emulator may reseed the identical frozen120 actions/six contexts/three publics; this is not action regeneration or a new profile source. Same project/ports/path exception and target/network guards. Only a new bounded diagnostic run ID is added in the existing approved namespace. No application changes or browser work.

This is an **additional verification case**, not a reset/relabeling of old case3. It needs its own per-case768-write/2048-read/8MiB/256-commit allowance, intersected with the remaining original global caps. Preserve all ten old case counters, step-attempts, paths, receipts, source/admission hashes and previous failure charges in a new fsynced carry record; old journals/reports are never rewritten. A separately reviewed adapter/admission implements this completed-session carry before execution. Existing source/admissions remain immutable and cannot be rerun under changed pins.

Current global charges are4661 reads,2338 writes,3505485 reserved request bytes,471 commits and1893 distinct document paths. Adding the full proposed per-case allowance stays below12000/4096/32MiB/1000 global ceilings; distinct paths stay below4096 (at most1024 additional). Node256MiB heap/512MiB RSS, Java1GiB heap,2GiB startup/1GiB worker free RAM and existing disk gates remain. No new file allocation: combined old/new reports/runtime/unit files remain within256MiB, including32MiB reports/64MiB focused-test subcaps. No cleanup/deletion of old evidence.

Retain122.187s whole-session and55.952s case time already used. The original25-minute whole-session and20-minute admitted-case ceilings remain in force; one new120s case fits both remaining balances. Preflight the exact full reseed/recovery inventory before any write; refuse rather than increase caps. Execution requires a precommitted one-case admission with all old report/journal hashes and corrected code pins. No additional failures are approved for automatic replay.

Suggested authorization: **Approve one additional E1 parent-kill verification case, up to120 seconds, retaining all previous charges and the original global limits.** This approves implementing the completed-session carry/one-case admission and executing it once after offline tests/CI/preflight. No PR merge is required for branch rehearsal. Sol Medium sufficient, cost0.

## Approved implementation status

- 2026-11-30: Author approved the exact additional-case proposal. Completed-session carry is implemented with hash-bound original admission/report/journal and a fsynced carry before the first RPC. It retains all ten old cases, steps, paths and totals. The one new case has its own allowance under the original global ceilings.
- New admission: [source pins](Contribution-emulator-e1-parent-kill-admission.json). The supervisor performs the offline combined inventory again before emulator launch. The worker requires stored cursor 4 on resume; the parent requires successful owned-process termination and nonzero exit. No natural exit can satisfy acceptance.
- Conservative combined inventory: 5,913 reads; 3,019 writes; 4,615,435 bytes; 605 commits; 2,327 distinct paths (434 additional). All fit the original global limits. Maximum measured request remains below 16 KiB.
- Offline guards and full suites/CI are checked before execution. The actual additional case has not run at this source checkpoint.

- Executed once at 95c69ad after fresh full CI passed: successful owned-process kill/exit 1, one resume at stored cursor 4, same deadline/counters and independent 360/72 exact parity. Case 13.453s, all ports closed, original global caps retained. The approval is spent; no further emulator execution is authorized. [Final evidence](Contribution-emulator-e1-evidence/final-sdk-summary.json).
