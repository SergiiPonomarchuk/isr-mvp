"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),B=require('../contribution-voting'),C=require('../contribution-offline'),I=require('../isr'),L=require('../lifecycle'),{spawnSync}=require('node:child_process'),path=require('node:path');
const pilot=require('../../specs/tasks/Contribution-evidence-20261130-corrected/pilot.json');
const weights={w_relevance:.7,w_expertise:.1,w_contribution:.2};
const example=[{uid:'a',R:.1,E:.1,C:-12},{uid:'b',R:.7,E:1.45,C:0},{uid:'c',R:.7,E:1.45,C:0}];
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
function input(pub=pilot.publics[0]){return {version:B.VERSION,public_id:pub.public_id,activation:pub.activation,weights,members:pilot.members.map((uid,i)=>({uid,R:(i+1)/100,E:(i+1)/10,values:{domains:pub.domains,preferences:pub.preferences,shifts:pub.shifts}}))};}
function history(){return B.freezeHistory({source_id:'frozen-synthetic-pilot',cutoff:'2026-12-01T00:00:00.000Z',actions:pilot.actions});}
function independent(board,members){const r=spawnSync('python',[path.resolve(__dirname,'../../scripts/contribution_voting.py')],{input:JSON.stringify({members,weights}),encoding:'utf8',timeout:15000});assert.equal(r.status,0,r.stderr);CCompare(JSON.parse(r.stdout),board);}
function CCompare(a,b){if(typeof a==='number'){approx(a,b);return;}if(Array.isArray(a)){assert.equal(a.length,b.length);a.forEach((x,i)=>CCompare(x,b[i]));return;}if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());for(const k of Object.keys(a))CCompare(a[k],b[k]);return;}assert.equal(a,b);}

test('signed ISR is retained; option support, management and turnout use one positive voting map',()=>{
 const b=B.aggregate(example,weights);approx(b.members[0].signed_isr,-.33);assert.equal(b.members[0].voting_weight,0);independent(b,example);
 const votes={a:0,b:0,c:1},out=B.outcome(b,votes,2);approx(out.pool,2.25);approx(out.share,1);assert.equal(out.result,'tie');assert.equal(out.tally.excluded[0].reason,'zero voting power');assert.equal(out.tally.counted.length,2);
 const m=B.management(b,{phase:'chat',votes:{a:'start_voting'},optionCount:1});assert.equal(m.support.start_voting,0);assert.equal(m.action,null);
 const legacyMap=Object.fromEntries(b.members.map(m=>[m.uid,m.signed_isr]));approx(I.tally(votes,legacyMap,2).scores[0],.795);approx(L.votingOutcome(votes,legacyMap,2).share,.8533333333333333);
});

test('all-zero voting power and zero-only ballots never create a winner or turnout',()=>{
 const w={w_relevance:0,w_expertise:0,w_contribution:1},b=B.aggregate(example.map(m=>({...m,C:0})),w),t=B.outcome(b,{a:0},2);assert.equal(t.pool,0);assert.equal(t.winner,null);assert.equal(t.result,'cancel');assert.equal(t.tally.counted.length,0);assert.ok(b.members.every(m=>m.C_norm===0));
 const mixed=B.aggregate(example,weights),out=B.outcome(mixed,{a:0},2);assert.equal(out.winner,null);assert.equal(out.share,0);assert.equal(out.result,'cancel');
});

test('invalid/mixed scores refuse; legacy behavior and all-equal R/E remain unchanged',()=>{
 for(const change of [m=>m[0].C=NaN,m=>m[0].E=Number.MAX_VALUE,m=>m[0].R='0.1',m=>m[0].E=-1,m=>m[0].R=.12345,m=>m[1].uid='a']){const x=structuredClone(example);change(x);assert.throws(()=>B.aggregate(x,weights));}
 assert.throws(()=>B.aggregate(example,{...weights,w_contribution:.3}),/sum/);assert.throws(()=>B.outcome(JSON.parse(JSON.stringify(B.aggregate(example,weights))),{},2),/binding/);
 const b=B.aggregate(example.map(m=>({...m,R:0,E:0,C:0})),weights);assert.ok(b.members.every(m=>m.R_norm===1&&m.E_norm===1&&m.C_norm===0));assert.ok(I.isrForPublic([{uid:'a',R:0,E:0}],weights)[0].C_norm===1);
});

test('frozen pilot goes through relevance-weighted Values, action C and independent signed aggregation',()=>{
 const h=history();for(const p of pilot.publics){const g=B.build(h,input(p));assert.equal(g.diagnostics.actions.length,120);assert.equal(g.board.members.length,24);const members=g.input.members.map((m,i)=>({uid:m.uid,R:m.R,E:m.E,C:g.diagnostics.members[i].C}));independent(g.board,members);
 const original=C.evaluate(C.preparePublic(g.public_input),pilot.actions,pilot.members);CCompare(original,g.diagnostics);
 const py=spawnSync('python',['-c',"import sys,json;sys.path.insert(0,sys.argv[1]);import contribution_offline as C;x=json.load(sys.stdin);print(json.dumps(C.evaluate(x['public'],x['actions'],x['members'])))",path.resolve(__dirname,'../../scripts')],{input:JSON.stringify({public:g.public_input,actions:pilot.actions,members:pilot.members}),encoding:'utf8',timeout:15000});assert.equal(py.status,0,py.stderr);CCompare(JSON.parse(py.stdout),g.diagnostics);assert.ok(Object.isFrozen(g.board.members));}
});

test('Join recomputes membership/Values/C under the same history; Start Voting freezes generation',()=>{
 const h=history(),x=input(),last=x.members.pop(),before=JSON.stringify(x),g=B.build(h,x),joined=B.join(g,h,last);assert.equal(JSON.stringify(x),before);assert.equal(g.board.members.length,23);assert.equal(joined.board.members.length,24);assert.equal(g.history_hash,joined.history_hash);assert.notEqual(g.generation_hash,joined.generation_hash);assert.deepEqual(joined,B.build(h,input()));
 const round=B.startVoting(joined);assert.equal(round.phase,'voting');assert.throws(()=>B.join(round,h,last),/frozen/);assert.throws(()=>B.startVoting(round),/frozen/);assert.throws(()=>B.vote(joined,{},2),/not_voting/);assert.equal(B.vote(round,{[pilot.members[0]]:0},2).pool,L.pool(B.effective(round.board)));
 const changed=B.freezeHistory({source_id:'different',cutoff:h.cutoff,actions:pilot.actions});assert.throws(()=>B.join(g,changed,last),/history_changed/);assert.throws(()=>B.build(structuredClone(h),input()),/history_binding/);
});

test('cutoff, open actions, duplicate IDs and inconsistent history refuse without mutating source',()=>{
 const original=JSON.stringify(pilot);for(const mutate of [a=>a[0].occurred_at='2027-01-01T00:00:00.000Z',a=>a[0].closed=false,a=>a.push(a[0]),a=>a[0].historical_snapshot.issue_id='other']){const actions=structuredClone(pilot.actions);mutate(actions);assert.throws(()=>B.freezeHistory({source_id:'s',cutoff:'2026-12-01T00:00:00.000Z',actions}));}assert.equal(JSON.stringify(pilot),original);
 const x=input();x.version='legacy';assert.throws(()=>B.build(history(),x),/version/);const h=history();assert.throws(()=>{h.actions[0].closed=false;},TypeError);
});
