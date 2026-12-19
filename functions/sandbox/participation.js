'use strict';

const {createHash} = require('node:crypto');
const {FieldPath} = require('firebase-admin/firestore');
const {messageData} = require('../../prototype/js/discussion-message');

const {phaseOf, isExpired, todayIn} = require('../lifecycle');

// Preserve the source date. Only chat-phase topics from the two expired D2 cohorts
// stay open until an authorized sandbox closure.
function activeChat(disc, issue, closed, now) {
  if (closed || phaseOf(disc, issue) !== 'chat') return false;
  if (['2026-12-09', '2026-12-13'].includes(disc.ends)) return true;
  const today = todayIn(undefined, new Date(now));
  return !isExpired(disc.ends, today) && !isExpired(issue?.ends, today);
}

const reactions = ['good', 'funny', 'flood', 'rude', 'fool'];
const hash = value => createHash('sha256').update(value).digest('hex');
const key = /^[a-f0-9]{64}$/;

function participation({db, audit, clock, authorize, fields, check, matches, ID, UUID}) {
  const posts = topic => db.collection('sandboxThreads').doc(topic).collection('posts');

  const thread = id => db.collection('sandboxThreads').doc(id);
  const original = (topic, id) => db.collection('discussions').doc(topic).collection('messages').doc(id.slice(5));
  const validTarget = id => matches(id, key) || (typeof id === 'string' && id.startsWith('seed-') && matches(id.slice(5), ID));

  async function summarize(tx, actor, binding, docs) {
    const all = docs.map(doc => doc.get('marks') ?? []);
    const own = all.flat().filter(m => m.uid === binding.profileId);
    const owners = own.length ? await tx.getAll(...own.map(m => audit.doc(m.id)), {fieldMask: ['accountUid']}) : [];
    const mine = new Set(owners.filter(doc => doc.get('accountUid') === actor.uid).map(doc => doc.id));
    return all.map(marks => reactions.map(type => {
      const group = marks.filter(mark => mark.type === type);
      const selected = group.find(mark => mark.uid === binding.profileId);
      return {type, count: group.length, selected: Boolean(selected),
        canUndo: Boolean(selected && mine.has(selected.id))};
    }));
  }

  async function seedReactions(tx, actor, binding, topic, rows) {
    if (!rows.length) return [];
    const refs = rows.map(row => thread(topic).collection('seedMarks').doc(row.id));
    return summarize(tx, actor, binding, await tx.getAll(...refs));
  }

  async function read(tx, actor, data, binding) {
    const collection = posts(data.topicId);
    let query = collection.orderBy('timestamp', 'desc').orderBy(FieldPath.documentId(), 'desc');
    if (data.after) {
      const cursor = await tx.get(collection.doc(data.after));
      check(cursor.exists, 'invalid-argument', 'Unknown page.');
      query = query.startAfter(cursor);
    }
    const page = await tx.get(query.limit(26));
    const docs = page.docs.slice(0, 25);
    const parents = [...new Set(docs.map(doc => doc.get('parentID')).filter(Boolean))];
    const refs = parents.map(id => id.startsWith('seed-') ? original(data.topicId, id) : collection.doc(id));
    const references = refs.length ? await tx.getAll(...refs) : [];
    const quotes = new Map(references.map((doc, i) => [parents[i], doc.get('removed') || !doc.exists
      ? 'Removed message' : doc.get('text').slice(0, 120)]));
    const summary = await summarize(tx, actor, binding, docs);
    return {next: page.size > 25 ? docs.at(-1).id : null, messages: docs.map((doc, index) => {
      const {uid, text, timestamp, parentID, removed} = doc.data();
      return {id: doc.id, uid, text, timestamp, removed: Boolean(removed),
        quote: parentID ? quotes.get(parentID) : null, reactions: summary[index]};
    })};
  }

  async function handle(actor, data) {
    const {command, topicId, operationId, leaseId} = data;
    const base = ['command', 'topicId', 'leaseId'];
    const valid = (ok) => check(ok, 'invalid-argument', 'Invalid sandbox participation request.');
    valid(matches(topicId, ID) && matches(leaseId, UUID));
    if (command === 'thread') {
      fields(data, base, ['after']);
      valid(data.after === undefined || matches(data.after, key));
      return db.runTransaction(async tx => read(tx, actor, data, await authorize(tx, actor, data)), {readOnly: true});
    }
    valid(matches(operationId, UUID));
    const posting = command === 'post';
    const closing = command === 'closeThread';
    if (closing) {
      fields(data, [...base, 'operationId']);
      check(actor.moderator, 'permission-denied', 'Moderator access required.');
    } else if (posting) {
      fields(data, [...base, 'operationId', 'text'], ['parentID']);
      valid(typeof data.text === 'string' && data.text.trim() && data.text.length <= 2000
        && (data.parentID === undefined || validTarget(data.parentID)));
    } else {
      fields(data, [...base, 'operationId', 'messageId', 'type', 'add']);
      valid(command === 'react' && validTarget(data.messageId)
        && reactions.includes(data.type) && typeof data.add === 'boolean');
    }
    const id = hash(actor.uid + '\0' + operationId);
    const digest = hash(JSON.stringify(Object.keys(data).sort().map(k => [k, data[k]])));
    const collection = posts(topicId);
    const target = posting ? data.parentID : data.messageId;
    const seed = target?.startsWith('seed-');
    const ref = closing ? thread(topicId) : posting ? collection.doc(id)
      : seed ? thread(topicId).collection('seedMarks').doc(target.slice(5)) : collection.doc(target);
    return db.runTransaction(async tx => {
      const binding = await authorize(tx, actor, data);
      const profileId = binding.profileId;
      const prior = (await tx.get(audit.doc(id))).data();
      if (prior) {
        check(prior.digest === digest && !prior.removedAt, 'already-exists', 'Operation already used.');
        return {id};
      }
      check(!binding.closed, 'failed-precondition', 'Discussion already closed.');
      const source = target && (await tx.get(seed ? original(topicId, target) : collection.doc(target))).data();
      if (target) check(source && !source.removed, 'not-found', 'This message is unavailable.');
      const timestamp = new Date(clock()).toISOString();
      const record = {operationId, digest, accountUid: actor.uid, displayName: actor.name,
        profileId, leaseId, topicId, targetPath: ref.path, timestamp};
      if (closing) {
        record.kind = 'thread.close';
        tx.create(ref, {closedAt: timestamp});
      } else if (posting) {
        record.kind = target ? 'thread.reply' : 'thread.post';
        record.textHash = hash(data.text.trim());
        if (target) record.parentID = target;
        tx.create(ref, messageData(profileId, data.text.trim(), timestamp, target ?? null));
      } else {
        const post = seed ? (await tx.get(ref)).data() ?? {marks: []} : source;
        if (seed) record.seedId = target.slice(5);
        record.type = data.type;
        const own = post.marks.filter(m => m.uid === profileId);
        const selected = own.find(m => m.type === data.type);
        if (data.add) {
          check(!selected && own.length < 2, 'invalid-argument', 'Choose up to two distinct reactions.');
          record.kind = 'thread.reaction';
          tx.set(ref, {marks: [...post.marks, {id, uid: profileId, type: data.type}]}, {merge: true});
        } else {
          check(selected, 'not-found', 'Reaction no longer present.');
          const old = (await tx.get(audit.doc(selected.id))).data();
          check(old?.accountUid === actor.uid && old.targetPath === ref.path && !old.removedAt,
            'permission-denied', 'Only the original visitor may withdraw this reaction.');
          record.kind = 'thread.withdraw';
          record.reactionId = selected.id;
          tx.update(ref, {marks: post.marks.filter(m => m.id !== selected.id)});
          tx.update(audit.doc(selected.id), {removedAt: timestamp, removedBy: actor.uid,
            removedByDisplayName: actor.name});
        }
      }
      check(binding.expiresAt > clock(), 'failed-precondition', 'The adoption has ended.');
      tx.create(audit.doc(id), record);
      return {id};
    });
  }

  async function remove(tx, actor, id, record) {
    check(actor.moderator, 'permission-denied', 'Moderator access required.');
    if (record.removedAt) return {removed: false};
    const reaction = record.kind === 'thread.reaction';
    const postId = reaction ? record.targetPath.split('/').at(-1) : id;
    const seed = reaction && matches(record.seedId, ID) && postId === record.seedId;
    check(matches(record.topicId, ID) && (seed || matches(postId, key))
      && (reaction || ['thread.reply', 'thread.post'].includes(record.kind)),
    'invalid-argument', 'This entry cannot be removed.');
    const ref = seed ? thread(record.topicId).collection('seedMarks').doc(postId)
      : posts(record.topicId).doc(postId);
    const post = (await tx.get(ref)).data();
    check(record.targetPath === ref.path && post, 'not-found', 'Missing visitor content.');
    if (reaction) {
      check(post.marks.some(m => m.id === id && m.uid === record.profileId && m.type === record.type),
        'failed-precondition', 'The reaction has changed.');
      tx.update(ref, {marks: post.marks.filter(m => m.id !== id)});
    } else {
      check(!post.removed && post.uid === record.profileId && hash(post.text) === record.textHash,
        'failed-precondition', 'The message has changed.');
      tx.update(ref, {text: '', removed: true});
    }
    tx.update(audit.doc(id), {removedAt: new Date(clock()).toISOString(),
      removedBy: actor.uid, removedByDisplayName: actor.name});
    return {removed: true};
  }

  return {handle, remove, seedReactions, summarize};
}

module.exports = {participation, activeChat};
