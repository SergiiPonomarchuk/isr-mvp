'use strict';

const {createHash, randomUUID} = require('node:crypto');
const {FieldPath, FieldValue} = require('firebase-admin/firestore');
const {HttpsError} = require('firebase-functions/v2/https');
const {phaseOf} = require('../lifecycle');
const {messageData, messagePreview} = require('../../prototype/js/discussion-message');

const PROJECT = 'demo-isr-sandbox';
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
  return {uid: auth.uid, name, moderator: token.sandboxModerator === true};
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

function makeSandbox(db, clock = Date.now) {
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

  async function requireMember(tx, actor, data) {
    const {binding, lease} = await getAdoption(tx, actor.uid);
    check(active(binding, lease, actor.uid, clock(), data.leaseId),
      'failed-precondition', 'Adopt a profile before opening this discussion.');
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
      return {records: snapshot.docs.map(doc => ({id: doc.id, ...doc.data()})),
        next: snapshot.size === 25 ? snapshot.docs.at(-1).id : null};
    }
    fields(data, ['command', 'id']);
    check(matches(data.id, /^[a-f0-9]{64}$/), 'invalid-argument', 'Invalid operation ID.');
    return db.runTransaction(async tx => {
      const record = (await tx.get(audit.doc(data.id))).data();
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

  return async (auth, data) => {
    const actor = actorFrom(auth);
    const command = data?.command;
    if (command === 'audit' || command === 'remove') return moderate(actor, data);
    if (command === 'profiles') {
      fields(data, ['command'], ['after']);
      check(data.after === undefined || matches(data.after, PROFILE), 'invalid-argument', 'Invalid page cursor.');
      let query = users.where('sandboxEligible', '==', true).orderBy(FieldPath.documentId());
      if (data.after) query = query.startAfter(data.after);
      const snapshot = await query.limit(20).get();
      const now = clock();
      const lockDocs = snapshot.empty ? [] : await db.getAll(...snapshot.docs.map(doc => leases.doc(doc.id)));
      return {profiles: snapshot.docs.map((doc, index) => ({
        id: doc.id, displayName: doc.get('displayName'),
        available: !(lockDocs[index].get('expiresAt') > now)
      })), next: snapshot.size === 20 ? snapshot.docs.at(-1).id : null};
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

module.exports = {PROJECT, ORIGIN, LEASE_MS, emulatedTarget, makeSandbox};
