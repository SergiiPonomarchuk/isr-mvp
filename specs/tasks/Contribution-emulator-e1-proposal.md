# Contribution E1: isolated emulator persistence and replay proposal

2026-11-30. Documentation only. PR69 merged8e5125c; reviewed tree matched and main Node/Python CI passed. Author requested the next proposal. [Offline contract](../05-contribution.md), [accepted pilot](Contribution-evidence-20261130-corrected/README.md). No emulator, database, source export, provider, credential loader, scoring, UI or deploy operation is authorized by this planning step. Sol Medium sufficient; proposed AI cost0.

## 1. Deliverable and boundaries

Recommended first integration is **SDK persistence/read-back and deterministic diagnostic replay**, not application vote weights. Store the already accepted120 synthetic actions, six original-public contexts and three target publics in a new disposable emulator, compute the72 member totals/360 action readings and independently verify actual read-back records. No new synthetic action generation, source profile selection, live reads, backup decoding or Values repair. The16 deferred profiles and ambiguous UID2 stay excluded.

Current-only CS and current CR are prepared once per public/context. Each action gets historical CR on a fresh copy. Missing history is diagnosed; conflicting/future/cross-issue history refuses. Retain origin marks, source denominators, signed C/(mean(abs(C))+1), coverage and exact provenance. No clipping of final ISR or all-equal=>1 for C. Existing R/E, application constant C=1, vote/tally/phase/task mechanics, C1/C2 artifacts and accepted evidence remain untouched. No browser/UI is needed for this arithmetic/persistence slice.

Negative-final-ISR voting is intentionally deferred: this slice stores raw/normalized Contribution diagnostics only. It must not call these application voting weights or feed them to Lifecycle/ISR. Ledger overwrite/correction policy, automatic action capture and real snapshot selection are also separate. Emulator Admin-SDK success is not a rules/authentication/privacy claim.

## 2. Proposed implementation sequence

1. New default-off experiments/contribution-emulator adapter plus supervisor/test harness. Reuse the pure offline JS calculator without changing math. New discriminator contribution-emulator-1 and exact target/path validation before client construction and every RPC. Do not import index.js, ai-helper, vectorizer.run, secret-loader or application Firebase initialization.
2. Offline installed-SDK/protobuf checks and fake-store guard tests first. Intersect document/write counts with serialized CommitRequest bytes, including transaction/precondition overhead and128 dummy transaction bytes. Oversized logical records refuse; no truncation or larger codec/resource constants.
3. Admission manifest pins corrected pilot file SHA256, calculator/mapping/context versions, exact selected IDs, current public inputs and historical snapshot payload hashes, source provenance and ordered action list. Copy only frozen pilot inputs to emulator paths. Validate duplicate/snapshot identity content before staging. Unknown format or changed binding refuses.
4. Stage input records, verify complete count/typed logical hashes, then atomically seal the small input manifest. Runs bind sealed inputs, deadline/attempt/work/byte counters and operation ID. Output diagnostics remain staging until complete expected360 readings and72 member rows are verified; atomically mark the bounded run header complete. Incomplete runs never appear successful. All inputs/results and previous receipts remain immutable; retrying a receipt cannot overwrite its input binding or double-count.
5. Read actual stored documents back in explicit public/action/member order, validate types/hash/coverage and reconstruct the Python checker input. Do not audit the original in-memory object as a substitute for emulator output. Compare all diagnostics, prepared/historical values, Force, marks, C and C-normalization to the independent implementation at existing1e-12 tolerance. Installed SDK/map encoding is not a guarantee of raw field-order or byte identity: define canonical logical hashing for maps and preserve ordered arrays/numeric precision.
6. Run the fixed ten-case schedule below once; record source pins, measurements, failures and unrun cases. Required Node/Python suites run in standard fresh CI; no old C3/E1 pool reset. Deliver evidence and a review PR; explicit author merge remains required. No deployment follows.

## 3. Exact proposed target, paths and access exception

Approval must explicitly include these paths: the Firestore skill's six older collection paths and C2b's exception do not authorize them automatically. This is an emulator-only exception, never a production path policy.

- Project: demo-contribution-e1; FIRESTORE_EMULATOR_HOST=127.0.0.1:8186; GCLOUD_PROJECT=demo-contribution-e1; CONTRIBUTION_EMULATOR_TESTS=1. All three and a harness handshake are required. Admin SDK emulator client, no browser/modular Firebase API.
- Firestore8186, hub44896, logging45896, websocket9156, all loopback. No hosting/functions emulator, no HTTP application server. Inspect occupied ports first; refuse collisions without fallback or terminating another process. Disable UI and export/import. A dedicated firebase config supplies exact demo project/ports and no production rules deployment.
- Root contribution_trials/{session_id}, session ID fixed by the precommitted admission manifest. Under that root only: actions/{action_id}; historical_contexts/{snapshot_id}; public_inputs/{public_id}__{revision}; runs/{run_id}; receipts/{operation_id}. Under a run only: action_readings/{public_id}__{action_id}; member_scores/{public_id}__{uid}. IDs have an explicit conservative ASCII allowlist, no slashes/path traversal. All persisted fields snake_case; encode legacy camelCase result labels through a tested adapter.
- No collection-group/global scans, no arbitrary caller path, no other collections/projects, no ordinary application roots, no deletion/cleanup or accepted snapshot mutation. Source action documents link immutable context records rather than ambiguously duplicate them. A null context remains an explicit null reference.
- Files: new scratch/contribution-emulator-e1/{session_id} under the new A-drive implementation worktree only; existing corrected pilot is read-only. No access to .secret.local, ADC credential files or other local backups. New code must install a fail-closed network boundary before client initialization: only the exact Firestore loopback port; TLS, provider endpoints, production APIs and all other sockets refuse. Firebase CLI may only use already installed emulator binaries; missing dependencies require a separately reviewed preparation step, not an unbounded download.

