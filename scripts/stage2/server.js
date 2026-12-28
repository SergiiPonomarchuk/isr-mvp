'use strict';
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {randomUUID}=require('node:crypto');
const {assets,root}=require('../stage1/server');
const {makeSandbox,PROJECT}=require('../../functions/sandbox/operations');
const {approved}=require('./moderator');
const {readers}=require('./read');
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
    '\n#reader{position:fixed;inset:0;width:100%;height:100%;border:none;background:white;z-index:99}');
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
const governance=new Set(['createFollowUp','propose','support','ballot','round']);
const taskCommands=require('../../functions/sandbox/todo').commands;
const allowed=new Set([...governance,...taskCommands,'saveProfile','checkMr1','createMr1','contributionEvidence','reviewContribution','findIndependent','joinIndependent','joinMr1','watch','profiles','adopt','session','release','renew','dashboard','detail','post','react','closeThread','moderationAudit','exportAudit','previewCorrection','applyCorrection']);
function server(db, isModerator=approved) {
  // Disposable preview identities, in the same synthetic auth shape as
  // verify_sandbox_journey.js. No client-supplied identity or moderator role.
  const visitors=new Map();
  const signals=require('./signals').signals();
  const maxAge=8*3600*1000;
  const cookie='isr_stage6d';
  function remember(res,id){
    res.setHeader('Set-Cookie',cookie+'='+id+'; HttpOnly; SameSite=Strict; Path=/reader'+(id?'':'; Max-Age=0'));
  }
  const call=makeSandbox(db,Date.now,readers);
  const files=bundle();
  return http.createServer(async(req,res)=>{
    const frame=req.url==='/frame';
    const host=req.headers.host;
    const isHome=req.url==='/';
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; form-action 'none'; "+
      "script-src "+origin+"; style-src "+origin+" 'unsafe-inline'; img-src "+origin+" data:; "+
      (isHome ? "connect-src 'self'; frame-src 'self'; " :
        "connect-src 'none'; ")+(frame?"frame-ancestors 'self'":"frame-ancestors 'none'"));
    function end(code,value) {res.writeHead(code);res.end(value);}
    if('http://'+host!==origin) return end(404);
    if(req.method==='GET' && files.has(req.url)) {
      const type={'.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'};
      res.setHeader('Content-Type',type[path.extname(req.url)]||'text/html; charset=utf-8');
      return end(200,files.get(req.url));
    }
    if(req.url!=='/reader'||req.method!=='POST'||req.headers.origin!==origin ||
       req.headers['content-type']!=='application/json') return end(403);
    res.setHeader('Content-Type','application/json');
    try {
      let raw='';
      req.setEncoding('utf8');
      for await(const chunk of req) {
        raw+=chunk;
        if(raw.length>65536) return end(413);
      }
      const data=JSON.parse(raw);
      const now=Date.now();
      for(const [key,v] of visitors) if(v.until<=now) visitors.delete(key);
      const key=(req.headers.cookie||'').split('; ').find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1);
      let visitor=visitors.get(key);
      if(data?.command==='enter' && !visitor){
        const id=randomUUID();
        const uid='stage6d-'+randomUUID();
        visitor={topics:new Map(),ref:randomUUID().replaceAll('-','').slice(0,24),until:now+maxAge,view:randomUUID(),auth:{uid,token:{name:'Local test visitor',aud:PROJECT,
          iss:'https://securetoken.google.com/'+PROJECT,firebase:{sign_in_provider:'google.com'}}}};
        visitors.set(id,visitor);
        remember(res,id);
      }
      if(data?.command==='enter'||data?.command==='identify'){
        return end(200,JSON.stringify({view:visitor?.view??null,until:visitor?.until}));
      }
      if(!visitor || req.headers['x-sandbox-view']!==visitor.view) return end(401);
      if(data?.command==='exit'){
        visitors.delete(key);
        remember(res,'');
        return end(200,'{}');
      }
      if(!allowed.has(data?.command)) return end(403);
      const moderator=isModerator(visitor.ref);
      const auth={uid:visitor.auth.uid,token:{...visitor.auth.token,sandboxModerator:moderator,
        name:'Local visitor '+visitor.ref}};
      if(data.command==='watch'){
        const pending=signals.wait(res,visitor,data,now);
        if(!pending)return end(403);
        const changed=await pending;
        if(res.destroyed)return;
        if(visitors.get(key)!==visitor || visitor.until<=Date.now())return end(401);
        if(changed){
          const {adoption}=await call(auth,{command:'session'});
          if(!adoption || adoption.leaseId!==data.leaseId)return end(401);
        }
        return end(200,JSON.stringify({changed}));
      }
      if(data.command==='propose' && !data.proposal)return end(403);
      if(data.command==='createFollowUp' && data.options?.length!==0)return end(403);
      if(data.command==='support' && data.confirm){
        const pending=visitor.pending?.get(data.operationId);
        if(!pending || pending.topic!==data.topicId || pending.revision!==data.revision ||
          pending.lease!==data.leaseId || pending.until<now) return end(409);
      }
      const version=signals.version(data.topicId);
      let topic=data.topicId;
      const manager=['moderationAudit','exportAudit','previewCorrection','applyCorrection','closeThread','contributionEvidence','reviewContribution'].includes(data.command);
      if(manager && !moderator) return end(403);
      let result;
      result=await call(auth,data);
      if(data.command==='support' && result.confirm){
        visitor.pending ??= new Map();
        for(const [key,value] of visitor.pending)if(value.until<now)visitor.pending.delete(key);
        visitor.pending.set(data.operationId,{topic,revision:data.revision,lease:data.leaseId,until:now+120000});
      }
      if(data.command==='release'){visitor.topics.clear();visitor.pending?.clear();}
      if(governance.has(data.command) && data.command!=='round' && !result.confirm)signals.change(topic);
      if(data.command==='applyCorrection'&&result.topicId)signals.change(result.topicId);
      if(['joinIndependent','joinMr1'].includes(data.command))signals.change(topic);
      if(taskCommands.includes(data.command) && data.command!=='todo')signals.change(topic);
      if(['post','react','closeThread'].includes(data.command) || result.removed)signals.change(topic);
      if(data.command==='dashboard'){
        // Apply the existing deadline rule only to expired sandbox follow-ups.
        const due=result.entries.filter(e=>e.origin==='sandbox' && e.id.startsWith('follow-') &&
          ['chat','voting'].includes(e.phase) && e.expired);
        for(const e of due) await call(auth,{command:'round',topicId:e.id,leaseId:data.leaseId});
        if(due.length) result=await call(auth,data);
        Object.assign(result,{moderator,visitor:visitor.ref});
      }
      if(['dashboard','detail','moderationAudit','exportAudit','previewCorrection','todo'].includes(data.command)) {
        const {adoption}=await call(auth,{command:'session'});
        if(!adoption || adoption.leaseId!==data.leaseId) return end(401);
        if(data.command==='todo' || data.command==='detail' && ['latest','posts'].includes(data.kind) && !data.after){
          visitor.topics.set(topic,{leaseId:adoption.leaseId,expiresAt:adoption.expiresAt});
          result.version=version;
        }
      }
      if(visitors.get(key)!==visitor || visitor.until<=Date.now()) return end(401);
      end(200,JSON.stringify(result));
    } catch(err) {
      const stopped=err.code==='failed-precondition' && /adopt|lease/i.test(err.message);
      end(stopped?401:err.code==='already-exists'?409:403,JSON.stringify({error:'Sandbox request refused.'}));
    }
  });
}
if(require.main===module) {
  if(process.env.GCLOUD_PROJECT!==PROJECT || process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8089') throw Error('Only the isolated sandbox emulator is allowed.');
  const app=require('firebase-admin/app').initializeApp({projectId:PROJECT},PROJECT);
  const db=require('firebase-admin/firestore').getFirestore(app);
  server(db).listen(5118,'127.0.0.1',()=>console.log(origin));
}
module.exports={server,bundle};
