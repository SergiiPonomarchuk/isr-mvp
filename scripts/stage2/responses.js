'use strict';
// Top-level allowlist across successful variants, including duplicate,
// confirmation and unavailable responses. Domain readers project nested rows.
const fields=Object.freeze({
  profiles:'profiles next issueMatch',adopt:'profileId leaseId displayName expiresAt',
  session:'adoption',release:'released',renew:'profileId leaseId expiresAt',
  dashboard:'profile entries grouped flat names moderator reviewer visitor',
  detail:'rows next writable version',watch:'changed',saveProfile:'saved',
  checkMr1:'draftId duplicate related rows memberCount eligibleCount cohortCounts version scoring contribution unavailable',
  createMr1:'topicId isMember unavailable',findIndependent:'rows',joinIndependent:'topicId',
  joinMr1:'success issue_id already_member members_count',
  createFollowUp:'topicId',propose:'topicId',support:'topicId confirm share',ballot:'topicId',
  round:'title phase revision ends followUp options result members weight pool turnout counted scores selected supporting support blocked',
  post:'id',react:'id',closeThread:'id',
  todo:'members tasks manual version',addTask:'taskId',assignTask:'taskId',progressTask:'taskId',
  completeTask:'taskId',reopenTask:'taskId',editTask:'taskId',
  contributionEvidence:'sourceHash step results completedAt previous',reviewContribution:'reviewed',
  moderationAudit:'entries next',exportAudit:'report tooBroad',
  previewCorrection:'entry message action preview content phase frozen dependencies',
  applyCorrection:'status topicId'
});
const privateFields=new Set(['accountUid','sessionId','targetPath','sandboxModerator','sandboxAccountOwner']);
function encode(command,result){
  const allowed=Object.hasOwn(fields,command)&&fields[command].split(' ');
  if(!allowed||Object.keys(result).some(key=>!allowed.includes(key)))throw Error('Unexpected response.');
  return JSON.stringify(result,(key,value)=>{
    if(privateFields.has(key) || key==='account'&&command!=='moderationAudit' ||
      key==='leaseId'&&!['adopt','session','renew'].includes(command))throw Error('Private response field.');
    return value;
  });
}
module.exports={fields,encode};
