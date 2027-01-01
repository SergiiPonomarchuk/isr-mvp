'use strict';
// Disposable operator rehearsal. There is no public command, live target or saved export.
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {isDeepStrictEqual:same}=require('node:util');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const contribution=require('../../functions/sandbox/contribution');
const {newRound}=require('../../functions/sandbox/rounds');
const {readers}=require('../stage2/read');
const {sourceVersion}=require('../stage2/profile');
const {coordination}=require('./coordination');
const {runtime}=require('./cohort-runtime');
const {hash}=require('../../functions/context-review');
const {withdraw,journal,reconcile,rebase,access,check}=require('./withdrawal');
const uid='demo-withdraw',other='demo-keep',shared='Synthetic namesake',renamed='Synthetic renamed';
const bad='WITHDRAWN-FIXTURE-',later='Later holder edit',topicId='53';
const session='sandboxWorkerSessions/'+hash('synthetic session');
const round='sandboxRounds/53';
const fresh=()=>({operationId:randomUUID()});
const filter={visitor:'',profile:'',kind:'',from:'2020-01-01',to:'2099-12-31'};

async function capture(db){
  const rows={},versions={};
  function collect(doc){
    rows[doc.ref.path]=doc.data();
    versions[doc.ref.path]=doc.updateTime;
  }
  for(const col of await db.listCollections()){
    if(col.id.startsWith('sandbox'))(await col.get()).docs.forEach(collect);
  }
  // Query children separately, including posts whose parent has no document.
  for(const group of ['posts','seedMarks','tasks','trialAccounts','views','pending','topics']){
    for(const doc of (await db.collectionGroup(group).get()).docs)
      if(doc.ref.path.startsWith('sandbox'))collect(doc);
  }
  check(rows);
  return {rows,versions};
}
async function commit(db,before,after){
  check(after);
  const changes=Object.entries(journal(before.rows,after));
  if(!changes.length)return 0;
  assert(changes.length<400);
  const tx=db.batch();
  for(const [key,row] of changes){
    const ref=db.doc(key),lastUpdateTime=before.versions[key];
    if(!lastUpdateTime)tx.create(ref,row);
    else if(row===null)tx.delete(ref,{lastUpdateTime});
    else{
      // update() merges top-level keys, so require the exact replacement
      // to include all old keys, or explicitly delete those removed.
      const {FieldValue}=require('firebase-admin/firestore');
      const patch={...row};
      for(const field of Object.keys(before.rows[key]))if(!Object.hasOwn(row,field))patch[field]=FieldValue.delete();
      tx.update(ref,patch,{lastUpdateTime});
    }
  }
  await tx.commit();
  assert(same((await capture(db)).rows,after),'Copy differs after commit');
  return changes.length;
}
function account(db,id,name,privileged=false){
  const api=makeSandbox(db,Date.now,readers,{});
  const auth={uid:id,token:{name,aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    firebase:{sign_in_provider:'google.com'},sandboxModerator:privileged,sandboxAccountOwner:privileged}};
  let leaseId;
  async function call(command,data={}){
    return api(auth,{command,leaseId,...data});
  }
  call.adopt=async profileId=>{leaseId=(await api(auth,{command:'adopt',profileId})).leaseId;};
  call.rename=value=>{auth.token.name=value;};
  return call;
}
async function edit(v,text){
  const {profile}=await v('dashboard');
  const {source,revision}=profile.edit;
  const data={...fresh(),source,revision,group:'values',values:{values_description:text}};
  await v('saveProfile',data);
  return data;
}
async function fixture(db,seed){
  assert.equal((await db.listCollections()).length,0,'Use a fresh source');
  const batch=db.batch();
  for(const [key,value] of Object.entries(seed)){
    assert(/^(users|microcommunities|microcommunity_members|discussions|issues|sandboxRounds)\/[\w-]+$/.test(key));
    batch.create(db.doc(key),value);
  }
  const until=Date.now()-1,view=session+'/views/'+hash('view');
  batch.create(db.doc('sandboxAccess/'+uid),{enabled:true,invited:true,epoch:1});
  batch.create(db.doc(session),{active:true,until:Date.now()+900000});
  batch.create(db.doc(view),{until});
  for(const group of ['pending','topics'])batch.create(db.doc(view+'/'+group+'/'+hash(group)),{until});
  batch.create(db.doc('sandboxWorkerSessions/'+hash('signed out')),{active:false});
  await batch.commit();
  const a=account(db,uid,shared,true),b=account(db,other,shared);
  await a.adopt('4186');await b.adopt('3976');
  const chat=(await b('createFollowUp',{topicId,...fresh(),title:'Public notice',description:'Meeting',
    location:'Bilim',options:[]})).topicId;
  const root=await a('post',{topicId:chat,...fresh(),text:bad+'post'});
  const reply=await b('post',{topicId:chat,...fresh(),text:'Surviving reply',parentID:root.id});
  await a('react',{topicId:chat,...fresh(),messageId:reply.id,type:'good',add:true});
  await a('propose',{topicId:chat,...fresh(),revision:0,proposal:{
    title:bad+'proposal',cost:'10',funding_source:'City',resources:[],
    steps:[{step:bad+'step',in_charge_uid:'4186'}]}});
  await edit(a,bad+'values');
  a.rename(renamed);
  await a('ballot',{topicId,...fresh(),revision:0,choice:0});
  await b('ballot',{topicId,...fresh(),revision:1,choice:0});
  for(const [who,revision] of [[a,2],[b,3]]){
    const op={topicId,...fresh(),revision,confirm:false};
    if((await who('support',op)).confirm)await who('support',{...op,confirm:true});
  }
  const {taskId}=await b('addTask',{topicId,...fresh(),step:'Notify residents',assignee:'3976',deadline:null});
  const target={topicId,taskId};
  await b('completeTask',{...target,...fresh(),revision:0,results:'Delivered'});
  const comment=(who,revision,text,parentId)=>who('editTask',{...target,...fresh(),revision,
    change:{action:'comment',subtaskId:null,parentId,text}});
  await comment(a,1,bad+'comment',null);
  const task=db.doc(round+'/tasks/'+taskId);
  await comment(b,2,'Surviving comment',(await task.get()).get('comments')[0].id);
  const {sourceHash}=await a('contributionEvidence',target);
  await a('reviewContribution',{...target,...fresh(),sourceHash,evidence:bad+'evidence',
    effects:[{item:'1.1.1.a',score:40,reason:bad+'reason'}],
    operands:{time_hours:1,experience_normal:1,experience_person:1,experience_min:1,result:1}});
  const publicRows=[{uid:'4186',R:.4,E:2},{uid:'3976',R:.6,E:1}];
  const weights={w_relevance:.4,w_expertise:.3,w_contribution:.3};
  const {snapshot}=await db.runTransaction(tx=>contribution.apply(db,tx,'drill',publicRows,weights,
    new Date().toISOString()),{readOnly:true});
  assert.equal(snapshot.reviews.length,1);
  await db.doc('sandboxContributionSnapshots/drill').create(snapshot);
  const lookup=(await a('moderationAudit',{filter:{...filter,account:uid}})).entries;
  assert.deepEqual(new Set(lookup.map(row=>row.name)),new Set([shared,renamed]));
  const backup=(await capture(db)).rows;
  assert.equal(backup[round].result.counted,2);
  await a('release');
  await b('release');
  await b.adopt('4186');
  const op=await edit(b,later);
  await b('saveProfile',op);
  const current=await capture(db);
  const edits=Object.entries(current.rows).filter(([,row])=>row.operationId===op.operationId);
  assert.equal(edits.length,1);
  assert.equal(edits[0][1].previous.values_description,bad+'values');
  const clean=withdraw(current.rows,uid);
  const base=await db.doc('users/4186').get();
  assert(same(base.data(),seed['users/4186']),'Seed mismatch at source');
  const removed=await commit(db,current,clean);
  assert.equal(await commit(db,await capture(db),withdraw(clean,uid)),0);
  await inspect(db,chat,edits[0][0],true);
  await cleanupDrill(db);
  return {baseHash:hash(base.data()),backup,delta:journal(backup,current.rows),laterReceipt:edits[0][0],expected:current.rows,
    clean,removed,chat,taskId,source:sourceVersion(await db.doc('users/4186').get())};
}

