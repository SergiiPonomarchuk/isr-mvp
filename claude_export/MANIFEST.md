# MANIFEST.md: claude_export contents

Generated 2026-10-12 from live Firestore project `project-a3d59130-5adf-4677-9e2` (read-only) plus the files from the earlier session.
SHA-256 is computed over the file bytes. MANIFEST.md itself is not listed.

## Files

| File | Bytes | Rows | Unit | SHA-256 | Provenance |
|---|---:|---:|---|---|---|
| `EMBEDDINGS.md` | 5,147 | 39 | lines | `65a9370d7d8a54d2b00dd33725b0da2f75b2dcc200c755c499c87859e87c12bc` | this session |
| `IMPLEMENTATION_FACTS.md` | 22,927 | 207 | lines | `33f78644216d08a0f96bdbaa9c21a37d731ba5b5103c6611278af9db781e91ef` | this session; corrected 2026-10-12 (commit 60a9c1c, lines 87 and 127) |
| `PLAN.md` | 6,077 | 80 | lines | `ff1f273b06809c1e0441efb4de7a901da433c2e152b0e3348d9e0ddb2986aca1` | earlier session (not regenerated) |
| `SCHEMA.md` | 551,364 | 21,791 | lines | `5eea1cb4a9e2fbb93e046cb1fa9646f5e0df9197c296abd9c3d7fa60c5da0564` | 118 synthetic in-law examples corrected. Original JSONL archive checksums retained. |
| `actions_000.jsonl` | 3,535,833 | 1,188 | JSONL records | `1ba658f7ac4d99bb39976f44dae79db1074fd238536d32afc8a0ff9f18d5f9b9` | this session; live Firestore |
| `discussions_000.jsonl` | 455,363 | 190 | JSONL records | `cd2d86ea7b701aec63c986095a953e24867a79ddb146372df96ca9e1bdf292b0` | earlier session; SUPERSEDED by discussions_full (local db/discussions.json snapshot: 190 threads / 1,503 msgs) |
| `discussions_full_000.jsonl` | 688,830 | 192 | JSONL records | `61a1b4db0ff5214b6cfdc66b2afa278ffc364bed22811ddc7dee2a909c89bb80` | this session; live Firestore discussions + messages subcollection |
| `emb_experience_000.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `a480e86a58609974959721a3c2d843f6fbea72e201e1eeeaaebe095feaab5f71` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_000_ids.json` | 190,354 | 3,413 | id entries | `6af22902b39e283d91febab7f16ecd8ba88bb4e3ac9d5504bb30bf1b440918c2` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_001.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `d3fca293c546d4b7e4bdaf6554436b1834fe6a4a0f7c8ea8fc9f6fb1efc74151` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_001_ids.json` | 190,330 | 3,413 | id entries | `b1320f9ab82530ca1478fbd85b7241d0150a4cc5a4a93c68b13ab7930bfe7655` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_002.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `7c00aa1364563fe55fd1547161bccc46c47efb268cbc738978ffd03db1faaf3c` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_002_ids.json` | 190,308 | 3,413 | id entries | `d7b00c7224127c61f0205aaba7b34b19008490881cfc8e6173e00b0f92e82da8` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_003.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `833bf90c7e84e612c06d4d6a98e5ff2a2e8ba27f4fc61cfb35fa4310d716d493` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_003_ids.json` | 190,386 | 3,413 | id entries | `30973619af54ec5be4407117f1b43fe9ae5eded2b2527e6a31c1ebf28a1745d8` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_004.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `9af3958d8c2bc9b443b6293ecefc4108d0e67a30cb74eb787dbf037e1dc1f335` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_004_ids.json` | 190,026 | 3,413 | id entries | `aee8f43ead98e66fb613c67ddd97f94dc0a77ffa42315d5d885ee689faaa4055` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_005.npy` | 9,769,088 | 3,180 | rows (float32, 3180x768) | `b0521d756b97a0e9d100c97ea19a424c0f4e241d1f05ede0f958159ac946086f` | this session; live user_vectors.experience_vectors (float32) |
| `emb_experience_005_ids.json` | 174,844 | 3,180 | id entries | `0b67fad35b74f88c4eb49839e7532a798ef736a18ea6ed3d80195dac9fc6895c` | this session; live user_vectors.experience_vectors (float32) |
| `emb_profile_000.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `e0527189f2fb3dc15d8d1ce20330894c9cadc988015bd65a280c72af36b279c0` | this session; live user_vectors.profile_vector (float32) |
| `emb_profile_000_ids.json` | 111,865 | 3,413 | id entries | `6c02b59d4f76da10330058b89a02bd0d0a19d1fa4a3ac6fc520a49477f067c2c` | this session; live user_vectors.profile_vector (float32) |
| `emb_profile_001.npy` | 10,484,864 | 3,413 | rows (float32, 3413x768) | `c98a4fcc5ddc41281b6d795b1455fcb8cd6945e738d81e749086e3115c5c8d32` | this session; live user_vectors.profile_vector (float32) |
| `emb_profile_001_ids.json` | 111,873 | 3,413 | id entries | `4b5bae59b69034c8076bcf6cca3554294dbea9bb23540e14e5bebaa1576db8e8` | this session; live user_vectors.profile_vector (float32) |
| `emb_profile_002.npy` | 7,139,456 | 2,324 | rows (float32, 2324x768) | `37690044114df718ce184db573829335334f276d0f825a585673515b0311dc71` | this session; live user_vectors.profile_vector (float32) |
| `emb_profile_002_ids.json` | 75,998 | 2,324 | id entries | `6d30ed976d74caf2273ec07dd1ad59091af30644baf3ca689fbd149aa4ad1359` | this session; live user_vectors.profile_vector (float32) |
| `issues_000.jsonl` | 136,891 | 80 | JSONL records | `85e66ff43ac65e605eb1ec7cfa4283add0ccafce90f236d08fbe064a794204ab` | this session; live Firestore |
| `microcommunities_000.jsonl` | 257,316 | 192 | JSONL records | `c45a14af922a8ee302421075cc95fa978a5eea5da8680c169f15a54792185637` | this session; live Firestore |
| `microcommunity_members_000.jsonl` | 1,518,127 | 3,099 | JSONL records | `aa7ba83d2341ad5e3df64a225bc8d30a5243f0418e4050646bd5176248674844` | this session; live Firestore |
| `profiles_000.jsonl` | 8,389,747 | 1,579 | JSONL records | `296c3e0af5b99a971e9c53f4d6132c95721a9b33665f138686a26c162674b030` | earlier session; source = local db/profiles.json (not live Firestore) |
| `profiles_001.jsonl` | 8,392,090 | 4,412 | JSONL records | `6f21b7bcfeef02ff1972a69870baee4a2341d94e5e058e0acbde658e153e8c3a` | earlier session; source = local db/profiles.json (not live Firestore) |
| `profiles_002.jsonl` | 2,664,905 | 3,160 | JSONL records | `0d9bc4e399228869efd5d9f653b63a243f461320229a05e55593bdf849d7eb42` | earlier session; source = local db/profiles.json (not live Firestore) |
| `values_narratives_000.jsonl` | 1,135,887 | 200 | JSONL records | `51506300715aee77d38a7a9ecd76907db8d7fb80a7950d75c461f5b69ff51e87` | earlier session; 200-sample, seed 42, local db/values1-1025text.json |
| `values_vectors_000.jsonl` | 305,897 | 228 | JSONL records | `c94504bff95c5a9223f147168150feded2e44297aa5f9aa48e7dbb65fdc3346e` | earlier session; source = local db/values-vector.json |

