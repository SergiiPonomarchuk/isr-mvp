"use strict";

const assert = require("node:assert/strict");
const {randomUUID} = require("node:crypto");
const {initializeApp, deleteApp} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");

const project = "demo-isr-sandbox";
const origin = "http://127.0.0.1:15018";
assert.equal(process.env.GCLOUD_PROJECT, project);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:18089");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:19109");
const app = initializeApp({projectId: project});
const db = getFirestore(app);

async function identity() {
  const response = await fetch(
    "http://127.0.0.1:19109/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo",
    {
      method: "POST",
      headers: {"content-type": "application/json"},
      redirect: "error",
      body: JSON.stringify({
        requestUri: origin, returnSecureToken: true,
        postBody: new URLSearchParams({
          providerId: "google.com",
          id_token: JSON.stringify({
            sub: "stage7-" + randomUUID(), email: "fixture@example.invalid",
            email_verified: true, name: "Stage 7 transport fixture"
          })
        }).toString()
      })
    }
  );
  assert.equal(response.status, 200);
  const result = await response.json();
  assert(typeof result.idToken === "string");
  return result.idToken;
}

async function call(data, token, requestOrigin = origin) {
  const headers = {"content-type": "application/json", origin: requestOrigin};
  if (token) headers.authorization = "Bearer " + token;
  const response = await fetch(
    "http://127.0.0.1:15019/" + project + "/us-central1/sandbox",
    {method: "POST", headers, body: JSON.stringify({data}), redirect: "error"}
  );
  const body = await response.json();
  return body.error?.status ?? body.result;
}

async function run() {
  assert.equal((await db.listCollections()).length, 0, "Use a fresh transport emulator.");
  const profile = db.doc("users/7");
  await profile.create({uid: 7, displayName: "Sandbox transport fixture", sandboxEligible: true});
  const token = await identity();
  assert.equal(await call({command: "profiles"}), "UNAUTHENTICATED");
  assert.equal(await call({command: "profiles"}, token, "http://127.0.0.1:15017"), "FAILED_PRECONDITION");
  assert.equal((await call({command: "profiles"}, token)).profiles.length, 1);
  const {leaseId} = await call({command: "adopt", profileId: "7"}, token);
  assert.match(leaseId, /^[0-9a-f-]{36}$/);
  assert.equal((await db.doc("sandboxProfileLeases/7").get()).exists, true);
  assert.deepEqual(await call({command: "release", leaseId: randomUUID()}, token), {released: false});
  assert.equal((await db.doc("sandboxProfileLeases/7").get()).exists, true);
  await call({command: "release", leaseId}, token);
  assert.equal((await db.doc("sandboxProfileLeases/7").get()).exists, false);
  console.log("Firebase Auth + Functions transport verified: exact origin, token, lookup, adoption, stale lease and release");
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => deleteApp(app));
