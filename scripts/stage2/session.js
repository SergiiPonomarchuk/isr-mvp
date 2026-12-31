'use strict';
(async()=>{
  document.documentElement.hidden=false;
  const $=id=>document.getElementById(id);
  const origin='http://127.0.0.1:5118';
  const status=msg=>{$('sandbox-status').textContent=msg;};
  const load=src=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
  });
  try {
    if(location.origin!==origin || location.search || window.firebase || document.body.dataset.mode!=='sandbox-reader'
      || document.body.dataset.project!=='demo-isr-sandbox') throw Error();
    let observe;
    const changes=new BroadcastChannel('sandbox-stage6d');
    const auth={
      currentUser:null,
      async onAuthStateChanged(fn){
        observe=fn;
        try {await identify('identify');} catch {status('Sandbox unavailable.');}
      },
      async enter(){await identify('enter');},
      async signOut(){
        try {await request({command:'exit'});}
        finally {auth.currentUser=null;changes.postMessage('exit');reset();}
      }
    };
    async function identify(command){
      const {view,until}=await request({command});
      auth.currentUser=view ? {uid:view,until,getIdTokenResult:async()=>({claims:{}})} : null;
      await observe(auth.currentUser);
    }
    changes.onmessage=()=>reset();
    let frame, epoch=0, expiry, renewal, adoption;
    let watching,notice;
    function unwatch(){
      watching?.abort();
      watching=null;
      notice?.remove();
      notice=null;
    }
    function paused(controller,topicId,version,limited){
      if(watching!==controller||document.hidden||!frame||frame.hidden)return;
      const box=notice=document.createElement('div');
      box.id='notification-pause';
      const label=document.createElement('span');
      label.setAttribute('role','status');
      label.textContent=limited?'Notifications paused. Request limit reached. Try again in a minute.':
        'Notifications paused. Check your connection.';
      const button=document.createElement('button');
      button.textContent='Resume';
      button.onclick=async()=>{
        if(button.disabled||notice!==box||document.hidden)return;
        button.disabled=true;
        if(await check(false,true) && notice===box && !document.hidden)watch(topicId,version);
      };
      box.append(label,button);
      document.body.append(box);
    }
    async function watch(topicId,version){
      unwatch();
      if(!topicId || document.hidden || frame?.hidden || !adoption)return;
      const controller=watching=new AbortController();
      const leaseId=adoption.leaseId;
      let failures=0;
      while(watching===controller&&!document.hidden&&adoption?.leaseId===leaseId){
        try{
          const result=await request({command:'watch',topicId,version,leaseId},controller.signal);
          failures=0;
          if(result.changed){
            if(watching===controller&&!document.hidden)focus();
            return;
          }
        }catch(error){
          // Only retry a dropped read. Reuse the last displayed version so
          // an update committed during the gap triggers an authorized refresh.
          if(controller.signal.aborted)return;
          if(!error.interrupted||failures>=3){
            if(error.interrupted||error.limited)paused(controller,topicId,version,error.limited);
            return;
          }
          await new Promise(resolve=>setTimeout(resolve,1000*2**failures++));
        }
      }
    }
    function clear(showPicker=true){
      unwatch();
      epoch++;
      frame?.remove();
      frame=adoption=null;
      clearTimeout(expiry);
      clearInterval(renewal);
      document.querySelector('main').hidden=!showPicker;
    }
    function reset(){
      clear(false);
      location.replace('/');
    }

    async function request(data,signal) {
      const user=auth.currentUser, started=epoch;
      let value;
      try{
        const res=await fetch('/reader',{method:'POST',headers:{'Content-Type':'application/json','X-Sandbox-View':user?.uid||''},
          body:JSON.stringify(data),signal,redirect:'error',credentials:'same-origin'});
        if(res.status===429)throw Object.assign(Error('Request limit'),{limited:true});
        if(res.status===503)throw Object.assign(Error('Interrupted'),{interrupted:true});
        if(res.status===401) reset();
        if(!res.ok)throw Error(res.status===409?'Adoption unavailable.':'Sandbox request refused.');
        value=await res.json();
      }catch(error){
        if(error instanceof TypeError)error.interrupted=true;
        throw error;
      }
      if(started!==epoch || user!==auth.currentUser) throw Error('Session changed.');
      return value;
    }
    const scoped=(command,fields={})=>request({command,...fields,leaseId:adoption.leaseId});
    const arm=()=>{
      clearTimeout(expiry);
      expiry=setTimeout(reset,Math.max(0,Math.min(auth.currentUser.until,adoption.expiresAt)-Date.now()));
    };
    const focus=()=>{if(frame&&!frame.hidden&&!notice&&!document.hidden) frame.contentWindow.postMessage({event:'refresh'},'*');};
    window.addEventListener('focus',focus);
    async function check(renew,resuming=false) {
      const current=adoption, generation=visibility;
      if(!current)return;
      // A lost renewal might already have committed. Reconcile with reads
      // only. The old expiry timer stays armed until a valid binding arrives.
      for(let attempt=0;current===adoption&&generation===visibility;attempt++){
        try{
          const binding=renew&&!attempt ? await scoped('renew') : (await request({command:'session'})).adoption;
          if(current!==adoption||generation!==visibility)return;
          if(!binding||binding.leaseId!==current.leaseId||!Number.isSafeInteger(binding.expiresAt)||
            binding.expiresAt<=Date.now()||auth.currentUser.until<=Date.now())return reset();
          current.expiresAt=binding.expiresAt;
          arm();
          if(frame&&!document.hidden&&!renew&&!resuming){frame.hidden=false;focus();}
          return true;
        }catch(error){
          if(current!==adoption||generation!==visibility)return;
          // A refused renewal must never extend the timer. Check the
          // current lease once using the reserved recovery path.
          if(renew&&!attempt&&error.limited)continue;
          if(!error.interrupted||attempt>=3)return reset();
          await new Promise(resolve=>setTimeout(resolve,1000*2**attempt));
        }
      }
    }
    // A session response from before suspension cannot reveal the frame.
    let visibility=0;
    function suspend(){
      visibility++;
      unwatch();
      if(frame)frame.hidden=true;
    }
    document.addEventListener('freeze',suspend);
    document.addEventListener('resume',()=>{if(!document.hidden&&frame?.hidden)check(false);});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)suspend();
      else if(frame)check(false);
    });
    window.addEventListener('pagehide',clear);
    window.addEventListener('pageshow',e=>{if(e.persisted) reset();});
    window.addEventListener('message',async e=>{
      if(!frame || e.source!==frame.contentWindow || e.origin!=='null' || !adoption) return;
      const {command,seq}=e.data || {};
      if(command==='watch') return watch(e.data.topicId,e.data.version);
      if(command==='edited'){
        unwatch();
        const next=frame.cloneNode(false);
        next.src='/frame#'+(e.data.group==='values'?'values':'profile');
        frame.replaceWith(next);
        frame=next;
        return;
      }
      if(command==='reload') return reset();
      if(command==='release'||command==='logout'){
        const leaseId=adoption.leaseId;
        // Do not expose the previous picker while the session is being released.
        clear(false);
        try {await request({command:'release',leaseId});}
        catch {status('Could not release. The adoption expires automatically.');}
        finally {
          if(command==='logout') await auth.signOut();
          else {changes.postMessage('release');reset();}
        }
        return;
      }
      const task=['topicId','operationId','taskId','revision'];
      const permitted={
        contributionEvidence:['topicId','taskId'],
        reviewContribution:['topicId','taskId','sourceHash','operationId','effects','operands','evidence'],
        checkMr1:['title','description','context','city'],
        createMr1:['title','description','context','city','draftId','reviewed'],joinMr1:['topicId'],
        findIndependent:['term'],joinIndependent:['topicId','operationId'],
        saveProfile:['group','source','revision','operationId','values'],
        todo:['topicId'],addTask:['topicId','operationId','assignee','deadline','step'],
        assignTask:[...task,'assignee'],progressTask:[...task,'progress','results'],
        completeTask:[...task,'results'],reopenTask:task,editTask:[...task,'change'],
        createFollowUp:['topicId','operationId','title','description','location','options'],
        propose:['topicId','operationId','revision','proposal'],round:['topicId'],
        support:['topicId','operationId','revision','confirm'],ballot:['topicId','operationId','revision','choice'],
        dashboard:[],detail:['topicId','kind','after'],post:['topicId','operationId','text','parentID'],
        react:['topicId','operationId','messageId','type','add'],
        moderationAudit:['filter','after'],exportAudit:['filter'],previewCorrection:['id'],
        applyCorrection:['id','preview','reason','operationId'],closeThread:['operationId','topicId']
      };
      if(!Object.hasOwn(permitted,command))return;
      const fields=Object.fromEntries(permitted[command].map(k=>[k,e.data[k]]));
      const current=frame;
      try {
        const result=await scoped(command,fields);
        if(frame===current && Date.now()<adoption.expiresAt){
          if(command==='exportAudit'&&result.report){
            const url=URL.createObjectURL(new Blob([JSON.stringify(result.report,null,2)],{type:'application/json'}));
            const link=document.createElement('a');
            link.href=url;
            link.download='sandbox-moderation.json';
            link.click();
            setTimeout(()=>URL.revokeObjectURL(url),1000);
            e.source.postMessage({seq,result:{exported:true}},'*');
          }else e.source.postMessage({seq,result},'*');
        }
      } catch(error) {
        // A temporary refusal is local to this view. Identity failures
        // still clear the frame, including its in-memory drafts.
        if(frame===current && (error.limited||error.interrupted) &&
           ['post','react','detail'].includes(command) &&
           Date.now()<Math.min(auth.currentUser.until,adoption.expiresAt)){
          e.source.postMessage({seq,result:{refused:true,limited:!!error.limited,interrupted:!!error.interrupted}},'*');
          return;
        }
        if(frame===current && command!=='dashboard' && command!=='detail'){
          e.source.postMessage({seq,result:{refused:true}},'*');
          return;
        }
        if(frame===current){
          clear();
          $('discussion-panel').hidden=true;
          $('adoption').hidden=true;
          status('Dashboard unavailable. Reload to verify your session.');
        }
      }
    });
    window.readerSession={auth,async call(data){
      if(data.command==='profiles')data={...data,directory:true};
      const value=await request(data);
      const selected=data.command==='session'?value.adoption:data.command==='adopt'?value:null;
      if(!selected) return {data:value};
      clear();
      adoption=selected;
      arm();
      renewal=setInterval(()=>{if(!document.hidden)return check(true);},600000);
      frame=document.createElement('iframe');
      frame.id='reader';
      frame.title='ISR sandbox dashboard';
      frame.sandbox='allow-scripts';
      frame.src='/frame';
      document.querySelector('main').hidden=true;
      document.body.append(frame);
      // Keep the legacy picker from starting its participation views.
      return new Promise(()=>{});
    }};
    await load('/picker.js');
  } catch {status('Local sandbox authentication unavailable.');}
})();
