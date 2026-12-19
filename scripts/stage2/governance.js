'use strict';
// Keep the prototype's modal, navigation and option form. The frame has
// no credentials. The parent attaches the lease to each allowed command.
window.sandboxGovernance=({byId,send,button,element,refreshHome,view,home,chat,watch})=>{
  const body=()=>byId('section-modal-body');
  const entry=id=>home().entries.find(e=>e.origin==='sandbox' && e.id===id);
  const text=value=>element('span',value??'').textContent;
  const pct=x=>(100*x).toFixed(1)+'%';
  const args=e=>({topicId:e.id,revision:e.revision,operationId:crypto.randomUUID()});
  const visible=s=>s && view()===s && byId('section-modal-overlay').classList.contains('active') &&
    body().dataset.topicDetailOpen==='1' && body().dataset.activeTopicId===s.id;
  let open, draft, busy=false;
  function notice(message){
    const target=document.querySelector('dialog[open]') ||
      (!byId('proposal-modal-overlay').hidden?byId('proposal-modal-body'):body());
    byId('decision-note')?.remove();
    const p=element('p',message);
    p.id='decision-note';
    p.setAttribute('role','alert');
    target.prepend(p);
    p.scrollIntoView({block:'nearest'});
  }
  function dialog(title){
    const d=element('dialog','');
    d.className='sandbox-review decision-dialog';
    d.append(element('h3',title));
    document.body.append(d);
    d.onclose=()=>d.remove();
    return d;
  }
  function confirm(title,line){
    return new Promise(resolve=>{
      const d=dialog(title);
      d.append(element('p',line),button('Cancel',()=>d.close()),button('Confirm',()=>d.close('yes')));
      d.addEventListener('close',()=>resolve(d.returnValue==='yes'));
      d.showModal();
    });
  }
  async function show(id,previous){
    await refreshHome();
    if(previous && !visible(previous))return;
    const e=entry(id);
    if(!e || !['chat','voting','approved'].includes(e.phase)){
      openSectionModal('chat');
      notice('This round has closed. See Issue history for the final record.');
      return;
    }
    const section=e.phase==='approved'?'tasks':e.phase;
    openSectionModal(section);
    await open(section,id,body().innerHTML,byId('section-modal-title').textContent);
  }
  async function submit(command,data,control,done,previous=view()){
    if(busy)return;
    busy=true;
    control.disabled=true;
    try{
      let result=await send(command,data);
      if(result.confirm){
        const start=result.confirm==='start_voting';
        if(!await confirm(start?'Start voting?':'Finish voting?',pct(result.share)+
          ' of ISR supports this change. '+(start?'This closes proposals and opens voting.':
          'This freezes the winning option and closes voting.')))return;
        result=await send(command,{...data,confirm:true});
      }
      if(result.refused || !result.topicId){
        notice('Change refused. Check for a duplicate option or refresh to review the latest round.');
        return;
      }
      done?.();
      await show(result.topicId,previous);
    }finally{
      busy=false;
      control.disabled=false;
    }
  }
  function follow(source){
    const topics=home().entries.filter(e=>e.origin==='imported').sort((a,b)=>a.title.localeCompare(b.title));
    if(!topics.length)return notice('You need an existing public to start a follow-up.');
    const d=dialog('Create follow-up');
    d.append(element('p','The new discussion keeps the selected public and its ISR weights. Its history stays separate.'));
    const form=element('form','');
    function field(label,id,tag,max){
      const box=element('label',label);
      const input=element(tag,'');
      input.id='follow-'+id;
      input.required=true;
      if(max)input.maxLength=max;
      box.append(input);
      form.append(box);
      return input;
    }
    const list=field('Existing public','source','select');
    for(const e of topics)list.add(new Option(text(e.title)+' (#'+e.id+')',e.id));
    if(source)list.value=source;
    const title=field('Issue title','title','input',200);
    const description=field('Description','description','textarea',4000);
    const place=field('City','city','select');
    for(const name of ['Bilim','Andim'])place.add(new Option(name,name));
    const create=element('button','Create discussion');
    create.className='tour-btn tour-btn-primary';
    const operationId=crypto.randomUUID();
    create.type='button';
    create.onclick=()=>{
      if(!form.reportValidity())return;
      if(!title.value.trim() || !description.value.trim())return notice('Enter a title and description.');
      submit('createFollowUp',{topicId:list.value,operationId,title:title.value.trim(),
        description:description.value.trim(),location:place.value,options:[]},create,()=>d.close(),null);
    };
    form.append(button('Cancel',()=>d.close()),create);
    d.append(form);
    d.showModal();
  }
  async function participants(id){
    const s=view();
    if(!visible(s) || s.id!==id)return;
    if(s.entry.origin==='imported')return follow(id);
    if(s.entry.phase!=='chat')return;
    while(visible(s) && s.pages.public)await s.page('public',s.pages.public);
    if(!visible(s))return;
    const ids=new Set();
    for(const m of s.rows.public.filter(m=>m.assignable)){
      const key=String(m.user_id);
      ids.add(key);
      window.userCache[key]=m.displayName;
    }
    if(!ids.size)return notice('There are no eligible step leaders.');
    draft=s;
    return Array.from(ids);
  }
  function propose(id,option,steps,control){
    if(!visible(draft)||draft.id!==id)return notice('This round changed. Reopen the proposal form.');
    if(steps.length>20)return notice('Use up to 20 steps.');
    const proposal={title:option.title,cost:option.budget,funding_source:option.funding_source,
      resources:option.resources_needed,steps:steps.map(({step,in_charge_uid})=>({step,in_charge_uid}))};
    return submit('propose',{...args(draft.entry),proposal},control,()=>{
      byId('proposal-modal-overlay').hidden=true;
      draft=null;
    });
  }
  function ballot(id,modal,control){
    const s=view();
    if(!control || s?.id!==id || s.entry.origin!=='sandbox')return;
    const e=s.entry;
    const enabled=e.eligible && e.canVote;
    control.dataset.decision='1';
    if(!enabled)control.disabled=true;
    for(const radio of modal.querySelectorAll('input[name=voting-option]')){
      radio.dataset.decision='1';
      radio.disabled=!enabled;
    }
    control.onclick=async()=>{
      const radio=modal.querySelector('input[name=voting-option]:checked');
      if(!enabled||!radio||!visible(s))return;
      const choice=Number(radio.value);
      if(choice===e.selected || !e.options[choice])return;
      if(await confirm(e.selected==null?'Cast vote?':'Change vote?',e.options[choice].label) && visible(s))
        await submit('ballot',{...args(e),choice},control);
    };
  }
  function decorate(e,modal){
    if(e.origin==='imported'){
      const propose=modal.querySelector('#propose-option-btn');
      if(propose)propose.textContent='Create follow-up';
      return;
    }
    for(const toggle of modal.querySelectorAll('.voting-discussion-toggle-btn,.tasks-discussion-toggle-btn,.tasks-options-toggle-btn')){
      toggle.dataset.decision='1';
      toggle.disabled=false;
    }
    const deadline=modal.querySelector('[data-meta="Deadline"] .topic-detail-meta-value');
    if(deadline && !e.ends)deadline.textContent=e.result?'Closed':'Manual finish';
    const panel=element('section','');
    panel.id='decision-panel';
    panel.dataset.decision='1';
    const line=t=>panel.append(element('p',t));
    if(e.result){
      panel.append(element('strong','Frozen winner · '+e.options[e.result.winner].label));
      line('ISR turnout '+pct(e.result.share)+' · Closed '+new Date(e.result.at).toLocaleString());
      if(!e.tasks.length)line('No tasks created. Proposed steps are in Details and history.');
    }else{
      const start=e.phase==='chat';
      const action=start?'start voting':'finish voting';
      panel.append(element('strong','Support to '+action+' · '+pct(e.support)+' · 30% required'));
      line((e.location?e.location+' · ':'')+'Your ISR '+pct(e.weight/e.pool)+(start?'':' · ISR turnout '+pct(e.turnout)));
      const vote=button(e.supporting?'Withdraw support':'Support to '+action,()=>
        submit('support',{...args(e),confirm:false},vote));
      vote.id='round-support';
      vote.disabled=!e.canSupport || (!!e.blocked && !e.supporting);
      panel.append(vote);
      if(!e.canSupport)line('A previous visitor holds this profile’s support decision.');
      else if(e.blocked)line(e.blocked);
      if(!start){
        if(!e.canVote)line('The vote from a previous visitor is locked.');
        if(e.selected!=null)line('Your profile’s vote · '+e.options[e.selected].label);
        watch(e.id,view().version);
      }
    }
    byId('reader-provenance').after(panel);
  }
  function deadline(id){
    const panel=byId('decision-panel');
    if(panel)panel.scrollIntoView({block:'center'});
    else if(view()?.id===id && view().entry.origin==='imported')notice('Imported history is preserved. Only a moderator can close an imported discussion.');
  }
  async function refresh(){
    const s=view();
    if(busy)return;
    if(!visible(s)||s.entry.origin!=='sandbox'||s.entry.result)return chat.refresh();
    const result=await send('round',{topicId:s.id});
    if(!visible(s)||busy)return;
    if(result.refused)return notice('Round unavailable. Refresh the dashboard.');
    if(result.revision!==s.entry.revision || result.phase!==s.entry.phase)return show(s.id,s);
    if(s.live)return chat.refresh();
    const page=await send('detail',{topicId:s.id,kind:'posts'});
    if(visible(s))watch(s.id,page.version);
  }
  // ISROptions escapes its own arguments. Undo the frame transport encoding once.
  const details=o=>ISROptions.optionDetailsHtml({...o,budget:text(o.budget),
    funding_source:text(o.funding_source),resources_needed:(o.resources_needed||[]).map(text)});
  return {text,notice,follow,participants,propose,ballot,decorate,refresh,deadline,details,setOpen:fn=>open=fn};
};
