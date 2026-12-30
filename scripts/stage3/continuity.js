'use strict';
// Disposable loopback test only. Advance the lease and browser clocks,
// leaving HTTP, Firestore listeners and the watch timeout on real time.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {chromium}=require('playwright');
const {PROJECT,LEASE_MS}=require('../../functions/sandbox/operations');
const {service}=require('../stage2/service');
const {accountIdentity}=require('../stage2/account');
const {runtime,guard}=require('./cohort-runtime');
const {newRound}=require('../../functions/sandbox/rounds');
const {build}=require('./build');
const fs=require('node:fs'),path=require('node:path');
const origin='http://127.0.0.1:15169';
const minute=60000;
async function until(fn,label){
  for(let i=0;i<400;i++){if(await fn())return;await delay(50);}
  throw Error('Timeout waiting for '+label);
}
async function test(db,browser){
  guard(db);
  assert.equal((await db.listCollections()).length,0);
  const topicId='follow-'+randomUUID(),source='bilim';
  const users=['reader','writer'];
  const policy=uid=>db.doc('sandboxAccess/'+uid);
  const identities=new Map();
  const seed=db.batch();
  seed.create(db.doc('microcommunities/'+source),{microcommunity_id:source,issue_id:source,member_count:2});
  const start=Date.now()-LEASE_MS+35000;
  let offset=start-Date.now(),listening=0;
  const clock=()=>Date.now()+offset;
  seed.create(db.doc('discussions/'+source),{topic:'Seed',participants:['1','2'],creator_uid:'1',
    created_at:new Date(start).toISOString(),ends:'2026-12-09',isr_scores:{1:40,2:60},message_count:0});
  const title='Bilim garden';
  seed.create(db.doc('sandboxRounds/'+topicId),newRound(source,{'1':40,'2':60},title,[],start,
    {author:'1',location:'Bilim',description:'Garden access'}));
  const cookies=users.map((uid,i)=>{
    const cookie='exercise='+randomUUID(),name='Visitor '+(i+1);
    identities.set(cookie,{uid,sessionId:randomUUID(),name,verified:true,revoked:false,disabled:false,
      audience:PROJECT,issuer:'https://securetoken.google.com/'+PROJECT,provider:'google.com',expiresAt:Date.now()+2*60*minute});
    seed.create(policy(uid),{enabled:true,invited:true,epoch:1});
    seed.create(db.doc('users/'+(i+1)),{uid:i+1,displayName:name,sandboxEligible:true});
    seed.create(db.doc('microcommunity_members/'+source+'_'+(i+1)),{user_id:i+1,displayName:name,
      microcommunity_id:source,isr_score:i?60:40,relevance_score:.5,expertise_score:.3});
    return cookie;
  });
  const rt=runtime(db,randomUUID(),clock,false,{requirePolicy:true,budgetTime:()=>start,listening(){listening++;}});
  seed.create(rt.ledger(),{used:[0,0,0],closed:false});
  await seed.commit();
  const auth=accountIdentity({verify:req=>identities.get(req.headers.cookie),
    access:async uid=>(await policy(uid).get()).data(),inviteOnly:true,logout:req=>identities.delete(req.headers.cookie)});
  const dir=path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lease-')),'account');
  const {assets}=build(dir,'account',15169);
  const files=new Map(Object.entries(assets).map(([p,m])=>[p,fs.readFileSync(path.join(dir,m.file))]));
  const server=service(db,files,origin,auth,rt).listen(15169,'127.0.0.1');
  await once(server,'listening');
  const page=await (await browser.newContext()).newPage();
  const send=async(i,command,fields={},expected=200)=>{
    const r=await fetch(origin+'/reader',{method:'POST',headers:{origin,cookie:cookies[i],
      'content-type':'application/json','x-sandbox-view':views[i]||''},body:JSON.stringify({command,...fields})});
    assert.equal(r.status,expected,command+' returned '+r.status);
    const raw=await r.text();
    return raw?JSON.parse(raw):{};
  };
  const views=[];
  let lost=false,drop=false,remote=0,renewals=0,watchCount=0;
  try{
    for(const i of [0,1])views[i]=(await send(i,'identify')).view;
    const binding=await send(0,'adopt',{profileId:'1'});
    const {leaseId}=await send(1,'adopt',{profileId:'2'});
    const post=text=>send(1,'post',{topicId,leaseId,text,operationId:randomUUID()});
    if(process.argv.includes('--burst'))return await require('./reconnect')({
      page,origin,policy:policy('reader'),identify:async()=>{views[0]=(await send(0,'identify')).view;},cookie:cookies[0],binding,topicId,post,send,until,clock,ledger:rt.ledger(),
      listening:()=>listening,advance:()=>{offset+=10*minute;}
    });
    const status=[];
    await page.clock.install({time:new Date(clock())});
    await page.context().addCookies([{name:'exercise',value:cookies[0].split('=')[1],url:origin,httpOnly:true}]);
    await page.route('**/*',async route=>{
      const req=route.request();
      if(new URL(req.url()).origin!==origin){remote++;return route.abort();}
      if(req.url()===origin+'/reader'&&req.postDataJSON().command==='watch'){
        watchCount++;
        if(drop){
          drop=false;
          const response=await route.fetch({timeout:110000});
          assert.deepEqual(await response.json(),{changed:true});
          lost=true;
          return route.abort('connectionreset');
        }
      }
      return route.continue();
    });
    page.on('response',r=>{
      if(r.url()!==origin+'/reader')return;
      const cmd=r.request().postDataJSON().command;
      if(cmd==='renew'&&r.ok())renewals++;
      status.push(cmd+' '+r.status());
    });
    try{
      await page.goto(origin);
      const frame=page.frameLocator('#reader');
      await frame.locator('#sandbox-refresh').waitFor({timeout:20000});
      await frame.locator('.dash-card[data-section=chat]').click();
      await frame.locator('#section-modal-body [data-topic-id="'+topicId+'"]').click({timeout:10000});
      await until(()=>listening===1,'initial watch');
      async function advance(){
        offset+=10*minute;
        await page.clock.fastForward(10*minute);
        await send(1,'renew',{leaseId});
        await until(async()=>(await db.doc('sandboxAdoptions/reader').get()).get('expiresAt')>clock()+28*minute,'lease extension');
        const next=(await db.doc('sandboxAdoptions/reader').get()).data();
        assert.equal(next.leaseId,binding.leaseId);
        assert(next.expiresAt>clock()+28*minute);
      }
      for(let i=1;i<=3;i++){await advance();await until(()=>renewals===i,'renewal');}
      assert(clock()>binding.expiresAt);
      await delay(Math.max(0,binding.expiresAt-Date.now()+500));
      console.log('Original lease boundary crossed. Three renewals, unchanged lease.');
      drop=true;
      await post('Garden gate opened');
      const visible=text=>frame.locator('#section-modal-body .topic-message-card').filter({hasText:text}).first().waitFor({timeout:16000});
      await visible('Garden gate opened');
      await until(()=>listening>=2,'second watch');
      await post('Paths repaired');
      await until(()=>lost,'dropped response');
      await visible('Paths repaired');
      await until(()=>listening>=3,'reconnected watch');
      console.log('Visible delivery and lost-response recovery passed.');
      for(let i=4;i<=6;i++){await advance();await until(()=>renewals===i,'later renewal');}
      await post('Inspection finished');
      await visible('Inspection finished');
      await until(()=>listening>=4,'hour watch');
      for(const text of ['Garden gate opened','Paths repaired','Inspection finished'])
        assert.equal(await frame.locator('#section-modal-body .topic-message-card').filter({hasText:text}).count(),1);
      await policy('reader').update({enabled:false,epoch:2});
      await until(()=>status.includes('watch 401'),'revocation');
      await until(()=>page.locator('#reader').count().then(n=>!n),'private frame removal');
      await post('Private follow-up');
      await send(0,'session',{},401);
      await policy('reader').update({enabled:true,epoch:3});
      await send(0,'session',{},401);
      views[0]=(await send(0,'identify')).view;
      const data={leaseId:binding.leaseId,topicId};
      await send(0,'watch',{...data,version:0},403);
      assert.equal((await send(0,'detail',{...data,kind:'latest'})).rows.length,4);
      await send(0,'release',{leaseId:data.leaseId});
      const next=await send(0,'adopt',{profileId:'1'});
      assert.notEqual(next.leaseId,data.leaseId);
      await send(0,'watch',{...data,version:0},401);
      await send(0,'watch',{...data,leaseId:next.leaseId,version:0},403);
      offset+=LEASE_MS+1;
      await send(0,'renew',{leaseId:next.leaseId},401);
      assert.equal((await send(0,'session')).adoption,null);
      assert.equal(remote,0);
      console.log('Revocation, regrant, lease replacement and expiry passed.',{renewals,watchCount,remote});
    }catch(e){console.log('HTTP trace',status.slice(-18),{listening,watchCount,lost});throw e;}
  }finally{
    await page.context().close();
    server.closeAllConnections();
    server.close();
  }
}
async function main(){
  guard({projectId:PROJECT});
  const app=initializeApp({projectId:PROJECT});
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
    await test(getFirestore(app),browser);
  }finally{await browser?.close();await deleteApp(app);}
}
main().catch(e=>{console.error(e.message.slice(0,140),e.stack.split('\n').filter(s=>s.includes(' at ')).slice(0,3));process.exitCode=1;});
