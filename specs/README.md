# ISR MVP specification (index)

Start with the [active handoff](HANDOFF.md) for merge state, approvals and the next tasks. Update it with each change during January 1-5, 2027.

[Stage 3AK](tasks/D2-sandbox-refresh-hour.md) measures the full hour on two PR218 workers, including denied requests and remaining capacity.

[Stage 3AJ](tasks/D2-sandbox-refresh-reads.md) compares dashboard and watch reads under updates, reconnection and access changes.

[Stage 3AI](tasks/D2-sandbox-optimized-hour.md) measures the full six-person hour on two optimized workers and verifies quota headroom and in-flight withdrawal.

[Stage 3AH](tasks/D2-sandbox-read-recovery.md) compares sandbox reads and tests protected journal recovery with withdrawals after capture.

[Stage 3AG](tasks/D2-sandbox-revision-hour.md) covers two offline revisions, a full synthetic restore and a six-person hour.

[Stage 3AF](tasks/D2-sandbox-shared-entry.md) verifies shared sessions, adoption, quota pressure, revocation and ISR parity across two processes on a disposable sandbox emulator.

[Stage 3AE](tasks/D2-sandbox-authenticated-entry.md) tests the original interface with paired synthetic accounts on two workers and two browser tabs. The 140 command decisions cover entry permissions.

[Stage 3AD](tasks/D2-sandbox-identity-contract.md) tests the synthetic Option A target, paired identities, revocation and concurrent exchanges in memory.

[Stage 3AC](tasks/D2-sandbox-option-a-plan.md) records direct IAP as the planning choice. Its [control review](tasks/D2-sandbox-option-a-controls.md) details access, indexes, costs and approval gates. Infrastructure stays closed.

[Stage 3AB](tasks/D2-sandbox-hosting-comparison.md) compares four hosting routes, updated costs and private access requirements. Activation remains on hold.

[Stage 3AA](tasks/D2-sandbox-external-readiness.md) consolidates external-testing gates and resolves pointer navigation during sandbox refresh.

[Stage 3Z](tasks/D2-sandbox-late-responses.md) protects a new session and its discussion draft from delayed replies in the offline browser rehearsal.

[Stage 3Y](tasks/D2-sandbox-return-browser.md) verifies re-invitation in the original interface while another visitor holds the former profile and an old tab stays open.

[Stage 3X](tasks/D2-sandbox-reinvitation.md) verifies that a returning visitor must sign in again and adopt afresh across both workers.

[Stage 3W](tasks/D2-sandbox-explicit-withdrawal.md) releases a matching profile on explicit withdrawal and tests concurrent renewal, reassignment and replay.

[Stage 3V](tasks/D2-sandbox-transfer.md) tests two visitors competing for and transferring a profile. Revocation stopped access but left a lease active.

[Stage 3U](tasks/D2-sandbox-interface-access.md) rehearses interactive sign-in, adoption and cross-tab access changes through the original sandbox interface.

[Stage 3T](tasks/D2-sandbox-access-rehearsal.md) tests a mock private gateway across two workers and two browser tabs with synthetic identities.

[Stage 3S](tasks/D2-sandbox-activation-review.md) reviews external readiness, security, costs and activation gates after the six-reader hour. External access stays closed.

[Stage 3R](tasks/D2-sandbox-reliability.md) fixes draft recovery, budget contention and cold directory reads, then verifies the six-reader hour.

[Stage 3Q](tasks/D2-sandbox-hour.md) measures a six-person hour with two workers, rollback, login expiry, quota refusal and draft loss.

[Stage 3P](tasks/D2-sandbox-privacy.md) tests participant withdrawal and backup recovery with a later edit, a missing receipt and a frozen result.

[Stage 3O](tasks/D2-sandbox-package.md) verifies a standalone offline package with two workers, session expiry and round #53 through review.

[Stage 3N](tasks/D2-sandbox-readiness.md) consolidates external testing readiness, voting feasibility, packaging gaps and operating costs after PR195.

[Stage 3M](tasks/D2-sandbox-pause.md) adds notification pause and resume with background and sleep recovery checks.

[Stage 3L](tasks/D2-sandbox-reconnect.md) tests interrupted renewals, simultaneous reconnects and quota recovery.

[Stage 3K](tasks/D2-sandbox-continuity.md) tests visible refresh after lease renewal, connection loss and permission revocation.

[Stage 3J](tasks/D2-sandbox-admission.md) compares both publication orders with size-aware Join, reconciled budgets and returning visitors.

[Stage 3I](tasks/D2-sandbox-mixed.md) measures the complete six-person workload and shows how publication order affects Join admission.

[Stage 3H](tasks/D2-sandbox-session-cost.md) measures session and notification costs, bounds concurrent watches and tests expiry cleanup.

[Stage 3G](tasks/D2-sandbox-shared.md) covers the local geography update, shared sign-out, confirmation transfer and in-app topic refresh across workers.

[Stage 3F](tasks/D2-sandbox-workers.md) tests competing workers, recovery, revocation and the corrected sandbox geography labels.

[Stage 3E](tasks/D2-andim-publication.md) covers lossless sandbox evidence, large-public publication, Join and rollback.

[Stage 3D decision](tasks/D2-sandbox-decision.md) keeps Bilim local. Read the [trial controls](tasks/D2-sandbox-trial-controls.md) and the corrected Andim capacity finding before considering external tests.

[Profile integrity](tasks/profile-integrity.md) covers employment parsing, in-law normalization and the guarded migration.

[Stage 3C offline cohort](tasks/D2-sandbox-cohort.md) records the multi-user workflow, fallback and quota drill on the full roster and imported history.

[Stage 3B.2 proposal](tasks/D2-external-sandbox-proposal.md) and [full-roster comparison](tasks/D2-population-comparison.md) record the proposed external sandbox boundaries and measured operation counts.

