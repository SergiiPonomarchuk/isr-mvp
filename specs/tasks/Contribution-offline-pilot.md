# Contribution: offline calculation and 120-action pilot

2026-11-30. Baseline main 1651d91. Author approved the offline implementation sequence and amendment mapping/overlap/history recommendations. The latest order is: prepare the public once with CS and current CR; apply historical CR separately for each action. Author confirmed: current-issue CS only; historical CS is retained as provenance and has no numerical effect. This supersedes max(current,historical) CS.

## Scope

Pure offline JavaScript calculator, independent Python checker, meaningful mathematical/validation regression tests, and a reproducible 24-profile / 120-action pilot. No production dispatch, existing ISR/public-values changes, database writes, emulator integration, provider calls, credential loading, or population re-embedding. Historical scores and frozen vote snapshots remain unchanged. The application still has constant normalized C=1 until a separately reviewed integration.

The source amendment is C:/isr-mvp/docs/ISR-CR-CS-document-amendments.md. It is input evidence, not an executable line-number patch. Reconcile sections semantically with current PD-9; do not restore fixed-five retrieval from amendments 37/46. This task authorizes relevant docs/ reconciliation once the calculation contract is resolved, with historical material explicitly marked. Domain/Values version remains 1.0; use independent calculation, mapping and context-schema identifiers.

## Accepted calculation contract

> Historical replay only. The [145-item specification](Contribution-item-alignment.md) supersedes the ten-domain cosine below for new alignments.

- Observed action domains are ten signed values in [-100,100] or null. Never reweight, overwrite or infer their signs from the target public's preferences. Item evidence is preserved but domain-level cosine uses ten domains.
- Public domains are [0,100] or null. Preferences p have 36 entries in [0,100] or null; activations s have 36 entries in [0,1] or null. Zero and null differ; balanced grounded p=50 is not missing data.
- kL=1+s*(50-p)/50; kR=1+s*(p-50)/50. For each source independently average eligible active coefficients per domain, using 1 when none apply. Both mapped base domains must be non-null. Explicit balanced preferences participate; null, zero activation and unmapped pairs do not.
- The approved initial ordered mapping is amendment 27: 1:(1,8), 2:(6,2), 3:(4,5), 8:(1,8), 12:(2,4), 13:(1,3), 14:(3,1), 18:(1,8), 20:(1,3), 21:(6,2), 24:(7,1), 25:(4,2), 30:(10,3), 31:(10,7), 32:(9,8), 33:(10,2), 35:(10,8), 36:(4,8). Remaining 18 pairs stay stored and numerically inactive. These are accepted offline domain proxies, not empirical calibration.
- CS uses current-issue activation only (never historical CS), sums independent active context shifts then clips to [0,100]. Current CR multiplies that result and clips to [-100,100]. Each action starts from a fresh copy of this prepared public result; its historical CR is applied and clipped separately. Never compound one action's correction into the next. Non-negative domains/coefficients keep temporary Values non-negative.
- Pair eligibility and the final mutual non-null comparison mask use the original base domains. A domain temporarily reduced to zero stays eligible. Zero-norm or no shared dimensions gives alignment A=0. Missing historical context skips historical corrections and produces a fixed diagnostic; malformed or mismatched supplied context refuses.
- Force=Type*Time*Complexity*Result, all non-negative finite inputs; Complexity=Experience_normal/max(Experience_person,Experience_min), with positive Experience_min. Type: task 1, vote message .4, task message .3, chat message .1, pure vote 0. Validate and calculate, never trust an arbitrary model-supplied product.
- Marks M=(good+.4*funny-.3*flood-.5*rude-foolish)/source_public_member_count, with unique eligible source raters per category and frozen source denominator. No marks and no eligible raters gives M=0; nonzero counts with denominator zero refuse. Marks travel with the action, not the target public.
- Per-action c=(A+M)*Force. Per-member C is the stable ordered sum of all admitted historical closed-issue actions. No time decay or topical filter in this increment. No history gives C=0.
- Normalize signed C as C/(mean(abs(C))+1), including no-history members. Do not reuse the R/E all-equal normalization shortcut: all-zero C normalizes to zero, not one. Expose raw C and normalized C for audit only. Negative-final-ISR voting policy and wiring are outside this increment; do not silently clip or renormalize final ISR.
- Validate lengths, booleans, strings, nonfinite and out-of-range values, unknown versions, duplicate action IDs and cross-issue snapshot bindings. No silent numeric coercion or missing-to-50 substitution. Keep input objects immutable; numerical comparisons declare tolerances and preserve stable reduction order.

## Context provenance and compatibility

Historical snapshots contain original issue ID, immutable snapshot ID, parameters/VoV/taxonomy versions, effective time, original public CR preferences and CR/CS activations. Messages use the effective snapshot at occurrence; tasks use completion; the first issue action uses the initial public snapshot. Do not rebuild history from today's values or reinterpret legacy action-impact CR as a public preference. Existing unknown legacy CR=50 requires evidence or null in a new adapter, never an edit to the saved source. Overwrite-versus-correction ledger semantics remain outside this read-only calculator.

