'use strict';
// Closed, disposable generation only. Export before creating any access,
// challenge, lease, session or participant record.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs'), path = require('node:path');
const {initializeApp,deleteApp} = require('firebase-admin/app');
const {gzipSync,gunzipSync} = require('node:zlib');
const {getFirestore,FieldPath,FieldValue,GeoPoint,Timestamp} = require('firebase-admin/firestore');
const {guard} = require('./cohort-runtime');
const {PROJECT} = require('../../functions/sandbox/operations');
const {origins,inventory} = require('./privacy-check');
const counts = require('../../specs/tasks/D2-sandbox-history-preflight.json').documents_by_collection;

function ordered(x) {
  if (Array.isArray(x)) return x.map(ordered);
  if (!x || typeof x !== 'object') return x;
  if (typeof x.toArray === 'function') return {$kind:'vector',data:x.toArray()};
  if (x instanceof Timestamp) return {$kind:'timestamp',data:[x.seconds,x.nanoseconds]};
  if (x instanceof GeoPoint) return {$kind:'geo',data:[x.latitude,x.longitude]};
  if (Buffer.isBuffer(x)) return {$kind:'bytes',data:x.toString('base64')};
  assert(!Object.hasOwn(x,'$kind')&&Object.getPrototypeOf(x)===Object.prototype);
  return Object.fromEntries(Object.keys(x).sort().map(k => [k,ordered(x[k])]));
}
const canonical = x => JSON.stringify(ordered(x));
function decode(key,x){
  if (!x || typeof x !== 'object' || !Object.hasOwn(x,'$kind')) return x;
  switch(x.$kind){
    case 'vector': return FieldValue.vector(x.data);
    case 'timestamp': return new Timestamp(...x.data);
    case 'geo': return new GeoPoint(...x.data);
    case 'bytes': return Buffer.from(x.data,'base64');
    default: throw Error('Unexpected backup field');
  }
}
async function signature(db,visit) {
  const result = {};
  for (const [name,n] of Object.entries({...counts,sandboxRoster:92,sandboxRounds:76})) {
    const q=name==='discussions__messages'?db.collectionGroup('messages'):db.collection(name);
    const digest=createHash('sha256');
    // The emulator materializes even a streaming query. Read keys first,
    // then bound the data in flight, especially for the historical vectors.
    const keys=(await q.orderBy(FieldPath.documentId()).select().get()).docs;
    assert.equal(keys.length,n,name);
    const page=name==='user_vectors'?24:150;
    for(let i=0;i<n;i+=page){
      const docs=await db.getAll(...keys.slice(i,i+page).map(d=>d.ref));
      if(visit)visit(docs.map(d=>[d.ref.path,d.data()]));
      for(const doc of docs){
        assert(doc.exists);
        digest.update(canonical([doc.ref.path,doc.data()])+'\n');
      }
    }
    console.log('Checked',name,n);
    result[name]=digest.digest('hex');
  }
  return result;
}
async function seed(db,dir) {
  guard(db);
  const allowed = [...Object.keys(counts).filter(k=>k!=='discussions__messages'),'sandboxRoster'];
  assert.deepEqual((await db.listCollections()).map(c=>c.id).sort(),allowed.sort());
  await inventory(db);
  const {rounds}=await origins(db);
  assert.equal(Object.keys(rounds).length,76);
  const batch=db.batch();
  for (const [key,round] of Object.entries(rounds)) batch.create(db.doc(key),round);
  await batch.commit();
  const stored=await db.collection('sandboxRounds').get();
  assert.deepEqual(Object.fromEntries(stored.docs.map(d=>[d.ref.path,d.data()])),rounds);
  console.log('Verified 24,953 sources, 194 membership maps and 76 voting overlays.');
  await save(db,dir);
}
const sha = raw => createHash('sha256').update(raw).digest('hex');
function filename(dir,i){return path.join(dir,'page-'+i+'.gz');}
async function save(db,dir){
  guard(db);
  fs.mkdirSync(dir);
  const pages=[];
  const collections=await signature(db,rows=>{
    const raw=gzipSync(canonical(rows),{level:1});
    fs.writeFileSync(filename(dir,pages.length),raw,{flag:'wx'});
    pages.push(sha(raw));
  });
  const data=JSON.stringify({pages,collections});
  fs.writeFileSync(path.join(dir,'generation.json'),data,{flag:'wx'});
  console.log('Closed 25,121-document backup ready',pages.length,sha(data));
}
async function restore(db,dir,expected,afterPage){
  guard(db);
  const data=fs.readFileSync(path.join(dir,'generation.json'));
  assert.equal(sha(data),expected);
  const {pages,collections}=JSON.parse(data);
  assert.equal((await db.listCollections()).length,0,'Require an empty disposable emulator');
  const load=i=>{
    const raw=fs.readFileSync(filename(dir,i));
    assert.equal(sha(raw),pages[i]);
    return raw;
  };
  // Verify every page before the first create. Recheck at actual use.
  for(let i=0;i<pages.length;i++)load(i);
  let total=0;
  for(let i=0;i<pages.length;i++){
    const rows=JSON.parse(gunzipSync(load(i)),decode);
    const batch=db.batch();
    for(const [key,value] of rows){
      const source=key.split('/').filter((_,index)=>index%2===0).join('__');
      assert(Object.hasOwn(counts,source)||['sandboxRoster','sandboxRounds'].includes(source));
      batch.create(db.doc(key),value);
      total++;
    }
    await batch.commit();
    await afterPage?.(i);
  }
  assert.equal(total,25121);
  assert.deepEqual(await signature(db),collections);
  await inventory(db);
  await origins(db);
  console.log('Verified all',total,'restored records. No access enabled.');
}
module.exports={signature,canonical,decode,save,restore};
if(require.main===module){
  guard({projectId:PROJECT});
  const app=initializeApp({projectId:PROJECT});
  const [dir,expected]=process.argv.slice(2);
  const work=expected?restore:seed;
  work(getFirestore(app),path.resolve(dir),expected).catch(e=>{
    console.error('Closed backup failure',e.code||e.name,e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,3));
    process.exitCode=1;
  }).finally(()=>deleteApp(app));
}
