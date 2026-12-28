'use strict';
window.sandboxIssues=({byId,send,button,element,govern})=>{
  function open(render,back){
    const modal=byId('section-modal-body');
    const source=modal.innerHTML;
    modal.innerHTML=render();
    modal.__sourceViewHtml=source;
    modal.__restoreView=back;
    const card=modal.querySelector('.topic-detail-card')||modal.firstElementChild;
    card.dataset.decision='1';
    const get=s=>card.querySelector(s);
    const title=get('.topic-new-title-input'),description=get('.topic-form-textarea');
    const check=get('#create-check-btn'),create=get('#create-submit-btn');
    const place=element('select','');
    for(const city of ['Bilim','Andim'])place.add(new Option(city,city));
    const context=description.cloneNode(false);
    context.placeholder='Who is affected? Where does this occur?';
    const grid=description.closest('.topic-form-grid');
    function addField(caption,id,control){
      const field=element('div','');
      field.className='topic-form-field';
      const label=element('label',caption);
      control.id=id;
      label.htmlFor=id;
      field.append(label,control);
      grid.append(field);
    }
    addField('Fictional city','sandbox-issue-city',place);
    addField('Additional context','sandbox-issue-context',context);
    const status=element('p','MR1 preview with offline test context and vectors.');
    status.setAttribute('role','status');
    const panel=get('#similar-issues-panel');
    panel.hidden=false;
    panel.before(status);
    const actions=get('.topic-detail-actions-left');
    actions.append(button('Find existing issues',()=>search(title.value.trim())),
      button('Create follow-up',()=>govern.follow()));
    get('.topic-back-btn').onclick=()=>back();
    for(const key of ['geo','deadline'])get('#create-meta-'+key).hidden=true;
    const list=get('#create-members-list');
    const relevanceWeights=get('#create-tiny-relevance'),isrWeights=get('#create-tiny-isr');
    const legend=weights=>Object.entries(weights).map(([key,value])=>key+Math.round(value*100)).join(' ');
    const memberBlock=get('#create-results-members-block');
    memberBlock.firstElementChild.textContent='Public preview';
    const input=()=>({title:title.value.trim(),description:description.value.trim(),context:context.value.trim(),city:place.value});
    let checked,serial=0,review;
    function invalidate(){
      serial++;
      check.disabled=false;
      create.disabled=true;
      checked=null;
      memberBlock.style.display='none';
      panel.replaceChildren();
      relevanceWeights.textContent=isrWeights.textContent='';
      get('#create-val-microcommunity').textContent='0 members';
    }
    function row(brief){
      const line=element('p',brief.title+(brief.city?' · '+brief.city:''));
      if(brief.isMember&&['chat','voting','approved'].includes(brief.phase))
        line.append(button('Open',()=>govern.show(brief.id)));
      if(brief.mayJoin)line.append(button('Join',async ev=>{
        const b=ev.target;
        b.disabled=true;
        const response=brief.mr1 ? await send('joinMr1',{topicId:brief.id})
          : await send('joinIndependent',{topicId:brief.id,operationId:crypto.randomUUID()});
        if(response.topicId||response.issue_id)return govern.show(response.topicId||response.issue_id);
        status.textContent='Could not join. Check whether the discussion and adoption are still open.';
      }));
      return line;
    }
    async function search(term,preserve=false){
      if(!preserve)invalidate();
      const order=serial;
      const result=await send('findIndependent',{term});
      if(order!==serial||!card.isConnected)return;
      if(!preserve)panel.replaceChildren();
      panel.append(element('h4','Independent issues'));
      if(!result.rows?.length)panel.append(element('p','No matching independent discussions available.'));
      else for(const brief of result.rows)panel.append(row(brief));
    }
    for(const control of [title,description,context,place])control.addEventListener('input',invalidate);
    check.onclick=async()=>{
      invalidate();
      if(!input().title||!input().description){status.textContent='Enter a title and description.';return;}
      const order=serial;
      check.disabled=true;
      status.textContent='Checking the sandbox public…';
      const request=input();
      const result=await send('checkMr1',request);
      if(order!==serial||!card.isConnected)return;
      check.disabled=false;
      if(result.refused){status.textContent='Check failed. Verify your adoption and try again.';return;}
      if(result.unavailable){status.textContent=result.unavailable;return;}
      if(result.related.length){
        panel.append(element('h4','Related titles'));
        result.related.forEach(brief=>panel.append(row(brief)));
      }
      if(result.duplicate){
        status.textContent='An issue already uses this title. Look for the existing discussion.';
        await search(request.title,true);
        return;
      }
      review=element('input','');
      review.type='checkbox';
      review.checked=!result.related.length;
      if(result.related.length){
        const label=element('label','I reviewed the related titles and this issue is distinct.');
        label.prepend(review);
        panel.append(label);
      }
      status.textContent='Offline MR1 · '+result.eligibleCount+' screened · '+result.cohortCounts.direct+' directly affected · '+result.cohortCounts.relative+' relatives'+(result.contribution?' · Reviewed Contribution included':' · Contribution 0 (no reviewed history)');
      relevanceWeights.textContent=legend(result.scoring.relevance);
      isrWeights.textContent=legend(result.scoring.aggregation);
      checked=result.draftId;
      list.replaceChildren(...result.rows.map(r=>element('p',r.name+' · '+(r.cohort==='A'?'Direct':'Relative')+' · R '+r.R.toFixed(2)+' · ISR '+r.weight.toFixed(2))));
      memberBlock.style.display='block';
      get('#create-val-microcommunity').textContent=result.memberCount+' members';
      create.disabled=!review.checked;
      review.onchange=()=>{create.disabled=!review.checked;};
    };
    create.onclick=async()=>{
      if(!checked||!review.checked)return;
      create.disabled=true;
      const request=input();
      const result=await send('createMr1',{...request,draftId:checked,reviewed:review.checked});
      if(result.topicId){
        if(result.isMember)return govern.show(result.topicId);
        await search(request.title);
        status.textContent='Issue created. Your profile was outside the initial public. You can join explicitly.';
        return;
      }
      status.textContent=result.unavailable||'Create refused. Check again to refresh the draft and duplicate check.';
    };
  }
  return {open};
};