[Stage 3B.1 offline account rehearsal](tasks/D2-offline-account-access.md) covers sandbox access, application packages and the Firestore read comparison.

[Stage 3A external testing audit](tasks/D2-external-testing-readiness.md) records the PR179 sandbox boundaries and proposes the next offline identity and access work.

[Original interface integration audit](tasks/D2-prototype-integration-audit.md) and [proposed migration](tasks/D2-prototype-migration.md) preserve the existing prototype and isolate sandbox data. Stage 1 awaits approval.

[Sandbox history import preflight](tasks/D2-sandbox-history-import.md) pins the vetted offline source, its sanitized projection, and the exact sandbox target.

[Operating modes](../docs/ISR-MVP-Operating-Modes.md) and [D2 sandbox access](tasks/D2-sandbox-access.md) define the two data environments and the sandbox-first implementation plan.

[Values regeneration](tasks/Values-regeneration.md) - free-tier batch commands and resume behavior.

[Values profile import proposal](tasks/Values-profile-import.md) - local inventory and Firestore quota plan.

[Fresh Contribution case evaluation](tasks/Contribution-fresh-case-plan.md) - proposed unseen cases, Free limits and review checks.

[Local measurement questions](tasks/Contribution-pilot-local-measurement-questions.md) - six-case offline question responsibility and evidence checks.

[Local effect-ID pilot results](tasks/Contribution-pilot-local-effect-ids-results.md) - six valid worksheets and the evidence question still needed.

[Local effect IDs and digital privacy revision](tasks/Contribution-pilot-local-effect-ids.md) - six-case offline preview and privacy classification.

[Question-contract pilot results](tasks/Contribution-pilot-question-contract-results.md) - verified live behavior and remaining identifier and assessment issues.

[Contribution pilot question and attribution contract](tasks/Contribution-pilot-question-contract.md) - six-case offline schema and validation revision.

[Corrected-schema pilot results](tasks/Contribution-assisted-free-pilot-corrected-results.md) - new first responses and remaining interface and assessment issues.

[Free-tier pilot schema revision](tasks/Contribution-assisted-free-pilot-schema-revision.md) - root cause, corrected bodies and offline parser checks.

[Free-tier Contribution pilot results](tasks/Contribution-assisted-free-pilot-results.md) - six first responses, usage and binding failure analysis.

[Free-tier Contribution worksheet pilot](tasks/Contribution-assisted-free-pilot.md) - six fresh cases, pinned request limits and human review.

[Mocked offline Contribution implementation](tasks/Contribution-assisted-offline-implementation.md) - 14 cases, review flags and bypass tests.

[Revised AI-assisted Contribution assessment plan](tasks/Contribution-assisted-assessment-plan.md) - offline scope, evidence and human review gates.

[Blinded taxonomy selection rule test](tasks/Contribution-taxonomy-selection-blind-results.md) - original cases, ambiguity variants and reviewer dispositions.

[Contribution taxonomy selection rules](tasks/Contribution-taxonomy-selection-rules.md) - guidance for the three remaps and human review of ambiguity.

[Full Contribution mapping replay](tasks/Contribution-full-mapping-replay.md) - paired action ranks, member ranks and effective vote weights.

[Contribution mapping sensitivity](tasks/Contribution-mapping-sensitivity.md) - paired alignment and rank changes on the same synthetic publics.

[Blinded taxonomy selection](tasks/Contribution-blind-taxonomy.md) - full-taxonomy offline review with prior mappings and scores withheld.

[Contribution completion evidence and rerun](tasks/Contribution-completion-evidence.md) - case-specific proof for the four disputed outcomes.

[Blinded Contribution calibration](tasks/Contribution-blind-calibration.md) - independent score comparison and remaining disagreements.

[Combined Contribution calibration](tasks/Contribution-calibration-findings.md) - findings and disagreement cases across all five levels.

[Contribution calibration endpoints](tasks/Contribution-calibration-endpoints.md) - offline pairs for signed 20 and 100 scores.

[Offline Contribution calibration](tasks/Contribution-offline-calibration.md) - comparison and evidence checks for four draft actions.

[Multi-item Contribution scoring criteria](tasks/Contribution-effect-criteria.md) - proposed thresholds and worked judgments.

[145-item Contribution alignment](tasks/Contribution-item-alignment.md) - reviewed item scores through voting.

[Offline analysis of both development trials](tasks/Contribution-trial-failure-analysis.md) - comparison, limitations and recommended stop.

[Revised development batch](tasks/Contribution-revised-batch.md) - offline preparation for six revised assessments.

[Offline prompt revision](tasks/Contribution-prompt-v2.md) - revised instructions and both batch hashes for review.

[First development results](tasks/Contribution-D-first-results/README.md) - human review pending.

[Development batch runner and mock evidence](tasks/Contribution-first-development-batch.md) - offline verification complete, paid admission disabled.

[First development batch proposal](tasks/Contribution-first-development-batch.md) - offline runner scope and proposed cost reservation.

**2026-12-04 - [Development count connection](tasks/Contribution-count-only.md)** prepared with disabled admission and mock coverage.

**2026-12-04 — [Development token counting](tasks/Contribution-count-only.md)** prepared with mock dispatch and verified receipts. Provider execution awaits approval.

**2026-12-04 — [Offline schema revision](tasks/Contribution-batch-offline.md)** moves the response schema into system instructions for counting. Both batch manifests regenerated. Provider verification awaits authorization.

**2026-12-03 — [Offline Gemini Batch adapter](tasks/Contribution-batch-offline.md)** prepared after PR96. Mock verification only. Execution awaits separate authorization.

[Offline draft-assessment simulation](tasks/Contribution-draft-trial-mock.md) — constructed controls only.

**2026-12-03 — PR94 merged.** The [draft-assessment trial plan](tasks/Contribution-draft-assessment-trial-plan.md) uses the twelve approved judgments. Section 2 awaits offline implementation approval. No provider use authorized.

