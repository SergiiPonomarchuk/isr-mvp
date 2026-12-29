'use strict';
// Disposable offline acceptance. Never start this script against a preview.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {isDeepStrictEqual:equal}=require('node:util');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {readers}=require('../stage2/read');
const {service}=require('../stage2/service');
const {accountIdentity}=require('../stage2/account');
const {runtime,guard}=require('./cohort-runtime');
const {pinned,inputFor,expected}=require('./population');
const {build}=require('./build');
const fs=require('node:fs'),path=require('node:path');
const origin=port=>'http://127.0.0.1:'+port;
const sessions=new Map(),roles=new Map();
const authority={inviteOnly:true,verify:req=>sessions.get(req.headers.cookie),
  access:uid=>roles.get(uid),logout:req=>sessions.delete(req.headers.cookie)};
const fresh=()=>({operationId:randomUUID()});
function client(port,uid=randomUUID()){
  const cookie='exercise='+randomUUID();
  const info={uid,sessionId:randomUUID(),name:'Test participant',expiresAt:Date.now()+3600000,
    issuer:'https://securetoken.google.com/'+PROJECT,audience:PROJECT,provider:'google.com',
    disabled:false,revoked:false,verified:true};
  sessions.set(cookie,info);
  if(!roles.has(uid))roles.set(uid,{enabled:true,invited:true});
  let view,leaseId;
  async function send(command,fields={},expected=200,from=origin(port)){
    const scoped=!['identify','adopt','session','profiles','exit'].includes(command);
    const res=await fetch(origin(port)+'/reader',{method:'POST',headers:{origin:from,cookie,
      connection:'close','content-type':'application/json','x-sandbox-view':view||''},
      body:JSON.stringify({command,...(scoped?{leaseId}:{}),...fields})});
    const raw=await res.text();
    if(expected===null)return {status:res.status,data:raw?JSON.parse(raw):null};
    if(![].concat(expected).includes(res.status))throw Error(command+' expected '+expected+' got '+res.status);
    if(res.status!==200)return;
    if(command!=='moderationAudit')assert(!raw.includes('Test participant')&&!raw.includes('Test renamed')&&
      !raw.includes(uid)&&!raw.includes('accountUid'),'Identity leak in '+command);
    const result=JSON.parse(raw);
    if(command==='identify')view=result.view;
    if(command==='adopt')leaseId=result.leaseId;
    if(command==='session'&&result.adoption)leaseId=result.adoption.leaseId;
    return result;
  }
  return {send,info,role:roles.get(uid),adopt:id=>send('adopt',{profileId:id}),
    restore:async()=>{await send('identify');return (await send('session')).adoption;},
    get lease(){return leaseId;},cookie};
}
async function launch(db,id,port,clock){
  guard(db);
  assert([15169,15170].includes(port));
  const rt=runtime(db,id,clock,port===15170);
  const dir=path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cohort-')),'account');
  const manifest=build(dir,'account',port);
  const files=new Map(Object.entries(manifest.assets).map(([p,m])=>[p,fs.readFileSync(path.join(dir,m.file))]));
  const server=service(db,files,origin(port),accountIdentity(authority),rt).listen(port,'127.0.0.1');
  await once(server,'listening');
  return {...rt,stop:()=>server.listening?new Promise(resolve=>server.close(resolve)):Promise.resolve()};
}
async function fixture(db,id,ids){
  const source='cohort-'+id;
  const weights=Object.fromEntries(ids.slice(0,5).map((p,i)=>[p,[29,1,20,20,30][i]]));
  const batch=db.batch();
  batch.create(db.doc('discussions/'+source),{topic:'Exercise',creator_uid:ids[0],ends:'2026-12-09',
    created_at:new Date().toISOString(),participants:Object.keys(weights),isr_scores:weights,message_count:0});
  batch.create(db.doc('microcommunities/'+source),{microcommunity_id:source,issue_id:source,member_count:5});
  for(const p of Object.keys(weights)){
    const user=await db.doc('users/'+p).get();
    batch.create(db.doc('microcommunity_members/'+source+'_'+p),{user_id:Number(p),displayName:user.get('displayName'),
      microcommunity_id:source,isr_score:weights[p],relevance_score:.6,expertise_score:.4});
  }
  batch.create(db.doc('sandboxPopulationTests/'+id),{version:pinned});
  await batch.commit();
  return source;
}
async function board(db,source,ids,people){
  const [a,b,m,c,d,e]=people;
  const {topicId}=await a.send('createFollowUp',{...fresh(),topicId:source,title:'Bilim trial',
    description:'Safer access',location:'Bilim',options:[]});
  const ref=db.doc('sandboxRounds/'+topicId);
  const op=(revision,fields={})=>({...fresh(),topicId,revision,...fields});
  await e.send('detail',{topicId,kind:'public'},403);
  await e.send('post',{topicId,...fresh(),text:'Not a member'},403);
  await a.send('post',{topicId,...fresh(),text:'Forged',accountUid:'other'},403);
  const head=await b.send('detail',{topicId,kind:'latest'});
  const pending=b.send('watch',{topicId,version:head.version});
  const post={...fresh(),topicId,text:'Library entrance'};
  const posted=await a.send('post',post);
  assert((await pending).changed);
  const duplicate=await a.send('post',post);
  assert.equal(duplicate.id,posted.id);
  const reply=await b.send('post',{...fresh(),topicId,text:'Agreed',parentID:posted.id});
  await c.send('react',{...fresh(),topicId,messageId:reply.id,type:'good',add:true});
  const refreshed=await b.send('detail',{topicId,kind:'latest'});
  assert.equal(refreshed.rows.length,2);
  const proposal={title:'Lighting',cost:'100',funding_source:'City',resources:['Lamp'],
    steps:[{step:'Install lamp',in_charge_uid:ids[1]}]};
  await a.send('propose',op(0,{proposal}));
  const round=()=>a.send('round',{topicId});
  async function support(actor,revision){
    const fields=op(revision,{confirm:false});
    const pending=await actor.send('support',fields);
    if(pending.confirm)await actor.send('support',{...fields,confirm:true});
  }
  await support(a,1);
  assert.equal((await round()).phase,'chat');
  await support(b,2);
  assert.equal((await round()).phase,'voting');
  await a.send('ballot',op(3,{choice:0,weight:100}),403);
  const vote=op(3,{choice:0});
  await Promise.all([a.send('ballot',vote),a.send('ballot',vote)]);
  assert.equal((await round()).turnout,.29);
  await c.send('release');
  await a.send('release');
  await a.adopt(ids[3]);
  await a.send('ballot',op(4,{choice:0}),403);
  await a.send('support',op(4,{confirm:false}),403);
  await a.send('release');
  await c.adopt(ids[0]);
  await c.send('ballot',op(4,{choice:0}),403);
  await c.send('release');
  await a.adopt(ids[0]);
  await c.adopt(ids[3]);
  await b.send('ballot',op(4,{choice:0}));
  assert.equal((await round()).turnout,.30);
  await support(a,5);
  assert.equal((await round()).phase,'voting');
  await support(b,6);
  const frozen=(await ref.get()).get('result');
  assert.equal(frozen.winner,0);
  const task=(await b.send('todo',{topicId})).tasks[0];
  const target={topicId,taskId:task.id};
  await b.send('assignTask',{...target,...fresh(),revision:0,assignee:ids[4]});
  await d.send('assignTask',{...target,...fresh(),revision:1,assignee:ids[1]});
  await b.send('progressTask',{...target,...fresh(),revision:2,progress:50,results:'Started'});
  await b.send('completeTask',{...target,...fresh(),revision:3,results:'Finished'});
  await c.send('contributionEvidence',target,403);
  const {sourceHash}=await m.send('contributionEvidence',target);
  const review={...target,...fresh(),sourceHash,evidence:'Observed result',effects:[{
    item:'1.1.1.a',score:40,reason:'Access improved'}],operands:{time_hours:1,experience_normal:1,
      experience_person:1,experience_min:1,result:1}};
  b.role.reviewer=true;
  await b.send('reviewContribution',review,403);
  await b.send('release');
  await c.send('release');
  await b.adopt(ids[3]);
  await c.adopt(ids[1]);
  await b.send('reviewContribution',review,403);
  c.role.reviewer=true;
  await c.send('reviewContribution',review,403);
  b.role.reviewer=c.role.reviewer=false;
  await b.send('release');
  await c.send('release');
  await b.adopt(ids[1]);
  await c.adopt(ids[3]);
  assert((await m.send('reviewContribution',review)).reviewed);
  assert(equal((await ref.get()).get('result'),frozen));
  await d.send('reviewContribution',review,403);
  console.log('Discussion, replay, refresh, 29/30 percent transitions, profile switches, task and independent review passed.');
  return {topicId,ref,frozen};
}

