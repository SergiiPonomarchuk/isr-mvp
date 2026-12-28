'use strict';
const {relations}=require('../../functions/profile-data');

const {createHash}=require('node:crypto');
const {isDate}=require('../../functions/lifecycle');
const hash=s=>createHash('sha256').update(s).digest('hex');
const fieldsByGroup={
  demographics:{firstName:null,lastName:null,birthDate:null,gender:null,nationality:null},
  anchors:{geography:['type','place']},relations:{socialRelations:['type','relative','tie']},
  experience:{post:['job','department','place'],skills:['name','type','educationLevel','specialization','time']},
  features:{features:[]},values:{values_description:null}
};
const lengths=[18,17,8,18,6,6,21,18,6,27];
const sourceVersion=doc=>doc.updateTime.toDate().toISOString()+'-'+doc.updateTime.nanoseconds;
function snapshot(doc,overlay,profile){
  const source=sourceVersion(doc);
  const base=profile(doc.data());
  const saved=overlay.data();
  const stale=!!saved && saved.source!==source;
  const sections=stale?{}:saved?.sections||{};
  const merged=Object.assign({},base,...Object.values(sections));
  if(merged.socialRelations)merged.socialRelations=relations(merged.socialRelations);
  const items=merged.values_taxonomy?.items;
  const ordered=!!items && (Array.isArray(items)?items.length===145:
    Object.keys(items).length===10 && lengths.every((n,i)=>{
      const values=items['d'+(i+1)];
      return Array.isArray(values)&&(values.length===0||values.length===n);
    }));
  if(ordered&&!Array.isArray(items)){
    merged.values_taxonomy.items=Object.fromEntries(lengths.map((n,i)=>{
      const key='d'+(i+1);
      return [key,items[key].length?items[key]:Array(n).fill(null)];
    }));
  }
  return {...merged,edit:{source,revision:saved?.revision||0,stale,ordered,
    groups:Object.keys(sections),changed:merged.values_description!==base.values_description,
    original:base.values_description||''}};
}
async function save(ctx,actor,data,profile){
  const {db,fields,check,requireAdoption,clock,UUID,matches}=ctx;
  const {group,values,source,revision,operationId,leaseId}=data;
  const valid=ok=>check(ok,'invalid-argument','Invalid profile change.');
  fields(data,['command','group','values','source','revision','operationId','leaseId']);
  valid(matches(operationId,UUID)&&matches(leaseId,UUID)&&typeof group==='string'&&Object.hasOwn(fieldsByGroup,group));
  const schema=fieldsByGroup[group];
  if(values!==null){
    fields(values,Object.keys(schema));
    const string=(s,n=200)=>typeof s==='string'&&s.length<=n;
    for(const [k,columns] of Object.entries(schema)){
      const v=values[k];
      if(!columns){
        valid(string(v,k==='values_description'?30000:200));
        if(k==='birthDate'&&v)valid(isDate(v));
      }else{
        valid(Array.isArray(v)&&v.length<=100);
        for(const row of v){
          if(!columns.length){valid(string(row));continue;}
          fields(row,columns);
          valid(columns.every(key=>string(row[key])));
          if(k==='socialRelations')valid(/^[1-9]\d{0,8}$/.test(row.relative));
        }
      }
    }
  }
  return db.runTransaction(async tx=>{
    const {binding}=await requireAdoption(tx,actor,data);
    const uid=binding.profileId;
    const ref=db.collection('sandboxProfileEdits').doc(uid);
    const receipt=db.collection('sandboxActivity').doc(hash(actor.uid+'\0'+operationId));
    const [user,old,prior]=await tx.getAll(db.collection('users').doc(uid),ref,receipt);
    valid(user.get('sandboxEligible')===true);
    const current=snapshot(user,old,profile);
    const digest=hash(JSON.stringify(data));
    if(prior.exists){
      valid(prior.get('digest')===digest && prior.get('profileId')===uid);
      return {saved:true};
    }
    check(!current.edit.stale && source===current.edit.source && revision===current.edit.revision,
      'aborted','Profile changed.');
    const sections=old.get('sections')||{};
    const previous=sections[group]??null;
    if(values===null)delete sections[group];
    else if(group==='relations')sections[group]={socialRelations:relations(values.socialRelations)};
    else sections[group]=values;
    check(binding.expiresAt>clock(),'failed-precondition','Lease ended.');
    tx.set(ref,{revision:revision+1,source,sections,
      sectionRevisions:{...old.get('sectionRevisions'),[group]:revision+1}});
    tx.create(receipt,{kind:'profile.'+(values===null?'restore':'save'),group,source,
      revision:revision+1,previous,values:sections[group]??null,digest,operationId,profileId:uid,accountUid:actor.uid,
      displayName:actor.name,leaseId,timestamp:new Date(clock()).toISOString(),targetPath:ref.path});
    return {saved:true};
  });
}
module.exports={snapshot,save,fieldsByGroup,sourceVersion};
