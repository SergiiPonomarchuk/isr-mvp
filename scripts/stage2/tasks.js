'use strict';
// The original renderer uses indexes. Only send stable IDs and the revision
// from the specific board that rendered the control.
window.sandboxTasks=({byId,send,button,element,view,uid,govern,refreshHome,watch,summary,contribution,moderator})=>{
  let current;
  const live=s=>s && s===current && s.state===view() && s.list.isConnected &&
    byId('section-modal-overlay').classList.contains('active');
  function dismiss(){
    if(!current||live(current))return;
    current=null;
    watch(null);
  }
  function refresh(){
    if(!live(current))return false;
    load(current);
    return true;
  }
  function bind(id,modal,topic,render,parseDate){
    const state=view(),list=modal.querySelector('.task-items-list');
    if(!list || state?.id!==id)return;
    if(state.entry.origin!=='sandbox'||state.entry.phase!=='approved'){
      list.querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=true);
      list.querySelectorAll('.task-name-btn').forEach((b,i)=>{
        b.disabled=false;
        b.onclick=()=>toggle('task-comments-section-'+i);
      });
      list.querySelectorAll('.task-results-btn,.subtask-results-btn').forEach(b=>{
        const sub=b.dataset.subtaskIdx;
        b.disabled=false;
        b.onclick=()=>toggle(sub==null?'task-results-section-'+b.dataset.taskIdx:
          'subtask-results-section-'+b.dataset.taskIdx+'-'+sub);
      });
      return;
    }
    const bar=element('section','');
    bar.className='task-tools';
    bar.dataset.decision='1';
    list.dataset.decision='1';
    list.replaceChildren();
    const status=element('p','Loading tasks…');
    status.setAttribute('role','status');
    const s=current={id,state,list,bar,status,topic,render,parseDate,order:0};
    bar.append(status,button('Refresh tasks',async()=>{
      if(!s.dirty || await govern.confirm('Refresh tasks?','Discard unsaved task edits?'))load(s,true);
    }));
    list.before(bar);
    load(s);
  }
  function toggle(id,style='block'){
    const el=byId(id);
    if(el)el.style.display=el.style.display==='none'?style:'none';
  }
  function draft(s,box){
    box.addEventListener('input',()=>{s.dirty=true;});
  }
  async function load(s,force=false,expand){
    if(!live(s)||s.busy || s.committing && !force)return;
    const order=++s.order;
    const board=await send('todo',{topicId:s.id});
    if(!live(s)||order!==s.order||s.busy)return;
    if(board.refused){s.status.textContent='Board unavailable. Refresh to check access.';return;}
    watch(s.id,board.version);
    const signature=JSON.stringify(board.tasks.map(t=>[t.id,t.revision]));
    if(!force && signature===s.signature)return;
    if(!force && s.dirty){
      s.status.textContent='Tasks changed. Keep your draft or refresh to see the latest board.';
      return;
    }
    s.signature=signature;
    s.dirty=false;
    s.board=board;
    draw(s);
    if(expand)expand();
  }
  async function change(s,command,task,fields={},expand){
    if(!live(s)||s.busy)return;
    const request={...fields,topicId:s.id,...(task?{taskId:task.id,revision:task.revision}:{})};
    const key=JSON.stringify([command,request]);
    if(s.pending?.key!==key)s.pending={key,id:crypto.randomUUID()};
    s.busy=true;
    s.list.inert=s.bar.inert=true;
    const result=await send(command,{...request,operationId:s.pending.id});
    s.busy=false;
    if(!live(s))return;
    s.list.inert=s.bar.inert=false;
    if(!result.taskId){
      s.status.textContent='Change not saved. Check the dates, assignment and task status or refresh tasks.';
      s.status.scrollIntoView({block:'nearest'});
      return;
    }
    s.pending=null;
    // Our own notification can arrive after the write response. It must
    // not supersede the committed redraw or treat the saved form as dirty.
    s.committing=true;
    s.dirty=false;
    try{await load(s,true,expand);}finally{s.committing=false;}
    if(live(s))refreshHome();
  }
  function select(s,selected){
    const field=element('select','');
    field.setAttribute('aria-label','Responsible member');
    for(const m of s.board.members)field.add(new Option(govern.text(m.name)+' (#'+m.id+')',m.id));
    field.value=selected;
    return field;
  }
  function input(kind,label,max){
    const field=element('input','');
    field.type=kind;
    field.setAttribute('aria-label',label);
    field.placeholder=label;
    if(max)field.maxLength=max;
    return field;
  }
  function manual(s){
    const form=element('details','');
    form.className='manual-task';
    const step=input('text','Task description',500),date=input('date','Due date');
    const who=select(s,uid());
    form.append(element('summary','Add task'),step,who,date,button('Create task',()=>{
      if(!step.value.trim()||!date.reportValidity()){step.focus();return;}
      change(s,'addTask',null,{step:step.value.trim(),assignee:who.value,deadline:date.value||null});
    }));
    draft(s,form);
    s.bar.append(form);
  }
  function draw(s){
    const {board,list}=s;
    s.bar.querySelector('.manual-task')?.remove();
    if(board.manual)manual(s);
    const done=board.tasks.filter(t=>t.status==='done').length;
    const active=board.tasks.filter(t=>t.status!=='canceled').length;
    s.status.textContent=done+' of '+active+' tasks complete'+
      (active<board.tasks.length?' · '+(board.tasks.length-active)+' canceled':'');
    // These particular fields pass through the prototype's own escapeHtml.
    const decode=t=>({...t,step:govern.text(t.step),results:govern.text(t.results),
      comments:t.comments.map(c=>({...c,text:govern.text(c.text),timestamp:new Date(c.timestamp).toLocaleString()}))});
    s.state.entry.tasks=board.tasks;
    const history=byId('reader-provenance')?.children[1];
    if(history){
      const updated=summary(s.state.entry);
      updated.open=history.open;
      history.replaceWith(updated);
    }
    const tasks=board.tasks.map(t=>({...decode(t),subtasks:t.subtasks.map(decode)}));
    const template=document.createElement('template');
    template.innerHTML=s.render({...s.topic,tasks});
    list.replaceChildren(...template.content.querySelector('.task-items-list').children);
    [...list.querySelectorAll('.task-item-card')].forEach((card,i)=>bindCard(s,card,board.tasks[i],i));
  }
  function bindCard(s,card,t,i){
    card.dataset.taskId=t.id;
    card.dataset.revision=t.revision;
    const mine=t.in_charge_uid===uid();
    card.querySelectorAll('.task-status-checkbox,.subtask-status-checkbox').forEach(box=>{
      box.setAttribute('aria-label',(box.checked?'Reopen ':'Complete ')+
        (box.classList.contains('task-status-checkbox')?'task':'subtask'));
    });
    const done=t.status==='done', canceled=t.status==='canceled';
    const row=element('div','');
    row.className='task-progress';
    row.append(element('strong',canceled?'Canceled':done?'Completed · '+new Date(t.completedAt).toLocaleString():
      t.progress+'% complete'));
    card.firstElementChild.after(row);
    if(done && moderator())row.append(button('Review Contribution',()=>contribution.review(s.id,t.id)));
    const progress=input('number','Progress percentage');
    progress.min=0;progress.max=99;progress.required=true;progress.value=t.progress;
    const result=input('text','Progress note',2000);
    result.value=govern.text(t.results);
    if(mine && !done && !canceled){
      const who=select(s,t.in_charge_uid);
      row.append(progress,result,button('Save progress',()=>{
        if(progress.reportValidity())change(s,'progressTask',t,{progress:progress.valueAsNumber,results:result.value});
      }),who,button('Transfer',async()=>{
        if(who.value===uid()){who.focus();return;}
        const assignee=who.value;
        if(await govern.confirm('Transfer responsibility?',who.selectedOptions[0].textContent))
          change(s,'assignTask',t,{assignee});
      }));
    }else if(!done && t.results)row.append(element('span',t.results));
    const taskBox=card.querySelector('.task-status-checkbox');
    function check(box,checked,fn){
      if(!box)return;
      box.onchange=()=>{box.checked=checked;fn();};
    }
    check(taskBox,done,()=>done?change(s,'reopenTask',t):change(s,'completeTask',t,{results:result.value}));
    const edit=(action,fields={},expand)=>change(s,'editTask',t,{change:{action,...fields}},expand);
    const on=(el,selector,fn)=>{
      const b=el.querySelector(selector);
      if(b)b.onclick=fn;
    };
    draft(s,card);
    on(card,'.task-name-btn',()=>toggle('task-comments-section-'+i));
    on(card,'.task-breakdown-toggle-btn',()=>toggle('task-breakdown-form-'+i,'flex'));
    on(card,'.task-restore-btn',()=>edit('restore'));
    on(card,'.task-cancel-btn',async()=>{
      if(await govern.confirm('Cancel task?','Keep its notes and subtasks for restoration.'))edit('cancel');
    });
    const subSelect=card.querySelector('.task-new-subtask-responsible');
    subSelect.replaceWith(select(s,uid()));
    const assignee=card.querySelector('.task-breakdown-form select');
    assignee.className='task-new-subtask-responsible';
    on(card,'.task-add-subtask-btn',()=>{
      const step=card.querySelector('.task-new-subtask-input').value.trim();
      const deadline=s.parseDate(card.querySelector('.task-new-subtask-deadline').value.trim())||null;
      if(step)edit('addSubtask',{step,deadline,assignee:assignee.value});
    });
    function bindItem(el,item,j){
      const sub=j!=null;
      const prefix=sub?'subtask':'task';
      const suffix=i+(sub?'-'+j:'');
      const subtaskId=sub?item.id:null;
      const section=prefix+'-comments-section-'+suffix;
      const expand=()=>{if(byId(section))byId(section).style.display='block';};
      const form=prefix+'-comment-form-'+suffix;
      on(el,'.'+prefix+'-comment-input-toggle-btn',()=>{
        const closed=byId(section).style.display==='none';
        expand();
        if(closed)byId(form).style.display='flex';
        else toggle(form,'flex');
      });
      on(el,'.'+prefix+'-add-comment-btn',()=>{
        const text=el.querySelector('.'+prefix+'-new-comment-input').value.trim();
        if(text)edit('comment',{subtaskId,parentId:null,text},expand);
      });
      const results=prefix+'-results-section-'+suffix;
      on(el,'.'+prefix+'-results-btn',()=>toggle(results));
      const editor=el.querySelector('.'+prefix+'-results-form');
      if(editor && (item.in_charge_uid!==uid()||canceled))editor.remove();
      on(el,'.'+prefix+'-save-results-btn',()=>edit('results',{subtaskId,
        results:el.querySelector('.'+prefix+'-results-input').value},()=>toggle(results)));
      for(const c of item.comments){
        const comment=byId('task-comment-'+c.id);
        on(comment,'.task-comment-reply-toggle-btn',()=>toggle('reply-form-'+c.id,'flex'));
        on(comment,'.task-submit-reply-btn',()=>{
          const text=comment.querySelector('.task-reply-input').value.trim();
          if(text)edit('comment',{subtaskId,parentId:c.id,text},expand);
        });
      }
    }
    bindItem(card,t);
    const children=[...card.querySelectorAll('.subtask-card-item')];
    children.forEach((el,j)=>{
      const item=t.subtasks[j],subtaskId=item.id;
      el.dataset.subtaskId=subtaskId;
      check(el.querySelector('.subtask-status-checkbox'),item.status==='done',()=>
        edit(item.status==='done'?'reopenSubtask':'completeSubtask',{subtaskId}));
      on(el,'.subtask-remove-btn',async()=>{
        if(await govern.confirm('Remove subtask?',item.step))edit('removeSubtask',{subtaskId});
      });
      bindItem(el,item,j);
    });
    card.querySelectorAll('.reaction-wrap').forEach(wrap=>{
      const menu=wrap.querySelector('.reaction-menu');
      on(wrap,'.react-toggle-btn',()=>{menu.hidden=!menu.hidden;});
      for(const b of wrap.querySelectorAll('.reaction-choice-btn')){
        b.onclick=()=>{
          const subtaskId=b.closest('.subtask-card-item')?.dataset.subtaskId||null;
          const commentId=b.closest('.task-comment-card')?.id.slice('task-comment-'.length)||null;
          const type=b.dataset.reaction;
          const section=b.closest('.task-comments-section,.subtask-comments-section')?.id;
          edit('reaction',{subtaskId,commentId,type,add:!b.classList.contains('pressed')},()=>{
            if(section && byId(section))byId(section).style.display='block';
          });
        };
      }
    });
    card.onkeydown=e=>{
      if(e.key==='Enter'&&e.target.matches('.task-new-subtask-input,.task-new-comment-input,.subtask-new-comment-input,.task-reply-input')){
        e.preventDefault();
        e.target.parentElement.querySelector('button')?.click();
      }
    };
  }
  return {bind,refresh,dismiss};
};
