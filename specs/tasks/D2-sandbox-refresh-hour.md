# Stage 3AK | Full hour after dashboard and watch changes

## Approved plan

The owner approved merging PR217 and PR218 and repeating the full
six-person rehearsal on January 2, 2027. Use the [3AJ candidate](D2-sandbox-refresh-reads.md)
for both processes, with the same [3AI workload](D2-sandbox-optimized-hour.md).

1. Verify both merges and all 25,121 restored records on an isolated
   loopback copy. Require the pinned worker revision at every start.
2. Run six simulated visitors with the original interface. Require both
   wall and monotonic time of at least one hour and no heartbeat gap
   of one minute. Use four real expiries, five paired login cycles
   and no mixed revision or short mode. Keep actions and refusal
   probes identical to 3AI.
3. Reconcile the ledger and worker observations at each expiry and at
   sign-out. Separate denied requests from successes and show each
   operation type before and after reserving 200 for recovery.
   Compare the full workload with 3AI. Never extrapolate a bill.
4. Run regressions, update this report, the index, change log and active
   handoff and open a review PR. Keep both previews unchanged, normal
   mode isolated, infrastructure on hold and Values disabled. No live
   database access, external login, provider request or deployment.

## Reproduction

Use the [3AI Windows setup](D2-sandbox-optimized-hour.md#measurement-and-reproduction)
and the [3AJ installed candidate](D2-sandbox-refresh-reads.md#reproduction).
Keep the existing deny-all emulator rules. Use only an empty, disposable
`demo-isr-sandbox` database on `127.0.0.1:18169`. Use a fresh working
directory on drive A and discard the instance without export.
Never import a participant journal into this comparison.

| Artifact | SHA-256 |
| --- | --- |
| Closed 493-page baseline manifest | `99d76ab48e5a82cc735a08df8a8c5c89721960da80f9a23239396e1aa8f838da` |
| PR218 worker review | `b78c13fcda7f720fb2b2e5371a860b9d58fe14265f7c5df3ad898c2916aaa477` |

Set `$baseline` to the closed backup directory, `$pin` to its independently
held digest and `$new` to the installed 3AJ trial directory. Rebuild only
in a fresh directory with the matching lock and Windows checkout.
Stop after any failed verification.

```powershell
node scripts/stage3/review-backup.js $baseline $pin
if ($?) { node scripts/stage3/hour.js $new --review --optimized --refresh }
```

The [driver](../../scripts/stage3/hour.js) checks the candidate and
starts two independent processes with separate caches. Both verify the
installed review before accepting work. The `--refresh` flag selects
PR218 for the full optimized run. Omitting it in this command selects
the earlier 3AI package. The short comparison flags and a second
package are incompatible with the full run. The 3AJ matched probes
are excluded to keep the comparison with 3AI consistent.

Six separate Chrome contexts use the original interface and a private
test transport with synthetic identities. Scripted operations use the
same worker handler. The clock begins with six open discussion watches.
Count the complete worker workload, including startup, all logins,
expired-session probes, cleanup, quota refusal and sign-out.
Compare the settled ledger with SDK observations after each expiry
and at the end. While requests are open, the ledger holds reservations
for unfinished work.

The [observer](../../scripts/stage3/worker-observer.js) groups costs
by request category and independently by response status. A listener
belongs to its subscribing request, including late deliveries. Attribute
denials after the final response is known. Require both breakdowns to
match the SDK and ledger. Count denials only once. Controller setup,
operator verification and restore, Chrome and emulator resource use
are outside the worker totals. Keep operator work separate when planning
a live exercise. The measurements cannot establish actual billed reads,
index charges, hosted storage, egress or free capacity in a live project.

## Results on January 2

**The hour passed.** The restored copy verified all 25,121 records
including 9,150 users and 9,150 vector records. The timer started at
08:33:48 UTC. Elapsed time was 3,745.61 monotonic seconds and 3,746
wall seconds. The longest heartbeat gap was 10,030 ms. All ten worker
starts across five paired login cycles used the pinned PR218 review.
No browser faults or unexpected worker connections were reported.

### Quota headroom

| Operations | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Daily sandbox ceiling | 40,000 | 16,000 | 16,000 |
| Protected recovery reserve | 200 | 200 | 200 |
| Ordinary capacity before rehearsal | 39,800 | 15,800 | 15,800 |
| [Previous 3AI hour](D2-sandbox-optimized-hour.md#results-on-january-2) | 32,403 | 7,563 | 121 |
| **3AK at sign-out** | **29,667** | **7,603** | **121** |
| Remaining including reserve | 10,333 | 8,397 | 15,879 |
| **Remaining ordinary allowance** | **10,133** | **8,197** | **15,679** |

Reads fell by **2,736 (8.4%)** from 3AI. Ordinary read headroom rose
from 7,397 to 10,133, a 37.0% increase. Writes rose by 40 and deletes
were unchanged. Reads consumed 74.5% of ordinary capacity. Keep one
supervised window per Pacific day and schedule a large Andim exercise
separately. The remaining balance can cover one 5,500-read MR1
reservation with its ledger overhead in isolation. Check the actual
balance again before admitting another operation. In particular,
two such simultaneous reservations would exceed the remaining reads.

### Settlement and behavior

| Settled checkpoint | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| First expiry | 9,145 | 2,396 | 25 |
| Second expiry | 16,555 | 4,162 | 49 |
| Third startup and replay | 19,210 | 4,754 | 55 |
| Third expiry | 21,622 | 5,506 | 73 |
| Fourth expiry | 26,471 | 6,830 | 103 |
| Released and signed out | 29,667 | 7,603 | 121 |
| Independent SDK observation | 29,667 | 7,603 | 121 |

Each expiry reconciled with zero open watches. The timer boundary
was an in-flight sample. Use the final sign-out balance for capacity.
The observer counted 241 stale conditional updates and their reads,
compared with 200 in 3AI. The four cleanup passes removed 19, 18,
18 and 24 expired records. The two workers used a combined 221 CPU
seconds and peaked at 386 MiB sampled combined resident memory.

- Each visitor renewed four times. Expired sessions were rejected.
  The browsers received 234 successful watch responses. A deliberately
  lost notification recovered, the draft survived and replay saved
  only one post. The reply and reaction also passed.
- Two votes closed round 53. The assigned task was completed and
  Contribution reviewed independently. A new Bilim public had 243
  members. Replaying the saved edit after restart left one receipt.
  The later edit and frozen result survived. The imported issue and
  topic retained their original update times.
- After a further directory request, deliberate admission closure
  left the draft editable and retry guidance visible. No automatic
  resend occurred. Manual retry reused the operation ID and saved
  once. All six released, exited and failed a stale-session check
  on the opposite worker.

### Requests by category

| Category | Calls | 3AI reads | 3AK reads | 3AK writes | 3AK deletes |
| --- | ---: | ---: | ---: | ---: | ---: |
| sign-in | 60 | 510 | 510 | 360 | 30 |
| page | 300 | 3,697 | 3,672 | 1,624 | 0 |
| context | 36 | 504 | 504 | 216 | 0 |
| other-reader | 77 | 4,201 | 4,241 | 818 | 0 |
| session | 90 | 1,716 | 1,716 | 600 | 0 |
| profiles | 14 | 577 | 579 | 111 | 0 |
| adopt | 6 | 174 | 174 | 60 | 0 |
| dashboard | 32 | 7,939 | 6,482 | 256 | 0 |
| detail | 115 | 4,310 | 4,310 | 1,038 | 0 |
| watch | 262 | 7,592 | 6,294 | 2,086 | 0 |
| renew | 48 | 864 | 866 | 336 | 0 |
| cleanup | 4 | 97 | 97 | 8 | 79 |
| release | 6 | 156 | 156 | 48 | 12 |
| exit | 6 | 66 | 66 | 42 | 0 |
| **Total** | **1,056** | **32,403** | **29,667** | **7,603** | **121** |

The same number of requests ran in every category as in 3AI.
Dashboards saved 1,457 reads and watches saved 1,298. Other categories
used 19 more in aggregate. Watch writes rose by 48 while page writes
fell by eight. Variation in contention and timing is part of the
measurement. The [3AJ sample](D2-sandbox-refresh-reads.md#measured-comparison)
used a different mix of requests. Its 16.6% reduction is specific to
that sample.

### Requests by outcome

| Response group | Calls | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: | ---: |
| Success including cleanup | 949 | 28,538 | 7,096 | 121 |
| 401 session or authorization | 98 | 1,096 | 488 | 0 |
| 403 restricted operation | 2 | 16 | 8 | 0 |
| 429 admission refusal | 7 | 17 | 11 | 0 |
| **Total** | **1,056** | **29,667** | **7,603** | **121** |

The 107 refusals used 1,129 reads and 507 writes, already included
above. The 401 group covered 24 watches, 20 page requests, 24
renewals and 30 session requests. The two restricted commands
were an audit export and an owner attempting a reviewer action.
The seven admission refusals covered two watches, one directory
request, two detail requests and two other commands. The browser
saw one refused post and two refused detail requests. The script also
deliberately refused a directory request, identification and one
overlapping watch. The two watch refusals together cost 12 reads
and six writes. The second worker-side refusal has no individual
cause in the aggregate log. No lost save or browser error was observed.

### Follow-up admission check

After stopping the main copy, run
`node scripts/stage3/disclosure-check.js $new --refresh` on another
empty emulator. The [watch probe](../../scripts/stage3/watch-disclosure.js)
used a second SDK client to close admission during a pending request.
Closing after session resolution returned 429 with nine reads and
five writes. Closing at notification delivery returned 429 with
13 reads and seven writes. Neither returned a value or cookie, and
both released all slots. Reopening each time delivered the pending
change. This establishes that closure can cause the response. It
cannot identify the exact point in the hour from aggregated counters.

The same separate fixture withheld eight changed session replies and
five changed notifications. Withdrawal and reassignment passed.
The five notification controls and five denials used 199 reads and
80 writes. Including both closures and recoveries, the watch fixture
settled at 263 reads, 108 writes and zero deletes. Operator fixture
changes and these probes are excluded from the hour.

## Status log

2027-01-02. PR217 merged at a3f4927. Verified its tree and retargeted
PR218 to main. PR218 merged at 53072f4 with the reviewed tree intact.

2027-01-02. Verified all 25,121 restored records. Passed the full
six-person hour on two PR218 workers and a separate admission check.
Both disposable emulators stopped without export. Windows passed 609
Node and 443 Python tests, with seven and four skips. Both merge
commits passed CI on main. The installed previews stayed unchanged,
normal mode remained isolated, Values stayed disabled and there was
no external activation or provider use.
[PR219](https://github.com/SergiiPonomarchuk/isr-mvp/pull/219) is open
for review.