async function checkDenials(db){
  const sharedState=coordination(db);
  for(const sessionKey of ['synthetic session','signed out']){
    const subject={key:'discarded',sessionKey,epoch:1,until:Date.now()+900000};
    assert.equal(await sharedState.resolve(subject,randomUUID()),null);
    assert.equal(await sharedState.identify(subject),null);
  }
}

// Separate synthetic sweep on the source only. No scheduled task is created.
async function cleanupDrill(db){
  const rt=runtime(db,'expiry-probe',Date.now,false,{requirePolicy:true});
  await rt.ledger().create({used:[0,0,0],closed:false});
  const batch=db.batch(),until=Date.now()-1000;
  for(let i=0;i<13;i++){
    const root='sandboxWorkerSessions/'+hash(['expired',i]),view=root+'/views/'+hash(i);
    batch.create(db.doc(root),{active:true,until});
    batch.create(db.doc(view),{until});
    for(const name of ['topics','pending'])batch.create(db.doc(view+'/'+name+'/'+hash(name)),{until});
  }
  await batch.commit();
  assert.deepEqual([await rt.cleanup(),await rt.cleanup(),await rt.cleanup()],[48,4,0]);
  await checkDenials(db);
  console.log('Expired sessions and child grants swept in two pages. Login markers stayed inactive.');
}

