'use strict';

const {createHash, randomUUID} = require('node:crypto');
const {FieldPath, FieldValue} = require('firebase-admin/firestore');
const {HttpsError} = require('firebase-functions/v2/https');
const {filters, profileIndex} = require('./profile-filter');
const {todo, commands: taskCommands} = require('./todo');
const {rounds} = require('./rounds');
const {redactTask} = require('./task-tree');
const {participation, activeChat} = require('./participation');
const lifecycle = require('../lifecycle');
const {phaseOf} = lifecycle;
const {messageData, messagePreview} = require('../../prototype/js/discussion-message');

const {PROJECT}=require('./join-cutoff');
const ORIGIN = 'http://127.0.0.1:5018';
const LEASE_MS = 30 * 60 * 1000;
const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const PROFILE = /^[1-9][0-9]{0,8}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

function check(ok, code, message) {
  if (!ok) throw new HttpsError(code, message);
}

function fields(value, required, optional = []) {
  check(value && typeof value === 'object' && !Array.isArray(value)
    && required.every(key => Object.hasOwn(value, key))
    && Object.keys(value).every(key => required.includes(key) || optional.includes(key)),
  'invalid-argument', 'Unexpected request fields.');
}

function matches(value, pattern) {
  return typeof value === 'string' && pattern.test(value);
}

function emulatedTarget(env) {
  return env.FUNCTIONS_EMULATOR === 'true' && env.GCLOUD_PROJECT === PROJECT
    && env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:8089'
    && env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9109';
}

function actorFrom(auth) {
  const token = auth?.token;
  check(matches(auth?.uid, ID) && token?.aud === PROJECT
    && token.iss === 'https://securetoken.google.com/' + PROJECT
    && token.firebase?.sign_in_provider === 'google.com',
  'unauthenticated', 'Sign in with a sandbox Google test account.');
  const name = typeof token.name === 'string' ? token.name.trim() : '';
  check(name && name.length <= 200, 'failed-precondition', 'A Google display name is required.');
  return {uid: auth.uid, name, moderator: token.sandboxModerator === true, accountOwner: token.sandboxAccountOwner === true};
}

function active(binding, lease, uid, now, requestedLease) {
  return binding && lease && lease.uid === uid && lease.leaseId === binding.leaseId
    && (requestedLease === undefined || binding.leaseId === requestedLease)
    && binding.expiresAt > now && lease.expiresAt === binding.expiresAt;
}

function sameLease(binding, lease, uid, requestedLease) {
  return binding && lease && lease.uid === uid && lease.leaseId === requestedLease
    && binding.leaseId === requestedLease;
}

function makeSandbox(db, clock = Date.now, previewReaders = null, trial = null) {
  const dispatch = sandboxCommands(db, clock, previewReaders, trial);
  return async (auth, data) => dispatch(actorFrom(auth), data);
}

