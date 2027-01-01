'use strict';

// Intercepted requests only. One shared, volatile broker for two isolated
// entry workers. No listener or application credentials are created.
const assert = require('node:assert/strict');
const {randomUUID: id, createHash} = require('node:crypto');
const {Worker, MessageChannel} = require('node:worker_threads');
const {target, consent, permits} = require('./identity-contract');
const {renderAsset} = require('./interface-access');
const {shell} = require('./access-rehearsal');
const {routes} = require('./build');

const headers = {'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer', 'content-type': 'application/json',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
const json = (status, data = {}, extra) => ({status, body: JSON.stringify(data), headers: {...headers, ...extra}});
const cookie = (scope, value, age) =>
  '__Host-bilim-' + scope + '=' + value + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age;

function originalAssets(manifest, read) {
  assert.equal(manifest.mode, 'trial');
  assert.equal(manifest.origin, 'http://127.0.0.1:15169');
  assert.deepEqual(Object.keys(manifest.assets).sort(), [...routes].sort());
  const assets = new Map();
  for (const path of routes) {
    const asset = manifest.assets[path];
    const bytes = read(asset.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256);
    if (/\.(png|jpg)$/.test(path)) {
      assets.set(path, bytes);
      continue;
    }
    let text = bytes.toString().replaceAll(manifest.origin, target.origin)
      .replaceAll('demo-isr-sandbox', target.project);
    if (path === '/sandbox-mode.js') {
      // The original map and filters remain. There is no browser Firebase config.
      text = text.replace(/  function configFor\([\s\S]*?(?=  function lookup\()/, '')
        .replace('image, configFor, lookup', 'image, lookup');
    }
    assert(!/127\.0\.0\.1|demo-isr-sandbox|configFor|demo-sandbox-no-real-key|FIRESTORE_EMULATOR_HOST/.test(text), path);
    assets.set(path, Buffer.from(text));
  }
  return assets;
}

function entry({assets, application, clock, storage}) {
  const workers = [0, 1].map(() => new Worker(require.resolve('./entry-worker')));
  const connections = new WeakMap();
  // These bindings are injected by the trusted driver, never read from
  // headers or body. A connection represents one browser across its tabs.
  function connect(edge, reference, proof) {
    const key = {};
    connections.set(key, {edge, reference, proof, context: id(), active: null});
    return key;
  }
  async function request(index, connection, req, hooks = {}) {
    const browser = connections.get(connection);
    if (!browser || ![0, 1].includes(index)) return json(403);
    const assertion = browser.edge();
    if (!await application.ingress(assertion)) return json(403);
    const {origin, headers: h} = req;
    const base = {assertion, origin, context: browser.context};
    const initial = browser.active;
    const cookies = String(h.cookie || '').split(/;\s*/);
    let login, principal, credential, setCookie, held;
    const unchanged = () => browser.active === login && login?.until > clock();
    const capabilities = () => ({
      owner: permits(principal.role, 'owner'), reviewer: permits(principal.role, 'reviewer')
    });
    async function current() {
      if (!unchanged()) return false;
      const actor = await application.resolve(credential);
      return !!actor && unchanged() && actor.uid === principal.uid &&
        actor.epoch === principal.epoch && actor.role === principal.role;
    }
    async function call(kind, data) {
      if (kind === 'begin')
        return application.begin({...base, reference: browser.reference, notice: consent});
      if (kind === 'exchange') {
        const token = browser.proof();
        const result = await application.exchange({...base, nonce: data, token});
        if (!result || result.pending) return result;
        const {scope, until, secret} = result;
        if (browser.active !== initial || until <= clock()) {
          await application.exit({...base, scope, secret});
          return null;
        }
        // A previous cookie can arrive late. Only this scope can resolve.
        browser.active = {scope, csrf: id(), view: id(), until};
        setCookie = cookie(scope, secret, Math.ceil((until - clock()) / 1000));
        return {ok: true};
      }
      if (kind === 'session') {
        if (!initial || browser.active !== initial) return null;
        login = initial;
        const prefix = '__Host-bilim-' + login.scope + '=';
        const supplied = cookies.filter(part => part.startsWith(prefix));
        if (supplied.length !== 1) return null;
        credential = {...base, scope: login.scope, secret: supplied[0].slice(prefix.length)};
        principal = await application.resolve(credential);
        if (!principal || !unchanged()) return null;
        return {...login, ...capabilities()};
      }
      if (kind === 'exit') {
        if (!unchanged() || !await application.exit(credential)) return false;
        if (browser.active === login) browser.active = null;
        setCookie = cookie(login.scope, '', 0);
        // Invalidate first, even when the matching lease cannot be released.
        try { storage.exit(principal, login.binding); }
        catch { /* The mock lease still expires independently of the session. */ }
        return true;
      }
      if (kind !== 'operation') return null;
      const {data: input, leased} = data;
      await hooks.beforeCommit?.();
      if (!await current()) return null;
      if (leased && !storage.owns(principal, input.leaseId)) return {status: 401};
      const reply = storage.run(principal, input, capabilities(), index);
      if (reply.status === 200) {
        if (input.command === 'adopt') login.binding = reply.value.leaseId;
        if (input.command === 'session') login.binding = reply.value.adoption?.leaseId;
        if (leased && input.command !== 'release') held = input.leaseId;
        if (input.command === 'adopt' || input.command === 'session') held = login.binding;
      }
      return reply;
    }
    async function finish(result) {
      if (principal && !setCookie && result.status === 200) {
        await hooks.beforeDisclosure?.();
        if (!await current() || (held && !storage.owns(principal, held))) return json(401);
      }
      if (result.asset || result.shell) {
        const body = result.shell ? shell : assets.get(req.path);
        // A shell following expiry or withdrawal must clear only the scope
        // that arrived on this request. A fresh login may already exist.
        const expired = result.shell && login && !principal &&
          cookies.some(part => part.startsWith('__Host-bilim-' + login.scope + '='));
        const policy = expired ? {...headers, 'set-cookie': cookie(login.scope, '', 0)} : headers;
        return renderAsset(assets, target.origin, req, {status: 200, headers: policy, body});
      }
      const extra = {};
      if (setCookie && result.status === 200) extra['set-cookie'] = setCookie;
      if (result.reset) extra['x-sandbox-reset'] = '1';
      return json(result.status, result.value, extra);
    }
    const {port1, port2} = new MessageChannel();
    return new Promise(resolve => {
      const done = response => { port1.close(); resolve(response); };
      port1.on('message', async ({kind, data, result}) => {
        try {
          if (result) done(await finish(result));
          else port1.postMessage(await call(kind, data));
        } catch { done(json(503)); }
      });
      // Keep the bearer and both account identifiers out of the worker.
      const {cookie: ignored, ...publicHeaders} = h;
      const {path, method, raw, top, frameNavigation} = req;
      const request = {path, method, raw, top, frameNavigation, origin, headers: publicHeaders};
      workers[index].postMessage({req: request, port: port2}, [port2]);
    });
  }
  return {connect, request, close: () => Promise.all(workers.map(worker => worker.terminate()))};
}

module.exports = {entry, originalAssets};