async function inspect(db,chat,key,undo){
  const viewer=account(db,'demo-probe','Synthetic check');
  await viewer.adopt('4186');
  const dashboard=await viewer('dashboard');
  assert(!dashboard.profile.edit.stale&&dashboard.profile.values_description===later);
  const messages=await viewer('thread',{topicId:chat});
  assert(messages.messages.some(m=>m.text==='Surviving reply'&&m.quote==='Removed message'));
  assert(messages.messages.some(m=>m.removed&&!m.text));
  const board=await viewer('todo',{topicId});
  assert.equal(board.tasks[0].comments[0].text,'[Removed]');
  assert.equal(board.tasks[0].comments[1].text,'Surviving comment');
  assert(!JSON.stringify([dashboard,messages,board]).includes(bad));
  await viewer('release');
  const owner=account(db,'demo-owner','Synthetic owner',true);
  await owner.adopt('3976');
  const lookup=account=>owner('moderationAudit',{filter:{...filter,account}});
  assert.equal((await lookup(uid)).entries.length,0);
  assert((await lookup(other)).entries.some(row=>row.name===shared));
  const {report}=await owner('exportAudit',{filter});
  assert(![uid,renamed,shared,bad,other].some(value=>JSON.stringify(report).includes(value)));
  if(undo){
    // Undo is destructive to the test edit. Only run on the disposable
    // source after retaining the clean comparison, never on the restore.
    const id=key.split('/')[1];
    const plan=await owner('previewCorrection',{id});
    assert.equal(plan.action,'revert');
    await owner('applyCorrection',{id,preview:plan.preview,reason:'Check undo',...fresh()});
    const overlay=await db.doc('sandboxProfileEdits/4186').get();
    assert(!overlay.get('sections.values'));
  }
  await owner('release');
}

async function origins(db){
  const [publics,members,topics,issues]=await Promise.all([
    db.collection('microcommunities').get(),db.collection('microcommunity_members').get(),
    db.collection('discussions').get(),db.collection('issues').where('status','==','in_process').get()
  ]);
  assert.deepEqual([publics.size,members.size,topics.size,issues.size],[194,3295,194,76]);
  const links=new Map(publics.docs.map(d=>[String(d.get('microcommunity_id')),String(d.get('issue_id'))]));
  const scores=new Map(),seed={},rounds={};
  for(const d of members.docs){
    const id=links.get(String(d.get('microcommunity_id')));
    if(!scores.has(id))scores.set(id,{});
    const weights=scores.get(id),member=String(d.get('user_id'));
    assert(!Object.hasOwn(weights,member)&&d.get('isr_score')>0);
    weights[member]=d.get('isr_score');
    if(id===topicId)seed[d.ref.path]=d.data();
  }
  for(const d of publics.docs)if(links.get(d.id)===topicId)seed[d.ref.path]=d.data();
  for(const doc of topics.docs)assert(same(scores.get(doc.id),doc.get('isr_scores')));
  for(const doc of issues.docs){
    const topic=topics.docs.find(d=>d.id===doc.id);
    assert(topic.get('status')==='Voting'&&same(scores.get(doc.id),doc.get('isr_scores')));
    const options=doc.get('options').map(x=>x.label);
    assert.equal(options.length,2);
    const key='sandboxRounds/'+doc.id;
    rounds[key]=newRound(doc.id,scores.get(doc.id),topic.get('topic'),options,Date.now());
    if(doc.id===topicId){
      seed[key]=rounds[key];seed[doc.ref.path]=doc.data();seed[topic.ref.path]=topic.data();
    }
  }
  for(const user of await db.getAll(...Object.keys(scores.get(topicId)).map(id=>db.doc('users/'+id))))
    seed[user.ref.path]=user.data();
  return {seed,rounds};
}