## Row totals (this session)

- issues: 80 (live count 80)
- microcommunities: 192 (live 192)
- microcommunity_members: 3099 (live 3,099)
- actions: 1188 docs (live 1,188). These are 1,080 flat action docs plus 108 per-user docs, each with `records[10]`; the nested 1,080 records are a separate random generation (different action_ids).
- discussions_full: 192 threads (live 192) with 1,694 messages embedded under `messages` (live collection-group count 1,694)
- emb_profile: 9150 vectors (live user_vectors 9,150)
- emb_experience: 20245 vectors (one per skill record)

## Export conventions

- Every record carries `doc_id` (the Firestore document id). Discussion messages carry `msg_doc_id`.
- uid-like fields were coerced to integers: `uid`, `creator_uid`, `submitter_id`, `user_id`, `last_message_sender_uid`, `author_uid`, `in_charge_uid`, and `participants[]`. In Firestore, `participants[]` holds each uid as both string and int, so duplicates appear after coercion. Map keys (e.g. `isr_scores`, `relevance_scores`, `votes`) remain strings, because JSON keys are strings. No non-integer uid values were encountered.
- Removed name fields (PII): `displayName` (3,099 member docs), `last_message_sender_name` (78 issues, 192 discussions), `options[].author_name`, `options[].description[].in_charge_name`, `tasks[].in_charge_name`, `tasks[].comments[].author_name`, `tasks[].subtasks[].in_charge_name`, `tasks[].subtasks[].comments[].author_name`. All other fields are kept verbatim, including Analyzer outputs, scores and `vector_data`.
- Timestamps are ISO-8601 strings. GeoPoints become `{latitude, longitude}`. Firestore Vectors become lists.
- Residual: chat/issue free text contains at-sign mentions of synthetic person names (e.g. "Nathan Lee"). Text was not altered.

