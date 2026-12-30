'use strict';
// One server SDK client carries the participant traffic. The second client
// operates the fixtures and independent assertions outside the measurement.
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const {observe}=require('./session-cost');
const {guard,allowed,cost,ceiling}=require('./cohort-runtime');
const delta=(end,start)=>end.map((v,i)=>v-start[i]);
const reserved=command=>cost[command].map((v,i)=>v+[command==='joinMr1'?6:5,2,0][i]);
// Compare a complete measured journey with a longer visit. The measured
// journey already includes one 90-second wait and one renewal per account.
function hour(total,idle,renew){
  return total.map((v,i)=>v+39*idle[i]+4*renew[i]);
}
function headroom(used){
  return ceiling.map((n,i)=>n-200-used[i]);
}

function trial(db,fixture){
  guard(db);
  guard(fixture);
  assert.notEqual(db,fixture);
  const probe=observe(db);
  let quietCycle,renewCycle;
  let gate,prior=[0,0,0],charged=[0,0,0],listening=0;
  const fixed=Date.parse('2031-01-02T12:00:00Z');
  let pause;
  const controls={requirePolicy:true,budgetTime:()=>fixed,listening(){listening++;},
    async pause(stage){
      if(stage==='reserved'&&pause){
        const wait=pause;
        pause=null;
        await wait();
      }
    }};
  async function concurrentJoin(person,topicId){
    let notify,release;
    const admitted=new Promise(resolve=>{notify=resolve;});
    const hold=new Promise(resolve=>{release=resolve;});
    pause=()=>{notify();return hold;};
    const slow=person.send('joinMr1',{topicId},null);
    await Promise.race([admitted,slow.then(()=>{throw Error('Join did not reserve');})]);
    let winner;
    try{winner=await person.send('joinMr1',{topicId});}finally{release();}
    const stale=await slow;
    assert.equal(stale.status,429);
    console.log('Concurrent Join rejected stale admission');
    return winner;
  }
  function bind(site){
    const ref=fixture.doc(site.ledger().path);
    if(gate)assert.equal(gate.path,ref.path);
    gate=ref;
    // All assertions and injected changes use the unmetered client.
    return {...site,ledger:()=>gate,marker:fixture.doc(site.marker.path)};
  }
  async function mark(phase){
    const budget=(await gate.get()).get('used');
    const current=probe.totals.slice();
    const row={phase,sdk:delta(current,prior),ledger:delta(budget,charged),total:current};
    console.log(JSON.stringify(row));
    prior=current;
    charged=budget;
    return row;
  }
  async function capacity(label,topicId){
    const used=(await gate.get()).get('used');
    const checks={};
    const observed={};
    for(const op of ['checkMr1','createMr1','joinMr1']){
      checks[op]=allowed(used,reserved(op));
      observed[op]=allowed(probe.totals,reserved(op));
    }
    if(topicId){
      const round=await fixture.doc('sandboxRounds/'+topicId).get();
      const plan=require('./join-budget').plan(round,cost.joinMr1);
      assert(plan.stamp);
      const sized=plan.limit.map((n,i)=>n+[6,2,0][i]);
      console.log('Round reservation',sized);
      checks.sized=allowed(used,sized);
      observed.sized=allowed(probe.totals,sized);
    }
    console.log(label,JSON.stringify({used,checks,observed}));
    return checks;
  }
  const policy=async person=>fixture.doc('sandboxAccess/'+person.info.uid).set({...person.role,epoch:1});
  const access=async uid=>(await db.doc('sandboxAccess/'+uid).get()).data();
  async function ready(predicate){
    for(let i=0;i<500;i++){if(await predicate())return;await delay(50);}
    throw Error('Watch readiness deadline');
  }

  async function quiet(people,topicId){
    const heads=await Promise.all(people.map(v=>v.send('detail',{topicId,kind:'latest'})));
    assert(heads.every(h=>h.version===0));
    await mark('Six imported discussion views');
    const start=Date.now(),before=listening;
    const result=await Promise.all(people.map(v=>v.send('watch',{topicId,version:0})));
    assert.equal(listening-before,6);
    assert(result.every(r=>r.changed===false));
    console.log('Quiet interval ms',Date.now()-start);
    const idle=await mark('Six quiet waits');
    assert.deepEqual(idle.sdk,idle.ledger);
    await Promise.all(people.map(v=>v.send('renew')));
    const renew=await mark('Six renewals');
    assert.deepEqual(renew.sdk,renew.ledger);
    quietCycle=idle.sdk;
    renewCycle=renew.sdk;
  }
  async function live(people,topicId,post,tab){
    const [,b,m,c,d]=people;
    const extra=[tab(b),tab(b)];
    for(const t of extra)assert.equal((await t.restore()).leaseId,b.lease);
    const readers=[b,m,c,d,...extra];
    const detail=person=>person.send('detail',{topicId,kind:'latest'});
    const heads=await Promise.all(readers.map(detail));
    assert(heads.every(h=>h.version===0));
    const request={topicId,version:0};
    const dropped=new AbortController(),before=listening;
    const waits=readers.map((v,i)=>v.send('watch',request,200,undefined,i===2?dropped.signal:undefined));
    const disconnected=assert.rejects(waits[2],{name:'AbortError'});
    waits.splice(2,1);
    const others=Promise.all(waits);
    const open=async()=>Object.values((await gate.get()).get('watches')).reduce((n,s)=>n+s.open.length,0);
    async function change(){
      await ready(()=>listening-before===6);
      dropped.abort();
      await disconnected;
      await ready(async()=>await open()===5);
      return post();
    }
    const [events,posted]=await Promise.all([others,change()]);
    assert(events.every(e=>e.changed===true));
    assert.equal(await open(),0);
    assert.deepEqual(await c.send('watch',request),{changed:true});
    await mark('Six tabs, disconnect, message and reconnect');
    // Regaining visibility revalidates the lease and reads the current
    // round before refreshing the thread. No notification carries content.
    assert.equal((await c.send('session')).adoption.leaseId,c.lease);
    await Promise.all(readers.map(async person=>{
      assert.equal((await person.send('round',{topicId})).phase,'chat');
      const page=await detail(person);
      assert.equal(page.version,1);
      assert.equal(page.rows.length,1);
    }));
    await mark('Focus and six content refreshes');
    return posted;
  }
  function finish(complete){
    probe.close();
    if(complete){
      assert.deepEqual(prior,charged,'Unaccounted operations');
      assert(prior.every((v,i)=>v<=ceiling[i]),'Measured ceiling exceeded');
      const longer=hour(prior,quietCycle,renewCycle);
      console.log('Ordinary headroom / hour scenario / hour headroom',JSON.stringify(
        [headroom(prior),longer,headroom(longer)]));
    }
    console.log('SDK totals / ledger / difference',JSON.stringify([prior,charged,delta(prior,charged)]));
  }
  return {controls,concurrentJoin,bind,policy,access,mark,capacity,quiet,live,finish,db};
}
function selectMembers(participants,rows){
  const eligible=new Set(rows.map(String));
  const ids=[...new Set(participants.map(String))].filter(id=>eligible.has(id)).slice(0,6);
  assert.equal(ids.length,6,'Need six confirmed members');
  return ids;
}
module.exports={trial,delta,reserved,selectMembers,hour,headroom};
