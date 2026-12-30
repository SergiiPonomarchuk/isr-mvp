'use strict';
const {isDeepStrictEqual:equal}=require('node:util');
const {fields}=require('../../functions/sandbox/mr1-offline');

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
module.exports={meter};
