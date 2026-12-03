"use strict";

const fs = require("node:fs");
const { codec, network } = require("../contribution-pending-review/guard");
const { hash } = require("../../contribution-source");
const { requireRehearsal: check, INSTANCES } = require("./model");
const PROJECT = "demo-contribution-correction-review";
const HOST = "127.0.0.1:8080";
const SESSION = "correction_review_ui_20261203_02";
const DATABASE = "projects/" + PROJECT + "/databases/(default)";
const PREFIX = DATABASE + "/documents/";
const ROOT = "contribution_correction_trials/" + SESSION + "/";
const CEILINGS = { reads: 8192, writes: 2048, bytes: 8 * 1024 ** 2, commits: 768 };
const CASE_LIMIT = { reads: 1024, writes: 256, bytes: 512 * 1024, commits: 96 };

function guardEnv(env = process.env) {
  check(env.CONTRIBUTION_CORRECTION_REHEARSAL === "1" && env.FIRESTORE_EMULATOR_HOST === HOST &&
    env.GCLOUD_PROJECT === PROJECT, "emulator_required");
}

function keyPath(key) {
  const [collection, id] = key;
  check(Array.isArray(key) && key.length === 2 && typeof id === "string" && /^[-a-zA-Z0-9_]{1,64}$/.test(id), "path_refused");
  const allowed = (collection === "controls" && INSTANCES.includes(id)) ||
    (collection === "steps" && INSTANCES.some(instance => id.startsWith(instance + "_") &&
      /^(?:[1-9]|[12][0-9]|3[0-2])$/.test(id.slice(instance.length + 1)))) || collection === "receipts";
  check(allowed, "path_refused");
  return ROOT + collection + "/" + id;
}

function fullPath(name) {
  check(typeof name === "string" && name.startsWith(PREFIX + ROOT), "rpc_path_refused");
  check(PREFIX + keyPath(name.slice((PREFIX + ROOT).length).split("/")) === name, "rpc_path_refused");
  return name;
}

function charges(method, request, wire) {
  check(request.database === DATABASE && ["beginTransaction", "batchGetDocuments", "commit", "rollback"].includes(method), "rpc_refused");
  const paths = (request.documents ?? []).map(fullPath);
  if (method !== "commit") return { reads: paths.length, writes: 0, bytes: 0, commits: 0, paths };
  check(Array.isArray(request.writes) && request.writes.length <= 16, "wire_writes");
  for (const write of request.writes) {
    check(write.update && Object.keys(write).every(name => ["update", "currentDocument", "updateTransforms"].includes(name)) &&
      write.updateTransforms?.length === 1 && write.updateTransforms[0].fieldPath === "committed_at" &&
      write.updateTransforms[0].setToServerValue === "REQUEST_TIME", "wire_shape");
    paths.push(fullPath(write.update.name));
  }
  const bytes = Math.max(wire.commit.encode(request).finish().length,
    wire.commit.encode({ ...request, transaction: Buffer.alloc(128) }).finish().length);
  check(bytes <= 16384, "wire_bytes");
  return { reads: 0, writes: request.writes.length, bytes, commits: 1, paths };
}

