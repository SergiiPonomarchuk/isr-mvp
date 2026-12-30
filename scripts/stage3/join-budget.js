'use strict';
// Only the guarded emulator runtime reads and validates these snapshots.
function plan(snapshot,large){
  const data=snapshot?.data();
  if(!data||data.sourceId!==snapshot.id||!snapshot.updateTime||
      !Number.isSafeInteger(data.revision)||data.revision<0||
      !Array.isArray(data.members)||!data.members.length)return {limit:large};
  const size=data.members.length;
  if(size>5000)return {limit:large};
  // Three passes over the existing public, plus the member, evidence,
  // lease, policy, receipt, topic and validation overhead.
  return {size,revision:data.revision,stamp:snapshot.updateTime,
    limit:[Math.min(large[0],size*3+500),Math.min(large[1],size+200),large[2]]};
}
function unchanged(plan,snapshot){
  if(!plan.stamp)return true;
  const data=snapshot.data();
  return snapshot.exists&&snapshot.updateTime.isEqual(plan.stamp)&&
    data?.revision===plan.revision&&data.members?.length===plan.size;
}
module.exports={plan,unchanged};
