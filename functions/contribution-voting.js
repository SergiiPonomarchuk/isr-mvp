"use strict";
// Pure opt-in boundary. No production dispatcher imports this module.
const crypto=require('node:crypto'),I=require('./isr'),L=require('./lifecycle'),C=require('./contribution-offline'),Typed=require('./experiments/publication/artifact');
const VERSION='contribution-voting-1',boards=new WeakSet(),histories=new WeakSet(),generations=new WeakSet();
function fail(code){throw Error(code);}
function number(x,min=-Infinity,max=Infinity){if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)fail('invalid_number');return x;}
function id(x){if(typeof x!=='string'||!x.length||x.length>256||['__proto__','constructor','prototype'].includes(x))fail('invalid_id');return x;}
function date(x){if(typeof x!=='string'||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)fail('invalid_date');return x;}
function frozen(x){if(x&&typeof x==='object'){Object.values(x).forEach(frozen);Object.freeze(x);}return x;}
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));if(typeof x==='number')number(x);if(x===undefined)fail('undefined_input');return x;}
function hash(x){return crypto.createHash('sha256').update(JSON.stringify(Typed.pack(canonical(x)))).digest('hex');}
function rounded(x){number(x,0);number(x*1000);if(Math.abs(x*1000-Math.round(x*1000))>1e-8)fail('unrounded_re');return x;}
function weights(w){for(const k of ['w_relevance','w_expertise','w_contribution'])number(w[k],0,1);if(Math.abs(w.w_relevance+w.w_expertise+w.w_contribution-1)>1e-12)fail('weight_sum');return {...w};}
function aggregate(members,w,calculation=C.VERSION){
 if(![C.VERSION,C.ITEM_VERSION].includes(calculation))fail('calculation_version');
 if(!Array.isArray(members)||!members.length)fail('empty_public');weights(w);
 const seen=new Set();for(const m of members){id(m.uid);if(seen.has(m.uid))fail('duplicate_member');seen.add(m.uid);rounded(m.R);number(m.R,0,1);rounded(m.E);number(m.C);}
 number(members.reduce((sum,m)=>number(sum+m.E),0));
 const rn=I.normalizeByMean(members.map(m=>m.R)),en=I.normalizeByMean(members.map(m=>m.E)),cn=C.normalize(members.map(m=>m.C));
 const rows=members.map((m,i)=>{const signed=number(w.w_relevance*rn[i]+w.w_expertise*en[i]+w.w_contribution*cn[i]);return {uid:m.uid,R:m.R,E:m.E,C:m.C,R_norm:rn[i],E_norm:en[i],C_norm:cn[i],signed_isr:signed,voting_weight:Math.max(0,signed)};});
 const board=frozen({version:VERSION,calculation_version:calculation,mapping:C.MAPPING,weights:{w_relevance:w.w_relevance,w_expertise:w.w_expertise,w_contribution:w.w_contribution},members:rows});boards.add(board);return board;
}
function effective(board){if(!boards.has(board)||board.version!==VERSION)fail('scoreboard_version_or_binding');return Object.fromEntries(board.members.map(m=>[m.uid,m.voting_weight]));}
function tally(board,votes,optionCount){
 if(!Number.isSafeInteger(optionCount)||optionCount<0)fail('option_count');
 const map=effective(board),positive=Object.create(null),excluded=[];
 for(const uid of Object.keys(votes||{}).sort()){
  const opt=Number(votes[uid]);if(Number.isSafeInteger(opt)&&opt>=0&&opt<optionCount&&Object.hasOwn(map,uid)&&map[uid]===0)excluded.push({uid,reason:'zero voting power'});else positive[uid]=votes[uid];
 }
 const result=I.tally(positive,map,optionCount);result.excluded.push(...excluded);result.excluded.sort((a,b)=>a.uid<b.uid?-1:a.uid>b.uid?1:0);return result;
}
function outcome(board,votes,optionCount){
 const map=effective(board),t=tally(board,votes,optionCount),positive=Object.create(null);for(const row of t.counted)positive[row.uid]=row.option;
 const result=L.votingOutcome(positive,map,optionCount);result.tally=t;return result;
}
function management(board,input){return L.managementOutcome({...input,isrByUid:effective(board)});}
function freezeHistory(input){
 id(input.source_id);date(input.cutoff);if(!Array.isArray(input.actions))fail('history_actions');
 const copy=structuredClone(input),ids=new Set(),snapshots=new Map();
 for(const a of copy.actions){id(a.action_id);id(a.actor_uid);id(a.issue_id);date(a.occurred_at);if(ids.has(a.action_id))fail('duplicate_action');ids.add(a.action_id);if(a.closed!==true||a.occurred_at>copy.cutoff)fail('history_cutoff_or_open');
  if(a.historical_snapshot){const h=a.historical_snapshot;date(h.effective_from);if(h.issue_id!==a.issue_id||h.effective_from>a.occurred_at)fail('history_context');const key=JSON.stringify([h.issue_id,id(h.snapshot_id)]),digest=hash(h);if(snapshots.has(key)&&snapshots.get(key)!==digest)fail('snapshot_conflict');snapshots.set(key,digest);}
 }
 const h=frozen({source_id:copy.source_id,cutoff:copy.cutoff,actions:copy.actions,digest:hash({source_id:copy.source_id,cutoff:copy.cutoff,actions:copy.actions})});histories.add(h);return h;
}
function build(history,input){
 if(!histories.has(history))fail('history_binding');if(input.version!==VERSION)fail('generation_version');
 if(!Array.isArray(input.members)||!input.members.length)fail('empty_public');const seen=new Set();
 for(const m of input.members){id(m.uid);if(seen.has(m.uid))fail('duplicate_member');seen.add(m.uid);rounded(m.R);number(m.R,0,1);rounded(m.E);}
 const calculation=input.calculation_version===undefined?C.VERSION:input.calculation_version;
 const itemMode=calculation===C.ITEM_VERSION;
 if(history.actions.some(a=>Object.hasOwn(a,'items')!==itemMode))fail('mixed_item_history');
 const values=C.aggregateProfiles(input.members.map(m=>({...m.values,weight:m.R})),calculation);
 const publicInput={...(itemMode?{items:values.items,calculation_version:calculation}:{}),version:C.CONTEXT,public_id:id(input.public_id),domains:values.domains,preferences:values.preferences,shifts:values.shifts,activation:structuredClone(input.activation)};
 const actions=history.actions.filter(a=>seen.has(a.actor_uid)),diagnostics=C.evaluate(C.preparePublic(publicInput),actions,input.members.map(m=>m.uid));
 const raw=new Map(diagnostics.members.map(m=>[m.uid,m.C])),board=aggregate(input.members.map(m=>({uid:m.uid,R:m.R,E:m.E,C:raw.get(m.uid)})),input.weights,calculation);
 const payload={version:VERSION,phase:'discussion',history_hash:history.digest,cutoff:history.cutoff,source_id:history.source_id,public_input:publicInput,coverage:values.coverage,board,diagnostics,input:structuredClone(input)};
 const g=frozen({...payload,generation_hash:hash(payload)});generations.add(g);return g;
}
function checked(g){if(!generations.has(g)||g.version!==VERSION)fail('generation_binding');}
function join(g,history,member){checked(g);if(g.phase!=='discussion')fail('frozen_round');if(!histories.has(history)||g.history_hash!==history.digest)fail('history_changed');return build(history,{...g.input,members:[...g.input.members,member]});}
function startVoting(g){checked(g);if(g.phase!=='discussion')fail('frozen_round');const round=frozen({...g,phase:'voting',round_hash:hash({generation_hash:g.generation_hash,version:VERSION})});generations.add(round);return round;}
function vote(g,votes,optionCount){checked(g);if(g.phase!=='voting')fail('not_voting');return outcome(g.board,votes,optionCount);}
module.exports={VERSION,aggregate,effective,tally,outcome,management,freezeHistory,build,join,startVoting,vote};