// Internal business operations. Each entry must authenticate and authorize
// its own actor before calling this layer. Never accept one from request JSON.
function sandboxCommands(db, clock, previewReaders, trial) {
  const users = db.collection('users');
  const bindings = db.collection('sandboxAdoptions');
  const leases = db.collection('sandboxProfileLeases');
  const audit = db.collection('sandboxActivity');
  const discussions = db.collection('discussions');

  async function getAdoption(tx, uid) {
    const binding = (await tx.get(bindings.doc(uid))).data();
    const lease = binding && (await tx.get(leases.doc(binding.profileId))).data();
    return {binding, lease};
  }

  async function adopt(actor, profileId) {
    const leaseId = randomUUID();
    return db.runTransaction(async tx => {
      const {binding, lease} = await getAdoption(tx, actor.uid);
      const profile = (await tx.get(users.doc(profileId))).data();
      const selected = (await tx.get(leases.doc(profileId))).data();
      const now = clock();
      check(profile?.sandboxEligible === true && typeof profile.displayName === 'string',
        'not-found', 'That sandbox profile is unavailable.');
      if (active(binding, lease, actor.uid, now)) {
        check(binding.profileId === profileId, 'failed-precondition', 'Release your current profile first.');
        return {...binding, displayName: profile.displayName};
      }
      check(!selected || selected.expiresAt <= now, 'already-exists', 'Another visitor has adopted this profile.');
      const next = {profileId, leaseId, expiresAt: now + LEASE_MS};
      tx.set(bindings.doc(actor.uid), next);
      tx.set(leases.doc(profileId), {...next, uid: actor.uid});
      return {...next, displayName: profile.displayName};
    });
  }

  async function changeLease(actor, command, leaseId) {
    return db.runTransaction(async tx => {
      const {binding, lease} = await getAdoption(tx, actor.uid);
      if (command === 'release') {
        if (!sameLease(binding, lease, actor.uid, leaseId)) return {released: false};
        tx.delete(bindings.doc(actor.uid));
        tx.delete(leases.doc(binding.profileId));
        return {released: true};
      }
      const now = clock();
      check(active(binding, lease, actor.uid, now, leaseId), 'failed-precondition', 'The adoption has ended.');
      const next = {...binding, expiresAt: now + LEASE_MS};
      tx.update(bindings.doc(actor.uid), {expiresAt: next.expiresAt});
      tx.update(leases.doc(binding.profileId), {expiresAt: next.expiresAt});
      return next;
    });
  }

  async function requireAdoption(tx, actor, data) {
    const {binding, lease} = await getAdoption(tx, actor.uid);
    check(active(binding, lease, actor.uid, clock(), data.leaseId),
      'failed-precondition', 'Adopt a profile before viewing history.');
    return {binding, lease};
  }

  function memberships(profileId) {
    return db.collection('microcommunity_members')
      .where('user_id', 'in', [profileId, Number(profileId)]);
  }

  // Seeded topics use the public's issue_id, including discussion-only topics.
  async function membershipSnapshot(tx, profileId, full = false) {
    const query = memberships(profileId);
    const rows = await tx.get(full ? query : query.select('microcommunity_id'));
    const ids = new Set(rows.docs.map(row => String(row.get('microcommunity_id'))));
    const refs = [...ids].filter(id => matches(id, ID)).map(id => db.collection('microcommunities').doc(id));
    const publics = refs.length ? await tx.getAll(...refs) : [];
    const topics = new Set();
    for (const doc of publics) {
      const id = String(doc.get('issue_id') ?? '');
      if (doc.exists && String(doc.get('microcommunity_id')) === doc.id && matches(id, ID)) topics.add(id);
    }
    return {topics, rows, publics};
  }

  async function memberTopics(tx, profileId) {
    return (await membershipSnapshot(tx, profileId)).topics;
  }

  const decisions = rounds({trial, db, audit, clock, requireAdoption, memberTopics, fields, check, matches, ID, UUID});

  const tasks = todo({db, authorize: decisions.authorize, audit, clock, fields, check, matches, ID, UUID, PROFILE});

  async function history(actor, data) {
    return db.runTransaction(async tx => {
      const {binding} = await requireAdoption(tx, actor, data);
      const id = binding.profileId;
      const topics = await memberTopics(tx, id);
      const refs = [...topics].map(topic => discussions.doc(topic));
      const docs = refs.length ? await tx.getAll(...refs, {fieldMask: ['topic', 'sandboxPreview', 'status', 'ends']}) : [];
      const entries = docs.filter(doc => doc.exists && doc.get('sandboxPreview') !== true)
        .map(doc => ({id: doc.id, title: doc.get('topic') || 'Discussion ' + doc.id, preview: false,
          manual: !doc.get('status') && ['2026-12-09', '2026-12-13'].includes(doc.get('ends'))}));
      const choices = await tx.get(db.collection('sandboxRounds').where('members', 'array-contains', id)
        .select('sourceId', 'title', 'phase'));
      const byId = new Map(entries.map(entry => [entry.id, entry]));
      for (const row of choices.docs) {
        const sourceId = row.get('sourceId');
        if (!topics.has(sourceId)) continue;
        if (row.id === sourceId && byId.has(row.id)) byId.get(row.id).phase = row.get('phase');
        else if (row.id.startsWith('follow-')) entries.push({id: row.id, title: row.get('title'),
          phase: row.get('phase'), sourceId, preview: false});
      }
      const previews = await tx.get(discussions.where('sandboxPreview', '==', true));
      for (const doc of previews.docs) {
        const publicId = doc.get('microcommunity_id');
        if (publicId != null && !(await tx.get(memberships(id).where('microcommunity_id', '==', publicId).limit(1))).empty) {
          entries.push({id: doc.id, title: doc.get('title') || 'Discussion', preview: true});
        }
      }
      const actions = await tx.get(db.collection('actions').where('uid', 'in', [id, Number(id)])
        .select('action_name', 'action_text', 'created_at'));
      return {discussions: entries.sort((a, b) => a.title.localeCompare(b.title)),
        actions: actions.docs.map(doc => ({
          title: doc.get('action_name') || 'Action', text: doc.get('action_text') || '',
          date: doc.get('created_at') || ''
        })).sort((a, b) => b.date.localeCompare(a.date))};
    }, {readOnly: true});
  }

  async function authorizeThread(tx, actor, data) {
    if (data.topicId.startsWith('follow-')) {
      const {binding, state} = await decisions.authorize(tx, actor, data);
      check(state.followUp && (data.command === 'thread' ||
        (['post', 'react'].includes(data.command) && state.phase === 'chat'
          && !lifecycle.isExpired(state.ends, lifecycle.todayIn(undefined, new Date(clock())))
          && !data.parentID?.startsWith('seed-') && !data.messageId?.startsWith('seed-'))),
      'permission-denied', 'Follow-up discussion is closed.');
      return binding;
    }
    const {binding} = await requireAdoption(tx, actor, data);
    const allowed = await memberTopics(tx, binding.profileId);
    check(allowed.has(data.topicId), 'permission-denied', 'This profile is outside the ad-hoc public.');
    const [disc, issue, user, thread] = await tx.getAll(discussions.doc(data.topicId),
      db.collection('issues').doc(data.topicId), users.doc(binding.profileId),
      db.collection('sandboxThreads').doc(data.topicId));
    check(user.get('sandboxEligible') === true && disc.exists && disc.get('sandboxPreview') !== true
      && (data.command === 'thread' || data.command === 'closeThread' && thread.exists
        || activeChat(disc.data(), issue.data(), thread.exists, clock())), 'permission-denied', 'This discussion is read-only.');
    return {...binding, closed: thread.exists};
  }

  async function archive(actor, data) {
    return db.runTransaction(async tx => {
      const {binding} = await requireAdoption(tx, actor, data);
      const allowed = await memberTopics(tx, binding.profileId);
      check(allowed.has(data.topicId), 'permission-denied', 'This profile is outside the ad-hoc public.');
      const ref = discussions.doc(data.topicId);
      const doc = await tx.get(ref);
      check(doc.exists && doc.get('sandboxPreview') !== true, 'not-found', 'Unknown historical discussion.');
      const issue = await tx.get(db.collection('issues').doc(data.topicId));
      const messages = ref.collection('messages');
      let query = messages.orderBy('timestamp').orderBy(FieldPath.documentId());
      if (data.after) {
        const cursor = await tx.get(messages.doc(data.after));
        check(cursor.exists, 'invalid-argument', 'Invalid message cursor.');
        query = query.startAfter(cursor);
      }
      const page = await tx.get(query.limit(26));
      const rows = page.docs.slice(0, 25);
      const state = await tx.get(db.collection('sandboxThreads').doc(data.topicId));
      const active = activeChat(doc.data(), issue.data(), state.exists, clock());
      const marks = await threads.seedReactions(tx, actor, binding, data.topicId, rows);
      return {active, deadline: doc.get('ends') ?? null, closed: state.exists,
        messages: rows.map((row, index) => ({
        id: 'seed-' + row.id, reactions: marks[index],
        uid: String(row.get('uid')), text: row.get('text') ?? '', timestamp: row.get('timestamp')
      })), next: page.size > rows.length ? rows.at(-1).id : null};
    }, {readOnly: true});
  }

  async function requireMember(tx, actor, data) {
    const {binding, lease} = await requireAdoption(tx, actor, data);
    const discussion = discussions.doc(data.topicId);
    const disc = (await tx.get(discussion)).data();
    check(disc?.sandboxPreview === true && disc.microcommunity_id != null,
      'not-found', 'That discussion is unavailable in the sandbox preview.');
    const membership = db.collection('microcommunity_members')
      .where('microcommunity_id', '==', disc.microcommunity_id)
      .where('user_id', 'in', [binding.profileId, Number(binding.profileId)]).limit(1);
    check(!(await tx.get(membership)).empty, 'permission-denied', 'This profile is outside the ad-hoc public.');
    return {binding, lease, discussion, disc};
  }

  async function readDiscussion(actor, data) {
    return db.runTransaction(async tx => {
      const {discussion, disc} = await requireMember(tx, actor, data);
      const messages = await tx.get(discussion.collection('messages').orderBy('timestamp', 'desc').limit(25));
      return {title: disc.title ?? 'Discussion', messages: messages.docs.reverse().map(doc => {
        const {uid, text, timestamp} = doc.data();
        return {id: doc.id, uid, text, timestamp};
      })};
    }, {readOnly: true});
  }

  async function send(actor, data) {
    const writeId = createHash('sha256').update(actor.uid + '\0' + data.operationId).digest('hex');
    const text = data.text.trim();
    return db.runTransaction(async tx => {
      const {binding, lease, discussion, disc} = await requireMember(tx, actor, data);
      const issueRef = db.collection('issues').doc(data.topicId);
      const issue = (await tx.get(issueRef)).data();
      const profile = (await tx.get(users.doc(binding.profileId))).data();
      const ref = discussion.collection('messages').doc(writeId);
      const previous = (await tx.get(audit.doc(writeId))).data();
      const timestamp = new Date(clock()).toISOString();
      check(active(binding, lease, actor.uid, Date.parse(timestamp), data.leaseId),
        'failed-precondition', 'The adoption has ended.');
      if (previous) {
        check(previous.leaseId === data.leaseId && previous.topicId === data.topicId
          && previous.textHash === createHash('sha256').update(text).digest('hex') && !previous.removedAt,
        'already-exists', 'That operation ID was already used.');
        return {id: writeId};
      }
      check(profile?.sandboxEligible === true && phaseOf(disc, issue) === 'chat',
        'failed-precondition', 'This discussion is closed to messages.');
      const message = messageData(binding.profileId, text, timestamp, null);
      const preview = {...messagePreview(message, profile.displayName), message_count: FieldValue.increment(1)};
      tx.create(ref, message);
      tx.update(discussion, preview);
      if (issue) tx.update(issueRef, preview);
      tx.create(audit.doc(writeId), {
        operationId: data.operationId, accountUid: actor.uid, displayName: actor.name,
        profileId: binding.profileId, leaseId: data.leaseId, topicId: data.topicId,
        targetPath: ref.path, timestamp, kind: 'message.create',
        textHash: createHash('sha256').update(text).digest('hex')
      });
      return {id: writeId};
    });
  }

  const threads = participation({db, audit, clock, authorize: authorizeThread,
    fields, check, matches, ID, UUID});

  async function moderate(actor, data) {
    check(actor.moderator, 'permission-denied', 'Moderator access required.');
    if (data.command === 'audit') {
      fields(data, ['command', 'filter', 'value'], ['after']);
      check(['accountUid', 'displayName', 'profileId'].includes(data.filter)
        && typeof data.value === 'string' && data.value.length > 0 && data.value.length <= 200
        && (data.after === undefined || matches(data.after, /^[a-f0-9]{64}$/)),
      'invalid-argument', 'Choose a valid audit filter.');
      let query = audit.where(data.filter, '==', data.value).orderBy(FieldPath.documentId());
      if (data.after) query = query.startAfter(data.after);
      const snapshot = await query.limit(25).get();
      const records = snapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
      const visible = records.filter(row => !row.removedAt && row.kind.startsWith('thread.')
        && matches(row.topicId, ID) && !['thread.withdraw', 'thread.close'].includes(row.kind));
      if (visible.length) {
        const refs = visible.map(row => row.seedId
          ? discussions.doc(row.topicId).collection('messages').doc(row.seedId)
          : db.collection('sandboxThreads').doc(row.topicId).collection('posts').doc(row.targetPath.split('/').at(-1)));
        const docs = await db.getAll(...refs, {fieldMask: ['text']});
        visible.forEach((row, i) => { row.content = docs[i].get('text') ?? ''; });
      }
      return {records,
        next: snapshot.size === 25 ? snapshot.docs.at(-1).id : null};
    }
    fields(data, ['command', 'id']);
    check(matches(data.id, /^[a-f0-9]{64}$/), 'invalid-argument', 'Invalid operation ID.');
    return db.runTransaction(async tx => {
      const record = (await tx.get(audit.doc(data.id))).data();
      if (['task.comment','task.reaction'].includes(record?.kind)) {
        return redactTask(tx,actor,data.id,record,{db,audit,clock,check});
      }
      if (record?.kind?.startsWith('thread.')) return threads.remove(tx, actor, data.id, record);
      check(record?.kind === 'message.create' && matches(record.topicId, ID),
        'not-found', 'No visitor message for that operation.');
      if (record.removedAt) return {removed: false};
      const discussion = discussions.doc(record.topicId);
      const issueRef = db.collection('issues').doc(record.topicId);
      const issue = (await tx.get(issueRef)).data();
      const disc = (await tx.get(discussion)).data();
      const messages = discussion.collection('messages');
      const ref = messages.doc(data.id);
      const message = (await tx.get(ref)).data();
      const child = await tx.get(messages.where('parentID', '==', data.id).limit(1));
      const latest = await tx.get(messages.orderBy('timestamp', 'desc').limit(2));
      const next = latest.docs.find(doc => doc.id !== data.id)?.data();
      const author = next && matches(String(next.uid), PROFILE)
        ? (await tx.get(users.doc(String(next.uid)))).data() : null;
      check(disc?.sandboxPreview === true && record.targetPath === ref.path
        && message?.uid === record.profileId && typeof message.text === 'string'
        && createHash('sha256').update(message.text).digest('hex') === record.textHash
        && Array.isArray(message.marks)
        && message.marks.length === 0 && child.empty
        && phaseOf(disc, issue) === 'chat', 'failed-precondition', 'Review dependencies before removing this message.');
      const patch = {message_count: FieldValue.increment(-1)};
      if (latest.docs[0]?.id === data.id) {
        Object.assign(patch, messagePreview(next ?? {uid: '', text: '', timestamp: ''},
          author?.displayName ?? ''));
      }
      tx.delete(ref);
      tx.update(discussion, patch);
      if (issue) tx.update(issueRef, patch);
      tx.update(audit.doc(data.id), {removedAt: new Date(clock()).toISOString(),
        removedBy: actor.uid, removedByDisplayName: actor.name});
      return {removed: true};
    });
  }

  // The local emulator can time out when two read/write transactions
  // upgrade locks on the same round. Serialize just that round in this
  // process. Every request still runs its own authorization, revision
  // and receipt checks inside Firestore, including queued duplicates.
  const pendingRounds = new Map();
  async function inRound(topic, run) {
    check(matches(topic, ID), 'invalid-argument', 'Invalid topic.');
    const previous = pendingRounds.get(topic) || Promise.resolve();
    const active = previous.then(run, run);
    pendingRounds.set(topic, active);
    try {
      return await active;
    } finally {
      if (pendingRounds.get(topic) === active) pendingRounds.delete(topic);
    }
  }

  // Only the separate UI preview supplies this adapter.
  const contribution=require('./contribution').handler({trial,db,clock,fields,check,requireAdoption,memberTopics,matches,UUID,ID});
  const read = previewReaders?.({trial, db, clock, fields, check, matches, ID, UUID, requireAdoption, memberTopics, membershipSnapshot, threads});
  return async (actor, data) => {
    const command = data?.command;
    if (read && ['contributionEvidence','reviewContribution'].includes(command))return contribution(actor,data);
    if (read && ['moderationAudit','exportAudit','previewCorrection','applyCorrection'].includes(command))return read(actor,data);
    if (read && command==='joinMr1') {
      fields(data,['command','leaseId','topicId']);
      check(matches(data.topicId,ID) && matches(data.leaseId,UUID),'invalid-argument','Invalid Join request.');
      return inRound(data.topicId,async()=>{
        try {
          return await require('../join-issue').joinIssue(db,{issueId:data.topicId},new Date(clock()),{
            actor,clock,authorize:async tx=>(await requireAdoption(tx,actor,data)).binding,
            joinReceipt:(ref,uid)=>[audit.doc(createHash('sha256').update('mr1-join:'+ref.path).digest('hex')),
              {kind:'issue.join',topicId:data.topicId,profileId:String(uid),accountUid:actor.uid,
                displayName:actor.name,leaseId:data.leaseId,operationId:ref.id,targetPath:ref.path,
                timestamp:new Date(clock()).toISOString()}]
          });
        } catch(error) {
          if(error.status===403)throw new HttpsError('permission-denied',error.message);
          if(error.status)throw new HttpsError('failed-precondition',error.message);
          throw error;
        }
      });
    }
    if (read && ['checkMr1','createMr1','checkIndependent','createIndependent','findIndependent','joinIndependent'].includes(command)){
      return command==='joinIndependent' ? inRound(data.topicId,()=>read(actor,data)) : read(actor,data);
    }
    if (read && (command === 'dashboard' || command === 'detail' || command === 'saveProfile')) return read(actor, data);
    if (taskCommands.includes(command)) return inRound(data.topicId, () => tasks(actor, data));
    if (['createFollowUp', 'round', 'propose', 'support', 'ballot'].includes(command)) {
      return inRound(data.topicId, () => decisions.handle(actor, data));
    }
    if (['thread', 'post', 'react', 'closeThread'].includes(command)) return threads.handle(actor, data);
    if (command === 'audit' || command === 'remove') return moderate(actor, data);
    if (command === 'history' || command === 'archive') {
      if (command === 'history') fields(data, ['command', 'leaseId']);
      else {
        fields(data, ['command', 'leaseId', 'topicId'], ['after']);
        check(matches(data.topicId, ID) && (data.after === undefined || matches(data.after, ID)),
          'invalid-argument', 'Invalid historical topic or cursor.');
      }
      check(matches(data.leaseId, UUID), 'invalid-argument', 'Invalid lease.');
      return command === 'history' ? history(actor, data) : archive(actor, data);
    }
    if (command === 'profiles') {
      fields(data, ['command'], ['after', 'search', 'membersOnly', 'votingOnly', 'todoOnly',
        'gender', 'ageMin', 'ageMax', 'profession', 'geo', 'issueTitle', 'directory']);
      check(data.directory === undefined || (previewReaders && data.directory === true && data.after === undefined),
        'invalid-argument', 'Directory requires a local preview without a cursor.');
      check((data.after === undefined || matches(data.after, PROFILE))
        && (data.search === undefined || (typeof data.search === 'string' && data.search.length <= 100))
        && (data.issueTitle === undefined || (typeof data.issueTitle === 'string' &&
          data.issueTitle.trim().length > 0 && data.issueTitle.length <= 300))
        && (data.todoOnly === undefined || typeof data.todoOnly === 'boolean')
        && (data.votingOnly === undefined || typeof data.votingOnly === 'boolean')
        && (data.membersOnly === undefined || typeof data.membersOnly === 'boolean'),
      'invalid-argument', 'Invalid search or cursor.');
      const term = (data.search ?? '').trim().toLowerCase();
      const match = filters(data, check);
      let query = users.where('sandboxEligible', '==', true).select('displayName').orderBy(FieldPath.documentId());
      if (data.after) query = query.startAfter(data.after);
      if (PROFILE.test(term)) query = query.where(FieldPath.documentId(), '==', term);
      const members = data.membersOnly ? new Set((await db.collection('microcommunity_members')
        .select('user_id').get()).docs.map(row => String(row.get('user_id')))) : null;
      let voters = null;
      if (data.votingOnly) {
        voters = new Set();
        const open = await db.collection('sandboxRounds').where('phase', '==', 'voting')
          .select('members', 'ballots', 'ends').get();
        const today = lifecycle.todayIn(undefined, new Date(clock()));
        for (const doc of open.docs) {
          if (lifecycle.isExpired(doc.get('ends'), today)) continue;
          for (const id of doc.get('members')) if (!Object.hasOwn(doc.get('ballots'), id)) voters.add(id);
        }
      }
      let issueMembers = null;
      if (data.issueTitle) {
        const today = lifecycle.todayIn(undefined, new Date(clock()));
        const rounds = await db.collection('sandboxRounds').where('title','==',data.issueTitle.trim())
          .where('phase','in',['chat','voting']).select('members','ends').get();
        const open = rounds.docs.filter(doc=>!lifecycle.isExpired(doc.get('ends'),today));
        if (open.length !== 1) return {profiles: [], next: null, issueMatch: false};
        issueMembers = new Set(open[0].get('members'));
      }
      let approved = null;
      if (data.todoOnly) {
        const finished = await db.collection('sandboxRounds').where('phase', '==', 'approved').select('members').get();
        approved = new Set(finished.docs.flatMap(row => row.get('members')));
      }
      const eligible = id => (!members || members.has(id)) && (!voters || voters.has(id))
        && (!approved || approved.has(id)) && (!issueMembers || issueMembers.has(id));
      if (data.directory) {
        const source = trial ? (await trial.open(null,new Date(clock()).toISOString())).db : db;
        const index = await profileIndex(source, trial ? source.collection('users') : users, clock);
        const locks = await leases.where('expiresAt', '>', clock()).select().get();
        const taken = new Set(locks.docs.map(doc => doc.id));
        const profiles = [];
        for (const [id, row] of index) {
          if (!row.displayName || !eligible(id) || (match && !match(row))) continue;
          if (term && (PROFILE.test(term) ? term !== id : !row.name.includes(term))) continue;
          profiles.push({id, displayName:row.displayName, age:row.age,
            profession:row.professions.join(', '), available:!taken.has(id)});
        }
        return {profiles, next:null, ...(issueMembers ? {issueMatch:true} : {})};
      }
      const results = [];
      if (match) {
        const index = await profileIndex(db, users, clock);
        const refs = [];
        for (const [id, row] of index) {
          if ((data.after && id <= data.after) || !eligible(id) || !match(row)) continue;
          if (term && (PROFILE.test(term) ? term !== id : !row.name.includes(term))) continue;
          refs.push(users.doc(id));
          if (refs.length === 21) break;
        }
        if (refs.length) results.push(...await db.getAll(...refs, {fieldMask: ['displayName']}));
      } else if (issueMembers) {
        const ids = [...issueMembers].sort().filter(id=>eligible(id) && (!data.after || id>data.after) &&
          (!PROFILE.test(term) || id===term));
        for (let i=0; i<ids.length && results.length<21; i+=25) {
          const docs = await db.getAll(...ids.slice(i,i+25).map(id=>users.doc(id)),
            {fieldMask:['sandboxEligible','displayName']});
          for (const doc of docs) {
            const name = doc.get('displayName');
            if (doc.get('sandboxEligible')===true && typeof name==='string' &&
                (!term || doc.id===term || name.toLowerCase().includes(term))) results.push(doc);
          }
        }
      } else if (!approved || approved.size) {
        const size = term ? 500 : members || voters || approved ? 350 : 21;
        while (results.length < 21) {
          const chunk = await query.limit(size).get();
          for (const doc of chunk.docs) {
            if (!eligible(doc.id)) continue;
            const name = doc.get('displayName');
            if (typeof name !== 'string' || (term && doc.id !== term && !name.toLowerCase().includes(term))) continue;
            results.push(doc);
            if (results.length === 21) break;
          }
          if (chunk.size < size) break;
          query = query.startAfter(chunk.docs.at(-1));
        }
      }
      const page = results.slice(0, 20);
      const locks = page.length ? await db.getAll(...page.map(doc => leases.doc(doc.id))) : [];
      const now = clock();
      return {profiles: page.map((doc, index) => ({
        id: doc.id, displayName: doc.get('displayName'), available: !(locks[index].get('expiresAt') > now)
      })), next: results.length > page.length ? page.at(-1).id : null,
      ...(issueMembers ? {issueMatch:true} : {})};
    }
    if (command === 'session') {
      fields(data, ['command']);
      return db.runTransaction(async tx => {
        const {binding, lease} = await getAdoption(tx, actor.uid);
        if (!active(binding, lease, actor.uid, clock())) return {adoption: null};
        const profile = (await tx.get(users.doc(binding.profileId))).data();
        return {adoption: profile?.sandboxEligible === true
          ? {...binding, displayName: profile.displayName} : null};
      }, {readOnly: true});
    }
    if (command === 'adopt') {
      fields(data, ['command', 'profileId']);
      check(matches(data.profileId, PROFILE), 'invalid-argument', 'Invalid synthetic profile.');
      return adopt(actor, data.profileId);
    }
    if (command === 'renew' || command === 'release') {
      fields(data, ['command', 'leaseId']);
      check(matches(data.leaseId, UUID), 'invalid-argument', 'Invalid adoption lease.');
      return changeLease(actor, command, data.leaseId);
    }
    check(command === 'discussion' || command === 'send', 'invalid-argument', 'Unknown sandbox command.');
    fields(data, ['command', 'leaseId', 'topicId', ...(command === 'send' ? ['operationId', 'text'] : [])]);
    check(matches(data.leaseId, UUID) && matches(data.topicId, ID), 'invalid-argument', 'Invalid discussion request.');
    if (command === 'discussion') return readDiscussion(actor, data);
    check(matches(data.operationId, UUID) && typeof data.text === 'string' && data.text.trim()
      && data.text.length <= 2000, 'invalid-argument', 'Enter up to 2,000 characters.');
    return send(actor, data);
  };
}

function trustedSandboxCommands(db, clock, readers, trial) {
  check(db?.projectId === PROJECT, 'failed-precondition', 'Unexpected sandbox target.');
  return sandboxCommands(db, clock, readers, trial);
}

module.exports = {PROJECT, ORIGIN, LEASE_MS, emulatedTarget, makeSandbox, trustedSandboxCommands};
