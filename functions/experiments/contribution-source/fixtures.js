"use strict";
// Small synthetic protocol envelopes around the four unchanged retained calculator payloads.
const S=require('../../contribution-source'),{fixture}=require('../contribution-voting/fixture');
const GROUPS=['issues','events','publics','contexts','memberships','assessments','marks'];
const OPEN='2026-10-01T00:00:00.000Z',CLOSE='2026-10-12T00:00:00.000Z',LATE='2026-12-02T00:00:00.000Z';
function seal(x){for(const c of x.contexts){const p=x.publics.find(p=>p.issue_id===c.issue_id&&p.public_snapshot_id===c.public_snapshot_id);if(p)c.public_snapshot_hash=S.hash(p);}for(const e of x.events){const m=x.memberships.find(m=>m.membership_id===e.membership_id);if(m)e.membership_hash=S.hash(m);}for(const a of x.assessments){const e=x.events.find(e=>e.event_id===a.event_id);if(e)a.event_hash=S.hash(e);}for(const r of x.marks){const e=x.events.find(e=>e.event_id===r.event_id),m=x.memberships.find(m=>m.membership_id===r.membership_id);if(e)r.event_hash=S.hash(e);if(m)r.membership_hash=S.hash(m);}x.manifest.record_hashes=Object.fromEntries(GROUPS.flatMap(g=>x[g].map(r=>[S.recordKey(g,r),S.hash(r)])));return x;}
function base(){const f=fixture(),h=structuredClone(f.actions[0].historical_snapshot),issue=h.issue_id,pub='source-public-0',membership={membership_id:'members_origin',issue_id:issue,effective_at:OPEN,known_at:OPEN,member_ids:[...f.members]},p={public_snapshot_id:'public_initial',issue_id:issue,public_id:pub,public_vov_version:h.public_vov_version,effective_at:OPEN,known_at:OPEN,preferences:structuredClone(h.preferences)};
 const x={manifest:{version:S.VERSION,selection_version:S.POLICY,hash_version:S.HASH,calculation_version:'contribution-offline-1',context_version:'value-context-1',mapping_version:'cr-domains-1',taxonomy_version:'1.0',source_kind:'synthetic_fixture',source_id:'retained_four_source',source_revision:'revision_1',cutoff:f.cutoff,actor_ids:[...f.members],coverage:{issues:true,events:true,contexts:true,memberships:true,assessments:true,marks:true},limits:{...S.LIMITS},record_hashes:{}},issues:[{issue_id:issue,public_id:pub,initial_context_id:h.snapshot_id,lifecycle:[{state:'open',effective_at:OPEN,known_at:OPEN,revision:'open_1'},{state:'closed',effective_at:CLOSE,known_at:CLOSE,revision:'close_1'}]}],events:[],publics:[p],contexts:[{context_id:h.snapshot_id,issue_id:issue,public_snapshot_id:p.public_snapshot_id,public_snapshot_hash:'',known_at:OPEN,value_context:h}],memberships:[membership],assessments:[],marks:[]};
 f.actions.forEach((a,i)=>{const event={event_id:'event_'+i,action_id:a.action_id,issue_id:a.issue_id,actor_uid:a.actor_uid,kind:a.kind,occurred_at:a.occurred_at,completed_at:a.kind==='task'?a.occurred_at:null,ordinal:i+1,known_at:a.occurred_at,membership_id:membership.membership_id,membership_hash:'',content_hash:S.hash({action_id:a.action_id,title:a.title,description:a.description,actual_result:a.actual_result})};x.events.push(event);const assessment={assessment_id:'assessment_'+i,issue_id:a.issue_id,event_id:event.event_id,event_hash:'',known_at:CLOSE,domains:structuredClone(a.domains),evidence_hash:S.hash(a)};for(const k of ['time_hours','experience_normal','experience_person','experience_min','result'])assessment[k]=a[k];x.assessments.push(assessment);x.marks.push({mark_id:'mark_'+i,issue_id:a.issue_id,event_id:event.event_id,event_hash:'',membership_id:membership.membership_id,membership_hash:'',known_at:CLOSE,entries:structuredClone(a.marks.entries)});});return seal(x);}
