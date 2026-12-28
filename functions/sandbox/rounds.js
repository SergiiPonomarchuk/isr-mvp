'use strict';

const {createHash} = require('node:crypto');
const lifecycle = require('../lifecycle');
const {createWinningTasks} = require('./task-tree');
const {validateOption, LIMITS} = require('../../prototype/js/options');

const digest = text => createHash('sha256').update(text).digest('hex');
const today = ms => lifecycle.todayIn(undefined, new Date(ms));
const validLabel = label => typeof label === 'string' && label.trim().length && label.length <= 300;

function newRound(sourceId, weights, title, options, now, followUp = null) {
  if (!weights || !Object.values(weights).some(w=>w>0) || Object.entries(weights).some(([id, w]) =>
    !/^[1-9]\d{0,8}$/.test(id) || !Number.isFinite(w) || w < 0)) throw Error('Invalid public weights');
  return {sourceId, weights, members: Object.keys(weights), title, options, followUp, phase: followUp ? 'chat' : 'voting',
    createdAt: new Date(now).toISOString(), ends: followUp ? lifecycle.chatDeadline(null, today(now)) : null,
    ballots: {}, support: {}, revision: 0, result: null};
}

function summarize(round) {
  const {weights, options, phase, support, ballots} = round;
  const outcome = lifecycle.votingOutcome(ballots, weights, options.length);
  const management = lifecycle.managementOutcome({phase, votes: support, isrByUid: weights,
    optionCount: options.length, votingResult: outcome.result});
  return {outcome, management};
}

function transition(round, action, now, deadline = null) {
  const stamp = new Date(now).toISOString();
  if (action === 'start_voting' || action === 'to_voting') {
    round.phase = 'voting';
    round.ends = lifecycle.addDays(today(now), lifecycle.EXTEND_DAYS);
  } else if (action === 'finish_voting' || action === 'to_todo') {
    const {outcome} = summarize(round);
    if (outcome.result !== 'todo') throw Error('Vote cannot be finalized');
    round.result = {winner: outcome.winner, scores: outcome.tally.scores,
      share: outcome.share, counted: outcome.tally.counted.length, at: stamp};
    round.phase = 'approved';
    round.ends = null;
  } else if (action === 'extend') {
    round.ends = deadline.newEnds;
  } else if (action === 'cancel') {
    round.phase = 'inactive';
    round.ends = null;
  } else throw Error('Invalid action');
  round.supportOwners = {};
  round.support = {};
  round.lastTransition = {action, at: stamp, by: deadline ? 'deadline' : 'public'};
}

function view(round, profileId) {
  const {management, outcome} = summarize(round);
  const action = round.phase === 'chat' ? 'start_voting' : 'finish_voting';
  return {title: round.title, phase: round.phase, revision: round.revision, ends: round.ends,
    followUp: round.followUp, options: round.options, result: round.result,
    members: Object.keys(round.weights).length, weight: round.weights[profileId],
    pool: outcome.pool, turnout: outcome.share, counted: outcome.tally.counted.length,
    scores: outcome.tally.scores, selected: round.ballots[profileId] ?? null,
    supporting: round.support[profileId] === action, support: management.share[action] ?? 0,
    blocked: management.blocked[action] ?? null};
}

