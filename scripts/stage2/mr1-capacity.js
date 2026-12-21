const assert=require('node:assert/strict');
const {initializeApp}=require('firebase-admin/app');
const {randomUUID}=require('node:crypto');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18094');
const db=require('firebase-admin/firestore').getFirestore(initializeApp({projectId:PROJECT}));
const {readers}=require('./read');
const call=makeSandbox(db,Date.now,readers);
const text={title:'Library entrance scale',description:'Fix the neighborhood library entrance.',context:'',city:'Andim'};
const num=4586;
(async()=>{
 assert.equal((await db.listCollections()).length,0,'Start a disposable sandbox on the test port');
 const target=db.bulkWriter(),waiting=[];
 for(let uid=1;uid<=num;uid++){
  const direct=uid<=1013;
  const socialRelations=[];
  if(direct)for(let relative=1014+uid-1;relative<num;relative+=1013)socialRelations.push({type:'cousin',relative:String(relative)});
  waiting.push(target.create(db.doc('users/'+uid),{uid,displayName:'Fixture '+uid,birthDate:'1970-01-01',
    sandboxEligible:true,geography:direct?[{type:'home',geo:[47.5,7.5]}]:[],skills:[],features:[],socialRelations}));
 }
 await target.close();
 await Promise.all(waiting);
 async function visitor(id){
   const auth={uid:randomUUID(),token:{name:'Local fixture',aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,
     firebase:{sign_in_provider:'google.com'}}};
   const {leaseId}=await call(auth,{command:'adopt',profileId:String(id)});
   return (command,fields)=>call(auth,{command,leaseId,...fields});
 }
 console.log('Seeded '+num+' disposable profiles');
 const actor=await visitor(1),other=await visitor(num);
 const pre=await actor('checkMr1',text);
 console.log('Check selected '+pre.memberCount+' members');
 assert.equal(pre.memberCount,4585);assert.equal(pre.cohortCounts.relative,3572);
 const {topicId}=await actor('createMr1',{...text,draftId:pre.draftId,reviewed:true});
 assert.equal((await db.doc('sandboxRounds/'+topicId).get()).get('members').length,4585);
 console.log('Published complete Andim public');
 assert.equal((await other('joinMr1',{topicId})).members_count,num);
 const round=(await db.doc('sandboxRounds/'+topicId).get()).data();
 assert.equal(round.revision,1);assert.equal(round.members.length,num);
 assert.equal((await db.doc('microcommunity_members/'+topicId+'_'+num).get()).get('relevance_score'),0);
 console.log('Andim-sized fixture passed Check, atomic publication and default Join, members',round.members.length);
})().catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(()=>db.terminate());
