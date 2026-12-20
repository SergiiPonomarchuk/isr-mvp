'use strict';
// Patch only the in-memory sandbox bundle. The original DOM, renderers,
// validation and radio-button state machine still come from the prototype.
module.exports=function bind(main,replace){
  main=main.replaceAll('\r\n','\n');
  function block(start,end,code){
    const a=main.indexOf(start), b=main.indexOf(end,a+start.length);
    if(a<0||b<0)throw Error('Review prototype boundary '+start);
    main=main.slice(0,a)+code+'\n'+main.slice(b);
  }
  // Re-read issues on a snapshot refresh even when membership IDs did not change.
  main=replace(main,'if (key === memberIssueIdsKey) return;','memberIssueDocs.clear();');
  main=replace(main,'renderChatCreateView(modalBody.innerHTML, sourceTitle);','stage.issues.open(renderChatCreate,restoreTopicListView);');
  block('function showDeadlineModal() {','function refreshOpenModal() {',
    'function showDeadlineModal(){ stage.govern.deadline(topicId); }');
  block('const proposalNotice = text =>','const proposalModalOverlay =', 'const proposalNotice = stage.govern.notice;');
  main=replace(main,"proposeBtn.addEventListener('click', function() {",
    "proposeBtn.addEventListener('click', async function() {");
  main=replace(main,'const participants = [...new Set((disc.participants || []).map(String))];',
    'const participants = await stage.govern.participants(topicId); if(!participants) return;');
  main=replace(main,'${idx + 1}. ${s.step} <span','${idx + 1}. ${ISROptions.escapeHtml(s.step)} <span');
  main=replace(main,'proposalModalTitle.textContent = opt.title;', 'proposalModalTitle.textContent = stage.govern.text(opt.title);');
  block('const newOption = {\n            id: \'opt_\' + Date.now(),','        };\n\n        proposalModalOverlay.hidden = false;',
    'await stage.govern.propose(topicId,checked.option,tempSteps,proposalSubmitBtn);');
  block('voteSubmitBtn.onclick = async function() {','// Refresh open sub-modal if one is active',
    'stage.govern.ballot(topicId,modalBody,voteSubmitBtn);\n            }');
  main=replace(main,'<input type="text" id="proposal-title-input"', '<input type="text" maxlength="200" id="proposal-title-input"');
  main=replace(main,'<input type="text" id="step-desc-input"', '<input type="text" maxlength="500" id="step-desc-input"');
  main=replace(main,'window.bindTopicListInteractions = bindTopicListInteractions;',
    'window.bindTopicListInteractions = bindTopicListInteractions; stage.govern.setOpen(renderTopicDetail);');
  return main.replaceAll('ISROptions.optionDetailsHtml(', 'stage.govern.details(');
};
