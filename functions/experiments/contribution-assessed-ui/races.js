"use strict";
// Trusted supervisor control only. Not exposed through HTTP/browser commands.
const C=require('./core');
async function publicationRace(s,lease,order=null){const i='automated_main',head=await C.source(s,i),event=head.shared.snapshot.frame.events[0].value.event_id,epoch=head.root.value.epoch_id;
 const pub=()=>C.publish(s,i,'supervisor_race_publish',epoch),mark=()=>C.dispatch(s,{version:C.VERSION,instance_id:i,actor_uid:'102',operation_id:'supervisor_race_mark',command:'set_reaction',source_epoch:epoch,event_id:event,tag:'funny',present:true},lease);
 let results;if(order){results=[];for(const name of order){try{results.push({status:'fulfilled',value:await (name==='publish'?pub():mark())});}catch(e){results.push({status:'rejected',code:String(e.code||e.message)});}}}else results=(await Promise.allSettled([pub(),mark()])).map(x=>x.status==='fulfilled'?{status:x.status,value:x.value}:{status:x.status,code:String(x.reason.code||x.reason.message)});
 C.check(results.some(x=>x.status==='fulfilled'),'publication_race_unproven');const after=await C.source(s,i);if(!after.root.value.assessment_id)await C.publish(s,i,'supervisor_marks',after.root.value.epoch_id);const current=await C.source(s,i);C.check(current.root.value.assessment_id!==null,'publication_race_pending');await C.projection(s,i,current.root.value.assessment_id);return {order:order||'actual_concurrent',results,source_epoch:current.root.value.epoch_id,assessment_id:current.root.value.assessment_id};}
module.exports={publicationRace};
