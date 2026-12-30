'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {withdraw,journal,reconcile,rebase}=require('../../scripts/stage3/withdrawal');
const user='demo-out',path='sandboxProfileEdits/4186';
const early={accountUid:user,displayName:'Same',kind:'profile.save',group:'values',
  previous:null,values:{text:'old'},revision:1,source:'a',targetPath:path};
const later={...early,accountUid:'demo-stays',previous:early.values,values:{text:'new'},revision:2};
const before={'sandboxActivity/a':early,[path]:{revision:1,sectionRevisions:{values:1},source:'a',
  sections:{values:early.values}}};
const current={...before,'sandboxActivity/b':later,[path]:{revision:2,sectionRevisions:{values:2},source:'a',
  sections:{values:later.values}}};

test('withdrawal follows account through rename, not shared name, and scrubs the surviving undo copy',()=>{
  const clean=withdraw(current,user);
  assert.deepEqual(clean[path],current[path]);
  assert.deepEqual(clean['sandboxActivity/b'],{...later,previous:null});
  assert.equal(clean['sandboxActivity/a'],undefined);
  assert.deepEqual(withdraw(clean,user),clean);
  assert.equal(current['sandboxActivity/b'].previous.text,'old');
  assert(!withdraw(before,user)[path].sections.values);
  assert.equal(rebase(clean,'a','b')[path].source,'b');
  assert.throws(()=>rebase(clean,'wrong','b'));
});

test('unknown dependencies, open decisions and later revision drift cannot approve a restore',()=>{
  for(const kind of ['unknown','round.ballot','round.support']){
    assert.throws(()=>withdraw({...before,'sandboxActivity/a':{...early,kind}},user));
  }
  assert.throws(()=>withdraw({...current,'sandboxActivity/b':{...later,previous:null}},user));
  assert.throws(()=>withdraw({...current,[path]:before[path]},user));
  assert.throws(()=>withdraw({'users/4186':{}},user));
});

test('reject missing or changed late receipt even when visible edit is present, permit exact replay',()=>{
  const changes=journal(before,current);
  const restored=reconcile(before,changes,current);
  assert.deepEqual(reconcile(restored,changes,current),restored);
  assert.throws(()=>reconcile(before,{[path]:current[path]},current));
  assert.throws(()=>reconcile(before,{...changes,'sandboxActivity/b':early},current));
  assert.throws(()=>reconcile(before,{...changes,'issues/53':null},current));
});

test('closed recovery keeps only inactive login markers, never a session, lease or child grant',()=>{
  const key='sandboxWorkerSessions/'+'b'.repeat(64);
  const rows={[key]:{active:true,until:100},[key+'/views/'+'c'.repeat(64)]:{until:100},
    ['sandboxAdoptions/'+user]:{},['sandboxAccess/'+user]:{},'sandboxProfileLeases/4186':{}};
  assert.deepEqual(withdraw(rows,user),{[key]:{active:false}});
});
