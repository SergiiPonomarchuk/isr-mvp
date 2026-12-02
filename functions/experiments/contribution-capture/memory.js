"use strict";
// Offline transactional serializer model; actual native sentinel/write proto only.
const G=require('./guard'),{Firestore,Timestamp}=require('@google-cloud/firestore');
function memory(){const db=new Firestore({projectId:G.PROJECT,host:G.HOST,ssl:false});db.request=db.requestStream=()=>{throw Error('offline_network_refused');};const rows=new Map(),metrics=[];let queue=Promise.resolve(),clock=0;
const store={rows,metrics,admission:{session_id:'contribution_capture_20261202_01'},key:(c,id)=>G.physical('contribution_capture_20261202_01',c,id),get:async key=>{store.reads++;return rows.has(key)?structuredClone(rows.get(key)):null;},reads:0,
async transaction(name,fn){let release;const before=queue;queue=new Promise(r=>release=r);await before;try{const writes=[],result=await fn({get:store.get,create:(key,value)=>writes.push({key,value}),set:(key,value)=>writes.push({key,value,mode:'set'})});if(writes.length)await store.atomic(writes);return result;}finally{release();}},
async atomic(entries){const b=db.batch();for(const e of entries)b[e.mode||'create'](db.doc(e.key),G.encode(e.value));const m=G.measure({database:G.database,writes:b._ops.map(o=>o.op())},store.admission.session_id);metrics.push(m);for(const e of entries)if(e.mode!=='set'&&rows.has(e.key))throw Error('already_exists');const t=new Timestamp(1796234400,++clock*1000);for(const e of entries){const raw={...G.encode(e.value),committed_at:t};rows.set(e.key,G.decodeSnapshot({exists:true,data:()=>raw,updateTime:t}));}},close:()=>db.terminate()};return store;}
module.exports={memory};
