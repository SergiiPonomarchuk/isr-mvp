'use strict';
// Bind only the original Chat view. The parent owns the visitor session and lease.
window.sandboxDiscussion=({watch,send,element,button,byId,visitor,view,uid,seen,refreshHome})=>{
  const drafts=new Map();
  let active, reviewing=0, pendingRefresh;
  function dismiss(){
    if(!active || valid(active) && byId('section-modal-overlay').classList.contains('active'))return;
    active=null;
    watch(null);
    schedule();
  }
  const wire=id=>id?.startsWith('post-') ? id.slice(5) : id;
  const rows=s=>[...s.rows.seed,...s.rows.posts];
  const find=(s,id)=>rows(s).find(row=>row.id===id);
  const valid=s=>!!s && s===active && view()===s && s.input?.isConnected &&
    s.modal.dataset.activeTopicId===s.id && s.modal.dataset.topicDetailOpen==='1';
  const draft=s=>drafts.get(s.id);
  const note=(s,text)=>{if(valid(s)) s.note.textContent=text;};
  function showReply(s) {
    const d=draft(s);
    s.reply.replaceChildren();
    if(d.parent){
      s.reply.append(element('span','Replying to '+d.author),
        button('Cancel reply',()=>{d.parent=null;showReply(s);s.input.focus();}));
    }
    s.reply.hidden=!d.parent;
  }
  function compose(s) {
    const locked=!s.writable || !!s.busy;
    s.input.disabled=s.submit.disabled=locked;
    if(s.close) s.close.disabled=locked;
    if(!s.writable) note(s,'Discussion closed. Messages are available to read.');
    showReply(s);
  }
  function paint(s){
    if(!valid(s)) return;
    const list=s.modal.querySelector('.topic-message-list');
    const top=list.scrollTop, outer=s.modal.scrollTop;
    const openMenu=s.modal.querySelector('.reaction-menu:not([hidden])')?.previousElementSibling?.dataset.reactionMenu;
    const first=s.rows.seed[0];
    if(s.rows.posts[0])seen(s.id,wire(s.rows.posts[0].id));
    const sorted=rows(s).filter(row=>row!==first).sort((a,b)=>
      a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id));
    const messages=sorted.map(row=>({...row,author:(row.author||'Profile')+' ID:'+row.uid,reactions:[]}));
    list.innerHTML=s.render(messages,uid(),null);
    const desc=s.modal.querySelector('.topic-detail-description');
    s.modal.querySelector('.topic-description-actions')?.remove();
    if(first){
      const actions=element('div','');
      actions.className='topic-description-actions topic-message-actions';
      actions.dataset.msgId=first.id;
      const reply=button('Reply',()=>{});
      reply.className='topic-inline-btn reply-btn';
      reply.dataset.msgId=first.id;
      actions.append(reply);
      if(first.uid!==uid()){
        const wrap=element('div','');
        wrap.className='reaction-wrap';
        const toggle=button('React',()=>{});
        toggle.className='topic-inline-btn react-toggle-btn';
        toggle.dataset.reactionMenu=first.id;
        wrap.append(toggle);
        wrap.insertAdjacentHTML('beforeend',s.menu({id:first.id,reactions:[]},uid()));
        actions.append(wrap);
      }
      desc.after(actions);
    }
    for(const row of rows(s)){
      const card=row===first?s.modal.querySelector('.topic-description-actions'):byId('msg-'+row.id);
      if(!card)continue;
      const controls=row===first?card:card.querySelector('.topic-message-actions');
      if(row.removed) controls.replaceChildren();
      const parent=card.querySelector('.parent-link');
      if(parent) {
        const linked=find(s,row.parentID);
        parent.textContent=linked ? element('span',linked.author||'Profile #'+linked.uid).textContent :
          'Earlier or unavailable message';
      }
      if(row.historical.length){
        const label=row.historical.map(m=>typeof m==='string'?m:m.mark||m.reaction||m.type||'mark').join(', ');
        controls.append(element('small','Imported marks · '+label));
      }
      for(const mark of row.reactions){
        const badge=element('span',mark.type+' '+mark.count);
        badge.className='reaction-bubble';
        badge.title='Sandbox reactions';
        controls.append(badge);
      }
      if(openMenu===row.id && !row.removed && s.writable){
        const menu=controls.querySelector('.reaction-menu');
        if(menu)menu.hidden=false;
      }
      const selected=row.reactions.filter(m=>m.selected);
      for(const b of controls.querySelectorAll('button')){
        const mark=selected.find(m=>m.type===b.dataset.reaction);
        if(b.dataset.reaction){
          b.setAttribute('aria-pressed',String(!!mark));
          b.classList.toggle('pressed',!!mark);
        }
        b.disabled=!s.writable || !!s.busy || !!b.dataset.reaction &&
          (mark ? !mark.canUndo : selected.length>=2);
      }
    }
    s.pagesBar.replaceChildren();
    for(const k of ['seed','posts']) if(s.pages[k]){
      const more=button(k==='seed'?'More imported messages':'Earlier sandbox messages',async()=>{
        more.disabled=true;
        const order=++s.sequence;
        const result=await send('detail',{topicId:s.id,kind:k==='posts'?'latest':'seed',after:s.pages[k]});
        if(!valid(s)||order!==s.sequence)return;
        if(result.refused){more.disabled=false;note(s,'Could not load this page.');return;}
        s.rows[k].push(...result.rows);
        s.pages[k]=result.next;
        s.writable=result.writable;
        paint(s);
      });
      s.pagesBar.append(more);
    }
    list.scrollTop=top;
    s.modal.scrollTop=outer;
    compose(s);
  }
  async function update(s) {
    if(!valid(s)||document.hidden)return;
    const order=++s.sequence;
    // Refresh exactly the visible pages. Keep the composer and scroll containers mounted.
    const get=async k=>{
      const pageRows=[];
      let after, next, version;
      const pages=Math.max(1,Math.ceil(s.rows[k].length/25));
      for(let i=0;i<pages;i++){
        if(!valid(s)||order!==s.sequence||document.hidden)return;
        next=await send('detail',{topicId:s.id,kind:k==='posts'?'latest':'seed',after});
        if(!next.rows){
          if(valid(s)&&order===s.sequence)note(s,'Refresh unavailable. Keep this tab open and try Refresh messages later.');
          return;
        }
        if(!after)version=next.version;
        pageRows.push(...next.rows);
        after=next.next;
        if(!after)break;
      }
      return {pageRows,after,writable:next.writable,version};
    };
    const [seed,posts]=await Promise.all([get('seed'),get('posts')]);
    if(!valid(s)||order!==s.sequence || document.hidden || !seed || !posts)return;
    s.rows.seed=seed.pageRows;
    s.rows.posts=posts.pageRows;
    s.pages.seed=seed.after;
    s.pages.posts=posts.after;
    s.writable=posts.writable;
    s.version=posts.version;
    watch(s.id,s.version);
    note(s,'');
    paint(s);
  }
  async function refresh(){
    if(document.hidden)return;
    if(valid(active))return active.busy ? undefined : update(active);
    return refreshHome();
  }
  function schedule(){
    clearTimeout(pendingRefresh);
    pendingRefresh=setTimeout(refresh,120);
  }
  async function mutate(s,command,fields){
    if(!valid(s)||s.busy||!s.writable)return;
    const d=draft(s);
    const key=JSON.stringify([command,fields]);
    if(!d.attempts.has(key))d.attempts.set(key,crypto.randomUUID());
    watch(null);
    s.busy=true;
    compose(s);
    const response=await send(command,{...fields,topicId:s.id,operationId:d.attempts.get(key)});
    s.busy=false;
    if(!response.refused){
      d.attempts.delete(key);
      if(command==='post'){
        d.text='';d.parent=null;
        if(valid(s))s.input.value='';
      }
    }
    if(valid(s)){
      if(response.refused&&(response.limited||response.interrupted)){
        const instruction=response.limited?
          'Request limit reached. Ask the operator when to try again.':
          'Delivery unconfirmed. Check Refresh messages before you try again.';
        note(s,instruction+(d.text?' Your draft stays in this tab until you leave or your session ends.':''));
        compose(s);
        return;
      }
      note(s,response.refused?'Action refused. Check the discussion and try again.':'');
      compose(s);
      await update(s);
    }
    if(!valid(s) && !document.hidden)await refreshHome();
  }
  function bind(id,modal,render,menu,scores){
    const s=view();
    if(!s||s.id!==id||s.entry.phase!=='chat'||modal.dataset.activeTopicId!==id)return;
    const input=modal.querySelector('.topic-input-row input');
    if(!input||input===s.input)return;
    active=s;
    watch(s.id,s.version);
    if(!drafts.has(id))drafts.set(id,{text:'',parent:null,attempts:new Map()});
    const d=draft(s);
    const submit=modal.querySelector('.topic-send-btn');
    const bar=element('div','');
    bar.className='discussion-tools';
    const reply=element('div',''), noteEl=element('div','');
    reply.className='sandbox-reply';
    noteEl.setAttribute('role','status');
    const pagesBar=element('span','');
    Object.assign(s,{modal,input,submit,render,menu,reply,note:noteEl,pagesBar,sequence:(s.sequence||0)+1});
    for(const m of s.rows.public) scores.byUid[m.user_id]={isr:m.isr_score,r:m.relevance_score,e:m.expertise_score};
    bar.append(button('Refresh messages',()=>update(s)),pagesBar);
    if(visitor().moderator && s.entry.origin==='imported'){
      s.close=button('Close discussion',()=>confirmAction('Close this discussion for everyone?',()=>mutate(s,'closeThread',{})));
      bar.append(s.close);
    }
    modal.querySelector('.topic-message-list').before(bar);
    input.closest('.topic-input-row').before(reply,noteEl);
    input.dataset.chatCompose=submit.dataset.chatCompose='1';
    input.maxLength=2000;
    input.value=d.text;
    input.oninput=()=>{d.text=input.value;};
    input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit.click();}
    };
    submit.onclick=()=>{
      const text=input.value.trim();
      if(text)mutate(s,'post',{text,...(d.parent?{parentID:wire(d.parent)}:{})});
    };
    paint(s);
  }
  document.addEventListener('click',e=>{
    const s=active;
    if(!valid(s)||!s.modal.contains(e.target))return;
    const el=e.target.closest('.reply-btn,.react-toggle-btn,.reaction-choice-btn,.parent-link');
    if(!el){
      s.modal.querySelectorAll('.reaction-menu').forEach(menu=>menu.hidden=true);
      return;
    }
    const id=el.dataset.msgId||el.dataset.reactionMenu||el.dataset.parentId;
    const row=find(s,id);
    e.preventDefault();e.stopImmediatePropagation();
    if(!row){note(s,'Parent unavailable on this page. Load earlier messages.');return;}
    if(el.classList.contains('parent-link')){
      const target=byId('msg-'+id)||s.modal.querySelector('.topic-detail-description');
      target.scrollIntoView({block:'center'});
      return;
    }
    if(!s.writable||s.busy||row.removed)return;
    if(el.classList.contains('reply-btn')){
      const d=draft(s);
      d.parent=id;d.author=row.author||'#'+row.uid;
      showReply(s);
      s.input.focus();
    }else if(el.classList.contains('react-toggle-btn')){
      const menu=el.nextElementSibling;
      s.modal.querySelectorAll('.reaction-menu').forEach(other=>{if(other!==menu)other.hidden=true;});
      menu.hidden=!menu.hidden;
    }else{
      el.closest('.reaction-menu').hidden=true;
      const type=el.dataset.reaction;
      const mark=row.reactions.find(m=>m.type===type);
      mutate(s,'react',{type,messageId:wire(id),add:!mark?.selected});
    }
  },true);
  function dialog(title){
    const box=element('dialog','');
    box.className='sandbox-review';
    box.append(element('h3',title));
    box.addEventListener('keydown',ev=>ev.stopPropagation());
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
    return box;
  }
  function confirmAction(question,fn){
    const box=dialog(question);
    box.append(button('Cancel',()=>box.close()),button('Confirm',()=>{box.close();fn();}));
  }
  function reference(){
    const box=dialog('Local test visitor');
    box.append(element('p',visitor().visitor),element('p','Use this reference to identify your local test session. Only the computer owner can grant moderation access.'),
      button('Done',()=>box.close()));
  }
  function review(){
    if(!visitor().moderator)return;
    const box=dialog('Sandbox moderation');
    function field(name,type,value){
      const label=element('label',name+' ');
      const input=element('input','');
      input.type=type;
      input.value=value;
      label.style.display='block';
      label.append(input);
      box.append(label);
      return input;
    }
    const utc=ms=>new Date(ms).toISOString().slice(0,10);
    const from=field('UTC from','date',utc(Date.now()-6*86400000));
    const to=field('UTC through','date',utc(Date.now()));
    const profile=field('Profile ID','text',uid());
    const visitorRef=visitor().visitor ? field('Visitor reference','text','') : null;
    const account=visitorRef ? null : field('Account ID','text','');
    const name=visitorRef ? null : field('Display name at time of action','text','');
    const kind=element('select','');
    for(const name of ['', 'discussion','task','voting','profile','contribution','issue','correction'])
      kind.add(new Option(name||'All actions',name));
    const kindLabel=element('label','Action type ');
    kindLabel.append(kind);
    box.append(kindLabel);
    const output=element('div','');
    const note=element('p','');
    note.setAttribute('role','status');
    const more=button('More',()=>search(true));
    const filters=()=>({from:from.value,to:to.value,profile:profile.value.trim(),
      visitor:visitorRef?.value.trim().toLowerCase()||'',kind:kind.value,
      ...(account?{account:account.value.trim(),name:name.value.trim()}:{})});
    let next,query;
    async function preview(entry,host){
      host.replaceChildren();
      const detail=await send('previewCorrection',{id:entry.id});
      if(!host.isConnected)return;
      if(detail.refused){host.append(element('p','Preview unavailable.'));return;}
      host.append(element('p',detail.message));
      if(detail.content)host.append(element('p',detail.content));
      if(detail.phase)host.append(element('p','Round phase · '+detail.phase));
      for(const line of detail.dependencies)host.append(element('p',line));
      if(!detail.action)return;
      const why=element('textarea','');
      why.setAttribute('aria-label','Correction reason');
      why.maxLength=500;
      const label=element('label','Correction reason ');
      label.append(why);
      const confirm=button('Confirm correction',async()=>{
        if(!why.value.trim()){
          why.focus();
          return;
        }
        confirm.disabled=true;
        const updated=await send('applyCorrection',{id:entry.id,preview:detail.preview,
          operationId:crypto.randomUUID(),reason:why.value.trim()});
        if(updated.status){
          note.textContent='Correction recorded.';
          host.parentElement.querySelector('[data-correction-status]').textContent=updated.status;
          host.replaceChildren();
          await refresh();
        }else {
          host.replaceChildren(element('p','Nothing changed. Preview the current target again.'));
        }
      });
      host.append(label,confirm);
    }
    async function search(append=false){
      const order=++reviewing;
      if(!append){output.replaceChildren();query=filters();}
      more.hidden=true;
      note.textContent='';
      const result=await send('moderationAudit',{filter:query,...(append?{after:next}:{})});
      if(!box.open||order!==reviewing)return;
      if(result.refused){note.textContent='Search refused. Check dates, filters and moderator access.';return;}
      for(const entry of result.entries){
        const row=element('article','');
        const heading=element('p',[entry.kind,entry.topicId,entry.taskId,entry.group].filter(Boolean).join(' · '));
        const state=element('span',entry.status);
        state.dataset.correctionStatus='1';
        const detail=element('div','');
        row.append(element('small',[entry.timestamp,entry.profileId?'#'+entry.profileId:'',entry.visitor,entry.account,entry.name].filter(Boolean).join(' · ')),
          heading,state,button('Preview correction',()=>preview(entry,detail)),detail);
        output.append(row);
      }
      next=result.next;
      more.hidden=!next;
      if(!output.children.length&&!next)note.textContent='No matching activity.';
    }
    const download=button('Export filtered activity',async()=>{
      download.disabled=true;
      const result=await send('exportAudit',{filter:filters()});
      if(!box.open)return;
      download.disabled=false;
      note.textContent=result.exported?'Redacted export downloaded.':result.tooBroad?
        'Narrow the date range or filters to export.':'Export refused. Check moderator access and filters.';
    });
    more.hidden=true;
    box.append(button('Find activity',()=>search()),download,button('Done',()=>box.close()),note,output,more);
  }
  return {bind,dismiss,refresh:schedule,reference,review};
};
