'use strict';

// Only the server adapter can supply these assertions. No client claims,
// session data or moderator flags are read from a command body.
const {PROJECT}=require('../../functions/sandbox/operations');
const {service}=require('./service');

function accountIdentity({verify,access,logout,inviteOnly=false}) {
  if([verify,access,logout].some(fn=>typeof fn!=='function') || typeof inviteOnly!=='boolean')
    throw Error('Missing account authority.');
  return {
    async resolve(req,res,command,now,onPolicyRead){
      if(command==='enter')return null;
      const a=await verify(req);
      if(!a || a.verified!==true || a.audience!==PROJECT ||
        a.issuer!=='https://securetoken.google.com/'+PROJECT || a.provider!=='google.com' ||
        a.revoked!==false || a.disabled!==false || !Number.isSafeInteger(a.expiresAt) ||
        a.expiresAt<=now || typeof a.uid!=='string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(a.uid) ||
        a.uid.startsWith('stage6d-') || typeof a.sessionId!=='string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(a.sessionId) ||
        typeof a.name!=='string' || !a.name.trim() || a.name.trim().length>200) return null;
      const {uid,sessionId,expiresAt,name}=a;
      const policy=await access(uid);
      onPolicyRead?.();
      if(!policy || policy.enabled!==true || (inviteOnly && policy.invited!==true))return null;
      const epoch=policy.epoch;
      if(epoch!==undefined&&(!Number.isSafeInteger(epoch)||epoch<0))return null;
      // A fresh view is not a fresh sign-in. An unexpired assertion
      // from the previous invitation must never inherit today's grant.
      if(a.invitationEpoch!==undefined&&a.invitationEpoch!==epoch)return null;
      if(policy.withdrawal!==undefined||policy.reinvitedAt!==undefined){
        const prior=policy.withdrawal;
        const after=typeof policy.reinvitedAt?.toMillis==='function'?policy.reinvitedAt.toMillis():null;
        if(!Number.isSafeInteger(prior?.epoch)||prior.epoch<0||prior.epoch>=epoch||
          !['released','unbound'].includes(prior.outcome)||
          !Number.isSafeInteger(epoch)||a.invitationEpoch!==epoch||
          !Number.isFinite(after)||after<=0||!Number.isSafeInteger(a.authenticatedAt)||
          a.authenticatedAt<=after||a.authenticatedAt>now)return null;
      }
      const key=JSON.stringify(epoch===undefined?[uid,sessionId]:[uid,sessionId,epoch]);
      return {key,sessionKey:JSON.stringify([uid,sessionId]),uid,name:name.trim(),until:expiresAt,epoch,
        owner:policy.owner===true, reviewer:policy.reviewer===true};
    },
    exit:logout
  };
}

// Offline only. The candidate has no production target, grant file or token verifier.
function accountServer(db,files,origin,authority){
  if(db.projectId!==PROJECT || origin!=='http://127.0.0.1:15149' ||
     process.env.GCLOUD_PROJECT!==PROJECT || process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18149')
    throw Error('Use a disposable sandbox emulator.');
  return service(db,files,origin,accountIdentity(authority));
}
module.exports={accountIdentity,accountServer};
