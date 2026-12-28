'use strict';
(()=>{
  const origin='http://127.0.0.1:5118';
  if(parent===window || location.origin!==origin || location.search ||
    document.body.dataset.mode!=='sandbox-reader' || document.body.dataset.project!=='demo-isr-sandbox') return;
  const body=document.body;
  body.dataset.fixtureReady='true';
  const data={users:{},actions:{},discussions:{},issues:{},microcommunities:{},microcommunity_members:{}};
  /* snapshots */
  const session=storage({tourCompleted:'true'}),preferences=storage({});
  const leave=()=>parent.postMessage({command:'logout'},origin);
  const waiting=new Map();
  const cursors=new Map();
  let redraw, refreshing=0;
  function subscribe(query,fn){
    redraw=async()=>fn(await query.get());
    return query.onSnapshot(fn);
  }
  let serial=0, home, uid, current, selected='grouped';
  const send=(command,fields={})=>new Promise(resolve=>{
    waiting.set(++serial,resolve);
    parent.postMessage({command,...fields,seq:serial},origin);
  });
  // Older renderers mix markup and text. Encode markup delimiters before
  // interpolation. The frame has no cookie, storage, auth or network access.
  function safe(x){
    if(typeof x==='string') return x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      .replaceAll('"','&quot;').replaceAll("'",'&#39;');
    if(Array.isArray(x)) return x.map(safe);
    if(x && typeof x==='object') return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,safe(v)]));
    return x;
  }
  window.addEventListener('message',e=>{
    if(e.source!==parent || e.origin!==origin || !waiting.has(e.data?.seq)) return;
    waiting.get(e.data.seq)(safe(e.data.result));
    waiting.delete(e.data.seq);
  });
  const byId=id=>document.getElementById(id);
  const element=(tag,text)=>{
    const el=document.createElement(tag);
    const tmp=document.createElement('textarea');
    tmp.innerHTML=String(text);
    el.textContent=tmp.value;
    return el;
  };
  function button(text,fn) {
    const b=element('button',text);
    b.type='button';
    b.className='tour-btn tour-btn-secondary';
    b.onclick=fn;
    return b;
  }
  const pct=n=>Number.isFinite(n)?(n*100).toFixed(1)+'%':'—';
  const active=e=>e.phase==='chat' || e.phase==='todo' || e.phase==='approved' || e.eligible;
  function install(entry){
    const {id,title,member:m}=entry;
    const stamp=entry.activity||entry.last_message_timestamp||'';
    if(!cursors.has(id)) cursors.set(id,stamp);
    const shared={...entry,topic:title,participants:[uid],submitter_id:entry.submitter_id||entry.creator_uid||'—',
      isr_scores:{[uid]:entry.weight??m.isr_score},relevance_scores:{[uid]:m.relevance_score},
      ends:entry.origin==='imported' && entry.phase==='chat'?null:entry.ends};
    if(entry.phase==='chat'){
      const counts=JSON.parse(preferences.getItem('chat_read_counts')||'{}');
      shared.message_count=(entry.message_count||0)+(entry.activity?1:0);
      counts[id]=Math.max(0,shared.message_count-(cursors.get(id)===stamp?0:1));
      preferences.setItem('chat_read_counts',JSON.stringify(counts));
    }
    if(entry.origin==='sandbox' && entry.phase==='chat'){
      shared.options_v2=entry.options.map((option,i)=>({...option,id:'choice_'+i,title:option.label,
        author_name:option.author_name||'Not recorded',marks:[]}));
    }
    const voting=entry.phase==='voting';
    if(shared.last_message_text) shared.last_message_text=element('span',shared.last_message_text).textContent;
    data.discussions[id]={...shared,status:voting?'Voting':entry.phase==='chat'?null:'approved'};
    if(entry.origin==='sandbox' && entry.result){
      shared.options=entry.options.map(o=>({...o,author_name:o.author_name||'Not recorded'}));
    }
    if(entry.phase!=='chat') data.issues[id]={...shared,status:voting?'in_process':'tasks',
      winning_option_index:entry.result?.winner??null,votes:entry.selected==null ? {} : {[uid]:entry.selected}};
    data.microcommunities[id]={issue_id:id,microcommunity_id:id,member_count:m.count};
    data.microcommunity_members[id+'_'+uid]={...m,microcommunity_id:id};
  }
  const pending=()=>home.entries.filter(e=>e.eligible && e.selected==null).length;
  function actions(container) {
    const bar=element('div','');
    bar.id='action-sources';
    for(const key of ['grouped','flat']){
      const b=button((key==='grouped'?'Grouped':'Individual')+' ('+home[key].length+')',()=>{
        selected=key;
        bar.remove();
        renderUserActionsList(container.parentNode);
      });
      b.disabled=selected===key;
      bar.append(b);
    }
    container.before(bar);
    return home[selected];
  }
  const info=e=>{
    const box=element('details','');
    box.className='values-text-card';
    const heading=e.origin==='sandbox'?'Sandbox round':'Imported history';
    box.append(element('summary',heading+' · '+e.phase+' · '+e.title));
    const line=t=>box.append(element('p',t));
    line('Source '+e.sourceId+' · '+(e.ends || 'Manual finish')+' · '+(e.members??e.member.count??'—')+' members');
    if(e.location) line(e.location);
    if(e.description) line(e.description);
    if(e.closed) line('Manually closed');
    if(e.origin==='imported' && e.phase==='chat') line('Open until manual closure. The original deadline is preserved.');
    const m=e.member;
    line('Imported membership · R '+(m.relevance_score??'—')+' · E '+(m.expertise_score??'—')+
      ' · C '+(m.contribution_score??'—')+' · ISR '+(m.isr_score??'—'));
    if(e.origin==='sandbox'){
      line('Revision '+e.revision+' · ISR '+e.weight+' · Turnout '+pct(e.turnout)+' · Management support '+pct(e.support));
      line((e.eligible?'Eligible':'Voting closed')+' · Selection '+(e.options[e.selected]?.label??'—'));
      if(e.result) line('Frozen winner · '+e.options[e.result.winner]?.label+' · '+e.result.at);
    } else if(e.selection!=null) line('Archived selection · '+(e.options[e.selection]?.label??e.selection));
    e.options.forEach((opt,i)=>line((i+1)+'. '+opt.label+' · '+(e.scores?.[i]??opt.score??'—')+
      (typeof opt.description==='string'?' · '+opt.description:'')+(opt.budget!=null?' · Cost '+opt.budget:'')+
      (opt.funding_source?' · Funding '+opt.funding_source:'')+
      (opt.resources_needed?.length?' · Resources '+opt.resources_needed.join(', '):'')+
      (Array.isArray(opt.description)?opt.description.map(s=>' · '+s.step+' (#'+s.in_charge_uid+')').join(''):'')));
    e.tasks.forEach(t=>line(t.step+' · #'+t.in_charge_uid+' · '+t.status+' · '+(t.deadline??'—')+' · '+(t.progress??'')+' '+(t.results??'')));
    return box;
  };
  function addHistory(){

    const menu=byId('menu');
    const link=(text,fn)=>{
      const a=element('a',text);
      a.href='#';
      a.onclick=ev=>{ev.preventDefault();menu.classList.remove('menu-open');fn();};
      byId('logout-link').before(a);
    };
    link('Issue history',()=>{
      openSectionModal('actions');
      byId('section-modal-title').textContent='Issue history';
      const panel=byId('section-modal-body');
      panel.replaceChildren();
      const entries=home.entries;
      if(!entries.length) panel.append(element('p','No history for this profile.'));
      for(const entry of entries){
        const item=info(entry);
        item.append(button('View messages and members',async event=>{
          event.target.disabled=true;
          const state=await loadPages(entry,false);
          if(!item.isConnected) return;
          const extra=provenance(state);
          extra.open=true;
          extra.children[1].hidden=true;
          item.append(extra);
          event.target.remove();
        }));
        panel.append(item);
      }
    });
    link('Refresh',()=>refresh());
    if(home.visitor)link('Visitor reference',()=>chat.reference());
    if(home.moderator) link('Moderation',()=>chat.review());
    link('Release profile',()=>parent.postMessage({command:'release'},origin));
  }
  async function open(id,modal){
    const entry=home.entries.find(e=>e.id===id && active(e));
    if(!entry) return false;
    cursors.set(id,entry.activity||entry.last_message_timestamp||'');
    const state=await loadPages(entry,true);
    return current===state && modal.dataset.activeTopicId===id && modal.dataset.topicDetailOpen==='1';
  }
  async function loadPages(entry,original){
    const id=entry.id;
    const state={id,entry,rows:{},pages:{},live:original && entry.phase==='chat'};
    if(original) current=state;
    const ref='discussions/'+id+'/messages';
    if(original) data[ref]={};
    async function page(kind,after){
      const live=original && entry.phase==='chat' && kind==='posts';
      const result=await send('detail',{topicId:id,kind:live?'latest':kind,after});
      if(kind==='posts'&&!after)state.version=result.version;
      if(live)state.writable=result.writable;
      if(original && current!==state) return;
      state.pages[kind]=result.next;
      state.rows[kind]=(state.rows[kind]||[]).concat(result.rows);
      if(!original) return;
      if(kind==='public'){
        for(const m of result.rows){
          data.microcommunity_members[id+'_'+m.user_id]={...m,microcommunity_id:id};
          if(String(m.user_id)!==uid) data.users[m.user_id]={displayName:m.displayName};
        }
      }else{
        for(const row of result.rows){
          if(row.uid!==uid && row.author) data.users[row.uid]={displayName:row.author};
          data[ref][row.id]={...row,marks:[],child:[]};
        }
      }
    }
    state.page=page;
    await Promise.all(['public','seed','posts'].map(k=>page(k)));
    return state;
  }
  function provenance(state) {
    const box=element('details','');
    box.id='reader-provenance';
    const {entry,rows}=state;
    box.append(element('summary',(entry.origin==='sandbox'?'Sandbox':'Imported')+' · '+entry.phase+
      ' · '+(entry.members??entry.member.count??'—')+' members · Details and history'));
    box.append(info(entry));
    // The active thread renders both message sources itself. Do not retain
    // a second, stale copy of a moderated message in the disclosure.
    for(const kind of state.live?['public']:['public','seed','posts']){
      const section=element('details','');
      section.append(element('summary',({public:'Ad-hoc public',seed:'Imported messages',posts:'Sandbox messages'})[kind]));
      for(const row of rows[kind]||[]){
        if(kind==='public'){
          section.append(element('p',row.displayName+' · R '+(row.relevance_score??'—')+' · E '+
            (row.expertise_score??'—')+' · C '+(row.contribution_score??'—')+' · ISR '+(row.isr_score??'—')));
          const change=row.contributionChange;
          if(change) section.append(element('p',
            (change.reviewed ? change.reviewed+' reviewed '+(change.reviewed===1?'task':'tasks') : 'Reviewed Contribution in this public')+
            ' · ISR weight with Contribution zero '+change.before.toFixed(3)+
            ' → published '+change.after.toFixed(3)));
        }else{
          const original=row.historical.map(m=>typeof m==='string'?m:m.mark||m.reaction||m.type).join(', ');
          const overlay=row.reactions.map(m=>m.type+' '+m.count).join(', ');
          section.append(element('p',row.id+' · '+(row.author||'#'+row.uid)+' · '+row.timestamp+
            (row.parentID?' · Reply to '+row.parentID:'')+' · '+row.text+
            (original?' · Original marks '+original:'')+(overlay?' · Sandbox marks '+overlay:'')));
        }
      }
      if(state.pages[kind]) section.append(button('More',async ev=>{
        ev.target.disabled=true;
        await state.page(kind,state.pages[kind]);
        if(!box.isConnected) return;
        const next=provenance(state);
        next.open=true;
        next.children[2+['public','seed','posts'].indexOf(kind)].open=true;
        box.replaceWith(next);
      }));
      box.append(section);
    }
    return box;
  }
  async function start(init){
    home=await send('dashboard');
    uid=String(home.profile.uid);
    session.setItem('userId',uid);
    session.setItem('userName',home.profile.displayName);
    for(const [key,displayName] of Object.entries(home.names)) data.users[key]={displayName};
    data.users[uid]=home.profile;
    data.actions[uid]={records:home.grouped};
    home.entries.filter(active).forEach(install);
    init();
    addHistory();
    for(const label of document.querySelectorAll('.dashboard-section-label')) label.append(' · Example');
    const nav=document.querySelector('.navbar');
    const badge=button('Refresh',()=>refresh());
    badge.id='sandbox-refresh';
    badge.title='Refresh sandbox dashboard';
    badge.style.cssText='margin-left:12px;font-size:11px;color:#546c89;text-align:center';
    if(nav) nav.insertBefore(badge,byId('menu-button').closest('.navbar > *'));
    byId('logout-link').textContent='Sign out';
    byId('menu-button').title='Sandbox · Release profile or sign out';
    const modal=byId('section-modal-body');
    const editor=window.sandboxEdit({modal,home,element,button,send,origin,govern});
    const writes=['.topic-send-btn','.deadline-vote-btn','.voting-vote-btn','.task-status-checkbox',
      '.subtask-status-checkbox','#values-save-btn','#values-edit-btn','#values-explain-btn',
      '#values-ai-send-btn','#section-modal-body input[type=file]','#section-modal-body textarea',
      '#section-modal-body [contenteditable]','.topic-input-row input','.topic-input-row button',
      '.topic-detail-actions-right button:not(.topic-back-btn)','input[name=voting-option]',
      '.topic-detail-actions-left button:not(.topic-back-btn)','.danger-link-btn','.option-reactions-container',
      '#values-ai-input','.topic-message-reply-btn','.topic-message-react-btn',...(home.profile.known==null?['#values-vector-btn']:[])];
    document.addEventListener('click',e=>{
      if(e.target.closest('.microcommunity-btn')){
        e.preventDefault();e.stopImmediatePropagation();
        const box=byId('reader-provenance');
        if(box){box.open=true;box.children[2].open=true;box.scrollIntoView();}
        return;
      }
      if(e.target.closest('[data-chat-compose],[data-decision]'))return;
      if(e.target.closest(writes.join(','))){e.preventDefault();e.stopImmediatePropagation();notice();}
    },true);
    new MutationObserver(()=>{
      editor();
      chat.dismiss();
      tasks.dismiss();
      modal.querySelectorAll(writes.join(',')).forEach(el=>{if(!el.disabled && !el.closest('[data-chat-compose],[data-decision]')) el.disabled=true;});
      if(current && current.rows.public && modal.dataset.activeTopicId===current.id &&
        modal.dataset.topicDetailOpen==='1' && modal.querySelector('.topic-detail-title') && !byId('reader-provenance')){
        modal.prepend(provenance(current));
        govern.decorate(current.entry,modal);
      }
      if(byId('section-modal-title').textContent.trim()==='Values' && !byId('reader-values')){
        const text=element('p',home.profile.known==null?'No stored vector.':
          home.profile.known+' of 145 scores available · Version '+(home.profile.taxonomyVersion??'unspecified'));
        text.id='reader-values';
        if(home.profile.known!=null){
          const details=element('details','');
          details.append(element('summary','Stored item scores'));
          for(const [k,v] of Object.entries(home.profile.values_taxonomy.items)){
            details.append(element('p',k+' · '+(Array.isArray(v)?v.map(x=>x??'—').join(' · '):v??'—')));
          }
          text.append(details);
        }
        modal.prepend(text);
      }
    }).observe(modal,{subtree:true,childList:true,attributes:true,attributeFilter:['data-active-topic-id','data-topic-detail-open']});
    new MutationObserver(()=>{chat.dismiss();tasks.dismiss();}).observe(byId('section-modal-overlay'),{attributes:true,attributeFilter:['class']});
    document.documentElement.hidden=false;
    if(['#profile','#values'].includes(location.hash)){
      const ready=()=>{if(byId('section-profile').querySelector('button'))openSectionModal(location.hash.slice(1));else setTimeout(ready,100);};
      ready();
    }
  }
  async function refreshHome(){
    const run=++refreshing;
    const result=await send('dashboard');
    if(run!==refreshing || !result.profile || result.profile.uid!==home.profile.uid) return;
    if(result.moderator!==home.moderator || result.reviewer!==home.reviewer) {parent.postMessage({command:'reload'},origin);return;}
    home.entries=result.entries;
    data.discussions={};
    data.issues={};
    data.microcommunity_members={};
    data.microcommunities={};
    home.entries.filter(active).forEach(install);
    await redraw?.();
  }
  const chat=window.sandboxDiscussion({watch:(topicId,version)=>parent.postMessage({command:'watch',topicId,version},origin),send,element,button,byId,refreshHome,
    visitor:()=>home,view:()=>current,uid:()=>uid,seen:(id,stamp)=>cursors.set(id,stamp)});
  const govern=window.sandboxGovernance({byId,send,button,element,refreshHome,view:()=>current,
    home:()=>home,chat,watch:(topicId,version)=>parent.postMessage({command:'watch',topicId,version},origin)});
  window.addEventListener('message',e=>{
    if(e.origin===origin && e.source===parent && e.data?.event==='refresh' && home) refresh();
  });
  const contribution=window.sandboxContribution({send,button,element,govern});
  const tasks=window.sandboxTasks({byId,send,button,element,view:()=>current,uid:()=>uid,govern,refreshHome,summary:info,contribution,moderator:()=>home.reviewer,
    watch:(topicId,version)=>parent.postMessage({command:'watch',topicId,version},origin)});
  function refresh(){if(!tasks.refresh())govern.refresh();}
  const issues=window.sandboxIssues({byId,send,button,element,govern});
  window.stage={issues,tasks,govern,chat,subscribe,reader:{firestore,functions:block},session,preferences,leave,block,open,start,pending,actions,
    members:()=>current?.entry.members??current?.entry.member.count??'—'};
})();
