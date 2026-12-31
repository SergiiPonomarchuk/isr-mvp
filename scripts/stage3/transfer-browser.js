'use strict';
// Offline-only browser rehearsal. Two real, verified loopback packages
// share a fresh disposable emulator. Browser credentials stay in memory.
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {setTimeout:wait}=require('node:timers/promises');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {guard,day}=require('./cohort-runtime');
const {namespace}=require('./candidate');
const {pinned}=require('./generation');
const {newRound}=require('../../functions/sandbox/rounds');
const {PROJECT}=require('../../functions/sandbox/operations');
const {build}=require('./build');
const {adapter}=require('./interface-access');
const {withdrawAccess,reinviteAccess}=require('./withdraw-access');
const {origin}=require('./access-rehearsal');
const {hash,ports,start,send,stopWorkers}=require('./trial-workers');
const log=(...args)=>console.log(...args);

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

async function until(predicate){
  for(let i=0;i<180;i++){
    if(await predicate())return;
    await wait(150);
  }
  throw Error('Condition timeout');
}
function barrier(){
  let arrivals=0,release;
  const ready=new Promise(resolve=>{release=resolve;});
  return async()=>{
    if(++arrivals===2)release();
    await ready;
  };
}

async function connect(browser,assets,from,v,race,faults){
  const context=await browser.newContext();
  v.page=await context.newPage();
  v.frame=v.page.frameLocator('#reader');
  v.page.setDefaultTimeout(30000);
  context.on('serviceworker',()=>faults.push('worker'));
  v.page.on('pageerror',e=>faults.push(e.name));
  v.app=adapter(assets,from,{uid:v.uid,async reader(uid,data,view,epoch,index){
    assert(uid===v.uid);
    if(data.command==='adopt'&&!v.raced){v.raced=true;await race();}
    // Only the gateway-authenticated invitation selects a worker login.
    const worker=epoch===1?v:v.returning;
    assert(worker&&(epoch===1||epoch===worker.epoch));
    const result=await send(worker,data,view,ports[index]);
    if(data.command==='identify')v.view=result.value.view;
    if(data.command==='adopt')v.admitted=result.status;
    if(v.withdrawing&&data.command==='watch'&&result.status===401){
      v.interrupted=true;
      v.app.gateway.revoke(uid);
    }
    if(result.status!==200)log('Worker',v.port,data.command,result.status);
    // No attribution fields may reach either ordinary visitor.
    if(/"accountUid"|"sessionId"|demo-transfer[ab]/.test(JSON.stringify(result.value)))faults.push('disclosure');
    return result;
  }});
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin){faults.push('unexpected origin');return route.abort();}
    try{
      const index=req.frame().page()===v.page?ports.indexOf(v.port):1;
      const response=await v.app.handle(index,{
        path:url.pathname+url.search,origin:url.origin,method:req.method(),
        frameNavigation:req.isNavigationRequest()&&req.frame().parentFrame()===req.frame().page().mainFrame(),
        headers:{...await req.allHeaders(),host:url.host},raw:req.postData()||''
      });
      await route.fulfill(response);
    }catch(e){
      if(!v.page.isClosed()){
        faults.push(e.name);
        await route.abort().catch(()=>{});
      }
    }
  });
  await v.page.goto(origin+'/');
  await v.page.locator('#consent').check();
  await v.page.locator('#continue').click();
  await choose(v,'4186');
}
async function choose(v,id){
  await v.page.locator('#profiles option[value="'+id+'"]').waitFor({state:'attached'});
  await v.page.locator('#profiles').selectOption(id);
}
const ready=v=>v.frame.locator('#sandbox-refresh').waitFor();
async function adopt(v,id){
  await choose(v,id);
  await v.page.locator('#adopt').click();
  await ready(v);
}
async function open(v,topic){
  await v.frame.locator('.dash-card[data-section=chat]').click();
  await v.frame.locator('#section-modal-body [data-topic-id="'+topic+'"]').click();
  v.input=v.frame.locator('#section-modal-body .topic-input-row input');
  await v.input.waitFor();
}
const seen=(v,text)=>v.frame.locator('.topic-message-card').filter({hasText:text}).first().waitFor();
async function post(v,text){
  await v.input.fill(text);
  await v.frame.locator('#section-modal-body .topic-send-btn').click();
  await seen(v,text);
}

