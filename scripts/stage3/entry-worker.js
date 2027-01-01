'use strict';

// Offline entry point. Only the harness can supply a request port. No HTTP
// listener, cloud SDK or access to the operator side of the authority.
const {parentPort} = require('node:worker_threads');
const {target} = require('./identity-contract');
const {authorized, commands} = require('../stage2/service');
const {encode} = require('../stage2/responses');
const {routes} = require('./build');

const fields = {
  profiles: 'directory search membersOnly votingOnly todoOnly issueTitle gender profession ageMin ageMax geo after',
  session: '', adopt: 'profileId', release: '', renew: '',
  contributionEvidence: 'topicId taskId',
  reviewContribution: 'topicId taskId sourceHash operationId effects operands evidence',
  checkMr1: 'title description context city',
  createMr1: 'title description context city draftId reviewed', joinMr1: 'topicId',
  findIndependent: 'term', joinIndependent: 'topicId operationId',
  saveProfile: 'group source revision operationId values', todo: 'topicId',
  addTask: 'topicId operationId assignee deadline step',
  assignTask: 'topicId operationId taskId revision assignee',
  progressTask: 'topicId operationId taskId revision progress results',
  completeTask: 'topicId operationId taskId revision results',
  reopenTask: 'topicId operationId taskId revision', editTask: 'topicId operationId taskId revision change',
  createFollowUp: 'topicId operationId title description location options',
  propose: 'topicId operationId revision proposal', round: 'topicId',
  support: 'topicId operationId revision confirm', ballot: 'topicId operationId revision choice',
  dashboard: '', detail: 'topicId kind after', post: 'topicId operationId text parentID',
  react: 'topicId operationId messageId type add', watch: 'topicId version',
  moderationAudit: 'filter after', exportAudit: 'filter', previewCorrection: 'id',
  applyCorrection: 'id preview reason operationId', closeThread: 'operationId topicId'
};
const leased = new Set([...commands.participant, ...commands.owner, ...commands.reviewer, 'release', 'renew']);
const deny = {status: 403};
const expired = {status: 401};
const ok = (value = {}) => ({status: 200, value});

async function handle(req, call) {
  const {method, path, headers: h, raw = ''} = req;
  if (req.origin !== target.origin || h.host !== new URL(target.origin).host ||
      Object.keys(h).some(k => /^(forwarded$|x-forwarded-|x-goog-|authorization$)/i.test(k))) return deny;
  if (method === 'GET') {
    if (!routes.includes(path) || (path === '/frame' && !req.frameNavigation)) return deny;
    if (path !== '/frame' && !req.top) return deny;
    if (await call('session')) return {status: 200, asset: true};
    return path === '/' ? {status: 200, shell: true} : deny;
  }
  if (method !== 'POST' || !req.top || h.origin !== target.origin ||
      h['content-type'] !== 'application/json') return deny;
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > 65536) return {status: 413};
  let data;
  try { data = JSON.parse(raw); } catch { return {status: 400}; }
  if (!data || Array.isArray(data) || typeof data !== 'object') return {status: 400};
  const keys = Object.keys(data);
  if (path === '/session/challenge') {
    if (keys.length !== 1 || data.consent !== true) return deny;
    const nonce = await call('begin');
    return nonce ? ok({nonce}) : deny;
  }
  if (path === '/session/login') {
    if (keys.length !== 1 || typeof data.nonce !== 'string') return deny;
    const result = await call('exchange', data.nonce);
    if (!result) return expired;
    return result.pending ? {status: 202, value: {pending: true}} : ok();
  }
  const session = await call('session');
  if (!session) return expired;
  if (path === '/session/context') return keys.length ? deny : ok({csrf: session.csrf, scope: session.scope});
  if (path !== '/reader' || typeof data.command !== 'string') return deny;
  if (h['x-sandbox-csrf'] !== session.csrf) return {...deny, reset: true};
  const command = data.command;
  if (command === 'identify') return keys.length === 1 ? ok({view: session.view, until: session.until}) : deny;
  if (h['x-sandbox-view'] !== session.view) return expired;
  if (command === 'exit') {
    if (keys.length !== 1) return deny;
    return await call('exit') ? ok() : expired;
  }
  if (!Object.hasOwn(fields, command) || !authorized(session, command)) return deny;
  const allowed = ['command', ...fields[command].split(' ').filter(Boolean)];
  if (leased.has(command)) allowed.push('leaseId');
  if (keys.some(k => !allowed.includes(k))) return deny;
  if (command === 'propose' && !data.proposal) return deny;
  if (command === 'createFollowUp' && data.options?.length !== 0) return deny;
  const operation = await call('operation', {data, leased: leased.has(command)});
  if (!operation || operation.status !== 200) return operation || expired;
  return ok(JSON.parse(encode(command, operation.value)));
}

module.exports = {handle};

if (require.main === module) parentPort.on('message', async ({req, port}) => {
  const call = (kind, data) => new Promise(resolve => {
    port.once('message', resolve);
    port.postMessage({kind, data});
  });
  try {
    port.postMessage({result: await handle(req, call)});
  } catch {
    port.postMessage({result: {status: 503}});
  } finally {
    port.close();
  }
});
