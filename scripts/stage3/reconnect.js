'use strict';
// Called only from continuity's guarded, initially empty emulator exercise.
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');

module.exports=async function burst({page,origin,cookie,binding,topicId,post,send,until,clock,ledger,listening,advance}){
  const ctx=page.context();
  const tabs=[page,await ctx.newPage(),await ctx.newPage()];
  const frames=tabs.map(p=>p.frameLocator('#reader'));
  const traces=tabs.map(()=>[]);
  const counts=(cmd)=>traces.map(t=>t.filter(c=>c===cmd).length);
  const account=async()=>Object.values((await ledger.get()).get('watches'))[0];
  const watch={leaseId:binding.leaseId,topicId,version:0};
  await ctx.addCookies([{name:'exercise',value:cookie.split('=')[1],url:origin,httpOnly:true}]);
  let remote=0,committed=0,refusals=0;
  const drops=[];
  try{
    await page.clock.install({time:new Date(clock())});
    for(const [i,p] of tabs.entries()){
      p.on('response',r=>{if(r.status()===429&&r.request().postDataJSON().command==='watch')refusals++;});
      await p.route('**/*',async route=>{
        const req=route.request();
        if(new URL(req.url()).origin!==origin){remote++;return route.abort();}
        if(req.url()===origin+'/reader'){
          const {command}=req.postDataJSON();
          traces[i].push(command);
          if(command==='renew'&&i!==2){
            if(i===1){
              const result=await route.fetch();
              assert.equal(result.status(),200);
              committed++;
            }
            return route.abort('connectionreset');
          }
          if(command==='watch'&&[1,3].includes(counts('watch')[i])){
            const result=await route.fetch({timeout:110000});
            assert.deepEqual(await result.json(),{changed:true});
            // Hold until all three responses can be interrupted together.
            drops.push(route);
            return;
          }
        }
        return route.continue();
      });
      await p.bringToFront();
      await p.goto(origin);
      await frames[i].locator('#sandbox-refresh').waitFor({timeout:20000});
      await frames[i].locator('.dash-card[data-section=chat]').click({timeout:15000});
      await frames[i].locator('#section-modal-body [data-topic-id="'+topicId+'"]').click({timeout:10000});
      await until(()=>listening()===i+1,'tab subscription');
    }
    await send(0,'watch',watch,429);
    advance();
    await page.clock.fastForward(600000);
    await until(()=>committed===1&&counts('session').every((n,i)=>n>=(i===2?1:2)),'renewal reconciliation');
    await delay(600);
    assert.deepEqual(counts('renew'),[1,1,1]);
    assert.deepEqual(counts('identify'),[1,1,1]);
    assert.deepEqual(counts('session'),[2,2,1]);
    const actual=(await send(0,'session')).adoption;
    assert.equal(actual.leaseId,binding.leaseId);
    assert(actual.expiresAt>binding.expiresAt);
    console.log('Three renewals. One blocked, one committed response lost, one delivered. Two session checks.');
    async function interrupt(text){
      await post(text);
      await until(()=>drops.length===3,'held notifications');
      await Promise.all(drops.splice(0).map(route=>route.abort('connectionreset')));
    }
    async function visible(text){
      for(const frame of frames){
        const cards=frame.locator('#section-modal-body .topic-message-card').filter({hasText:text});
        await cards.first().waitFor({timeout:12000});
        assert.equal(await cards.count(),1);
      }
    }
    await interrupt('Gate one');
    await visible('Gate one');
    await until(()=>listening()===6,'first recovery');
    assert.equal((await account()).starts.length,9);
    await interrupt('Gate two');
    await visible('Gate two');
    await until(()=>refusals===3,'account limit');
    await delay(2200);
    assert.deepEqual(counts('watch'),[5,5,5]);
    const state=await account();
    assert.equal(state.starts.length,12);
    assert.equal(state.open.length,0);
    console.log('12 starts, 3 refused, no outstanding slots. Waiting for rolling expiry.');
    await post('Gate three');
    await delay(Math.max(0,state.starts.at(-1)+60100-Date.now()));
    assert.deepEqual(counts('watch'),[5,5,5]);
    await Promise.all(tabs.map(p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')))));
    await until(()=>listening()===9,'fresh window');
    for(const text of ['Gate one','Gate two','Gate three'])await visible(text);
    assert.equal((await account()).open.length,3);
    await Promise.all(tabs.map(p=>p.close()));
    await until(async()=>(await account()).open.length===0,'slot cleanup');
    await ledger.update({used:[39800,15800,0]});
    await send(0,'renew',{leaseId:binding.leaseId},429);
    assert.equal((await send(0,'session')).adoption.expiresAt,actual.expiresAt);
    await send(0,'release',{leaseId:binding.leaseId});
    assert.equal((await send(0,'session')).adoption,null);
    const used=(await ledger.get()).get('used');
    assert(used[0]<=40000&&used[1]<=16000&&used[2]<=16000);
    assert.equal(remote,0);
    console.log('Three tabs caught up once each. Daily reserve allowed release.',{used,remote});
  }catch(e){console.log({traces,refusals,listening:listening()});throw e;}
};