async function inventory(db){
  const counts=require('../../specs/tasks/D2-sandbox-history-preflight.json').documents_by_collection;
  const map=new Map();
  for(const [name,count] of Object.entries(counts)){
    const query=name==='discussions__messages'?db.collectionGroup('messages'):db.collection(name);
    const docs=await query.select().get();
    assert.equal(docs.size,count,name);
    for(const doc of docs.docs){
      assert(doc.createTime.isEqual(doc.updateTime),'Seed modified');
      map.set(doc.ref.path,doc.updateTime.valueOf());
    }
  }
  assert.equal(map.size,24953);
  return map;
}

async function restore(db){
  const blank=await capture(db);
  assert.equal(Object.keys(blank.rows).length,0,'Require fresh history without overlays');
  const baseline=await inventory(db);
  const {seed,rounds}=await origins(db);
  console.log('Verified 76 origins, 194 public maps and 3,295 membership scores.');
  const child=fork(__filename,['source'],{windowsHide:true,env:{...process.env,FIRESTORE_EMULATOR_HOST:'127.0.0.1:18169'}});
  const finished=once(child,'exit');
  const data=await new Promise((resolve,reject)=>{
    child.on('message',resolve);
    child.once('exit',()=>reject(Error('Source exercise stopped')));
    child.send(seed);
  });
  assert.equal((await finished)[0],0);
  const {backup,delta,laterReceipt,expected,clean,chat,source}=data;
  const incomplete={...delta};
  delete incomplete[laterReceipt];
  assert.throws(()=>reconcile(backup,incomplete,expected),/Missing or conflicting/);
  assert.equal(Object.keys((await capture(db)).rows).length,0);
  const recovered=reconcile(backup,delta,expected);
  assert(same(reconcile(recovered,delta,expected),recovered));
  console.log('Missing later receipt refused before writes. Complete journal replayed twice.');
  const user=await db.doc('users/4186').get();
  assert(same(user.data(),seed['users/4186'])&&hash(user.data())===data.baseHash,'Wrong immutable profile');
  const current=sourceVersion(user);
  assert.notEqual(source,current);
  const staged=rebase(recovered,source,current);
  // No session grants or leases are ever restored. Retain only denial markers.
  for(const path of Object.keys(staged))if(access.test(path)){
    if(/^sandboxWorkerSessions\/[a-f0-9]{64}$/.test(path))staged[path]={active:false};
    else delete staged[path];
  }
  const frozen=backup[round];
  assert.equal(frozen.result.winner,0);
  const desired=withdraw({...rounds,...staged},uid);
  assert(same(desired,{...rounds,...rebase(clean,source,current)}),'Independent clean source differs');
  assert(![uid,renamed,bad].some(text=>JSON.stringify(desired).includes(text)));
  assert.equal(desired[laterReceipt].previous,null);
  assert.equal(desired[session].active,false);
  const snapshot='sandboxContributionSnapshots/drill';
  assert(same(desired[snapshot].reviews.map(contribution.makeAction),
    backup[snapshot].reviews.map(contribution.makeAction)),'Frozen assessment inputs changed');
  assert(!Object.keys(desired).some(path=>path.startsWith('sandboxContributionReviews/')));
  const restored=await commit(db,blank,desired);
  const copy=await capture(db);
  assert.equal(await commit(db,copy,withdraw(copy.rows,uid)),0);
  for(const [key,original] of Object.entries(rounds)){
    const now=copy.rows[key];
    for(const field of ['weights','members','options','sourceId'])assert(same(now[field],original[field]));
    if(key!==round)assert(same(now,original));
  }
  for(const field of ['result','ballots','weights','revision','phase'])
    assert(same(copy.rows[round][field],frozen[field]));
  await checkDenials(db);
  await inspect(db,chat,laterReceipt,false);
  assert(same((await capture(db)).rows,desired),'Residual probe state');
  assert(same(await inventory(db),baseline),'Imported record changed');
  console.log('Closed restore verified.',{restored,sourceChanges:data.removed,secondPurge:0,
    retainedReceipts:Object.keys(desired).filter(k=>k.startsWith('sandboxActivity/')).length});
}

async function run(){
  const source=process.argv[2]==='source';
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,source?'127.0.0.1:18169':'127.0.0.1:18179');
  if(source)assert(process.send);
  const app=initializeApp({projectId:PROJECT});
  try{
    const db=getFirestore(app);
    if(source){
      const [seed]=await once(process,'message');
      const result=await fixture(db,seed);
      process.send(result);
      process.disconnect();
    }else await restore(db);
  }finally{await deleteApp(app);}
}
module.exports={origins,inventory};
if(require.main===module)run().catch(error=>{
  console.error('Closed rehearsal failed',error.code||error.name,
    error.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,4));
  process.exitCode=1;
  if(process.connected)process.disconnect();
});
