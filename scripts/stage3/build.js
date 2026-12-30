'use strict';
// Offline packaging only. The prospective host supplies verified identities.
// No deployment target, credential, local sign-in handler or cloud entry point.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {bundle}=require('../stage2/server');
const root=path.resolve(__dirname,'../..');
const routes=Object.freeze([
  '/','/sandbox-mode.js','/picker.js','/main.js','/relevance.js','/values.js','/modals.js',
  '/options.js','/isr.js','/lifecycle.js','/esc-order.js','/discussion-message.js','/styles.css',
  '/sandbox.css','/isr-logo.png','/image/bilim.jpg','/session.js','/edit.js','/issue-ui.js',
  '/contribution-ui.js','/tasks.js','/governance.js','/discussion.js','/frame','/frame.js'
]);
const digest=b=>createHash('sha256').update(b).digest('hex');
const candidateFiles=new Set(['candidate','cohort-runtime','meter','projection','generation','coordination','session-limits','join-budget']
  .map(name=>'scripts/stage3/'+name+'.js'));
function build(out,mode,port){
  const trial=mode==='trial';
  if(trial){assert.equal(port,15169);mode='account';}
  assert(['local','account'].includes(mode));
  assert(Number.isInteger(port)&&port>=1024&&port<=65535);
  const files=bundle();
  assert.deepEqual([...files.keys()].sort(),[...routes].sort());
  if(mode==='account'){
    files.set('/',files.get('/').replace('Enter as test visitor','Continue with sandbox account')
      .replace('Temporary test visitor','Sandbox account').replace('local sandbox','sandbox'));
    files.set('/session.js',files.get('/session.js').replace("identify('enter')","identify('identify')"));
    // Restore the lease before loading the directory. A cold scan can be
    // refused on the fallback even when a valid session can still resume.
    const picker=files.get('/picker.js').replaceAll('Enter as a test visitor','Sign in');
    const startup=/await list\(\);\s+(adoption = \(await request\('session'\)\)\.adoption;)/;
    assert(startup.test(picker),'Review the original picker startup order.');
    files.set('/picker.js',picker.replace(startup,'$1\n      if (!adoption) await list();'));
  }
  const manifest={mode,origin:'http://127.0.0.1:'+port,assets:{},server:{},modules:[]};
  fs.mkdirSync(out);
  if(trial){
    manifest.mode='trial';
    manifest.entry='server/scripts/stage3/candidate.js';
  }
  function write(name,bytes){
    const target=path.join(out,name);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,bytes,{flag:'wx'});
  }
  for(const route of routes){
    let body=files.get(route);
    if(typeof body==='string'){
      body=body.replaceAll('127.0.0.1:5118','127.0.0.1:'+port);
      assert(!/firebase-config\.js|firebase-admin|\.secret\.local|\/fixture\.js/.test(body));
    }
    const file='public'+(route==='/'?'/index.html':route);
    write(file,body);
    manifest.assets[route]={file,sha256:digest(body)};
  }
  const modules=new Set();
  function visit(name){
    if(Object.hasOwn(manifest.server,name))return;
    assert((trial&&candidateFiles.has(name))||/^(functions|prototype|scripts\/stage2|specs\/tasks)\/[\w./-]+\.(js|json)$/.test(name));
    assert(!name.split('/').includes('..'));
    if(mode==='account')assert(!/^scripts\/stage2\/(moderator|server|local)\.js$/.test(name));
    const source=path.join(root,name);
    const bytes=fs.readFileSync(source);
    write('server/'+name,bytes);
    manifest.server[name]=digest(bytes);
    if(!name.endsWith('.js'))return;
    for(const [,id] of bytes.toString().matchAll(/require\(['"]([^'"]+)['"]\)/g)){
      if(!id.startsWith('.')){modules.add(id);continue;}
      const dep=require.resolve(path.resolve(path.dirname(source),id));
      visit(path.relative(root,dep).split(path.sep).join('/'));
    }
  }
  visit(trial?'scripts/stage3/candidate.js':'scripts/stage2/'+mode+'.js');
  if(trial){
    for(const required of candidateFiles)assert(Object.hasOwn(manifest.server,required));
    const lock=JSON.parse(fs.readFileSync(path.join(root,'functions/package-lock.json')));
    const pkg=lock.packages[''];
    delete pkg.dependencies['@google/genai'];
    delete lock.packages['node_modules/@google/genai'];
    write('package.json',JSON.stringify(pkg,null,2));
    write('package-lock.json',JSON.stringify(lock,null,2));
  }
  manifest.modules=[...modules].sort();
  write('manifest.json',JSON.stringify(manifest,null,2)+'\n');
  return manifest;
}
if(require.main===module){
  const [directory,mode,port]=process.argv.slice(2);
  console.log(JSON.stringify(build(directory,mode,Number(port))));
}
module.exports={build,routes};
