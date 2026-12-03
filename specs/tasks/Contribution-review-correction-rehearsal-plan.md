# Contribution review and correction emulator rehearsal

Proposed 2026-12-03 against main `b047bda` after PR89. The [offline queue](Contribution-review-queue-implementation.md) and [correction workflow](Contribution-correction-implementation.md) passed independent verification. This plan proposes an isolated browser rehearsal of the combined workflow, using the existing [Contribution UI](Contribution-pending-action-review-implementation.md) as the starting point. Sol Medium is sufficient. Expected provider cost is $0.

## 1. Outcome

A reviewer can see which captured actions lack evidence, complete an assessment, and handle a later dispute. The rehearsal must show what a pending report, an active hold and an approved correction each mean for a new Check. Changes survive a page reload. A retained earlier voting generation and winner remain readable with their original values.

## 2. Synthetic walkthrough

Use the PR87 and PR89 notice fixture with four original members, three performed actions, one planned task and two separate reports. Pin the fixture source, exact cards, report and correction decisions, context, membership, rubric, target publics and earlier vote before launch. Use the existing constructed outcome estimates and approvals for this control. The browser acts as either a fixture member or the separate independent reviewer. Use a fresh base for each of the automatic walkthrough, the concurrency case and the human review.

| Step | What to observe |
|---|---|
| Review the queue | The posted notice and acknowledgement are assessed. The date-error comment lacks duration. Show **2 of 3 assessed**, a targeted question and a blocked Check. The acknowledgement counts as reviewed even though its Contribution is zero. |
| Supply evidence and approve | Select the fixture's 15-minute response. It produces a draft. The reviewer separately approves it. Check now uses **3 of 3**. The planned task and report rows supply no performed-action credit. |
| Review the report | The north-entrance observation receives a no-change decision. The empty south-board report is flagged for correction. A new Check still selects the posting's existing assessment. |
| Place and verify the hold | Record the challenged Result and ask for timing and posting-window evidence. Show the difference between the pending publication and the verified hold. Once effective, the hold blocks a Check requiring the disputed posting. A target whose history excludes that performer remains usable. |
| Release the hold | Review the supplied evidence that the observation came after the board was cleared. Confirm the original assessment and release the hold. A fresh Check uses the original approved Result and shows the reason for release. |
| Approve a later replacement | Open a new case using the separate posting log. Review the candidate that changes Result from 1 to 0.5. The correction becomes selectable when the verified source reaches its availability. Reload and verify one selected assessment for the posting, raw posting Contribution of **0.5**, and the same earlier winner and generation hash. |

Retain the notice fixture's frozen vote as an explicitly historical view. The existing PR85 proof remains a compatibility check. An automated control also escalates a challenge to the event's identity and confirms that the original event and active hold stay visible.

## 3. Implementation and interface