**2026-12-03 — PR92 merged.** The [benchmark review sheet](tasks/Contribution-assessment-benchmark-fixtures/REVIEW.md) and independent report cover the twelve constructed controls. Proposed semantic judgments await author review.

**2026-12-03 — PR91 merged.** The accepted browser rehearsal is on main. The [12-case assessment benchmark](tasks/Contribution-assessment-benchmark-plan.md) proposes evidence and scoring checks before a larger pilot. Offline implementation awaits approval.

**2026-12-03 — Rehearsal implementation.** The [contract](tasks/Contribution-review-correction-rehearsal-implementation.md) covers the isolated browser, native journal and independent verification. Offline admission checks precede the single emulator rehearsal.

**2026-12-03 — PR89 merged and passed main CI.** The [Contribution review and correction rehearsal](tasks/Contribution-review-correction-rehearsal-plan.md) proposes a bounded emulator session using the synthetic notice case. The access exception and rehearsal limits await author approval.

**2026-12-03 — PR88 merged.** The [offline correction contract](tasks/Contribution-correction-implementation.md) and notice walkthrough verify scoped holds, release, replacement and frozen earlier results. The implementation is ready for review.

**2026-12-03 — PR87 merged and passed main CI.** The [Contribution correction policy](tasks/Contribution-correction-policy.md) proposes when a dispute blocks future Checks and how a revised approval becomes effective. Policy and offline implementation await author approval.

**2026-12-03 — Offline review queue implemented.** PR86 merged at `3fbe0c8`. The [implementation contract](tasks/Contribution-review-queue-implementation.md) and [worked example](tasks/Contribution-review-queue-example.md) cover independent reviews, evidence gaps, report triage and complete future previews for the same four original members. The next gate is review of this implementation. Earlier acceptance sessions remain closed.

**2026-12-03 — PR85 merged.** Main `c79f2bc` passed Node and Python CI. The [offline review queue plan](tasks/Contribution-review-queue-plan.md) proposes independent action reviews, evidence requests and separate report triage. Sections 3–6 await implementation approval. Earlier checkpoints below are historical. All previous sessions remain closed.


Current checkpoint (2026-12-03): [Pending-action local review accepted](tasks/Contribution-pending-review-evidence/run-adda092/README.md):6actualcases + author manual UI,80native rows/7assessments/7generations/error0/journals verified; allportsclosed/sessionSPENT. Final evidence-head CI/readiness/explicit merge PR85 next. No provider/live/deploy change.


Current checkpoint (2026-12-03): author accepted the [exact new packet](tasks/Contribution-pending-review-fixtures/REVIEW.md); [runtime/native audit contract](tasks/Contribution-pending-action-review-implementation.md) and one source-pinned admission prepared.13focused Node/5Python/full offline inventory pass; exact-head freshCI/host recheck before ONE approved6case+human session. No actual session/provider/live change yet.


Current checkpoint (2026-12-03): PR84 merged/main CI passed; sections3-8 implementation authorized. [Pending-review code/schema](tasks/Contribution-pending-action-review-implementation.md) and [one draft review packet](tasks/Contribution-pending-review-fixtures/REVIEW.md) prepared. Ten focused Node/five independent Python checks pass; separate author semantic acceptance precedes real publication/SDK session. No provider/live change.

Current checkpoint (2026-12-03): PR83 merged d705cb8/main CI passed; all accepted sessions closed/spent. [New pending-action review plan](tasks/Contribution-pending-action-review-plan.md) separates the new comment from an evidence report, proposes a reviewed five-action source and finite local UI validation. Documentation only; exact new card/report approval and sections3-8 implementation/path/resource gates remain required.

Current checkpoint (2026-12-03): [Assessed-history manual review accepted](tasks/Contribution-assessed-history-ui-evidence/review-497fc67/README.md); independent78row full source/math audit error0, verified carried totals and frozen vote/report/feedback flow. Owned services stopped/all6portsclosed, both sessions spent/no actual8case rerun. Final PR83evidence CI/readiness/explicit merge next; no live/provider change.

Current checkpoint (2026-12-03): author approved the bounded human-only continuation. [Review-only admission](tasks/Contribution-assessed-history-ui-review-admission.json) and strict carry-forward SDK/server/launcher/auditor prepared;5focused checks and independent offline human flow pass.105pins/fullCI/host gates precede one60minhuman/75minouter launch; old8actual cases untouched, no live/provider change.

Current checkpoint (2026-12-03): assessed-history8actual cases passed once/independent102row error0; [evidence](tasks/Contribution-assessed-history-ui-evidence/run-b3e1490/README.md). Human review unproven after stopped/expired supervisor; reported wall elapsed exceeded original lease, all ports now closed. [Human-only continuation proposal](tasks/Contribution-assessed-history-ui-review-continuation.md) requires explicit new clock approval with all resource charges carried; PR83draft/no actual8case rerun.

Current checkpoint (2026-12-03): PR82 merged/main CI passed; author approved sections3-8. [Assessed-history implementation](tasks/Contribution-assessed-history-ui-implementation.md) and exact admission prepared,10focused checks/independent error0 and bounded installed-codec preflight passed. Actual eight-case emulator session/human acceptance pending full fresh CI/host gates; no live/provider change.

Current checkpoint (2026-12-02): PR81 merged5b2a8c9/main Node+Python CI passed; offline four-card assessment proof accepted/spent. [Next emulator/UI plan](tasks/Contribution-assessed-history-ui-plan.md) proposes complete native publication/current-head coverage, evidence/report UI and new Check/Join/frozen voting. Documentation only; explicit plan merge and sections3-8 approval required before implementation/runtime.

Current checkpoint (2026-12-02): [Offline captured-assessment proof](tasks/Contribution-assessment-evidence/run-60bbf0f/README.md) passed16cases/all4approved cards with independent full-row error0,1.954s. One allowance complete/spent, no retry/model/SDK/live work. Final PR81CI/readiness next; later assessed-history emulator/UI remains separately gated.

