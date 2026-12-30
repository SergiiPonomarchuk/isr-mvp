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
const {namespace,lifetime}=require('./candidate');
const {pinned}=require('./generation');
const {newRound}=require('../../functions/sandbox/rounds');
const {PROJECT}=require('../../functions/sandbox/operations');
const hash=x=>createHash('sha256').update(x).digest('hex');
const root=path.resolve(process.argv[2]);
const manifest=fs.readFileSync(path.join(root,'manifest.json'));
const children=new Map();
const origin=port=>'http://127.0.0.1:'+port;
const claims=[];
function login(uid,remaining=lifetime){
  const cookie='bilim='+randomBytes(32).toString('hex');
  claims.push({uid,digest:hash(cookie),issued:Date.now()-lifetime+remaining});
  return cookie;
}
async function start(port,refuse=false){
  const env={GCLOUD_PROJECT:PROJECT,FIRESTORE_EMULATOR_HOST:'127.0.0.1:18169',
    BILIM_DATABASE:'(default)',BILIM_PORT:String(port),BILIM_ORIGIN:origin(port),
    BILIM_RUNTIME:'trial',BILIM_MANIFEST:hash(manifest)};
  for(const key of ['SystemRoot','TEMP','TMP'])if(process.env[key])env[key]=process.env[key];
  const proc=spawn(process.execPath,['--no-global-search-paths','server/scripts/stage3/candidate.js'],
    {env,cwd:root,windowsHide:true,stdio:['pipe','pipe','pipe']});
  children.set(port,proc);
  proc.stdin.end(JSON.stringify(claims));
  const ready=await new Promise(resolve=>{
    const timer=setTimeout(()=>resolve('timeout'),30000);
    proc.stdout.on('data',chunk=>{if(chunk.toString().includes('Ready')){clearTimeout(timer);resolve('ready');}});
    proc.once('exit',()=>{clearTimeout(timer);resolve('exit');});
  });
  assert.equal(ready,refuse?'exit':'ready','startup on '+port);
  if(refuse)assert.equal(proc.exitCode,1);
}
async function stop(port){
  const proc=children.get(port);
  if(proc?.exitCode===null&&!proc.signalCode){
    const done=once(proc,'exit');
    proc.kill();
    await done;
  }
  children.delete(port);
}
async function send(port,cookie,view,command,data={},expected=200){
  const response=await fetch(origin(port)+'/reader',{method:'POST',headers:{origin:origin(port),
    'content-type':'application/json',cookie,'x-sandbox-view':view||''},
    body:JSON.stringify({command,...data}),signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,expected,command+' returned '+response.status);
  return response.ok?response.json():null;
}
async function run(db,browser){
  guard(db);
  const p=15169,q=15170,topicId='53';
  const old=login('demo-a',45000),a=login('demo-a'),b=login('demo-b'),unknown=login('demo-x');
  const issue=db.doc('issues/53'),discussion=db.doc('discussions/53');
  const [archive,topic]=await db.getAll(issue,discussion);
  assert.equal(archive.get('status'),'in_process');
  assert.deepEqual(archive.get('isr_scores'),topic.get('isr_scores'));
  const round=db.doc('sandboxRounds/53'),marker=db.doc('sandboxPopulationTests/'+namespace);
  const ledger=db.doc('sandboxCohortBudgets/'+namespace+'-'+day(Date.now()));
  assert(!(await marker.get()).exists,'Use a fresh disposable cohort');
  await start(p,true);
  const batch=db.batch();
  batch.create(round,newRound(topicId,topic.get('isr_scores'),topic.get('topic'),
    archive.get('options').map(option=>option.label),Date.now()));
  batch.create(marker,{version:pinned});
  batch.create(ledger,{used:[0,0,0],closed:false});
  for(const uid of ['demo-a','demo-b'])batch.create(db.doc('sandboxAccess/'+uid),
    {enabled:true,invited:true,epoch:1,reviewer:uid==='demo-b'});
  await batch.commit();
  await Promise.all([start(p),start(q)]);
  assert.equal((await send(p,unknown,null,'identify')).view,null);
  await send(p,a,null,'enter',{},401);
  const prior=await send(p,old,null,'identify');
  const first=await send(p,old,prior.view,'adopt',{profileId:'4186'});
  const other=await send(q,b,null,'identify');
  const second=await send(q,b,other.view,'adopt',{profileId:'3976'});
  assert.equal((await send(q,old,prior.view,'session')).adoption.leaseId,first.leaseId);
  await send(q,b,other.view,'exportAudit',{leaseId:second.leaseId},403);
  await send(q,a,prior.view,'session',{},401);
  const used=async()=>(await ledger.get()).get('used')[0];
  const booked=await used();
  await stop(q);
  await start(q);
  assert.equal((await send(q,b,other.view,'session')).adoption.leaseId,second.leaseId);
  assert(await used()>booked);
  console.log('Shared sessions and ledger survived restart. Local entry and unknown login blocked.');
  await wait(Math.max(0,prior.until-Date.now()+100));
  await send(q,old,prior.view,'renew',{leaseId:first.leaseId},401);
  const fresh=await send(p,a,null,'identify');
  assert.notEqual(fresh.view,prior.view);
  const back=(await send(q,a,fresh.view,'session')).adoption;
  assert(back.leaseId===first.leaseId&&back.expiresAt===first.expiresAt);
  console.log('15-minute credential expired. Same adoption, fresh session and view.');
  const denied=[],errors=[];
  async function open(port,cookie,section){
    const page=await browser.newPage();
    page.setDefaultTimeout(16000);
    const url=origin(port);
    await page.context().addCookies([{name:'bilim',value:cookie.slice(6),url,httpOnly:true}]);
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===url)return route.continue();
      denied.push('external');return route.abort();
    });
    page.on('pageerror',()=>errors.push('script error'));
    page.on('response',r=>{if(!r.ok()&&r.url()===url+'/reader')
      console.log('Refusal',r.request().postDataJSON().command,r.status());});
    await page.goto(url);
    const f=page.frameLocator('#reader'),get=selector=>f.locator('#section-modal-body '+selector);
    await f.locator('#sandbox-refresh').waitFor();
    await f.locator('.dash-card[data-section='+section+']').click();
    await get('[data-topic-id="53"]').click();
    const button=name=>f.getByRole('button',{name,exact:true});
    return {page,f,get,button,confirm:()=>f.locator('dialog[open]').getByRole('button',{name:'Confirm',exact:true}).click()};
  }
  async function vote(port,cookie){
    const ui=await open(port,cookie,'voting');
    await ui.get('input[name=voting-option]').first().check();
    await ui.button('Vote').click();
    await ui.confirm();
    await ui.get('#decision-panel').filter({hasText:'profile’s vote'}).waitFor();
    await ui.page.close();
    console.log('Ballot accepted',port);
  }
  await vote(p,a);
  await stop(p);
  await start(p);
  await send(q,a,fresh.view,'release',{leaseId:first.leaseId});
  const switched=await send(q,a,fresh.view,'adopt',{profileId:'3062'});
  await send(q,a,fresh.view,'ballot',{leaseId:switched.leaseId,topicId,choice:0,revision:1,operationId:randomUUID()},403);
  await send(q,a,fresh.view,'release',{leaseId:switched.leaseId});
  const restored=await send(q,a,fresh.view,'adopt',{profileId:'4186'});
  await vote(q,b);
  assert.deepEqual((await round.get()).get('ballots'),{4186:0,3976:0});
  for(const [port,cookie] of [[p,a],[q,b]]){
    const ui=await open(port,cookie,'voting');
    await ui.get('#round-support:enabled').click();
    if(port===q){
      await ui.confirm();
      await ui.get('#decision-panel').filter({hasText:'Frozen winner'}).waitFor();
    }else await ui.get('#round-support').filter({hasText:'Withdraw support'}).waitFor();
    await ui.page.close();
  }
  const frozen=(await round.get()).get('result');
  assert.equal(frozen.winner,0);
  assert.equal(frozen.counted,2);
  assert.equal((await round.collection('trialAccounts').get()).size,2);
  console.log('Round #53 frozen, switched-profile vote denied. Share',frozen.share);
  const performer=await open(p,a,'tasks');
  await performer.get('.manual-task summary').click();
  await performer.f.getByLabel('Task description').fill('Report the decision to all participants');
  await performer.button('Create task').click();
  await performer.get('.task-item-card [placeholder="Progress note"]').fill('Decision summary delivered to the public.');
  await performer.get('.task-item-card .task-status-checkbox').click();
  await performer.get('.task-tools').filter({hasText:'1 of 1 tasks complete'}).waitFor();
  await performer.page.close();
  const reviewer=await open(q,b,'tasks');
  await reviewer.button('Review Contribution').click();
  const box=reviewer.f.locator('.contribution-dialog');
  await box.locator('textarea').first().fill('Synthetic exercise. Summary supplied to all members in one hour.');
  for(let i=0;i<5;i++)await box.locator('input').nth(i).fill('1');
  await reviewer.button('Add effect').click();
  await box.getByLabel('Taxonomy item').selectOption('1.1.1.a');
  await box.getByLabel('Signed effect').selectOption('40');
  await box.locator('article textarea').fill('Synthetic control for reviewed communication.');
  await reviewer.button('Approve assessment').click();
  await reviewer.f.getByText('Assessment approved for future publics.',{exact:true}).waitFor();
  await reviewer.page.close();
  assert.equal((await db.collection('sandboxContributionReviews').get()).size,1);
  assert.deepEqual((await round.get()).get('result'),frozen);
  assert(archive.updateTime.isEqual((await issue.get()).updateTime));
  assert(topic.updateTime.isEqual((await discussion.get()).updateTime));
  assert.deepEqual([denied,errors],[[],[]]);
  console.log('Manual task and independent review passed. History and result unchanged.');
  await db.doc('sandboxAccess/demo-b').update({enabled:false,epoch:2});
  await send(p,b,other.view,'session',{},401);
  await ledger.update({closed:true});
  await send(q,a,fresh.view,'renew',{leaseId:restored.leaseId},429);
  await send(p,a,fresh.view,'release',{leaseId:restored.leaseId});
  await send(q,a,fresh.view,'exit');
  await send(p,a,fresh.view,'session',{},401);
  console.log('Revocation, quota closure, release and shared logout passed.');
}
async function main(){
  guard({projectId:PROJECT});
  const app=initializeApp({projectId:PROJECT});
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.STAGE_CHROME});
    await run(getFirestore(app),browser);
  }finally{
    await browser?.close();
    for(const port of children.keys())await stop(port);
    await deleteApp(app);
  }
}
main().catch(e=>{
  console.error(e.name,e.message.split('\n')[0].slice(0,120),e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,3));
  process.exitCode=1;
});