function addContext(x,id,effective_at,known_at=effective_at){const original=x.contexts[0],p={...structuredClone(x.publics[0]),public_snapshot_id:'public_'+id,public_vov_version:'vov_'+id,effective_at,known_at};const h={...structuredClone(original.value_context),snapshot_id:id,public_vov_version:p.public_vov_version,effective_from:effective_at};x.publics.push(p);x.contexts.push({context_id:id,issue_id:original.issue_id,public_snapshot_id:p.public_snapshot_id,public_snapshot_hash:'',known_at,value_context:h});}
const CASES=[
 ['retained_replay',()=>{}],
 ['closure_equality',x=>{x.manifest.cutoff=CLOSE;}],
 ['open_issue',x=>{x.issues[0].lifecycle.pop();},null,'issue_open_at_cutoff'],
 ['closure_unavailable',x=>{x.issues[0].lifecycle[1].known_at=LATE;},null,'closure_after_cutoff'],
 ['late_completion',x=>{x.events[3].occurred_at=x.events[3].completed_at=x.events[3].known_at=LATE;x.assessments[3].known_at=x.marks[3].known_at=LATE;},null,'event_after_cutoff'],
 ['missing_assessment',x=>{x.assessments.pop();},'source_incomplete'],
 ['coverage_missing',x=>{x.manifest.coverage.events=false;},'source_incomplete'],
 ['complete_empty_actor',x=>{x.events.pop();x.assessments.pop();x.marks.pop();},null,null,['102']],
 ['global_ordinal_filter',x=>{addContext(x,'revision_context','2026-10-05T00:00:00.000Z');},null,null,['102']],
 ['first_initial_exception',x=>{addContext(x,'revision_context','2026-10-05T00:00:00.000Z');}],
 ['context_equality',x=>{addContext(x,'at_completion',x.events[1].occurred_at);}],
 ['context_ambiguity',x=>{addContext(x,'same_a','2026-10-05T00:00:00.000Z');addContext(x,'same_b','2026-10-05T00:00:00.000Z');},'source_context_ambiguous'],
 ['backdated_context',x=>{addContext(x,'backdated','2026-10-05T00:00:00.000Z','2026-10-11T00:00:00.000Z');},'source_context_unavailable'],
 ['cross_issue_context',x=>{x.contexts[0].value_context.issue_id='another_issue';},'source_context'],
 ['cross_public_context',x=>{x.publics[0].public_id='another_public';},'source_binding'],
 ['missing_context',x=>{x.contexts=[];},'source_missing_context'],
 ['hash_tamper',x=>{x.events[0].content_hash='0'.repeat(64);},'source_hash',null,null,false],
 ['actor_membership',x=>{x.memberships[0].member_ids=x.memberships[0].member_ids.slice(1);},'source_membership'],
 ['duplicate_event',x=>{x.events.push(structuredClone(x.events[0]));},'source_duplicate'],
 ['duplicate_action',x=>{x.events[1].action_id=x.events[0].action_id;},'source_duplicate'],
 ['duplicate_mark',x=>{x.marks[0].entries.push(structuredClone(x.marks[0].entries[0]));},'source_marks'],
 ['source_mark_denominator',x=>{const member={...structuredClone(x.memberships[0]),membership_id:'marks_only',member_ids:['10','100']};x.memberships.push(member);x.marks[0].membership_id=member.membership_id;}],
 ['zero_null_no_history',x=>{x.events=[];x.assessments=[];x.marks=[];}],
 ['changed_epoch',x=>{x.manifest.source_revision='revision_2';}],
 ['unselected_future_context',x=>{addContext(x,'future_context','2026-10-11T00:00:00.000Z');}],
 ['future_event_publication',x=>{x.events[3].known_at=LATE;},null,'event_after_cutoff'],
 ['planned_task',x=>{x.events[3].completed_at=null;x.events[3].ordinal=null;},null,'task_not_completed'],
 ['late_assessment',x=>{x.assessments[3].known_at=LATE;},null,'assessment_after_cutoff'],
 ['late_marks',x=>{x.marks[3].known_at=LATE;},null,'marks_after_cutoff'],
 ['unknown_version',x=>{x.manifest.selection_version='unknown';},'source_version'],
 ['forged_authority_field',x=>{x.manifest.authenticated=true;},'source_fields'],
 ['compiled_limit',x=>{x.manifest.limits.events=25;},'source_limit']
];
function protocolCases(){return CASES.map(([case_id,mutate,error,excluded,actors,reseal=true])=>{const bundle=base();mutate(bundle);if(reseal)seal(bundle);return {case_id,bundle,error:error||null,excluded:excluded||null,actor_ids:actors||null};});}
module.exports={base,seal,addContext,protocolCases};
