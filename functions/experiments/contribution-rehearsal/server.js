"use strict";

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const readline = require("node:readline");
const Store = require("./store");
const HTTP = require("./http");
const Controller = require("./controller");
const Cases = require("./cases");
const Model = require("./model");
const { requireRehearsal: check } = Model;

async function start(directory) {
  Store.guardEnv();
  const root = path.resolve(__dirname, "../../..");
  const lease = JSON.parse(fs.readFileSync(path.join(directory, "lease.json"), "utf8"));
  check(lease.session_id === Store.SESSION && Date.now() < lease.expires_at && /^[a-f0-9]{48}$/.test(lease.grant),
    "lease_refused");
  const store = Store.open(path.join(directory, "rpc-journal.jsonl"), lease.expires_at);
  const controller = Controller.create(store);
  const api = HTTP.apiHandler(controller, store, lease, path.join(directory, "api-journal.jsonl"));
  const apiServer = http.createServer(api.handle);
  const staticServer = http.createServer(HTTP.staticHandler(path.join(root, "prototype"), lease));
  const listen = (server, port) => new Promise((ok, fail) => server.once("error", fail).listen(port, "127.0.0.1", ok));
  for (const server of [apiServer, staticServer]) server.requestTimeout = server.headersTimeout = 10000;
  await listen(apiServer, 5862);
  await listen(staticServer, 5860);

  const respond = value => process.stdout.write(JSON.stringify(value) + "\n");
  function retain(name, frame) {
    const record = { ...frame, rpc: store.meter.totals(), api: api.state() };
    const bytes = Buffer.from(JSON.stringify(record) + "\n");
    check(bytes.length <= 1024 ** 2, "readback_limit");
    fs.writeFileSync(path.join(directory, name), bytes, { flag: "wx", flush: true });
    return { readback: name, bytes: bytes.length };
  }
  let current = 0;
  const input = readline.createInterface({ input: process.stdin });
  let done = false;
  async function close() {
    if (done) return;
    done = true;
    for (const server of [apiServer, staticServer]) { server.closeAllConnections(); server.close(); }
    await store.close();
    input.close();
    process.exit(process.exitCode ?? 0);
  }
  let work = Promise.resolve();
  input.on("line", line => {
    work = work.then(async () => {
      const command = JSON.parse(line);
      check(!api.state().inflight && !done, "active_request");
      if (command.kind === "case") {
        check(command.id === current + 1 && command.id <= 6, "case_sequence");
        current = command.id;
        store.meter.begin("case_" + current, command.deadline);
        const result = await Cases.run(current, controller, store);
        respond(current === 6 ? retain("automatic-readback.json", result) : result);
      } else if (command.kind === "human" && current === 6) {
        current++;
        store.meter.begin("human", command.deadline);
        lease.expires_at = command.deadline;
        lease.human = true;
        respond({ ready: true, url: HTTP.ORIGIN + HTTP.ENTRY, expires_at: lease.expires_at });
      } else if (command.kind === "finish" && current === 7) {
        lease.human = false;
        const frame = await controller.audit();
        const human = frame.instances[2];
        check(human.view.next === null && human.view.previews.corrected?.board.members[0].C === .5,
          "human_workflow_incomplete");
        respond(retain("final-readback.json", frame));
        await close();
      } else throw new Error("command_refused");
    }).catch(async error => {
      respond({ error: error.message });
      process.exitCode = 1;
      await close();
    });
  });
  input.on("close", close);
  setTimeout(close, Math.max(1, lease.expires_at - Date.now()));
  respond({ ready: true, pid: process.pid });
}

if (require.main === module) start(path.resolve(process.argv[2])).catch(error => {
  console.error(error.message);
  process.exit(1);
});