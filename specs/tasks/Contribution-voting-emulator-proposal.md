# Contribution voting boundary — next isolated SDK proposal

2026-12-01. Planning only; not execution approval. Pure contract: Contribution-voting-boundary.md. Values1.0 and contribution-offline-1 math unchanged. No new AI/actions/profile generation, live reads/writes, rules, deployment or use of spent E1 quotas. Sol Medium sufficient; provider cost0.

## 1. Deliverable and limitations

Default-off tiny actual-SDK slice proving persisted history/generation/round binding and nonnegative voting power through Join, management, option voting and freeze. No production dispatcher/UI cutover, C3 population claim or authenticated ledger-source claim. Must implement strict bounded deserialization/revalidation of persisted tokens: current WeakSet identity is only an in-process guarantee, not a storage protocol. Compare canonical persisted fields/content hashes and derive scores again; never trust serialized voting_weight or a client-supplied closed flag as source authority.

## 2. Source and preflight

Select exactly four existing pilot actor IDs, exactly one existing action per selected actor (four actions total), their actual retained contexts and one retained target-public context. Freeze exact IDs/file/content hashes before execution; explicit derived R/E/Values fixtures remain labeled synthetic. Main trial starts with three members and a possible fourth Join. Use a separately labeled three-row signed-score control for negative/zero/positive voting edge cases, no new alleged behavioral action. No retained archive/live source access or key loader.

Offline SDK serializer/network-fuse inventory must show all cases fit. Source/action/cutoff/Values/score/voting-policy bindings are required. A small mutable control references immutable sealed generations/rounds; no partially staged result appears complete. Compare-and-swap Join/Start Voting on phase/generation; command receipts bind actor/content/input revision and replay without another application. Persist closure/source provenance as supplied synthetic evidence; do not imply production authentication. No general historical ledger capture implementation in this slice.

## 3. Exact proposed emulator path exception

Approval must include these new paths; the six-path Firestore skill and other experiments do not authorize them. Project demo-contribution-voting, exact FIRESTORE_EMULATOR_HOST=127.0.0.1:8187, hub44897, logging45897, websocket9157, all loopback. Required explicit test flag/handshake, no functions/hosting/UI/import/export. Refuse occupied ports; no fallback/foreign process termination. New session ID in a precommitted admission.

Only contribution_voting_trials/{session_id}; beneath it inputs/{id}, ledgers/{id}, generations/{id}, rounds/{id}, commands/{operation_id}, controls/{id}. Under ledgers/{id} only actions/{id}; under generations/{id} only members/{uid} and nodes/{id}. IDs strict ASCII/no traversal; persisted field names snake_case; typed legacy payload must have explicit validated codec/version. No collection scans, unrelated roots, production credentials, deletions or published-history rewrites. New scratch under the new feature worktree; do not import/export over old E1 data. Only installed emulator/dependencies, no automatic downloads.

## 4. Proposed finite allowance (new approval required)

One session, six cases, one worker at a time;120 seconds whole case with unchanged deadline/counters across restart,12 minutes admitted cases/15 minutes total including setup/shutdown. Per request16 writes/16KiB installed-SDK CommitRequest envelope, per document512KiB. Per case512 reads/256 attempted writes/256KiB attempted commit bytes/32 commits; session4096 reads/2048 writes/8MiB commit bytes/256 commits/1024 distinct paths. Max3 attempts per failed step, durable pre-RPC charging including rejected/retried requests. All limits intersect; no admission if measured inventory does not fit.

Node heap256MiB/RSS512MiB, Java1GiB; free RAM2GiB startup/1GiB before worker, A4GiB/C1GiB free disk. New aggregate files128MiB including16MiB reports/32MiB tests; retain failures and earlier charges within that allocation. No cleanup of old pools to fund it. Exact owned hidden processes only; source pins before/after, stop on technical failure, no automatic rerun or fresh deadline without new approval. These are separate new tiny-experiment limits, not lower full-import requirements.

## 5. Six-case schedule

1. Persist/reload/revalidate frozen inputs and build3-member generation; independent Python read-back for Values/C/ISR/power.
2. Join fourth member and recalculate all members under the same history cutoff; source mutation/mismatched policy refuses; operation replay no extra application.
3. Join-versus-Start-Voting race: one CAS winner, consistent complete generation, no late Join into frozen round.
4. Signed/zero controls: negative ISR retained but zero power; zero-only ballots/no-positive-pool cannot win/pass; same effective map for options/management/turnout; legacy policy unchanged.
5. Vote/management/final-result persistence on the pinned round, deterministic 30% and tie outcomes, same-operation replay; reject altered content/actor/revision.
6. One actual owned-process checkpoint interruption and same-deadline/counter recovery; incomplete/stale/corrupt round or generation never becomes visible. Parent successful-termination/nonzero-exit proof required, not an unresolved Promise.

Use exact command/case/source IDs in committed admission before executing. Cases may be implemented with substeps inside the same120s; no hidden independent case resets. The source and signed controls are explicit distinct fixtures, not fabricated observational histories.

## 6. Exit and approval

Independent actual stored-data parity, retained hash manifest, measured counts/bytes/time/RSS/disk, race/replay/termination receipts, all target ports closed, required full suites and final CI. Actual UI/human acceptance, larger scale, production source access, deploy and migration are later plans.

Recommended order: review/merge pure-boundary PR on author instruction; then review this emulator implementation/resource/path scope. No test command is provided until exact adapter, preflight and source-pinned admission are ready. Approving the two voting/temporal policies alone did not approve this experiment.

2026-12-01 continuation: author explicitly approved emulator integration including sections3-5. Implementation/preflight/admission are on codex/contribution-voting-emulator; see Contribution-voting-emulator-implementation.md. This supersedes earlier pending-approval text for this exact tiny session only. No actual run at this checkpoint.

2026-12-01 result: the approved tiny SDK six-case session ran once at9a0d8b5; all passed including real race and forced recovery, original limits held, ports closed. See Contribution-voting-emulator-evidence/README.md. Approval spent; no automatic rerun or application/live change.
