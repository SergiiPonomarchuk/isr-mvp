"use strict";
const C=require('./core');
async function diagnostics(s){const keys=[...(s.budget?s.budget.paths:s.observed_paths)].sort(),rows=await s.getMany(keys),records=rows.flatMap((r,n)=>r?[{key:keys[n],...r}]:[]);s.generations_cache=new Map();s.projections_cache=new Map();const assessments=[],generations=[];
for(const r of records){const p=r.key.split('/');if(p.length===4&&p[2]==='assessment_epochs'){const i=r.value.instance_id,x=await C.projection(s,i,p[3]);assessments.push({id:p[3],instance_id:i,input:x.input,resolved:x.resolved});}}
// Manifest roots have no instance field: decode their small binding once, then use the strict cold reader.
for(const r of records){const p=r.key.split('/');if(p.length!==4||p[2]!=='generations')continue;const chunks=r.value.chunks.map(d=>records.find(row=>row.key===r.key+'/nodes/'+d.id));C.check(chunks.every(Boolean),'audit_generation_nodes');const data=JSON.parse(chunks.map(x=>x.value.text).join(''));const v=await C.readGeneration(s,data.instance_id,p[3]);generations.push({id:p[3],instance_id:data.instance_id,generation:v.g,assessment_id:data.assessment_id});}
const views=[];for(const i of C.INSTANCES)views.push(await C.view(s,i,'10'));return {version:C.VERSION,session_id:s.admission.session_id,records,assessments,generations,views};}
module.exports={diagnostics};
