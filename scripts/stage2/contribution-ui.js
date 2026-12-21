'use strict';

window.sandboxContribution=({send,button,element,govern})=>{
  const taxonomy=/*taxonomy*/[];
  const operands={
    time_hours:'Active time (hours)',experience_normal:'Typical relevant practice (hours)',
    experience_person:'Actor’s relevant practice (hours)',experience_min:'Minimum practice (hours)',
    result:'Result relative to target'
  };

  async function review(topicId,taskId){
    const data=await send('contributionEvidence',{topicId,taskId});
    if(data.refused){
      govern.notice('Review requires a completed source board and a verified completion.');
      return;
    }
    const box=element('dialog','');
    box.className='sandbox-review contribution-dialog';
    box.append(element('h3','Review Contribution'),element('p',data.step),
      element('p',data.results||'No result was recorded.'),element('p','Completed '+data.completedAt));
    const evidence=element('textarea','');
    evidence.placeholder='Observed outcome, affected people and basis for the measurements';
    evidence.value=govern.text(data.previous?.evidence);
    evidence.maxLength=2000;
    const label=element('label','Evidence and measurement basis');
    label.append(evidence);
    box.append(label);
    const inputs={};
    for(const [key,name] of Object.entries(operands)){
      const field=element('input','');
      field.type='number';
      field.min='0';
      field.step='any';
      field.required=true;
      field.value=data.previous?.operands[key]??'';
      const row=element('label',name);
      row.append(field);box.append(row);
      inputs[key]=field;
    }
    box.append(element('p','Add a supported effect for each relevant item. Unsupported items stay unknown.'));
    const effects=element('section','');
    const rows=[];
    function add(previous={}){
      const row=element('article','');
      const item=element('select','');
      item.setAttribute('aria-label','Taxonomy item');
      item.add(new Option('Select an item',''));
      for(const {id,label} of taxonomy)item.add(new Option(id+' '+label,id));
      item.value=previous.item||'';
      const score=element('select','');
      score.setAttribute('aria-label','Signed effect');
      score.add(new Option('Select an effect',''));
      for(const n of [-100,-80,-60,-40,-20,20,40,60,80,100])score.add(new Option(String(n),String(n)));
      score.value=previous.score===undefined?'':String(previous.score);
      const reason=element('textarea','');
      reason.placeholder='How the observed action supports this item and score';
      reason.maxLength=2000;
      reason.value=govern.text(previous.reason);
      const record={item,score,reason};
      rows.push(record);
      row.append(item,score,reason,button('Remove effect',()=>{rows.splice(rows.indexOf(record),1);row.remove();}));
      effects.append(row);
    }
    for(const previous of data.previous?.effects||[])add(previous);
    const status=element('p','');
    status.setAttribute('role','status');
    const save=button('Approve assessment',async()=>{
      if(!evidence.value.trim()||Object.values(inputs).some(input=>!input.checkValidity())
        ||rows.some(row=>!row.item.value||!row.score.value||!row.reason.value.trim())){
        status.textContent='Complete the measurements and evidence before approval.';
        return;
      }
      save.disabled=true;
      const result=await send('reviewContribution',{topicId,taskId,sourceHash:data.sourceHash,
        operationId:crypto.randomUUID(),evidence:evidence.value.trim(),
        operands:Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,input.valueAsNumber])),
        effects:rows.map(row=>({item:row.item.value,score:Number(row.score.value),reason:row.reason.value.trim()}))});
      if(result.reviewed){
        box.close();
        govern.notice('Assessment approved for future publics.');
      }else{
        save.disabled=false;
        status.textContent='Approval refused. Check the reviewed inputs and source evidence.';
      }
    });
    box.append(effects,button('Add effect',()=>add()),status,save,button('Cancel',()=>box.close()));
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
  }
  return {review};
};
