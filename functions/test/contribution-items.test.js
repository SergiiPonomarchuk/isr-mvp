'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../contribution-offline');
const B = require('../contribution-voting');
const Items = require('../contribution-items');
const fill = (n, x) => Array(n).fill(x);
const items = (...xs) => Items.WIDTHS.map((n, i) => i ? fill(n, null) : xs.concat(fill(n-xs.length, null)));
const contexts = x => Object.fromEntries(['work','family','private','crisis'].map(k => [k,x]));
const activation = () => ({cr:fill(36,0),cs:contexts(0)});
const values = () => ({domains:fill(10,50), items:items(80,60), preferences:fill(36,50),
  shifts:Object.fromEntries(Object.keys(contexts(0)).map(k=>[k,fill(10,0)]))});
const pub = () => ({version:C.CONTEXT, calculation_version:C.ITEM_VERSION, public_id:'p',
  ...values(), activation:activation()});
const action = () => ({action_id:'a',actor_uid:'m',issue_id:'i',closed:true,
  occurred_at:'2026-01-01T00:00:00.000Z',kind:'task',time_hours:1,experience_normal:1,
  experience_person:1,experience_min:1,result:1,marks:{member_ids:[],entries:[]},
  historical_snapshot:null,domains:[20,...fill(9,null)],items:items(10,-10)});
const score = (p,a) => C.scoreAction(C.preparePublic(p),a);

test('same domain summaries, opposite item effects and opposite Contribution',()=>{
  const p=pub(), a=action(), x=score(p,a);
  assert.equal(x.shared_items,2);
  assert.ok(Math.abs(x.alignment - 0.2/Math.sqrt(2)) < 1e-12);
  a.items=items(-10,10);
  assert.equal(score(p,a).contribution,-x.contribution);
  assert.equal(x.temporary_items.flat().length,145);
});

test('empty overlap, zero norm and one shared item',()=>{
  const p=pub(), a=action();
  for(const [v, expected] of [[null,0],[0,0],[1,1],[99,1]]) {
    p.items=items(v);
    assert.equal(score(p,a).alignment,expected);
  }
  a.items=items(-10);
  assert.equal(score(p,a).alignment,-1);
});

test('strict layout and no domain fallback',()=>{
  for(const bad of [undefined, [], items(101),items(NaN),items(true),items()]) {
    assert.throws(()=>score(pub(),{...action(),items:bad}),/item/);
  }
  const p=pub();p.items[9].push(null);
  assert.throws(()=>score(p,action()),/item_width/);
  const old=pub();delete old.calculation_version;
  assert.throws(()=>score(old,action()),/item_version/);
});

test('shift known items once, clamp, apply current and historical factors, preserve nulls',()=>{
  const p=pub(),a=action();
  p.shifts.work[0]=30;p.activation.cs.work=1;
  p.preferences[0]=75;p.activation.cr[0]=1;
  a.historical_snapshot={version:C.CONTEXT,taxonomy_version:'1.0',snapshot_id:'s',issue_id:'i',
    parameters_version:'1',public_vov_version:'v',effective_from:a.occurred_at,
    preferences:fill(36,50),activation:activation()};
  a.historical_snapshot.preferences[0]=25;
  a.historical_snapshot.activation.cr[0]=1;
  const x=score(p,a);
  assert.deepEqual(x.temporary_items[0].slice(0,3),[75,67.5,null]);
  assert.deepEqual(p.items[0].slice(0,3),[80,60,null]);
});

test('relevance-weighted public, Join and frozen voting retain the calculation version',()=>{
  const a=action(),h=B.freezeHistory({source_id:'s',cutoff:a.occurred_at,actions:[a]});
  const input={version:B.VERSION,calculation_version:C.ITEM_VERSION,public_id:'p',
    activation:activation(),weights:{w_relevance:0,w_expertise:0,w_contribution:1},
    members:[{uid:'m',R:0.25,E:1,values:values()}]};
  const g=B.build(h,input);
  assert.equal(g.board.calculation_version,C.ITEM_VERSION);
  assert.ok(g.board.members[0].voting_weight>0);
  const j=B.join(g,h,{uid:'j',R:0.75,E:1,values:{...values(),items:items(0,null)}});
  assert.deepEqual(j.public_input.items[0].slice(0,3),[20,60,null]);
  assert.equal(j.coverage.items[0][1].count,1);
  assert.equal(B.startVoting(j).board.members[0].voting_weight,0);
  assert.throws(()=>B.build(h,{...input,calculation_version:C.VERSION}),/mixed_item_history/);
});

test('last taxonomy slot participates and shared known zeros stay in the denominator',()=>{
  const p=pub(), a=action();
  a.domains=fill(10,null); a.domains[9]=0;
  a.items=Items.WIDTHS.map(()=>null); a.items[9]=fill(27,null);
  p.items[9][25]=3; p.items[9][26]=4;
  a.items[9][25]=0; a.items[9][26]=-1;
  const r=score(p,a);
  assert.equal(r.shared_items,2);
  assert.equal(r.alignment,-0.8);
});
