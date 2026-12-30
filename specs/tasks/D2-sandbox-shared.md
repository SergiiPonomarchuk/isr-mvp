# Bilim Stage 3G | Shared sessions and topic refresh

## Scope

Promote the merged PR188 geography fix to the local primary. Keep the
previous package, fallback and emulator state. Implement and rehearse shared
session invalidation and notifications in the disposable two-worker setup
from [Stage 3F](D2-sandbox-workers.md). No infrastructure activation, cloud
access, new accounts, normal database connections or Values automation.

## Acceptance plan

* Scope each view to verified session, policy generation and expiry. Support
  switching workers and restarting one worker without losing an active view.
  Deny stale grants, unauthenticated reads, revoked access and logged-out
  sessions on both workers. Keep an independently authenticated session separate.
* Bind confirmations to the same view, lease, operation, revision and topic.
  Recheck authorization at commit. Test replay, wrong scope and expiry.
* Commit a content-free topic version with the matching change. Verify
  delivery to a watcher on the other process, late and duplicate requests,
  restart, access loss, quota limits and rollback. Keep the local-only
  preview independent from these trial controls.

## Local preview

The primary at http://127.0.0.1:5128/ runs the local package built from
`d9e3dfa`. Its isolated sandbox database remains on loopback 8089. The
application restart clears the old in-memory sign-in. No active adoption
was present. A staged browser check and a second check on 5128 each
loaded all 9,150 options. The served Profile renderer includes the new
address labels. Separate read-only projection checks gave Andim, Quill
Lane 1 for UID 1 and osbb 2, h12, flat 28 for UID 2. The fingerprint of
sandbox collection document IDs and update times matched before and
after. No restoration, seed patch or Firestore restart took place.

The release directory is `A:/BackUp/isr-mvp/local-sandbox/d9e3dfa`.
Its `start-local-sandbox.ps1` checks the package through `start.cjs`
and binds 5128 only on loopback. Keep the older `fd37a6a/app` package
and the running independent fallback at http://127.0.0.1:5118/.
Use 5128 for the new geography. Separate rehearsal sites on other ports
may have older code. These local sites use temporary visitor identities.

## Disposable cross-worker trial

The [shared adapter](../../scripts/stage3/coordination.js) is enabled by
the policy-backed worker rehearsal. Local sign-in and the single-process
cohort keep their existing in-memory adapters. There are no new deployment
files, rules, indexes, services or model requests.

* A verified login supplies its account ID, session ID and policy generation.
  Session and view references use digests. A view carries an absolute expiry.
  A login may have multiple views. The originating view can move to another
  process or survive a restart. A different view cannot use its grants.
* Each protected transaction reads the active session and access policy.
  The response is checked again. A committed logout disables that session
  across workers and policy generations. Sign-out remains available while the
  operation gate is closed. A fresh independent login has a separate session.
* A successful support preview creates a two-minute confirmation grant
  bound to view, lease, operation, topic and round revision. The next worker
  checks the grant inside the original support transaction. A matching
  receipt handles duplicate delivery. A prompt by itself never casts a vote.
* A first page of messages or a task board reads the topic version in its
  data snapshot. The worker issues a watch grant after checking the lease.
  Discussion, governance, Join, review, correction and task mutations update
  a numeric topic version in the business transaction. No-op replays do not
  advance it. Firestore increment uses a merge so the next reply advances
  the existing counter.
* Watches listen to the topic, session, policy and adoption. A stale initial
  version triggers a refresh even if the commit preceded subscription. The
  browser receives only a changed flag and reads content through the normal
  authorized route. Several mutations may cause a single refresh. This is
  an in-app refresh mechanism for open topics, without email or push alerts.

## Acceptance results

| Exercise | Result |
| --- | --- |
| Two accounts on separate processes | Message and reply woke the other process. Replaying the first post kept the same ID. The topic version went from zero to one to two with exactly two posts. |
| View and confirmation transfer | A new worker accepted the original view. Wrong view, topic, operation, revision, lease and expired grants failed. |
| Rollback | An injected error after staging the vote and version left neither a receipt nor a version change. The round stayed at revision zero. |
| Lost reply and restart | A worker stopped after committing support. The watcher received the change. The restarted worker served a late watcher and replayed the request with one receipt and one version increment. |
| Access changes | Disabling the account stopped an open watch and suppressed an in-flight response. Regrant required a fresh view. |
| Logout | Sign-out at exhaustion closed the peer watch and blocked re-identification under that session. A distinct login did not inherit the old view. |

## Reproduction and limits

Follow the [Stage 3F disposable setup](D2-sandbox-workers.md#reproduction)
with an empty emulator on 18169 and free loopback ports 15169 and 15170.
Run `node scripts/stage3/workers.js` for the complete race, interruption,
recovery, review and session rehearsal. On a separate empty instance use
`node scripts/stage3/workers.js --sessions` for just the shared-session
cases. Never use the persistent preview for fault injection.

The trial reserves up to 12 reads per watch before the separate session
recheck and ledger operations. It limits watches to 25 seconds and 100
open requests per process. This is a functional exercise. The synthetic
identity lookups, session documents, reconnects and cleanup are not fully
accounted for by that reservation. There is no automatic purge of expired
views, grants or logout markers. A stopped process can leave a full
reservation charged. Real Google sign-in and notifications from clients
outside the trial writer remain untested.

Continue offline with a measured shared-session cost and cleanup rehearsal.
Bound open watches per account, test reconnects and multi-tab traffic,
and verify that purging expired records cannot re-enable a logged-out
session. Keep external infrastructure on hold.

[Stage 3H](D2-sandbox-session-cost.md) records the measured follow-up,
new reservation limits, reconnect behavior and expiry rehearsal.

## Status log

2026-12-29. PR188 merged at `d9e3dfa`. Primary preview verified on 5128.
The full two-worker rehearsal and the focused session run passed on separate
disposable instances. The two-account reply test exposed a counter reset.
The corrected merge increment passed the same test, including replay.
Infrastructure remains on hold. Values automation remains disabled.
