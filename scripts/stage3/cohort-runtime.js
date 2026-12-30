'use strict';
// Offline exercise only. Each operation owns a durable reservation until
// settlement. A crashed worker leaves the entire reservation charged.
const assert=require('node:assert/strict');
const {AsyncLocalStorage}=require('node:async_hooks');
const joinBudget=require('./join-budget');
const limits=require('./session-limits');
const {meter}=require('./meter');
const {projection}=require('./projection');
const {pinned}=require('./generation');
const {PROJECT,makeSandbox}=require('../../functions/sandbox/operations');
const {readers}=require('../stage2/read');
const {authorized}=require('../stage2/service');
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
function validLedger(row){
  return !!row&&typeof row.closed==='boolean'&&Array.isArray(row.used)&&row.used.length===3&&
    row.used.every(n=>Number.isSafeInteger(n)&&n>=0);
}
function guard(db){
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18169');
  assert.equal(db.projectId,PROJECT);
}
// Reduce contention within one process. Only the Firestore transaction
// arbitrates reservations across processes. Never replay a business request
// on an uncertain ledger commit.
let queue=Promise.resolve();
function book(db,fn,maxAttempts=1){
  const entry=queue.then(()=>db.runTransaction(fn,{maxAttempts}));
  queue=entry.catch(()=>{});
  return entry.catch(error=>{
    if([4,10,14].includes(error.code))throw busy();
    throw error;
  });
}
// The worker exercise binds a request to a server-supplied policy generation.
// A transaction read serializes a review with policy changes on the same row.
async function checkAccess(db,tx,auth,data){
  const policy=(await tx.get(db.collection('sandboxAccess').doc(auth.uid))).data();
  if(!Number.isSafeInteger(auth.epoch)||auth.epoch!==policy?.epoch||
    policy.enabled!==true||policy.invited!==true||!authorized(policy,data.command))
    throw Object.assign(Error('Access revoked'),{code:'permission-denied'});
}
function runtime(db,runId,clock=Date.now,baseline=false,controls={}){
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
  // Creation is a short transaction. Book its policy lookup, session read,
  // ledger read and writes atomically instead of reserving and settling twice.
  function issue(work){
    const ref=ledger();
    // Concurrent tabs can both read an empty session. Permit a bounded
    // retry only for issuance, reusing the same view ID. The transaction
    // creates that ID once. Count reads from earlier attempts too.
    let reads=1;
    return book(db,async tx=>{
      reads+=2;
      const row=(await tx.get(ref)).data();
      if(!validLedger(row)||ref.path!==ledger().path||row.closed||!allowed(row.used,[reads,3,0]))throw busy();
      let writes=1;
      const result=await work({get:r=>tx.get(r),create(r,value){writes++;tx.create(r,value);}});
      tx.update(ref,{used:[row.used[0]+reads,row.used[1]+writes,row.used[2]]});
      return result;
    },3);
  }
  const shared=controls.requirePolicy?require('./coordination').coordination(db,reserve,counters,{...controls,leaseClock:clock},
    issue,auth=>handler(auth,{command:'session'})):null;
  const measured=meter(db,counters,null,async(tx,fn)=>{
    const {auth,data,ref,join}=scope.getStore();
    if(ref.path!==ledger().path)throw busy();
    if(auth&&shared){
      await shared.current(tx,auth.visitor);
      await checkAccess(db,tx,auth,data);
      if(join?.stamp&&!joinBudget.unchanged(join,await tx.get(join.ref)))throw busy();
    }
    const result=auth&&shared?await shared.transaction(tx,auth,data,fn):await fn(tx);
    await controls.pause?.('staged');
    if(ref.path!==ledger().path)throw busy();
    return result;
  });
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
  const budgetTime=controls.budgetTime??clock;
  const ledger=()=>db.collection('sandboxCohortBudgets').doc(runId+'-'+day(budgetTime()));
  // Completed access checks and logout cannot be undone. Count both the
  // work and this transaction even if the ordinary admission gate is shut.
  function record(reads,writes=0){
    const ref=ledger();
    return book(db,async tx=>{
      const row=(await tx.get(ref)).data();
      if(!validLedger(row))throw busy();
      const used=[row.used[0]+reads+1,row.used[1]+writes+1,row.used[2]];
      tx.update(ref,{used,closed:row.closed||used.some((n,i)=>n>ceiling[i])});
    });
  }
  async function reserve(command,limit,work,auth,data){
    const ref=ledger();
    const special=recovery.includes(command);
    const token=command==='watch'?limits.ticket(auth.uid):null;
    // Shared HTTP requests already read the policy, session and view. The
    // grant sub-operation and internal dispatches do not pay this twice.
    const lookup=shared&&auth&&command!=='grant'&&!auth.accounted?3:0;
    if(lookup){auth.accounted=true;limit=[limit[0]+lookup,limit[1],limit[2]];}
    let reserved,join;
    const inspect=shared&&command==='joinMr1'&&typeof data.topicId==='string'&&
      /^[A-Za-z0-9_-]{1,128}$/.test(data.topicId);
    const approved=await book(db,async tx=>{
      const row=(await tx.get(ref)).data();
      if(!validLedger(row)||ref.path!==ledger().path)return false;
      let extra=lookup;
      if(inspect&&!row.closed&&allowed(row.used,[lookup+2,1,0])){
        const round=db.collection('sandboxRounds').doc(data.topicId);
        join={...joinBudget.plan(await tx.get(round),cost.joinMr1),ref:round};
        extra++;
        limit=[join.limit[0]+lookup,...join.limit.slice(1)];
      }
      reserved=limit.map((v,i)=>v+(i<2?2:0)+(i===0&&join?1:0));
      if((row.closed&&!special)||!allowed(row.used,reserved,special)||
        (token&&!limits.claim(row,token,Date.now(),limits.windowMs(budgetTime(),day)))){
        const used=[row.used[0]+1+extra,row.used[1]+1,row.used[2]];
        tx.update(ref,{used,closed:row.closed||used.some((n,i)=>n>ceiling[i])});
        return false;
      }
      tx.set(ref,{...row,used:row.used.map((v,i)=>v+reserved[i])});
      return true;
    });
    if(!approved)throw busy();
    const spent={reads:0,writes:0,deletes:0};
    let result,uncertain=false;
    try{
      await controls.pause?.('reserved');
      result=await scope.run({spent,limit,auth,data,ref,join},async()=>{
        if(ref.path!==ledger().path)throw busy();
        counters.reads+=lookup;
        const value=await work(token);
        await controls.pause?.('committed');
        if(auth&&shared){
          const reader={get:doc=>{counters.reads++;return doc.get();}};
          await shared.current(reader,auth.visitor);
          await checkAccess(db,reader,auth,data);
        }
        return value;
      });
    }catch(error){
      if([4,10,14].includes(error.code)){
        uncertain=true;
        throw Object.assign(Error('Retry this operation later.'),{code:'unavailable'});
      }
      throw error;
    }finally{
      // An interrupted RPC can have incurred work the client did not see.
      // Leave its allowance charged, as for a worker that never settled.
      const actual=uncertain?limit:[spent.reads,spent.writes,spent.deletes];
      await book(db,async tx=>{
        const row=(await tx.get(ref)).data();
        if(!validLedger(row)||row.used.some((v,i)=>v<reserved[i]))throw busy();
        const used=row.used.map((v,i)=>v-limit[i]+actual[i]);
        if(token)limits.release(row,token);
        tx.update(ref,{used,...(token&&row.watches?{watches:row.watches}:{}),closed:Boolean(row.closed||actual.some((v,i)=>v>limit[i]))});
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
      if(['checkMr1','createMr1'].includes(data.command)){if(shared)await record(3);throw busy();}
      if(data.command==='profiles')return reserve('profiles',[10200,0,0],()=>handler(auth,data),auth,data);
    }else if(['profiles','checkMr1','createMr1'].includes(data.command))await warm();
    const limit=shared&&recovery.includes(data.command)?[8,...cost[data.command].slice(1)]:
      cost[data.command]??[250,30,4];
    return reserve(data.command,limit,()=>handler(auth,data),auth,data);
  }
  return {dispatch,record,ledger,totals,warm,marker,shared,cleanup:shared?limits.cleanup(db,reserve,counters):null};
}
module.exports={day,allowed,ceiling,runtime,guard,cost,validLedger};
