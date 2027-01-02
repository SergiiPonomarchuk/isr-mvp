'use strict';
// Test driver only. Neither this file nor the browser tools ship in the package.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createHash,randomBytes,randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {guard,day}=require('./cohort-runtime');
const review=process.argv.includes('--review');
const compare=process.argv.includes('--compare');
const optimized=process.argv.includes('--optimized');
const refresh=process.argv.includes('--refresh');
if(refresh&&!optimized)assert.deepEqual(process.argv.slice(4),['--review','--refusal-only','--compare','--refresh']);
if(optimized)assert.deepEqual(process.argv.slice(3),refresh?
  ['--review','--optimized','--refresh']:['--review','--optimized']);
const {collect,headroom}=require('./hour-costs');
const report={},outcomes={};
if(compare)assert(review&&process.argv.includes('--refusal-only'));
const bridge=review?require('./review-transport'):null;
const {lifetime}=require('./candidate');
const namespace=review?require('./cohort-runtime').pairedId:require('./candidate').namespace;
const {pinned}=require('./generation');
const {newRound}=require('../../functions/sandbox/rounds');
const {PROJECT}=require('../../functions/sandbox/operations');
const hash=x=>createHash('sha256').update(x).digest('hex');
const root=path.resolve(process.argv[2]),fallback=optimized?root:path.resolve(process.argv[3]);
const {inputFor,expected}=require('./population');
if(!optimized)assert.notEqual(root,fallback);
const ports=[15169,15170],minute=60000;
const elapsed=()=>Math.round(performance.now()/1000);
const log=(...a)=>console.log(elapsed(),...a);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sdk=[0,0,0];
let boots=0,cpu=0,peak=0,stale=0;
const manifest=fs.readFileSync(path.join(root,'manifest.json'));
// Pin both independent processes to the optimized review for all five cycles.
if(optimized){
  const {revision}=require('./review-build').inspect(root,refresh?2:1);
  assert.equal(revision,refresh?'b78c13fcda7f720fb2b2e5371a860b9d58fe14265f7c5df3ad898c2916aaa477':
    '820d64e49d72880fed925bf1e2dcb27e37f44a7395e224fdd1843e52c61f5e44');
  log('Optimized review',revision);
}else if(review)require('./review-build').check(fallback,root,refresh);
else assert(manifest.equals(fs.readFileSync(path.join(fallback,'manifest.json'))));
const children=new Map();
const origin=port=>review?bridge.origin:'http://127.0.0.1:'+port;
const claims=[];
function login(uid){
  const cookie='bilim='+randomBytes(32).toString('hex');
  claims.push({uid,digest:hash(cookie),issued:Date.now()});
  return cookie;
}
async function start(port,cwd){
  if(review){
    children.set(port,await bridge.start(cwd,Number(cwd===root)+Number(refresh)));
    boots++;
    return;
  }
  const env={GCLOUD_PROJECT:PROJECT,FIRESTORE_EMULATOR_HOST:'127.0.0.1:18169',
    BILIM_HOUR_PROBE:'1',BILIM_DATABASE:'(default)',BILIM_PORT:String(port),BILIM_ORIGIN:origin(port),
    BILIM_RUNTIME:'trial',BILIM_MANIFEST:hash(manifest)};
  for(const key of ['SystemRoot','TEMP','TMP'])if(process.env[key])env[key]=process.env[key];
  const proc=spawn(process.execPath,['--no-global-search-paths','--require',require.resolve('./worker-observer'),'server/scripts/stage3/candidate.js'],
    {env,cwd,windowsHide:true,stdio:['pipe','pipe','ignore','ipc']});
  children.set(port,proc);
  proc.stdin.end(JSON.stringify(claims));
  const ready=await new Promise(resolve=>{
    const timer=setTimeout(()=>resolve('timeout'),120000);
    proc.stdout.on('data',chunk=>{if(chunk.toString().includes('Ready')){clearTimeout(timer);resolve('ready');}});
    proc.once('exit',()=>{clearTimeout(timer);resolve('exit');});
  });
  assert.equal(ready,'ready','startup on '+port);
  boots++;
}
async function stop(port){
  const proc=children.get(port);
  if(review)await proc?.stop();
  else if(proc?.exitCode===null&&!proc.signalCode){
    const done=once(proc,'exit');
    proc.kill();
    await done;
  }
  children.delete(port);
}
async function send(port,cookie,view,command,data={},expected=200){
  const response=await fetch(origin(port)+'/reader',{method:'POST',headers:{origin:origin(port),
    'content-type':'application/json',cookie,'x-sandbox-view':view||''},
    body:JSON.stringify({command,...data}),signal:AbortSignal.timeout(110000)});
  if(response.status!==expected)console.error(command,response.status,'expected',expected);
  assert.equal(response.status,expected);
  return response.ok?response.json():null;
}

