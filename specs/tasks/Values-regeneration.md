# Values regeneration

Use a fresh verification of the PR111 source manifest to select the clean Step 2 list and the Step 1 repair list. Produce new candidate files on A and record attempts before sending. Use synchronous generateContent with user-confirmed free-tier project credentials, 3.1 or 3.5 Flash-Lite, an explicit request allowance and delay, and stop on quota, validation or transport failure. Reuse the canonical taxonomy and first-stage fields. Verify with offline fixtures and a dry run. The author authorized the free-tier regeneration batch. Prior and deferred scope stays protected.

## Running on Windows PowerShell

From the feature worktree, preview the verified source set with

~~~powershell
python -B scripts/regenerate_values.py
~~~

Revoke the key disclosed in chat. Create a replacement in a project that Google AI Studio shows as Free. The separate isr-mvp-ai-dev project previously showed Paid. Check the active model limits and [standard pricing](https://ai.google.dev/gemini-api/docs/pricing/) before selecting the request allowance. The API request has no switch that verifies the billing tier. The execution flag records the operator's confirmation.

Start with one request and inspect its candidate file. Type the replacement key at the hidden prompt. For a dedicated free project with sufficient quota, resume using the same output directory and the command below. Select either requested model with --model. The limit applies per invocation and across the preceding 24 hours in this ledger, across both models. Requests from other tools count against the project quota separately. HTTP 429 stops the invocation.

~~~powershell
python -B scripts/regenerate_values.py --model gemini-3.1-flash-lite --max-requests 1 --execute-free-tier
python -B scripts/regenerate_values.py --model gemini-3.1-flash-lite --max-requests 500 --rolling-cap 500 --delay 4.5 --replace-legacy-step2 --execute-free-tier
~~~

Step 2 requests return one score per canonical ID. The runner orders these locally and copies the verified Step 1 fields. For the 37 Step 1 repairs it validates the new domains, conflicts, shifts and grounding before Step 2. Select --stage 1 to prioritize these. Select --stage 2 to continue completed first-stage repairs and clean second-stage jobs. Default all processes the clean second-stage group first.

Inputs are checked against A:/BackUp/isr-mvp/values-stage-review-110/manifest.json. Outputs and progress.sqlite live in A:/BackUp/isr-mvp/values-regeneration by default. Keep one output directory for the entire run. Validated files are checked by digest on resume. A held or uncertain attempt requires manual investigation and the next invocation skips that UID. Other audit categories need source review before regeneration. The outputs are review candidates for a later import.

- 2026-12-12 - Verified offline against the source manifest. 1,547 final-stage requests plus up to 74 requests for 37 two-stage repairs. Four mock tests passed. Zero Gemini calls during preparation.

## Independent item evaluation

For every non-null domain, send each item ID, its full taxonomy definition and the profile narrative. The model returns an absolute score per item. The host stores each score directly in canonical order and checks type, range, coverage and null semantics. Domain magnitude and confidence are absent from the regeneration request. Existing domain scores, conflicts, context shifts and grounding retain their Stage 1 provenance.

The interrupted earlier batch produced 159 domain-anchored candidates. Keep their original files and digests as historical outputs. An ordinary run skips these UIDs. Use --replace-legacy-step2 to explicitly generate independent scores for such profiles. Independent files have the suffix -step2-independent.json. Prior reservations still count toward the same rolling cap. Inspect the one interrupted reservation before considering a retry.

The original absolute-score response for UID 315 was discarded when its domain-relative checks failed. Its input export separately fails domain 10 width validation. Rechecking the old run cannot reconstruct the lost response.

## Status

- The old profile audit and new profile audit used the same pinned sources. Removing the two domain-relative warnings moved 646 profiles to structural pass (1,912 to 2,558). Prompt review fell from 1,520 to 874. All other routes and overall grounding counts matched. Rechecked 159 old candidate files against ledger digests and structural rules.

- Independent regeneration resumed on A with the existing rolling allowance. UID 315 and UID 334 validated with the revised method. Completed independent files use the suffix -step2-independent.json. The ledger records subsequent progress.

## Author-run 25-profile pilot

The pinned comparison of 53 existing users found 53 exact description matches with missing values_taxonomy. The pilot selects the first 25 numeric UIDs from that report. Run these commands from the A: feature worktree. The default command rehearses against a constructed local copy using the actual 25 candidate files and source descriptions.

~~~powershell
python -B scripts/values_pilot25.py rehearse
python -B scripts/values_pilot25.py apply --project project-a3d59130-5adf-4677-9e2 --i-know-this-is-live
~~~

Before apply, allow for 50 fresh reads and 25 writes plus other project activity. The script verifies every candidate digest, source description and selected UID. It checks the live values and comparison update timestamps, applies one atomic batch of 25 single-field updates, and verifies all 25 documents. Keep the local comparison, independently scored files and pilot25-journal.sqlite on A:.

If the process exits after submitting, rerun the same apply command. It checks the current fields, reports a completed batch if all match and refuses to submit a second time with an unresolved intent. A stale document requires a fresh reviewed comparison. For a separate verification use verify in place of apply (25 reads). For author-authorized rollback use rollback in place of apply (up to 50 reads and 25 writes). Rollback removes only the added field and requires every acknowledged write timestamp still to match. If the original acknowledgment was lost, the desired state can be verified but ownership for automatic rollback cannot be established.

- Rehearsal with all 25 pinned candidates passed apply, verify, repeated invocation, concurrent edit, lost response and rollback. Live apply is the author's step.

## Remaining 28 profiles

The author verified the first 25 live updates. A fresh read of the other 28 found matching descriptions, unchanged timestamps, and absent taxonomy fields throughout. Select this disjoint group with --batch remaining28 for rehearsal, apply, verification, or rollback. It uses remaining28-journal.sqlite and the same pinned comparison. A successful author-run apply uses 56 document reads and 28 writes.

## Two-profile evidence pilot

Run python -B scripts/values_evidence_pilot.py for a local rehearsal. The free-tier execution switch --execute-free-tier permits one request each for 2991 and 7267. The shared rolling ledger counts both requests and retains each report privately in evidence_pilot_v1. Any unresolved item holds its profile while the other proceeds. The host validates verbatim quotation membership and records a vector only for complete scored reports. Semantic support requires subsequent review. Retain prior pilot candidates. No Firebase access.

### Recovery after the first evidence request

UID 2991 used 3,629 input and 1,224 output tokens. Coverage validation failed before the reply was retained. UID 7267 was unsent. Run python -B scripts/values_evidence_pilot.py --execute-free-tier --retry-2991 to authorize one replacement and the outstanding request. Both count against the shared quota. Parsed replies are saved privately before validation. The host marks omitted IDs needs_review and rejects duplicates, unknown IDs and invalid quotations. Treat review counts as including possible model omissions. Offline rehearsals covered 139 and 145 items respectively.

### Evidence pilot results

UID 2991 returned 11 scores and 128 unresolved items (4,237 tokens). UID 7267 returned 18 scores and 127 unresolved items (4,709 tokens). All 29 scores were 100. Both profiles remain held. These counts include potential omissions. Three calls including the lost response used 13,799 tokens. No importable vectors were produced.

Offline replay restored the omitted middle of a unique sentence in 2991 item 10.2.1.a from the source. The original reply remains available for review. Only one ellipsis between unique verbatim fragments of at least 12 characters with a gap of at most 200 characters and no sentence-ending punctuation or line breaks is expanded. Quote matching alone cannot validate the score.

### Revised evidence pilot

Use python -B scripts/values_evidence_pilot.py --revised to rehearse. Add --execute-free-tier only for the two free requests. Use independent attempt IDs under evidence-pilot-v2/ and the private evidence_pilot_v2 table in the shared quota ledger. Require explicit unresolved IDs and one contiguous quotation per scored item. Indirect evidence requires an explanation. The proposed priority anchors are 0 explicit rejection, 25 low, 50 moderate, 75 high and 100 defining in a relevant trade-off. Compare coverage, direct and indirect counts, maximum-score frequency and quote relevance against the first pilot. Hold incomplete reports. No Firebase access.

Offline rehearsal passed for 139 applicable items on 2991 and 145 on 7267. Zero provider requests during preparation.

### Domain-by-domain comparison

The revised whole-profile pilot returned 27 scores across 284 applicable items. Of these, 24 were 100. The comparison keeps the revised rubric, full narrative, model and item definitions and changes the request scope to one non-null domain. Use python -B scripts/values_domain_pilot.py for offline rehearsal. Add --execute-free-tier for at most 19 requests across restarts, nine for 2991 and ten for 7267. The shared ledger reserves each domain separately and stores parsed replies before validation. Invalid replies stop execution for offline diagnosis. Explicit needs_review entries allow the next domain to proceed. A complete resolved profile is required for a vector. Compare scored coverage, maximum scores and evidence quality against both earlier reports. No Firebase access.

Rehearsed 139 and 145 applicable items on pinned sources. Zero provider requests during preparation.

### Domain pilot results

All 19 free requests completed using 40,545 tokens (18,444 for 2991 and 22,101 for 7267). Six replies were reused on restart. The runner now holds a profile after an invalid domain and continues collecting remaining domains. Both profiles are held. No Firebase access.

Across 284 positions, 145 were explicitly unresolved and four more failed quotation matching. Offline item-level inspection found 51 matching quotations for 2991 and 84 for 7267. Of these 135, 71 were tagged direct and 64 indirect, with 46 maximum scores. These counts include individually matching entries from three rejected domains. Semantic review still matters. UID 7267 item 1.4.1.c received zero without explicit rejection. Item 1.4.2.b quoted the taxonomy label. UID 2991 item 2.2.2.a remained unresolved.

### Thirty-profile coverage experiment

The author approved explicit item nulls for insufficient evidence and a bounded offline study with free-tier generation. The protocol and pilot distinguish invalid assessments from explicit insufficiency. Keep previous import gates for legacy files without provenance. No live writes or Contribution formula changes.

Select 30 additional profiles from the pinned structural-pass pool, excluding the six earlier profiles. Use three grounding bands and ten strata per band ordered by heading markers and narrative length, seed 114. The plan contains 284 domain requests for 4,191 applicable slots. Run python -B scripts/values_coverage30.py for the rehearsal. The --execute-free-tier flag uses the existing shared ledger and saves parsed replies before validation. Uncertain reservations require investigation.

Run python -B scripts/analyze_values_coverage.py after completion. Use equal weights and the existing 145-item aggregation and shared cosine without contextual or historical adjustments. Sample 500 subsets per public size with seed 114, once for the full group. Exclude the two cases without effects. Report structural passes separately from diagnostic samples that retain individual valid entries from held profiles. Only the former can proceed to semantic review. No diagnostic result is an import authorization.

### Coverage results, 2026-12-13

The ledger recorded 286 attempts, including one HTTP 503 and one HTTP 400 for UID 586 domain 5. The successful recovery brought the total to 284 saved replies and 599,512 reported tokens. Failed HTTP requests supplied no usage. The pinned run reserves 284 initial calls and at most 16 extra attempts within the approved 300. A saved reply is replayed locally. An unresolved reservation stops the run.

259 domains passed. Of the other 25, 23 failed quotation matching, one failed domain coverage and one failed ID validation. Fourteen profiles passed every structural check, with 733 scored positions and 128 distinct known items. The other 16 are held for validation failures, independent of the original deferred group. Semantic review is still required. No imports were performed.

| Public size | Mean known items, passing profiles only | No shared item, passing only | Mean known items, exploratory | No shared item, exploratory |
|---|---:|---:|---:|---:|
| 2 | 74.6 | 66.8% | 77.6 | 68.5% |
| 5 | 104.9 | 44.9% | 107.2 | 46.9% |
| 10 | 122.7 | 18.2% | 124.2 | 28.3% |
| 20 | unavailable | unavailable | 134.1 | 5.3% |
| 30 | unavailable | unavailable | 138 | 0% |

The exploratory sample included 1,636 individually validated numeric entries. At size 30 nine benchmark actions shared one item and H6 shared two. H6 ranged from -1 to +1 across exploratory pairs and from -0.286 to -0.055 at size 20. The full sample H6 alignment was -0.158. Six actions use 1.1.2.a, which only two profiles supplied. The ten actions use just four distinct item IDs. The measured missing-overlap rates depend heavily on those fixtures. Single-item alignment remains sign-only for nonzero operands. Preserve the approved formula and measure wider action coverage before relying on those scores.

### Offline recovery and remaining volume

Run python -B scripts/analyze_values_coverage.py --recover to reproduce the source-bound reconstruction without writing to the quota ledger. Six unique case-insensitive matches restore original capitalization and four use the existing bounded same-sentence ellipsis rule. Four profiles newly pass structural checks (4457, 4141, 4664, 1707). The resulting 18 still require semantic review. The other 12 profiles have 15 failed domains. Thirteen domains have invalid quotations. UID 4349 lacks 1.2.1.a and UID 4330 repeats 2.1.1.b. No score or missing ID was inferred.

Excluding all 36 sampled UIDs from the 2,558 structural passes leaves 2,522 profiles with 23,907 non-null domains. At the observed 599,512 tokens per 284 replies, estimate 50.47 million tokens before retries or rework. At the configured 500-request rolling allowance, 48 full or partial allowance windows are needed at minimum. This is a capacity projection for this pool only. No additional model quota was assumed or spent.

### Matched Flash-Lite comparison

Run python -B scripts/values_matched_compare.py --report for read-only replay. Selected positions 3 and 8 within each of the original three grounding bands before inspecting results. Each configuration covers the same 831 applicable positions for UIDs 5418, 497, 4457, 586, 4075 and 2545. Reuse the pinned 3.1 raw replies. Alternate configuration order across profiles and keep narrative, schema, rubric and temperature fixed. Group consecutive non-null domains in threes, splitting a final four into two pairs. No quote repairs in this comparison.

| Model and domains per request | Successful replies | Valid replies | Tokens reported | Scores with matching quotes | Scores in valid replies | Profiles passing all checks |
|---|---:|---:|---:|---:|---:|---:|
| 3.1 single | 57 | 51 | 124,211 | 341 | 314 | 4/6 |
| 3.5 single | 57 | 49 | 115,511 | 217 | 178 | 2/6 |
| 3.5 grouped | 22 | 17 | 64,915 | 169 | 128 | 3/6 |

New dispatch used the confirmed free project with gemini-3.5-flash-lite. 84 attempts included five HTTP 503 errors and 180,426 tokens reported for 79 successful replies. One recovery request followed two confirmed 503 responses. No paid fallback. The 3.1 baseline required zero new calls. Seven single-domain 3.5 replies and five grouped replies failed quote checks. One single-domain reply failed coverage.

Individually validated entries include those from failed replies. Direct / inferred counts were 228 / 113, 173 / 44 and 150 / 19 respectively. The two single-domain runs shared 200 scored positions with mean absolute difference 8.95. The 3.5 modes shared 142 with difference 7.39. The 3.1 single-domain baseline supplied the most matched quotations for every profile. Matching text alone cannot establish semantic validity. Keep this as a six-profile diagnostic before selecting a bulk process.

### Paired Gemini 3.1 Flash-Lite comparison

Replay with python -B scripts/values_matched_compare.py --paired-31 --report. The six pinned profiles supplied 57 non-null domains. Pair consecutive applicable domains per profile. UID 497 had a trailing six-item domain whose saved single-domain response was reused in both totals. All 28 new free requests completed with no retries and 79,256 reported tokens. No Firebase access.

| Configuration | Requests including reused | Tokens including reused | Quote-matched scores | Scores in fully valid replies | Passing profiles |
|---|---:|---:|---:|---:|---:|
| Single | 57 | 124,211 | 341 | 314 | 4/6 |
| Paired | 29 | 81,224 | 272 | 237 | 4/6 |

On the 825 positions that actually changed request shape, 338 versus 269 scores matched quotes and 311 versus 234 passed whole-response validation. The 247 shared scores differed by seven points on average in absolute terms. Two new replies failed quotation validation and one failed ID validation. The paired configuration passed UID 497 and lost UID 586. Both held 4457. For 2,522 remaining profiles pairing would require 12,422 initial requests versus 23,907. Retain single-domain scoring for coverage pending semantic review. This small comparison measures quotation matching and completeness, not calibrated accuracy.

### Bulk Step 2 generation on a confirmed Free project

The author approved preparation after PR114. The fixed sample excludes the previous 36 pilot profiles from the 2,558 structural passes. A pinned UID digest and the original source hashes bind 2,522 profiles, 23,907 individual domains and the existing taxonomy. The model is gemini-3.1-flash-lite. Use a dedicated key from a project currently marked Free in Google AI Studio. The API cannot certify the billing tier from the key. The operator confirms it with the execution flag and hidden prompt. There is no automatic credential or model fallback.

Run from the feature checkout in Windows PowerShell. The first command opens the existing A drive ledger read-only and checks the full plan. The second command starts or resumes when authorized.

~~~powershell
python -B scripts/values_bulk_free.py
python -B scripts/values_bulk_free.py --execute-free-tier --max-requests 500 --rolling-cap 500
~~~

Set a smaller cap for other activity or lower project limits. The shared 24-hour count includes earlier pilot attempts, reservations and retries. Allow at least 4.5 seconds between requests. The runner exits at either limit. Invoke again after allowance becomes available. HTTP 429 stops execution and defers that domain for 24 hours. HTTP 503 allows one further reserved attempt. A lost or uncertain reply remains held on restart. The Windows lock excludes concurrent bulk writers. Keep the drive connected and preserve progress.sqlite in A:/BackUp/isr-mvp/values-regeneration.

Parsed replies and token counts are committed before validation. The evidence_replies table retains original entries. The bulk31_profiles table stores candidates or held profiles, with findings identifying invalid domains and unique case or same-sentence ellipsis restorations. Source-bound explicit insufficient_evidence entries become null at their canonical positions. Failed profiles have no vector. Review candidates for semantic validity before considering an import. No Firebase operations or scheduled tasks.

Offline checks verified the full request plan, a 4 plus 15 request restart on an in-memory ledger copy, and mock coverage for explicit nulls, zero, source recovery, invalid reports, interruption, quota and service failures. Zero live bulk requests and zero provider tokens during preparation.

### PR153 offline quotation recovery and paired pilot design

Approved for offline work only. Read the PR152 cohort through a read-only
SQLite snapshot. Reproduce the original validation, then try unique exact
restorations of initial I also and paired Markdown emphasis on copies.
Retain the original answers, item IDs, scores, reasons and evidence levels.
Report rule, item and source offsets for review. Revalidate entire domains
and assemble profiles only in memory. Never accept paraphrases or silently
drop a failed score.

Construct a second request format with local source IDs. Keep the rubric,
taxonomy and scoring contract. Allow one segment or two consecutive segments,
resolving each selection to a single exact span including intervening text.
Bind to the prepared input digest. Flag all results for semantic review.
Test fixtures and saved evidence offline. Prepare six matched pairs for
approval, without execution, credential access, scheduler changes or writes
to the ledger or Firebase. Preserve all earlier holds and the pinned plan.

#### Rehearsal and proposed Free comparison

Run `python -B scripts/values_source_replay.py --details` with the A drive
connected. Offsets are zero-based Unicode character indices, end exclusive.
Keep original replies immutable. The unique initial I also repair requires a
minimum four-word model quote. Emphasis permits one missing pair of asterisks
around a single word. Neither rule establishes relevance or preserves the
intended meaning by itself. Review context before accepting any result.

The numbered input splits at line breaks or whitespace after . ! ? and assigns
ordered local IDs. This heuristic can split abbreviations or leave long spans.
The host resolves one ID or two adjacent IDs against the prepared source and
preserves the original gap. A local request digest checks input drift. It is
not provider authentication. Inspect surrounding text for missed qualifiers.
A mechanically valid citation can still support the wrong proposition.

Proposed comparison, pending explicit approval and a separate guarded dispatcher.
Use Gemini 3.1 Flash-Lite only. Maximum 12 synchronous requests, no retries,
$0. Six new baseline requests use the current quote contract. Six matched
requests use numbered sources. Alternate which format goes first per pair.
Hold taxonomy, narrative, rubric and model settings fixed. Pairs in order
are 396/5 (also), 505/3 (emphasis), 337/10 (ellipsis), 478/5 (pronoun),
313/1 and 316/2 (passing controls). Each arm covers 82 item decisions.
Prepared SHA-256 over ordered binary request hashes
`04ae30bea7f31ef3d6ed93c304dc42e1c737b297582b46180468aa0e769d5d9f`.

Before any dispatch verify current Free enrollment, disabled billing, limits,
complete monitoring and 12 available shared project slots under the same
Windows lock. Reserve each attempt separately against the Pacific cap of 500,
including uncertain sends. Space starts at least 4.5 seconds apart. Defer
if the daily runner is busy or capacity is unavailable. Stop on service,
quota, authorization or integrity failure. No extra daily budget. Preserve
pilot results separately from bulk candidates and never replace saved evidence.

Report raw and restored baseline validity, exact coverage, references,
supported/insufficient counts, paired score differences, latency and tokens.
For a larger experiment require six valid numbered replies, all IDs accounted
for once, zero invalid references and at least as many supported items as the
restored baseline across the six domains. Review both arms independently with
format hidden after rendering quotes. Check every supported item, changed
abstention and score difference against the full narrative. Flag speaker
changes, missing exceptions, ambiguous item mappings, indirect leaps and
unsupported scores. Require zero unresolved material errors and no regression
on either control. A tie on validation alone cannot justify switching. Report
simulated review separately from human review. No automatic rollout or import.
This enriched sample cannot estimate population accuracy.

#### Offline status

The 385 domains reproduced 60 quotation failures (69 items) and one other
coverage failure. Nine initial omissions and one Markdown omission were
restored. Seven domains cleared. UIDs 396, 438 and 458 assembled in memory.
The remaining 53 quotation failures and one coverage failure stay held.
On the six paired inputs, 37 of 42 saved scored examples round-tripped
individually, preserving the score and exact quote inside the resolved span.
Four lacked unique matching text and one exceeded two segments. This exercise
tests local resolution only. No model responses were generated. Largest
prepared request 12,845 bytes. Zero provider calls and zero provider tokens.
Six focused tests passed. Full Node suite passed 481 with seven skipped. Python ran 433 with four skipped and no failures.

### PR154 approved one-time comparison

Use the PR153 digest and criteria above. Queue one batch through the installed
Windows job under its normal admission checks and writer lock. Require twelve
slots and at least 30 minutes before reset, consume the local approval before
the first reservation and retain a separate durable attempt for every start.
Never restart a partial batch. Store original replies separately with elapsed
time and usage. Stop the pilot on service or integrity failure. Keep any quota
stop through reset and any authorization failure paused. Resume ordinary bulk
work with the shared remaining allowance. Do not change bulk candidates.

Randomize presentation independently per pair, render evidence as source text
and hide arm labels and dispatch order. Freeze the simulated review before
revealing assignments. Include missing evidence, conditions and contradictory
statements in the review. Keep semantic claims separate from mechanical checks.
No automatic promotion or Firebase access.

#### Offline verification and review procedure

The scheduler checks paired153.ready for the approved digest. The marker
becomes paired153.spent before reservation. Retain the spent marker and all
paired153/ attempt rows, including on failure. A missing marker leaves the
bulk path active. Never recreate an authorization on partial completion.
PR153's twelve exact bodies passed an in-memory rehearsal with mock replies.
One invocation plus a restart reserved twelve slots and left 488 of 500.
All six equivalent mock pairs rendered identically. No model traffic in tests.

After all twelve replies exist, run python -B scripts/values_paired_review.py
--pair N for N from 1 to 6. Both responses use local passage positions and
random A/B assignments. Review synthetic text privately as untrusted evidence.
Record findings by pair, side and item before running with --summary to reveal
the arms, elapsed times, usage, raw and restored validity and scores.
Report limitations of blinding, since response styles may differ. This is
simulated review only. Do not promote results or modify bulk data.
Full suites passed (481 Node passes, seven skipped, 439 Python tests run with four skipped). Installed after backup and offline verification on December 18. Queued once at zero verified balance. No pilot requests at installation. Blinded simulated review scheduled separately.

### Offline review of the 61 holds on December 19

Read the first 61 held bulk31_profiles rows in insertion order from a
read-only snapshot. Replay saved evidence with bulk.recover, then try
PR153 repair on copies of failed quotes. Of 83 invalid domains, 78
failed quotations. UID 340 domain 2 had an invalid review ID, 527
domain 2 an invalid or repeated item, and 385 domain 2, 433 domain 8
and 539 domain 2 had invalid coverage. Four uncertain operations and
two exhausted 503 retries overlap with these profile holds. Seven
domains recovered mechanically. Only 396, 438 and 458 assembled in
memory. Keep them held pending semantic verification. Preserve all
other holds and unknown outcomes. No retries, promotions or ledger
changes. Keep the existing Free-only worker independent.

### Semantic review of the recovered spans

December 20. The repaired 5.2.1.b spans for 396, 438 and 458
describe potential for change and support for rehabilitation.
They do not independently demonstrate successful change through
community practice. The 458 span also fails to establish that
relationship healing takes priority over resentment for 5.2.1.c.
Keep all three holds. Use these distinctions when reviewing future
evidence and keep abstention available. No new provider request,
import, promotion or worker change.

### Protocol v1.1 specification

[Values Vectorization Protocol v1.1](../../docs/ISR_Values_Vectorization_Protocol_v1_1.md) defines twelve steps for a fresh profile. The revised standalone protocol carries prior results forward, checks every handoff and includes a parallel explanations block. Its JSON uses version 1.1. The existing storage adapter accepts version 1.0 and requires a separate update before any import. The installed runner continues its previous workflow.
