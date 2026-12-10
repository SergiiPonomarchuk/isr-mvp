# Values profile import proposal

2026-12-10, based on main 1145487. Planning and local inspection only. No import authority, production reads, writes, model use or changes to the [deferred scope](Values-optional-metadata-scope.json). This work is independent of the [action draft trial](Contribution-trial-failure-analysis.md).

## Offline inventory

Read 66 values_*.json files and 14 vector_*.json files. Exclude the hidden cache. The 6,771 description rows have 6,336 distinct UIDs, five with multiple distinct standard texts and one record using values_endescription. There are 6,056 distinct vector UIDs, all present in the description ID set. Of the other 280 IDs, six are deferred. Hold the remaining 274 description-only profiles separately.

| Sequential vector check | Remaining |
|---|---:|
| Unique vector UIDs | 6,056 |
| Exclude ten in the frozen list of sixteen | 6,046 |
| Require one distinct exact source text under the same UID matching meta.hash | 6,038 |
| Validate step two schema and direct flattened layout | 3,707 |
| Check numeric ranges and zero shifts for null domains | 3,680 |

These are preliminary counts, not a live change list. Eight lack an unambiguous source match. Of 2,331 structural rejects, 1,716 first fail the domain 10 length/list requirement. The expected width is 27. Observed 1,025 with 28 slots, 663 with 29, 26 with 30, one with 18 and one missing list. Never trim, pad or shift entries. Determine the generating taxonomy order from original source materials before proposing recovery. Another 27 fail the null-domain shift rule. Keep all failures separate and unchanged.

Among 3,680 provisional pairs, 1,244 overall grounding summaries match, 2,025 differ and 411 are missing. Use the [approved mean](X-eligibility-values-reconciliation.md) of the ten validated grounding inputs, including null-valued domains, without rounding. Record differences and retain originals. Never infer missing domain inputs. The compact input pairs total about 23 MiB before Firestore conversion. This is not an index or storage estimate.

## Proposed work after approval

1. Build a dry-run-only local inventory first. Pin exact source files, hashes, UID set and deferred exclusion. Reject duplicate JSON keys, nonfinite numbers, invalid ranges, malformed metadata, incompatible versions and ambiguous matches. Validate item positions before formatting. Reconcile source version and ordering against the existing canonical mapping. Exclude names, prototype fields, generated commentary, cache data and private text from reports. Produce only aggregate counts and a private hash manifest.
2. Use the same users/{uid} fields consumed by issue preview and Join: values_description and values_taxonomy. Keep the existing metadata encoding and exact null semantics. No parallel collection, new user, user overwrite, embedding update or issue recomputation. Compare only target fields and revision timestamps. Skip identical pairs. Fill missing fields only when existing fields agree. Block conflicting or incomplete bindings, including changed narratives. Protect the [224 restored profiles](Values-optional-metadata-recovery.md) and exclude all sixteen deferred IDs before any reads. Verify the 274 description-only records separately and leave them out of the first wave.
3. Test on an isolated emulator or copy with existing, absent, duplicate, conflicting and concurrently edited profiles. Verify interruption, partial batches, lost acknowledgments, safe resumption and conditional rollback. Check public aggregation on a fixed sample before and after, including sparse domains. Report coverage and changed values without regenerating historic public snapshots. Run Node and Python suites.
4. Before any production access verify the database qualifies for the [Firestore free quota](https://firebase.google.com/docs/firestore/quotas), current usage, indexes, projected incremental storage and monthly egress. Account for background jobs, active listeners and triggers. Stop if headroom is unknown or insufficient. A daily reset does not free storage. Use targeted reads only. Budget up to three reads and one update per candidate for normal preflight, fresh check and verification. For 3,680 candidates this is 11,040 reads and 3,680 writes before side effects or recovery. Keep a separate reserve for recovery. Each document operation counts even when batched.
5. After an approved read-only comparison, present exact changes and quota estimates for separate author review. Only the author runs live apply. Start with 25 already-budgeted profiles, verify and pause. Then cap at 1,000 total updates per Pacific quota day including the pilot, lowering the cap for other usage. Use bounded chunks, update-time preconditions and a durable private journal. Never blindly retry uncertain commits. Reconcile before resuming and restore only fields still owned by that run. Stop on quota uncertainty, drift or verification failure. No automatic scheduling.

## Status

- 2026-12-10 - Local triage only. Await author approval of offline implementation. No live operation, deployment or spend.