async function run(db){
  guard(db);
  const id=randomUUID();
  const docs=await db.collection('users').where('sandboxEligible','==',true).select('uid').get();
  assert.equal(docs.size,9150);
  const taken=new Set((await db.collection('sandboxProfileLeases').get()).docs.map(d=>d.id));
  const seed=(await db.collection('discussions').where('ends','==','2026-12-09').get()).docs.find(d=>
    !d.id.startsWith('cohort-')&&new Set((d.get('participants')||[]).map(String)).size>=6&&d.get('participants').every(p=>!taken.has(String(p))));
  assert(seed,'Need an imported discussion with six participants');
  const ids=[...new Set(seed.get('participants').map(String))].slice(0,6);
  const source=await fixture(db,id,ids);
  const instances=[];
  const start=async port=>{
    const site=await launch(db,id,port,Date.now);
    instances.push(site);
    return site;
  };
  const main=await start(15169);
  try{
    await main.ledger().create({used:[0,0,0],closed:false});
    const people=ids.map(()=>client(15169));
    const [a,b,m,c,d,e]=people;
    m.role.owner=m.role.reviewer=true;
    await Promise.all(people.map(v=>v.send('identify')));
    await a.send('profiles',{},403,origin(15170));
    await main.warm();
    const directories=await Promise.all(people.map(v=>v.send('profiles',{directory:true})));
    assert(directories.every(result=>result.profiles.length===9150));
    const race=await Promise.all([a,b].map(v=>v.send('adopt',{profileId:ids[0]},null)));
    assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
    const winner=race[0].status===200?a:b;
    await winner.send('session');
    const old=winner.lease;
    await winner.send('release');
    await Promise.all(people.map((v,i)=>v.adopt(ids[i])));
    await winner.send('renew',{leaseId:old},401);
    assert.equal((await winner.send('release',{leaseId:old})).released,false);
    await winner.send('saveProfile',{leaseId:old},403);
    const home=await Promise.all(people.map(v=>v.send('dashboard')));
    assert(home.some(r=>r.entries.some(t=>t.id===seed.id)),'Imported topic missing');
    const device=client(15169,a.info.uid);
    assert.equal((await device.restore()).leaseId,a.lease);
    await device.send('adopt',{profileId:ids[1]},401);
    device.info.revoked=true;
    await device.send('dashboard',{},401);
    device.info.revoked=false;
    device.info.expiresAt=Date.now()-1;
    await device.send('dashboard',{},401);
    device.info.expiresAt=Date.now()+30000;
    await device.send('exit');
    await device.send('session',{},401);
    assert.equal((await a.send('session')).adoption.leaseId,a.lease);
    console.log('Six accounts, imported membership, concurrent adoption, stale tab, second device and revocation passed.');
    const before=await board(db,source,ids,people);
    await next(db,id,people,ids,main,start,before);
    assert((await seed.ref.get()).updateTime.isEqual(seed.updateTime));
  }finally{
    for(const site of instances)await site.stop();
    console.log('Budget',JSON.stringify((await main.ledger().get()).get('used')));
  }
}
async function main(){
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18169');
  const app=initializeApp({projectId:PROJECT});
  try{await run(getFirestore(app));}finally{await deleteApp(app);}
}
if(require.main===module)main().catch(e=>{
  console.error(e.message.slice(0,160),e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,4).join('\n'));
  process.exitCode=1;
});

