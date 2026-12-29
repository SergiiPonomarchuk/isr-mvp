'use strict';
// Run after population.js, in the same disposable emulator. The SDK is unchanged.
// Count returned documents and attempted mutations, not network or index billing.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {readers}=require('../stage2/read');
const {fields}=require('../../functions/sandbox/mr1-offline');
const {isDeepStrictEqual:equal}=require('node:util');
const {projection,combined,populationHash}=require('./reads');
const {pinned,cases,inputFor,expected,verifyRefusal}=require('./population');

function meter(db,counters,trial,wrap=(tx,fn)=>fn(tx)){
  const originals=new WeakMap();
  const record=result=>{
    counters.reads+=Array.isArray(result)?result.length:Math.max(1,result.size??1);
    return result;
  };
  // Only substitute the exact eligible-user projections. Other user reads,
  // including Join and Contribution, stay on the emulator.
  const virtual=new WeakSet();
  function query(ref,isUsers=false,eligible=false){
    const proxy=new Proxy(ref,{get(target,k){
      if(k==='get')return async()=>record(await target.get());
      if(['select','orderBy','where','limit','startAfter'].includes(k))return (...args)=>{
        if(trial && eligible && k==='select'){
          const from=client=>client.collection('users').where('sandboxEligible','==',true).select(...args);
          if(equal(args,['displayName','gender','birthDate','post','geography']))return from(trial.directory);
          if(equal(args,fields)){
            const model={get:async tx=>from(await trial.population(tx)).get()};
            virtual.add(model);
            return model;
          }
        }
        return query(target[k](...args),false,isUsers&&k==='where'&&equal(args,['sandboxEligible','==',true]));
      };
      const v=Reflect.get(target,k);
      return typeof v==='function'?v.bind(target):v;
    }});
    originals.set(proxy,ref);
    return proxy;
  }
  function transaction(tx){
    return new Proxy(tx,{get(target,k){
      if(['get','getAll'].includes(k))return async(...args)=>{
        if(k==='get'&&virtual.has(args[0]))return args[0].get(transaction(target));
        return record(await target[k](...args.map(arg=>originals.get(arg)??arg)));
      };
      if(['create','update','set','delete'].includes(k))return (...args)=>{
        counters[k==='delete'?'deletes':'writes']++;
        target[k](...args);
        return transaction(target);
      };
      throw Error('Unmetered transaction operation');
    }});
  }
  return new Proxy(db,{get(target,k){
    if(k==='collection')return name=>query(target.collection(name),name==='users');
    if(k==='runTransaction')return (fn,options)=>target.runTransaction(tx=>wrap(transaction(tx),fn),options);
    return Reflect.get(target,k);
  }});
}
// This isolated harness has only one outstanding draft. The candidate
// service must persist its generation on each draft before multi-user use.
async function candidate(db,counters){
  const pointer=db.collection('sandboxPopulationTests').doc(randomUUID());
  await pointer.create({version:pinned});
  const cache=projection(meter(db,counters),9150);
  const day=new Date().toISOString();
  const get=async tx=>{
    if(tx)return (await tx.get(pointer)).get('version');
    counters.reads++;
    return (await pointer.get()).get('version');
  };
  let draft;
  return {directory:(await cache.open(await get(),day)).db,
    async population(tx){
      if(tx)assert(draft);
      const snapshot=await cache.open(await get(tx),new Date().toISOString(),tx?draft:undefined);
      draft=tx?null:snapshot.key;
      return snapshot.db;
    }};
}
// Exercise the real service and force its final write to fail with an
// already-existing sentinel. Only the direct run on the disposable seed
// does this. Keep fault injection and assertion reads out of the cost meter.
async function rollback(db,actor,data,uid){
  assert.equal(db.projectId,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18159');
  const sentinel=db.collection('sandboxPopulationTests').doc(randomUUID());
  await sentinel.create({test:'rollback'});
  const id=data.topicId;
  async function snapshot(){
    const refs=['issues','discussions','microcommunities','sandboxRounds','sandboxContributionSnapshots']
      .map(path=>db.collection(path).doc(id));
    const docs=await db.getAll(...refs);
    const members=await db.collection('microcommunity_members').where('microcommunity_id','==',id).get();
    assert.equal(members.size,expected.Andim.total);
    const all=[...docs,...members.docs];
    assert(all.every(d=>d.exists));
    assert(!(await db.doc('membership_events/'+id+'_'+uid).get()).exists);
    const receipts=await db.collection('sandboxActivity').where('topicId','==',id).get();
    assert.equal(receipts.size,1);
    return [...all,...receipts.docs].map(d=>[d.ref.path,d.updateTime]);
  }
  const before=id?await snapshot():null;
  let injected=false;
  const failing=new Proxy(db,{get(target,k){
    if(k!=='runTransaction')return Reflect.get(target,k);
    return fn=>target.runTransaction(async tx=>{
      const result=await fn(tx);
      if(result?.topicId||result?.members_count){
        tx.create(sentinel,{unexpected:true});
        injected=true;
      }
      return result;
    },{maxAttempts:1});
  }});
  await assert.rejects(makeSandbox(failing,Date.now,readers)(actor,data),e=>e.code===6);
  assert(injected);
  if(id)assert(equal(before,await snapshot()),'Join rollback changed existing documents');
  else await verifyRefusal(db,data.draftId,data);
  console.log(data.command,'late conflict rolled back');
}

// Observe the actual SDK commit (including masks, receipts and transaction ID).
// This process owns the disposable client for one run.
function inspectCommits(db){
  const proto=require('google-gax').protobuf.Root.fromJSON(require('@google-cloud/firestore/build/protos/v1.json'));
  const type=proto.lookupType('google.firestore.v1.CommitRequest');
  const request=db.request.bind(db);
  const sizes=[];
  db.request=function(method,payload,...rest){
    if(method==='commit'&&payload.writes.length>=expected.Andim.total){
      const bytes=type.encode(payload).finish().length;
      assert(bytes<require('../../functions/sandbox/mr1-offline').MAX_COMMIT_BYTES-32768);
      const result=request(method,payload,...rest);
      return result.then(value=>{sizes.push(bytes);return value;});
    }
    return request(method,payload,...rest);
  };
  return sizes;
}

async function run(db,optimized){
  const sizes=inspectCommits(db);
  const source=await db.collection('users').where('sandboxEligible','==',true).select(...combined).get();
  assert.equal(populationHash(source.docs.map(doc=>doc.data())),pinned);
  const titles=await db.collection('discussions').select('topic').get();
  assert.equal(titles.size,optimized?200:198,'Run population, workload, then workload --projected on one fresh seed.');
  const counters={reads:0,writes:0,deletes:0};
  const trial=optimized?await candidate(db,counters):null;
  if(trial)console.log('generation and cold scan',counters.reads,0,0);
  const api=makeSandbox(meter(db,counters,trial),Date.now,readers);
  const auth=()=>({uid:randomUUID(),token:{aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
    name:'Workload exercise',firebase:{sign_in_provider:'google.com'}}});
  async function call(who,command,fields={}){
    const before={...counters};
    const result=await api(who,{command,...fields});
    console.log(command,...Object.keys(counters).map(k=>counters[k]-before[k]));
    return result;
  }
  console.log('command reads writes deletes');
  const author=auth();
  const directory=await call(author,'profiles',{directory:true});
  assert.equal(directory.profiles.length,9150);
  const {leaseId}=await call(author,'adopt',{profileId:directory.profiles[0].id});
  for(const [city] of cases){
    const input=inputFor(city);
    // Punctuation preserves the text features while making a distinct title.
    input.title+=optimized?'!':'?';
    const check=await call(author,'checkMr1',{...input,leaseId});
    assert.equal(check.eligibleCount,9150);
    assert.equal(check.memberCount,expected[city].total);
    const create={...input,leaseId,draftId:check.draftId,reviewed:true};
    if(!optimized&&city==='Andim')await rollback(db,author,{command:'createMr1',...create});
    const result=await call(author,'createMr1',create);
    const {topicId}=result;
    assert(topicId);
    const round=(await db.collection('sandboxRounds').doc(topicId).get()).data();
    const profileId=directory.profiles.find(p=>p.id!==directory.profiles[0].id&&!Object.hasOwn(round.weights,p.id)).id;
    const visitor=auth();
    const lease=await call(visitor,'adopt',{profileId});
    if(!optimized&&city==='Andim')await rollback(db,visitor,
      {command:'joinMr1',topicId,leaseId:lease.leaseId},profileId);
    const joined=await call(visitor,'joinMr1',{topicId,leaseId:lease.leaseId});
    assert.equal(joined.members_count,check.memberCount+1);
    if(optimized){
      const original=titles.docs.find(d=>d.get('topic')===inputFor(city).title+'?');
      const getRound=async id=>(await db.collection('sandboxRounds').doc(id).get()).data();
      const a=await getRound(original.id),b=await getRound(topicId);
      assert(equal(a.weights,b.weights)&&equal(a.members,b.members),'Final public differs');
    }
    await call(visitor,'release',{leaseId:lease.leaseId});
  }
  await call(author,'release',{leaseId});
  assert.equal(sizes.length,2);
  console.log('Andim Create / Join commit bytes',...sizes);
  // The second pass sees two extra titles on each of its four title scans.
  console.log(JSON.stringify({...counters,normalizedReads:counters.reads-(optimized?8:0)}));
}
async function main(){
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18159');
  const app=initializeApp({projectId:PROJECT});
  try{await run(getFirestore(app),process.argv.includes('--projected'));}finally{await deleteApp(app);}
}
if(require.main===module)main().catch(e=>{
  console.error(e.name,e.message.slice(0,140),e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,4).join('\n'));
  process.exitCode=1;
});

module.exports={meter};
