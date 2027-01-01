'use strict';
// Operator only, on the disposable demo project. No browser command or
// participant-supplied document paths. Content removal is a separate drill.
const assert=require('node:assert/strict');
const {guard}=require('./cohort-runtime');

const profile=/^[1-9][0-9]{0,8}$/;
const leaseId=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

function matches(uid,binding,lease){
  return (binding.uid===undefined||binding.uid===uid)&&lease?.uid===uid&&
    lease.profileId===binding.profileId&&
    typeof binding.leaseId==='string'&&leaseId.test(binding.leaseId)&&
    lease.leaseId===binding.leaseId&&Number.isSafeInteger(binding.expiresAt)&&
    binding.expiresAt>0&&lease.expiresAt===binding.expiresAt;
}

// The request identifies a particular invitation generation. Never retry
// a stale request with a refreshed epoch: it could target a new invitation.
function validate(db,uid,expectedEpoch){
  guard(db);
  assert.equal(db.databaseId,'(default)');
  assert(typeof uid==='string'&&/^demo-[a-z0-9]{1,24}$/.test(uid));
  assert(Number.isSafeInteger(expectedEpoch)&&expectedEpoch>=0&&Number.isSafeInteger(expectedEpoch+1));
}

async function withdrawAccess(db,uid,expectedEpoch){
  validate(db,uid,expectedEpoch);
  return withdraw(db,uid,expectedEpoch);
}

// Separate operator binding for the pre-paired emulator fixture only.
async function withdrawPaired(db,uid,expectedEpoch){
  guard(db);
  assert.equal(db.databaseId,'(default)');
  assert(typeof uid==='string'&&/^synthetic-[a-z0-9]{1,24}$/.test(uid));
  assert(Number.isSafeInteger(expectedEpoch)&&expectedEpoch>0&&Number.isSafeInteger(expectedEpoch+1));
  return withdraw(db,uid,expectedEpoch);
}

async function withdraw(db,uid,expectedEpoch){
  const policy=db.collection('sandboxAccess').doc(uid);
  const adoption=db.collection('sandboxAdoptions').doc(uid);
  const leases=db.collection('sandboxProfileLeases');
  return db.runTransaction(async tx=>{
    const grant=(await tx.get(policy)).data();
    if(!grant)return {changed:false,outcome:'missing'};
    // A replay must neither invalidate a successor nor revisit the lease.
    if(grant.enabled===false&&grant.invited===false&&grant.withdrawal?.epoch===grant.epoch&&
       (grant.epoch===expectedEpoch+1||grant.epoch===expectedEpoch))
      return {changed:false,outcome:grant.withdrawal.outcome};
    if(grant.epoch!==expectedEpoch)return {changed:false,outcome:'stale'};

    const binding=(await tx.get(adoption)).data();
    let outcome='review';
    if(!binding){
      // A missing binding alone does not rule out an orphaned lease.
      const owned=await tx.get(leases.where('uid','==',uid).limit(1));
      if(owned.empty)outcome='unbound';
    }else if(typeof binding.profileId==='string'&&profile.test(binding.profileId)){
      const ref=leases.doc(binding.profileId);
      const lease=(await tx.get(ref)).data();
      if(matches(uid,binding,lease)){
        tx.delete(adoption);
        tx.delete(ref);
        outcome='released';
      }
    }
    // Mismatched state still disables access. Leave both records intact
    // and persist the review decision for an operator, including on replay.
    const epoch=expectedEpoch+1;
    tx.update(policy,{enabled:false,invited:false,epoch,withdrawal:{epoch,outcome}});
    return {changed:true,outcome};
  });
}

// Explicit operator action only. A retry cannot move the authentication
// boundary or restore owner/reviewer access. Leave unresolved cases closed.
async function reinviteAccess(db,uid,expectedEpoch){
  validate(db,uid,expectedEpoch);
  const {FieldValue}=require('firebase-admin/firestore');
  const policy=db.collection('sandboxAccess').doc(uid);
  return db.runTransaction(async tx=>{
    const grant=(await tx.get(policy)).data();
    if(!grant)return {changed:false,outcome:'missing'};
    if(grant.epoch!==expectedEpoch)return {changed:false,outcome:'stale'};
    if(grant.enabled!==false||grant.invited!==false||
       grant.withdrawal?.epoch!==expectedEpoch||
       !['released','unbound'].includes(grant.withdrawal.outcome))
      return {changed:false,outcome:'review'};
    const binding=await tx.get(db.collection('sandboxAdoptions').doc(uid));
    const owned=await tx.get(db.collection('sandboxProfileLeases').where('uid','==',uid).limit(1));
    if(binding.exists||!owned.empty)return {changed:false,outcome:'review'};
    const epoch=expectedEpoch+1;
    tx.update(policy,{epoch,enabled:true,invited:true,owner:false,reviewer:false,
      reinvitedAt:FieldValue.serverTimestamp()});
    return {changed:true,outcome:'reinvited',epoch};
  });
}
module.exports={withdrawAccess,reinviteAccess,withdrawPaired};
