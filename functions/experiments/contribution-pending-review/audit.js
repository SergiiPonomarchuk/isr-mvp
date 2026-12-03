"use strict";
const C=require('./core'),P=require('../../contribution-pending-review'),Blobs=require('./blobs');
async function diagnostics(s){const keys=[...(s.budget?s.budget.paths:s.observed_paths)].sort(),values=await s.getMany(keys),records=values.flatMap((r,n)=>r?[{key:keys[n],...r}]:[]),assessments=[],generations=[];s.shared=null;
 for(const row of records){const p=row.key.split('/');if(p.length===4&&p[2]==='assessment_epochs'){const a=await C.projection(s,row.value.instance_id,p[3]);assessments.push({id:p[3],instance_id:row.value.instance_id,projection:a.projection});}}
 for(const row of records){const p=row.key.split('/');if(p.length===4&&p[2]==='generations'&&row.value.kind==='preview'&&Array.isArray(row.value.chunks)){const data=await Blobs.get(s,'generations',p[3],'preview'),g=await C.readPreview(s,data.instance_id,p[3]);generations.push({id:p[3],instance_id:data.instance_id,generation:g.g,data:g.data});}}
 const views=[];for(const i of C.INSTANCES)views.push(await C.view(s,i,'10'));return {version:C.VERSION,session_id:s.admission.session_id,review_digest:s.admittedReview.digest,records,assessments,generations,views};}
module.exports={diagnostics};
