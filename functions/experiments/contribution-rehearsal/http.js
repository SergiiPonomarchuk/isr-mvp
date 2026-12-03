"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { timingSafeEqual } = require("node:crypto");
const Model = require("./model");
const Store = require("./store");
const { fields } = require("../../contribution-review-card");
const { hash } = require("../../contribution-source");
const { requireRehearsal: check } = Model;
const ORIGIN = "http://127.0.0.1:5860";
const API = "http://127.0.0.1:5862";
const FLAG = "correction_review_fixture";
const ENTRY = "/main.html?emulator=1&" + FLAG + "=1";
const ASSETS = new Map([["/styles.css", "text/css"], ["/isr-logo.png", "image/png"],
  ...["main", "relevance", "values", "modals", "options", "isr", "lifecycle", "esc-order", "correction-review-fixture"]
    .map(name => ["/js/" + name + ".js", "text/javascript"])]);

function asset(root, rawUrl) {
  const url = new URL(rawUrl, ORIGIN);
  check(url.origin === ORIGIN && !url.hash, "asset_refused");
  if (url.pathname === "/main.html") {
    check([...url.searchParams.keys()].length === 2 &&
      url.searchParams.get("emulator") === "1" && url.searchParams.get(FLAG) === "1", "fixture_mode");
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8")
      .replace(/<script>\(function\(w,d,s,l,i\)[\s\S]*?<\/script>/, "")
      .replace(/<noscript>[\s\S]*?<\/noscript>/gi, "")
      .replace(/<script\b[^>]*src="https?:\/\/[^"]+"[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<link\b[^>]*href="https?:\/\/[^"]+"[^>]*>/gi, "")
      .replace('<script src="firebase-config.js"></script>', '<script src="js/correction-review-fixture.js"></script>')
      .replace('<script src="js/publication-fixture.js"></script>', "");
    check(html.includes('src="js/correction-review-fixture.js"') && !html.includes('src="firebase-config.js"'),
      "asset_bootstrap");
    return { type: "text/html", bytes: Buffer.from(html) };
  }
  check(!url.search && ASSETS.has(url.pathname), "asset_refused");
  return { type: ASSETS.get(url.pathname), bytes: fs.readFileSync(path.join(root, url.pathname.slice(1))) };
}

function staticHandler(root, lease) {
  return (req, res) => {
    try {
      check(req.method === "GET" && req.headers.host === "127.0.0.1:5860" && Date.now() < lease.expires_at, "asset_refused");
      const response = asset(root, req.url);
      res.writeHead(200, { "Content-Type": response.type + (response.type === "image/png" ? "" : "; charset=utf-8"),
        "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; " +
          "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src " + API +
          "; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" });
      res.end(response.bytes);
    } catch {
      res.writeHead(404);
      res.end("Rehearsal page unavailable.");
    }
  };
}

function equalGrant(supplied, expected) {
  return typeof supplied === "string" && supplied.length === expected.length &&
    Buffer.byteLength(supplied) === Buffer.byteLength(expected) &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
}

function apiHandler(controller, store, lease, file) {
  let calls = 0;
  let mutations = 0;
  let previous = null;
  let inflight = false;
  function log(route, status) {
    const entry = { at: Date.now(), route, status, calls, mutations, predecessor: previous };
    const digest = hash(entry);
    fs.appendFileSync(file, JSON.stringify({ ...entry, digest }) + "\n", { flush: true });
    previous = digest;
  }
  const handle = async (req, res) => {
    let route = "refused";
    let status = "refused";
    let owns = false;
    const send = (code, value) => {
      const body = JSON.stringify(value);
      check(Buffer.byteLength(body) <= 64 * 1024, "response_limit");
      res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": ORIGIN, "Vary": "Origin" });
      res.end(body);
    };
    try {
      check(calls < 1536, "api_budget");
      calls++;
      check(req.headers.host === "127.0.0.1:5862" && req.headers.origin === ORIGIN &&
        Date.now() < lease.expires_at && lease.human === true, "origin_or_lease_refused");
      store.meter.assertTime();
      route = req.url;
      if (req.method === "OPTIONS" && ["/view", "/step"].includes(route)) {
        status = "preflight";
        res.writeHead(204, { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type, X-ISR-Session", "Vary": "Origin" });
        res.end();
        return;
      }
      if (req.method === "GET" && route === "/meta") {
        status = "meta";
        send(200, { version: Model.VERSION, session_id: Store.SESSION, project: Store.PROJECT,
          firestore_host: Store.HOST, expires_at: lease.expires_at, grant: lease.grant });
        return;
      }
      check(req.method === "POST" && ["/view", "/step"].includes(route) &&
        equalGrant(req.headers["x-isr-session"], lease.grant), "grant_refused");
      check(!inflight, "request_in_progress");
      inflight = owns = true;
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        check(size <= 16384, "request_limit");
        chunks.push(chunk);
      }
      const request = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
      check(request.instance_id === "human_main", "instance_refused");
      if (route === "/view") {
        fields(request, ["instance_id", "actor_uid"]);
        const view = await controller.view(request.instance_id, request.actor_uid);
        status = "view";
        send(200, view);
      } else {
        check(mutations < 128, "mutation_budget");
        mutations++;
        const receipt = await controller.mutate(request);
        status = "receipt";
        send(200, receipt);
      }
    } catch (error) {
      if (!res.headersSent) send(409, { error: /^[a-z_0-9]+$/.test(error.message) ? error.message : "request_refused" });
    } finally {
      if (/^\/(meta|step|view)$/.test(route) || route === "refused") log(route, status);
      if (owns) inflight = false;
    }
  };
  return { handle, state: () => ({ calls, mutations, api_head: previous, inflight }) };
}

module.exports = { ORIGIN, API, ENTRY, asset, staticHandler, apiHandler };