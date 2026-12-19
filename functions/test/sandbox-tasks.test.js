'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createWinningTasks,publicTask,editTree}=require('../sandbox/task-tree');

test('only structured winning steps create tasks with stable distinct IDs',()=>{
  const ref={id:'one',collection:name=>({doc:id=>name+'/'+id})};
  const writes=[];
  const tx={create:(path,row)=>writes.push({path,row})};
  const state={phase:'voting',proposals:{1:{description:[
    {step:'Survey',in_charge_uid:'1'},{step:'Survey',in_charge_uid:'2'}]}}};
  createWinningTasks(tx,ref,state);
  state.phase='approved';
  state.result={winner:0,at:'2026-12-19T10:00:00Z'};
  createWinningTasks(tx,ref,state);
  assert.equal(writes.length,0);
  state.result.winner=1;
  createWinningTasks(tx,ref,state);
  createWinningTasks(tx,ref,state);
  assert.deepEqual(writes.slice(0,2),writes.slice(2));
  assert.notEqual(writes[0].path,writes[1].path);
  assert.deepEqual(writes.slice(0,2).map(x=>x.row.in_charge_uid),['1','2']);
  assert.equal(writes[0].row.progress,0);
});

test('public task projection omits moderator, receipt and removal metadata',()=>{
  const data={step:'Prepare',in_charge_uid:'1',subtasks:[{removedAt:'earlier',step:'Hidden'}],
    marks:[{uid:'2',type:'good',receipt:'private'}],comments:[{uid:'1',removedBy:'private',text:'[Removed]'}]};
  const view=publicTask({id:'test',data:()=>data},new Map([['1','Lead']]));
  assert.equal(view.in_charge_name,'Lead');
  assert.deepEqual(view.marks,[{uid:'2',type:'good'}]);
  assert.deepEqual(view.subtasks,[]);
  assert.equal(view.comments[0].text,'[Removed]');
  assert(!JSON.stringify(view).includes('private'));
});

test('only assignees can restore tasks or edit completed results, including for moderators',async()=>{
  const task={in_charge_uid:'1',status:'done',results:'Complete',revision:1,comments:[{text:'note'}]};
  const edit=(profileId,change)=>editTree({task,data:{change,operationId:'op'},actor:{uid:'visitor',moderator:true},
    event:{profileId,timestamp:'today'},fields:(v,keys)=>assert.deepEqual(Object.keys(v).sort(),keys.sort()),
    check:(ok,code)=>{if(!ok)throw Error(code);}});
  const results={action:'results',subtaskId:null,results:'Reviewed'};
  await assert.rejects(edit('2',results),/permission-denied/);
  await edit('1',results);
  await edit('1',{action:'cancel'});
  await assert.rejects(edit('2',{action:'restore'}),/permission-denied/);
  await edit('1',{action:'restore'});
  assert.equal(task.status,'pending');
  assert.equal(task.results,'Reviewed');
  assert.equal(task.comments[0].text,'note');
  assert.equal(task.revision,4);
});
