'use strict';
// Offline exercise only. Each operation owns a durable reservation until
// settlement. A crashed worker leaves the entire reservation charged.
const assert=require('node:assert/strict');
const {AsyncLocalStorage}=require('node:async_hooks');
const joinBudget=require('./join-budget');
const limits=require('./session-limits');
const {meter}=require('./meter');
const {projection,chunkCount}=require('./projection');
const {pinned}=require('./generation');
const {PROJECT,makeSandbox,trustedSandboxCommands}=require('../../functions/sandbox/operations');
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
function validWatches(watches){
  if(watches===undefined)return true;
  if(!watches||typeof watches!=='object'||Array.isArray(watches))return false;
  return Object.entries(watches).every(([key,w])=>/^[a-f0-9]{64}$/.test(key)&&
    Array.isArray(w?.starts)&&w.starts.length<=12&&w.starts.every(Number.isSafeInteger)&&
    Array.isArray(w.open)&&w.open.length<=3&&w.open.every(t=>typeof t?.id==='string'&&
      t.id.length>0&&Number.isSafeInteger(t.until))&&new Set(w.open.map(t=>t.id)).size===w.open.length);
}
function validLedger(row){
  return !!row&&validWatches(row.watches)&&typeof row.closed==='boolean'&&Array.isArray(row.used)&&row.used.length===3&&
    row.used.every(n=>Number.isSafeInteger(n)&&n>=0);
}
function guard(db){
  assert.equal(process.env.GCLOUD_PROJECT,PROJECT);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18169');
  assert.equal(db.projectId,PROJECT);
}
// Queue local ledger work. Multi-document session issuance still needs
// a transaction. Never replay a business request on an uncertain commit.
let queue=Promise.resolve();
function book(db,fn,maxAttempts=1){
  const entry=queue.then(()=>db.runTransaction(fn,{maxAttempts}));
  queue=entry.catch(()=>{});
  return entry.catch(error=>{
    if([4,10,14].includes(error.code))throw Object.assign(Error('Budget contention'),{code:'unavailable'});
    throw error;
  });
}
// Ledger-only edits have no business side effects. A timestamp precondition
// avoids shared transaction locks upgrading concurrently. Only a rejected
// precondition is safe to retry. Count every read on the winning attempt.
function revise(ref,change){
  const run=async()=>{
    let extra=0;
    // A six-tab refresh can outlast the old 12 short delays. Spread
    // competing workers apart, including at the end of a release burst.
    // Re-evaluate only the ledger edit after a rejected precondition.
    const attempts=40;
    for(let attempt=0;attempt<attempts;attempt++){
      const snap=await ref.get();
      const row=snap.data();
      if(!validLedger(row)||!snap.updateTime)throw busy();
      row.used[0]+=extra;
      const {patch,result,reads=1}=await change(row);
      try{
        await ref.update(patch,{lastUpdateTime:snap.updateTime});
        return result;
      }catch(error){
        if(error.code!==9)throw error;
        extra+=reads;
        if(attempt+1<attempts){
          const window=Math.min(500,10*2**attempt);
          await require('node:timers/promises').setTimeout(10+Math.random()*window);
        }
      }
    }
    throw Object.assign(Error('Budget contention'),{code:'unavailable'});
  };
  const entry=queue.then(run);
  queue=entry.catch(()=>{});
  return entry;
}
// The worker exercise binds a request to a server-supplied policy generation.
// A transaction read serializes a review with policy changes on the same row.
async function checkAccess(db,tx,auth,data){
  const policy=(await tx.get(db.collection('sandboxAccess').doc(auth.uid))).data();
  if(!Number.isSafeInteger(auth.epoch)||auth.epoch!==policy?.epoch||
    policy.enabled!==true||policy.invited!==true||!authorized(policy,data.command))
    throw Object.assign(Error('Access revoked'),{code:'permission-denied'});
  return policy;
}
function runtime(db,runId,clock=Date.now,baseline=false,controls={}){
  return createRuntime(db,runId,clock,baseline,controls,null);
}