- Keep the real application renderers and a default-off local adapter. Use the existing section modal for the queue, evidence and correction detail. Use existing Inter type, capsule controls and focus behavior. Show the action's captured text, outstanding evidence, approved revision, report status, dispute reason, and effective versus pending decision. Use confirmation on approval, hold, release and replacement. Use an explicit future Check button and a separate historical result view. Preserve `prototype/js/main.js` line endings and final CR when adding a hook.
- Serve the review panel from the fixture controller cache and an allowlisted loopback API. Bind views and mutation receipts to the selected fixture actor or reviewer, session, instance, source head and queue revision. A late reply cannot overwrite another actor's view. Disclose exact test-only identities. When a response is uncertain, retain its operation ID and offer status/retry for that same operation. Reconstruct the view after a reload. The browser may select predeclared commands and read their evidence. It cannot nominate a reviewer, grant approval, change a clock or supply a different scored card. New scores or evidence beyond the pinned fixture require separate scope.
- Reuse the PR87 and PR89 queue, correction and calculator logic. Keep the raw event, original assessment, mark provenance, correction requests, verified availability and superseded decisions replayable. Server-side authorization verifies role and exact pinned command. Guard Firestore address and project before bootstrap and every mutation. Storage uses snake_case fields. Use Compat for the browser bootstrap guard if needed. The browser reads and updates the rehearsal through the controller API, with no direct click-triggered Firestore fetches or legacy listener/hidden DOM writes.
- Persist an append-only bounded journal. Validate a proposed command on a private reconstruction before committing. A native transaction checks the expected current state and receipt, then atomically commits the journal step, updated control head and actor-bound receipt. Advancing source and publishing a Check uses the same compare-and-swap protection. No Check crossing a committed head change can be exposed as current. On cold readback, verify the source-bound journal and reconstruct the same capabilities before reading the current state. Do not deserialize a private in-process token or reuse a staged candidate as an approved assessment.
- Separate logical fixture cutoff from native emulator availability. Keep the PR89 constructed timestamps for deterministic replay and display them as fixture times. Record native emulator commit/readback proofs separately. A staged hold or replacement remains pending until its pinned successor source is committed and verified. Require exact cutoff equality behavior and prohibit claiming any native availability before verification. A later source or correction changes only new evaluations.
- Build the independent verifier and run the exact scenario offline before launch. Require a concrete source-pinned manifest of steps, paths, asset hashes, request/case limits, exact fixture admissions, expected outcomes and committed operational counters before enabling any actual SDK run. Reuse reusable parts of the previous supervisor and verification code without reopening its spent sessions.

## 4. Proposed emulator access and persistence

The [Firestore skill](../../.agents/skills/query_isr_firestore/SKILL.md) restricts database access to six ordinary collections. This rehearsal needs an explicit exception for the following new disposable paths only.