function rounds({trial, db, audit, clock, requireAdoption, memberTopics, fields, check, matches, ID, UUID}) {
  const collection = db.collection('sandboxRounds');
  const valid = ok => check(ok, 'invalid-argument', 'Invalid issue or ballot request.');
  const deny = ok => check(ok, 'permission-denied', 'This adopted profile cannot perform that action.');

  async function authorize(tx, actor, data) {
    const {binding} = await requireAdoption(tx, actor, data);
    const uid = binding.profileId;
    const topics = await memberTopics(tx, uid);
    const user = await tx.get(db.collection('users').doc(uid));
    deny(user.get('sandboxEligible') === true);
    if (data.command === 'createFollowUp') {
      deny(topics.has(data.topicId));
      const source = await tx.get(db.collection('discussions').doc(data.topicId));
      const weights = source.get('isr_scores');
      deny(source.exists && !source.get('sandboxPreview') && weights?.[uid] > 0);
      return {binding, weights};
    }
    const ref = collection.doc(data.topicId);
    const state = (await tx.get(ref)).data();
    deny(state && topics.has(state.sourceId) && Object.hasOwn(state.weights, uid)
      && state.members.includes(uid) && Number.isFinite(state.weights[uid]) && state.weights[uid] >= 0);
    return {binding, ref, state};
  }

  // Keep labels and their indexes stable for existing ballots and the original
  // sandbox client. Structured details belong to the same round transaction.
  async function proposal(tx, state, uid, input) {
    fields(input, ['title','cost','funding_source','resources','steps']);
    const fits = (s,n) => typeof s === 'string' && s.trim() && s.length <= n;
    valid(fits(input.title,LIMITS.title) && fits(input.cost,LIMITS.cost)
      && fits(input.funding_source,LIMITS.funding_source)
      && Array.isArray(input.resources) && input.resources.length <= LIMITS.resources
      && input.resources.every(r => fits(r,LIMITS.resource))
      && Array.isArray(input.steps) && input.steps.length > 0 && input.steps.length <= 20);
    const checked = validateOption(input);
    valid(checked.ok);
    const ids = new Set([uid]);
    for (const step of input.steps) {
      fields(step, ['step','in_charge_uid']);
      valid(fits(step.step,500) && matches(step.in_charge_uid,/^[1-9][0-9]{0,8}$/));
      deny(Object.hasOwn(state.weights,step.in_charge_uid) && state.weights[step.in_charge_uid] > 0);
      ids.add(step.in_charge_uid);
    }
    const docs = await tx.getAll(...[...ids].map(id=>db.collection('users').doc(id)),
      {fieldMask:['displayName','sandboxEligible']});
    const names = new Map();
    for (const doc of docs) {
      deny(doc.get('sandboxEligible')===true && fits(doc.get('displayName'),200));
      names.set(doc.id,doc.get('displayName'));
    }
    return {...checked.option,author_uid:uid,author_name:names.get(uid),
      description:input.steps.map(step=>({step:step.step.trim(),in_charge_uid:step.in_charge_uid,
        in_charge_name:names.get(step.in_charge_uid)}))};
  }

  async function handle(actor, data) {
    const {command, topicId, operationId, leaseId} = data;
    valid(matches(topicId, ID) && matches(leaseId, UUID));
    const base = ['command', 'topicId', 'leaseId'];
    const creating = command === 'createFollowUp';
    if (command === 'round') {
      fields(data, base);
      return db.runTransaction(async tx => {
        const {binding, state, ref} = await authorize(tx, actor, data);
        const now = clock();
        if (state.followUp && lifecycle.isExpired(state.ends, today(now))) {
          const deadline = lifecycle.deadlineOutcome({phase: state.phase, ends: state.ends,
            optionCount: state.options.length, votes: state.ballots, isrByUid: state.weights}, today(now));
          if (deadline.action) {
            transition(state, deadline.action, now, deadline);
            createWinningTasks(tx,ref,state);
            state.revision++;
            check(binding.expiresAt > clock(), 'failed-precondition', 'The adoption has ended.');
            tx.set(ref, state);
          }
        }
        return view(state, binding.profileId);
      });
    }
    valid(matches(operationId, UUID));
    base.push('operationId');
    if (creating) {
      fields(data, [...base, 'title', 'description', 'location', 'options']);
      valid(validLabel(data.title) && typeof data.description === 'string' && data.description.trim()
        && data.description.length <= 4000 && ['Andim', 'Bilim'].includes(data.location)
        && Array.isArray(data.options) && data.options.length <= 20 && data.options.every(validLabel)
        && new Set(data.options.map(s => s.trim().toLowerCase())).size === data.options.length);
    } else {
      valid(Number.isSafeInteger(data.revision) && data.revision >= 0);
      base.push('revision');
      if (command === 'propose') fields(data, [...base, Object.hasOwn(data,'proposal') ? 'proposal' : 'label']);
      else if (command === 'ballot') fields(data, [...base, 'choice']);
      else {
        valid(command === 'support' && typeof data.confirm === 'boolean');
        fields(data, [...base, 'confirm']);
      }
    }
    const id = digest(actor.uid + '\0' + operationId);
    const hash = digest(JSON.stringify(Object.keys(data).sort().map(k => [k, data[k]])));
    return db.runTransaction(async tx => {
      const {binding, weights, state, ref} = await authorize(tx, actor, data);
      const uid = binding.profileId;
      const receipt = audit.doc(id);
      const previous = (await tx.get(receipt)).data();
      if (previous) {
        check(previous.digest === hash && previous.leaseId === leaseId, 'already-exists', 'Operation already used.');
        return {topicId: previous.topicId};
      }
      const target = creating ? collection.doc('follow-' + id) : ref;
      const now = clock();
      const record = {operationId, digest: hash, accountUid: actor.uid, displayName: actor.name,
        profileId: uid, leaseId, topicId: target.id, targetPath: target.path,
        timestamp: new Date(now).toISOString(), kind: 'round.' + command};
      // Only in the disposable cohort. Confirmation previews do not bind.
      const choice=trial && ['support','ballot'].includes(command)
        ? target.collection('trialAccounts').doc(digest(actor.uid)) : null;
      const chosen=choice ? await tx.get(choice) : null;
      if (chosen?.exists) deny(chosen.get('profileId')===uid);
      if (creating) {
        tx.create(target, newRound(topicId, weights, data.title.trim(), data.options.map(s => s.trim()), now,
          {description: data.description.trim(), location: data.location, author: uid}));
        record.sourceId = topicId;
      } else {
        check(state.revision === data.revision && !lifecycle.isExpired(state.ends, today(now)),
          'aborted', 'This round changed or reached its deadline. Refresh before continuing.');
        deny(['chat', 'voting'].includes(state.phase));
        if (command === 'propose') {
          deny(state.phase === 'chat');
          const details = Object.hasOwn(data,'proposal') ? await proposal(tx,state,uid,data.proposal) : null;
          const label = details ? details.title : data.label;
          valid(validLabel(label) && state.options.length < 20
            && !state.options.some(other => other.toLowerCase() === label.trim().toLowerCase()));
          record.index = state.options.push(label.trim()) - 1;
          if(details) {
            state.proposals ??= {};
            state.proposals[record.index] = details;
          }
        } else {
          deny(state.weights[uid]>0);
          const voting = command === 'ballot';
          const owners = voting ? 'ballotOwners' : 'supportOwners';
          state[owners] ??= {};
          const prior = state[owners][uid];
          if (prior) {
            const owner = (await tx.get(audit.doc(prior))).data();
            deny(owner?.accountUid === actor.uid && owner.topicId === topicId && owner.profileId === uid);
          }
          if (voting) {
            deny(state.phase === 'voting');
            valid(Number.isInteger(data.choice) && data.choice >= 0 && data.choice < state.options.length);
            record.choice = state.ballots[uid] = data.choice;
            state[owners][uid] = id;
          } else {
            const action = state.phase === 'chat' ? 'start_voting' : 'finish_voting';
            const {management} = summarize(state);
            check(state.support[uid] === action || !management.blocked[action], 'failed-precondition', management.blocked[action] || 'Blocked');
            record.action = action;
            record.add = state.support[uid] !== action;
            if (record.add) {
              state.support[uid] = action;
              state[owners][uid] = id;
            } else {
              delete state.support[uid];
              delete state[owners][uid];
            }
            const decision = summarize(state).management;
            if(record.add && state.sourceId===topicId && topicId.startsWith('follow-'))state.joinClosed=true;
            if (decision.action === action) {
              if (!data.confirm) return {confirm: action, share: decision.share[action]};
              transition(state, action, now);
              createWinningTasks(tx,target,state);
            }
          }
        }
        record.revision = ++state.revision;
        tx.set(target, state);
      }
      check(binding.expiresAt > clock(), 'failed-precondition', 'The adoption has ended.');
      if (choice && !chosen.exists) tx.create(choice,{profileId:uid});
      tx.create(receipt, record);
      return {topicId: target.id};
    });
  }

  return {handle, authorize};
}

module.exports = {rounds, newRound, summarize, transition, view};