async function sample(final=false){
  let total=sdk.slice(),rss=0;
  for(const proc of children.values()){
    let v;
    if(review){
      v=await proc.ask({stats:true});
      assert.equal(v.refused,0);
    }else{
      const report=once(proc,'message',{signal:AbortSignal.timeout(12000)});
      proc.send('measure');
      [v]=await report;
    }
    total=add(total,v.totals);
    rss+=v.rss;
    if(final){
      v.totals.forEach((x,i)=>sdk[i]+=x);
      cpu+=v.cpu.user+v.cpu.system;
      if(optimized){
        collect(report,v.buckets);
        collect(outcomes,v.outcomes);
      }
      stale+=v.stale||0;
    }
  }
  peak=Math.max(peak,rss);
  return total;
}
const stats={},faults=[];
function count(command,status){
  const key=command+'-'+status;
  stats[key]=(stats[key]||0)+1;
}
async function pageFor(browser,v,interrupt){
  // Playwright's serviceWorkers:block injects a navigator.serviceWorker
  // access that throws in the opaque frame. Preserve the frame restrictions
  // and check the package never starts a worker in the fresh context.
  const page=await browser.newPage();
  page.context().on('serviceworker',()=>faults.push('unexpected worker'));
  v.page=page;
  const url=origin(v.port);
  page.setDefaultTimeout(30000);
  if(!review)await page.context().addCookies([{name:'bilim',value:v.cookie.slice(6),url,httpOnly:true}]);
  await page.context().route('**/*',async route=>{
    const req=route.request();
    if(new URL(req.url()).origin!==url){faults.push('remote');return route.abort();}
    if(review){
      try{
        const alt=ports.find(p=>p!==v.port);
        const worker=children.get(req.url().endsWith('/session/challenge')?alt:v.port);
        const isWatch=req.url()===url+'/reader'&&req.postDataJSON().command==='watch';
        if(isWatch)v.watches++;
        const response=await bridge.route(worker,v,req);
        if(isWatch&&interrupt&&response.status===200&&JSON.parse(response.body).changed){
          interrupt=false;
          v.dropped=true;
          return route.abort('connectionreset');
        }
        if(![200,401,429].includes(response.status))log('Browser status',new URL(req.url()).pathname,response.status);
        return await route.fulfill(response);
      }catch(error){
        if(!page.isClosed()){
          log('Transport failure',new URL(req.url()).pathname,error.name);
          faults.push('transport');
          await route.abort().catch(()=>{});
        }
      }
      return;
    }
    if(req.url()===url+'/reader'){
      const cmd=req.postDataJSON().command;
      if(cmd==='watch'){
        v.watches++;
        if(interrupt){
          interrupt=false;
          try{
            const response=await route.fetch({timeout:110000});
            if(response.ok()&&(await response.json()).changed)v.dropped=true;
          }catch{faults.push('watch interruption');}
          return route.abort('connectionreset');
        }
      }
    }
    return route.continue();
  });
  page.on('response',r=>{
    if(r.url()!==url+'/reader')return;
    const cmd=r.request().postDataJSON().command;
    count(cmd,r.status());
    if(review&&r.status()>=500)faults.push('server refusal');
    if(!r.ok()&&r.status()!==401)log('Browser',v.port,cmd,r.status());
    if(cmd==='renew'&&r.ok())v.renewed++;
    if(cmd==='watch'&&r.ok())v.completed++;
  });
  page.on('pageerror',error=>{
    // Never copy exception text or arbitrary URLs from a page.
    const site=error.stack?.match(/127\.0\.0\.1:151(?:69|70)\/([a-z0-9_./-]+:\d+:\d+)/i)?.[1];
    const kind=['ReferenceError','TypeError','SecurityError','SyntaxError','Error']
      .includes(error.name)?error.name:'script';
    const identifier=error.message.match(/^([A-Za-z_$][\w$]*) is not defined$/)?.[1];
    const code=[kind,site,identifier].filter(Boolean).join(' ');
    if(!faults.includes(code))log('Page error',code);
    faults.push(code);
  });
  return page;
}
async function open(browser,v,topicId,interrupt){
  const page=review?v.page:await pageFor(browser,v,interrupt);
  if(!review||!v.returning)await page.goto(origin(v.port));
  const frame=page.frameLocator('#reader');
  await frame.locator('#sandbox-refresh').waitFor();
  await frame.locator('.dash-card[data-section=chat]').click();
  await frame.locator('#section-modal-body [data-topic-id="'+topicId+'"]').click();
  v.input=frame.locator('#section-modal-body .topic-input-row input');
  await v.input.waitFor();
  v.frame=frame;
}
const until=async(predicate,label)=>{
  for(let i=0;i<420;i++){
    if(await predicate())return;
    await wait(250);
  }
  throw Error('Timeout '+label);
};
const fresh=()=>({operationId:randomUUID()});
async function run(db,browser){
  guard(db);
  const people=['4186','3976','3062','6277','6331','6930'].map((profileId,i)=>({
    profileId,uid:(review?'synthetic-hour':'demo-hour')+i,port:ports[i%2],watches:0,completed:0,renewed:0
  }));
  const [a,b,c,d,e,f]=people;
  const [issue,topic]=await db.getAll(db.doc('issues/53'),db.doc('discussions/53'));
  const scores=topic.get('isr_scores');
  assert.deepEqual(scores,issue.get('isr_scores'));
  assert(people.every(v=>scores[v.profileId]>0));
  const marker=db.doc('sandboxPopulationTests/'+namespace);
  const ledger=db.doc('sandboxCohortBudgets/'+namespace+'-'+day(Date.now()));
  assert(!(await marker.get()).exists);
  const round=db.doc('sandboxRounds/53');
  const batch=db.batch();
  batch.create(marker,{version:pinned});
  batch.create(ledger,{used:[0,0,0],closed:false});
  if(review){
    assert.equal((await db.collection('sandboxRounds').get()).size,76);
    assert.equal((await db.collection('user_vectors').select().get()).size,9150);
    assert.equal((await db.collection('sandboxRoster').get()).size,92);
    assert.deepEqual((await round.get()).get('weights'),scores);
  }else batch.create(round,newRound('53',scores,topic.get('topic'),issue.get('options').map(o=>o.label),Date.now()));
  for(const v of people)batch.create(db.doc('sandboxAccess/'+v.uid),
    {...(review?bridge.pair(v.uid):{}),enabled:true,invited:true,epoch:1,reviewer:v===b,owner:v===a});
  await batch.commit();
  const used=async()=>(await ledger.get()).get('used');
  const active=async()=>Object.values((await ledger.get()).get('watches')||{}).reduce((n,x)=>n+x.open.filter(w=>w.until>Date.now()).length,0);
  const mark=async phase=>log(phase,await used(),'SDK',await sample(),'open',await active());
  const call=(v,cmd,data={},status=200,port=v.port)=>{
    const input={...(!['session','profiles','identify','adopt','exit'].includes(cmd)?{leaseId:v.lease}:{}),...data};
    return review?bridge.call(children.get(port),v,cmd,input,status):send(port,v.cookie,v.view,cmd,input,status);
  };
  let generation=0,expires;
  async function boot(){
    if(review){
      // Mixed A/B, B/B rollout, A/A rollback, reverse mix, then B/B.
      const plan=optimized?[root,root]:[[fallback,root],[root,root],[fallback,fallback],[root,fallback],[root,root]][generation];
      await Promise.all(ports.map((p,i)=>start(p,plan[i])));
      for(const v of people){
        const old=v.view;
        const other=ports.find(p=>p!==v.port);
        if(old)await call(v,'session',{},401,other);
        v.context=randomUUID();
        v.returning=!!old;
        const page=await pageFor(browser,v,generation===0&&v===f);
        await page.goto(bridge.origin);
        await page.locator('#consent').check();
        const session=page.waitForResponse(r=>r.url()===bridge.origin+'/reader'&&
          r.request().postDataJSON().command==='session'&&r.ok());
        await page.locator('#continue').click();
        await session;
        await page.waitForLoadState('networkidle');
        assert(v.cookie&&v.csrf&&v.view&&v.view!==old);
        if(old){
          const current=(await call(v,'session',{},200,other)).adoption;
          assert(current.leaseId===v.lease&&current.expiresAt===v.deadline);
        }
      }
      expires=Math.max(...people.map(v=>v.until));
      generation++;
      await mark('Paired logins '+generation+' '+plan.map(x=>x===root?'B':'A').join('/'));
      return;
    }
    const before=await used();
    claims.length=0;
    for(const v of people){
      if(generation===1)await wait(1000);
      v.cookie=login(v.uid);
    }
    expires=claims.at(-1).issued+lifetime;
    const rollback=generation===2;
    await Promise.all(ports.map(port=>start(port,rollback?fallback:root)));
    const after=await used();
    assert(after[0]>=before[0]+6&&after[1]===before[1]+2&&after[2]===before[2]);
    assert.deepEqual(after,await sample());
    for(const v of people){
      const old=v.view;
      if(old)await call(v,'session',{},401);
      v.view=(await call(v,'identify')).view;
      assert(v.view&&v.view!==old);
      if(old){
        const current=(await call(v,'session',{},200,ports.find(p=>p!==v.port))).adoption;
        assert(current.leaseId===v.lease&&current.expiresAt===v.deadline);
      }
    }
    generation++;
    await mark(rollback?'Compatible rollback':'Fresh logins '+generation);
  }
  async function expire(){
    await wait(Math.max(0,expires-Date.now()+10000));
    for(const v of people){
      await call(v,'renew',{},401);
      const adoption=await db.doc('sandboxAdoptions/'+v.uid).get();
      assert.equal(adoption.get('leaseId'),v.lease);
      v.deadline=adoption.get('expiresAt');
      assert(v.deadline>Date.now());
    }
    for(const v of people)await v.page.close();
    await until(async()=>!await active(),'settlement');
    if(review){
      const {removed}=await children.get(ports[0]).ask({cleanup:true});
      log('Expired records removed',removed);
    }
    await mark('Expired logins denied');
    if(review)assert.deepEqual(await used(),await sample());
    await sample(true);
    await Promise.all(ports.map(stop));
  }
  // Verify the previous installation starts before investing an hour.
  if(!review){
  claims.push({uid:'demo-probe',issued:Date.now(),digest:hash(randomBytes(32))});
  await start(ports[1],fallback);
  await sample(true);
  await stop(ports[1]);
  log('Previous installation startup passed');
  }
  await boot();
  // Closed admission before either worker has a cached roster. Check that
  // the rejected request paid for its policy, session and view reads too.
  await ledger.update({closed:true});
  const before=await used();
  await call(a,'profiles',{directory:true},429);
  assert.deepEqual(await used(),add(before,review?[1,1,0]:[5,2,0]));
  assert.deepEqual(await used(),await sample());
  await call(a,'identify',{},429);
  assert.deepEqual(await used(),add(before,review?[2,2,0]:[7,3,0]));
  assert.deepEqual(await used(),await sample());
  await ledger.update({closed:false});
  await mark('Rejected cold request and denied view reconciled');
  if(review){
    await call(e,'exportAudit',{},403);
    await call(a,'reviewContribution',{},403);
  }
  let directory;
  for(const v of people){
    const listing=await call(v,'profiles',{directory:true});
    assert.equal(listing.profiles.length,9150);
    const signature=hash(JSON.stringify(listing.profiles));
    directory??=signature;
    assert.equal(signature,directory);
    if(v===a||v===b)await mark('Cold directory '+v.port);
  }
  for(const v of people){
    const binding=await call(v,'adopt',{profileId:v.profileId});
    v.lease=binding.leaseId;
    v.original=binding.expiresAt;
  }
  const {topicId}=await call(a,'createFollowUp',{topicId:'53',...fresh(),title:'Bilim hour',
    description:'Library access',location:'Bilim',options:[]});
  if(compare)await require('./compare-reads').compare({people,ports,topicId,call,used,sample,log});
  if(refresh&&!optimized)await require('./refresh-reads').refreshReads({people,ports,call,used,sample,log,active,
    worker:async i=>(await children.get(ports[i]).ask({stats:true})).totals});
  async function tabs(){
    for(const v of people)await open(browser,v,topicId,generation===1&&v===f);
    await until(async()=>await active()===6,'six watches');
    await mark('Six active discussions');
  }
  await tabs();
  if(review)await call(a,'watch',{topicId,version:0},429,b.port);
  const startTime=performance.now(),started=Date.now();
  // A suspended workstation is an interruption, never evidence of a full hour.
  let last=started,maxGap=0;
  const timer=setInterval(()=>{
    const now=Date.now();
    maxGap=Math.max(maxGap,now-last);
    last=now;
  },10000);
  timer.unref();
  log('Clock started',new Date(started).toISOString());
  const later=async ms=>wait(Math.max(0,ms-(performance.now()-startTime)));
  const draft='Unsent accessible entrance note';
  await f.input.fill(draft);
  await wait(2000);
  const post={...fresh(),topicId,text:'Library entrance'};
  const first=await call(a,'post',post);
  assert.equal((await call(a,'post',post,200,b.port)).id,first.id);
  for(const v of people){
    const card=v.frame.locator('#section-modal-body .topic-message-card').filter({hasText:post.text});
    await card.first().waitFor();
    assert.equal(await card.count(),1);
  }
  assert(f.dropped);
  await until(async()=>await active()===6,'reconnect');
  await wait(1600);
  assert.equal((await db.collection('sandboxActivity').where('operationId','==',post.operationId).get()).size,1);
  assert.equal(await f.input.inputValue(),draft);
  await f.input.fill('');
  await mark('Lost notification, replay and draft recovery');

  for(const [v,revision] of [[a,0],[b,1]])await call(v,'ballot',{
    ...fresh(),topicId:'53',revision,choice:0});
  for(const [v,revision] of [[a,2],[b,3]]){
    const op={...fresh(),topicId:'53',revision,confirm:false};
    if((await call(v,'support',op)).confirm)await call(v,'support',{...op,confirm:true});
  }
  const frozen=(await round.get()).get('result');
  assert(frozen.winner===0&&frozen.counted===2);
  const {taskId}=await call(a,'addTask',{topicId:'53',...fresh(),step:'Notify residents',assignee:'4186',deadline:null});
  const target={topicId:'53',taskId};
  await call(a,'completeTask',{...target,...fresh(),revision:0,results:'Delivered'});
  const {sourceHash}=await call(b,'contributionEvidence',target);
  await call(b,'reviewContribution',{...target,...fresh(),sourceHash,evidence:'Synthetic delivery',
    effects:[{item:'1.1.1.a',score:40,reason:'Delivered a summary'}],
    operands:{time_hours:1,experience_normal:1,experience_person:1,experience_min:1,result:1}});
  await mark('Vote, task and independent review');
  const input=inputFor('Bilim');
  const checked=await call(c,'checkMr1',input);
  assert(checked.eligibleCount===9150&&checked.memberCount===expected.Bilim.total);
  const published=await call(c,'createMr1',{...input,draftId:checked.draftId,reviewed:true});
  const publication=db.doc('sandboxRounds/'+published.topicId);
  assert.equal((await publication.get()).get('members').length,243);
  await mark('Bilim publication');
  const edit=(await call(d,'dashboard')).profile.edit;
  const save={...fresh(),revision:edit.revision,source:edit.source,group:'values',
    values:{values_description:'Synthetic later edit'}};
  assert((await call(d,'saveProfile',save)).saved);
  await mark(optimized?'Save before restart':'Save before rollback');
  async function replyAndReact(){
    const reply=await call(b,'post',{...fresh(),topicId,parentID:first.id,text:'Meeting confirmed'});
    await d.frame.locator('.topic-message-card').filter({hasText:'Meeting confirmed'}).first().waitFor();
    await wait(2500);
    await call(e,'react',{...fresh(),topicId,messageId:reply.id,type:'good',add:true});
    await wait(2000);
    await mark('Reply and reaction');
    if(compare){
      // A transiently open slot alone cannot prove the tab refreshed.
      await until(async()=>await active()===6,'watches after reaction');
      await wait(2500);
      await until(async()=>await active()===6,'settled watches');
      await mark('Recovered discussion watches');
    }
  }
  if(compare)await replyAndReact();
  const diagnostic=process.argv.includes('--refusal-only');
  if(diagnostic){
    log('Short refusal diagnostic only. No timing or expiry result.');
    for(const v of people)if(v!==f)await v.page.close();
    await wait(3000);
  }else await timedReturn();
  async function timedReturn(){
    for(let cycle=1;cycle<=4;cycle++){
      for(const left of [9,3]){
        await wait(Math.max(0,expires-Date.now()-left*minute));
        for(const v of people){
          const resume=v.page.locator('#notification-pause button');
          if(await resume.isVisible()){
            log('Manual Resume',v.port);
            await resume.click();
            await wait(1000);
          }
        }
        await mark('Cycle '+cycle+' remaining minutes '+left);
        log('Per-tab watch completions',people.map(v=>v.completed),'renewals',people.map(v=>v.renewed));
      }
      assert(maxGap<60000,'Workstation interrupted');
      await expire();
      await boot();
      if(generation===3){
        assert((await call(d,'saveProfile',save)).saved);
        assert.equal((await call(d,'dashboard')).profile.values_description,save.values.values_description);
        assert.equal((await db.collection('sandboxActivity').where('operationId','==',save.operationId).get()).size,1);
        assert.deepEqual((await round.get()).get('result'),frozen);
        await mark((optimized?'Restart':'Rollback')+' replay, later edit and frozen vote verified');
      }
      if(generation===5){
        // All six return via session. Only the draft probe needs a new page.
        if(review)for(const v of people)if(v!==f)await v.page.close();
        await open(browser,f,topicId,false);
        break;
      }
      await tabs();
      if(generation===2){
        await replyAndReact();
      }
    }
    await later(60*minute+100);
    const duration=(performance.now()-startTime)/1000;
    await mark('Timed interval complete');
    log('Duration seconds',duration,'wall',Math.round((Date.now()-started)/1000));
    log('Longest heartbeat interval ms',maxGap);
    assert(duration>=3600&&Date.now()-started>=3600000&&maxGap<60000);
    assert(people.every(v=>v.deadline>v.original));
    assert(people.every(v=>v.renewed===4));
    assert.equal((await call(c,'profiles',{directory:true})).profiles.length,9150);
    await mark('Additional cold directory accepted');
  }
  clearInterval(timer);
  await f.input.fill(draft);
  const messages=db.collection('sandboxThreads/'+topicId+'/posts');
  const prior=(await messages.get()).size;
  assert.equal(prior,diagnostic&&!compare?1:2);
  await ledger.update({closed:true});
  const attempts=[];
  f.page.on('request',r=>{
    if(r.url()===origin(f.port)+'/reader'&&r.postDataJSON().command==='post')
      attempts.push(r.postDataJSON().operationId);
  });
  const refused=f.page.waitForResponse(r=>r.url()===origin(f.port)+'/reader'&&
    r.request().postDataJSON().command==='post'&&r.status()===429);
  await f.frame.locator('#section-modal-body .topic-send-btn').click();
  await refused;
  await wait(2000);
  const retained=await f.input.isVisible()&&await f.input.inputValue({timeout:1500}).catch(()=>null)===draft;
  const guidance=await f.frame.getByText(/Request limit reached.*operator.*draft/).first().isVisible();
  const reload=await f.page.getByText(/Dashboard unavailable.*Reload/).first().isVisible();
  log('Refusal retained draft',retained,'retry guidance',guidance,'reload guidance',reload);
  assert.equal((await messages.get()).size,prior);
  assert(retained&&guidance&&!reload,'Draft or retry guidance lost');
  assert.equal(attempts.length,1);
  await f.frame.getByRole('button',{name:'Refresh messages',exact:true}).click();
  await f.frame.getByText(/Refresh unavailable/).first().waitFor();
  assert.equal(await f.input.inputValue(),draft);
  await ledger.update({closed:false});
  await wait(1000);
  assert.equal(attempts.length,1,'Unrequested replay');
  await f.frame.locator('#section-modal-body .topic-send-btn').click();
  await f.frame.locator('.topic-message-card').filter({hasText:draft}).first().waitFor();
  assert.equal(await f.input.inputValue(),'');
  assert.equal(attempts.length,2);
  assert(attempts[0]&&attempts[0]===attempts[1]);
  assert.equal((await messages.get()).size,prior+1);
  await ledger.update({closed:true});
  log('Manual retry retained the operation ID and saved exactly once');
  await f.page.close();
  await until(async()=>!await active(),'shutdown');
  await mark('Closed admission');
  for(const v of people){
    assert((await call(v,'release')).released);
    await call(v,'exit');
    await call(v,'session',{},401,ports.find(p=>p!==v.port));
  }
  assert.deepEqual((await round.get()).get('result'),frozen);
  assert(issue.updateTime.isEqual((await issue.ref.get()).updateTime));
  assert(topic.updateTime.isEqual((await topic.ref.get()).updateTime));
  assert.equal((await db.collection('sandboxCohortBudgets').get()).size,1);
  await mark('Released and signed out');
  const charges=await used();
  const observed=await sample(true);
  log('Final',JSON.stringify({boots,stale,charges,observed,overhead:observed.map((x,i)=>x-charges[i]),
    peakSampledWorkerMiB:Math.round(peak/1048576),workerCpuSeconds:Math.round(cpu/1e6),
    stats,faults,watches:people.map(v=>v.watches),renewals:people.map(v=>v.renewed)}));
  assert.deepEqual(faults,[]);
  assert.deepEqual(charges,observed,'Unreconciled worker operations');
  if(optimized){
    assert.equal(boots,10);
    log('Settled requests, reads, writes, deletes',JSON.stringify(report));
    log('Request outcomes',JSON.stringify(outcomes));
    const capacity=headroom(report,observed);
    assert.deepEqual(headroom(outcomes,observed),capacity);
    const calls=rows=>Object.values(rows).reduce((sum,row)=>sum+row[0],0);
    assert.equal(calls(outcomes),calls(report));
    assert(!outcomes.unexpected,'Unexpected worker response');
    log('Daily capacity',JSON.stringify(capacity));
  }
}
async function main(){
  guard({projectId:PROJECT});
  const app=initializeApp({projectId:PROJECT});
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1']});
    await run(getFirestore(app),browser);
  }finally{
    await browser?.close();
    for(const port of children.keys())await stop(port);
    await deleteApp(app);
  }
}
main().catch(e=>{
  console.error(e.name,e.code||'failure',e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,3));
  process.exitCode=1;
});