- Project `demo-contribution-correction-review`. Firestore `127.0.0.1:8080`, hub `44914`, logging `45914`, websocket `9174`, static UI `5860`, controller API `5862`. Expected entry point [local rehearsal](http://127.0.0.1:5860/main.html?emulator=1&correction_review_fixture=1). It serves only during an admitted session.
- Root `contribution_correction_trials/{session_id}`. Allow only `controls/{instance_id}`, `steps/{step_id}`, `payload_chunks/{chunk_id}` and `receipts/{operation_id}` under that root. Use declared instance IDs `automated_main`, `automated_race` and `human_main`. Bind all paths to declared or durably journaled IDs and the exact session/instance. The root and four child collections contain only fixture and operational metadata. Use known-address reads, no broad queries of old trials or ordinary app collections.
- Use a fresh worktree configuration, scratch output scoped to the new session, allowlisted public assets and local dependencies. Reject mismatched flags, remote endpoints, mixed project IDs, invalid session grants and occupied ports before startup or mutation. Bind the local API to loopback, using the exact served origin and per-session admission. Do not import/export project data, load credentials or a Gemini key, change Firestore rules, start the full Functions/Hosting stack, or deploy.

## 5. Proposed rehearsal limits

One new session with six automatic cases, each up to 120 seconds, followed by up to 45 minutes for human review and a 75-minute wall-clock limit including startup and shutdown. Use a hidden supervisor that records exact process ownership, visible expiry, non-renewing deadlines and actual usage. Stop only its own processes. Preserve failures, unrun cases and attempted charges. A lost-response test and its exact replay share the original case deadline.

| Boundary | Proposed ceiling |
|---|---|
| Machine | 2 GiB free RAM before startup and 1 GiB before additional clients or checks. Java heap 1 GiB. Server, sequential client and verifier RSS ceilings 512, 256 and 256 MiB respectively. At least 4 GiB free on A and 1 GiB on C. |
| Fixture and payload | Three instances, one source issue each, four source members. Existing PR87/89 event, report, revision and 1 MiB canonical snapshot limits apply. Up to 32 logical mutations and 8 Check previews per instance. Chunks up to 7 KiB and 64 chunks per packet. |
| Native requests | Up to 16 writes and 16 KiB per serialized commit including envelope. Up to 1,024 reads, 256 attempted writes, 512 KiB commit bytes and 96 commits per automatic case. Across the session, up to 8,192 reads, 2,048 attempted writes, 8 MiB commit bytes, 768 commits and 1,536 distinct paths. Transaction attempts count separately. |
| API and retained files | Up to 1,536 API calls and 128 mutation attempts, including retries and human steps. Up to 16 KiB per request and 64 KiB per response. Up to 128 MiB total new artifacts. Retain strict UTF-8 raw evidence, exact hashes and failure records. |

The admission preflight inventories each case plus the human walkthrough, including replay, native readback and shutdown. If the inventory exceeds a proposed ceiling, adjust the design within the approved limits or bring a revised allowance to the author before launch. Do not silently truncate evidence, drop validation or renew a spent session.

## 6. Acceptance and author review

| Automatic case | Required proof |
|---|---|
| 1. Boot and source binding | Local-only guards, exact fixture and path admission, verified empty and incomplete records, immutable event and report lineage. |
| 2. Queue and approval | Missing duration blocks Check. Adding the response produces a draft. Exact authorized approval gives 3 of 3 including reviewed zero. Wrong role, changed card and stale revision refuse. |
| 3. Dispute and hold | Report and staged hold leave the current assessment available. At verified cutoff, required history is blocked with a reason. Independent history is usable. Release selects the original assessment.  |
| 4. Replacement and reload | Corrected assessment is pending before availability and selected exactly once afterward. A fresh controller reconstruction from stored rows plus browser reload recovers the same result. A lost response and retry return the original receipt. |
| 5. Concurrent Check | Race a Check with an admitted head update. Only a current Check may publish. Verify the stale attempt makes no current generation change, conflicting operation reuse refuses, and earlier preview and winner hashes agree. In the race instance, follow the held state with a separate pinned identity escalation and verify that the original event and hold remain. |
| 6. Independent audit | Verify exact native steps, receipts, provenance and cutoff. Recompute all selected action, member, normalized Contribution and voting-weight rows with tolerance 1e-12. Compare expected head and outcome hashes. Audit request bounds and retained evidence. |

After the automatic cases pass, open the prepared human instance. Give the author the full clickable local link, timezone and expiry, and numbered clicks for choosing the member/reviewer, supplying the pinned duration, approving, placing and releasing the hold, applying the verified replacement, reloading, opening the earlier vote and confirming the outcome. Verify visual status, focus return and error recovery where browser tools work. State any missing visual evidence and use manual review for what remains. No developer-console step is needed from the author. At the end, gather the independent final readback, document acceptance and prove all owned ports closed.

## 7. Approval and status

- 2026-12-03 — PR89 merged and passed main CI. The author requested this planning document. This PR is documentation only.
- The proposed next authorization is to merge this plan and **approve emulator-only Contribution review and correction implementation and one rehearsal, including sections 2–6**. This includes the exact disposable access exception in section 4 and ceilings in section 5. Runtime launch follows verified preflight and pinned source admission. Production roles, AI-generated assessments, real profile data, source retraction, issue reopening and live scoring remain separate.

- 2026-12-03 — Author approved proceeding during planning. [Implementation contract](Contribution-review-correction-rehearsal-implementation.md) and offline schedule completed. The planning PR remains separately reviewable.

2026-12-03 — Rehearsal 01 stopped at the first Firestore read. The [startup evidence](Contribution-review-correction-rehearsal-evidence/startup-6c914f9/README.md) records the refusal and closed ports. The wrapper now validates the streaming request after its direction flag. The runtime correction awaits an authorized fresh session.

2026-12-03 — Session 02 passed six cases and the author accepted the walkthrough. [Retained verification](Contribution-review-correction-rehearsal-evidence/run-037b634/README.md) confirms the correction and earlier vote. All six ports closed.