## 4. Finite proposed resources (approval required)

- One session, ten admissions, one worker at a time.120 seconds per entire case including reads, writes, controlled retries and Python verification; fixed original wall/monotonic deadlines across restart.20 minutes maximum admitted case time;25 minutes total including startup/teardown. Initial setup includes one seed of the frozen120-action dataset, charged to case1. No automatic rerun after technical/capacity failure; retain failed and unrun cases and propose a follow-up.
- Exact24 actor IDs/120 original action IDs/3 target publics. No more than360 action readings and72 member rows per case. Negative/null/no-history fault fixtures are separately labeled derived controls, not new alleged profile histories or a larger pilot. Do not import9150 people or regenerate actions.
- Per request16 writes and16KiB installed-SDK wire envelope; per document512KiB. Per case2048 SDK document reads,768 attempted write operations,8MiB attempted CommitRequest bytes,256 commits and max3 attempts of any failed step; the whole case still has120s. Whole session12000 reads,4096 attempted writes,32MiB attempted commit bytes and1000 commits. Every actual attempt counts, including retries/rejected writes; reserve durable work/bytes before attempts. Intersect all caps rather than add per-case allowances beyond session limits. No hidden per-process quota reset.
- Maximum4096 distinct emulator documents in the whole session; reuse immutable source documents, distinct bounded run IDs for tests. Fault tests must preflight remaining write/read/document allowance. Runtime guards refuse before admission if the matrix cannot fit; a conservative preflight inventory is required before any write. The exact successful storage/RPC footprint is an experimental result, not assumed from these ceilings.
- Node256MiB heap and512MiB observed RSS; Java1GiB heap. Require2GiB free physical memory before startup,1GiB free before each worker,4GiB free A and1GiB free C. Refuse insufficiency; do not close user apps or silently raise memory. This is a tiny new session, not approval to lower the existing full-import6GiB prerequisite.
- New artifacts/logs/runtime scratch combined256MiB, including at most32MiB reports and64MiB temporary focused-test files. Reserve before writing; retain failed artifacts within the same allocation. Old Contribution/C3/E1 charges/evidence remain separate and untouched. Never export over saved data. Stop only exact owned processes and confirm ports closed, without destructive recursive cleanup.

These process-controlled bounds do not prove distributed quota/security enforcement. No AI budget, credential loader or paid service is involved.

## 5. Fixed proposed acceptance schedule

| Case | Required result |
|---|---|
| e1-01-sealed-parity | Seed frozen120 actions/six contexts/three publics; complete360/72 diagnostics; Python independently verifies actual SDK read-back |
| e1-02-receipt-replay | Lost response followed by same-operation replay returns original receipt; unchanged counts/hashes; changed inputs under same ID refuse |
| e1-03-interrupted-stage | Actual owned process interruption during result staging; restart with original deadline/counters; no partial complete header |
| e1-04-current-context-change | New current CS/CR revision yields new preparation/run; stale prepared/public bindings refuse; prior results remain frozen |
| e1-05-historical-conflict | Same snapshot ID with changed content, wrong issue or future effective time refuses before successful publication |
| e1-06-missing-history | Explicitly null history skips historical CR with diagnostic; known historical CS differences have no numerical effect |
| e1-07-null-and-signed-controls | Null vs grounded50, unmapped pairs, zero norm, negative C and no-history members match independent expected values; mark controls derived |
| e1-08-corrupt-or-missing | Missing/corrupt staged input/result refuses hash/count validation and never marks run complete |
| e1-09-stale-completion | Change input epoch/revision after calculation, before completion CAS; stale run cannot publish success; frozen old receipt stays readable |
| e1-10-target-and-budget-refusal | Wrong host/project/flag/path/version and exhausted allowance refuse before any unauthorized RPC; no attempts outside the allowlist |

Cases1/3/4/6 may exercise full360/72 outputs; other cases use at most16 action readings plus16 member rows per derived control, or replay existing sealed results without restaging them. This keeps the concrete matrix below the global storage/work caps; prove that inventory before writes. Commit exact controls, fault boundaries and case IDs before execution. Publish pass/refusal/unproven/unrun individually; a safe refusal is not a numerical pass. Any technical stop ends the remaining schedule. No capacity claim beyond these24 actors or promotion of C3b/full-population readiness.

## 6. Exit and next decision

Exit: source-pinned report of actual committed/read documents, largest document/request, attempts/work/bytes/wall/RSS/disk, actual interruption/replay outcomes, independent read-back comparisons and preserved artifacts. No new actual browser check in this SDK-only slice; human review applies to the existing synthetic action descriptions/results. Later application/UI integration needs a separate plan and meaningful browser acceptance.

After successful acceptance, propose the application scoring boundary, negative-final-ISR policy, versioned C-aware Create/Join/public Values and immutable vote snapshots. Do not silently replace current scores, change live rules, infer historical preferences, activate new Analyzer fields or call providers. Source freshness, future snapshot capture, ledger correction semantics, authentication and operational restore remain separate.

Recommended approval after documentation review/merge: **Approve Contribution E1 emulator-only persistence and replay, including section3 path exception, section4 resource limits and section5 ten-case schedule.** Merging this documentation alone does not authorize execution.

## Status

- 2026-11-30: PR69 merged8e5125c with exact reviewed tree and passing main CI. Author requested next proposal. Prepared this isolated SDK/read-back slice from the merged code/specs; no runtime/data/model/rules/docs edits or emulator operations. This plan plus HANDOFF/index/CHANGES only. Standard full Node/Python CI verified on final documentation head before handoff; existing local C3/E1 pools not rerun/reset.
