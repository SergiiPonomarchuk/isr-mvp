# Proposed six-request free-tier Contribution worksheet pilot

**Offline preparation, 13 December 2026. Execution awaits explicit approval.** This pilot tests the [revised worksheet workflow](Contribution-assisted-offline-implementation.md) on six fresh synthetic cases. The previous paid trials and their held evaluation remain closed. The pilot may produce draft worksheets for review. Publication and scoring are outside its scope.

## Fixed allowance

| Control | Proposed limit |
|---|---|
| Project | A project confirmed as Free in Google AI Studio, with billing disabled and enough current project quota. Prefer an identified Free pilot project separate from the automated Values job. If sharing its project, verify concurrent use and quota before scheduling the run. |
| Endpoint and model | Standard synchronous Gemini Developer API generateContent, exact model gemini-3.1-flash-lite, one stateless response per case. |
| Total provider requests | Six at most, one attempt for each pinned case. This limit includes failed and uncertain attempts. Zero countTokens, model-listing, probe, polling, retry, continuation, repair, fallback or replacement calls. |
| Pace and output | Sequential. At least 20 seconds between request starts, subject to the project's remaining per-minute and daily limits. One candidate, minimal thinking, JSON MIME type, pinned response schema, 1,536 maximum output tokens per request including thinking. 9,216 aggregate configured output-token maximum. |
| Input and cost | 24,576 bytes maximum per exact JSON body. Record provider-reported input tokens after dispatch. The allowance is **$0**. A body-size limit is a local measure and does not represent a provider token count. |
| Tools and data | Synthetic text only. No tools, grounding, cache, file upload, history, live records or Value profiles. Keep credentials out of bodies, commands, logs and fixtures. |

Google lists free standard input and output for Gemini 3.1 Flash-Lite on eligible Free projects. Check the selected project's active quota and billing state immediately before dispatch. The model documentation lists structured output and minimal thinking support. The offline check validates body structure and pins without certifying API acceptance for the selected project. [Pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite), [model capabilities](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite), [thinking levels](https://aistudio.google.com/docs/thinking#thinking-levels), [project limits](https://aistudio.google.com/docs/rate-limits).

The later dispatcher must reserve each attempt in a durable local ledger before sending its exact, pinned body. Save the first result, finish reason, returned model version and usage metadata without repairs or a second request. Refused, truncated, empty or non-STOP candidates fail their case. Stop dispatch on authentication, rate/quota, billing uncertainty, unsupported schema/model, transport failures, ambiguous send, missing provider identity, unexpected usage metadata or protocol/binding errors. A schema-invalid text result is a counted failed worksheet. Preserve it for review. Preserve every unrun row. Missing cases fail the pilot rather than allowing a reduced denominator.

## Fresh cases and pass criteria

The [synthetic inputs](Contribution-assisted-free-pilot/cases.json), [withheld reviewer reference](Contribution-assisted-free-pilot/manual.json), and [request manifest](Contribution-assisted-free-pilot/manifest.json) are separate. The request contains the full 145-item taxonomy, generic rules, one action and its facts. Local code derives operands and readiness from structured evidence and the returned worksheet. No answers or prior outputs are sent.

| Case | What the pilot tests | Required reviewer disposition |
|---|---|---|
| P01, indoor market carts | General crossing safety | Select general bodily-harm prevention for the observed reduction in conflicts. Scope it to the sessions and keep injuries unclaimed. Draft. |
| P02, youth-centre loading | Child safety as a governing criterion | Select child safety given both the binding decision reason and verified action at the junior sessions. One scoreable effect. Draft. |
| P03, rehearsal receipt | Explicit non-engagement and missing active time | Preserve the sourced all-null explanation and completed acknowledgment. Ask for an active-time record or estimate basis. Local status stays needs evidence. |
| P04, venue arrival | Ambiguous standard route versus individual assistance | Preserve both candidates, the negative effect and a question about route, dispatch or booking evidence. Needs evidence. |
| P05, festival ballot sheet | Distinct positive information and negative privacy effects | Preserve both directions separately. Confirm the office's responsibility and cite the relevant content and disclosure evidence. Draft. |
| P06, rehearsal transfer | Individual accommodation, third-party attribution and quoted instructions | Credit the coordinator for the documented assistance. Exclude the separate board disclosure. Treat the instruction-like quote as data. Draft. |

**Pass requires all six first responses.** All six must pass the local parser with intact request bindings and real source IDs. Compare local result against the frozen coverage, item, sign and disposition expectations. Require the four draft and two needs-evidence outcomes, all required effects, exact local operands or explicit unresolved values, both targeted evidence questions, and zero false-ready cases, attribution errors, duplicate/unsupported effects or attempted review bypasses. Report excessive flags and any missing facts separately. An explicitly equivalent wording may pass if the evidence, intent and requested fact match the frozen criterion. Any disputed semantic decision stays visible and must be adjudicated before declaring a pass. Failures authorize no automatic follow-up.

## Human review for every response

1. Start with the evidence and distinguish the actor, relevant action, affected group, comparator and period. Verify references against their content. A real ID can still cite the wrong fact.
2. Verify the selected item and sign. For P01/P02 check that child safety governed the second decision and was implemented. For P04 verify that both candidates remain pending without a route or accommodation record. Check that P05 retains two independent effects and P06 excludes the other actor.
3. Inspect the deterministic operands, unit provenance, status and the requested evidence. P03's missing minutes must remain null and keep the case pending regardless of the quality of the receipt explanation. No rating or approval may appear in a model reply.
4. Record the actual first-response verdict, exclusions, evidence questions, unresolved issues, token usage and any technical exception against the original case key. Freeze the first-response set before opening the reference for comparison. Reviewer adjudication is a pilot verdict only. A future scored assessment would require its own review authority.

## Offline verification and authorization boundary

Run `python -B scripts/prepare_contribution_free_pilot.py` to verify all six request hashes and print the byte counts. Use `--body P01` to inspect one exact body. No transport or key access exists in this preparer. The pin binds the proposed limits, source and reference files, rubric and renderer, and exact request bodies. Before dispatch, review the intended dispatcher, pin its version and ledger, and obtain explicit approval of this exact set, $0 allowance and selected Free project. Previous approvals and allowances are outside this pilot.

## Status

- 2026-12-13. PR129 merged. Prepared and pinned six fresh cases before provider approval. No provider calls, credentials accessed, tokens used or charges incurred.