async function issues(db,id,people,main){
  const [a,b,,c,d,e]=people;
  // Vary punctuation across disposable reruns, without changing scoring terms.
  const sequence=(await db.collection('sandboxIssueTitles').get()).size+1;
  const check=async (person,city,alternate=false)=>{
    const input=inputFor(city);
    // Distinct titles keep the related-issue snapshot independent. Move
    // the same terms between fields so scoring still covers both fixtures.
    if(city==='Andim'||alternate){
      input.title=city+' school crossings';
      input.description='Accessible entrances and safe community library';
    }
    input.title+='!'.repeat(sequence);
    const draft=await person.send('checkMr1',input);
    assert.equal(draft.eligibleCount,9150);
    assert.equal(draft.memberCount,expected[city].total);
    const request={...input,draftId:draft.draftId,reviewed:true};
    return status=>person.send('createMr1',request,status);
  };
  const [one,two]=await Promise.all([check(a,'Bilim'),check(b,'Andim')]);
  await main.marker.update({version:'stale'});
  await one(403);
  await main.marker.update({version:pinned});
  const {topicId}=await one();
  assert.equal((await one()).topicId,topicId);
  const large=await two();
  const state=async topic=>(await db.doc('sandboxRounds/'+topic).get()).data();
  const andim=await state(large.topicId);
  assert.equal(andim.members.length,expected.Andim.total);
  const small=await state(topicId);
  assert.equal(small.members.length,expected.Bilim.total);
  const available=(await c.send('profiles',{directory:true})).profiles.filter(row=>row.available).map(row=>row.id);
  const outside=available.filter(x=>!small.members.includes(x));
  const inside=available.find(x=>small.weights[x]>0);
  for(const v of [c,d,e])await v.send('release');
  await c.adopt(outside[0]);
  await d.adopt(inside);
  await e.adopt(outside[1]);
  await c.send('detail',{topicId,kind:'public'},403);
  assert.equal((await c.send('joinMr1',{topicId})).members_count,expected.Bilim.total+1);
  const joined=await state(topicId);
  const proposal={title:'Test entrance',cost:'50',funding_source:'City',resources:[],
    steps:[{step:'Check ramp',in_charge_uid:inside}]};
  await d.send('propose',{...fresh(),topicId,proposal,revision:joined.revision});
  await d.send('support',{...fresh(),topicId,revision:joined.revision+1,confirm:false});
  assert((await state(topicId)).joinClosed);
  await e.send('joinMr1',{topicId},403);
  assert.equal((await state(topicId)).members.length,expected.Bilim.total+1);
  // Reserve for Join before the extra proposal. Its worst-case allowance
  // would no longer fit after three successful publications.
  const other=await check(b,'Bilim',true);
  const second=await other();
  assert(second.topicId&&second.topicId!==topicId);
  const independent=await state(second.topicId);
  assert.equal(independent.members.length,expected.Bilim.total);
  assert(equal((await state(topicId)).weights,joined.weights));
  console.log('Concurrent MR1 drafts, stale generation denial, Create replay, Join and cutoff passed.',
    {Bilim:small.members.length,secondBilim:independent.members.length,Andim:andim.members.length,afterJoin:joined.members.length});
}
async function browser(port,person){
  const {chromium}=require('playwright');
  const chrome=await chromium.launch({executablePath:process.env.STAGE_CHROME});
  try{
    const page=await chrome.newPage({viewport:{width:1366,height:890}});
    const remote=[],commands=[];
    page.on('request',req=>{
      if(req.url()===origin(port)+'/reader')commands.push(req.postDataJSON().command);
    });
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===origin(port))return route.continue();
      remote.push(true);
      return route.abort();
    });
    const [name,value]=person.cookie.split('=');
    await page.context().addCookies([{name,value,url:origin(port),httpOnly:true,sameSite:'Strict'}]);
    const home=page.waitForResponse(res=>res.url()===origin(port)+'/reader'&&
      res.request().postDataJSON()?.command==='dashboard',{timeout:30000});
    await page.goto(origin(port));
    const response=await home;
    assert.equal(response.status(),200);
    const {profile}=await response.json();
    assert.equal(profile.values_description,'Later exercise value');
    const frame=page.frameLocator('#reader');
    // The availability of summary links depends on this member's issues.
    // The Refresh control is inserted only after the dashboard initializes.
    await frame.locator('#sandbox-refresh').waitFor({timeout:30000});
    await frame.locator('#menu-button').click();
    await frame.locator('#menu [data-section=profile]').click();
    await frame.locator('#section-modal-body button[data-decision]').first().waitFor();
    const lines=await frame.locator('#section-modal-body li').allTextContents();
    for(const anchor of profile.geography){
      assert(anchor.place&&!Object.hasOwn(anchor,'geo'));
      assert(lines.includes(anchor.type.toUpperCase()+': '+anchor.place),'Missing address in modal');
    }
    assert(!remote.length);
    assert(commands.includes('session')&&!commands.includes('profiles'));
    console.log('Original browser dashboard restored with zero external requests.');
  }finally{await chrome.close();}
}
async function next(db,id,people,ids,main,start,before){
  const [a,b,m]=people;
  const day=offset=>new Date(Date.now()+offset).toISOString().slice(0,10);
  const filter={from:day(-86400000),to:day(0),profile:ids[0],kind:'profile',visitor:'',account:a.info.uid,name:''};
  const save=async (person,text)=>{
    const {revision,source}=(await person.send('dashboard')).profile.edit;
    const op={...fresh(),source,revision,group:'values',values:{values_description:text}};
    assert((await person.send('saveProfile',op)).saved);
    return op;
  };
  await save(a,'Initial exercise value');
  const first=(await m.send('moderationAudit',{filter})).entries[0];
  assert(first.account===a.info.uid);
  const {preview}=await m.send('previewCorrection',{id:first.id});
  assert(preview);
  a.info.name='Test renamed';
  const saved=await save(a,'Later exercise value');
  await m.send('applyCorrection',{...fresh(),id:first.id,preview,reason:'Stale preview'},403);
  const matches=(await m.send('moderationAudit',{filter})).entries;
  assert.equal(new Set(matches.map(item=>item.name)).size,2);
  const renamed={...filter,name:'Test renamed'};
  assert.equal((await m.send('moderationAudit',{filter:renamed})).entries.length,1);
  await b.send('exportAudit',{filter},403);
  const exported=(await m.send('exportAudit',{filter})).report;
  assert(!JSON.stringify(exported).includes(a.info.uid));
  assert.equal(exported.entries.length,2);
  console.log('Owner filters, rename, redacted export and stale correction passed.');
  await issues(db,id,people,main);
  assert(equal((await before.ref.get()).get('result'),before.frozen));
  console.log('Before second cold instance',JSON.stringify((await main.ledger().get()).get('used')));
  const other=await start(15170);
  const backup=client(15170,a.info.uid);
  assert.equal((await backup.restore()).leaseId,a.lease);
  await backup.send('checkMr1',inputFor('Bilim'),429);
  assert.equal((await backup.send('profiles',{directory:true})).profiles.length,9150);
  const original=await backup.send('dashboard');
  assert.equal(original.profile.values_description,'Later exercise value');
  await browser(15170,client(15170,a.info.uid));
  const later=await save(backup,'Saved on fallback');
  await main.stop();
  await backup.send('saveProfile',later);
  const resumed=await start(15169);
  await a.send('session',{},401);
  assert.equal((await a.restore()).leaseId,backup.lease);
  await a.send('saveProfile',saved);
  assert.equal((await a.send('dashboard')).profile.values_description,'Saved on fallback');
  const after=(await db.collection('sandboxActivity').where('accountUid','==',a.info.uid).get()).docs;
  assert.equal(after.filter(doc=>doc.get('operationId')===later.operationId).length,1);
  console.log('Restart and fallback retained the binding, later edit and single durable receipt.');
  const gate=other.ledger();
  const remaining=(await gate.get()).get('used');
  assert(remaining[0]>26000);
  await backup.send('joinMr1',{topicId:before.topicId},429);
  await gate.update({closed:true});
  const rejected={...later,...fresh()};
  await a.send('saveProfile',rejected,429);
  await backup.send('dashboard',{},429);
  assert.equal((await db.collection('sandboxActivity').where('operationId','==',rejected.operationId).get()).size,0);
  assert.equal((await db.doc('sandboxProfileEdits/'+ids[0]).get()).get('sections.values.values_description'),'Saved on fallback');
  for(const person of people){
    const binding=await person.restore();
    assert(binding);
    assert((await person.send('release')).released);
    await person.send('exit');
  }
  assert.equal((await backup.send('session')).adoption,null);
  const used=(await resumed.ledger().get()).get('used');
  assert(used[0]<=40000&&used[1]<=16000&&used[2]<=16000);
  await localSwitch(db,ids,before.ref);
  console.log('Full operation refusal, closed gate, no false save, recovery and release passed.');
}

