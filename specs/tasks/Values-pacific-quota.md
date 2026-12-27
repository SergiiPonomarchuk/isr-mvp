# Pacific quota day for scheduled Values regeneration

Approved to prepare alongside the Contribution follow-up. Google resets the request-per-day limit at midnight in America/Los_Angeles. The Values schedule should check shortly after that reset and continue to check during the day. The rolling mode remains available to the older manual commands and their callers.

Read current Free billing status, the active model limits and Gemini project-wide request usage before each scheduled invocation. Subtract the reported project usage from the verified daily cap. Charge all local same-day reservations against the residual, including archived attempts and service retries. Reported project usage may include some of those same reservations. Counting both conservatively protects the remaining allowance when telemetry is delayed or model attribution is unavailable. Fail closed on missing verification, recent competing traffic or incomplete telemetry. Use the existing reservation transaction and pacing. Stop at the next Pacific reset until a new run checks quota. Keep earlier quota stops, uncertain reservations and candidate data in the ledger.

Use synthetic ledger fixtures and mock Cloud responses for verification. The same Free credential, project, model, domain plan and Windows lock apply. Activate only after the scheduled runner can use the current installed Cloud tools and its offline preflight succeeds. The schedule may start requesting automatically when activated as part of the existing approved Values regeneration. No production Firebase operation.

## Status

- 2026-12-14. Preparing and testing the Pacific-day path offline.

## Verification and scheduling

The frozen plan still covers the same 2,522 profiles and 23,907 domains, with maximum request size 14,045 bytes. At most 14 starts fit into a minute at 4.5-second pacing. The scheduler checks that the active Free minute and token limits cover this bound. The existing rolling count remains available for older callers. The Pacific-day path retains the provider's daily response handling and resumes a quota-stopped domain only after a new verified day begins.

The target hourly task offset is minute 05. The runner derives the actual reset independently from the Pacific timezone and keeps the first five minutes clear for quota reconciliation. An unavailable quota query or current competing traffic makes the task skip that slot. An existing window can reserve until its verified end, where the reservation transaction stops further sends.

Unit tests cover winter, summer, both Pacific daylight-saving transitions, the exact day boundary, a shared project with twelve prior requests, a stale-day run, overlapping local reservations, and refusals for billing enabled, insufficient minute quota, recent traffic and incomplete telemetry.

- 2026-12-14. The read-only full-plan and Google Cloud preflight succeeded. The project had 486 requests remaining before conservatively charging two same-day local reservations. No provider requests were made by this preparation. Installation of the local Windows task at minute 05 awaits explicit approval of persistent automatic Values dispatch under this quota policy.

## Scheduled profile quarantine

Approved after the UID 345 interruption. A scheduled Pacific-day run may isolate an ambiguous timeout, connection loss, transient server failure or incomplete/unparseable output. Keep its reservation charged. Immediately save that profile as needs_review with no vector, skip remaining domains and continue with the next profile. Recover a stranded reservation the same way when no reply exists. A saved reply still takes precedence. Never resend the uncertain domain.

Use a conservative daily stop after five uncertain scheduled attempts or two consecutive uncertain outcomes without a completed response. Recheck at the next Pacific day. Keep the existing operator pause for authorization errors, unexpected exceptions and other unclassified failures. Preserve quota and 503 handling, the manual runner, plan digest, Free billing checks, pacing and project limit. Test offline before activating for future scheduled runs. No additional dispatch for testing.

### Verification

- Installed the approved hourly Pacific schedule following PR143. The original runner stopped at UID 345 after an uncertain retry and required operator intervention. A read-only replay matched the original 17 candidate vectors except for regenerated timestamps.
- The updated module passed 11 focused tests, the full Python suite (423 tests, four skipped) and the Node suite (475 passed, seven skipped). Both checkout and installed copies reproduced the pinned 2,522 profiles and 23,907 domains offline. Installation kept a backup and left the active process running its existing code. The next scheduled process loads the new module. No extra provider requests or tokens for these checks.

