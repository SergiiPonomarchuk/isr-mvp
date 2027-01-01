'use strict';
// Closed-copy drill only. Never imported by the application or trial package.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {isDeepStrictEqual:same}=require('node:util');
const digest=text=>createHash('sha256').update(text).digest('hex');
const audit='sandboxActivity/';
const access=/^(sandboxAccess|sandboxAdoptions|sandboxProfileLeases|sandboxWorkerSessions)\//;
const allowed=/^sandbox(?:Activity|Rounds|Threads|ProfileEdits|ContributionReviews|ContributionSnapshots)\//;
function check(paths){
  for(const key of Object.keys(paths)){
    assert((access.test(key)||allowed.test(key))&&key.split('/').length%2===0,'Unreviewed path');
  }
}
function reconcile(backup,changes,expected){
  check(backup);check(changes);check(expected);
  const result=structuredClone(backup);
  for(const [key,value] of Object.entries(changes)){
    if(value===null)delete result[key];
    else result[key]=structuredClone(value);
  }
  assert(same(result,expected),'Missing or conflicting later records. Keep recovery closed.');
  return result;
}
function journal(before,after){
  const result={};
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
    if(!same(before[key],after[key]))result[key]=after[key]??null;
  }
  return result;
}

// Remove only the rehearsed shapes. Unreviewed dependencies stop the drill.
// In particular, a later edit may contain the withdrawn value as its undo image.
function withdraw(input,uid){
  check(input);
  assert(/^demo-[a-z]+$/.test(uid)||/^synthetic-hour[45]$/.test(uid));
  const rows=structuredClone(input);
  const events=Object.entries(rows).filter(([key])=>key.startsWith(audit));
  const owned=events.filter(([,e])=>e.accountUid===uid);
  for(const key of Object.keys(rows)){
    if(access.test(key)){
      if(/^sandboxWorkerSessions\/[a-f0-9]{64}$/.test(key))rows[key]={active:false};
      else delete rows[key];
    }
  }
  for(const [key,e] of owned){
    const id=key.slice(audit.length);
    const target=rows[e.targetPath];
    assert(target,'Missing dependent record');
    switch(e.kind){
      case 'profile.save':{
        assert.equal(e.group,'values');
        assert.equal(e.previous,null);
        const later=events.filter(([,next])=>next.targetPath===e.targetPath&&next.group===e.group&&
          next.revision>e.revision).map(([,next])=>next).sort((a,b)=>a.revision-b.revision);
        if(later.length){
          assert(same(later[0].previous,e.values)&&later[0].accountUid!==uid,'Broken profile chain');
          later[0].previous=null;
          assert.equal(target.sectionRevisions[e.group],later.at(-1).revision);
          assert(same(target.sections[e.group],later.at(-1).values),'Later edit drift');
        }else{
          assert.equal(target.sectionRevisions[e.group],e.revision);
          assert(same(target.sections[e.group],e.values));
          delete target.sections[e.group];
          target.sectionRevisions[e.group]=++target.revision;
        }
        break;
      }
      case 'thread.post':
      case 'thread.reply':
        assert(target.uid===e.profileId&&digest(target.text)===e.textHash,'Changed post');
        target.text='';target.removed=true;
        break;
      case 'thread.reaction':{
        const own=target.marks.filter(m=>m.id===id&&m.uid===e.profileId&&m.type===e.type);
        assert.equal(own.length,1);
        target.marks=target.marks.filter(m=>m.id!==id);
        break;
      }
      case 'task.comment':{
        const comment=target.comments.find(c=>c.id===e.commentId);
        assert(comment&&comment.text===e.content&&comment.uid===e.profileId);
        comment.text='[Removed]';comment.removedAt=e.timestamp;
        break;
      }
      case 'round.propose':
        assert(target.phase==='chat'&&target.options.length===1&&e.index===0&&target.proposals?.[0]?.author_uid===e.profileId&&
          Object.keys(target.proposals).length===1&&
          !Object.keys(target.support).length&&!Object.keys(target.ballots).length,'Dependent proposal');
        delete target.proposals;
        target.options=[];
        target.revision++;
        break;
      case 'round.ballot':
      case 'round.support':
        assert(target.phase==='approved'&&target.result,'Active decision requires review');
        if(target.ballotOwners?.[e.profileId]===id)delete target.ballotOwners[e.profileId];
        delete rows[e.targetPath+'/trialAccounts/'+digest(uid)];
        break;
      case 'contribution.review':
        assert(same(target,e.review),'Later review requires reconciliation');
        delete rows[e.targetPath];
        for(const [path,snapshot] of Object.entries(rows)){
          if(!path.startsWith('sandboxContributionSnapshots/'))continue;
          for(const review of snapshot.reviews){
            if(review.id!==e.review.id)continue;
            assert(same(review,e.review),'Unrecognized review version');
            // Keep the exact numeric inputs to already published scores.
            delete review.evidence;
            for(const effect of review.effects)delete effect.reason;
          }
        }
        break;
      default:throw Error('Unsupported withdrawal dependency. Keep closed.');
    }
    delete rows[key];
  }
  assert(!JSON.stringify(rows).includes(uid),'Remaining account reference');
  return rows;
}

function rebase(rows,oldVersion,newVersion){
  const out=structuredClone(rows);
  for(const [path,row] of Object.entries(out)){
    if(path==='sandboxProfileEdits/4186'||(path.startsWith(audit)&&row.targetPath==='sandboxProfileEdits/4186')){
      assert.equal(row.source,oldVersion,'Unknown profile generation');
      row.source=newVersion;
    }
  }
  return out;
}
module.exports={withdraw,journal,reconcile,rebase,access,check};
