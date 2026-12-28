# Profile integrity after PR183

## Approved work

Audit both defects first. Preserve the detached checkout, historical backups, frozen scores and later edits. Repair active synthetic seeds, readers and writers. Check the profile and skill text hashes before proposing any embedding refresh. No provider, deployment, rules or Values changes.

## Acceptance

- Inspect every post map. A nonblank job other than an explicit non-job marker qualifies, even after empty, malformed or marker rows. A marker alone never qualifies. This applies to the existing binary employment gate and governance heuristic, without adding new demographic criteria. Salary, school placement and work history are insufficient. Keep the source entries.
- Canonicalize only the six in-law kinship types, including legacy case and separators. Keep unrelated text, explicit zero and nonzero ties, order, identifiers and all other fields. Unsupported kinds remain unsupported.
- Verify all 9,150 seed records and current hashes. Retain original archive checksums. Pin the corrected derived projection. Make a second migration pass a no-op and stop on drift. No historical branch or rollback file rewrites. The author granted a one-time exception for exactly the reviewed live migration after Free quota and version checks.
- Use a dedicated feature worktree and test both runtimes. Track the live migration separately.

## Status log

- 2026-12-29. Read-only baseline on merged PR183. 5,204 misspelled labels in 3,336 profiles, mirrored by 21 of 37 packs. 118 schema examples. The gate misclassified 4,134 markers as jobs. No real single-job profile failed with complete inputs. 9,150 live t1 hash maps matched and no embedding change is needed. Redacted audit evidence retained locally. The D1 archive and main sandbox have the same affected profile counts.

## Reproduction and impact

The seed stores status labels in the same array as current jobs. All 9,150 rows have one entry. A length check incorrectly admitted 2,143 child, 584 toddler and 1,407 unemployed entries to employed-only issues. Source roles survive unchanged. A later genuine job now wins over a status or blank row. P1 education repair still targets the first entry per its specification. The t1 occupation line preserves single status rows and includes all genuine roles in multi-job records.

The original seed contains 1,225 sister, 1,201 brother, 716 daughter, 673 son, 692 father and 697 mother links with a misspelled suffix. MR1 previously dropped an affected link when its explicit tie was missing. The canonical fallback is zero. Retain explicit ties. A new Check may change eligibility and the population digest. Do not recompute historical publications or votes.

The 193 local branches and 188 origin refs at audit time shared the same 5,322 errors in two tracked files. Do not rewrite historical tips. The corrected roster and projected users hashes are in D2-sandbox-history-preflight.json. The original archive remains pinned. An existing checkpoint may use its old relation spellings. Verify these semantically while retaining the raw receipt digest. Fresh projections and the new population hash are canonical.

## Recovery and verification

The local timestamped encrypted snapshot contains the original users and user_packs collections. Pass its folder as the only argument to scripts/repair_profile_integrity.py for a Windows offline replay. It verifies both pinned collection digests, membership mirrors, expected counts, repeat normalization and t1 invariance. The two protected files use a sequence of big-endian uint32 length-prefixed Windows DPAPI frames. Decrypt and decompress each frame with zlib for the same framing around binary Firestore Documents. Keep these files outside Git.

The guarded live path compares every affected field and update time before writing. Each group is one atomic batch with a pack and its changed user documents. Changes use update-time preconditions, followed by field read-back. Completed groups are skipped on resume. Stop on a mixed group. To reverse, restore only the affected arrays from the snapshot with fresh preconditions after checking that no subsequent edits would be lost. Never import a historical database over later edits.

## Execution log

- Read-only inventory covered 25,722 live documents across 13 root collections and the messages group. The 9,150 users with profiles matched their packs and all stored t1 digests. The non-profile document was excluded. No persistent status flags needed migration.
- Verified encrypted backups of both complete live collections, 9,188 documents total, and affected synthetic source files. Corrected 15,155 labels across three external generator datasets and 1,795 related prompt files. Left recovery archives and earlier Git tips immutable.
- The full 24,953-document preflight produced the pinned corrected output. No embedding requests, no Values job, no deploy. On 2026-12-29 the owner authorized one guarded live run. Free storage was 523,538,834 bytes. Conservative preflight reserved 38,317 prior reads and allowed 6,714 more, with a four-day upper bound of 183 prior writes and 3,357 new writes.
- Live drift comparison passed. Applied 21 atomic pack groups and verified all 3,357 documents against the expected arrays. 5,204 user links and 5,204 mirrored links corrected. No writes to vectors, status fields, results or other collections. Snapshot replay found no second-pass updates. Production code rollout remains separate.