Current checkpoint (2026-12-02): PR80 merged60faf0e/main CI passed; approved offline assessments implemented through intake/bridge/tests. [Four DRAFT cards](tasks/Contribution-assessment-fixtures/REVIEW.md) await author review before the one positive120s pilot. Focused6Node/4Python pass; full CI/PR next. No provider/SDK/live work.

Current checkpoint (2026-12-02): PR79 merged5f0e0f7/main CI passed, capture acceptance complete/stopped. [Captured-action assessment plan](tasks/Contribution-assessment-plan.md), documentation only: four author-reviewed synthetic evidence cards, strict source/calculator bridge and proposed new finite offline pilot. No implementation/provider/DB authority; capture/older admissions spent.

Current checkpoint (2026-12-02): [Contribution capture accepted](tasks/Contribution-capture-evidence/final-739675b/README.md), six automatic cases and author manual review passed; independent100-row audit/owned shutdown/all6portsclosed complete. Original allowance spent, final PR79 CI/review next; no assessments/live cutover.

Current checkpoint (2026-12-02): PR78 merged/main CI passed; author approved emulator-only capture sections3-7. [Capture implementation](tasks/Contribution-capture-implementation.md) and eight focused checks prepared; exact admission/full CI/readiness precede actual execution. No real assessments or live cutover.

Current checkpoint (2026-12-02): PR77 merged/main CI passed. [PD-10](decisions/PD-10-automatic-closure-feedback.md) records automatic all-task completion closure with continuing feedback. [Emulator capture plan](tasks/Contribution-capture-plan.md) proposes the next writer/UI/epoch increment; no implementation or new runtime allowance yet.

Current checkpoint (2026-12-02): [Offline Contribution source-history acceptance](tasks/Contribution-source-history-evidence/README.md) complete:32 cases/44 independent readings/4 bridge rows, max error0. PR77 final CI/review next; fixture_bound assurance, no real source capture/DB/live changes.

Current checkpoint (2026-12-02): PR76 merged/main CI passed; author approved [offline source resolver](tasks/Contribution-source-history-implementation.md). Strict fixture-bound JS/Python selection and32 protocol cases prepared; source-pinned smoke/full CI pending. No live/capture/provider changes.

Current checkpoint (2026-12-02): PR75 merged a50b861/main CI passed; accepted local Contribution UI is complete and its sessions closed. [Source-history resolver plan](tasks/Contribution-source-history-plan.md) proposes the next bounded offline increment. Roadmap/component checkpoints reconciled; no source capture/DB/provider/live implementation authorized.

Current checkpoint (2026-12-02): [Contribution UI local acceptance](tasks/Contribution-ui-evidence/README.md) passed8 automatic cases and accepted author manual review; independent human stored score/winner/task error0, owned processes stopped/ports closed. Final PR75 CI/review next; no live cutover.

Current checkpoint (2026-12-02): [Contribution UI integration](tasks/Contribution-ui-implementation.md) approved including exact local paths/resources and finite automated/human acceptance. Offline implementation/preflight ready; actual admission waits for full CI/readiness. No live or provider work.

Current checkpoint (2026-12-01): PR73 merged81f9c37. [Contribution app/UI local plan](tasks/Contribution-application-ui-integration.md) prepared for review; no code or new runtime approval.

Current checkpoint (2026-12-01): [Contribution voting tiny SDK acceptance](tasks/Contribution-voting-emulator-evidence/README.md) complete; six-case approval spent, final evidence PR73 under review. Application C/UI/live behavior unchanged.

Current checkpoint (2026-12-01): PR72 merged; author approved [tiny Contribution voting SDK integration](tasks/Contribution-voting-emulator-implementation.md). Prepared/final CI and RAM gates precede a single source-pinned six-case run; no actual emulator acceptance yet.

Current checkpoint (2026-12-01): PR71 merged77fb794. [Contribution voting boundary](tasks/Contribution-voting-boundary.md) implements the approved signed-score/nonnegative-power and history/freeze policies as a pure opt-in module; review/merge pending. [Next SDK proposal](tasks/Contribution-voting-emulator-proposal.md) needs separate approval. Application C remains unchanged.

Current checkpoint (2026-11-30): [Contribution E1 SDK acceptance complete](tasks/Contribution-emulator-e1-evidence/final-sdk-summary.json), including explicitly approved forced-shutdown recovery. Review PR71; author merge remains required. Application scoring remains unchanged. Older checkpoints below are historical.

This folder is the single, living specification of the ISR MVP. For each component it records:
- the **intended design**: links to `docs/`, or to a decision page where one overrides `docs/`;
- the **as-built** behaviour: verified, with `file:line` evidence;
- the **gaps** between the two.

Task specs live in `tasks/` and decisions in `decisions/`.

Current checkpoint: PR70 merged8c386c8/main CI passed. [Contribution E1 implementation](tasks/Contribution-emulator-e1-implementation.md) and [fixed admission](tasks/Contribution-emulator-e1-admission.json) prepared; actual emulator acceptance remains pending.

Current checkpoint: PR69 merged8e5125c/main CI passed. [Contribution emulator E1 proposal](tasks/Contribution-emulator-e1-proposal.md) prepared: isolated SDK persistence/read-back, proposed exact paths/limits/ten cases; implementation approval remains required. Application scores remain unchanged.

Current Contribution work: [offline component](05-contribution.md), [task/120-action pilot](tasks/Contribution-offline-pilot.md). Current-only CS/current CR prepared once, historical CR per action; application integration remains pending.

Current checkpoint: [E1 bounded completion/evidence](tasks/M3-c3a-e1-evidence/README.md) finished; PR67 review-ready. Six cases attempted:100/301 numerical and structural19 pass;1000 exact Node but audit timeout,9150 candidate timeout, structural100 timeout. Prior charges/caps retained; C3b remains NO-GO. Next is explicit PR67 review/merge, then a separate offline performance design.

