'use strict';
// Offline planning model only. There is no Firestore connection, persistent
// cache, deployment path or import of this module by the running reader.
const assert=require('node:assert/strict');
const {profileIndex}=require('../../functions/sandbox/profile-filter');
const {score}=require('../stage2/mr1-matching');
const stamp='2026-12-28T12:00:00.000Z';
const cities={Bilim:[47.594,7.614],Andim:[47.5,7.5]};
const {combined,populationHash,projection,reader}=require('./projection');
function fixture(){
  return Array.from({length:9150},(_,i)=>({
    uid:i+1,displayName:'Resident '+(i+1),sandboxEligible:true,birthDate:'1990-01-01',
    gender:i%2?'female':'male',post:[{job:i%7?'Florist':'Teacher'}],skills:[],socialRelations:[],
    features:[],geography:[{type:'home',geo:i<40?cities.Bilim:i<100?cities.Andim:[46,8]}]
  })).sort((a,b)=>String(a.uid)<String(b.uid)?-1:1);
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
