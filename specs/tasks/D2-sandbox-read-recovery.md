# Stage 3AH | Fewer sandbox reads and durable closed recovery

## Approved plan

The owner merged [3AG](D2-sandbox-revision-hour.md) and authorized this
offline follow-up. Use only restored synthetic data, a fresh loopback
emulator and simulated identities. No host, normal mode, provider call,
cloud activation, Values run or change to the installed preview.

1. Instrument observed operations by command. Compare like-for-like
   requests on the same immutable population. Reuse membership reads
   within one dashboard snapshot. Remove redundant checks only where
   a later authorization check covers the same facts. Preserve admission,
   quota ceilings, uncertain holds and current session, role, generation
   and lease checks. Test both revisions, contention and stale requests.
2. Exercise six visitors on the original interface. This stage measures
   a matched sample and short stress run. Keep the prior measured hour
   separate. Never extrapolate an exact hourly bill from a sample.
3. Protect a closed later journal and a separate withdrawal register
   on drive A. Require independent digests, bounded pages, no login
   credentials and verification before writes. End the capturing process.
   Refuse missing, damaged, mixed and stale inputs. Simulate interrupted
   recovery, then restore in a fresh process to an empty closed copy.
   Verify imported records, the later edit, 243 weights, frozen outcome,
   withdrawal and repeated removal. No recovered session may be usable.
4. Record assumptions, results and outstanding decisions in this spec,
   the change log and active handoff. Submit a review PR and stop.

## Matched read comparison

The [driver](../../scripts/stage3/compare-reads.js) alternates request
order across six synthetic adopters. Each command runs once per person
against each revision, after login and directory warm-up but before
opening the discussion tabs. Both workers share the same ledger, users,
leases, roles and topic. The observer checks settled SDK counts before
and after every request. Require deep equality of the two results, zero
extra writes or deletes, and no read increase for any measured command.

| Six requests per row and revision | PR215 reads | Candidate reads | Saved |
| --- | ---: | ---: | ---: |
| Reject stale session view | 48 | 48 | 0 |
| Identify | 84 | 84 | 0 |
| Restore active lease | 174 | 150 | 24 |
| Warm directory | 186 | 162 | 24 |
| Dashboard | 1,874 | 1,491 | 383 |
| Latest messages and watch grant | 252 | 228 | 24 |
| Watch with an immediate version mismatch | 186 | 162 | 24 |
| Total | 2,804 | 2,325 | 479 |

All 42 request pairs matched, saving 17.1% across this sample and 20.4%
on dashboards. Each arm recorded 318 writes including admission and
ledger updates and zero deletes. The six catch-up probes take the
version-mismatch path. Long-lived watch traffic, cold loads, login and
cleanup have a different mix. Do not apply 17.1% to the earlier hour.

[Dashboard reads](../../scripts/stage2/read.js) now use the membership
rows and verified public documents already read in the same transaction
by [sandbox operations](../../functions/sandbox/operations.js).
Contacts and relatives share one deduplicated lookup, including the
already fetched profile. No data is cached across requests. Message
pages retain their direct membership check and existing limits.

The [review-only gateway](../../scripts/stage3/shared-entry.js) still
resolves the account on entry, checks authorization inside business
transactions and uses a fresh transaction before disclosing any result.
For session, directory, dashboard, watch and grant, that final check
replaces the [four intermediate reads](../../scripts/stage3/cohort-runtime.js)
of session, policy, ledger and generation. Disclosure verifies the
original authentication time and expiry, command permission, policy,
grant epoch, session binding, generation, budget and any required lease.
Keep the intermediate check before writing a watch grant, all mutation
checks and the ordinary worker path. There is no permission cache.
The client cannot opt into this behavior through a request field.

## Short browser and contention run

The comparison shared its emulator with six fresh visitor contexts
using both installed revisions. All six reconnected after a lost
notification and after a reply and reaction. The test also covered
voting, a task, review, publication, a profile edit and refusal with
manual draft retry. It saw 262 stale conditional writes, no browser
faults, and no unexpected worker network connection. The observer and
ledger both closed at 16,602 reads, 3,082 writes and 18 deletes. These
totals include the A/B probes. The 3AG hour remains the last measured
hour. Retain its single-window guidance, the 40,000 / 16,000 / 16,000
daily limits and the reserve of 200 each.

## Recovery evidence

The [operator driver](../../scripts/stage3/durable-recovery.js)
captures only a closed, signed-out synthetic rehearsal. It compares
25,121 baseline documents, retains the separate later MR1 content and
excludes temporary authentication records, invitations and leases.
[The archive](../../scripts/stage3/journal-archive.js) splits 278
records into 14 bounded pages. Windows DPAPI protects each compressed
page and the separate withdrawal file under CurrentUser. Only pipes
carry their contents to Windows PowerShell. The manifest binds the
ordered page hashes, run identifier, target, baseline pin and full
journal digest. Exclusive writes are flushed. Publish the manifest
last and print its digest and the register digest only after reopening
both and proving exact recovery. No key is in Git or the run directory.

This is an offline restart test with synthetic data. Keep the three
expected digests independently of the files being restored. The test
register starts with a confirmed synthetic reaction withdrawal and
supports one later post withdrawal from the same rehearsal. A stale but internally consistent set of files **and
old pins** cannot establish that a newer withdrawal exists. A future
operator needs a protected current register, independent custody and
a retention decision. The encrypted original journal still contains
the withdrawn reaction and post. Recovery filters it before any journal write.
That is insufficient evidence of permanent backup deletion. Loss of the
Windows user profile or this drive is outside this drill.

