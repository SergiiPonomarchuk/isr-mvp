# Stage 3B.2 | Full sandbox roster comparison

See [Stage 3E](D2-andim-publication.md) for the latest large-public results. The measurements below describe the earlier build.

> Historical results before PR184. The [Stage 3D rerun](D2-sandbox-decision.md) supersedes the membership, publication and quota figures for the corrected roster. The earlier Andim publication no longer fits.

The approved question was whether sharing a versioned, server-only copy of immutable
profile fields between adoption and MR1 changes participation or makes a small trial
affordable. [Infrastructure and cost proposal](D2-external-sandbox-proposal.md).
No candidate query path is connected to a preview or cloud service.

## What changed in the exercise

[Preparation](../../scripts/stage3/seed_population.py) reruns the original sanitization
and requires the complete [pinned manifest](D2-sandbox-history-preflight.json) to match.
Only then does it create the 9,150 eligible profiles and 194 discussion title documents
in an empty disposable emulator, using create preconditions and typed read-back for
every record. No local visitor overlay or current account is imported.

Using the [Firestore storage formula](https://firebase.google.com/docs/firestore/storage-size),
the full 24,953-document seed is approximately 216,580,057 bytes (206.55 MiB) before
indexes. Profile vectors account for 177.16 MiB and profiles for 21.61 MiB. This
estimate counts native vector dimensions at eight bytes each. It excludes indexes,
empty rounds, future activity, retention and backups. It cannot certify free storage.

[Comparison](../../scripts/stage3/population.js) fixes the scoring date at 28 December
2026, uses the existing Bilim and Andim anchors and checks the actual population digest
and document IDs. The [candidate](../../scripts/stage3/reads.js) loads one eligible
population with the union of both field masks, checks its count and digest, and
returns copies of only the fields the caller requested. Relevance, Expertise,
Contribution, population verification and the final publication scoring pass remain.
Cache keys include sandbox project, generation digest and scoring day.

## Correctness

All 9,150 directory rows matched in order and content. The projected inputs serialized
to 10,904,467 bytes. The full directory response was 898,880 bytes. Counts matched
for age 25 to 48 plus Female (1,515), profession containing teacher (315) and Bilim
map center at radii 0.1, 1 and 5 km (0, 7,349 and 9,150). Of the profiles, 9,082
had at least one social relationship. Exact equality was checked on the full
population results for both Check and Create, including hashes, selected IDs,
order, cohorts, scoring inputs, evidence and weights.

| Community library issue | Direct | Relatives | Total | After Join |
| --- | ---: | ---: | ---: | ---: |
| Bilim | 41 | 168 | 209 | 210 |
| Andim | 1,013 | 3,572 | 4,585 | 4,586 |

For each issue, a synthetic approved task supplied a reviewed Contribution score
of 4 for the test member. Both paths returned identical snapshots and final scores.
The publication planner and actual Join transaction ran separately on each path.
After Join, all R/E/C scores and voting weights matched. Replaying Join added no
duplicate. A changed skill or relationship generation and a changed scoring day
blocked stale drafts. An incorrect generation digest failed on reload. Concurrent
refresh shared a single scan. This establishes equivalence on these scenarios,
not every future issue, membership or data generation.

## Document operations

[Command measurement](../../scripts/stage3/workload.js) uses the same integrated sandbox
handlers in both runs. It counts documents returned by SDK reads, at least one for an
empty query, and attempted writes and deletes. The candidate substitutes only the
directory and MR1 eligible-profile queries. It reads the generation pointer on each
operation, including inside the Create transaction. Join, leases, review and Values
lookups use the ordinary emulator path. Both final membership and weight maps are
compared. The baseline runs first. A punctuation-only title change avoids duplicates
and retains exactly the same scoring terms.

| Command group | Current reads | Candidate reads | Writes on each path |
| --- | ---: | ---: | ---: |
| Cold generation, directory and availability | 9,151 | 9,152 | 0 |
| Three adoptions and releases | 15 | 15 | 6 |
| Bilim Check | 9,568 | 421 | 1 |
| Bilim Create | 9,567 | 420 | 219 |
| Bilim Join | 638 | 638 | 217 |
| Andim Check | 13,945 | 4,798 | 1 |
| Andim Create | 13,944 | 4,797 | 4,595 |
| Andim Join | 13,766 | 13,766 | 4,593 |
| **Total** | **70,594** | **34,007** | **9,632** |

Both runs also used six deletes. The second run saw two more titles in each of
four scans (200 then 201 titles versus 198 then 199). At equal title counts the
candidate would use 33,999 reads. The observed reduction was **51.8%**. The
population portion alone fell from 45,750 to 9,155 reads including the five pointer
reads. The 9,151 generation and pointer reads happen before the candidate's first
profiles command. The availability query adds one.

The 50,000 daily read allowance would leave 15,993 reads for other traffic. The
proposed 40,000-read operational ceiling leaves **5,993**. Another Andim-sized Join
would use roughly 13,769 reads and 4,594 writes, leaving about 2,224 reads under
the nominal allowance even before adoption and session costs. A second cold instance
also needs another 9,150 reads. Defer such work rather than publishing a partial
public. Do not exclude zero-relevance joiners or change ISR weights to save reads.

This meter excludes preparation, verification probes, generation provisioning,
HTTP authentication and role checks, other browser activity, dashboard refreshes,
index-entry charges, unrelated retries and network costs. Consult the
[pricing rules](https://firebase.google.com/docs/firestore/pricing) and verify the
chosen indexes, traffic and actual billed operations before opening access.

## Reproduce offline

Use a separate empty Firestore emulator pinned to `demo-isr-sandbox`, loopback port
18159, single-project mode and the sandbox deny rules. No Auth, live credentials,
checkpoint, import or export directory. With the functions dependencies on
`NODE_PATH`, run from the feature worktree in this order. Each step requires
the preceding successful result. Start over with a fresh disposable emulator
after a partial publication.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18159'
    python -B scripts/stage3/seed_population.py --backup 'A:/ISR/mvp/dbbackup/d1-20261114-123138'
    if ($?) { node scripts/stage3/population.js }
    if ($?) { node scripts/stage3/workload.js }
    if ($?) { node scripts/stage3/workload.js --projected }

Stop only the temporary emulator after the exercise. No profile records go into
the aggregate report. The serial harness holds one draft generation at a time.
It is unsuitable for concurrent service traffic. Persist the per-draft binding
and implement the [approval gates](D2-external-sandbox-proposal.md) before rollout.

## Status log

2026-12-28. Stage 3B.2 after PR181. Full-roster parity and command measurement
passed. Generated-fixture comparison also passed. Node passed 491 with 7 skipped.
Python passed 439 with 4 skipped. No normal database connection, provider requests,
model tokens, scheduled changes or cloud activation. Values automation stays disabled.
