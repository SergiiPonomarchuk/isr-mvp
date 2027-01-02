'use strict';
// Disposable worker exercise. Client input can never select a session, policy
// or document path. The adapter supplies the verified account and session.
const {randomUUID}=require('node:crypto');
const {AsyncResource}=require('node:async_hooks');
const {FieldValue}=require('firebase-admin/firestore');
const {hash}=require('../../functions/context-review');

const {WATCH_MS}=require('./session-limits');
const denied=()=>Object.assign(Error('Session expired'),{code:'unauthenticated'});
const refused=()=>Object.assign(Error('Watch unavailable'),{code:'permission-denied'});
const changedCommands=new Set(['post','react','closeThread','propose','support','ballot','round',
  'joinIndependent','joinMr1','addTask','editTask','assignTask','progressTask','completeTask',
  'reopenTask','reviewContribution','applyCorrection']);
const watchable=data=>data.command==='todo'||(data.command==='detail'&&!data.after&&
  ['latest','posts'].includes(data.kind));
const scopeOf=data=>hash([data.topicId,data.leaseId]);
const confirmation=data=>hash([data.topicId,data.leaseId,data.operationId,data.revision]);

function coordination(db,reserve,counters,controls,issue=fn=>db.runTransaction(fn),sessionCheck){
  const sessions=db.collection('sandboxWorkerSessions');
  const topic=id=>db.collection('sandboxTopicVersions').doc(hash(id));
  const root=subject=>sessions.doc(hash(subject.sessionKey));
  const viewRef=(subject,view)=>root(subject).collection('views').doc(hash([subject.key,view]));
  async function identify(subject){
    if(!subject.sessionKey||!Number.isSafeInteger(subject.epoch))return null;
    const view=randomUUID();
    return issue(async tx=>{
      const session=root(subject);
      const old=await tx.get(session);
      if(old.exists&&old.get('active')!==true)return null;
      const until=Math.min(old.get('until')??subject.until,subject.until);
      if(!Number.isSafeInteger(until)||until<=Date.now())return null;
      if(!old.exists)tx.create(session,{active:true,until});
      tx.create(viewRef(subject,view),{until});
      return {view,until};
    });
  }
  async function resolve(subject,view,onLookup){
    if(!subject.sessionKey||!Number.isSafeInteger(subject.epoch)||typeof view!=='string'||view.length!==36)return null;
    const ref=viewRef(subject,view),session=root(subject);
    const [state,issued]=await db.getAll(session,ref);
    onLookup?.();
    if(!Number.isSafeInteger(issued.get('until')))return null;
    const until=Math.min(subject.until,issued.get('until'));
    if(state.get('active')!==true||!(until>Date.now()))return null;
    return {session,ref,until};
  }
  const exit=visitor=>visitor.session.set({active:false});
  async function current(reader,visitor){
    if(!visitor||(await reader.get(visitor.session)).get('active')!==true||visitor.until<=Date.now())
      throw denied();
    return true;
  }

  // Read the generation in the same snapshot as the detail. A write between
  // the snapshot and listener startup will be visible on the first event.
  async function transaction(tx,auth,data,fn){
    const visitor=auth.visitor;
    let pending;
    if(data.command==='support'&&data.confirm){
      pending=await tx.get(visitor.ref.collection('pending').doc(confirmation(data)));
      if(!(pending.get('until')>Date.now()))throw Object.assign(Error('Confirm again'),{code:'already-exists'});
    }
    let version;
    if(watchable(data)&&typeof data.topicId==='string')
      version=(await tx.get(topic(data.topicId))).get('version')??0;
    const writes=counters.writes+counters.deletes;
    const result=await fn(tx);
    if(visitor.until<=Date.now()||(pending&&pending.get('until')<=Date.now()))throw denied();
    const changed=writes!==counters.writes+counters.deletes;
    if(changed&&changedCommands.has(data.command)){
      const id=data.command==='applyCorrection'?result.topicId:data.topicId;
      // A replacing set clears the prior counter before applying the increment.
      if(id)tx.set(topic(id),{version:FieldValue.increment(1)},{merge:true});
    }
    if(version!==undefined)result.version=version;
    return result;
  }
  function grant(auth,data,expiresAt){
    const isSupport=data.command==='support';
    const visitor=auth.visitor;
    const ref=isSupport?visitor.ref.collection('pending').doc(confirmation(data)):
      visitor.ref.collection('topics').doc(scopeOf(data));
    return reserve('grant',[4,1,0],async()=>{
      counters.writes++;
      // A watch remains scoped to this view, topic and lease ID. Its live
      // adoption expiry is checked by the listener and the session transaction.
      // A support confirmation always retains its shorter absolute deadline.
      await ref.set({until:isSupport?Math.min(visitor.until,expiresAt):visitor.until});
    },auth,data);
  }

  let waiting=0;
  async function wait(res,auth,data,verify){
    if(typeof data.topicId!=='string'||typeof data.leaseId!=='string'||
      !Number.isSafeInteger(data.version)||data.version<0||waiting>=100)throw refused();
    const {visitor}=auth;
    waiting++;
    try{
      return await reserve('watch',[20,0,0],async token=>{
        counters.reads++;
        const grant=await visitor.ref.collection('topics').doc(scopeOf(data)).get();
        const until=Math.min(grant.get('until'),visitor.until);
        if(!(until>Date.now()))throw refused();
        if(res.destroyed)return false;
        const changed=await new Promise((resolve,reject)=>{
          let done=false;
          const listeners=[];
          const cancel=()=>finish(false);
          let leaseTimer;
          const timer=setTimeout(cancel,Math.min(WATCH_MS,Math.min(until,token.deadline)-Date.now()));
          function finish(value,error){
            if(done)return;
            done=true;
            clearTimeout(timer);
            clearTimeout(leaseTimer);
            res.off('close',cancel);
            for(const stop of listeners)stop();
            if(error)reject(error);else resolve(value);
          }
          res.once('close',cancel);
          function listen(ref,inspect){
            // The SDK can multiplex different watches on one stream. Charge
            // the scope which installed this listener, including late events.
            listeners.push(ref.onSnapshot(AsyncResource.bind(doc=>{
              if(done)return;
              try{counters.reads++;inspect(doc);}catch(e){finish(false,e);}
            }),e=>finish(false,e)));
          }
          // A late reconnect already behind the topic needs no long-lived
          // listeners. Both paths still run the full authorization below.
          let subscribed=false;
          listen(topic(data.topicId),doc=>{
            if((doc.get('version')??0)!==data.version)return finish(true);
            if(subscribed)return;
            subscribed=true;
            let ready=0;
            function protect(ref,valid){
              let initial=true;
              listen(ref,snapshot=>{
                if(!valid(snapshot))return finish(false,denied());
                if(initial&&++ready===3)controls.listening?.();
                initial=false;
              });
            }
            protect(visitor.session,s=>s.get('active')===true);
            protect(db.collection('sandboxAccess').doc(auth.uid),s=>
              s.get('epoch')===auth.epoch&&s.get('enabled')===true&&s.get('invited')===true);
            protect(db.collection('sandboxAdoptions').doc(auth.uid),s=>{
              const expires=s.get('expiresAt');
              const left=expires-(controls.leaseClock??Date.now)();
              if(s.get('leaseId')!==data.leaseId||!Number.isSafeInteger(expires)||left<=0)return false;
              clearTimeout(leaseTimer);
              if(left<=WATCH_MS)leaseTimer=setTimeout(cancel,left);
              return true;
            });
          });
        });
        if(res.destroyed)return false;
        // Expired credentials can fail before the policy lookup.
        if(!await verify(()=>{counters.reads++;}))throw denied();
        // Only the paired review entry finishes with an atomic disclosure
        // transaction covering the session, lease and profile together.
        if(!controls.pairedEntry || auth.finalDisclosure!==true){
          const {adoption}=await sessionCheck(auth);
          if(adoption?.leaseId!==data.leaseId)throw denied();
        }
        return changed;
      },auth,data);
    }finally{waiting--;}
  }
  return {identify,resolve,exit,current,transaction,grant,wait};
}
module.exports={coordination};
