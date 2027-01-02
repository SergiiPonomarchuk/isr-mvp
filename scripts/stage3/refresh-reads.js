'use strict';
// Test controller only. No synthetic records are reused outside this copy.
const assert=require('node:assert/strict');
const {isDeepStrictEqual:same}=require('node:util');
const {setTimeout:wait}=require('node:timers/promises');
const {randomUUID}=require('node:crypto');
const {WATCH_MS}=require('./session-limits');

async function refreshReads({people,ports,call,used,sample,log,active,worker}){
  const [observer,author]=people;
  const topicId=(await call(author,'createFollowUp',{topicId:'53',operationId:randomUUID(),
    title:'Refresh test',description:'Test the last message',location:'Bilim',options:[]})).topicId;
  const counts={};
  const reconcile=async()=>assert.deepEqual(await sample(),await used());
  async function measure(label,i,work){
    const totals=counts[label]??=[[0,0,0],[0,0,0]];
    const before=await worker(i);
    const reply=await work();
    const after=await worker(i);
    await reconcile();
    totals[i]=totals[i].map((n,j)=>n+after[j]-before[j]);
    return reply;
  }
  async function dashboards(label,expected,prior){
    const results=[];
    for(const [index,v] of people.entries()){
      const pair=[];
      for(const i of index%2?[1,0]:[0,1]){
        const home=await measure(label,i,()=>call(v,'dashboard',{},200,ports[i]));
        const entry=home.entries.find(e=>e.id===topicId);
        assert(entry);
        if(expected)assert.equal(entry.last_message_text,expected);
        if(prior)assert(same(home,prior[index]),'Unchanged dashboard drift');
        pair.push(home);
      }
      assert(same(...pair),'Dashboard changed across revisions');
      results.push(pair[0]);
    }
    log(label,JSON.stringify(counts[label]));
    return results;
  }
  const first=await dashboards('initial');
  await dashboards('unchanged',null,first);
  const latest=()=>call(observer,'detail',{topicId,kind:'latest'});
  let {version}=await latest();
  const watch=(label,i,trigger)=>measure(label,i,async()=>{
    const started=performance.now();
    const pending=call(observer,'watch',{topicId,version},200,ports[i]);
    let sent;
    if(trigger){
      await wait(1200);
      assert.equal(await active(),1);
      sent=performance.now();
      await call(author,'post',{topicId,operationId:randomUUID(),text:trigger},200,ports[1-i]);
    }
    const {changed}=await pending;
    const elapsed=performance.now()-(sent??started);
    assert.equal(changed,label!=='idle');
    if(label==='idle')assert(elapsed>=WATCH_MS-500);
    else assert(elapsed<10000,'Notification or reconnect delayed');
    assert.equal(await active(),0);
    log(label,i,Math.round(elapsed),'ms');
  });
  await reconcile();
  for(const i of [0,1])await watch('idle',i);
  for(const i of [0,1]){
    await watch('changed',i,'Notice '+i);
    // Reconnect to the other process with the last seen version.
    await watch('reconnect',1-i);
    const current=await latest();
    assert(current.version>version);
    version=current.version;
  }
  await dashboards('afterPost','Notice 1');
  log('Refresh comparison',JSON.stringify(counts));
  for(const [old,current] of Object.values(counts)){
    assert(current[0]<old[0],'Expected fewer reads');
    assert.deepEqual(current.slice(1),old.slice(1));
  }
}
module.exports={refreshReads};
