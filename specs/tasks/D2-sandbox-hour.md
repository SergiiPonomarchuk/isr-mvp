# Stage 3Q | One-hour participant and capacity rehearsal

## Approved plan

Follow [3N](D2-sandbox-readiness.md#recommended-order) after
[3P](D2-sandbox-privacy.md). Run a real elapsed hour with six synthetic
accounts, one active tab each, two separate [packaged workers](D2-sandbox-package.md)
and the full 9,150-profile cohort on disposable loopback storage. Measure
the shared ledger, cold starts, watch continuity, participant actions,
15-minute expiry and return, interrupted requests, refusal and draft
recovery. Test a compatible rollback without replacing data or the ledger.
Report failures and external verification gaps. No infrastructure,
provider access, normal mode, persistent preview or Values automation.

## Timed run on 2026-12-31

**Duration passed. Participant acceptance failed. Keep external testing closed.**
The uninterrupted interval began at 06:27:55 UTC and lasted 3,720.044
seconds (62 minutes). The longest 10-second heartbeat interval was 10.049
seconds. No suspended run contributed to these numbers. This measures a
guided hour including gaps for login renewal. The six people did not each
spend 62 minutes typing.

All six leases renewed four times each. All 24 expired renewal attempts
failed and all 24 returns rejected old views and preserved the original
leases. The dashboard and discussion reopened after the first three
changes. There were 225 successful browser watch responses. The interrupted
notification recovered with one visible post per reader and the unsent text
intact. At rollback, the later profile edit remained visible, replay kept one
receipt and the frozen result was identical. The two historical #53 source
documents retained their original versions. All six profiles were released
and all six users signed out successfully after admission closed. The other
worker denied reuse of each signed-out session.

### Cumulative workload

| Checkpoint | Ledger reads | SDK reads | Ledger writes | Ledger deletes |
| --- | ---: | ---: | ---: | ---: |
| First two cold directories including six sign-ins | 18,346 | 18,352 | 26 | 0 |
| Six tabs open, start of timer | 21,110 | 21,020 | 222 | 0 |
| After Bilim publication and profile edit | 23,214 | 23,124 | 589 | 0 |
| First expiry | 24,216 | 24,174 | 721 | 0 |
| Second expiry | 28,951 | 28,865 | 1,145 | 0 |
| Rollback and edit replay | 29,354 | 29,272 | 1,188 | 0 |
| Third expiry | 32,945 | 32,815 | 1,476 | 0 |
| Fourth expiry | 36,650 | 36,476 | 1,800 | 0 |
| Timed interval complete, one final tab | 37,324 | 37,138 | 1,862 | 0 |
| After refusal, release and sign-out | 37,438 | 37,271 | 1,896 | 12 |

The final ledger leaves **2,362 reads, 13,904 writes and 15,788 deletes**
under the ordinary limits. Keep the separate recovery allowance of 200
per category. Peak sampled combined worker resident memory was 545 MiB.
Worker CPU summed to about 133 seconds over all process lifetimes. These
measurements include the test observer. They do not bound a hosted service.

### Why the read counts differ

Each first directory cost 9,164 reads on its worker, including the 9,153
cold roster work. A fresh worker cannot reserve that much at the end of
this visit. Its real cold request received 429 while the ledger was open.
The later refusal of a post used a deliberate operator closure. These are
different refusal paths. The hour did not exhaust ordinary write or delete
capacity.

The emulator reported **12 transaction lock timeouts**, three at each
synchronized expiry. At each settled boundary the increase in ledger
reads above the SDK count, after accounting for startup, was 48. The
result is consistent with watch reservations remaining charged when
settlement fails. The probe cannot attribute individual failed commits.
The complete read difference reconciles as follows.

| Cause | Ledger minus SDK reads |
| --- | ---: |
| Four expiry groups at 48 each | +192 |
| Generation and ledger startup reads, 11 boots including the initial compatibility probe | −22 |
| Rejected cold request | −3 |
| Net | +167 |

The cold refusal added four SDK reads and one ledger read. In
[dispatch](../../scripts/stage3/cohort-runtime.js), warming precedes
the authenticated command reservation. A failed warm skips the normal
accounting for the policy, session and view reads. Track these and startup
separately before relying on the daily guard. Keep uncertain reservations
charged. Never retry a vote or post just because its ledger transaction
timed out.

### Participant failures

1. A refused post lost its draft. After the operator closed admission,
   the browser received 429 for the post and for both detail queries.
   [Discussion mutation](../../scripts/stage2/discussion.js) initially
   keeps the text and shows a refusal but immediately calls update.
   [Session handling](../../scripts/stage2/session.js) clears the frame
   on the detail failure. The remaining message asks for a reload.
   The server stored no additional message. The visitor lost their
   unsent text and saw no usable retry instruction.
2. The full run reported 25 page exceptions across 25 opened frames.
   A fresh six-frame diagnostic reproduced six SecurityError events.
   A static comparison of the same packaged opaque frame isolated
   Playwright's service worker blocking script. It reads a restricted
   browser property on frame startup. The default context avoided this
   exception. The revised test preserves the opaque origin, denies
   non-worker origins via context routing and flags service worker
   creation. The focused rerun produced zero page errors and still lost
   the draft. No application permission or frame policy changed.
3. The shared conversation burst remains open. Re-run six readers on one
   topic before claiming that the two-group result covers it.

### Recommended next checks

- Preserve the draft in the current authorized view when a budget refusal
  also prevents refresh. Explain whether to wait, contact the operator or
  check for an already saved post. Never expose another person's draft
  after expiry, a profile change or a permission loss. Avoid automatic
  replay and browser persistence of participant text.
- Separate quota refusal from ledger contention. Test staggered expiry,
  a simultaneous six-reader refresh and a rejected cold start with
  independent accounting. Do not increase the allowance.
- Run the focused refusal case first, then repeat the hour with the fixes.
  Real devices, private ingress, actual sign-in, network loss, deployed
  index costs and hosted resource limits require separate verification.
  Keep infrastructure and invitations on hold.

## Method

[hour.js](../../scripts/stage3/hour.js) runs the installed candidate
against a new loopback Firestore emulator. The fixed archive manifest
covers 24,953 documents. The cohort loader restored and read back 15,803
including all 9,150 profiles. As in 3O, the cohort omits the historical
user vectors. A new voting overlay used the original #53 membership,
options and weights. The test created two follow-up chats within that
public. Its six synthetic accounts adopted #4186, #3976, #3062, #6277,
#6331 and #6930. Each of the six directory responses contained the entire
roster. Two separate Node processes served three isolated Chrome contexts
each. The browser route guard denied origins other than the assigned
worker. No network login was available.

- Each person opened the original dashboard and discussion UI. Browser
  tabs ran real notification waits, refreshes, lease renewals and expiry.
  The driver sent authenticated commands over the same worker HTTP routes
  for setup, contributions, voting and replay. These are simulated
  participants. Each account has one displayed conversation and no
  additional polling tab. A separate driver view makes the HTTP checks.
- The measurement starts once six discussion watches are open. It includes
  real expiry and re-entry gaps. The package accepts synthetic login digests
  only at startup, so the driver starts a new pair of processes to inject
  fresh logins after each expiry. No clock changes, skipped waiting or
  long-lived test login. A fresh login attempts the old view first, then
  gets a new view and checks the adopted lease and deadline on the opposite
  worker. After four login cycles one final tab handles refusal checks.
- A participant posted from one worker to a conversation being watched
  on the other. The driver discarded one successful notification response.
  Three readers had to display exactly one copy of the message, including
  the reader with unsent text. The same operation ID on the second worker
  had to return the original message ID. A reply and a reaction followed
  after login expiry.
- Two profiles voted and supported finishing #53. The winner, counted
  ballots and exact result are checked again after rollback. The performer
  completed a manual task, another account reviewed it, and a separate
  Bilim MR1 issue matched 243 of 9,150 profiles. This is a guided Bilim
  workload. It excludes Andim publication and large-public Join from the
  [3J mixed trace](D2-sandbox-admission.md#measured-phases).
- The second login change switches both workers to the prior 3O installation.
  PR198 did not change the packaged application. The previous and new
  manifests are byte-identical. This tests an installation switch, preserved
  edits, duplicate suppression, unchanged budget and a return to the newer
  installation. It cannot prove compatibility across schema changes.

## Counting

The [worker observer](../../scripts/stage3/worker-observer.js) runs as a
test-only preload outside the package. It uses the same SDK measurement
as [3J](../../scripts/stage3/session-cost.js) on each worker's own client.
The parent requests aggregate counters, process CPU time and resident
memory samples. These exclude Chrome, Java, the driver and operating
system. The parent handles seeding, policy setup, independent assertions
and final admission closure outside the worker counts. Worker startup
reads the generation and ledger once per process outside the gate.
Reservations include outstanding work. Compare the final totals after
shutdown, including transaction attempts and reservations left charged
when settlement fails. SDK observations do not measure billable operations,
provider identity costs, indexes or network traffic.

## Interrupted runs

* In an earlier shared conversation all six tabs refreshed after one
  post. The message had committed. An immediate replay of the same operation
  on the second worker returned 429. The ledger was open with 21,106 reads
  charged and the emulator logged a transaction lock timeout. One post
  receipt existed. HTTP 429 alone cannot distinguish a busy ledger from
  an exhausted daily budget. The timed run uses two conversation groups
  and verifies delivery before replay. That result does not clear the
  simultaneous six-reader case.
* Windows reported button or lid sleep during cycle two of two other
  attempts. One lost its leases. The other failed at worker startup.
  Both were excluded. A temporary process execution request covered idle
  sleep during the completed run without changing persistent settings. The driver checks both wall
  and elapsed time and rejects a heartbeat gap of one minute or more.

## Reproduction

Use the [3O offline build](D2-sandbox-package.md#reproduction) on A with
cached dependencies and its previously verified installation in a separate
directory. Use a fresh single-project sandbox emulator with deny rules on
127.0.0.1 port 18169. Leave ports 15169 and 15170 free. Set NODE_PATH
for the test driver and STAGE_CHROME to the installed Chrome executable.
Allow at least 75 minutes awake on the same Pacific quota day. With
`$candidate` and `$previous` pointing to the two installed package roots, run

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18169'
    $archive = 'A:\ISR\mvp\dbbackup\d1-20261114-123138'
    python -B scripts/stage3/seed_population.py --cohort --backup $archive
    if ($LASTEXITCODE) { throw 'Seed failed' }
    node scripts/stage3/hour.js $candidate $previous
    if ($LASTEXITCODE) { throw 'Check failed' }

For the short diagnostic append `--refusal-only` to the Node command.
It skips the hour, expiry, rollback and reply. Both modes deliberately
exit nonzero on lost text or missing guidance after collecting shutdown
metrics. Do not treat green unit tests as a pass for this manual suite.

Close the disposable emulator without exporting it. Use a fresh instance
for a new run. Do not use the persistent preview or fallback.

## Status log

2026-12-31. PR198 merged at 4169ced. Completed the hour and the two
focused diagnostics. The timed driver failed its final browser assertion.
The revised driver failed only the draft and retry assertion in the
short check. Windows passed 535 Node and 443 Python tests with seven and
four skips. No provider calls, infrastructure changes or external testing.
The disposable processes stopped. The persistent preview, fallback,
normal mode and disabled Values automation were untouched.