Previous checkpoint: [R1 optional Values metadata recovery](tasks/Values-optional-metadata-recovery.md), live dry run ready224/zero conflicts and synthetic recovery passed; [author-only runbook](tasks/Values-optional-metadata-author-runbook.md) prepared. No live apply or AI calls.

Previous checkpoint: [scoped DB completeness audit and restoration proposal](tasks/DB-completeness-audit-report.md): no missing historical scoped documents;224 optional-metadata recovery candidates,16 unresolved grounding cases; no repairs or AI calls.

Previous checkpoint: [grounding metadata dry run and recovery rehearsal](tasks/Values-grounding-dry-run.md), ready224/zero conflicts; [post-audit restoration log](tasks/DB-audit-restoration-followups.md) holds16 cases. [Author-only runbook](tasks/Values-grounding-author-runbook.md) prepared; no live writes or AI calls.

Previous checkpoint: [read-only grounding inventory](tasks/Values-grounding-inventory-report.md):224 verified recoverable profiles,16 review cases; no database writes or AI calls.

Previous checkpoint: [offline overall-grounding implementation](tasks/Values-grounding-offline-implementation.md), retargeted to main after CBC verification PR #53 merged; both merges authorized in order. Existing-profile backfill remains separate.

Previous checkpoint: [CBC emulator/browser evidence](tasks/CBC-emulator-report.md), with [offline overall-grounding implementation plan](tasks/Values-grounding-offline-implementation.md) next. No production operations.

Previous checkpoint: [CBC table-only scoring and removal from all 100 examples](tasks/CBC-table-only.md), retargeted to main after documentation PR #51 merged; both merges authorized in order. No live migration or deployment.

Previous checkpoint: [X eligibility, MVP cutoff and Values metadata reconciliation/specification](tasks/X-eligibility-values-reconciliation.md), documentation only after the author's 2026-11-21 decisions. Existing C1 PR #50 is separately open/green. New scoring/metadata implementation, backfill and C2/live operations are not implicit.

Previous checkpoint: [C1 offline publication protocol](tasks/M3-generation-protocol.md) implemented after explicit approval; [result and limitations](tasks/M3-generation-protocol/README.md). Design #49 is merged. Next scope is a separately approved C2 isolated-emulator slice, not automatic runtime/import/rules/deployment work.

Current M3 preparation: [one-case quotation retest](tasks/M3-one-case-retest.md), offline only; two-call/US$0.27 proposal needs fresh paid approval.

Next M3 work: [two-case staged pilot preflight](tasks/M3-two-stage-pilot.md), offline only; fresh paid allowance and reviewed transport adapter required.

Current M3 work: [approved staged runtime integration](tasks/M3-emulator-staged-integration.md) is implemented on an emulator-only feature branch with [mocked evidence and human preview steps](tasks/M3-staged-runtime-report.md). No paid calls or deployment; full-population and real-model quality remain gated.

Created by task S0 (`tasks/S0-restructure-specs.md`). Every component file states the commit its as-built evidence was checked against. The audited code state is commit `0620f27` (PD-6).

---

Current checkpoint: [M3 context correction](tasks/M3-context-contract-fix-proposal.md) implemented and offline/emulator checks passed; [corrected real pilot](tasks/M3-corrected-pilot-report.md) stopped onHTTP400 before a valid model result. [Bounded technical continuation](tasks/M3-provider-compatibility-continuation.md) needs author approval; no third actual request is authorized. Full-population publication capacity/performance and deployment remain gated; historical public scoring is unchanged.

## Status legend

| Label | Used for | Meaning |
|---|---|---|
| IMPLEMENTED | component or statement | The intended design is in the code and the evidence shows it. |
| PARTIAL | component or statement | Some of the intended design is in the code, or it is implemented differently. |
| NOT IMPLEMENTED | component or statement | Nothing of the intended design is in the code. |
| UNSURE | component or statement | Not verified. Treat it as unknown, never as true. |
| VERIFIED | evidence | Confirmed by reading the cited code, and where marked "(data)", by recomputing stored values (as in IF). |

**IF** = `claude_export/IMPLEMENTATION_FACTS.md`. "IF l.N" points to a line in that file, which cites the code.

---

## Precedence rules

1. **Decision pages override `docs/` for the intended design.** Each page in `decisions/` lists the `docs/` sections it overrides. `docs/` itself is never edited.
2. **`docs/` is the normative intended design** wherever no decision page overrides it. Where two docs contradict each other, the component file records a Gap. Neither side wins without an author decision.
3. **As built: the code is the truth.** `IMPLEMENTATION_FACTS.md`, `EMBEDDINGS.md` and `SCHEMA.md` in `claude_export/` are the audited evidence. Anything they do not cover is UNSURE until verified.
4. **`ISR_PROJECT_MANIFESTO.md` is vision only** (S0-D1). Its rules and formulas are superseded by the component files; `00-vision-and-scope.md` lists what supersedes what.
5. **`docs/mvp.html` is a public-facing design overview, not normative** (S0-D2).
6. Agent files and skills (`.agents/`, `.antigravity/`, `CLAUDE.md`) point here. They do not override anything in this folder.

## Rules

- **One home per fact.** Each formula, threshold and parameter lives in exactly one component file. Skills, agent files and other specs link to it and do not copy it.
- **Evidence or UNSURE.** Every as-built statement carries `file:line` plus VERIFIED, or it says UNSURE. Do not fill gaps from `docs/`.
- **Never "correct" the as-built side to match the design.** Record the difference under Gaps instead.
- **Tasks.** Each task spec lives in `tasks/` and names the component files it changes. When a task is done, its outcome is merged into those files (Change history), and the task gets "merged into" links.
- **Decisions.** One short page per decision in `decisions/`. Component files cite decision ids.
- **Changes to the MVP code** happen on a branch, are tagged, and are recorded in the matching component file (PD-6). Each component's "Verified against" line is then updated.

