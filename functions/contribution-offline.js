"use strict";
// Pure opt-in offline calculation. Not imported by application dispatchers.
const Items=require('./contribution-items');
const crypto = require('node:crypto');
const VERSION = 'contribution-offline-1', CONTEXT = 'value-context-1', MAPPING = 'cr-domains-1';
const PAIRS = Object.freeze({1:[1,8],2:[6,2],3:[4,5],8:[1,8],12:[2,4],13:[1,3],14:[3,1],18:[1,8],20:[1,3],21:[6,2],24:[7,1],25:[4,2],30:[10,3],31:[10,7],32:[9,8],33:[10,2],35:[10,8],36:[4,8]});
Object.values(PAIRS).forEach(Object.freeze);
const contexts = ['work','family','private','crisis'];
const types = Object.freeze({task:1,vote_msg:.4,task_msg:.3,chat_msg:.1,vote:0});
const tags = Object.freeze({good:1,funny:.4,flood:-.3,rude:-.5,foolish:-1});
const prepared = new WeakSet();
function fail(code) { throw new Error(code); }
function num(x,lo,hi=Infinity) { if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi)fail('number_range');return x; }
function text(x){if(typeof x!=='string'||!x.length||x.length>256)fail('identifier');return x;}
function array(a,n,lo,hi){if(!Array.isArray(a)||a.length!==n)fail('array_length');return a.map(x=>x===null?null:num(x,lo,hi));}
function obj(x){if(!x||typeof x!=='object'||Array.isArray(x))fail('object');return x;}
function activation(x){obj(x);const cr=array(x.cr,36,0,1);obj(x.cs);if(Object.keys(x.cs).sort().join()!==[...contexts].sort().join())fail('context_keys');return {cr,cs:Object.fromEntries(contexts.map(k=>[k,x.cs[k]===null?null:num(x.cs[k],0,1)]))};}
function date(x){text(x);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)fail('timestamp');return x;}
function freeze(x){if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
function finite(x){if(!Number.isFinite(x))fail('numeric_overflow');return x;}
function factors(base,p,s){const lists=base.map(()=>[]),used=[],unmapped=[];for(let j=1;j<=36;j++){
 if(p[j-1]===null||s[j-1]===null||s[j-1]===0)continue;
 const pair=PAIRS[j];if(!pair){unmapped.push(j);continue;}
 const [l,r]=pair.map(i=>i-1);if(base[l]===null||base[r]===null)continue;
 lists[l].push(1+s[j-1]*(50-p[j-1])/50);lists[r].push(1+s[j-1]*(p[j-1]-50)/50);used.push(j);
 }return {values:lists.map(xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:1),used,unmapped};}
function apply(v,k){return v.map((x,i)=>x===null?null:Math.min(100,Math.max(-100,x*k[i])));}
function preparePublic(input){obj(input);if(input.version!==CONTEXT)fail('context_version');text(input.public_id);
 const base=array(input.domains,10,0,100),p=array(input.preferences,36,0,100),a=activation(input.activation);obj(input.shifts);
 if(Object.keys(input.shifts).sort().join()!==[...contexts].sort().join())fail('context_keys');
 const shifts=Object.fromEntries(contexts.map(k=>[k,array(input.shifts[k],10,-50,50)]));
 const cs=base.map((v,i)=>{if(v===null)return null;let sum=v;for(const k of contexts)if(a.cs[k]!==null&&shifts[k][i]!==null)sum+=a.cs[k]*shifts[k][i];return Math.min(100,Math.max(0,sum));});
 const f=factors(base,p,a.cr);
 const itemMode=input.calculation_version===Items.VERSION;
 if(!itemMode && (input.calculation_version!==undefined && input.calculation_version!==VERSION || Object.hasOwn(input,'items')))fail('item_version');
 const itemData=itemMode?{current_items:Items.prepare(input,f.values)}:{};
 const out=freeze({...itemData,version:itemMode?Items.VERSION:VERSION,mapping:MAPPING,public_id:input.public_id,base,cs,current:apply(cs,f.values),current_factors:f,source_hash:crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex')});prepared.add(out);return out;}
function force(a){if(!Object.hasOwn(types,a.kind))fail('action_type');const time=num(a.time_hours,0),normal=num(a.experience_normal,0),person=num(a.experience_person,0),minimum=num(a.experience_min,Number.MIN_VALUE),result=num(a.result,0);const complexity=finite(normal/Math.max(person,minimum));return {complexity,value:finite(types[a.kind]*time*complexity*result)};}
function marks(x){obj(x);if(!Array.isArray(x.member_ids)||!Array.isArray(x.entries))fail('marks_shape');const members=new Set(x.member_ids.map(text));if(members.size!==x.member_ids.length)fail('duplicate_member');const seen=new Set(),counts=Object.fromEntries(Object.keys(tags).map(k=>[k,0]));for(const r of x.entries){obj(r);text(r.uid);if(!members.has(r.uid)||!Object.hasOwn(tags,r.tag))fail('mark_eligibility');const key=JSON.stringify([r.uid,r.tag]);if(seen.has(key))fail('duplicate_mark');seen.add(key);counts[r.tag]++;}return members.size?Object.keys(tags).reduce((s,k)=>s+counts[k]/members.size*tags[k],0):0;}
function scoreAction(pub,a){if(!prepared.has(pub))fail('unprepared_public');obj(a);text(a.action_id);text(a.actor_uid);text(a.issue_id);if(a.closed!==true)fail('issue_not_closed');date(a.occurred_at);
 const domains=array(a.domains,10,-100,100),f=force(a),m=marks(a.marks);let corrected=[...pub.current],history=null,diagnostics=[];
 if(a.historical_snapshot===null){diagnostics.push('historical_context_missing');}
 else {const h=obj(a.historical_snapshot);if(h.version!==CONTEXT||h.taxonomy_version!=='1.0')fail('context_version');text(h.snapshot_id);text(h.parameters_version);text(h.public_vov_version);if(h.issue_id!==a.issue_id)fail('snapshot_issue');date(h.effective_from);if(h.effective_from>a.occurred_at)fail('snapshot_future');const act=activation(h.activation),p=array(h.preferences,36,0,100);history=factors(pub.base,p,act.cr);corrected=apply(pub.current,history.values);}
 if(pub.version===Items.VERSION){
  const {alignment,shared,corrected:items}=Items.compare(pub.current_items,a,history);
  return {action_id:a.action_id,actor_uid:a.actor_uid,alignment,shared_items:shared,force:f.value,
   complexity:f.complexity,marks:m,contribution:finite((alignment+m)*f.value),
   temporary_items:items,historical_factors:history,diagnostics};
 }
 if(Object.hasOwn(a,'items'))fail('item_version');
 let dot=0,an=0,vn=0;for(let i=0;i<10;i++)if(domains[i]!==null&&pub.base[i]!==null){dot+=domains[i]*corrected[i];an+=domains[i]**2;vn+=corrected[i]**2;}
 const alignment=an&&vn?Math.max(-1,Math.min(1,dot/(Math.sqrt(an)*Math.sqrt(vn)))):0;
 return {action_id:a.action_id,actor_uid:a.actor_uid,alignment,force:f.value,complexity:f.complexity,marks:m,contribution:finite((alignment+m)*f.value),temporary_values:corrected,historical_factors:history,diagnostics};}
function normalize(values){if(!Array.isArray(values))fail('array_length');values.forEach(x=>num(x,-Infinity));if(!values.length)return [];const mean=finite(values.reduce((s,x)=>finite(s+Math.abs(x)),0)/values.length);return values.map(x=>x/(mean+1));}
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));return x;}
function evaluate(pub,actions,members){if(!prepared.has(pub))fail('unprepared_public');if(!Array.isArray(actions)||!Array.isArray(members))fail('array_length');const set=new Set(members.map(text));if(set.size!==members.length)fail('duplicate_member');const snapshots=new Map(),ids=new Set();for(const a of actions){text(a.action_id);if(ids.has(a.action_id))fail('duplicate_action');ids.add(a.action_id);if(a.historical_snapshot){const h=a.historical_snapshot,key=JSON.stringify([h.issue_id,h.snapshot_id]),value=JSON.stringify(canonical(h));if(snapshots.has(key)&&snapshots.get(key)!==value)fail('snapshot_conflict');snapshots.set(key,value);}if(!set.has(a.actor_uid))fail('actor_not_member');}
 const ordered=[...actions].sort((a,b)=>a.occurred_at<b.occurred_at?-1:a.occurred_at>b.occurred_at?1:a.action_id<b.action_id?-1:a.action_id>b.action_id?1:0),rows=ordered.map(a=>scoreAction(pub,a)),sums=new Map(members.map(x=>[x,0]));for(const r of rows)sums.set(r.actor_uid,finite(sums.get(r.actor_uid)+r.contribution));const raw=members.map(x=>sums.get(x)),norm=normalize(raw);return {version:pub.version,mapping:MAPPING,public_id:pub.public_id,actions:rows,members:members.map((uid,i)=>({uid,C:raw[i],C_norm:norm[i]}))};}
// Separate aggregation path: never change the legacy application's missing->50 defaults.
function aggregateProfiles(rows,version=VERSION){if(!Array.isArray(rows))fail('array_length');const coverage={domains:[],preferences:[],shifts:{}};
 for(const r of rows){obj(r);num(r.weight,0);array(r.domains,10,0,100);array(r.preferences,36,0,100);obj(r.shifts);for(const k of contexts)array(r.shifts[k],10,-50,50);}
 function group(n,get,key){return Array.from({length:n},(_,i)=>{let sum=0,weight=0,count=0;for(const r of rows){const x=get(r)[i];if(x!==null&&r.weight>0){sum=finite(sum+x*r.weight);weight=finite(weight+r.weight);count++;}}key.push({weight,count});return weight?sum/weight:null;});}
 const domains=group(10,r=>r.domains,coverage.domains),preferences=group(36,r=>r.preferences,coverage.preferences),shifts={};for(const k of contexts){coverage.shifts[k]=[];shifts[k]=group(10,r=>r.shifts[k],coverage.shifts[k]);}if(version===Items.VERSION){
  const result=Items.aggregate(rows);
  coverage.items=result.coverage;
  return {domains,preferences,shifts,coverage,items:result.items};
 }
 if(version!==VERSION||rows.some(r=>Object.hasOwn(r,'items')))fail('item_version');
 return {domains,preferences,shifts,coverage};}
module.exports={ITEM_VERSION:Items.VERSION,VERSION,CONTEXT,MAPPING,PAIRS,preparePublic,scoreAction,evaluate,normalize,aggregateProfiles,force,marks};