## PR152 approved daily recovery plan

Supersede the double charge above only for mature, saved, same-model scheduled
replies matched one-to-one against monitored successful GenerateContent counts
in plausible request intervals. All project traffic is charged, including
reset-straddling buckets. Retain unmatched, uncertain, archived, rejected and
new local charges. The hard limit is the lower of 500 and the verified Free
limit per Pacific day, with a zero dollar allowance. Use a dedicated project.
Aggregate telemetry cannot identify an individual request. Require a quiet
preflight and complete monitoring and never spend a guessed balance.

Check at minutes 05, 20, 35 and 50. Hold only a Windows system awake request
during generation and release on every exit. After a sleep interruption,
refresh admission on a later tick. Isolate transient failures without resending
uncertain requests. Cool down repeated failures and retain a five-uncertain
daily cutoff. Preserve authorization, integrity and quota stops. Log only
sanitized categories and aggregate progress. Test offline before installing
with backups and running the existing encrypted enrollment. Keep UID 504 held.

### Verification and activation on 2026-12-18

- Full offline suites passed. Node passed 481 with seven skipped. Python ran
  427 with four skipped. Fixtures exercised sleep, authorization, outage
  cooldown, archived charges, stale replies, shared usage and exhausted limits.
- Windows installation uses scripts/values_windows_job.py as job.py and
  values_bulk_free.py, values_free_project.py and values_pacific_quota.py in
  its scripts directory. Existing encrypted enrollment stays in place.
  Backed up all four files, checked hashes against the tested tree and verified
  all 2,522 profiles / 23,907 domains offline on the installed copy.
- Changed the existing trigger from PT1H to PT15M at minute 05. The interactive
  task catches up when available and ignores overlap. The system availability
  request cannot override manual sleep, shutdown or a disconnected drive.
  To roll back while idle, disable the task, restore the four backed-up files,
  restore PT1H and enable it again after an offline plan check.
- The read-only preflight found 300 project requests, 291 local reservations
  and 278 matches. The working balance was 187. The first run checks again.
  Before activation the Pacific day held 689,714 reported tokens.

### First scheduled run with the revised job

The fresh Free check at 15:31:24 Kyiv time on December 18 confirmed 187.
The runner stopped at 15:45:30 with zero verified allowance and exit code 0.
All 187 replies were saved (178 recorded, nine requiring review, no new
uncertainties). Reported usage increased by 413,429 tokens to 1,103,143 across
478 local daily reservations. The allowance was $0. Aggregate monitoring and
unmatched charges make 478 local reservations distinct from project usage.

There were 11 additional candidates and eight additional holds. Offline replay
matched all 69 candidates except for regenerated timestamps. Of 47 held
profiles, 40 had a source quotation failure. UID 504 remains held with no
vector. SQLite quick_check passed. Automatic quarter-hour checks remain active.

## Approved scheduled timeout recovery

A scheduled domain request that times out consumes its existing reservation.
In one ledger transaction, mark it as a timeout, hold its profile for review
without a vector, and record the time the failure was observed. End the run.
After the existing 15-minute cooldown, a new scheduled Free project check
must verify billing and available quota before work continues on another
profile. The cooldown survives a restart and Pacific midnight. Known timeouts
are excluded from the five-uncertain daily cutoff. Historical unclassified
reservations and other existing failure policies retain their handling.
The project allowance stays at $0 and at most 500 requests per Pacific day.
Test with simulated time, mock responses and isolated SQLite data.

### Offline verification

The simulated provider timed out on five separate profiles in one day. Each
kept its reservation and review hold. The sixth profile completed after the
cooldown and quota recheck. The fixtures also covered an expired preflight,
zero available quota, a timeout across Pacific midnight and a timeout on a
503 retry. Python ran 441 tests with four skips. Node passed 484 with seven
skips. The installed Windows job was left on its previous version.

- Follow-up to PR176. The paired pilot now uses the shared timeout classifier, preserving its incomplete, no-retry outcome. The existing masked-provider regression test covers the failure in main CI.
