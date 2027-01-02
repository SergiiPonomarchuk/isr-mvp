'use strict';
// Synthetic disclosure races on a disposable, operator-owned fixture.
// The peer completes its change before the worker consumes the topic event.
const assert=require('node:assert/strict');
const {createHash,randomUUID:id}=require('node:crypto');
const {pairedId,day,guard}=require('./cohort-runtime');
const {pair,origin}=require('./review-transport');
const {target}=require('./proof-policy');
const {hash}=require('../../functions/context-review');
const {withdrawPaired}=require('./withdraw-access');
const {observe}=require('./worker-observer');
const digest=x=>createHash('sha256').update(x).digest('hex');

async function watchRaces(db,peer,reviewEntry,Query){
  guard(db);
  guard(peer);
  const site=reviewEntry(db);
  const ledger=peer.doc('sandboxCohortBudgets/'+pairedId+'-'+day(Date.now()));
  const read=async()=> (await ledger.get()).get('used');
  const before=await read();
  const meter=observe(db,Query);
  const doc=Object.getPrototypeOf(db.doc('users/example'));
  const listen=doc.onSnapshot;
  const rejected={};
  let hook;
  doc.onSnapshot=function(accept,reject){
    if(this.firestore!==db||this.parent.id!=='sandboxTopicVersions')
      return listen.call(this,accept,reject);
    return listen.call(this,snap=>{
      const change=hook;
      hook=null;
      if(change)change().then(()=>accept(snap),reject);
      else accept(snap);
    },reject);
  };
  try{
    const cases=['logout','role','eligibility','lease','withdrawal'];
    for(const [i,kind] of [...cases,'admission'].entries()){
      const uid='synthetic-watch'+i,profileId=String(2100+i);
      const cookie={secret:id(),scope:id()},context=id(),principal=pair(uid);
      const now=Date.now(),seconds=Math.floor(now/1000),until=now+120000;
      const iap={verified:true,sub:principal.subject,iss:target.iapIssuer,
        aud:target.iapAudience,iat:seconds,exp:seconds+120};
      const topicId='probe'+i,leaseId=id(),binding={profileId,leaseId,expiresAt:until};
      const policy=peer.doc('sandboxAccess/'+uid),root=peer.doc('sandboxEntrySessions/'+digest(cookie.secret));
      const profile=peer.doc('users/'+profileId),lease=peer.doc('sandboxProfileLeases/'+profileId);
      const view=digest('view:'+cookie.secret);
      const grant=root.collection('views').doc(view).collection('topics').doc(hash([topicId,leaseId]));
      await peer.batch().create(policy,principal).create(profile,{sandboxEligible:true,displayName:'Example'})
        .create(root,{uid,scope:cookie.scope,epoch:1,browser:digest(context),active:true,authTime:seconds*1000,until})
        .create(peer.doc('sandboxAdoptions/'+uid),binding).create(lease,{uid,...binding})
        .create(grant,{until}).commit();
      const request=()=>site.request({uid,context,cookie,iap},{origin,path:'/reader',method:'POST',top:true,
        headers:{host:new URL(origin).host,origin,'content-type':'application/json',
          'x-sandbox-csrf':digest('csrf:'+cookie.secret),'x-sandbox-view':view},
        raw:JSON.stringify({command:'watch',topicId,leaseId,version:1})});
      if(kind==='admission'){
        // Separate from the hour. Exercise both sides of watch reservation
        // with a second SDK client closing the disposable fixture.
        console.log('Denied',cases.length,'changed watches after valid controls. SDK and ledger',meter.totals);
        for(const point of ['session','notification']){
          const transaction=db.runTransaction;
          const prior=meter.totals.slice();
          let closed=false;
          const close=async()=>{
            await ledger.update({closed:true});
            closed=true;
          };
          if(point==='session'){
            db.runTransaction=async(...args)=>{
              const result=await transaction.apply(db,args);
              if(!closed&&result?.view===view)await close();
              return result;
            };
          }else hook=close;
          let denied;
          try{denied=await request();}
          finally{db.runTransaction=transaction;}
          assert(closed&&denied.status===429&&!denied.value&&!denied.cookie,point);
          const state=(await ledger.get()).data();
          assert(state.closed&&state.slots.length===0);
          assert(Object.values(state.watches||{}).every(row=>row.open.length===0));
          assert.deepEqual(state.used,before.map((n,j)=>n+meter.totals[j]));
          console.log('Watch refused at',point,meter.totals.map((n,j)=>n-prior[j]));
          await ledger.update({closed:false});
          const resumed=await request();
          assert(resumed.status===200&&resumed.value?.changed===true);
          assert.deepEqual(await read(),before.map((n,j)=>n+meter.totals[j]));
        }
        console.log('Both reopenings caught up. Settled fixture totals',meter.totals);
        continue;
      }
      const control=await request();
      assert(control.status===200&&control.value?.changed===true);
      let changed=false;
      hook=async()=>{
        await {
          logout:()=>root.update({active:false}),role:()=>policy.update({owner:true}),
          eligibility:()=>profile.update({sandboxEligible:false}),lease:()=>lease.update({leaseId:id()}),
          withdrawal:async()=>assert.equal((await withdrawPaired(peer,uid,1)).outcome,'released')
        }[kind]();
        changed=true;
      };
      const prior=meter.totals.slice();
      const denied=await request();
      rejected[kind]=meter.totals.map((n,j)=>n-prior[j]);
      assert(changed&&[401,403].includes(denied.status)&&!denied.value&&!denied.cookie,kind);
      assert.deepEqual(await read(),before.map((n,j)=>n+meter.totals[j]));
    }
    console.log('Rejected watch operations',JSON.stringify(rejected));
  }finally{
    doc.onSnapshot=listen;
    meter.close();
  }
}
module.exports={watchRaces};
