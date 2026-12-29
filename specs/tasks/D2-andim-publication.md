# Bilim Stage 3E | Large sandbox publics

## Approved scope

After [Stage 3D](D2-sandbox-decision.md), restore the corrected 4,994-member
Andim publication and test Join and rollback offline. Keep the 4 MiB guard,
32 KiB allowance, document limits, original selection, normalization, cutoff
and atomic visibility. Keep normal mode, the running preview and imported
history untouched. No activation, external accounts, model calls or scheduler
changes.

## Plan and acceptance

1. Replace repeated local evidence keys with a versioned fixed-order row.
   Preserve numeric precision, zero ties, every frozen social link and public
   score field. Support previously stored rows without migration.
2. Verify lossless read-back against the original calculation for all 1,013
   direct and 3,981 indirect members. Compare stored weights, membership order,
   reviewed Contribution and evidence before and after a 4,995th member joins.
3. Measure the guarded commits and the integrated workflow. Check retries,
   forced rollback, previous reader compatibility, the first-support cutoff
   and the small Bilim control on a disposable sandbox.
4. Keep the independent infrastructure, quota and privacy decisions on hold.

## Storage and compatibility

Only new local MR1 member records use the [versioned representation](../../functions/sandbox/mr1-offline.js).
The `mr1_evidence` map has `v = 1` and one flat `local` array. Its slots are
`D, G, S, X, education, experience, social_tie` in that order. The first six
are raw aspect values. The seventh records the selected tie explicitly, which
the old stored row omitted. It may be zero. The raw X and effective X remain
distinct. The encoder keeps native numbers and rejects unknown reference
shapes. No string conversion, quantization, profile lookup or re-embedding
is needed to decode a row.

The decoder accepts the prior named local map without inventing a historical
tie. It rejects unsupported versions, extra fields, invalid numbers and wrong
lengths. The [Join transaction](../../functions/join-issue.js) decodes this
format only in the offline sandbox path. Existing scores, links (including
zero-valued links), display fields, cohort, direct relevance, social addition
and source retain their original paths. Older dashboards and Join use those
paths. The previous build cannot interpret the new raw evidence array or
create another large public. It can continue using existing round data.
Roll forward to the compatible reader for evidence inspection. No database
rewrite is required in either direction.

## Rehearsal

Follow the [population procedure](D2-population-comparison.md#reproduce-offline)
in order and the [cohort procedure](D2-sandbox-cohort.md#reproduction) on a
different disposable instance. The pinned manifest contains 24,953 documents.
The population run reads back 9,344 selected records, the six-account rehearsal
15,803. Both include all 9,150 people. Nothing is imported into the preview.

The [comparison](../../scripts/stage3/population.js) reconstructs the prior
layout for a negative control and checks every decoded field against the
uncompressed calculation. It checks the ordered round and discussion,
relevance and ISR maps, Contribution snapshot, review history and Values
hash. Join recalculates weights over the expanded public. The reference is
the recalculation for that membership, since normalization can legitimately
change a weight. Retry must leave the revision at one.

The [command exercise](../../scripts/stage3/workload.js) measures SDK commits
with transaction IDs, write masks and receipts. For each forced failure the
last operation attempts a create on a pre-existing disposable test marker.
A failed Create must retain the checked draft without an issue, public, title,
membership, receipt or snapshot. A failed Join must preserve update times of
every incumbent, the round, issue, discussion, public, snapshot and receipt
and leave no new member or event.

## Measured results

| Andim operation | Bytes | Headroom to 4,161,536 bytes |
| --- | ---: | ---: |
| Prior plan with the corrected roster | 4,241,676 | 80,140 over |
| Compact plan | 4,093,398 | 68,138 |
| Full successful Create | 4,094,865 | 66,671 |
| Full successful Join, larger of the two runs | 1,812,351 | 2,349,185 |

The evidence field change alone saved 148,278 bytes in the same plan.
The existing guard still refused the prior representation. The full successful
Create used 5,004 writes. Join used 14,993 reads and 5,002 writes. The margin
depends on actual names, links, reviews, model and text lengths. Do not infer
a universal member ceiling. Keep the guard and reject larger payloads safely.

Both paths agreed on the 243-member Bilim and 4,994-member Andim publics
and on 244 and 4,995 after Join. All member checks passed, including reviewed
Contribution of 4 for the selected subject. Replayed Join added nobody.
Both injected conflicts rolled back. The same draft and adoption then worked.

For an additional code rollback test, use the two matching 4,995-member
Andim rounds left by the population script, before discarding the emulator.
In a separate test process load the previous Join module from the clean
PR185 tree (`18b29e0`, identical to `77d065b`) alongside this revision.
Use the same next eligible outsider on each copy with the synthetic binding
from the comparison. Run the old Join on one and current Join on the other.
Then use current Join with the next outsider on both. The member lists,
weights, revisions and decoded newcomer fields shared by both formats
matched at 4,996 and 4,997 members. The latter exercised mixed rows. The
previous build omits the selected tie on its own new row. It leaves existing
evidence intact.

| Separate exercise | Reads | Writes | Deletes |
| --- | ---: | ---: | ---: |
| Direct Bilim and Andim Create and Join | 72,809 | 10,518 | 6 |
| Projected, cold scan included | 36,222 | 10,518 | 6 |
| Six accounts through fallback and closure | 35,438 | 6,167 | 36 |

The projected run saw two extra titles in four scans, giving 36,214 comparable
reads. Both workloads now include a successful Andim Create and Join. Counts
exclude seeding, assertions, injected failures and the extra cross-release
test. The six-account run separately verified two Bilim publications and
one Andim publication, Bilim Join and first-support cutoff, replay, frozen
results, review independence, fallback, later edits and browser recovery
without external requests. Its shared ledger stayed under the exercise
ceilings. These counts are local measurements, not a billing guarantee.

Keep external access on hold. A second cold scan cannot fit after either
optimized exercise within the 40,000-read daily operating limit. Next
test independent worker reservations, crash recovery and revocation as
specified in [Stage 3D](D2-sandbox-decision.md#offline-work-recommended-next).

## Status log

2026-12-29. PR185 merged as `77d065b`. Offline acceptance passed.
Node passed 501 tests with seven skipped. Python ran 447 with four skipped.
No live access, provider requests, deployment, preview changes or Values
automation. Both disposable emulators were stopped.
