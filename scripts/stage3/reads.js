'use strict';
// Offline planning model only. There is no Firestore connection, persistent
// cache, deployment path or import of this module by the running reader.
const assert=require('node:assert/strict');
const {hash}=require('../../functions/context-review');
const {profileIndex}=require('../../functions/sandbox/profile-filter');
const {fields}=require('../../functions/sandbox/mr1-offline');
const {score}=require('../stage2/mr1-matching');
const projectId='demo-isr-sandbox';
const stamp='2026-12-28T12:00:00.000Z';
const cities={Bilim:[47.594,7.614],Andim:[47.5,7.5]};
const populationHash=data=>hash(data.map(row=>hash(row)));
const combined=[...new Set([...fields,'gender'])];
function fixture(){
  return Array.from({length:9150},(_,i)=>({
    uid:i+1,displayName:'Resident '+(i+1),sandboxEligible:true,birthDate:'1990-01-01',
    gender:i%2?'female':'male',post:[{job:i%7?'Florist':'Teacher'}],skills:[],socialRelations:[],
    features:[],geography:[{type:'home',geo:i<40?cities.Bilim:i<100?cities.Andim:[46,8]}]
  })).sort((a,b)=>String(a.uid)<String(b.uid)?-1:1);
}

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
function projection(source,expectedCount){
  assert.equal(source.projectId,projectId,'Sandbox only');
  let saved;
  const meter={pointers:0,loaded:0,local:{rows:0}};
  async function open(version,at,draft){
    meter.pointers++;
    const key=[projectId,version,at.slice(0,10)].join('/');
    assert(version && (!draft || draft===key),'stale draft');
    if(saved?.key!==key){
      const ready=(async()=>{
        const page=await source.collection('users').where('sandboxEligible','==',true).select(...combined).get();
        const data=page.docs.map(d=>d.data());
        assert.equal(data.length,expectedCount);
        meter.loaded+=page.size;
        assert(page.docs.every((doc,i)=>doc.id===String(data[i].uid)),'wrong document ID');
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
async function run(){
  const data=fixture();
  const baseline={rows:0},candidate={rows:0};
  const raw=reader(data,baseline);
  const cache=projection(reader(data,candidate),data.length);
  const version=populationHash(data.map(row=>Object.fromEntries(combined.map(k=>[k,row[k]]))));
  const directory=db=>profileIndex(db,db.collection('users'),()=>Date.parse(stamp));
  const initial=await cache.open(version,stamp);
  const expected=await directory(raw);
  const [list,repeated]=await Promise.all([directory(initial.db),directory(initial.db)]);
  assert.equal(list,repeated);
  assert.deepEqual(list,expected);
  assert.equal(list.size,9150);
  const measurements=[];
  for(const [city,point] of Object.entries(cities)){
    const input={city,title:city+' park entrance',description:'Ramp and footpath',context:''};
    const checked=await cache.open(version,stamp);
    const direct=await score(raw,input,point,stamp);
    const projected=await score(checked.db,input,point,stamp);
    assert.deepEqual(projected,direct);
    const publish=await cache.open(version,stamp,checked.key);
    const tx={get:query=>query.get()};
    const current=await score(raw,input,point,stamp,direct.bundle,tx);
    const proposed=await score(publish.db,input,point,stamp,projected.bundle,tx);
    assert.deepEqual(proposed,current);
    assert.deepEqual(proposed.population,projected.population);
    measurements.push({city,members:current.rows.length,baseline:baseline.rows,
      candidate:candidate.rows+cache.meter.pointers});
  }
  assert.deepEqual(measurements.map(m=>[m.baseline,m.candidate]),[[27450,9153],[45750,9155]]);
  const next='2026-12-29T12:00:00.000Z';
  await assert.rejects(cache.open(version,next,initial.key),/stale draft/);
  data[0]={...data[0],displayName:'Updated resident'};
  const changed=populationHash(data.map(row=>Object.fromEntries(combined.map(k=>[k,row[k]]))));
  await assert.rejects(cache.open(changed,stamp,initial.key),/stale draft/);
  await assert.rejects(cache.open('invalid',stamp),/wrong population/);
  const before=candidate.rows;
  const refresh=()=>cache.open(changed,stamp);
  const [a,b]=await Promise.all([refresh(),refresh()]);
  assert.equal(a.db,b.db);
  assert.equal(candidate.rows-before,9150);
  assert.equal((await directory(a.db)).get('1').displayName,'Updated resident');
  assert.equal(list.get('1').displayName,'Resident 1');
  console.log(JSON.stringify({profiles:list.size,measurements,verified:'directory, both MR1 runs, day, version, integrity, concurrent refresh'}));
}
if(require.main===module)run().catch(e=>{console.error(e.message.slice(0,250));process.exitCode=1;});

module.exports={combined,populationHash,projection};
