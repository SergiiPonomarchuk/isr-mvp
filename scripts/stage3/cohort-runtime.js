'use strict';
// Offline exercise only. Each operation owns a durable reservation until
// settlement. A crashed worker leaves the entire reservation charged.
const assert=require('node:assert/strict');
const {AsyncLocalStorage}=require('node:async_hooks');
const {meter}=require('./workload');
const {projection}=require('./reads');
const {pinned}=require('./population');
const {PROJECT,makeSandbox}=require('../../functions/sandbox/operations');
const {readers}=require('../stage2/read');
const day=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',
  year:'numeric',month:'2-digit',day:'2-digit'}).format(ms).replaceAll('/','-');
const ceiling=Object.freeze([40000,16000,16000]);
const recovery=['session','release'];
// Exercise estimates for one publication or Join on the corrected 4,994-member
// fixture. Reserve for membership writes and up to three read passes on Join.
// Daily ceilings and the recovery reserve are independent of these estimates.
const cost=Object.freeze({
  warm:[9152,0,0],profiles:[1010,0,0],dashboard:[800,8,0],checkMr1:[5500,2,0],
  createMr1:[5500,5200,0],joinMr1:[15500,5200,0],todo:[4800,0,0],
  exportAudit:[5500,0,0],moderationAudit:[400,0,0],session:[5,0,0],release:[5,0,2]
});
const busy=()=>Object.assign(Error('Quota reserved.'),{code:'resource-exhausted'});
function allowed(used,amount,emergency=false){
  return ceiling.every((cap,i)=>Number.isSafeInteger(used[i])&&used[i]>=0&&
    Number.isSafeInteger(amount[i])&&amount[i]>=0&&used[i]+amount[i]<=cap-(emergency?0:200));
}
function guard(db){
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18169');
  assert.equal(db.projectId,PROJECT);
}
// Two listeners run in one test process. Serialize only the small ledger
// transactions. Business requests still race on the emulator.
let queue=Promise.resolve();
function book(db,fn){
  const entry=queue.then(()=>db.runTransaction(fn,{maxAttempts:1}));
  queue=entry.catch(()=>{});
  return entry;
}
function runtime(db,runId,clock=Date.now,baseline=false){
  guard(db);
  const scope=new AsyncLocalStorage();
  const totals={reads:0,writes:0,deletes:0};
  const counters=new Proxy(totals,{
    get(_,k){return scope.getStore().spent[k];},
    set(_,k,value){
      const {spent,limit}=scope.getStore();
      const index=['reads','writes','deletes'].indexOf(k);
      totals[k]+=value-spent[k];
      spent[k]=value;
      if(value>limit[index])throw busy();
      return true;
    }
  });
  const measured=meter(db,counters);
  const cache=projection(measured,9150);
  const marker=db.collection('sandboxPopulationTests').doc(runId);
  let loadedDay;
  const trial={async open(tx,stamp,expected){
    if(baseline){
      // Baseline directory uses the ordinary query. No cross-generation
      // publication on the fallback while the optimization is rolled back.
      assert(!tx);
      return {db:measured};
    }
    const version=tx?(await tx.get(marker)).get('version'):await measured.runTransaction(
      async t=>(await t.get(marker)).get('version'),{readOnly:true});
    if(version!==pinned || (tx&&!expected))throw Error('Changed population.');
    return cache.open(version,stamp,expected);
  }};
  const handler=makeSandbox(measured,clock,readers,trial);
  const ledger=()=>db.collection('sandboxCohortBudgets').doc(runId+'-'+day(clock()));
  async function reserve(command,limit,work){
    const ref=ledger();
    const special=recovery.includes(command);
    const reserved=limit.map((v,i)=>v+(i<2?2:0));
    const approved=await book(db,async tx=>{
      const row=(await tx.get(ref)).data()??{used:[0,0,0]};
      if((row.closed&&!special)||!allowed(row.used,reserved,special)){
        if(allowed(row.used,[1,1,0],true))tx.update(ref,{used:[row.used[0]+1,row.used[1]+1,row.used[2]]});
        return false;
      }
      tx.set(ref,{...row,used:row.used.map((v,i)=>v+reserved[i])});
      return true;
    });
    if(!approved)throw busy();
    const spent={reads:0,writes:0,deletes:0};
    let result;
    try{
      result=await scope.run({spent,limit},work);
    }finally{
      const actual=[spent.reads,spent.writes,spent.deletes];
      await book(db,async tx=>{
        const row=(await tx.get(ref)).data();
        const used=row.used.map((v,i)=>v-limit[i]+actual[i]);
        tx.update(ref,{used,closed:Boolean(row.closed||actual.some((v,i)=>v>limit[i]))});
      });
    }
    return result;
  }
  let warming;
  async function warm(){
    const stamp=new Date(clock()).toISOString();
    if(loadedDay===stamp.slice(0,10))return;
    warming??=reserve('warm',cost.warm,async()=>{
      await trial.open(null,stamp);
      loadedDay=stamp.slice(0,10);
    }).finally(()=>{warming=null;});
    return warming;
  }
  async function dispatch(auth,data){
    if(baseline){
      if(['checkMr1','createMr1'].includes(data.command))throw busy();
      if(data.command==='profiles')return reserve('profiles',[10200,0,0],()=>handler(auth,data));
    }else if(['profiles','checkMr1','createMr1'].includes(data.command))await warm();
    return reserve(data.command,cost[data.command]??[250,30,4],()=>handler(auth,data));
  }
  return {dispatch,ledger,totals,warm,marker};
}
module.exports={day,allowed,ceiling,runtime,guard,cost};
