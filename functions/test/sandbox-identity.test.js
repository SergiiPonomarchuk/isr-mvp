'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
// On CI the shared SDKs are installed under functions, outside scripts/.
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {fields,encode}=require('../../scripts/stage2/responses');
const {accountIdentity,accountServer}=require('../../scripts/stage2/account');
const {authorized,commands}=require('../../scripts/stage2/service');
const {build}=require('../../scripts/stage3/build');

test('35 commands have exactly one entry role, before lease and domain checks',()=>{
  const matrix={
    visitor:'profiles adopt session release renew',
    participant:'createFollowUp propose support ballot round todo addTask assignTask progressTask completeTask reopenTask editTask saveProfile checkMr1 createMr1 findIndependent joinIndependent joinMr1 watch dashboard detail post react',
    owner:'closeThread moderationAudit exportAudit previewCorrection applyCorrection',
    reviewer:'contributionEvidence reviewContribution'
  };
  assert.deepEqual(commands,Object.fromEntries(Object.entries(matrix).map(([k,v])=>[k,v.split(' ')])));
  assert.equal(new Set(Object.values(commands).flat()).size,35);
  for(const owner of [false,true])for(const reviewer of [false,true]){
    const subject={owner,reviewer};
    for(const [role,list] of Object.entries(commands))for(const cmd of list){
      assert.equal(authorized(subject,cmd),role==='owner'?owner:role==='reviewer'?reviewer:true,cmd);
    }
    for(const cmd of ['audit','remove','history','enter','checkIndependent','send','__proto__','unknown'])
      assert.equal(authorized(subject,cmd),false);
  }
});

test('response contracts cover every route and reject private fields',()=>{
  assert.deepEqual(Object.keys(fields).sort(),Object.values(commands).flat().sort());
  assert.throws(()=>encode('post',{id:'ok',other:true}));
  for(const key of ['accountUid','targetPath','account','leaseId','sessionId'])
    assert.throws(()=>encode('detail',{rows:[{[key]:'private'}]}));
  assert.throws(()=>encode('exportAudit',{report:{filter:{account:'private'}}}));
  assert.equal(encode('post',{id:'ok'}),'{"id":"ok"}');
});

test('only verified current sandbox Google assertions can reach account policy',async()=>{
  const project='demo-isr-sandbox';
  const valid={verified:true,uid:'tester',name:' Synthetic ',sessionId:'offline',expiresAt:1001,
    revoked:false,disabled:false,audience:project,issuer:'https://securetoken.google.com/'+project,provider:'google.com'};
  let calls=0;
  const policy={enabled:true,invited:false};
  const auth=accountIdentity({verify:r=>r,access:()=>{calls++;return policy;},logout(){},inviteOnly:true});
  const check=(a,c='profiles')=>auth.resolve(a,{},c,1000);
  assert.equal(await check(null),null);
  assert.equal(await check(valid,'enter'),null);
  for(const patch of [{verified:false},{uid:''},{uid:'stage6d-other'},{uid:'a/b'},{sessionId:undefined},
    {expiresAt:1000},{expiresAt:999},{expiresAt:NaN},{revoked:true},{revoked:undefined},{disabled:true},
    {audience:'other'},{issuer:'other'},{provider:'password'},{name:'  '},{name:undefined}]){
    assert.equal(await check({...valid,...patch}),null);
  }
  assert.equal(calls,0);
  assert.equal(await check(valid),null);
  policy.invited=true;
  const first=await check({...valid,owner:true,reviewer:true});
  assert.equal(first.owner,false);
  assert.equal(first.reviewer,false);
  assert.equal(first.name,'Synthetic');
  policy.owner=true;
  assert.equal((await check(valid)).owner,true);
  assert.equal((await check({...valid,name:'Renamed'})).key,first.key);
  assert.notEqual((await check({...valid,sessionId:'new'})).key,first.key);
  policy.enabled=false;
  assert.equal(await check(valid),null);
  assert.throws(()=>accountServer({projectId:'other'},new Map(),'http://127.0.0.1:15149',{}),/disposable/);
});

test('separate clean builds with the same UI routes and no local grants in account runtime',t=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'bilim-package-'));
  t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const local=build(path.join(out,'local'),'local',15149);
  const account=build(path.join(out,'account'),'account',15149);
  assert.deepEqual(Object.keys(local.assets),Object.keys(account.assets));
  assert.equal(Object.keys(account.assets).length,25);
  assert(local.server['scripts/stage2/local.js']);
  assert(!local.server['scripts/stage2/account.js']);
  assert(account.server['scripts/stage2/account.js']);
  assert(!Object.keys(account.server).some(k=>/\/(local|server|moderator|rehearsal)\.js$/.test(k)));
  for(const [route,asset] of Object.entries(account.assets)){
    if(!['/','/session.js','/picker.js'].includes(route))assert.equal(asset.sha256,local.assets[route].sha256);
  }
  const picker=fs.readFileSync(path.join(out,'account/public/picker.js'),'utf8');
  assert.match(picker,/request\('session'\)\)\.adoption;\s+if \(!adoption\) await list\(\);/);
  assert.doesNotMatch(fs.readFileSync(path.join(out,'account/public/session.js'),'utf8'),/identify\('enter'\)/);
});
