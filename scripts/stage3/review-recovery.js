'use strict';
// Operator-only drill. Hold the protected later journal in this process
// while replacing the disposable emulator. Do not copy sessions or keys.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {createHash} = require('node:crypto');
const {gunzipSync} = require('node:zlib');
const {setTimeout:wait} = require('node:timers/promises');
const {initializeApp,deleteApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {guard,validLedger} = require('./cohort-runtime');
const {PROJECT} = require('../../functions/sandbox/operations');
const {sourceVersion} = require('../stage2/profile');
const {canonical, decode, restore} = require('./review-backup');
const {withdraw} = require('./withdrawal');

const sha = x => createHash('sha256').update(x).digest('hex');
const fingerprint = row => sha(canonical(row));
const round='sandboxRounds/53', edit='sandboxProfileEdits/6277';
const durable = ['sandboxActivity','sandboxContributionReviews','sandboxContributionSnapshots',
  'sandboxIndependentIssues','sandboxIssueTitles','sandboxProfileEdits','sandboxTopicVersions',
  'sandboxThreads','sandboxCohortBudgets'];
const transient = ['sandboxAccess','sandboxAdoptions','sandboxProfileLeases','sandboxPopulationTests',
  'sandboxLoginStarts','sandboxLoginChallenges','sandboxLoginProofs','sandboxEntrySessions','sandboxIssueDrafts'];
const groups = ['posts','trialAccounts','tasks','seedMarks'];
const standard = ['actions','discussions','issue_vectors','issues','microcommunities',
  'microcommunity_members','user_vectors','users','sandboxRoster','sandboxRounds'];
const additions = new Set(['issues','discussions','microcommunity_members','issue_vectors',
  'microcommunities','sandboxRounds']);
function baseline(dir,digest) {
  const raw=fs.readFileSync(path.join(dir,'generation.json'));
  assert.equal(sha(raw),digest);
  const hashes=new Map();
  for(const [i,pin] of JSON.parse(raw).pages.entries()){
    const bytes=fs.readFileSync(path.join(dir,'page-'+i+'.gz'));
    assert.equal(sha(bytes),pin);
    for(const [key,row] of JSON.parse(gunzipSync(bytes),decode))hashes.set(key,fingerprint(row));
  }
  assert.equal(hashes.size,25121);
  return hashes;
}
async function read(db,base,restored=false){
  guard(db);
  const remaining=new Map(base);
  const rows={};
  const seen=await db.listCollections();
  for(const c of seen){
    assert(standard.includes(c.id)||durable.includes(c.id)||(!restored&&transient.includes(c.id)));
    if(['sandboxAdoptions','sandboxProfileLeases'].includes(c.id))assert((await c.limit(1).get()).empty);
    if(c.id==='sandboxIssueDrafts'){
      const drafts=await c.get();
      assert.equal(drafts.size,1);
      assert(drafts.docs[0].get('published'),'Unpublished work needs a retention decision');
    }
    if(c.id==='sandboxEntrySessions'){
      const sessions=await c.get();
      assert(sessions.docs.every(d=>!d.get('active')||d.get('until')<=Date.now()));
    }
  }
  for(const name of [...standard,'messages']){
    const col=name==='messages'?db.collectionGroup(name):db.collection(name);
    const all=(await col.select().get()).docs;
    const step=name==='user_vectors'?24:150;
    for(let i=0;i<all.length;i+=step){
      const docs=await db.getAll(...all.slice(i,i+step).map(d=>d.ref));
      for(const d of docs){
        const key=d.ref.path;
        assert(d.exists);
        if(remaining.has(key)){
          if(key!==round)assert.equal(fingerprint(d.data()),remaining.get(key),'Immutable record changed');
          remaining.delete(key);
          if(key!==round)continue;
        }else assert(additions.has(name),'Unexpected source addition');
        rows[key]=d.data();
      }
    }
  }
  assert.equal(remaining.size,0);
  for(const c of [...durable,...groups]){
    const q=groups.includes(c)?db.collectionGroup(c):db.collection(c);
    for(const d of (await q.get()).docs){
      assert(d.ref.path.startsWith('sandbox'));
      rows[d.ref.path]=d.data();
    }
  }
  if(restored)for(const c of ['topics','pending','views'])assert((await db.collectionGroup(c).limit(1).get()).empty);
  const ledgers=Object.keys(rows).filter(k=>k.startsWith('sandboxCohortBudgets/'));
  assert.equal(ledgers.length,1);
  const budget=rows[ledgers[0]];
  assert(validLedger(budget)&&budget.closed&&!budget.slots.length);
  assert(Object.values(budget.watches).every(w=>!w.open.length));
  assert.equal(rows[round].result.counted,2);
  assert.equal(rows[round].result.winner,0);
  const published=Object.keys(rows).filter(k=>k.startsWith('sandboxIndependentIssues/'));
  assert.equal(published.length,1);
  const topic=published[0].split('/')[1];
  const weights=rows['sandboxRounds/'+topic].weights;
  const members=Object.keys(rows).filter(k=>k.startsWith('microcommunity_members/')).map(k=>rows[k]);
  assert.equal(members.length,243);
  assert.deepEqual(Object.fromEntries(members.map(m=>[m.user_id,m.isr_score])),weights);
  assert.equal(rows[edit].sections.values.values_description,'Synthetic later edit');
  assert.equal(rows[edit].source,sourceVersion(await db.doc('users/6277').get()));
  return rows;
}
function purge(rows,actor){
  // Only the two independently confirmed synthetic shapes are supported.
  const supported={},other={};
  for(const [k,v] of Object.entries(rows)){
    if(/^sandbox(?:Activity|Rounds|Threads|ProfileEdits|ContributionReviews|ContributionSnapshots)\//.test(k))
      supported[k]=v;
    else other[k]=v;
  }
  assert(['synthetic-hour4','synthetic-hour5'].includes(actor));
  const kind=actor==='synthetic-hour4'?'thread.reaction':'thread.post';
  const actions=Object.values(supported).filter(x=>x.accountUid===actor);
  assert(actions.length<=1&&actions.every(x=>x.kind===kind));
  const result={...other,...withdraw(supported,actor)};
  assert(!canonical(result).includes(actor));
  const changed=Object.keys(rows).filter(k=>!result[k]||fingerprint(result[k])!==fingerprint(rows[k]));
  assert.equal(changed.length,2*actions.length);
  if(actions.length){
    const target=actions[0].targetPath;
    assert(changed.includes(target)&&changed.some(k=>k.startsWith('sandboxActivity/')));
    if(kind==='thread.reaction')assert.equal(result[target].marks.length,rows[target].marks.length-1);
    else{
      assert.equal(result[target].removed,true);
      assert.equal(result[target].text,'');
    }
  }
  return result;
}
function rebase(rows,version) {
  const previous=rows[edit].source;
  assert.notEqual(previous,version);
  const keys=Object.keys(rows).filter(k=>k===edit||rows[k].targetPath===edit);
  assert.equal(keys.length,2);
  for(const key of keys){
    assert.equal(rows[key].source,previous);
    rows[key]={...rows[key],source:version};
  }
}
async function replay(db,rows,base){
  const existing=await db.doc(round).get();
  assert.equal(fingerprint(existing.data()),base.get(round));
  for(const field of ['weights','options','members','sourceId','title'])
    assert.deepEqual(existing.get(field),rows[round][field]);
  const batch=db.batch();
  const keys=Object.keys(rows);
  assert(keys.length<400);
  for(const [key,data] of Object.entries(rows)){
    if(key===round)batch.update(existing.ref,data,{lastUpdateTime:existing.updateTime});
    else batch.create(db.doc(key),data);
  }
  await batch.commit();
  const after=await read(db,base,true);
  assert.equal(fingerprint(after),fingerprint(rows));
  return after;
}
async function isolated(work){
  guard({projectId:PROJECT});
  const app=initializeApp({projectId:PROJECT});
  try{return await work(getFirestore(app));}finally{await deleteApp(app);}
}
async function run(dir,pin,exchange){
  const base=baseline(dir,pin);
  const journal=await isolated(db=>read(db,base));
  const register=['synthetic-hour4'];
  const digest=fingerprint({journal,register});
  const count=Object.keys(journal).length;
  const missing={...journal};
  delete missing[edit];
  const complete=rows=>assert.equal(fingerprint({journal:rows,register}),digest,'Incomplete journal');
  assert.throws(()=>complete(missing),/Incomplete journal/);
  assert.equal(Object.keys(purge(journal,register[0])).length,count-1);
  fs.mkdirSync(exchange);
  console.log('Closed journal held in memory',count,'records. Replace the emulator and signal empty.');
  const ready=path.join(exchange,'empty');
  for(let i=0;i<1200&&!fs.existsSync(ready);i++)await wait(1000);
  assert(fs.existsSync(ready));
  complete(journal);
  await isolated(async db=>{
    await restore(db,dir,pin);
    const clean=purge(journal,register[0]);
    assert.equal(Object.keys(clean).length,count-1);
    assert.equal(fingerprint(purge(clean,register[0])),fingerprint(clean));
    rebase(clean,sourceVersion(await db.doc('users/6277').get()));
    const after=await replay(db,clean,base);
    assert.equal(fingerprint(purge(after,register[0])),fingerprint(after));
    console.log('Closed recovery passed',Object.keys(after).length,'journal records, 243 members,',
      'frozen result and edit intact, repeated withdrawal changed zero records.');
  });
}
if(require.main===module) run(...process.argv.slice(2)).catch(e=>{
  console.error('Recovery stopped',e.code||e.name,e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,3));
  process.exitCode=1;
});
module.exports={purge,rebase,baseline,read,isolated,replay,fingerprint};
