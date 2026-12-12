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
