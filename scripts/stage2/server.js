'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {assets,root}=require('../stage1/server');
const {PROJECT}=require('../../functions/sandbox/operations');
const {localServer}=require('./local');
const origin='http://127.0.0.1:5118';
const local=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
function replace(text,from,to) {
  if(!text.includes(from)) throw Error('Review changed prototype boundary '+from);
  return text.replace(from,()=>to);
}
function bundle() {
  const files=assets();
  const home=files.get('/').replace('sandbox-fixture','sandbox-reader').replace('Sandbox fixture','Sandbox reader')
    .replace('Available synthetic profiles</label>',
      'Available synthetic profiles <span id="profile-count" aria-live="polite"></span></label>')
    .replace('<button type="button" id="profile-more" hidden>Next profiles</button>','')
    .replace('Simulate Google sign-in','Enter as test visitor')
    .replace('Offline preview','Connecting to the local sandbox…')
    .replace('Stage 1 · Read-only sample profiles. No accounts or data are changed.',
      'Sandbox discussions, voting and tasks · Temporary test visitor · 30-minute renewable adoption')
    .replace('<label><input type="checkbox" id="members-only">',
      '<label for="issue-title">Find profiles in an open sandbox issue</label>'+
      '<input type="search" id="issue-title" maxlength="300" autocomplete="off" placeholder="Exact issue title">'+
      '<label><input type="checkbox" id="members-only">')
    .replace('<script src="/fixture.js"></script>','')
    .replace('<script src="/picker.js"></script>',
      '<script src="/session.js"></script>');
  files.set('/',home);
  files.set('/session.js',local('session.js'));
  files.set('/sandbox-mode.js',fs.readFileSync(path.join(root,'sandbox/sandbox-mode.js'),'utf8').replaceAll('5018','5118'));
  const picker=files.get('/picker.js');
  files.set('/picker.js',picker.slice(picker.indexOf("'use strict';"))
    .replace('const {auth, call} = stage;', 'const {auth, call} = window.readerSession;')
    .replace('auth.signInWithPopup()', 'auth.enter()')
    .replaceAll('Sign in to adopt a profile.', 'Enter as a test visitor to adopt a profile.'));
  const fixture=files.get('/fixture.js');
  const shared=(a,b)=>{
    const i=fixture.indexOf(a), j=fixture.indexOf(b,i+1);
    if(i<0||j<=i) throw Error('Review shared snapshot adapter');
    return fixture.slice(i,j);
  };
  const common=shared('  function notice()', '  async function call(')+
    shared('  const storage =','  const session =')+shared('  function collection(', '  if (dashboard)');
  files.set('/edit.js',local('edit.js').replace('/*fields*/{}',JSON.stringify(require('./profile').fieldsByGroup)));
  files.set('/issue-ui.js',local('issue-ui.js'));
  const taxonomySource=fs.readFileSync(path.join(root,'../docs/ISR-Values-Taxonomy-v1.md'),'utf8');
  const labels=new Map(Array.from(taxonomySource.matchAll(/^ *- (\d+\.\d+\.\d+\.[a-z]): *([^\r\n]+)\r?$/gm),m=>[m[1],m[2]]));
  const rubric=require('../../functions/sandbox/contribution').rubric;
  const taxonomy=rubric.item_ids.flat().map(id=>({id,label:labels.get(id)}));
  if(taxonomy.length!==145 || taxonomy.some(item=>!item.label))throw Error('Sandbox taxonomy does not match the rubric');
  files.set('/contribution-ui.js',local('contribution-ui.js').replace('/*taxonomy*/[]',JSON.stringify(taxonomy)));
  files.set('/tasks.js',local('tasks.js'));
  files.set('/governance.js',local('governance.js'));
  files.set('/discussion.js',local('discussion.js'));
  files.set('/styles.css',files.get('/styles.css')+'\n'+local('discussion.css')+'\n'+local('governance.css')+'\n'+local('tasks.css'));
  const frame=files.get('/dashboard').replace('sandbox-fixture','sandbox-reader')
    .replace('src="/fixture.js"','src="/discussion.js"></script><script src="/governance.js"></script><script src="/edit.js"></script><script src="/issue-ui.js"></script><script src="/contribution-ui.js"></script><script src="/tasks.js"></script><script src="/frame.js"');
  files.set('/frame',frame);
  files.delete('/dashboard');
  files.delete('/fixture.js');
  files.set('/frame.js',replace(local('frame.js'),'/* snapshots */',common));
  files.set('/sandbox.css',files.get('/sandbox.css')+
    '\n#reader{position:fixed;inset:0;width:100%;height:100%;border:none;background:white;z-index:99}'+
    '#notification-pause{position:fixed;z-index:100;top:12px;left:50%;transform:translateX(-50%);'+
    'display:flex;align-items:center;gap:12px;width:max-content;max-width:94vw;box-sizing:border-box;'+
    'padding:10px 14px;background:#fff8e7;color:#593b08;border:1px solid #e9ce91;border-radius:12px;'+
    'box-shadow:0 4px 16px #17294222;font:14px/1.4 system-ui,sans-serif}'+
    '#notification-pause button{background:#24487b;color:white;border:0;border-radius:18px;padding:7px 14px;cursor:pointer}'+
    '#notification-pause button:disabled{opacity:.65;cursor:wait}');
  let main=files.get('/main.js');
  main=replace(main,"document.addEventListener('DOMContentLoaded', initApp);",'stage.start(initApp);');
  main=main.replace(/\/\/ ~30% are unread[\s\S]*?initializedNew = true;/,'readCounts[tid] = total; initializedNew = true;');
  for(const [name,keys] of [
    ['formatRelevanceWeights',['w_demographic','w_geographic','w_semantic','w_social']],
    ['formatIsrWeights',['w_relevance','w_expertise','w_contribution']]
  ]) {
    const start='function '+name+'(docData) {';
    main=replace(main,start,start+'\n    if (!'+JSON.stringify(keys)+
      '.every(key => Number.isFinite(docData[key]))) return "";');
  }
  main=replace(main,'const actions = data.records || [];','const actions = stage.actions(listContainer);');
  main=replace(main,"    let currentDiscData = null;",
    '    if (!(await stage.open(topicId, modalBody))) return;\n    let currentDiscData = null;');
  main=replace(main,'Active votes: '+ '$'+'{activeIssuesCount}',
    'Active votes: $'+'{activeIssuesCount} · Pending: $'+'{stage.pending()}');
  // Preserve the pointer target and keyboard focus through asynchronous
  // redraws. The original shell already contains these three buttons.
  const strip=main.indexOf('summaryStrip.innerHTML = `');
  const endStrip=main.indexOf('`;',strip);
  if(strip<0||endStrip<0)throw Error('Review dashboard summary');
  const summaryLabels=Array.from(main.slice(strip,endStrip).matchAll(
    /<button class="summary-link" data-section="(\w+)">([^<]+)<\/button>/g));
  if(summaryLabels.map(m=>m[1]).join()!=='chat,voting,tasks')throw Error('Review dashboard links');
  main=main.slice(0,strip)+summaryLabels.map(([,section,label])=>
    'summaryStrip.querySelector(\'.summary-link[data-section="'+section+'"]\').textContent = `'+label+'`;'
  ).join('\n')+main.slice(endStrip+2);
  main=replace(main,'const liveTally = ISR.tally(votesByUid, isrByUid, baseOptions.length);',
    'const liveTally = {scores:issue.scores,excluded:[]};');
  main=main.replaceAll("(topic.participants || []).length + ' members'", "stage.members() + ' members'");
  main=main.replace(/else if \(user\.values_taxonomy\) \{\s*const desc = generateValuesDescription\(user\.values_taxonomy\);[\s\S]*?\n\s*\}/,
    "else { formattedHtml = '<p>No stored Values description.</p>'; }");
  main=replace(main,'window.loggedInUserValues = window.currentUserValues;',
    'window.loggedInUserValues = window.currentUserValues = taxonomy;');
  main=replace(main,'bindDiscussionInteractionHandlers(topicId, modalBody, db, currentUserId);',
    'stage.chat.bind(topicId, modalBody, renderDiscussionMessages, renderReactionMenu, messageAuthorScores);');
  main=replace(main,'const rawMessages = currentMessagesRaw;', 'const rawMessages = currentMessagesRaw.filter(m=>m.id.startsWith("seed-"));');
  main=replace(main,'db.collection("discussions").orderBy("created_at", "desc").onSnapshot(async snapshot => {',
    'stage.subscribe(db.collection("discussions").orderBy("created_at", "desc"), async snapshot => {');
  main=replace(main,"Birth Date: ${user.birthDate || ''}",
    "Birth Date: ${user.birthDate?.slice(0,10) || ''}${user.age == null ? '' : ' (' + user.age + ' y.o.)'}");
  // The private sandbox frame receives a label, never coordinates.
  const geoStart=main.indexOf('const geoLines = (user.geography');
  const geoEnd=main.indexOf('const socialLines =',geoStart);
  if(geoStart<0||geoEnd<=geoStart)throw Error('Review profile geography boundary');
  main=main.slice(0,geoStart)+
    "const geoLines = (user.geography || []).map(g => `<li><strong>${(g.type || 'Anchor').toUpperCase()}</strong>: ${g.place || 'Address not recorded'}</li>`).join('');\n"+
    main.slice(geoEnd);
  main=replace(main,'User ID ${s.relative}',
    "${s.name ? s.name + ' (#' + s.relative + ')' : 'User ID ' + s.relative}${s.age == null ? '' : ' - ' + s.age + ' y.o.'}");
  main=require('./governance-bindings')(main,replace);
  const from=main.indexOf('  function bindTaskModalInteractions(');
  const to=main.indexOf('  function bindProposalInteractions(',from);
  if(from<0||to<=from)throw Error('Review original task boundaries');
  main=main.slice(0,from)+main.slice(to);
  main=replace(main,'bindTaskModalInteractions(topicId, issue);',
    'stage.tasks.bind(topicId,modalBody,topicData,renderTasksTopic,parseInputDate);');
  main=main.replaceAll('bindDiscussionInteractionHandlers(topicId, modalBody, db, currentUserId);','');
  files.set('/main.js',main.replaceAll(' onclick="event.stopPropagation();"',''));
  return files;
}
function server(db,isModerator){
  const cookie='isr_stage6d';
  return localServer(db,bundle(),origin,isModerator,cookie);
}
if(require.main===module) {
  if(process.env.GCLOUD_PROJECT!==PROJECT || process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8089') throw Error('Only the isolated sandbox emulator is allowed.');
  const app=require('firebase-admin/app').initializeApp({projectId:PROJECT},PROJECT);
  const db=require('firebase-admin/firestore').getFirestore(app);
  server(db).listen(5118,'127.0.0.1',()=>console.log(origin));
}
module.exports={server,bundle};