async function withdrawalRaces(db,previous,holder,claimant){
  const profileId='3976';
  const lease=db.doc('sandboxProfileLeases/'+profileId);
  const owner=v=>db.doc('sandboxAdoptions/'+v.uid);
  const policy=v=>db.doc('sandboxAccess/'+v.uid);
  const current=await lease.get();
  assert(current.get('uid')===holder.uid);
  const repeat=async v=>{
    const before=await policy(v).get();
    assert.equal(before.get('epoch'),2);
    assert(!before.get('enabled')&&!before.get('invited'));
    assert.deepEqual(await withdrawAccess(db,v.uid,1),{changed:false,outcome:'released'});
    assert((await policy(v).get()).updateTime.isEqual(before.updateTime));
  };
  await repeat(previous);
  assert((await lease.get()).updateTime.isEqual(current.updateTime));

  // Disconnect without sending release or exit, then use the other worker.
  await holder.page.context().close();
  const otherPort=ports.find(p=>p!==holder.port);
  const resumed=await send(holder,{command:'session'},holder.view,otherPort);
  assert.equal(resumed.status,200);
  const {leaseId,expiresAt}=resumed.value.adoption;
  assert(leaseId===current.get('leaseId')&&expiresAt===current.get('expiresAt'));
  assert((await lease.get()).updateTime.isEqual(current.updateTime));
  log('Disconnect preserved the current lease and deadline');

  const login=await send(claimant,{command:'identify'});
  assert(login.status===200&&login.value.view);
  claimant.view=login.value.view;
  const claim=()=>send(claimant,{command:'adopt',profileId},claimant.view,holder.port);
  const renew=()=>send(holder,{command:'renew',leaseId},holder.view,otherPort);
  assert.equal((await claim()).status,409);
  const renewed=await renew();
  assert.equal(renewed.status,200);
  assert(renewed.value.expiresAt>expiresAt);
  assert((await owner(holder).get()).get('expiresAt')===renewed.value.expiresAt);
  log('Renewal before withdrawal extended the same lease');

  // Either worker can win. A prior renewal can commit, but it must
  // never recreate a withdrawn binding or overwrite the new claimant.
  const [renewal,attempt,...withdrawals]=await Promise.all([
    renew(),claim(),withdrawAccess(db,holder.uid,1),withdrawAccess(db,holder.uid,1)
  ]);
  assert([200,401,403].includes(renewal.status));
  assert([200,409].includes(attempt.status));
  assert.equal(withdrawals.filter(r=>r.changed).length,1);
  assert(withdrawals.every(r=>r.outcome==='released'));
  assert(!(await owner(holder).get()).exists);
  const accepted=attempt.status===409?await claim():attempt;
  assert.equal(accepted.status,200);
  const successor=await lease.get();
  assert(successor.get('uid')===claimant.uid&&successor.get('leaseId')!==leaseId);
  assert(successor.get('leaseId')===accepted.value.leaseId);
  const newer=await owner(claimant).get();
  assert(newer.get('profileId')===profileId&&newer.get('leaseId')===accepted.value.leaseId);
  await repeat(holder);
  await repeat(previous);
  assert.equal((await renew()).status,401);
  assert.equal((await send(holder,{command:'release',leaseId})).status,401);
  assert((await lease.get()).updateTime.isEqual(successor.updateTime));
  assert((await owner(claimant).get()).updateTime.isEqual(newer.updateTime));
  log('Concurrent renewal',renewal.status,'claim',attempt.status,'one withdrawal, successor preserved');

  // Model a stale binding left behind after reassignment. Even a current
  // invitation for this account cannot authorize removing someone else's lease.
  const stale={uid:'demo-stale'};
  const setup=db.batch();
  setup.create(policy(stale),{enabled:true,invited:true,epoch:3});
  setup.create(owner(stale),{profileId,leaseId,expiresAt});
  await setup.commit();
  const oldBinding=await owner(stale).get();
  assert.deepEqual(await withdrawAccess(db,stale.uid,1),{changed:false,outcome:'stale'});
  assert.equal((await policy(stale).get()).get('enabled'),true);
  assert.deepEqual(await withdrawAccess(db,stale.uid,3),{changed:true,outcome:'review'});
  const flagged=await policy(stale).get();
  assert(flagged.get('enabled')===false&&flagged.get('invited')===false);
  assert.equal(flagged.get('withdrawal.outcome'),'review');
  assert((await owner(stale).get()).updateTime.isEqual(oldBinding.updateTime));
  assert((await lease.get()).updateTime.isEqual(successor.updateTime));
  assert((await owner(claimant).get()).updateTime.isEqual(newer.updateTime));
  log('Ambiguous cleanup flagged. Newer lease and binding unchanged.');
}

