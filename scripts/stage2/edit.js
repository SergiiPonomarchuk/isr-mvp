'use strict';
window.sandboxEdit=({modal,home,element,button,send,origin,govern})=>{
  const schema=/*fields*/{};
  const p=home.profile,meta=p.edit;
  const text=govern.text;
  const q=selector=>modal.querySelector(selector);
  async function submit(group,values,control){
    control.disabled=true;
    const result=await send('saveProfile',{group,values,operationId:crypto.randomUUID(),
      source:meta.source,revision:meta.revision});
    if(result.saved)parent.postMessage({command:'edited',group},origin);
    else{
      control.disabled=false;
      govern.notice('Save refused. Check your entries or reload to see the latest version.');
    }
  }
  function restore(group,where){
    if(!meta.groups.includes(group))return;
    const reset=button('Restore imported '+group,async()=>{
      if(await govern.confirm('Restore imported data?','Replace edits in this section only.'))submit(group,null,reset);
    });
    where.append(reset);
  }
  function change(group){
    const box=element('dialog','');
    box.className='sandbox-review';
    box.dataset.decision='1';
    box.append(element('h3','Edit '+group));
    box.append(element('p','Sandbox profile only. Identity, connections, map coordinates and voting weights stay unchanged.'));
    const getters={};
    function field(container,key,value){
      const label=element('label',key.replace(/([A-Z])/g,' $1')+' ');
      label.style.display='block';
      const input=element('input','');
      input.name=key;
      input.value=text(value);
      input.maxLength=200;
      label.append(input);
      container.append(label);
      return ()=>input.value.trim();
    }
    for(const [key,cols] of Object.entries(schema[group])){
      if(!cols){getters[key]=field(box,key,p[key]);continue;}
      const section=element('section','');
      const rows=new Map();
      function add(item){
        const row=element('article','');
        if(cols.length){
          const fields=cols.map(k=>[k,field(row,k,item?.[k])]);
          rows.set(row,()=>Object.fromEntries(fields.map(([k,get])=>[k,get()])));
        }else rows.set(row,field(row,'feature',item));
        row.append(button('Remove',()=>{rows.delete(row);row.remove();}));
        section.append(row);
      }
      for(const item of p[key]||[])add(item);
      getters[key]=()=>Array.from(rows.values(),fn=>fn());
      box.append(section,button('Add '+key,()=>add()));
    }
    const save=button('Save',()=>submit(group,Object.fromEntries(Object.entries(getters).map(([k,get])=>[k,get()])),save));
    box.append(save,button('Cancel',()=>box.close()));
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
  }
  return ()=>{
    const edit=q('#values-edit-btn');
    if(edit&&!edit.dataset.decision){
      const area=q('#values-textarea'),save=q('#values-save-btn'),cancel=q('#values-cancel-btn');
      for(const el of [area,edit,save,cancel]){el.dataset.decision='1';el.disabled=false;}
      const toggle=editing=>{
        q('#values-edit-mode').hidden=!editing;
        q('#values-view-mode').hidden=editing;
        area.value=text(p.values_description);
        if(editing)area.focus();
      };
      for(const [el,fn] of [[edit,()=>toggle(true)],[cancel,()=>toggle(false)],
        [save,()=>submit('values',{values_description:area.value},save)]]){
        el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();fn();},true);
      }
      area.maxLength=30000;
      q('#values-text-display').textContent=text(p.values_description)||'No stored Values description.';
      q('#values-text-display').style.whiteSpace='pre-wrap';
      const note=element('p','Sandbox revision '+meta.revision+' · '+(meta.changed?
        'Imported vector only. It predates this text.':'No automatic vectorization.')+
        (meta.ordered?'':' · Vector layout unavailable'));
      if(meta.changed){
        const original=element('details','');
        original.append(element('summary','Imported description'),element('p',meta.original||'No original description.'));
        note.append(original);
      }
      restore('values',note);
      q('#values-view-mode').prepend(note);
      q('#values-edit-mode #values-vector-btn')?.remove();
      if(!meta.ordered)q('#values-vector-btn')?.remove();
      if(meta.stale)edit.disabled=true;
    }
    const changes=[...modal.querySelectorAll('p > button')].filter(b=>b.textContent==='Change');
    if(changes.length!==5||changes[0].dataset.decision)return;
    changes.forEach((b,i)=>{
      const group=Object.keys(schema)[i];
      b.dataset.decision='1';
      b.disabled=meta.stale;
      b.onclick=()=>change(group);
      restore(group,b.parentElement);
    });
    for(const b of modal.querySelectorAll('button'))if(b.textContent==='Explain with AI')b.disabled=true;
    modal.prepend(element('p',meta.stale?'Source changed. Edits are held.':
      'Sandbox revision '+meta.revision+' · Edits affect this profile view only.'));
  };
};
