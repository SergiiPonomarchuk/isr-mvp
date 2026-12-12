# Offline preparation for Values regeneration

Use a fresh verification of the PR111 source manifest to select the clean Step 2 list and the Step 1 repair list. Produce new candidate files on A and record attempts before sending. Use synchronous generateContent with user-confirmed free-tier project credentials, 3.1 or 3.5 Flash-Lite, an explicit request allowance and delay, and stop on quota, validation or transport failure. Reuse the canonical taxonomy and first-stage fields. Verify with offline fixtures and a dry run. The author runs provider batches. Prior and deferred scope stays protected.

## Running on Windows PowerShell

From the feature worktree, preview the verified source set with

~~~powershell
python -B scripts/regenerate_values.py
~~~

Revoke the key disclosed in chat. Create a replacement in a project that Google AI Studio shows as Free. The separate isr-mvp-ai-dev project previously showed Paid. Check the active model limits and [standard pricing](https://ai.google.dev/gemini-api/docs/pricing/) before selecting the request allowance. The API request has no switch that verifies the billing tier. The execution flag records the operator's confirmation.

Start with one request and inspect its candidate file. Type the replacement key at the hidden prompt. For a dedicated free project with sufficient quota, resume using the same output directory and the command below. Select either requested model with --model. The limit applies per invocation and across the preceding 24 hours in this ledger, across both models. Requests from other tools count against the project quota separately. HTTP 429 stops the invocation.

~~~powershell
python -B scripts/regenerate_values.py --model gemini-3.1-flash-lite --max-requests 1 --execute-free-tier
python -B scripts/regenerate_values.py --model gemini-3.1-flash-lite --max-requests 500 --delay 4.5 --execute-free-tier
~~~

Step 2 requests return one score per canonical ID. The runner orders these locally and copies the verified Step 1 fields. For the 37 Step 1 repairs it validates the new domains, conflicts, shifts and grounding before Step 2. Select --stage 1 to prioritize these. Select --stage 2 to continue completed first-stage repairs and clean second-stage jobs. Default all processes the clean second-stage group first.

Inputs are checked against A:/BackUp/isr-mvp/values-stage-review-110/manifest.json. Outputs and progress.sqlite live in A:/BackUp/isr-mvp/values-regeneration by default. Keep one output directory for the entire run. Validated files are checked by digest on resume. A held or uncertain attempt requires manual investigation and the next invocation skips that UID. Other audit categories need source review before regeneration. The outputs are review candidates for a later import.

- 2026-12-12 - Verified offline against the source manifest. 1,547 final-stage requests plus up to 74 requests for 37 two-stage repairs. Four mock tests passed. Zero Gemini calls during preparation.

## Step 2 repair after the first pilot

UID 315 originally failed both the item-mean and high-confidence spread checks. The ledger retained token usage, not the rejected response. Four of ten domains had confidence 95. The first prompt delegated every absolute item score and all cross-item arithmetic to the model.

For confidence 95 and above, assign every item its approved domain score (zero offset within the allowed five points). Preserve null groups. For each other group ask for one integer contrast per canonical ID, measured relative to the other items in that domain. Subtract the group mean contrast, then use one common scale up to 1 to fit the available headroom on both sides of the domain baseline. Add the baseline and round to the nearest integer. This retains ordering up to ties and allows strong evidence-based differences. It constrains the mean more tightly than the five-point acceptance limit. The ordinary audit still applies to the finished vector. A structural pass does not establish semantic accuracy. Inspect a sample before import.

For a separately authorized held Step 2 retry, pass --uid, --stage 2, --retry-held-step2, --max-requests 1 and the appropriate --rolling-cap. Reservation atomically archives the original held attempt and counts it toward the cap. A second archived retry is refused. Normal resume continues to skip held rows.

- Revised UID 315 pilot passed with 145 items, maximum absolute domain-mean error 0.445 or less, and zero high-confidence deviation. The original used 6,171 total tokens and the new pilot used 4,528. Reopened the candidate and matched its ledger digest and the strict offline audit before batch continuation.