async function exercise(db,browser,people,assets,from,ledger,claimant){
  const race=barrier(),faults=[];
  const binding=async v=>(await db.doc('sandboxAdoptions/'+v.uid).get()).data();
  const lease=db.doc('sandboxProfileLeases/4186');
  const active=async()=>Object.values((await ledger.get()).get('watches')||{})
    .reduce((n,row)=>n+row.open.filter(w=>w.until>Date.now()).length,0);
  async function releaseProfile(a,lease,next){
    await a.page.reload();
    await ready(a);
    await a.frame.locator('#menu-button').click();
    const released=a.page.waitForResponse(r=>r.url()===origin+'/reader'&&
      r.request().postDataJSON().command==='release');
    await a.frame.locator('#menu a').filter({hasText:'Release profile'}).click();
    const response=await released;
    assert.equal(response.status(),200);
    await until(async()=>!(await binding(a))&&!(await lease.get()).exists);
    await a.page.locator('#profiles option[value="'+next+'"]').waitFor({state:'attached'});
    await a.page.locator('#reader').waitFor({state:'detached'});
  }
  await Promise.all(people.map(v=>connect(browser,assets,from,v,race,faults)));
  assert(people[0].view&&people[1].view&&people[0].view!==people[1].view);
  log('Independent contexts ready');
  await Promise.all(people.map(v=>v.page.locator('#adopt').click()));
  await until(()=>people.every(v=>v.admitted));
  assert.deepEqual(people.map(v=>v.admitted).sort(),[200,409]);
  const [a,b]=[...people].sort((x,y)=>x.admitted-y.admitted);
  await ready(a);
  await b.page.getByText('Adoption unavailable.',{exact:true}).waitFor();
  assert.equal(await b.page.locator('#reader').count(),0);
  const first=await binding(a);
  assert(first.profileId==='4186'&&!(await binding(b))&&(await lease.get()).get('uid')===a.uid);
  log('Race passed: one lease, one conflict');

  // Give both holders the same conversation with a clean, known baseline.
  const setup=await send(a,{command:'createFollowUp',leaseId:first.leaseId,topicId:'53',
    operationId:randomUUID(),title:'Bilim transfer',description:'Library access',location:'Bilim',options:[]});
  assert.equal(setup.status,200);
  const topic=setup.value.topicId;
  const posts=db.collection('sandboxThreads/'+topic+'/posts');
  await a.page.reload();
  await ready(a);
  await open(a,topic);
  const early='Please keep the library entrance clear';
  await post(a,early);
  log('First holder posted');
  await releaseProfile(a,lease,'3976');
  await b.page.reload();
  await adopt(b,'4186');
  const second=await binding(b);
  assert(second.profileId==='4186'&&first.leaseId!==second.leaseId);
  await adopt(a,'3976');
  const other=await binding(a);
  assert.equal(other.profileId,'3976');
  const held=await lease.get();
  assert(held.get('uid')===b.uid&&held.get('leaseId')===second.leaseId);
  log('Explicit release and transfer passed');

  const stale={leaseId:first.leaseId};
  const release=await send(a,{command:'release',...stale},a.view,b.port);
  assert(release.status===200&&release.value.released===false);
  assert.equal((await send(a,{command:'renew',...stale})).status,401);
  const denied={command:'post',topicId:topic,operationId:randomUUID(),text:'Discarded draft'};
  assert.equal((await send(a,{...denied,...stale},a.view,b.port)).status,401);
  assert.equal((await send(a,{command:'session'},b.view)).status,401);
  assert((await lease.get()).updateTime.isEqual(held.updateTime));
  assert((await binding(a)).leaseId===other.leaseId);
  assert.equal((await posts.get()).size,1);
  log('Stale release, renewal, post and foreign view refused');

  await Promise.all(people.map(v=>open(v,topic)));
  await Promise.all(people.map(v=>seen(v,early)));
  await until(async()=>await active()===2);
  const later='A second visitor checked the entrance';
  await post(b,later);
  await seen(a,later);
  const parallel='The crossing also needs space';
  await post(a,parallel);
  await seen(b,parallel);
  await until(async()=>await active()===2);
  log('Both visitors saw each other post');

  // Revoke in the emulator first. Require the actual worker to interrupt
  // the open watch before the mock gateway clears the account.
  await a.input.fill('Unsent draft');
  a.withdrawing=true;
  const receipts=await db.collection('sandboxActivity').select().get();
  assert.deepEqual(await withdrawAccess(db,a.uid,1),{changed:true,outcome:'released'});
  assert(!(await binding(a))&&!(await db.doc('sandboxProfileLeases/3976').get()).exists);
  await until(()=>a.interrupted);
  await a.page.locator('#continue').waitFor();
  assert.equal(await a.page.locator('#reader').count(),0);
  assert.equal((await send(a,{...denied,leaseId:other.leaseId},a.view,b.port)).status,401);
  await a.page.locator('#consent').check();
  await a.page.locator('#continue').click();
  await a.page.getByText('Sandbox access unavailable.').waitFor();
  const final='The library path is marked';
  await post(b,final);
  assert((await lease.get()).updateTime.isEqual(held.updateTime));
  assert((await binding(b)).leaseId===second.leaseId);
  log('Revocation closed the active discussion only for the withdrawn visitor');

  const expected=new Map([[early,[a,first]],[later,[b,second]],[parallel,[a,other]],[final,[b,second]]]);
  const messages=await posts.get();
  assert.equal(messages.size,4);
  for(const doc of messages.docs){
    const text=doc.get('text');
    assert(expected.has(text));
    const [v,row]=expected.get(text);
    expected.delete(text);
    assert.equal(doc.get('uid'),row.profileId);
    assert(!doc.get('accountUid')&&!doc.get('leaseId'));
    const audit=await db.doc('sandboxActivity/'+doc.id).get();
    assert(audit.get('accountUid')===v.uid&&audit.get('displayName')==='Synthetic '+v.uid&&
      audit.get('profileId')===row.profileId&&audit.get('leaseId')===row.leaseId&&
      audit.get('kind')==='thread.post'&&audit.get('targetPath')===doc.ref.path);
  }
  assert.equal(expected.size,0);
  assert.equal((await db.collection('sandboxActivity').where('operationId','==',denied.operationId).get()).size,0);
  log('Four posts matched four private receipts. No stale writes.');
  await releaseProfile(b,lease,'3976');
  assert.equal(await b.page.locator('#profiles option[value="3976"]').isDisabled(),false);
  await adopt(b,'3976');
  log('Withdrawn profile immediately available and adopted in the picker');
  await withdrawalRaces(db,a,b,claimant);
  for(const doc of receipts.docs)assert((await doc.ref.get()).updateTime.isEqual(doc.updateTime));
  log('Pre-withdrawal receipts unchanged',receipts.size);
  assert.deepEqual(faults,[]);
}

