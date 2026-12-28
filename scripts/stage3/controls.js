'use strict';
// Runs after the synthetic browser journey, on its disposable database only.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const {origin,port,server,enroll,sessions,accounts}=require('./rehearsal');
const keys=(row,expected)=>assert.deepEqual(Object.keys(row).sort(),expected.split(' ').sort());
function redacted(data){
  assert(!/accountUid|synthetic-|Trial account|Trial renamed|sessionId|targetPath|displayNameAtAction/.test(JSON.stringify(data)),
    'Restricted fields in a public response');
}
async function post(key,view,command,fields={},status=200){
  const res=await fetch(origin+'/reader',{method:'POST',headers:{origin,connection:'close','content-type':'application/json',
    cookie:typeof key==='object'?key.cookie||'':'simulation='+key,'x-sandbox-view':view||''},body:JSON.stringify({command,...fields})});
  assert.equal(res.status,status,command+' returned '+res.status);
  if(command==='enter'&&status===200)key.cookie=res.headers.get('set-cookie').split(';')[0];
  if(status===200)return res.json();
  await res.text();
}
async function participant(key,local){
  const auth=await post(key,null,local?'enter':'identify');
  keys(auth,'view until');
  assert(auth.view);
  const call=(command,fields)=>post(key,auth.view,command,fields);
  const directory=await call('profiles',{directory:true});
  const {leaseId}=await call('adopt',{profileId:'1016'});
  const valid=await call('renew',{leaseId});
  assert.equal(valid.leaseId,leaseId);
  const home=await call('dashboard',{leaseId});
  const rows=await call('detail',{leaseId,topicId:'stage4-public',kind:'public'});
  assert.equal(Boolean(home.visitor),local);
  delete home.visitor;
  const result={directory,profile:home.profile,rows};
  redacted(result);
  assert((await call('release',{leaseId})).released);
  await call('exit');
  return result;
}
async function controls(db,directory){
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18149');
  assert.equal(db.projectId,'demo-isr-sandbox');
  let site;
  async function start(){
    site=server(db,directory).listen(port,'127.0.0.1');
    await once(site,'listening');
  }
  async function stop(){
    await new Promise(resolve=>site.close(resolve));
  }
  await start();
  try{
    const key=enroll('1016');
    const claim=sessions.get(key);
    const uid=claim.uid;
    const view=(await post(key,null,'identify')).view;
    await post('',view,'profiles',{},401);
    await post(key,view,'enter',{},401);
    await post(key,view,'profiles',{uid,owner:true},403);
    await post(key,view,'audit',{},403);
    for(const [field,invalid] of Object.entries({expiresAt:1,revoked:true,disabled:true,audience:'other',
      issuer:'other',provider:'other',name:'',verified:false})){
      const old=claim[field];
      claim[field]=invalid;
      await post(key,view,'profiles',{directory:true},401);
      claim[field]=old;
    }
    const directoryPage=await post(key,view,'profiles',{directory:true});
    keys(directoryPage,'profiles next');
    redacted(directoryPage);
    for(const row of directoryPage.profiles)keys(row,'id displayName age profession available');
    const lease=await post(key,view,'adopt',{profileId:'1016'});
    keys(lease,'leaseId profileId displayName expiresAt');
    const leaseId=lease.leaseId;
    const second=enroll('8418');
    let other=(await post(second,null,'identify')).view;
    await post(second,view,'profiles',{},401);
    await post(second,other,'adopt',{profileId:'1016'},409);
    await post(second,other,'dashboard',{leaseId},401);
    const home=await post(key,view,'dashboard',{leaseId});
    keys(home,'profile entries grouped flat names moderator reviewer visitor');
    redacted(home);
    assert.equal(home.visitor,null);
    assert(!home.moderator&&!home.reviewer);
    const {source,revision}=home.profile.edit;
    const save={source,revision,leaseId,operationId:randomUUID(),group:'values',
      values:{values_description:'Offline evidence exercise'}};
    await post(key,view,'saveProfile',{...save,accountUid:'forged'},403);
    claim.name='Trial renamed';
    assert.deepEqual(await post(key,view,'saveProfile',save),{saved:true});
    await post(key,view,'saveProfile',save);
    await stop();
    await start();
    await post(key,view,'session',{},401);
    const returning=enroll('1016');
    const again=(await post(returning,null,'identify')).view;
    const restored=await post(returning,again,'session');
    assert.deepEqual(restored.adoption,lease);
    await post(returning,again,'adopt',{profileId:'8418'},401);
    const input={leaseId,city:'Bilim',title:'Library wheelchair ramp',context:'',description:'Accessible entrance.'};
    const draft=await post(returning,again,'checkMr1',input);
    assert(draft.draftId);
    redacted(draft);
    const created=await post(returning,again,'createMr1',{...input,draftId:draft.draftId,reviewed:true});
    keys(created,'topicId isMember');
    other=(await post(second,null,'identify')).view;
    const remote=await post(second,other,'adopt',{profileId:'9000'});
    const join={leaseId:remote.leaseId,topicId:created.topicId};
    assert.equal((await post(second,other,'joinMr1',join)).already_member,false);
    assert.equal((await post(second,other,'joinMr1',join)).already_member,true);
    await post(second,other,'release',{leaseId:remote.leaseId});
    await post(returning,again,'release',{leaseId});
    await post(returning,again,'exit');
    await post(returning,again,'profiles',{},401);

    const owner=enroll('1');
    const ref=(await post(owner,null,'identify')).view;
    const mine=await post(owner,ref,'adopt',{profileId:'1'});
    const run=(command,data,status)=>post(owner,ref,command,{leaseId:mine.leaseId,...data},status);
    const day=offset=>new Date(Date.now()+offset).toISOString().slice(0,10);
    const filter={from:day(-86400000),to:day(0),profile:'',kind:'',visitor:'',name:'Trial account A'};
    const both=await run('moderationAudit',{filter});
    assert.equal(new Set(both.entries.map(row=>row.account)).size,2);
    assert(both.entries.every(row=>row.name===filter.name));
    filter.name='';
    filter.account=uid;
    const aliases=await run('moderationAudit',{filter});
    assert(aliases.entries.every(row=>row.account===uid));
    assert.equal(new Set(aliases.entries.map(row=>row.name)).size,2);
    filter.name='Trial renamed';
    const single=await run('moderationAudit',{filter});
    assert.equal(single.entries.length,1);
    assert.equal(single.entries[0].kind,'profile.save');
    const {report}=await run('exportAudit',{filter});
    assert.equal(report.entries.length,1);
    keys(report.filter,'from to kind visitor profile');
    redacted(report);
    const roles=accounts.get(sessions.get(owner).uid);
    roles.owner=false;
    await run('exportAudit',{filter},403);
    await run('moderationAudit',{filter},403);
    const id=single.entries[0].id;
    await run('previewCorrection',{id},403);
    const reviewer=await run('dashboard');
    assert(reviewer.reviewer&&!reviewer.moderator);
    roles.owner=true;
    roles.reviewer=false;
    const elevated=await run('dashboard');
    assert(elevated.moderator&&!elevated.reviewer);
    const records=(await db.collection('sandboxActivity').get()).docs.map(doc=>doc.data());
    for(const row of records)for(const field of ['profileId','timestamp','operationId','targetPath','accountUid','displayName'])
      assert(row[field],row.kind+' lacks '+field);
    const review=records.find(r=>r.kind==='contribution.review').review;
    await run('contributionEvidence',{topicId:review.topicId,taskId:review.taskId},403);
    assert.equal(records.filter(r=>r.kind==='issue.join').length,1);
    assert.equal(records.filter(r=>r.operationId===save.operationId).length,1);
    await run('release');
    const accountResult=await participant(enroll('1016'),false);
    await stop();
    site=require(path.resolve(directory,'../local/server/scripts/stage2/local.js'))
      .localServer(db,new Map(),origin,()=>false).listen(port,'127.0.0.1');
    await once(site,'listening');
    const localResult=await participant({},true);
    assert.deepEqual(localResult,accountResult);
    console.log('Local and account directory, profile and public match.');
    console.log('Account controls passed. Complete activity receipts:',records.length);
  }finally{if(site.listening)await stop();}
}
module.exports={controls};
