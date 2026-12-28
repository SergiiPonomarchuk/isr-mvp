'use strict';
const {jobRows}=require('../../functions/profile-data');

const {openForJoin}=require('../../functions/sandbox/join-cutoff');
const MR1=require('./mr1-matching');
const Contribution=require('../../functions/sandbox/contribution');
const {flat}=require('../../functions/mr1-service');
const {hash}=require('../../functions/context-review');
const Similar=require('../../functions/similar-issues');
const ISR=require('../../functions/isr');
const {nearestAnchor}=require('../../functions/geo');
const {newRound}=require('../../functions/sandbox/rounds');
const {randomUUID}=require('node:crypto');

const cities={Bilim:[47.594,7.614],Andim:[47.559,7.588]};
const mr1Cities={...cities,Andim:[47.5,7.5]};
const limit=24;
const version='sandbox-matching-fixture-v1';
const aggregation={w_relevance:.6,w_expertise:.2,w_contribution:.2};
const profileFields=['uid','sandboxEligible','displayName','geography','post','skills','features'];
const issueId=/^follow-[a-f0-9]{64}$/;

function match(profile,input){
  const words=Similar.terms(input.title+' '+input.description+' '+input.context);
  const work=[...jobRows(profile.post).map(x=>x.job),...(profile.skills||[]).map(x=>x.name)];
  const score=text=>{
    const candidate=Similar.terms(text);
    return [...candidate].filter(term=>words.has(term)).length/Math.max(1,Math.sqrt(words.size*candidate.size));
  };
  const anchor=nearestAnchor(profile.geography,cities[input.city]);
  const G=anchor?Math.max(0,1-anchor.distance/5000):0;
  const S=score([...work,...(profile.features||[])].join(' '));
  const E=score(work.join(' '));
  return {uid:String(profile.uid),name:profile.displayName,R:.7*G+.3*S,E,G,S};
}

function weighted(rows){
  return ISR.isrForPublic(rows,aggregation).map((r,i)=>({...rows[i],weight:r.isr}));
}
function member(row,id){
  return {microcommunity_id:id,user_id:row.uid,displayName:row.name,relevance_score:row.R,
    expertise_score:row.E,contribution_score:1,isr_score:row.weight,G_score:row.G,S_score:row.S};
}
function normalizeInput(data,check){
  const keys={title:200,description:4000,context:1000};
  const input={city:data.city};
  check(Object.hasOwn(cities,input.city),'invalid-argument','Choose a fictional city.');
  for(const [key,max] of Object.entries(keys)){
    const value=data[key];
    check(typeof value==='string'&&value.length<=max,'invalid-argument','Invalid issue text.');
    input[key]=value.trim();
  }
  check(input.title&&input.description,'invalid-argument','Enter a title and description.');
  return input;
}

