# D2 synthetic sandbox history import

The author requested preparation of a history import after PR144. Normal mode starts empty in its own deployment. The first destination is the existing isolated loopback sandbox emulator on `127.0.0.1:8089`, using Firebase project `demo-isr-sandbox` and its default Firestore database. The plan does not admit any live database, normal project, existing preview database, or non-loopback target.

## Source and selection

Use the finalized private D1 archive dated 2026-11-14 and the 9,150 numeric profile IDs in `db/profiles.json` on main. The archive has 9,151 user records and 9,150 vectors. Select exactly the original roster. The one extra record has no matching vector and is outside the approved roster. Check all primary history links to confirm that leaving it out does not drop the actor of any regular history record.

Keep user IDs, profile vectors, actions, discussions and nested messages, issues and their vectors, ad-hoc publics, and membership. Preserve historical phases, scores, votes and results as recorded in their selected documents. Exclude the prior system's analyzer logs, issue drafts and geocode cache. Rebuild user packs later from sanitized sandbox profiles if a sandbox reader needs them. Prepare import projections without credential-like fields. Never copy Auth records or attribute seeded history to a Google account.

Use scalar and nested values from the archive with their types intact. Resolve document references against the isolated destination only. Add `sandboxEligible: true` only to the selected profiles. The general corpus does not acquire the emulator's `sandboxPreview` write flag. A later approved functional rehearsal selects a specific discussion and write scope.

## Preparation and future write gate

1. Validate the archive manifest, input file counts and roster in memory. Hash the exact source files, validate selected history paths and joins, produce per-collection counts and record every historical gap. Emit only aggregate evidence. The preflight provides no write mode or cloud client.
2. Review the pinned count manifest and source exclusions. The D1 archive is a dated snapshot. More recent sandbox history would require its own offline backup and preflight.
3. In a separately approved import implementation, reuse the binary typed recovery path. Require the exact localhost host, demo project, and an empty default database under the sandbox rules. Use create-only batches, refuse an occupied target, and read back all paths and typed data. Reject references to another project. Prove the same profile ID in a second project remains distinct and untouched.
4. Keep all seeded content private to the sandbox service surface. Hold broader sandbox access until the authorized wrappers and audit boundaries are available. Review known source gaps separately. Rehearse on an expendable sandbox instance before author-controlled release.

## Status

- 2026-12-14. Prepared an offline source inventory and exact target plan. The private archive remains in place.

## Dry-run results

The [aggregate manifest](D2-sandbox-history-preflight.json) pins the private source and the sanitized projection. The run scanned all **25,000** source documents and selected **24,953**. The archive finished on 14 November 2026 at 12:38 Kyiv time.

| Selected data | Documents |
|---|---:|
| Synthetic roster profiles | 9,150 |
| Profile vector documents | 9,150 |
| Social relationships | 53,412 within the profile documents |
| Actions | 1,188 |
| Discussions and nested messages | 194 and 1,696 |
| Issues and issue vectors | 82 and 4 |
| Ad-hoc publics and membership rows | 194 and 3,295 |

All 9,150 roster IDs matched an archive profile and a vector document. The projected data drops 9,150 legacy email fields and 47 whole documents. The whole-document exclusions are one off-roster user, 37 derived packs and nine operational records. No Auth records or visitor audit records are imported from this source.

The archive has 112 discussion-only topics. Of the actions, 618 link to discussion-only topics and 108 have no topic ID. Those shapes are retained. The preflight checked primary actor IDs, social links, message parents, voters, membership publics, issue vectors and typed document references. It left earlier votes, task fields and historical outcomes as archive data.

From the repository root, repeat the same offline check without starting an emulator.

    python -B scripts/prepare_d2_sandbox_history.py --backup 'A:/ISR/mvp/dbbackup/d1-20261114-123138' --project demo-isr-sandbox --firestore-host 127.0.0.1:8089

Compare the aggregate output to the committed report. The normal project, preview port and non-loopback host all fail before scanning. The command opens no target database and produces no import payload files.

- 2026-12-14. Full dry run passed. No database writes. The exact dated source and isolated target are ready for implementation of the create-only import and read-back rehearsal.