// A separate offline binding. Neither the caller nor the browser can choose
// a budget namespace, generation, project or alternate scoring mode.
const pairedId='bilim-paired-v1';
function pairedRuntime(db,clock,policy,pause){
  assert.equal(typeof policy,'function');
  return createRuntime(db,pairedId,clock,false,{requirePolicy:true,packed:true,pause,pairedEntry:true},policy);
}
function createRuntime(db,runId,clock,baseline,controls,paired){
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
  async function issue(work){
    const ref=ledger();
    // Concurrent tabs can both read an empty session. Permit a bounded
    // retry only for issuance, reusing the same view ID. The transaction
    // creates that ID once. Count reads from earlier attempts too.
    let reads=1;
    const denied=Symbol();
    const issued=await book(db,async tx=>{
      reads++;
      const row=(await tx.get(ref)).data();
      if(!validLedger(row)||ref.path!==ledger().path)throw busy();
      if(row.closed||!allowed(row.used,[reads+1,3,0])){
        const used=[row.used[0]+reads,row.used[1]+1,row.used[2]];
        tx.update(ref,{used,closed:row.closed||used.some((n,i)=>n>ceiling[i])});
        return denied;
      }
      reads++;
      let writes=1;
      const result=await work({get:r=>tx.get(r),create(r,value){writes++;tx.create(r,value);}});
      tx.update(ref,{used:[row.used[0]+reads,row.used[1]+writes,row.used[2]]});
      return result;
    },3);
    if(issued===denied)throw busy();
    return issued;
  }
  const shared=controls.requirePolicy?require('./coordination').coordination(db,reserve,counters,{...controls,leaseClock:clock},
    issue,auth=>handler(auth,{command:'session'})):null;
  const measured=meter(db,counters,null,async(tx,fn)=>{
    const {auth,data,ref,join}=scope.getStore();
    if(ref.path!==ledger().path)throw busy();
    if(auth&&shared){
      await shared.current(tx,auth.visitor);
      const policy=await checkAccess(db,tx,auth,data);
      if(paired)await paired(tx,auth,policy,ref,marker);
      if(join?.stamp&&!joinBudget.unchanged(join,await tx.get(join.ref)))throw busy();
    }
    const result=auth&&shared?await shared.transaction(tx,auth,data,fn):await fn(tx);
    await controls.pause?.('staged');
    if(ref.path!==ledger().path)throw busy();
    return result;
  });
  const cache=projection(measured,9150,controls.packed);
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
  const commands=paired?trustedSandboxCommands(measured,clock,readers,trial):null;
  const handler=paired?(auth,data)=>commands(auth.actor,data):makeSandbox(measured,clock,readers,trial);
  const budgetTime=controls.budgetTime??clock;
  const ledger=()=>db.collection('sandboxCohortBudgets').doc(runId+'-'+day(budgetTime()));
  // Completed access checks and logout cannot be undone. Count both the
  // work and this transaction even if the ordinary admission gate is shut.
  function record(reads,writes=0,startup=false){
    const ref=ledger();
    return revise(ref,row=>{
      const admitted=!row.closed&&allowed(row.used,[reads+1,writes+1,0]);
      const used=[row.used[0]+reads+1,row.used[1]+writes+1,row.used[2]];
      return {patch:{used,closed:row.closed||used.some((n,i)=>n>ceiling[i])},result:!startup||admitted};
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
    const maximum=limit;
    const approved=await revise(ref,async row=>{
      limit=maximum;
      if(ref.path!==ledger().path)throw busy();
      join=undefined;
      let extra=lookup;
      if(inspect&&!row.closed&&allowed(row.used,[lookup+2,1,0])){
        const round=db.collection('sandboxRounds').doc(data.topicId);
        join={...joinBudget.plan(await round.get(),cost.joinMr1),ref:round};
        extra++;
        limit=[join.limit[0]+lookup,...join.limit.slice(1)];
      }
      reserved=limit.map((v,i)=>v+(i<2?2:0)+(i===0&&join?1:0));
      if((row.closed&&!special)||!allowed(row.used,reserved,special)||
        (token&&!limits.claim(row,token,Date.now(),limits.windowMs(budgetTime(),day)))){
        const used=[row.used[0]+1+extra,row.used[1]+1,row.used[2]];
        return {patch:{used,closed:row.closed||used.some((n,i)=>n>ceiling[i])},reads:join?2:1,result:false};
      }
      return {patch:{...row,used:row.used.map((v,i)=>v+reserved[i])},reads:join?2:1,result:true};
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
        // Review reads return only through shared-entry's final guarded
        // transaction. Keep the intermediate check before issuing grants,
        // on mutations and for every caller without that final boundary.
        const guardedRead=paired&&auth?.finalDisclosure===true&&
          ['session','profiles','dashboard','watch','grant'].includes(command);
        if(auth&&shared&&!guardedRead){
          const reader={get:doc=>{counters.reads++;return doc.get();}};
          await shared.current(reader,auth.visitor);
          const policy=await checkAccess(db,reader,auth,data);
          if(paired)await paired(reader,auth,policy,ref,marker);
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
      await revise(ref,row=>{
        if(row.used.some((v,i)=>v<reserved[i]))throw busy();
        const used=row.used.map((v,i)=>v-limit[i]+actual[i]);
        if(token)limits.release(row,token);
        return {patch:{used,...(token&&row.watches?{watches:row.watches}:{}),
          closed:row.closed||actual.some((v,i)=>v>limit[i])||used.some((v,i)=>v>ceiling[i])}};
      });
    }
    return result;
  }
  let warming;
  async function warm(){
    const stamp=new Date(clock()).toISOString();
    if(loadedDay===stamp.slice(0,10))return;
    warming??=reserve('warm',controls.packed?[chunkCount+2,0,0]:cost.warm,async()=>{
      await trial.open(null,stamp);
      loadedDay=stamp.slice(0,10);
    }).finally(()=>{warming=null;});
    return warming;
  }
  async function dispatch(auth,data){
    if(baseline){
      if(['checkMr1','createMr1'].includes(data.command)){if(shared)await record(3);throw busy();}
      if(data.command==='profiles')return reserve('profiles',[10200,0,0],()=>handler(auth,data),auth,data);
    }else if(['profiles','checkMr1','createMr1'].includes(data.command)){
      try{await warm();}catch(error){
        // Each waiting request already resolved policy, session and view.
        if(shared&&!auth.accounted){auth.accounted=true;await record(3);}
        throw error;
      }
    }
    const limit=shared&&recovery.includes(data.command)?[paired?12:8,...cost[data.command].slice(1)]:
      cost[data.command]??[250,30,4];
    return reserve(data.command,limit,()=>handler(auth,data),auth,data);
  }
  // The same daily ledger and transaction meter cover session traffic.
  const identity=paired?(kind,limit,work)=>reserve(kind,limit,()=>work(measured,ledger(),marker)):undefined;
  return {dispatch,record,ledger,totals,warm,marker,shared,identity,cleanup:shared?limits.cleanup(db,reserve,counters):null};
}
module.exports={pairedRuntime,pairedId,revise,day,allowed,ceiling,runtime,guard,cost,validLedger};
