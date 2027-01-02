# Stage 3AI | Full optimized sandbox hour

## Approved scope and plan

The owner requested the [3AH follow-up](D2-sandbox-read-recovery.md)
on January 2, 2027. Merge PR216, then repeat the measured
[3AG workload](D2-sandbox-revision-hour.md) on the pinned synthetic
generation with both workers optimized for the entire run.

1. Verify the installed PR216 digest and all 25,121 baseline documents
   on a fresh loopback emulator, including 9,150 profiles.
2. Exercise six independent Chrome contexts for at least 3,600 wall
   and monotonic seconds. Reject sleep gaps. Repeat login expiry and
   renewal, discussion recovery, replay, voting, review, publication,
   later edit, quota refusal, manual retry and closed release. Restart
   both optimized processes after each expiry. No mixed revision or
   accelerated clock is eligible.
3. Group independently observed worker operations by request type.
   Require the sum and final ledger to agree. Show total and ordinary
   headroom after the reserve. Compare against the 3AG hour without
   inferring hosted billing or a new allowance. Check withdrawal during
   a live request in a separate disposable test.
4. Run regressions, update this log, the active handoff and CHANGES.md,
   then open the review PR. No external activation, normal-mode access,
   provider use, Values automation or changes to the installed preview.

## Measurement and reproduction

