'use strict';
const assert=require('node:assert/strict');
const {hash}=require('../../functions/context-review');
const {fields}=require('../../functions/sandbox/mr1-offline');
const projectId='demo-isr-sandbox';
const populationHash=data=>hash(data.map(row=>hash(row)));
const combined=[...new Set([...fields,'gender'])];
// Only the two population query shapes. Count returned documents, never
// treat a field mask as a discount. The in-memory copy has a separate meter.
function reader(rows,meter){
  function query(names,limit=Infinity,start=0){
    return {
      where(...args){assert.deepEqual(args,['sandboxEligible','==',true]);return this;},
      select(...keys){assert(keys.every(key=>combined.includes(key)));return query(keys);},
      orderBy(){return this;},limit(n){return query(names,n);},
      startAfter(cursor){return query(names,limit,cursor.offset+1);},
      async get(){
        const page=rows.slice(start,start+limit);
        meter.rows+=Math.max(1,page.length);
        return {size:page.length,docs:page.map((row,i)=>({
          id:String(row.uid),offset:start+i,
          data:()=>structuredClone(Object.fromEntries(names.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])))
        }))};
      }
    };
  }
  return {projectId,collection(name){assert.equal(name,'users');return query();}};
}

// Model a trusted, immutable generation and a pointer read at each operation.
// A real publication must read the pointer inside its Firestore transaction.
const chunkCount=92;
// Closed seed only. A truncated, mixed or tampered projection cannot replace
// the immutable population. The digest below covers every field in order.
function unpack(docs){
  assert.equal(docs.length,chunkCount,'Incomplete roster');
  return docs.flatMap((doc,i)=>{
    assert.equal(doc.id,String(i).padStart(3,'0'),'Wrong roster chunk');
    const {body}=doc.data();
    assert(typeof body==='string'&&body.length<200000);
    const raw=require('node:zlib').gunzipSync(Buffer.from(body,'base64'),{maxOutputLength:1048576});
    const rows=JSON.parse(raw);
    assert(Array.isArray(rows)&&rows.length===(i===chunkCount-1?50:100),'Wrong chunk size');
    return rows;
  });
}
function projection(source,expectedCount,packed=false){
  assert.equal(source.projectId,projectId,'Sandbox only');
  let saved;
  const meter={pointers:0,loaded:0,local:{rows:0}};
  async function open(version,at,draft){
    meter.pointers++;
    const key=[projectId,version,at.slice(0,10)].join('/');
    assert(version && (!draft || draft===key),'stale draft');
    if(saved?.key!==key){
      const ready=(async()=>{
        const page=packed?await source.collection('sandboxRoster').limit(chunkCount+1).get():
          await source.collection('users').where('sandboxEligible','==',true).select(...combined).get();
        const data=packed?unpack(page.docs):page.docs.map(d=>d.data());
        assert.equal(data.length,expectedCount);
        meter.loaded+=page.size;
        assert(packed||page.docs.every((doc,i)=>doc.id===String(data[i].uid)),'wrong document ID');
        assert.equal(populationHash(data),version,'wrong population');
        // Keep the source copy private to these read-only query adapters.
        const frozen=structuredClone(data);
        return reader(frozen,meter.local);
      })();
      saved={key,ready};
      ready.catch(()=>{if(saved?.ready===ready)saved=undefined;});
    }
    return {key,db:await saved.ready};
  }
  return {meter,open};
}
module.exports={chunkCount,unpack,combined,populationHash,projection,reader};
