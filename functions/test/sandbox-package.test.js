'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {build}=require('../../scripts/stage3/build');
const {target,logins,lifetime}=require('../../scripts/stage3/candidate');
const hash=x=>createHash('sha256').update(x).digest('hex');

test('trial requires an exact local binding without inherited credentials, SDK overrides or alternate ports',()=>{
  const env={GCLOUD_PROJECT:'demo-isr-sandbox',FIRESTORE_EMULATOR_HOST:'127.0.0.1:18169',
    BILIM_RUNTIME:'trial',BILIM_DATABASE:'(default)',BILIM_ORIGIN:'http://127.0.0.1:15169',BILIM_PORT:'15169'};
  assert.equal(target(env),env.BILIM_ORIGIN);
  for(const key of Object.keys(env)){
    assert.throws(()=>target({...env,[key]:undefined}));
    assert.throws(()=>target({...env,[key]:'other'}));
  }
  for(const key of ['GOOGLE_APPLICATION_CREDENTIALS','FIREBASE_CONFIG','FIREBASE_AUTH_EMULATOR_HOST',
    'GOOGLE_CLOUD_PROJECT','NODE_OPTIONS','NODE_PATH'])assert.throws(()=>target({...env,[key]:'other'}));
  assert.throws(()=>target({...env,BILIM_PORT:'15170'}));
});

test('only synthetic login digests are accepted and expiry cannot be extended by a claim',()=>{
  const cookie='bilim='+'0'.repeat(64),row={uid:'demo-visitor',issued:Date.now(),digest:hash(cookie)};
  const req={headers:{cookie}};
  const verify=logins([row]);
  assert.equal(verify(req).expiresAt,row.issued+900000);
  assert.equal(verify({headers:{}}),null);
  assert.equal(logins([{...row,issued:Date.now()-lifetime}])(req),null);
  for(const patch of [{uid:'someone'},{issued:Date.now()+lifetime},{owner:true},{expiresAt:Date.now()+lifetime}])
    assert.throws(()=>logins([{...row,...patch}]));
  assert.throws(()=>logins([row,row]));
});

test('candidate ships the 35-command service with shared controls, no fixture, local sign-in or driver',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'offline-package-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const out=path.join(temp,'candidate');
  assert.throws(()=>build(out,'trial',5118));
  const m=build(out,'trial',15169);
  assert.equal(m.mode,'trial');
  assert.equal(Object.keys(m.assets).length,25);
  assert(fs.existsSync(path.join(out,m.entry)));
  const server=name=>path.join(out,'server',name);
  for(const [file,digest] of Object.entries(m.server)){
    assert.equal(hash(fs.readFileSync(server(file))),digest);
    assert.doesNotMatch(file,/\/(local|moderator|workers|cohort|workload|population|rehearsal|package-check|build|server)\.js$/);
  }
  for(const name of ['candidate','coordination','session-limits','join-budget','cohort-runtime','projection','meter','generation'])
    assert(m.server['scripts/stage3/'+name+'.js']);
  for(const {file,sha256} of Object.values(m.assets))assert.equal(hash(fs.readFileSync(path.join(out,file))),sha256);
  assert(!require(path.join(out,'package-lock.json')).packages['node_modules/@google/genai']);
  const api=require(server('scripts/stage2/service.js'));
  const expected=require('../../scripts/stage2/service');
  assert.deepEqual(api.commands,expected.commands);
  assert.equal(new Set(Object.values(api.commands).flat()).size,35);
  for(const owner of [true,false])for(const reviewer of [true,false]){
    for(const [role,commands] of Object.entries(api.commands))for(const command of commands)
      assert.equal(api.authorized({owner,reviewer},command),role==='owner'?owner:role==='reviewer'?reviewer:true);
  }
  const rt=require(server('scripts/stage3/cohort-runtime.js'));
  assert(rt.allowed([39800,15800,15800],[0,0,0]));
  assert(!rt.allowed([39800,15800,15800],[1,0,0]));
  assert(rt.allowed([39800,15800,15800],[200,200,200],true));
  assert(!rt.allowed([39800,15800,15800],[201,0,0],true));
});
