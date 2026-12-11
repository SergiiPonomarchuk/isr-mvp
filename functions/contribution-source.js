"use strict";
// Pure fixture-bound source selection. No database, provider, environment or file IO.
const crypto=require('node:crypto'),C=require('./contribution-offline'),B=require('./contribution-voting');
const VERSION='contribution-source-1',POLICY='contribution-source-selection-1',HASH='contribution-source-hash-1';
const LIMITS=Object.freeze({actors:8,issues:4,events:24,contexts:12,membership_marks:8});
const GROUPS=['issues','events','publics','contexts','memberships','assessments','marks'];
const IDS={issues:'issue_id',events:'event_id',publics:'public_snapshot_id',contexts:'context_id',memberships:'membership_id',assessments:'assessment_id',marks:'mark_id'};
const FIELDS={issues:['issue_id','public_id','initial_context_id','lifecycle'],events:['event_id','action_id','issue_id','actor_uid','kind','occurred_at','completed_at','ordinal','known_at','membership_id','membership_hash','content_hash'],publics:['public_snapshot_id','issue_id','public_id','public_vov_version','effective_at','known_at','preferences'],contexts:['context_id','issue_id','public_snapshot_id','public_snapshot_hash','known_at','value_context'],memberships:['membership_id','issue_id','effective_at','known_at','member_ids'],assessments:['assessment_id','issue_id','event_id','event_hash','known_at','domains','time_hours','experience_normal','experience_person','experience_min','result','evidence_hash'],marks:['mark_id','issue_id','event_id','event_hash','membership_id','membership_hash','known_at','entries']};
const MANIFEST=['version','selection_version','hash_version','calculation_version','context_version','mapping_version','taxonomy_version','source_kind','source_id','source_revision','cutoff','actor_ids','coverage','limits','record_hashes'];
const COVERAGE=['issues','events','contexts','memberships','assessments','marks'];
const tokens=new WeakSet();
function fail(code){throw Error(code);}
function ensure(ok,code){if(!ok)fail(code);}
function shape(x,keys){ensure(x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join('|')===[...keys].sort().join('|'),'source_fields');}
function id(x){ensure(typeof x==='string'&&/^[-a-zA-Z0-9_]{1,64}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x),'source_identifier');return x;}
function stamp(x){ensure(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&x.slice(0,4)!=='0000'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x,'source_time');return x;}
function list(x,max){ensure(Array.isArray(x)&&x.length<=max,'source_limit');return x;}
function uniqueIds(xs){list(xs,LIMITS.actors);xs.forEach(id);ensure(new Set(xs).size===xs.length,'source_duplicate');}
function numeric(x,min,max=Infinity){ensure(typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max,'source_numeric');}
function vector(xs,n,min,max){ensure(Array.isArray(xs)&&xs.length===n,'source_numeric');for(const x of xs)if(x!==null)numeric(x,min,max);}
function digest(x){ensure(typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),'source_hash');}
function tagged(value){let nodes=0;const active=new Set();function visit(x,depth){ensure(depth<=32&&++nodes<=60000,'source_limit');if(x===null)return ['null'];if(typeof x==='boolean')return ['bool',x];if(typeof x==='number'){ensure(Number.isFinite(x),'source_numeric');const raw=Buffer.alloc(8);raw.writeDoubleBE(x===0?0:x);return ['number',raw.toString('hex')];}if(typeof x==='string'){ensure(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(x),'source_string');return ['string',x];}ensure(x&&typeof x==='object'&&!active.has(x),'source_type');ensure(Array.isArray(x)||Object.getPrototypeOf(x)===Object.prototype,'source_type');ensure(Reflect.ownKeys(x).every(k=>typeof k==='string'&&Object.getOwnPropertyDescriptor(x,k).get===undefined),'source_type');active.add(x);let result;if(Array.isArray(x)){ensure(Object.keys(x).length===x.length,'source_type');result=['array',Array.from(x,v=>visit(v,depth+1))];}else result=['object',Object.keys(x).sort().map(k=>{ensure(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(k),'source_string');return [k,visit(x[k],depth+1)];})];active.delete(x);return result;}return visit(value,0);}
function canonical(x){return JSON.stringify(tagged(x));}
function canonicalBytes(x){return Buffer.byteLength(canonical(x),'utf8');}
function hash(x){return crypto.createHash('sha256').update(canonical(x),'utf8').digest('hex');}
function freeze(x){if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
function recordKey(group,row){return group+'/'+row.issue_id+'/'+row[IDS[group]];}
function index(rows,key){const map=new Map();for(const row of rows){const k=key(row);ensure(!map.has(k),'source_duplicate');map.set(k,row);}return map;}
function contextShape(h){shape(h,['version','snapshot_id','issue_id','taxonomy_version','parameters_version','public_vov_version','effective_from','preferences','activation','provenance']);ensure(h.version===C.CONTEXT&&h.taxonomy_version==='1.0','source_version');for(const k of ['snapshot_id','issue_id','parameters_version','public_vov_version'])id(h[k]);stamp(h.effective_from);vector(h.preferences,36,0,100);shape(h.activation,['cr','cs']);vector(h.activation.cr,36,0,1);shape(h.activation.cs,['work','family','private','crisis']);for(const v of Object.values(h.activation.cs))if(v!==null)numeric(v,0,1);ensure(typeof h.provenance==='string'&&h.provenance.length>0&&h.provenance.length<=256,'source_type');}
function validate(input, inspecting=false){
 hash(input);ensure(Buffer.byteLength(JSON.stringify(input),'utf8')<=1048576,'source_limit');shape(input,['manifest',...GROUPS]);const m=input.manifest;shape(m,MANIFEST);
 ensure(m.version===VERSION&&m.selection_version===POLICY&&m.hash_version===HASH&&[C.VERSION,C.ITEM_VERSION].includes(m.calculation_version)&&m.context_version===C.CONTEXT&&m.mapping_version===C.MAPPING&&m.taxonomy_version==='1.0'&&m.source_kind==='synthetic_fixture','source_version');id(m.source_id);id(m.source_revision);stamp(m.cutoff);uniqueIds(m.actor_ids);shape(m.coverage,COVERAGE);ensure(Object.entries(m.coverage).every(([key,value])=>value===(key!=='assessments'||!inspecting)),'source_incomplete');shape(m.limits,Object.keys(LIMITS));ensure(Object.entries(LIMITS).every(([k,n])=>m.limits[k]===n),'source_limit');
 for(const group of GROUPS){const cap=group==='issues'?4:['contexts','publics'].includes(group)?12:['memberships','marks'].includes(group)?8:24;list(input[group],cap);for(const r of input[group]){shape(r,group==='assessments'&&m.calculation_version===C.ITEM_VERSION?[...FIELDS[group],'items']:FIELDS[group]);id(r.issue_id);id(r[IDS[group]]);}}
 ensure(input.memberships.length+input.marks.length<=8,'source_limit');
 const expected={};for(const group of GROUPS)for(const row of input[group]){const key=recordKey(group,row);ensure(!Object.hasOwn(expected,key),'source_duplicate');expected[key]=hash(row);}shape(m.record_hashes,Object.keys(expected));for(const [key,h]of Object.entries(expected)){digest(m.record_hashes[key]);ensure(m.record_hashes[key]===h,'source_hash');}
 const issues=index(input.issues,r=>r.issue_id),memberships=index(input.memberships,r=>r.membership_id),events=index(input.events,r=>r.event_id),contexts=index(input.contexts,r=>r.issue_id+'/'+r.context_id),publics=index(input.publics,r=>r.issue_id+'/'+r.public_snapshot_id),assessments=index(input.assessments,r=>r.event_id),marks=index(input.marks,r=>r.event_id);index(input.events,r=>r.action_id);
 for(const r of input.issues){id(r.public_id);id(r.initial_context_id);list(r.lifecycle,2);ensure(r.lifecycle.length>0,'source_lifecycle');for(const e of r.lifecycle){shape(e,['state','effective_at','known_at','revision']);id(e.revision);stamp(e.effective_at);stamp(e.known_at);ensure(e.known_at>=e.effective_at,'source_lifecycle');}ensure(r.lifecycle[0].state==='open'&&(r.lifecycle.length===1||r.lifecycle[1].state==='closed'&&r.lifecycle[1].effective_at>=r.lifecycle[0].effective_at&&r.lifecycle[1].known_at>=r.lifecycle[0].known_at&&r.lifecycle[1].revision!==r.lifecycle[0].revision),'source_lifecycle');ensure(contexts.has(r.issue_id+'/'+r.initial_context_id),'source_missing_context');}
 for(const r of input.memberships){ensure(issues.has(r.issue_id),'source_binding');stamp(r.effective_at);stamp(r.known_at);ensure(r.known_at>=r.effective_at&&r.known_at>=issues.get(r.issue_id).lifecycle[0].known_at,'source_time');uniqueIds(r.member_ids);ensure(r.member_ids.every(uid=>m.actor_ids.includes(uid)),'source_membership');}
 for(const r of input.publics){const issue=issues.get(r.issue_id);ensure(issue&&r.public_id===issue.public_id,'source_binding');id(r.public_id);id(r.public_vov_version);stamp(r.effective_at);stamp(r.known_at);ensure(r.known_at>=r.effective_at&&r.known_at>=issue.lifecycle[0].known_at,'source_time');vector(r.preferences,36,0,100);}
 for(const r of input.contexts){const issue=issues.get(r.issue_id),p=publics.get(r.issue_id+'/'+r.public_snapshot_id);id(r.public_snapshot_id);digest(r.public_snapshot_hash);stamp(r.known_at);contextShape(r.value_context);const h=r.value_context;ensure(issue&&p&&r.public_snapshot_hash===hash(p)&&h.issue_id===r.issue_id&&h.snapshot_id===r.context_id&&p.public_vov_version===h.public_vov_version&&hash(p.preferences)===hash(h.preferences)&&p.effective_at<=h.effective_from&&p.known_at<=r.known_at&&r.known_at>=h.effective_from&&r.known_at>=issue.lifecycle[0].known_at,'source_context');if(r.context_id===issue.initial_context_id)ensure(h.effective_from===issue.lifecycle[0].effective_at,'source_context');}
 for(const e of input.events){const issue=issues.get(e.issue_id),member=memberships.get(e.membership_id);id(e.action_id);id(e.actor_uid);id(e.membership_id);digest(e.membership_hash);digest(e.content_hash);stamp(e.occurred_at);stamp(e.known_at);ensure(['task','vote_msg','task_msg','chat_msg','vote'].includes(e.kind),'source_type');ensure(issue&&m.actor_ids.includes(e.actor_uid)&&e.occurred_at>=issue.lifecycle[0].effective_at&&e.known_at>=e.occurred_at,'source_binding');if(e.kind==='task'){if(e.completed_at===null)ensure(e.ordinal===null,'source_ordinal');else{stamp(e.completed_at);ensure(e.completed_at===e.occurred_at,'source_time');ensure(Number.isSafeInteger(e.ordinal)&&e.ordinal>0,'source_ordinal');}}else ensure(e.completed_at===null&&Number.isSafeInteger(e.ordinal)&&e.ordinal>0,'source_ordinal');ensure(member&&member.issue_id===e.issue_id&&hash(member)===e.membership_hash&&member.member_ids.includes(e.actor_uid)&&member.effective_at<=e.occurred_at&&member.known_at<=e.occurred_at,'source_membership');}
 for(const issue of input.issues){const performed=input.events.filter(e=>e.issue_id===issue.issue_id&&e.ordinal!==null).sort((a,b)=>a.ordinal-b.ordinal);performed.forEach((e,i)=>ensure(e.ordinal===i+1&&(i===0||performed[i-1].occurred_at<=e.occurred_at),'source_ordinal'));}
 for(const a of input.assessments){const e=events.get(a.event_id);id(a.event_id);digest(a.event_hash);digest(a.evidence_hash);stamp(a.known_at);ensure(e&&a.issue_id===e.issue_id&&a.event_hash===hash(e)&&a.known_at>=e.occurred_at,'source_assessment');vector(a.domains,10,-100,100);if(m.calculation_version===C.ITEM_VERSION)require('./contribution-items').validate(a.items,a.domains,true);try{C.force({...a,kind:e.kind});}catch{fail('source_force');}}
 for(const r of input.marks){const e=events.get(r.event_id),member=memberships.get(r.membership_id);id(r.event_id);id(r.membership_id);digest(r.event_hash);digest(r.membership_hash);stamp(r.known_at);ensure(e&&member&&r.issue_id===e.issue_id&&member.issue_id===e.issue_id&&r.event_hash===hash(e)&&r.membership_hash===hash(member)&&r.known_at>=e.occurred_at&&r.known_at>=member.known_at&&member.effective_at<=r.known_at,'source_marks');list(r.entries,40);for(const entry of r.entries){shape(entry,['uid','tag']);id(entry.uid);}try{C.marks({member_ids:member.member_ids,entries:r.entries});}catch{fail('source_marks');}}
 return {m,issues,memberships,contexts,publics,assessments,marks};
}
function eligibility(manifest,event,closed,actors){
 if(!actors.includes(event.actor_uid))return 'actor_not_requested';
 if(event.kind==='task'&&event.completed_at===null)return 'task_not_completed';
 if(event.occurred_at>manifest.cutoff||event.known_at>manifest.cutoff)return 'event_after_cutoff';
 if(!closed||closed.effective_at>manifest.cutoff)return 'issue_open_at_cutoff';
 if(closed.known_at>manifest.cutoff)return 'closure_after_cutoff';
 return null;
}
function historicalContext(input,indexes,event,issue){
 let chosen;
 if(event.ordinal===1){
  chosen=indexes.contexts.get(event.issue_id+'/'+issue.initial_context_id);
 }else{
  const candidates=input.contexts
   .filter(context=>context.issue_id===event.issue_id&&context.value_context.effective_from<=event.occurred_at)
   .sort((a,b)=>a.value_context.effective_from>b.value_context.effective_from?-1:a.value_context.effective_from<b.value_context.effective_from?1:0);
  ensure(candidates.length>0,'source_missing_context');
  ensure(candidates.length===1||candidates[0].value_context.effective_from!==candidates[1].value_context.effective_from,'source_context_ambiguous');
  chosen=candidates[0];
 }
 ensure(chosen&&chosen.value_context.effective_from<=event.occurred_at,'source_missing_context');
 ensure(chosen.known_at<=event.occurred_at,'source_context_unavailable');
 return chosen;
}
function orderedEvents(input){
 return [...input.events].sort((a,b)=>a.occurred_at<b.occurred_at?-1:a.occurred_at>b.occurred_at?1:a.action_id<b.action_id?-1:a.action_id>b.action_id?1:0);
}
function inspectUnassessed(input){
 const v=validate(input,true),required=[],excluded=[];
 ensure(input.assessments.length===0,'source_unassessed_only');
 for(const event of orderedEvents(input)){
  const issue=v.issues.get(event.issue_id);
  const reason=eligibility(v.m,event,issue.lifecycle[1],v.m.actor_ids);
  if(reason){excluded.push({action_id:event.action_id,reason});continue;}
  const mark=v.marks.get(event.event_id);
  ensure(mark,'source_incomplete');
  const context=historicalContext(input,v,event,issue);
  const publicSnapshot=v.publics.get(event.issue_id+'/'+context.public_snapshot_id);
  required.push({event,context,publicSnapshot,mark});
 }
 return freeze(structuredClone({required,excluded}));
}
function resolve(input,actorIds){const v=validate(input),{m}=v,actors=actorIds===undefined?[...m.actor_ids]:actorIds;uniqueIds(actors);ensure(actors.every(uid=>m.actor_ids.includes(uid)),'source_binding');const actions=[],selected=[],excluded=[];const ordered=orderedEvents(input);
 for(const e of ordered){const issue=v.issues.get(e.issue_id),closed=issue.lifecycle[1],a=v.assessments.get(e.event_id),mark=v.marks.get(e.event_id);let reason=eligibility(m,e,closed,actors);if(reason){excluded.push({action_id:e.action_id,reason});continue;}ensure(a&&mark,'source_incomplete');if(a.known_at>m.cutoff)reason='assessment_after_cutoff';else if(mark.known_at>m.cutoff)reason='marks_after_cutoff';if(reason){excluded.push({action_id:e.action_id,reason});continue;}
 const chosen=historicalContext(input,v,e,issue);const members=v.memberships.get(mark.membership_id),action={action_id:e.action_id,actor_uid:e.actor_uid,issue_id:e.issue_id,closed:true,occurred_at:e.occurred_at,kind:e.kind,time_hours:a.time_hours,experience_normal:a.experience_normal,experience_person:a.experience_person,experience_min:a.experience_min,result:a.result,domains:structuredClone(a.domains),...(m.calculation_version===C.ITEM_VERSION?{items:structuredClone(a.items)}:{}),marks:{member_ids:[...members.member_ids],entries:structuredClone(mark.entries)},historical_snapshot:structuredClone(chosen.value_context)};actions.push(action);selected.push({action_id:e.action_id,event_id:e.event_id,context_id:chosen.context_id,public_snapshot_id:chosen.public_snapshot_id,event_membership_id:e.membership_id,assessment_id:a.assessment_id,mark_id:mark.mark_id,mark_membership_id:mark.membership_id});
 }
 const payload={version:VERSION,selection_version:POLICY,hash_version:HASH,assurance:'fixture_bound',source_id:m.source_id,source_revision:m.source_revision,cutoff:m.cutoff,actor_ids:[...actors],source_digest:hash(input),actions,selected,excluded},out=freeze({...payload,binding:hash(payload)});tokens.add(out);return out;
}
function toHistory(result){ensure(tokens.has(result),'source_forged_token');return B.freezeHistory({source_id:result.source_id+':'+result.source_revision+':'+result.binding,cutoff:result.cutoff,actions:result.actions});}
module.exports={VERSION,POLICY,HASH,LIMITS,hash,canonicalBytes,recordKey,inspectUnassessed,resolve,toHistory};