// Separate regression after the trial. The local preview retains its
// intentional role switching. No trial identities or settings are used here.
async function localSwitch(db,ids,ref){
  const direct=makeSandbox(db,Date.now,readers);
  const actor={uid:'stage6d-'+randomUUID(),token:{aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    name:'Local exercise',firebase:{sign_in_provider:'google.com'}}};
  const call=(command,values)=>direct(actor,{command,...values});
  const source=(await ref.get()).get('sourceId');
  const first=await call('adopt',{profileId:ids[0]});
  const {topicId}=await call('createFollowUp',{topicId:source,leaseId:first.leaseId,title:'Role switch',
    description:'Local exercise',location:'Bilim',options:['A'],...fresh()});
  const support=async (leaseId,revision)=>{
    const fields={topicId,leaseId,revision,...fresh(),confirm:false};
    if((await call('support',fields)).confirm)await call('support',{...fields,confirm:true});
  };
  await support(first.leaseId,0);
  await call('release',{leaseId:first.leaseId});
  const second=await call('adopt',{profileId:ids[1]});
  await support(second.leaseId,1);
  assert.equal((await call('round',{topicId,leaseId:second.leaseId})).phase,'voting');
  await call('release',{leaseId:second.leaseId});
  console.log('Separate local role switch still works.');
}