// Same browser context for the old and returning tabs. The second holder
// has separate browser storage, gateway and worker credentials.
async function returnVisit(db,browser,people,assets,from,dirs,manifest,claims){
  const [a,b]=people,faults=[];
  const binding=v=>db.doc('sandboxAdoptions/'+v.uid).get();
  const lease=db.doc('sandboxProfileLeases/4186');
  const name=async id=>(await db.doc('users/'+id).get()).get('displayName');
  async function dashboard(v,id){
    await ready(v);
    assert((await v.frame.locator('.menu-user-name').innerText())===await name(id));
  }
  await connect(browser,assets,from,a,async()=>{},faults);
  await adopt(a,'4186');
  await dashboard(a,'4186');
  const prior=(await binding(a)).get('leaseId');
  const old={cookie:a.cookie,view:a.view};
  assert(prior&&old.view);
  assert.equal((await withdrawAccess(db,a.uid,1)).outcome,'released');
  a.app.gateway.revoke(a.uid);
  const page=await a.page.context().newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>faults.push(e.name));
  const returning={page,frame:page.frameLocator('#reader')};
  await page.goto(origin+'/');
  const signIn=async()=>{
    await page.locator('#consent').check();
    await page.locator('#continue').click();
  };
  await signIn();
  await page.getByText('Sandbox access unavailable.').waitFor();
  await connect(browser,assets,from,b,async()=>{},faults);
  await adopt(b,'4186');
  await dashboard(b,'4186');
  const held=await lease.get(),second=await binding(b);
  assert(held.get('uid')===b.uid&&held.get('leaseId')!==prior&&second.get('leaseId')===held.get('leaseId'));
  await dashboard(a,'4186');
  log('Old tab still open. Sign-in denied while withdrawn. Other visitor holds 4186.');

  const result=await reinviteAccess(db,a.uid,2);
  assert.equal(result.outcome,'reinvited');
  const grant=(await db.doc('sandboxAccess/'+a.uid).get()).data();
  // Retain both initial logins. The trial verifier reads its table once
  // per process, so reload only the workers, leaving Chrome open.
  await stopWorkers();
  const cookie='bilim='+randomBytes(32).toString('hex');
  const issued=Date.now();
  assert(issued>grant.reinvitedAt.toMillis());
  const records=[...claims,{uid:a.uid,digest:hash(cookie),issued,invitationEpoch:grant.epoch}];
  for(const [i,port] of ports.entries())await start(dirs[i],port,manifest,records);
  a.app.gateway.advance(Date.now()-a.app.gateway.now);
  a.app.gateway.invite(a.uid,grant);
  for(const port of ports){
    assert.equal((await send(old,{command:'session'},old.view,port)).status,401);
    assert.equal((await send(old,{command:'release',leaseId:prior},old.view,port)).status,401);
  }
  await dashboard(a,'4186');
  a.returning={epoch:grant.epoch,cookie};
  const refreshed=a.page.waitForResponse(r=>r.url()===origin+'/reader'&&
    r.request().postDataJSON().command==='profiles');
  await signIn();
  const taken=page.locator('#profiles option[value="4186"]');
  await taken.waitFor({state:'attached'});
  assert(await taken.isDisabled()&&(await taken.textContent()).endsWith(' (adopted)'));
  assert(!(await binding(a)).exists);
  assert(a.view&&a.view!==old.view);
  log('Fresh picker marks 4186 adopted and disabled. No inherited lease.');
  assert.equal((await refreshed).status(),200);
  const oldChoice=a.page.locator('#profiles option[value="4186"]');
  await oldChoice.waitFor({state:'attached'});
  assert(await oldChoice.isDisabled()&&await a.page.locator('#reader').count()===0);
  log('The original tab cleared its dashboard and independently showed 4186 unavailable.');
  await adopt(returning,'3976');
  await dashboard(returning,'3976');
  const alternate=await binding(a);
  assert(alternate.get('profileId')==='3976'&&alternate.get('leaseId')!==prior);
  await dashboard(a,'3976');
  log('Both tabs show 3976 after one adoption without manual reload.');
  await b.page.reload();
  await dashboard(b,'4186');
  await dashboard(returning,'3976');
  assert((await lease.get()).updateTime.isEqual(held.updateTime));
  assert((await binding(b)).updateTime.isEqual(second.updateTime));
  assert((await binding(a)).updateTime.isEqual(alternate.updateTime));
  assert.deepEqual(faults,[]);
  log('Both bindings and the second lease stayed unchanged.');
}

