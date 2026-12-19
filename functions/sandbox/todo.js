'use strict';

const {createHash} = require('node:crypto');
const {isDate} = require('../lifecycle');

const hash = s => createHash('sha256').update(s).digest('hex');
const {steps,publicTask,editTree}=require('./task-tree');
const commands = ['todo', 'addTask', 'assignTask', 'progressTask', 'completeTask', 'reopenTask','editTask'];

// Called after the lease, revision, action and assignee checks.
function taskChanges(task, data, timestamp) {
  const {command} = data;
  const changes = {revision: task.revision + 1, updatedAt: timestamp};
  if (command === 'assignTask') {
    changes.in_charge_uid = data.assignee;
  } else if (command === 'reopenTask') {
    Object.assign(changes, {progress: 0, status: 'pending', completedAt: null});
  } else {
    const done = command === 'completeTask';
    const progress = done ? 100 : data.progress;
    Object.assign(changes, {progress, results: data.results.trim(),
      status: done ? 'done' : progress ? 'in_process' : 'pending', completedAt: done ? timestamp : null});
  }
  return changes;
}

function todo({db, authorize, audit, clock, fields, check, matches, ID, UUID, PROFILE}) {
  const valid = ok => check(ok, 'invalid-argument', 'Check the task details and try again.');
  const deny = ok => check(ok, 'permission-denied', 'Only the assigned profile may change this task.');

  async function board(tx, state, ref) {
    const docs = await tx.get(ref.collection('tasks').orderBy('createdAt'));
    const profiles = await tx.getAll(...state.members.map(id => db.collection('users').doc(id)),
      {fieldMask: ['displayName', 'sandboxEligible']});
    const members = profiles.filter(doc => doc.get('sandboxEligible') === true && state.weights[doc.id] > 0)
      .map(doc => ({id: doc.id, name: doc.get('displayName')}))
      .sort((a, b) => a.name.localeCompare(b.name));
    const names=new Map(members.map(m=>[m.id,m.name]));
    const tasks=docs.docs.map(doc=>publicTask(doc,names));
    if(steps(state).length)tasks.sort((a,b)=>a.position-b.position);
    return {members,tasks,manual:!steps(state).length};
  }

  async function handle(actor, data) {
    const {command, topicId, leaseId, operationId, taskId, assignee} = data;
    const adding = command === 'addTask';
    const reading = command === 'todo';
    const editing = command==='editTask';
    const assigning = command === 'assignTask';
    valid(matches(topicId, ID) && matches(leaseId, UUID) && commands.includes(command));
    const keys = ['command', 'topicId', 'leaseId'];
    if (!reading) {
      keys.push('operationId');
      valid(matches(operationId, UUID));
      if (!adding) {
        keys.push('taskId', 'revision');
        valid(matches(taskId, /^[a-f0-9]{64}$/) && Number.isSafeInteger(data.revision) && data.revision >= 0);
      }
      if (editing) keys.push("change");
      if (adding || assigning) {
        keys.push('assignee');
        valid(matches(assignee, PROFILE));
      }
      if (adding) {
        keys.push('step', 'deadline');
        valid(typeof data.step === 'string' && data.step.trim() && data.step.length <= 500
          && (data.deadline === null || isDate(data.deadline)));
      }
      if (command === 'progressTask' || command === 'completeTask') {
        keys.push('results');
        valid(typeof data.results === 'string' && data.results.length <= 2000);
      }
      if (command === 'progressTask') {
        keys.push('progress');
        valid(Number.isInteger(data.progress) && data.progress >= 0 && data.progress < 100);
      }
    }
    fields(data, keys);
    return db.runTransaction(async tx => {
      const {binding, state, ref} = await authorize(tx, actor, data);
      const winner = state.result?.winner;
      check(state.phase === 'approved' && Number.isInteger(winner) && winner >= 0 && winner < state.options.length,
        'failed-precondition', 'Tasks require an approved sandbox result.');
      if (reading) {
        const result=await board(tx,state,ref);
        check(binding.expiresAt>clock(),'failed-precondition','The adoption has ended.');
        return result;
      }

      const id = hash(actor.uid + '\0' + operationId);
      const digest = hash(JSON.stringify(Object.keys(data).sort().map(k => [k, data[k]])));
      const receipt = audit.doc(id);
      const existing = (await tx.get(receipt)).data();
      const target = ref.collection('tasks').doc(adding ? id : taskId);
      if (existing) {
        check(existing.digest === digest && existing.leaseId === leaseId,
          'already-exists', 'Operation already used.');
        return {taskId: target.id};
      }
      async function eligible(id){
        valid(matches(id,PROFILE) && state.members.includes(id) && state.weights[id]>0 &&
          (await tx.get(db.collection('users').doc(id))).get('sandboxEligible')===true);
      }
      if(adding || assigning)await eligible(assignee);

      const uid = binding.profileId;
      const timestamp = new Date(clock()).toISOString();
      const event = {kind: 'task.' + command, operationId, digest, topicId, leaseId, timestamp,
        accountUid: actor.uid, displayName: actor.name, profileId: uid, targetPath: target.path,
        taskId: target.id, winner};
      if (adding) {
        check(!steps(state).length,'failed-precondition','The winning steps already define this board.');
        const task = {step: data.step.trim(), deadline: data.deadline, in_charge_uid: assignee,
          revision: 0, progress: 0, results: '', status: 'pending', createdAt: timestamp,
          updatedAt: timestamp, completedAt: null};
        tx.create(target, task);
        event.changes = task;
      } else {
        const task = (await tx.get(target)).data();
        check(task, 'not-found', 'Unknown task.');
        check(task.revision === data.revision, 'aborted', 'This task changed. Refresh before continuing.');
        if(editing){
          await editTree({tx,audit,task,event,data,check,fields,eligible,actor});
          tx.set(target,task);
        }else{
          deny(task.in_charge_uid === uid);
          const reopening = command === 'reopenTask';
          check(task.status!=='canceled' && (task.status === 'done') === reopening,
            'failed-precondition', 'Refresh to check task status.');
          if (assigning) valid(assignee !== uid);
          const changes = taskChanges(task, data, timestamp);
          tx.update(target, changes);
          event.changes = changes;
        }
      }
      check(binding.expiresAt > clock(), 'failed-precondition', 'The adoption has ended.');
      tx.create(receipt, event);
      return {taskId: target.id};
    });
  }
  return handle;
}

module.exports = {todo, commands, taskChanges};
