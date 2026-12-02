"use strict";
const C=require('./core');
async function diagnostics(s){for(const instance of C.INSTANCES){const f=await C.load(s,instance,{get:k=>s.get(k)}),full=C.project(f),p=summary(full),key=s.key('projections',instance+'_projection_'+f.state.revision),old=await s.get(key);if(old)C.check(C.hash(old.value)===C.hash(p),'projection_changed');else await s.atomic([{key,value:p}]);}const keys=s.rows?[...s.rows.keys()]:[...s.budget.paths],records=[];for(const key of keys.sort()){const row=await s.get(key);C.check(row,'stored_row_missing');records.push({key,...row});}return {version:C.VERSION,session_id:s.admission.session_id,records};}
function summary(full){const {input,...meta}=full;return {...meta,input_hash:C.hash(input)};}
module.exports={diagnostics,summary};
