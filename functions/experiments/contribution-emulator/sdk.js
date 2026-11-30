"use strict";
const fs=require('node:fs'),path=require('node:path'),G=require('./guard');
function fail(code){throw new Error(code);}
function clientGuard(db){G.target();if(db.projectId!==G.PROJECT||db._settings.servicePath!=='127.0.0.1'||db._settings.port!==8186||db._settings.ssl!==false)fail('client_refused');}
async function open(directory,admission,caseId){
 G.target();if(admission.version!==G.VERSION||admission.session_id!=='contribution_e1_20261130_01'||admission.project!==G.PROJECT||admission.host!==G.HOST||!(admission.cases.includes(caseId)&&(G.CASES.includes(caseId)||caseId===G.PARENT_CASE)))fail('admission_refused');
 const local=JSON.parse(fs.readFileSync(path.join(directory,'admission.json'),'utf8'));if(G.hash(local)!==G.hash(admission))fail('handshake_refused');
 G.network();const {Firestore}=require('@google-cloud/firestore'),db=new Firestore({projectId:G.PROJECT,host:G.HOST,ssl:false});clientGuard(db);
 const budget=new G.Budget(path.join(directory,'rpc-journal.jsonl'),admission.session_id,G.hash(admission));if(admission.completed_carry&&!budget.rows.length){const priorDir=path.resolve(directory,'../continuation-2'),c=admission.completed_carry;for(const [name,sha]of Object.entries(c.files)){if(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(priorDir,name))).digest('hex')!==sha)fail('completed_carry_file');}const prior=JSON.parse(fs.readFileSync(path.join(priorDir,'admission.json'),'utf8'));if(G.hash(prior)!==c.manifest_hash)fail('completed_carry_manifest');budget.carryCompleted(path.join(priorDir,'rpc-journal.jsonl'),c.manifest_hash,c.files['rpc-journal.jsonl']);}if(admission.carry_from&&!budget.rows.length){const old=path.resolve(directory,'../continuation-1'),prior=JSON.parse(fs.readFileSync(path.join(old,'admission.json'),'utf8'));if(G.hash(prior)!==admission.carry_from.manifest_hash)fail('carry_manifest');budget.carry(path.join(old,'rpc-journal.jsonl'),admission.carry_from.manifest_hash,admission.carry_from.journal_sha256,admission.case1_remaining_ms);}const meta=JSON.parse(fs.readFileSync(path.join(directory,'case-'+caseId+'.json'),'utf8'));if(meta.admission_hash!==G.hash(admission))fail('case_handshake');budget.start(caseId,meta.wall_deadline);
 const session={db,budget,step:'initialize',metrics:[],admission};const options=db.createCallOptions.bind(db);
 db.createCallOptions=(method,retries)=>({...options(method,[]),retry:null,timeout:Math.max(1,Math.min(30000,budget.cases.get(caseId).deadline-Date.now()))});
 function charge(method,request){clientGuard(db);const m=G.rpc(method,request,admission.session_id);const paths=(request.writes||[]).map(w=>w.update.name.slice(G.prefix.length));budget.charge(session.step+'_'+method,{reads:m.reads||0,writes:m.writes||0,bytes:m.reserved_bytes||0,commits:method==='commit'?1:0,paths});session.metrics.push({method,step:session.step,...m});}
 const request=db.request.bind(db),stream=db.requestStream.bind(db);
 db.request=(method,r,...args)=>{charge(method,r);return request(method,r,...args);};
 db.requestStream=(method,bidirectional,r,...args)=>{charge(method,r);return stream(method,bidirectional,r,...args);};
 const store=new Store(session);store.control=session;return store;
}
class Store{
 constructor(session){Object.assign(this,session);this.serial=0;}
 key(collection,id){return G.physical(this.admission.session_id,collection,id);}
 ref(key){if(!G.allowed(key,this.admission.session_id))fail('path_refused');return this.db.doc(key);}
 stepName(prefix){this.step=prefix+'_'+this.serial++;return this.step;}
 // Interceptor reads the same live session field, not a detached copy.
 async getMany(keys){const out=[];for(let i=0;i<keys.length;i+=64){this.stepName('read');this.sessionStep();const snaps=await this.db.getAll(...keys.slice(i,i+64).map(k=>this.ref(k)));for(let j=0;j<snaps.length;j++){if(snaps[j].ref.path!==keys[i+j])fail('read_order');out.push(snaps[j].exists?G.decode(snaps[j].data()):null);}}return out;}
 async get(key){return (await this.getMany([key]))[0];}
 sessionStep(){this.control.step=this.step;}
 async writes(entries){let at=0;while(at<entries.length){const chunk=[];let batch=this.db.batch(),m;while(at+chunk.length<entries.length&&chunk.length<15){const e=entries[at+chunk.length],tryBatch=this.db.batch();for(const row of [...chunk,e])tryBatch[row.mode||'create'](this.ref(row.key),row.raw?row.value:G.encode(row.value));try{m=G.measure({database:G.database,writes:tryBatch._ops.map(o=>o.op())},this.admission.session_id);}catch(error){if(!chunk.length)throw error;break;}chunk.push(e);batch=tryBatch;}if(!chunk.length)fail('batch_empty');this.stepName('write');this.sessionStep();await batch.commit();at+=chunk.length;}return at;}
 async atomic(entries){const batch=this.db.batch();for(const e of entries)batch[e.mode||'create'](this.ref(e.key),e.raw?e.value:G.encode(e.value));G.measure({database:G.database,writes:batch._ops.map(x=>x.op())},this.admission.session_id);this.stepName('atomic');this.sessionStep();await batch.commit();}
 async immutable(key,value){const old=await this.get(key);if(old!==null){if(G.hash(old)!==G.hash(value))fail('immutable_conflict');return false;}await this.writes([{key,value}]);return true;}
 async transaction(name,callback){this.stepName(name);this.sessionStep();return this.db.runTransaction(async tx=>{const get=async key=>{const snap=await tx.get(this.ref(key));return snap.exists?G.decode(snap.data()):null;};return callback({get,create:(key,value)=>tx.create(this.ref(key),G.encode(value)),set:(key,value)=>tx.set(this.ref(key),G.encode(value))});},{maxAttempts:1});}
 async close(){await this.db.terminate();}
}
// Keep instrumentation's per-step counter synchronized with the returned store.
const makeOpen=open;
module.exports={open:async(...args)=>{const store=await makeOpen(...args);return store;},Store,clientGuard};