async function run(){
  guard({projectId:PROJECT});
  const dirs=process.argv.slice(2);
  const returning=dirs[0]==='--return';
  if(returning)dirs.shift();
  assert.equal(dirs.length,2);
  assert.notEqual(fs.realpathSync(dirs[0]),fs.realpathSync(dirs[1]));
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bilim-transfer-'));
  const app=initializeApp({projectId:PROJECT});
  const people=ports.map((port,i)=>({port,uid:'demo-transfer'+(i?'b':'a'),
    cookie:'bilim='+randomBytes(32).toString('hex')}));
  const claimant={uid:'demo-claimant',port:ports[0],cookie:'bilim='+randomBytes(32).toString('hex')};
  const accounts=returning?people:[...people,claimant];
  let browser;
  try{
    const out=path.join(temp,'trial');
    const m=build(out,'trial',15169);
    const manifest=fs.readFileSync(path.join(out,'manifest.json'));
    for(const dir of dirs){
      assert(manifest.equals(fs.readFileSync(path.join(dir,'manifest.json'))));
      for(const [file,digest] of Object.entries(m.server))
        assert(hash(fs.readFileSync(path.join(dir,'server',file)))===digest);
    }
    const assets=new Map(Object.entries(m.assets).map(([route,a])=>
      [route,fs.readFileSync(path.join(out,a.file))]));
    const db=getFirestore(app);
    guard(db);
    const marker=db.doc('sandboxPopulationTests/'+namespace);
    const ledger=db.doc('sandboxCohortBudgets/'+namespace+'-'+day(Date.now()));
    const overlays=(await db.listCollections()).map(c=>c.id).filter(id=>id.startsWith('sandbox'));
    assert.deepEqual(overlays,['sandboxRoster']);
    assert.equal((await db.collection('sandboxRoster').select().get()).size,92);
    const original=await inventory(db);
    log('Verified package pair and initial history inventory',original.size);
    const [issue,topic]=await db.getAll(db.doc('issues/53'),db.doc('discussions/53'));
    const weights=topic.get('isr_scores');
    assert.deepEqual(weights,issue.get('isr_scores'));
    assert(weights['4186']>0&&weights['3976']>0);
    const batch=db.batch();
    batch.create(marker,{version:pinned});
    batch.create(ledger,{closed:false,used:[0,0,0]});
    batch.create(db.doc('sandboxRounds/53'),newRound('53',weights,topic.get('topic'),
      issue.get('options').map(o=>o.label),Date.now()));
    for(const v of accounts)batch.create(db.doc('sandboxAccess/'+v.uid),
      {enabled:true,invited:true,owner:false,reviewer:false,epoch:1});
    await batch.commit();
    const claims=accounts.map(v=>({uid:v.uid,digest:hash(v.cookie),issued:Date.now()}));
    for(const [i,port] of ports.entries())await start(dirs[i],port,manifest,claims);
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
    if(returning)await returnVisit(db,browser,people,assets,m.origin,dirs,manifest,claims);
    else await exercise(db,browser,people,assets,m.origin,ledger,claimant);
    const after=await inventory(db);
    for(const [key,time] of original)assert(after.get(key)===time,'History version changed');
    assert(!(await ledger.get()).get('closed'));
    log('Imported paths and versions unchanged',after.size);
  }finally{
    await browser?.close();
    for(const v of people)await v.app?.gateway.close();
    await stopWorkers();
    await deleteApp(app);
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
if(require.main===module)run().catch(e=>{
  console.error('Offline transfer failed',e.code||e.name,e.stack.split('\n')
    .filter(l=>l.startsWith('    at ')&&l.includes('transfer-browser.js')).slice(0,4));
  process.exitCode=1;
});
