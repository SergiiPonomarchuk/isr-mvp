'use strict';
// Test driver only. Optional preload in a disposable worker, outside the
// package. No document paths, request content or credentials leave the process.
function observe(db,Query){
  const totals=[0,0,0];
  const scope=new (require('node:async_hooks').AsyncLocalStorage)();
  const buckets=Object.create(null);
  const outcomes=Object.create(null);
  async function measure(label,work){
    const row=buckets[label]??=[0,0,0,0];
    row[0]++;
    // The status is known only after all checks, including disclosure.
    // Keep this request's counts separate until then, even under overlap.
    const request={row,cost:[1,0,0,0]};
    let result;
    try{
      result=await scope.run(request,work);
      return result;
    }finally{
      const status=result?.status;
      const ok=label==='cleanup'?Number.isInteger(result?.removed):status>=200&&status<300;
      const key=ok?'ok':[401,403,429].includes(status)?label+'-'+status:'unexpected';
      const group=outcomes[key]??=[0,0,0,0];
      request.cost.forEach((n,i)=>group[i]+=n);
      // Charge late listener deliveries to the settled request's group.
      request.cost=group;
    }
  }
  function charge(i,n=1,request=scope.getStore()){
    totals[i]+=n;
    if(request){
      request.row[i+1]+=n;
      request.cost[i+1]+=n;
    }
  }
  let stale=0;
  const restore=[];
  function hook(obj,key,wrap){
    const original=obj[key];
    const own=Object.hasOwn(obj,key);
    obj[key]=wrap(original);
    restore.push(()=>{if(own)obj[key]=original;else delete obj[key];});
  }
  const doc=Object.getPrototypeOf(db.doc('sandboxAccess/example'));
  hook(db,'getAll',fn=>async function(...args){
    const rows=await fn.apply(this,args);
    charge(0,rows.length);
    return rows;
  });
  // Non-transactional directory scans use Query.get(). Ignore the separate
  // fixture client even though both clients share the same SDK prototypes.
  hook(Query.prototype,'get',fn=>async function(...args){
    const page=await fn.apply(this,args);
    if(this.firestore===db)charge(0,Math.max(1,page.size));
    return page;
  });
  hook(doc,'onSnapshot',fn=>function(accept,...rest){
    // A notification can arrive in another request's async context.
    const owner=scope.getStore();
    return fn.call(this,row=>{if(this.firestore===db)charge(0,1,owner);accept(row);},...rest);
  });
  hook(doc,'set',fn=>function(...args){
    if(this.firestore===db)charge(1);
    return fn.apply(this,args);
  });
  // Count only successful conditional updates. Stale snapshots still
  // increment getAll above, without writing a document.
  if(typeof doc.update==='function')hook(doc,'update',fn=>async function(...args){
    let result;
    try{result=await fn.apply(this,args);}
    catch(error){
      if(this.firestore===db&&error.code===9)stale++;
      throw error;
    }
    if(this.firestore===db)charge(1);
    return result;
  });
  hook(db,'runTransaction',fn=>function(work,options){
    return fn.call(this,tx=>work(new Proxy(tx,{get(target,k){
      if(['get','getAll'].includes(k))return async(...args)=>{
        const rows=await target[k](...args);
        charge(0,Array.isArray(rows)?rows.length:Math.max(1,rows.size??1));
        return rows;
      };
      if(['set','update','delete','create'].includes(k))return (...args)=>{
        charge(k==='delete'?2:1);
        return target[k](...args);
      };
      throw Error('Unexpected transaction method');
    }})),options);
  });
  return {totals,buckets,outcomes,measure,get stale(){return stale;},close:()=>restore.reverse().forEach(f=>f())};
}

module.exports={observe};

if(process.env.BILIM_HOUR_PROBE==='1'){
  const sdk=require('node:module').createRequire(process.cwd()+'/package.json')('firebase-admin/firestore');
  const first=sdk.Firestore.prototype.getAll;
  sdk.Firestore.prototype.getAll=function(...args){
    sdk.Firestore.prototype.getAll=first;
    const {totals}=observe(this,sdk.Query);
    process.on('message',request=>{
      if(request==='measure')process.send({totals,rss:process.memoryUsage().rss,cpu:process.cpuUsage()});
    });
    return this.getAll(...args);
  };
}