## Why the earlier discussions export had 190 threads / 1,503 messages

The earlier exporter (`scratch/export_scripts/step2_population_export.py`) read the local snapshot `db/discussions.json` (mtime 2026-02-01), not Firestore. Live Firestore differs by +2 threads and +191 messages:

1. **2 threads created later in the app** (2026-06-13): `upynfJPHa17to8JYV5bV` ("Chess club") and `qTkvs4PP90KIiOt0o6kF` (animal shelter website), 1 message each (`msg_init`). That accounts for +2 threads and +2 messages.
2. **184 threads contain a duplicated final message**: live has message ids n and n+1 with identical uid, text, timestamp and marks. This accounts for +184 messages. The duplicating script is not in the repo (`seed_db.py` and `scratch/seed_discussions.py` write each message once).
3. **5 messages posted through the app** after the snapshot (2026-05-29 x4 in threads 145, 179 and 182, including two "test" messages; 2026-10-09 x1 in thread 179). That accounts for +5.

Total: 1,503 + 2 + 184 + 5 = 1,694. Also, the local snapshot has `id = 1` on every message, whereas live ids are 1..n, and `marks` differ on 1,477 shared messages (reactions were re-seeded later by `scratch/seed_reactions.py`). Live `message_count` matches the subcollection size for only 8 threads. Use `discussions_full_*`. `discussions_000.jsonl` is retained but superseded.

## Validation

- JSONL parse: 14,520 lines across 11 files; parse errors: 0.
- Size limits (JSONL <= 8 MB, NPY <= 10 MB) and NPY/ids row alignment: profiles_000.jsonl exceeds 8 MB; profiles_001.jsonl exceeds 8 MB.
- Email-address pattern matches across all text files: 0.
- Marker scan (case-insensitive substring counts; MANIFEST.md excluded because it names the terms):
  - `@`: PLAN.md x1, discussions_000.jsonl x103, discussions_full_000.jsonl x177, issues_000.jsonl x12
  - `password`: PLAN.md x2, profiles_000.jsonl x1
  - `apiKey`: PLAN.md x1
  - `private_key`: PLAN.md x1
- Interpretation: every at-sign hit is a chat mention in message text or `last_message_text` (synthetic names or uids), or prose in PLAN.md; there are no email addresses. `password` occurs once in a values narrative (the word "passwords" in prose) and in PLAN.md as the name of a stripped field. `apiKey`/`private_key` occur only in PLAN.md, which lists them as scan terms. **No secrets or credentials are present.**
- Line endings: files with CRLF line endings: SCHEMA.md, discussions_000.jsonl, profiles_000.jsonl, profiles_001.jsonl, profiles_002.jsonl, values_narratives_000.jsonl, values_vectors_000.jsonl. All of these are earlier-session files written in Windows text mode; the exporter measured chunk size before newline translation, which is why `profiles_000/001.jsonl` exceed 8 MiB by about 1 byte per line. `json.loads` handles them fine. They were not regenerated, as instructed. Files from this session use LF.
- Not written, as requested: dry run, QUALITY.md.