---

## Components

| File | Component | Status | Written in |
|---|---|---|---|
| [00-vision-and-scope.md](00-vision-and-scope.md) | Vision, scope, what supersedes the manifesto | n/a | S0 batch 1 |
| 01-architecture.md | Architecture, implementation paths | planned | S0 batch 2 |
| [02-data-model.md](02-data-model.md) | Collections, fields, invariants | PARTIAL | S0 batch 1 |
| [03-relevance.md](03-relevance.md) | Relevance R = D, G, S, X | PARTIAL | S0 batch 1 |
| [04-expertise.md](04-expertise.md) | Expertise E, canonical baseline and intended mr1 | PARTIAL; mr1 specified, not implemented | M3 |
| [05-contribution.md](05-contribution.md) | Contribution C | local pending-action review accepted; production integration gated | Contribution |
| [06-aggregation-and-voting.md](06-aggregation-and-voting.md) | Normalisation, member ISR, vote tally, options | PARTIAL | S0 batch 1 |
| 07-analyzer.md | Issue Analyzer | planned | S0 batch 2 |
| 08-values-subsystem.md | Values narratives, vectors, public VoV | planned | S0 batch 2 |
| 09-identity-access-security.md | Login, rules, AAuth, gISR | planned | S0 batch 2 |
| 10-ui-flows.md | UI flows | planned | S0 batch 2 |
| 11-synthetic-data-and-seeding.md | Synthetic data and seeding scripts | planned | S0 batch 2 |
| 12-embeddings.md | Embeddings | planned | S0 batch 2 |
| 13-deployment-and-ops.md | Deployment, logging, operations | planned | S0 batch 2 |
| 14-conventions.md | Terminology, naming, code and UI conventions | planned | S0 batch 2 |

## Decisions

| Id | Title | Affects |
|---|---|---|
| [PD-1](decisions/PD-1-scope-inclusion-soft-d.md) | Scope, inclusion floor, soft D (paper D-001) | 00, 03, 07 |
| [PD-2](decisions/PD-2-resources-and-money.md) | Resources and money (paper D-002); superseded by PD-8 | 04, 06 |
| [PD-3](decisions/PD-3-additive-formula.md) | Additive formula, mean normalisation (paper D-006) | 06 |
| [PD-4](decisions/PD-4-analyzer-governed-artifact.md) | Analyzer as a governed artifact (paper D-004) | 07 |
| [PD-5](decisions/PD-5-gisr-and-access.md) | gISR and access (paper D-007) | 05, 09, 10 |
| [PD-6](decisions/PD-6-mvp-status-and-paper.md) | MVP status and the paper (paper D-011, D-012) | all |
| [PD-7](decisions/PD-7-terminology.md) | Terminology (paper D-008) | 14 |
| [PD-8](decisions/PD-8-resources-option-level.md) | Resources and money option-level; E = education + experience with age floor | 02, 04, 06, 07, 10 |
| [PD-9](decisions/PD-9-multi-reference-derivation.md) | Intended mr1 reference-chain, paired scores, affected-person X and single-floor E; implementation pending | 02, 03, 04, 06, 07, 12 |
| [S0-D1](decisions/S0-D1-manifesto-is-vision.md) | The manifesto is vision only | 00, README |
| [S0-D2](decisions/S0-D2-mvp-html-overview.md) | `docs/mvp.html` is a non-normative overview | 00, 09, 10 |
| [S0-D3](decisions/S0-D3-if-gisr-aauth-correction.md) | Correction of IF l.87 and l.127 | 09 |
| [S0-D4](decisions/S0-D4-mvp-html-exception.md) | `docs/mvp.html` author edits are the only docs/ change in S0 | S0 acceptance |

Source of the PD pages: `tasks/S0-decisions-to-import.md`.

## Tasks

