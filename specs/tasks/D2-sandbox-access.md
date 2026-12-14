# D2 sandbox access and mode isolation

**14 December 2026.** The [operating modes](../../docs/ISR-MVP-Operating-Modes.md) are an author decision. The implementation plan below is for approval. It covers sandbox configuration, attribution and access. The future normal deployment remains a separate increment.

## 1. Current code and why it needs to change

- The browser initializes the default Firebase app in `prototype/js/main.js` using `prototype/firebase-config.js`. Historical local fixture modes have dedicated project guards. The regular UI still treats the selected profile from browser session storage as an identity hint without server-verified adoption.
- The existing `firestore.rules` on main permit direct prototype access to most collections. That configuration cannot enforce exclusive adoption or protect real names. Google sign-in alone does not close the direct-write path.
- The map uses Leaflet with OpenStreetMap tiles. The browser also has an external Nominatim lookup. A sandbox map must choose the image and a fictional place catalog explicitly. The current OpenStreetMap setup and the U8 test continue to describe the legacy prototype.
- The cloud Functions entry point initializes the Admin SDK. Sandbox configuration must verify that the configured project matches the authorized Auth and Firestore project before using privileged credentials.
- `image/bilim.jpg` was not found in the current tracked tree or the checked project folders. Use an in-memory test image for local mapping tests until the approved asset is available. Confirm image coordinates against seed landmarks before showing seeded markers.

## 2. Proposed implementation choices

- Use distinct Firebase projects for normal and sandbox, with isolated Auth, Firestore, Functions routing and cache namespaces. Select mode through a trusted deployment configuration before Firebase initialization. Use explicit demo project IDs for emulator tests. Keep application domain logic shared.
- Bind each adoption to the authenticated account and the synthetic profile in a Firestore transaction. A unique per-profile lease and a per-account binding prevent simultaneous adoption and accidental multi-profile writes. Use explicit release on sign-out or profile change and a renewable 30-minute lease for abandoned sessions. All mutations verify the current server-side lease and its ownership inside their write transaction, including writes retried after a lease changes.
- Keep ordinary participant records and screens under the synthetic identity. Store the authenticated account identifier and display-name snapshot in restricted audit records. Capture operation ID, synthetic profile, affected records, server timestamp and the mutation needed for review. The app does not store Google tokens or email in the activity data. An authenticated account without a verified display name cannot adopt until the name requirement is satisfied.
- Give the owner a moderator-only filtered preview by account, display name, profile, and date. Remove visitor-created content through authorized, recorded moderation. For edits, votes or records with later dependants, use an explicit correction or rebuild that preserves other participants' valid work and historic frozen outcomes. Arbitrary reversal of an old action must never roll back another visitor's later change.
- Render Bilim with the supplied image and a calibrated location adapter over the existing seeded coordinates, preserving current relevance and distance inputs. Keep Andim identifiable outside that image. Block external map and place-search requests in sandbox. The future normal design uses the Google Maps JavaScript API when configured for real geography.

## 3. First code increment for approval

1. Add a fail-closed sandbox configuration and separate Auth/Firestore emulator target. Keep deployment configuration for normal disabled. Inventory every current client write and map it to an authorized server operation before allowing public sandbox access.
2. Implement server-backed authenticate, adopt, renew and release with the normal app reading the authorized profile. Exercise Google identity with a synthetic provider identity in the emulator. Preserve the existing historic fixture entry points.
3. Convert one representative mutable flow end to end, preferably a message. Persist its activity and restricted attribution atomically. Verify account A and B racing for a profile, rejection of a write after release or expiry, rejection of forged names and profile IDs, and owner-only visibility of audit metadata.
4. Wire the sandbox image renderer and fictional lookup when the actual asset and anchors are available. Verify that sandbox requests no outside map tiles or place search results, that Bilim placements match the reference image, and that Andim has no on-image marker. Until then an in-memory test image may exercise the adapter.
5. Extend the server write and moderation contracts to the remaining issue, vote, profile, task, reaction and assessment paths in separately reviewed increments. Keep live sandbox sharing gated on a tested private audit collection and authenticated access for every write route.

The repository currently prohibits Firestore rules changes. Sandbox-only rules for an isolated emulator configuration are needed to verify client-write refusal, and later a separately authorized sandbox rules package is required for public access. The active prototype rules, production Firestore, deployment and credentials are outside this first increment. The Google sign-in configuration in the dedicated sandbox project is an owner-controlled release step.

## 4. Acceptance

- Two emulator projects with the same profile ID resolve to their own database only. A wrong configuration, origin or Auth identity fails closed.
- Two distinct Google test identities competing for one profile produce exactly one active adoption. Lease expiry and release both allow a subsequent holder and reject stale writes.
- A representative write and its protected attribution commit together. The legacy synthetic actor stays visible to ordinary participants. Audit lookup and removal authorization are exercised separately.
- The sandbox uses the Bilim image and its fictional place data. Andim is outside the image. Existing seeded coordinates and shared participation calculations remain stable.
- No credential material is copied into code or fixtures. No asset is substituted for the author's Bilim map. No live authentication, data migration, rules deployment or Firestore write is part of approval for this offline increment.

References for implementation include [Firebase project configuration](https://firebase.google.com/docs/projects/multiprojects), [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) and [atomic Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions).

## Status

- 2026-12-14. Captured the author decision, audited the existing boundaries and prepared the first increment for review. Code implementation awaits plan approval under the repo's specification-first workflow. The Bilim image must be supplied or located before its real map is integrated.
