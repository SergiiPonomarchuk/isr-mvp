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

## Authorized create-only rehearsal

The author approved one create-only rehearsal after PR145, with full read-back of 24,953 documents. Use a fresh disposable instance that starts Firestore alone under `demo-isr-sandbox` on `127.0.0.1:8089`. Run from a separate temporary directory so emulator logs and working files stay outside both the project checkout and the private source archive. Do not supply an import/export directory from either application mode. Keep the standard sandbox-emulator rules which deny direct client access.

The [rehearsal command](../../scripts/rehearse_d2_sandbox_history.py) requires the exact project and host in both its arguments and the emulator environment. It inspects the target for existing root collections and stops before source processing if the target is occupied. It validates every sanitized document against the pinned projection before the first write. A second streaming pass verifies each document digest before batching, and verifies all source hashes again at completion. The binary Firestore writer uses an existence-false precondition on every write. A batch is only counted after all of its exact document names and typed value digests return from the sandbox in a read-back. No retry overwrites a document.

Use these arguments for the command inside the dedicated emulator lifetime. The report path is new and stores aggregate evidence only.

    $env:GCLOUD_PROJECT = 'demo-isr-sandbox'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8089'
    python -B scripts/rehearse_d2_sandbox_history.py --backup 'A:/ISR/mvp/dbbackup/d1-20261114-123138' --project demo-isr-sandbox --firestore-host 127.0.0.1:8089 --report sandbox-history-receipt.json

If any step stops, the partially populated sandbox is evidence of that attempt and is ineligible for a create-only restart. Startup verifies the next instance is empty. Normal-mode data and credentials are outside the rehearsal. This is a disposable verification run and does not create a deployed or automatically populated sandbox.

## Rehearsal result

- 2026-12-14. [PR145](https://github.com/SergiiPonomarchuk/isr-mvp/pull/145) merged. The fresh sandbox emulator created and read back all **24,953** documents in **543** batches, including the 9,150 profiles and 9,150 profile vector documents. Every typed read-back digest matched. The [aggregate receipt](D2-sandbox-history-rehearsal.json) matches the pinned preflight collection by collection. The normal project was outside the connection path. All rehearsal ports closed.
- Verification covered six focused sandbox tests. The full Python suite ran 418 tests with four skips. The local Node suite reported 469 passing, seven skipped and six known E1 checkpoint failures.