| Task | Status | Changes components |
|---|---|---|
| [S0-restructure-specs](tasks/S0-restructure-specs.md) | open (step 3, batch 1 done) | all; README |
| [A1-canonical-isr](tasks/A1-canonical-isr.md) | DONE: v2 merged (PR 7), deployed, migrated and smoke-tested on live 2026-11-09 | 02, 03, 04, 06, 10 |
| [A2-expertise-cleanup](tasks/A2-expertise-cleanup.md) | implemented on branch `a2-expertise-cleanup`; live migration pending (author) | 02, 04, 07, 10, 11 |
| [A3-options-and-g-anchors](tasks/A3-options-and-g-anchors.md) | implemented on branch `a3-options-and-g-anchors`; live migration pending (author) | 02, 03, 06, 10 |
| [M1-firestore-recovery](tasks/M1-firestore-recovery.md) | Recovery of R0 backups to an isolated emulator | live rollout |
| [R0-keep-alive](tasks/R0-keep-alive.md) | done 2026-11-08: merged (#2-#4), deployed, A2/A3 migrated, smoke test passed | rules, CI, backup, merge of A2/A3 |
| [U1-smoke-test-fixes](tasks/U1-smoke-test-fixes.md) | done 2026-11-08 (#5, deployed, verified) | 10 (UI) |
| [L1-deadlines-and-management-decisions](tasks/L1-deadlines-and-management-decisions.md) | DONE: merged (PR 9), migrated and deployed on live 2026-11-09; nightly run daily at 00:30 (first run checked 2026-11-10) | 02, 06, 10 |
| [U2-voting-todo-list-limit](tasks/U2-voting-todo-list-limit.md) | DONE: merged (PR 10), deployed and checked on live 2026-11-09 | 10 (UI) |
| [U3-message-sorting](tasks/U3-message-sorting.md) | DONE: merged (PR 11), deployed and checked on live 2026-11-09 | 10 (UI) |
| [U4-voting-view-messages](tasks/U4-voting-view-messages.md) | DONE: merged (PR 12), deployed and checked on live 2026-11-09 | 10 (UI) |
| [U5-esc-and-geotag](tasks/U5-esc-and-geotag.md) | DONE on live 2026-11-10 (PR 15); the issue location from the Analyzer follows after A4 | UI |
| [U6-issue-location](tasks/U6-issue-location.md) | merged PR #21 on 2026-11-12; AC2-AC5 passed and saved; combined Node 88 / Python 105 (one skip); live pending author | UI, 07 (Analyzer), 03 (G) |
| [U7-page-cache](tasks/U7-page-cache.md) | DONE on live 2026-11-11 (PR 17): every hosting response is sent with `no-cache` | UI, 13 (hosting) |
| [D1-demo-scenarios](tasks/D1-demo-scenarios.md) | IMPLEMENTED; emulator AC1-AC4 and core live AC5 rehearsal verified; [live report](tasks/D1-live-report.md) | Demo data, lifecycle, UI |
| [D1-coalition-helper](tasks/D1-coalition-helper.md) | IMPLEMENTED; #37 merged, all author stages and decisive creator UI completed; canonical server result verified | D1 rehearsal, CLI |
| [M3-analyzer-guardrails](tasks/M3-analyzer-guardrails.md) | Documentation authorized/revised to PD-9; runtime and calibration pending | Analyzer, scoring, drafts, UI |
| [M3-offline-calibration](tasks/M3-offline-calibration.md) | Saved-vector selection complete; zoning100-chain/coverage and next policy/budget gate recorded; runtime pending | Calibration, implementation planning |
| [M3-scoring-core](tasks/M3-scoring-core.md) | Pure JS/Python arithmetic and A/B formation implemented/tested; application integration pending | Scoring, independent checker |
| [U10-similar-active-issues](tasks/U10-similar-active-issues.md) | IMPLEMENTED; author emulator/live Check acceptance recorded | Analyzer, UI, membership |
| [U11-profile-search](tasks/U11-profile-search.md) | IMPLEMENTED; merged/author-hosted; numeric adoption accepted live | Profile adoption, UI |
| [U9-member-preview-popup](tasks/U9-member-preview-popup.md) | Count labeling and immediate member popup rendering implemented, deployment pending | UI, Analyzer |
| [U8-map-tiles](tasks/U8-map-tiles.md) | merged PR #22 on 2026-11-12; AC1/AC2 passed and saved; combined Node 91 / Python 105 (one skip); live AC3 pending author | UI |
| [P2-homes-and-property](tasks/P2-homes-and-property.md) | merged PR #23 on 2026-11-12; emulator AC2-AC4 pass on A5 PR #24; coordinated A5 deployment required; live AC5 pending author | 02, 03 (G), 06 (D) |
| [A1b-expertise-placeholder](tasks/A1b-expertise-placeholder.md) | DONE: merged (PR 13), applied on live 2026-11-09 (3 publics, 150 members) and checked | 02, 04, 06 |
| [A4-working-ai](tasks/A4-working-ai.md) | merged PR #20 on 2026-11-12; phases A-C/AC1-AC7 complete and saved (9,150 people, two publics); live phase D/AC8 pending author | 02, 03, 04, 07, 12, 13 |
| [P1-profile-review](tasks/P1-profile-review.md) | merged PR #25 on 2026-11-12; emulator AC1-AC3/AC5 passed and exact skill IDs retained; live AC4 remains the author's coordinated step | 11 (synthetic data), 04 |
| [A5-local-residential-scope](tasks/A5-local-residential-scope.md) | merged PR #24 on 2026-11-12; integrated release verified, Node 98 / Python 105 (one skip); resolves P2 locality; live pending author | 03, 07 |

Development plan: [DEVELOPMENT-PLAN](DEVELOPMENT-PLAN.md): overall milestones and detailed remaining work, approved by the author (2026-11-12).

Release: [2026-11-12 checkpoint](tasks/INTEGRATED-release-2026-11-12.md), main `47e835a`; local integration complete. [Live rollout runbook](LIVE-ROLLOUT.md): author-only steps, pending backup recovery rehearsal/window/billing confirmation.

Handoff: [HANDOFF](HANDOFF.md): the current checkpoint, branch state and next steps.

Historical roadmap: [ROADMAP-demo](ROADMAP-demo.md): demonstration definitions and original staged estimates (2026-11-07); current status and remaining-work estimates are in the development plan.

S0 artefacts: [S0-inventory-report](tasks/S0-inventory-report.md), [S0-structure-proposal](tasks/S0-structure-proposal.md), [S0-decisions-to-import](tasks/S0-decisions-to-import.md).

---

## Contradiction map

The ids come from `tasks/S0-inventory-report.md` §3, where each contradiction is described in full.

- *open*: no decision yet.
- *decided*: a decision page settles the intended design. The code may still differ; see the owning file.
- *resolved*: the contradiction no longer exists.

| Id | Topic | Owner | State |
|---|---|---|---|
| C-01 | Competing "sources of truth" | 00 / README | decided (S0-D1, precedence rules above) |
| C-02 | `mvp-current-spec.md` claims to be as-built | 00 | decided (superseded; banner in S0 step 5) |
| C-03 | `AGENTS.md` location | 01 | resolved (it is `.agents/AGENTS.md`) |
| C-04 | Referenced files missing from the repo | 07 | open |
| C-05 | One companion file vs two; examples not sent | 07 | open (PD-4 makes the library public and versioned) |
| C-06 | Threshold sign: ≥ vs > | 03 | open |
| C-07 | Threshold editable or not | 03 | open |
| C-08 | Top-100 cap, creator always added, seeded membership | 03 | partly decided (PD-1: all affected members take part) |
| C-09 | Joining by special request | 03 | open |
| C-10 | D tiers vs binary gate vs heuristic | 03 | decided (PD-1: D is soft, never a gate) |
| C-11 | Unimplemented employment values; `features` excludes everyone | 03 | partly decided (PD-1: no hard exclusion); A3 adds interests and places to D |
| C-12 | G anchor home vs home-or-work | 03 | decided (docs 2026-11-04: nearest of home, work and property); implemented by A3 for new publics |
| C-13 | G cutoff at μ + 3σ | 03 | open |
| C-14 | μ/σ tables differ | 03 | open |
| C-15 | Meaning of σ ("impact radius") | 03 | open |
| C-16 | Issue vector stored or not; random fallback | 03 / 12 | open |
| C-17 | Profile-vector input template | 12 | open |
| C-18 | Default relevance weights | 03 | open |
| C-19 | Who may edit weights | 07 | decided (PD-8: nobody types a number; the starter only clarifies the context) |
| C-20 | Weight sums not validated | 07 | open |
| C-21 | 40/30/30 fallback vs "default" | 06 | decided (author, docs 2026-11-04: no fallback; `needs_clarification` / `not_consistent`). As built, 190 of 192 seeded publics still use 0.4/0.3/0.3 (A2 CHANGES) |
| C-22 | Weighted vs unweighted expertise | 04 | open |
| C-23 | Expertise baseline 1.0 vs 0 | 04 | decided (PD-8: education floor min(age, 30)/30, no baseline term); implemented by A2 |
| C-24 | CBC table | 04 | open |
| C-25 | CBC adjustment factor | 04 | Exponent direction corrected in docs; credential mapping/recency gaps explicit in04 |
| C-26 | Cosine clamp in education | 04 | open |
| C-27 | Decay, age penalty, contemporary importance | 04 | partly decided (PD-8: no age penalty, no contemporary importance; recency decay kept, not applied as built) |
| C-28 | Expertise data sources and collections | 04 / 02 | decided (PD-8: education and experience only; resources and money are option-level) |
| C-29 | Expertise unbounded vs normalised to [0,1] | 04 | decided (PD-3: divided by the public mean) |
| C-30 | Contribution formula with or without sentiment | 05 | open |
| C-31 | When Contribution is computed | 05 | open |
| C-32 | Contribution factors and collections | 05 / 02 | open |
| C-33 | Four normalisation statements | 06 | decided (PD-3: divide by the public mean); zero/negative mean open |
| C-34 | What weights a vote | 06 | decided and implemented by A1 v2 (member ISR; live 2026-11-09) |
| C-35 | Vote outcome not computed or persisted | 06 | decided and implemented by A1 v2 (server trigger stores scores, winner, tally, tasks; live 2026-11-09) |
| C-36 | 36 vs 38 conflicts | 08 | open |
| C-37 | VoV dimensionality | 08 | open |
| C-38 | Meaning of the "private" context | 08 | open |
| C-39 | VoV stable vs per-public | 08 | open |
| C-40 | Vectorizer temperature | 08 | open |
| C-41 | IF claim about gISR/AAuth in the docs | 09 | resolved (S0-D3, commit `60a9c1c`) |
| C-42 | PLAN.md vs IF on Analyzer outputs | 11 | open (IF is the audited source) |
| C-43 | IF header describes an uncommitted tree | 11 | resolved (PD-6: audited state is `0620f27`) |
| C-44 | Six-collection matrix vs real collections | 02 / 14 | open |
| C-45 | snake_case rule vs camelCase fields | 02 / 14 | open |
| C-47 | Similar registered active issues at Check | [U10](tasks/U10-similar-active-issues.md) | implemented; emulator and live Check accepted |
| C-46 | AAuth, logging, encryption described but absent | 09 | partly decided (PD-5 defines gISR and AAuth). R0: rules stay open until 2027-06-30 except `issue_drafts` (server only); real access rules are roadmap stage 5 |

Current M3 result: [technical continuation report and grounding-correction proposal](tasks/M3-technical-continuation-report.md). Schema admission succeeded; semantic validation stopped the pilot.

Latest M3: [grounding pilot result and contract-alignment proposal](tasks/M3-grounding-pilot-report.md). Two cases passed; scope mismatch stopped the remaining cases.

Latest M3: [aligned pilot closeout and semantic attention gate](tasks/M3-aligned-pilot-report.md). All outcomes completed within allowance; semantic acceptance remains withheld.

Latest M3: [confirmed interpretation rules and offline v5 verification](tasks/M3-confirmed-context-rules.md). Actual two-case verification awaits the precise 21-review cumulative allowance decision; no additional US$0.50 is proposed.

Latest M3: [two-case actual closeout](tasks/M3-two-case-report.md) and [offline candidate-review proposal](tasks/M3-candidate-review-proposal.md). The 21-review allowance is exhausted; current semantic coverage is not accepted.

Latest M3: [completed offline candidate-review prototype](tasks/M3-candidate-review-prototype.md), with measured envelopes, no runtime integration and no new provider calls.

Latest M3: [actual keyed-prototype check and semantic review](tasks/M3-prototype-check-report.md); [offline staged-review design proposal](tasks/M3-review-stages-proposal.md). The 22-review allowance is exhausted.

Latest M3: [completed offline staged review](tasks/M3-review-stages-offline.md) and [integration impact proposal](tasks/M3-review-stages-integration.md). No new paid call or runtime integration.

Latest M3: [actual staged-check quality report](tasks/M3-staged-check-report.md), [offline Analyzer evaluation-plan proposal](tasks/M3-analyzer-comparison-proposal.md). The 23-review allowance is exhausted; no runtime acceptance.

Latest M3: [completed offline Analyzer evaluation plan](tasks/M3-analyzer-evaluation-plan.md). Paired LOW requests are prepared only; authorization and endpoint-specific thinking-budget verification are required before any call.

Latest M3: [selected cheapest-model result](tasks/M3-cheapest-low-report.md) and [emulator integration implementation contract](tasks/M3-emulator-staged-integration.md). Model comparison retired by author instruction; no new paid/live action.
