# Stage 3O | Offline sandbox package acceptance

## Approved plan

Follow [3N](D2-sandbox-readiness.md#recommended-order). Assemble the
existing interface and business commands with mandatory shared authority,
policy, quota and trial rules in an isolated package. Test the built files
outside the checkout, including binding failures, the 35 commands, two
workers, a restart, 15-minute authentication expiry, fresh access to a
valid adoption, and voting with #4186 and #3976 on a fresh copy of #53.
Check task and independent review eligibility without changing history.
Synthetic identities and disposable demo emulator only. No infrastructure,
normal data, persistent preview, external login, providers or Values work.

## Package boundary

The [builder](../../scripts/stage3/build.js) now supports a separate
`trial` mode. Existing local and account modes keep their original
entry points. The [trial entry](../../scripts/stage3/candidate.js)
requires the demo project, default database, disposable emulator on
127.0.0.1:18169, exact origin and port 15169 or 15170. It checks server
and client bytes against the expected manifest before opening Firestore.
Startup requires a matching generation and an open daily ledger. The
namespace is fixed across workers and restarts. Never use a per-process
or per-release ID to reset quota.

The rebuilt package contains 25 browser routes and 56 server files.
The eight Stage 3 files are the entry, daily ledger and authorization
runtime, session coordination, watch limits, Join planner, operation
meter, immutable roster projection and pinned generation. The projection,
meter and generation now live separately from their benchmark drivers.
The full browser harness, local visitor and moderator sign-in, roster
seed loader, process control and provider SDK are excluded. Operational
hooks used by earlier tests receive no callbacks in the trial entry.
The package contains no account list, credential, data snapshot or key.

A trusted test driver supplies only synthetic login digests, synthetic
UIDs and issuance times at startup. The lifetime is fixed at 900 seconds.
The browser gets a temporary opaque test cookie in memory. Authority
comes from the current private invitation, enabled flag, epoch and role.
Each child runs from the artifact directory with its own installed
dependencies, no NODE_PATH, no global module search and no checkout
imports. The artifact requires Node 22 and a separate disposable emulator.
It does not contain the database or a real identity service.

## Acceptance evidence

| Test | Result |
| --- | --- |
| Target and integrity | Missing or conflicting environment bindings refused. An unprovisioned emulator refused startup. Local entry, an unknown account and an unauthorized export failed. |
| Command coverage | All 35 packaged commands matched the original role matrix for all four owner and reviewer flag combinations. This checks routing. Only the workflow subset below ran end to end. |
| Isolation and capacity | Verified the 24,953-document pin and read back 15,803 cohort documents including all 9,150 profiles. Excluded historical user vectors. The independent projection regression passed both MR1 comparisons and rejected stale drafts and wrong digests. |
| Shared state | The second process recognized the first process's adoption. Its session survived a restart. Both workers charged the same ledger. Ordinary limits are 39,800 reads, 15,800 writes and 15,800 deletes, plus 200 per category for recovery. |
| Expiry | The first synthetic login began with 45 seconds left on a 15-minute lifetime. After actual expiry the second worker refused renewal. A different login for the same UID could not reuse the old view. A fresh view restored the exact original lease and deadline. |
| Voting | On a fresh overlay of #53, #4186 voted on worker one. After restart, a switch to #3062 on worker two could not cast a second ballot for that account. #3976 cast the second vote. Both supported finishing. The interface confirmed option index zero with two counted votes and 36.7826% turnout. Both account locks persisted. |
| Task and review | The imported options have no structured winning steps. #4186 added a manual task and completed it. #3976 approved one synthetic assessment with the separate reviewer grant. Both used the original Chrome interface. The result and original issue and discussion update times stayed unchanged. |
| Shutdown | Disabling a grant invalidated the view. Closing quota refused renewal and allowed release. Sign-out invalidated the view on the other worker. No external browser requests or page errors. |

The login boundary test waits only for the final portion of the session.
A second test login stands in for reauthentication. It does not measure
Google sign-in, physical device sleep or six-person costs. Adoption setup,
account switching, quota and denial checks use HTTP. Ballots, support,
task and review use the UI. The effect is a fixture for workflow validation,
not an assessment of real conduct. The ledger covers application commands.
Fixture creation, startup preflight reads and independent assertions are
outside it. The manifest checks the application files, not the installed
dependency directory. A trusted local build and npm lock integrity are
required. The harness computes the expected digest from that local build.
A future external release needs an independently pinned image and a
protected HTTPS sign-in surface. This package is loopback only.

## Reproduction

Use a fresh worktree with the functions dependencies and Playwright on
NODE_PATH. Pick a **new** directory outside the checkout on A. The npm
cache must already contain the locked archives. Never enable online
fallback or copy local credentials to the artifact.

    $out = Join-Path 'A:\BackUp\isr-mvp\stage3d-checks' ('trial-' + [guid]::NewGuid())
    node scripts/stage3/build.js $out trial 15169 | Out-Null
    if ($LASTEXITCODE) { throw 'Build failed' }
    Push-Location $out
    try {
      npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund --cache A:/BackUp/isr-mvp/npm-cache
      if ($LASTEXITCODE) { throw 'Offline dependency resolution failed' }
      npm ci --offline --ignore-scripts --no-audit --no-fund --cache A:/BackUp/isr-mvp/npm-cache
      if ($LASTEXITCODE) { throw 'Offline installation failed' }
    } finally { Pop-Location }

The first npm step removes unused dependencies from the filtered functions
lock. The tested installation had 241 packages. Every retained lock entry
had the same integrity as in the repository. No model SDK was installed.

Follow the [disposable setup](D2-sandbox-workers.md#reproduction) and use
only a new empty sandbox instance with deny rules. Set STAGE_CHROME to
the local Chrome executable. Leave both worker ports free. The driver
creates the #53 overlay, two policies, marker and ledger once. Stop the
emulator after the exercise and start with an empty instance for any repeat.

    python -B scripts/stage3/seed_population.py --cohort --backup 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
    if ($LASTEXITCODE) { throw 'Cohort verification failed' }
    node scripts/stage3/package-check.js $out

Next follow [3N](D2-sandbox-readiness.md#recommended-order) with a
disposable privacy and restore exercise. Keep external access on hold.

## Status log

2026-12-30. PR196 merged at 98e7bfb. Two packaged processes completed
the #53 exercise on a fresh emulator. Both workers and the disposable
database stopped. The persistent preview, fallback, normal data and
disabled Values automation were untouched.
Windows passed 531 Node and 443 Python tests with seven and four skips
respectively.