Use [the 3AH Windows prerequisites](D2-sandbox-read-recovery.md#reproduction-and-boundaries)
and a new working directory on drive A. The only allowed database is
`demo-isr-sandbox` on the loopback Firestore emulator at
`127.0.0.1:18169`, with the existing deny-all rules and no export.
Use the checked, installed PR216 candidate as `$new`. When rebuilding,
follow 3AH step 1 in a clean directory. Both processes use the same
read-only files and separate SDK clients, memory and caches.

| Artifact | Pinned SHA-256 |
| --- | --- |
| Installed optimized review | `820d64e49d72880fed925bf1e2dcb27e37f44a7395e224fdd1843e52c61f5e44` |
| Closed 493-page baseline manifest | `99d76ab48e5a82cc735a08df8a8c5c89721960da80f9a23239396e1aa8f838da` |

Use the original closed baseline (`$baseline`) with its independently
recorded digest (`$pin`). The [restore](../../scripts/stage3/review-backup.js)
checks every page before create, then verifies the imported sources,
92 roster chunks and 76 round overlays. Do not replay a participant
journal into this clean comparison. Stop on any verification failure.

```powershell
node scripts/stage3/review-backup.js $baseline $pin
if ($?) { node scripts/stage3/hour.js $new --review --optimized }
```

The [driver](../../scripts/stage3/hour.js) exercises the original
interface through six separate Chrome contexts plus scripted commands
through the same request handler. Chrome routes stay inside the private
test transport with simulated identities. The 3AG mixed sequence
A/B, B/B, A/A, B/A, B/B becomes B/B throughout. The third startup
therefore tests replay after restart. The earlier 3AG rollback result
remains separate. The timer starts when six discussion watches are
active. Session expiry runs on real time. Keep the machine awake.
Reject a heartbeat gap of one minute or more. No short diagnostic,
fast-forward or older worker is accepted by this mode.

Count **all** worker activity, including setup logins before the clock,
expiry and re-entry, refusals, recovery, retry and sign-out. Each SDK
observer tracks document reads, transaction write and delete attempts,
listener deliveries and successful conditional writes. A stale
conditional update retains its preceding read charge. The independent
daily ledger includes held reservations while watches are open. Require
exact agreement at each expiry and at the end, after settlement.
The [category report](../../scripts/stage3/hour-costs.js) follows each
async request, including its listener, and emits fixed labels and
counts only. Sum each retired process once. Do not add daily cleanup
estimates to the four cleanup passes already included here.

Exclude fixture setup, controller assertions, operator backup and
restoration and the separate disclosure fixture. These emulator
observations do not measure billed cloud usage, hosted storage,
index-entry reads, network transfer or available live quota.
After shutdown, on a **different empty emulator**, run
`node scripts/stage3/disclosure-check.js $new --optimized`.
Check withdrawal between the session read and its response, both
clients with the old session and a repeated withdrawal after lease
reassignment. Discard that copy without export too.

## Results on January 2

**Passed the full hour.** Six simulated participants ran against two
optimized workers on the verified 9,150-profile generation. Both clocks
passed 3,600 seconds and the longest heartbeat gap was below 60 seconds.
The clock started at 23:44:07 UTC on January 1. Final sign-out completed
about 62 minutes 38 seconds later, including the closing checks. Only the
pass bounds are retained for the timed interval and heartbeat. Startup,
workload and shutdown together took about 3,830 seconds.

| Worker operations | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Daily sandbox ceiling | 40,000 | 16,000 | 16,000 |
| Reserved for recovery | 200 | 200 | 200 |
| Ordinary allowance before rehearsal | 39,800 | 15,800 | 15,800 |
| 3AG mixed revisions, settled | 35,826 | 7,537 | 121 |
| 3AI ledger at sign-out | 32,403 | 7,563 | 121 |
| 3AI SDK observer at sign-out | 32,403 | 7,563 | 121 |
| Remaining including reserve | 7,597 | 8,437 | 15,879 |
| **Remaining ordinary allowance** | **7,397** | **8,237** | **15,679** |

The worker ledger and SDK totals agreed at all four expiries and at
sign-out. There were 200 stale conditional writes. The preceding reads
were counted. No access remained open through the test sessions.
The earlier [3AG run](D2-sandbox-revision-hour.md#results-on-january-2)
left 3,974 ordinary reads. This run saved **3,423 reads (9.6%)**,
used 26 more writes and had the same number of deletes. The comparison
includes different contention and watch timing. For example, the two
runs had 262 and 200 stale conditional writes, respectively. Do not
apply the short matched sample percentage to a full hour.

### Where the operations went

| Request category | Calls | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: | ---: |
| sign-in | 60 | 510 | 360 | 30 |
| page | 300 | 3,697 | 1,632 | 0 |
| context | 36 | 504 | 216 | 0 |
| other-reader | 77 | 4,201 | 818 | 0 |
| session | 90 | 1,716 | 600 | 0 |
| profiles | 14 | 577 | 111 | 0 |
| adopt | 6 | 174 | 60 | 0 |
| dashboard | 32 | 7,939 | 256 | 0 |
| detail | 115 | 4,310 | 1,038 | 0 |
| watch | 262 | 7,592 | 2,038 | 0 |
| renew | 48 | 864 | 336 | 0 |
| cleanup | 4 | 97 | 8 | 79 |
| release | 6 | 156 | 48 | 12 |
| exit | 6 | 66 | 42 | 0 |
| **Total** | **1,056** | **32,403** | **7,563** | **121** |

Sign-in covers 30 challenges and 30 logins. Page covers shell and asset
requests, including reloading. Session, context, dashboard, directory and
detail calls are shown separately. They can follow a reload or be
triggered by another action. The watch row counts all attempts, including
the dropped notification, rejections and reconnections. There were
234 successful watch responses in the browsers. The four bounded
cleanup calls removed 79 expired records. Other reader traffic includes
identification, voting, task and review work, publication and messages.

Dashboards and watches together used 15,531 reads (47.9%). Reads
remain the constraint at 81.4% of ordinary capacity. Keep one supervised
window per Pacific day. A fresh 5,500-read MR1 reservation plus the
two ledger reads would fit at this balance with no other activity.
A check and publication require separate admission, and actual
settlement, identity checks and concurrent work affect availability.
Do not promise another publication, Andim run or second hour. Keep
operator work separate. For the next offline check, measure dashboard
refreshes and unchanged watches against the same workload, retaining
the final access and lease checks.

### Behavior and withdrawal

- Ten process starts, five paired login cycles and four renewals per
  participant. Expired sessions were denied. Lost notification recovery
  preserved a draft, and a cross-worker replay left one post.
- Two voters closed round 53. A task was completed, Contribution was
  reviewed independently and a new Bilim public had 243 members.
  Replaying the saved edit after restart retained a single receipt.
  The later edit and frozen result survived. The imported issue and
  topic retained their update times.
- Deliberate admission closure returned one browser post refusal and
  two detail refusals. The draft and retry guidance remained visible.
  Manual retry reused the operation ID and saved exactly once.
  All six released and signed out. No browser faults or unexpected
  worker network connections were reported. Peak sampled combined
  worker RSS was 399 MiB. Worker CPU totaled 208 seconds.
- On another empty emulator, the [disclosure check](../../scripts/stage3/disclosure-check.js)
  withheld all eight changed replies after successful controls. The
  changes covered epoch, role, enablement, expiry, logout, lease,
  generation and explicit withdrawal. Withdrawing through a second
  SDK client released both lease records and suppressed the pending
  response. Both clients rejected the old session. Repeating the
  withdrawal left the replacement lease and adoption unchanged.

## Status log

2027-01-02. PR216 merged at ad739a3. Full offline run authorized.

2027-01-02. Completed the optimized rehearsal and withdrawal check.
The worker and category totals reconciled exactly. Both disposable
emulators stopped without export. Windows passed 606 Node tests
(seven skipped) and 443 Python tests (four skipped). The Values task
remains disabled. No activation, provider use, changes to either
preview or access to normal mode. [PR217](https://github.com/SergiiPonomarchuk/isr-mvp/pull/217)
merged at a3f4927 on January 2, 2027. See the [3AK comparison](D2-sandbox-refresh-hour.md).

2027-01-02. The first push and PR runs failed to locate the Firestore
SDK from the new Node test on Linux. Added the functions dependency
directory to this test process using the existing sandbox test setup.
The installed workers, rehearsal and quota measurements are unchanged.