function budget(file, expires) {
  const total = { reads: 0, writes: 0, bytes: 0, commits: 0 };
  const pathSet = new Set();
  let active = null;
  let previous = null;
  const cases = [];
  function begin(id, deadline) {
    check(!cases.some(row => row.id === id) && Date.now() < deadline && deadline <= expires, "case_deadline");
    active = { id, deadline, reads: 0, writes: 0, bytes: 0, commits: 0 };
    cases.push(active);
  }
  function assertTime() {
    check(active && Date.now() < Math.min(active.deadline, expires), "case_deadline");
  }
  function charge(method, metrics) {
    assertTime();
    const next = new Set([...pathSet, ...metrics.paths]);
    for (const key of Object.keys(total)) {
      check(total[key] + metrics[key] <= CEILINGS[key] &&
        (active.id === "human" || active[key] + metrics[key] <= CASE_LIMIT[key]), "rpc_budget");
    }
    check(next.size <= 1536, "path_budget");
    const entry = { case_id: active.id, method, ...metrics, predecessor: previous };
    const digest = hash(entry);
    fs.appendFileSync(file, JSON.stringify({ ...entry, digest }) + "\n", { flush: true });
    previous = digest;
    for (const key of Object.keys(total)) {
      total[key] += metrics[key];
      active[key] += metrics[key];
    }
    for (const path of metrics.paths) pathSet.add(path);
  }
  return { begin, assertTime, charge,
    totals: () => ({ total, cases, paths: pathSet.size, rpc_head: previous }),
    deadline: () => active.deadline };
}

function instrument(db, onRequest) {
  const request = db.request.bind(db);
  const requestStream = db.requestStream.bind(db);
  db.request = (method, value, ...args) => {
    onRequest(method, value);
    return request(method, value, ...args);
  };
  db.requestStream = (method, bidirectional, value, ...args) => {
    onRequest(method, value);
    return requestStream(method, bidirectional, value, ...args);
  };
}

function open(file, expires) {
  guardEnv();
  network();
  const { Firestore, FieldValue } = require("@google-cloud/firestore");
  const db = new Firestore({ projectId: PROJECT, host: HOST, ssl: false });
  const meter = budget(file, expires);
  const wire = codec();
  function guardClient() {
    guardEnv();
    check(db.projectId === PROJECT && db._settings.servicePath === "127.0.0.1" &&
      db._settings.port === 8080 && db._settings.ssl === false, "client_refused");
  }
  guardClient();
  const options = db.createCallOptions.bind(db);
  db.createCallOptions = method => ({ ...options(method, []), retry: null,
    timeout: Math.max(1, Math.min(15000, meter.deadline() - Date.now())) });
  instrument(db, (name, request) => {
    guardClient();
    meter.charge(name, charges(name, request, wire));
  });
  const ref = key => db.doc(keyPath(key));
  function encode(value) {
    return { payload: JSON.stringify(value), payload_hash: hash(value), committed_at: FieldValue.serverTimestamp() };
  }
  function decode(snapshot) {
    if (!snapshot.exists) return null;
    const row = snapshot.data();
    check(Object.keys(row).sort().join() === "committed_at,payload,payload_hash" &&
      row.committed_at && snapshot.updateTime && typeof row.payload === "string", "native_shape");
    const { seconds, nanoseconds } = snapshot.updateTime;
    const requestTime = { seconds: row.committed_at.seconds, nanoseconds: row.committed_at.nanoseconds };
    check(Number.isSafeInteger(requestTime.seconds) && Number.isInteger(requestTime.nanoseconds) &&
      requestTime.nanoseconds >= 0 && requestTime.nanoseconds < 1e9 &&
      (requestTime.seconds < seconds || requestTime.seconds === seconds && requestTime.nanoseconds <= nanoseconds),
    "native_timestamp");
    const value = JSON.parse(row.payload);
    check(hash(value) === row.payload_hash, "native_hash");
    return { time: { seconds, nanoseconds }, request_time: requestTime, value };
  }
  const get = async key => decode(await ref(key).get());
  const getMany = async keys => !keys.length ? [] : (await db.getAll(...keys.map(ref))).map(decode);
  const atomic = callback => db.runTransaction(tx => callback({
    get: async key => decode(await tx.get(ref(key))),
    create: (key, value) => tx.create(ref(key), encode(value)),
    set: (key, value) => tx.set(ref(key), encode(value))
  }), { maxAttempts: 1 });
  return { get, getMany, atomic, meter, close: () => db.terminate() };
}

module.exports = { PROJECT, HOST, SESSION, DATABASE, ROOT, guardEnv, keyPath, charges, instrument, open };