## Reproduction and boundaries

Use the [3AG Windows setup](D2-sandbox-revision-hour.md#reproduction)
and the existing deny-all sandbox rules. Bind only the demo project
`demo-isr-sandbox`, default database, `127.0.0.1:18169`. Stop on any
unexpected result. Start each indicated fresh copy on an empty working
directory without importing or exporting emulator state. Use a fresh
absolute directory on drive A for each archive and build. Never use
the normal database or either installed preview.

1. Use the installed 3AG B package as `$old`. If rebuilding, obtain both
   3AG packages with PR215's own overlay command first. In this checkout,
   build `$new` using the 3AG trial command and identical offline npm
   install. Apply `node scripts/stage3/review-build.js $old $new`.
   The previous review is digest-pinned. The same 25 assets and
   dependency lock must match. The allowed server differences are
   sandbox operations, dashboard reads and the shared quota runtime.
   The new overlay includes the final authorization checks.
2. Run `node scripts/stage3/disclosure-check.js $old $new` on its own
   empty emulator. Stop and discard this synthetic fixture. On another
   empty emulator, restore a checked 3AG closed baseline using
   `node scripts/stage3/review-backup.js $baseline $pin`. Run
   `node scripts/stage3/hour.js $new $old --review --refusal-only --compare`.
   Continue only after the signed-out ledger matches the observer.
3. From the same Windows user account, execute the following as separate
   processes. Use new directory names for `$later` and `$register`.
   Capture requires the closed source. Store the printed journal and
   register pins outside those directories. Never derive expected pins
   from the copy under investigation. Stop the source after capture.

```powershell
$driver = 'scripts/stage3/durable-recovery.js'
node $driver capture $baseline $pin $later $register
if ($LASTEXITCODE) { throw 'Capture failed' }
```

4. Use a separate empty emulator for each invocation of `interrupt`
   or `recover`. Supply the capture pins as `$journalPin` and
   `$registerPin`. Run
   `node $driver interrupt $baseline $pin $later $register $journalPin $registerPin`.
   Verify the deliberate interruption, closed access and refusal of
   in-place continuation. Discard the copy. Then run
   `node $driver recover $baseline $pin $later $register $journalPin $registerPin`
   on an empty copy and verify retained records and repeated removal.
5. The optional post-capture exercise is specific to the second synthetic
   participant who authored the draft retry. Run
   `node $driver withdraw-later $baseline $pin $later $register $journalPin $registerPin`.
   Keep the same journal pin and independently record the new register
   pin. The second file binds the first file's digest and the same
   journal. Repeat recovery on another fresh empty emulator. The
   register is verified before any writes and reopened before replay.
   Do not reopen a restored copy to visitors. A real system must
   serialize register updates with any future decision to reopen.

| Evidence | SHA-256 |
| --- | --- |
| 3AG B | `8ac0eb7e7a38c7e705b2846be318398b4b316b9302f4a2982c54620274ecd239` |
| 3AH | `820d64e49d72880fed925bf1e2dcb27e37f44a7395e224fdd1843e52c61f5e44` |
| Closed baseline | `99d76ab48e5a82cc735a08df8a8c5c89721960da80f9a23239396e1aa8f838da` |
| Protected journal | `499e3a461a59b896b45e942c907ea4948f3b891a40b800ca252452b51d77a0e6` |
| Current withdrawal register after the append | `542bb9134fbdefb928b9b156020ec2fb09802ed4c7f173802819fba2791b37b3` |

These are identifiers for the local run. They confer no authority to
open a copy. Different captures must have their own pins.

The closed local exercise used the following drive A artifacts in
`A:/BackUp/isr-mvp/stage3d-checks/`. Protect these like backups on
this machine. They are outside the repository.

- `test-3ag-b7af5523-5583-4437-8566-64d58f26d9ad/paged` is the baseline.
- `test-3ag-fa9924df-3882-48ae-b99b-eb3434615e94/retry-b` is the previous
  review. The 3AH run folder is
  `measure-3ah-e9028955-6e2a-4b6d-8b1d-807c96b54a5b`.
  Its `candidate`, `later` and `withdrawal-register` subdirectories
  hold the new build, journal and current register respectively.

## Status log

2027-01-02. PR215 merged at 8948845. Stage 3AH authorized offline.

The matched run passed after cold restore. The
[disclosure test](../../scripts/stage3/disclosure-check.js) changed
epoch, role, policy enablement, session expiry, logout, lease and
generation immediately after a real read and before returning its
value. Both installed packages withheld all seven changed replies and
accepted their unchanged controls. The first fresh-process restore
retained 277 of 278 journal records, removing the reaction and its
receipt. An interrupted first page left no grants, budget, sessions
or marker, and the partial target refused further restore. An appended
withdrawal rejected the superseded pin without revising the journal.

In a further fresh process, both decisions applied before journal
replay. The 276 retained records matched after reading them back.
The earlier reaction was absent and the later post was tombstoned.
The later profile edit, frozen vote and all 243 new member weights
survived both restores. Repeating either removal changed zero records.
Both restores verified the full 25,121-record baseline. All disposable
emulators stopped without export. Windows passed 603 Node tests with
seven skips and 443 Python tests with four skips. The installed preview
and fallback are unchanged. No activation, live access or model calls.

2027-01-02. [PR216](https://github.com/SergiiPonomarchuk/isr-mvp/pull/216)
merged at ad739a3. The [3AI follow-up](D2-sandbox-optimized-hour.md)
measured the full hour with both workers optimized.
