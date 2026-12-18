'use strict';

// Optional test setup only. The source must be the local synthetic sandbox.
// Never copy adoptions, Auth accounts, moderator records or visitor messages.
const assert=require('node:assert/strict');
assert.equal(process.env.GCLOUD_PROJECT,'demo-isr-sandbox');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,undefined);
assert.deepEqual(process.argv.slice(2),['--create-test-sample']);
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const projectId='demo-isr-sandbox';
const source=getFirestore(initializeApp({projectId},'source')),target=getFirestore(initializeApp({projectId},'target'));
source.settings({host:'127.0.0.1:8089',ssl:false});
target.settings({host:'127.0.0.1:18089',ssl:false});
(async()=>{
if((await target.collection('users').limit(1).get()).size)throw Error('Not empty');
const rows=new Map(), add=d=>{if(d.exists)rows.set(d.ref.path,d.data())};
const ids=['1016','8418','1'];
for (const id of ids) {
 add(await source.collection('users').doc(id).get());
 for(const c of ['microcommunity_members','actions','sandboxRounds']){
 const query=c==='sandboxRounds'?source.collection(c).where('members','array-contains',id):
 source.collection(c).where(c==='actions'?'uid':'user_id','in',[id,Number(id)]);
 for(const d of (await query.get()).docs) {
   if(c==='sandboxRounds'){
     // Only the original unmodified rounds, without visitor ownership data.
     const r=d.data();
     if(d.id===r.sourceId && r.revision===0 && !r.followUp && !Object.keys(r.ballots).length)
       rows.set(d.ref.path,require('../../functions/sandbox/rounds').newRound(r.sourceId,r.weights,r.title,r.options,Date.parse(r.createdAt)));
   }else add(d);
 }
 }}
const mc=[...rows].filter(([p])=>p.startsWith('microcommunity_members/')).map(([,m])=>String(m.microcommunity_id));
const publics=await source.getAll(...[...new Set(mc)].map(i=>source.collection('microcommunities').doc(i)));publics.forEach(add);
const ids2=publics.map(p=>p.get('issue_id'));
for(const c of ['discussions','issues'])(await source.getAll(...ids2.map(i=>source.collection(c).doc(i)))).forEach(add);
for(const id of ids2.slice(0,13))(await source.collection('discussions').doc(id).collection('messages').limit(55).get()).docs.forEach(add);
for(const [key] of rows) assert(/^(users|microcommunity_members|microcommunities|actions|sandboxRounds|discussions|issues)\//.test(key));
const writer=target.bulkWriter();
const writes=Array.from(rows,([k,r])=>writer.create(target.doc(k),r));
await Promise.all([writer.close(),...writes]);
console.log('Disposable sample',rows.size,mc.length);
})().catch(()=>{console.error('Could not prepare the disposable sandbox sample.');process.exitCode=1;});