Current public aggregate CR must exclude null per entry and report contributing weight/count. No contributors yields null, not 50. The existing functions/public-values.js:88 defaults to 50, so leave that compatibility implementation untouched and use a separately versioned offline aggregate. No feedback loop: membership/R and declared Values determine the public VoV before Contribution; C does not weight its own evaluation criteria.

## Pilot source and generation

Select 24 distinct valid synthetic UIDs deterministically from an explicit retained Values artifact, ordered lexicographically. Record its exact file digest and selected projection digests. Reuse a validated offline projection of domains, contextual shifts and provenance; never print narratives, secrets or contact fields. Exclude deferred IDs 1,18,66,86,96,125,1016,3688,3974,4453,4535,5701,5702,6017,6107,7044. The earlier 224 recovery count is historical, not a fresh live census. Every record of a repeated UID is excluded as ambiguous; never select between competing versions. Insufficient valid eligible sources stops generation, without replacement by invented profiles or repair.

Generate five clearly labeled synthetic historical records per selected actor (120 total), including messages/tasks and zero-Force ballots, with plausible closed-issue contexts, observed mixed/positive/negative/null effects, explicit magnitude inputs, marks and synthetic original-public snapshots. Templates and vectors are deterministic reviewed fixtures, not validated AI vectorization or actual behavioral evidence. Never tune action effects to match the actor's Values. Preserve descriptions, reasons and generation versions. Synthetic public/context preferences must be labeled supplied fixtures, not inferred historical facts about the selected profiles.

Evaluate multiple explicitly defined target publics; report actual membership and Values coverage. Separate actual member aggregate rows from cross-public diagnostic readings. No live seed/apply. Public VoV/context changes invalidate preparation; actor/action changes do not reuse stale historical results. A fixed immutable manifest binds every input/version/selection/time.

## Validation and resource bounds

Verify amendment's six two-domain examples (embedded into the ten-domain schema); extremes p=0/50/100, s=0/null/1, partial activation, overlap mean, independent current/historical sources, unmapped CR, missing history, original-null pair gating, zero vectors, clipping order, input immutability and absence of cross-action accumulation. Test Force and marks independently, pure votes, negative C, no history, equal/zero C, duplicate IDs, malformed input and version/source mismatch. JS and independently implemented Python must agree within 1e-12 for ordinary arithmetic examples; report raw differences and do not compare rounded display alone.

Pilot is at most 24 selected profiles, 120 actions, 3 target publics / 360 diagnostic action readings, 32 MiB input and 32 MiB new outputs, one sequential process, 120 seconds pilot execution, no retries to manufacture success and no AI costs. Refuse above these bounds before output publication. Reports are immutable and source-pinned. Unit fixtures are separately identified and do not enlarge the pilot dataset. Existing C3/E1 pools, limits and evidence cannot be reset or charged to this pilot.

Run focused JS/Python tests, then required npm test and python -m unittest discover -s tests. Full suite execution must preserve existing E1 test-quota charges: prefer fresh standard CI runners rather than silently resetting almost-full old local pools. Record exact checks and any failures. Human review of the generated action texts and resulting explanations precedes emulator integration. Merge only on explicit author instruction.

## Status

- 2026-11-30: approved order captured; reviewing the historical-CS conflict before dependent implementation. Pure source review only so far. No calculator or dataset generated, database/provider operation, historical score change or deployment. Six amendment example cosine values were independently checked and match four-decimal results. Sol Medium sufficient.


- Source preflight initially refused duplicate_source_uid before any dataset/output directory existed. Artifact contains two different records for synthetic UID2. The selector now excludes every repeated-UID record conservatively, with a regression; no source version is chosen or repaired. A fresh, source-pinned pilot admission follows this preflight fix, not a capacity retry or limit reset.

- Author explicitly confirmed current-issue CS only during once-per-public preparation; historical CS has no numerical effect. Implemented isolated JS calculator, independent Python oracle, null/coverage-preserving aggregate and bounded pilot generator. Existing application modules and source Values remain unchanged.
- Focused verification:20 JS tests and8 Python tests pass. Source preflight duplicate refusal and superseded pilot are retained. Corrected120-action/24-profile/3-public pilot completes with360 fully compared readings and zero numerical difference. Source/context/coverage limitations are explicit in the evidence. Full suites/CI recorded at closeout below.

- Final local verification:21 focused Node checks pass; required full Python suite254 tests passes with4 optional skips. Both suites include full corrected-pilot replay/hash checks. Standard full npm test and Python checks run in fresh GitHub CI; existing local E1 pools are not rerun or reset. [PR69](https://github.com/SergiiPonomarchuk/isr-mvp/pull/69) is open for review; merge only on explicit instruction. No deployment follows.