function issues(ctx){
  const {db,clock,fields,check,requireAdoption,matches,UUID}=ctx;
  const drafts=db.collection('sandboxIssueDrafts');
  const rounds=db.collection('sandboxRounds');
  const discs=db.collection('discussions');
  const briefs=db.collection('sandboxIndependentIssues');
  const audit=db.collection('sandboxActivity');
  const titleKey=title=>Similar.titleKey(title);
  const valid=(ok,msg='Invalid issue request.')=>check(ok,'invalid-argument',msg);
  const eligible=(doc,uid)=>doc.get('sandboxEligible')===true&&String(doc.get('uid'))===uid;
  const live=round=>openForJoin(round,clock());
  const conflict=(entries,title)=>entries.some(row=>titleKey(row.get('topic'))===titleKey(title));
  const titles=discs.select('topic');
  const scoreFor=(doc,input)=>match(doc.data(),input);
  const signature=row=>Similar.hash([row.uid,row.name,row.R,row.E,row.G,row.S]);

  function relatedTitles(docs,title){
    return docs.filter(doc=>Similar.overlap(title,doc.get('topic'))>=Similar.TEXT_THRESHOLD)
      .slice(0,5).map(doc=>({id:doc.id,title:doc.get('topic')}));
  }

  async function preview(actor,data){
    const input=normalizeInput(data,check);
    const {binding}=await db.runTransaction(tx=>requireAdoption(tx,actor,data),{readOnly:true});
    if(data.command==='checkMr1'){
      const prior=await titles.get();
      const related=relatedTitles(prior.docs,input.title);
      const duplicate=conflict(prior.docs,input.title);
      if(duplicate)return {duplicate,draftId:null,related};
      const stamp=new Date(clock()).toISOString();
      let scoring;
      const source=await ctx.trial?.open(null,stamp);
      try{scoring=await MR1.score(source?.db??db,input,mr1Cities[input.city],stamp);}
      catch(error){
        if(error.status===409)return {unavailable:'Offline MR1 could not form a public from the available data.'};
        throw error;
      }
      const draftRef=drafts.doc(randomUUID());
      const topicId='follow-'+Similar.hash(['independent',draftRef.id]);
      const basis=scoring.population.members.map(m=>({uid:m.user_id,R:m.relevance_score,E:m.expertise_score}));
      const contribution=await db.runTransaction(tx=>Contribution.apply(db,tx,topicId,basis,
        flat(scoring.bundle.model),stamp),{readOnly:true});
      scoring.rows=scoring.rows.map(row=>({...row,weight:contribution.scores[row.uid].weight}));

      await db.runTransaction(async tx=>{
        const active=await requireAdoption(tx,actor,data);
        check(active.binding.profileId===binding.profileId,'permission-denied','Adoption changed.');
        const user=await tx.get(db.collection('users').doc(binding.profileId));
        valid(eligible(user,binding.profileId),'Profile unavailable.');
        tx.create(draftRef,{actor:actor.uid,lease:data.leaseId,uid:binding.profileId,input,related,
          ...(source?{populationGeneration:source.key}:{}),
          version:MR1.version,stamp,bundle:scoring.bundle,populationHash:scoring.population.population_hash,
          contributionHash:hash(contribution.snapshot),
          expires:clock()+20*60*1000});
      });
      return {duplicate:false,draftId:draftRef.id,related,rows:scoring.rows.slice(0,25),
        memberCount:scoring.rows.length,eligibleCount:scoring.population.population_count,
        cohortCounts:{direct:scoring.population.A,relative:scoring.population.B},version:MR1.version,
        scoring:scoring.bundle.model,contribution:contribution.snapshot.reviews.length>0};
    }
    const [people,prior]=await Promise.all([
      db.collection('users').where('sandboxEligible','==',true).select(...profileFields).get(),
      titles.get()
    ]);
    const related=relatedTitles(prior.docs,input.title);
    const all=people.docs.filter(doc=>eligible(doc,doc.id));
    const self=all.find(doc=>doc.id===binding.profileId);
    valid(self,'Profile unavailable.');
    const author=scoreFor(self,input);
    const rows=all.filter(doc=>doc.id!==self.id).map(doc=>scoreFor(doc,input))
      .filter(row=>row.R>=.15).sort((a,b)=>b.R-a.R||a.uid.localeCompare(b.uid)).slice(0,limit-1);
    const selected=[author,...rows];
    const duplicate=conflict(prior.docs,input.title);
    const id=randomUUID();
    if(!duplicate)await db.runTransaction(async tx=>{
      const active=await requireAdoption(tx,actor,data);
      check(active.binding.profileId===binding.profileId,'permission-denied','Adoption changed.');
      tx.create(drafts.doc(id),{actor:actor.uid,lease:data.leaseId,uid:binding.profileId,input,
        rows:selected,related,version,expires:clock()+20*60*1000});
    });
    return {duplicate,draftId:duplicate?null:id,related,rows:weighted(selected),eligibleCount:all.length,
      joinFloor:.15,version};
  }

  async function create(actor,data){
    const input=normalizeInput(data,check);
    valid(matches(data.draftId,UUID)&&typeof data.reviewed==='boolean');
    const isMr1=data.command==='createMr1';
    const draftRef=drafts.doc(data.draftId);
    const id='follow-'+Similar.hash(['independent',data.draftId]);
    return db.runTransaction(async tx=>{
      const {binding}=await requireAdoption(tx,actor,data);
      const draft=(await tx.get(draftRef)).data();
      check(draft?.actor===actor.uid && draft.lease===data.leaseId && draft.uid===binding.profileId,
        'permission-denied','Check the issue under this adoption.');
      check(Similar.hash(input)===Similar.hash(normalizeInput(draft.input,check))&&draft.version===(isMr1?MR1.version:version),'aborted','Check again after changes.');
      if(draft.published)return {topicId:id,isMember:draft.creatorMember??true};
      check(draft.expires>clock() && (!draft.related.length||data.reviewed),'failed-precondition','Check or review related issues.');
      const registry=db.collection('sandboxIssueTitles').doc(Similar.hash(titleKey(input.title)));
      const existing=await tx.get(registry);
      const current=await tx.get(titles);
      check(!existing.exists&&!conflict(current.docs,input.title),'already-exists','An issue already uses this title.');
      if(isMr1){
        const relatedKey=rows=>Similar.hash(rows.map(row=>[row.id,row.title]));
        check(relatedKey(relatedTitles(current.docs,input.title))===relatedKey(draft.related),
          'aborted','Related issues changed. Run Check again.');
        const now=clock();
        const stamp=new Date(now).toISOString();
        check(stamp.slice(0,10)===draft.stamp.slice(0,10),'aborted','The scoring day changed. Run Check again.');
        const point=mr1Cities[input.city];
        if(ctx.trial)check(!!draft.populationGeneration,'aborted','Check again before publication.');
        const source=await ctx.trial?.open(tx,stamp,draft.populationGeneration);
        const scoring=await MR1.score(source?.db??db,input,point,stamp,draft.bundle,source?undefined:tx);
        check(scoring.population.population_hash===draft.populationHash,'aborted','The population changed. Run Check again.');
        const basis=scoring.population.members.map(m=>({uid:m.user_id,R:m.relevance_score,E:m.expertise_score}));
        const contribution=await Contribution.apply(db,tx,id,basis,flat(scoring.bundle.model),draft.stamp);
        check(hash(contribution.snapshot)===draft.contributionHash,
          'aborted','Contribution or Values changed. Run Check again.');
        scoring.rows=scoring.rows.map(row=>({...row,weight:contribution.scores[row.uid].weight}));
        scoring.population.members=scoring.population.members.map(m=>({...m,
          isr_score:contribution.scores[m.user_id].weight,contribution_score:contribution.scores[m.user_id].C}));
        const weights=Object.fromEntries(scoring.rows.map(row=>[row.uid,row.weight]));
        const round=newRound(id,weights,input.title,[],now,{author:binding.profileId,
          description:input.description,location:input.city});
        const creatorMember=Object.hasOwn(weights,binding.profileId);
        const writes=MR1.planPublication(db,{id,input,point,round,scoring,author:binding.profileId});
        writes.push([db.collection(Contribution.snapshots).doc(id),contribution.snapshot]);
        writes.push([rounds.doc(id),round],
          [briefs.doc(id),{input,version:MR1.version,createdAt:round.createdAt}],
          [registry,{topicId:id}],
          [audit.doc(Similar.hash(['independent',data.draftId])),{kind:'issue.create',topicId:id,targetPath:'sandboxRounds/'+id,operationId:data.draftId,
            profileId:binding.profileId,accountUid:actor.uid,displayName:actor.name,
            timestamp:round.createdAt,version:MR1.version}]);
        MR1.capacity(db,[...writes,[draftRef,{...draft,published:true,creatorMember}]]);
        check(binding.expiresAt>clock(),'failed-precondition','The adoption ended.');
        for(const [ref,row] of writes)tx.create(ref,row);
        tx.update(draftRef,{published:true,creatorMember});
        return {topicId:id,isMember:creatorMember};
      }
      const checks=await tx.getAll(...draft.rows.map(row=>db.collection('users').doc(row.uid)),{fieldMask:profileFields});
      check(checks.every((doc,i)=>eligible(doc,draft.rows[i].uid)&&
        signature(scoreFor(doc,input))===signature(draft.rows[i])),
        'aborted','The selected public changed. Run Check again.');
      check(binding.expiresAt>clock(),'failed-precondition','The adoption ended.');
      const rows=weighted(draft.rows);
      const weights=Object.fromEntries(rows.map(row=>[row.uid,row.weight]));
      const round=newRound(id,weights,input.title,[],clock(),{author:binding.profileId,
        description:input.description,location:input.city});
      tx.create(discs.doc(id),{topic:input.title,description:input.description,creator_uid:binding.profileId,
        created_at:round.createdAt,independentSandbox:true});
      tx.create(rounds.doc(id),round);
      tx.create(briefs.doc(id),{input,version,rows,createdAt:round.createdAt});
      tx.create(registry,{topicId:id});
      tx.create(db.collection('microcommunities').doc(id),{issue_id:id,microcommunity_id:id,member_count:rows.length});
      rows.forEach(row=>tx.create(db.collection('microcommunity_members').doc(id+'_'+row.uid),member(row,id)));
      tx.update(draftRef,{published:true});
      tx.create(audit.doc(Similar.hash(['independent',data.draftId])),{kind:'issue.create',topicId:id,targetPath:'sandboxRounds/'+id,operationId:data.draftId,
        profileId:binding.profileId,accountUid:actor.uid,displayName:actor.name,timestamp:round.createdAt,version});
      return {topicId:id};
    });
  }

  async function search(actor,data){
    return db.runTransaction(async tx=>{
      const {binding}=await requireAdoption(tx,actor,data);
      const user=await tx.get(db.collection('users').doc(binding.profileId));
      valid(eligible(user,binding.profileId),'Profile unavailable.');
      const docs=await tx.get(briefs.orderBy('createdAt','desc').limit(50));
      const visible=docs.docs.filter(doc=>[version,MR1.version].includes(doc.get('version')) && (!data.term ||
        Similar.normalize(doc.get('input').title).includes(Similar.normalize(data.term))));
      const source=visible.length?await tx.getAll(...visible.map(doc=>rounds.doc(doc.id))):[];
      return {rows:visible.flatMap((doc,i)=>{
        const round=source[i].data();
        if(!round)return [];
        const {title,city,description}=doc.get('input');
        const isMember=round.members.includes(binding.profileId);
        if(!isMember&&!live(round))return [];
        const mr1=doc.get('version')===MR1.version;
        const meetsRule=mr1 || (round.members.length<2*limit&&scoreFor(user,doc.get('input')).R>=.15);
        return [{id:doc.id,title,city,description,phase:round.phase,isMember,mr1,
          mayJoin:!isMember&&live(round)&&meetsRule}];
      })};
    },{readOnly:true});
  }

  async function join(actor,data){
    valid(matches(data.topicId,issueId)&&matches(data.operationId,UUID));
    return db.runTransaction(async tx=>{
      const {binding}=await requireAdoption(tx,actor,data);
      const uid=binding.profileId,id=data.topicId;
      const receipt=audit.doc(Similar.hash([actor.uid,data.operationId]));
      const [roundDoc,brief,user,prior]=await tx.getAll(rounds.doc(id),briefs.doc(id),
        db.collection('users').doc(uid),receipt);
      const round=roundDoc.data();
      check(brief.get('version')===version&&eligible(user,uid)&&round,'permission-denied','Issue unavailable.');
      if(prior.exists){
        check(prior.get('topicId')===id&&prior.get('profileId')===uid&&prior.get('leaseId')===data.leaseId,
          'already-exists','Operation was used.');
        return {topicId:id};
      }
      check(live(round)&&round.members.length<2*limit,'failed-precondition','This public has closed joining.');
      const row=scoreFor(user,brief.get('input'));
      check(row.R>=.15,'permission-denied','This profile does not meet the matching threshold.');
      if(round.members.includes(uid))return {topicId:id};
      const rows=weighted([...brief.get('rows'),row]);
      check(binding.expiresAt>clock(),'failed-precondition','The adoption ended.');
      tx.update(roundDoc.ref,{members:rows.map(m=>m.uid),weights:Object.fromEntries(rows.map(m=>[m.uid,m.weight])),
        revision:round.revision+1});
      tx.update(brief.ref,{rows});
      tx.update(db.collection('microcommunities').doc(id),{member_count:rows.length});
      rows.forEach(m=>{
        const ref=db.collection('microcommunity_members').doc(id+'_'+m.uid);
        if(m.uid===uid)tx.create(ref,member(m,id));
        else tx.update(ref,{isr_score:m.weight});
      });
      tx.create(receipt,{kind:'issue.join',topicId:id,targetPath:'sandboxRounds/'+id,operationId:data.operationId,profileId:uid,accountUid:actor.uid,displayName:actor.name,
        leaseId:data.leaseId,timestamp:new Date(clock()).toISOString(),version});
      return {topicId:id};
    });
  }

  return (actor,data)=>{
    const keys=['command','leaseId'];
    valid(matches(data.leaseId,UUID));
    if(data.command==='findIndependent'){
      fields(data,[...keys,'term']);
      valid(typeof data.term==='string'&&data.term.length<=200);
      return search(actor,data);
    }
    if(data.command==='joinIndependent'){
      fields(data,[...keys,'topicId','operationId']);
      return join(actor,data);
    }
    keys.push('title','description','context','city');
    if(['checkIndependent','checkMr1'].includes(data.command)){fields(data,keys);return preview(actor,data);}
    fields(data,[...keys,'draftId','reviewed']);
    return create(actor,data).catch(error=>{
      if(error.status===413)return {unavailable:'This public exceeds the sandbox emulator publication limit.'};
      throw error;
    });
  };
}
module.exports={issues,match,weighted};
