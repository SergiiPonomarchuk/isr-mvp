'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {setTimeout:wait}=require('node:timers/promises');
process.env.NODE_PATH=[path.resolve(__dirname,'../node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {rehearsal,origin,shell}=require('../../scripts/stage3/access-rehearsal');
const {build,routes}=require('../../scripts/stage3/build');
const {commands}=require('../../scripts/stage2/service');

const get=(path='/',cookie)=>({origin,method:'GET',path,headers:{host:'bilim.invalid',cookie}});
const post=(path,data,headers={})=>({origin,method:'POST',path,raw:JSON.stringify(data),
  headers:{host:'bilim.invalid',origin,'content-type':'application/json',...headers}});
const challenge=(consent=true)=>post('/session/challenge',{consent});
let gateway,assets,temp;
before(()=>{
  temp=fs.mkdtempSync(path.join(os.tmpdir(),'access-test-'));
  const out=path.join(temp,'trial');
  const m=build(out,'trial',15169);
  assert(!Object.keys(m.server).some(k=>k.includes('access-rehearsal')||k.includes('access-worker')));
  assets=new Map(Object.entries(m.assets).map(([route,a])=>[route,fs.readFileSync(path.join(out,a.file))]));
  gateway=rehearsal(assets);
});
after(async()=>{
  await gateway?.close();
  if(temp)fs.rmSync(temp,{recursive:true,force:true});
});
function client(uid,roles={}){
  gateway.invite(uid,roles);
  const connection=gateway.connect(),headers={};
  const request=(req,i=0,hooks)=>gateway.request(i,connection,req,hooks);
  const reader=(command,data={})=>post('/reader',{command,...data},headers);
  const call=(command,data,i,hooks)=>request(reader(command,data),i,hooks);
  async function exchange(patch={}){
    const r=await request(challenge());
    assert.equal(r.status,200);
    const {nonce}=JSON.parse(r.body);
    return post('/session/login',{nonce,proof:gateway.proof(connection,nonce,uid,patch)});
  }
  async function login(){
    const r=await request(await exchange());
    assert.equal(r.status,200);
    assert.match(r.headers['set-cookie'],/^__Host-bilim-[a-f0-9-]{36}=[a-f0-9-]+; Secure; HttpOnly; SameSite=Strict; Path=\/; Max-Age=900$/);
    headers.cookie=r.headers['set-cookie'].split(';')[0];
    headers['x-sandbox-csrf']=JSON.parse(r.body).csrf;
    const identified=await call('identify',{},1);
    assert.equal(identified.status,200);
    headers['x-sandbox-view']=JSON.parse(identified.body).view;
    assert(headers['x-sandbox-view']);
  }
  async function adopt(){
    const r=await call('adopt');
    assert.equal(r.status,200);
    return {leaseId:JSON.parse(r.body).leaseId};
  }
  return {request,exchange,headers,login,adopt,reader,call};
}

test('private route and all 25 manifest assets are guarded, including the frame',async()=>{
  const c=client('demo-assets');
  assert.equal((await gateway.request(0,'untrusted',get())).status,403);
  assert.equal((await c.request({...get(),origin:'http://bilim.invalid'})).status,403);
  for(const extra of [{host:'other.invalid'},{'x-forwarded-host':'other.invalid'},{forwarded:'test'}]){
    const r=get();
    Object.assign(r.headers,extra);
    assert.equal((await c.request(r)).status,403);
  }
  assert.equal(routes.length,25);
  assert.equal((await c.request(get())).body,shell);
  for(const route of routes.slice(1))assert.equal((await c.request(get(route))).status,403);
  await c.login();
  for(const route of routes){
    const r=await c.request(get(route,c.headers.cookie),1);
    assert.equal(r.status,200);
    assert.equal(r.headers['cache-control'],'no-store');
    assert.deepEqual(r.body,assets.get(route));
  }
  for(const route of ['/fixture.js','/manifest.json','/frame?test','/session/login'])
    assert.equal((await c.request(get(route,c.headers.cookie))).status,403);
  gateway.revoke('demo-assets');
  for(const route of routes.slice(1))assert.equal((await c.request(get(route,c.headers.cookie))).status,403);
});

test('consent, nonce binding, freshness, challenge rate and concurrent single use',async()=>{
  const c=client('demo-login'),other=client('demo-other');
  assert.equal((await c.request(challenge(false))).status,403);
  assert.equal((await other.request(await c.exchange())).status,401);
  const expired=await c.exchange();
  gateway.advance(60000);
  assert.equal((await c.request(expired)).status,401);
  const first=await c.exchange(),second=await c.exchange();
  const bad={...JSON.parse(first.raw),proof:JSON.parse(second.raw).proof};
  assert.equal((await c.request(post('/session/login',bad))).status,401);
  assert.equal((await c.request(first)).status,401);
  const login=await c.exchange();
  const race=await Promise.all([c.request(login),c.request(login,1)]);
  assert.deepEqual(race.map(r=>r.status).sort(),[200,401]);
  for(let i=0;i<3;i++)assert.equal((await c.request(challenge())).status,200);
  assert.equal((await c.request(challenge())).status,429);
});

test('verifier failures, disabled accounts, unknown and incomplete invitations fail closed',async()=>{
  let n=0;
  for(const patch of [{verified:false},{disabled:true},{revoked:true},{revoked:undefined},
    {expiresAt:gateway.now},{authenticatedAt:gateway.now-300001},{authenticatedAt:gateway.now+1},
    {provider:'other'},{issuer:'wrong'},{audience:'other'},{uid:'demo-unknown'},{name:''}]){
    const c=client('demo-assert'+n++);
    assert.equal((await c.request(await c.exchange(patch))).status,401);
  }
  for(const grant of [{enabled:false},{invited:false},{epoch:undefined},{epoch:-1}]){
    const c=client('demo-grant'+n++,grant);
    assert.equal((await c.request(await c.exchange())).status,401);
  }
});

test('require exact origin, JSON, body bound, private connection, session CSRF and issued view',async()=>{
  const c=client('demo-fields'),other=client('demo-second');
  await c.login();await other.login();
  assert.equal((await other.request(c.reader('profiles'))).status,401);
  for(const extra of [{origin:'null'},{origin:'https://other.invalid'},{'content-type':'text/plain'},
    {'x-sandbox-csrf':undefined},{'x-sandbox-csrf':other.headers['x-sandbox-csrf']}]){
    const r=c.reader('exit');
    Object.assign(r.headers,extra);
    assert.equal((await c.request(r)).status,403);
  }
  assert.equal((await c.call('post',{text:'x'.repeat(65536)})).status,413);
  assert.equal((await c.request({...c.reader('profiles'),raw:'{'})).status,400);
  const r=c.reader('profiles');
  r.headers['x-sandbox-view']=other.headers['x-sandbox-view'];
  assert.equal((await c.request(r)).status,401);
  assert.equal((await c.call('enter')).status,401);
  assert.equal((await c.call('unknown')).status,403);
  assert.equal((await c.call('exportAudit',{owner:true})).status,403);
  assert.equal((await c.call('post',{leaseId:'missing'})).status,401);
  assert.equal((await c.call('profiles')).status,200);
});

async function until(predicate){
  for(let i=0;i<500;i++){
    if(predicate())return;
    await wait(10);
  }
  assert.fail('Worker did not reach the expected barrier');
}

test('35 commands cross the real service entry checks for each of four role combinations',async()=>{
  let count=0,allowed=0;
  for(const owner of [false,true])for(const reviewer of [false,true]){
    const uid='demo-role'+count;
    const c=client(uid,{owner,reviewer});
    await c.login();
    const lease=await c.adopt();
    for(const [role,list] of Object.entries(commands))for(const command of list){
      const expected=role==='owner'?owner:role==='reviewer'?reviewer:true;
      const start=gateway.operations.length;
      const data={...lease,options:[],proposal:{}};
      if(command==='release')continue;
      const reply=c.call(command,data,count++%2);
      if(command==='watch'){
        await until(()=>gateway.watches.has(uid));
        gateway.watches.get(uid).finish({value:true});
      }
      const result=await reply;
      assert.equal(result.status,expected?200:403,command);
      if(expected)allowed++;
      if(command!=='watch')assert.equal(gateway.operations.slice(start).includes(command),expected,command);
      if(command==='adopt')lease.leaseId=JSON.parse(result.body).leaseId;
    }
    assert.equal((await c.call('release',lease,1)).status,200);
    count++;allowed++;
    assert.equal((await c.call('post',lease)).status,401);
  }
  assert.equal(count,140);
  assert.equal(allowed,126);
});

test('two workers refuse stale access before commit, after dispatch and on expiry',async()=>{
  const c=client('demo-write');
  await c.login();
  const lease=await c.adopt();
  const before=gateway.operations.length;
  const denied=await c.call('post',lease,1,{beforeCommit:()=>gateway.revoke('demo-write')});
  assert.equal(denied.status,401);
  assert.equal(gateway.operations.length,before);
  const grant=gateway.grants.get('demo-write');
  grant.enabled=true;
  for(const i of [0,1])assert.equal((await c.call('profiles',{},i)).status,401);
  const owner=client('demo-export',{owner:true});
  await owner.login();
  const exported=await owner.call('exportAudit',await owner.adopt(),0,{
    beforeDisclosure:()=>{gateway.grants.get('demo-export').owner=false;}
  });
  assert.equal(exported.status,401);
  assert.equal(exported.body,'{}');
  assert.equal((await owner.call('profiles',{},1)).status,401);
  const exp=client('demo-expiry');
  await exp.login();
  gateway.advance(899999);
  assert.equal((await exp.call('session')).status,200);
  gateway.advance(1);
  for(const i of [0,1])assert.equal((await exp.call('session',{},i)).status,401);
  await exp.login();
  assert.equal((await exp.call('profiles')).status,200);
});

test('six watches and eight occupied ordinary slots leave logout usable across workers',async()=>{
  const clients=[],waiting=[];
  for(let i=0;i<7;i++){
    const c=client('demo-pressure'+i);
    await c.login();
    const lease=await c.adopt();
    clients.push({c,lease});
    if(i<6)waiting.push(c.call('watch',lease,i%2));
  }
  await until(()=>gateway.watches.size===6);
  for(const {c,lease} of [clients[0],clients[6]])assert.equal((await c.call('watch',lease)).status,429);
  const {c}=clients[0];
  let unblock;
  const block=new Promise(resolve=>{unblock=resolve;});
  const pending=Array.from({length:8},(_,i)=>clients[6].c.call('profiles',{},i%2,{beforeCommit:()=>block}));
  try{
    await until(()=>gateway.active===14);
    assert.equal((await c.call('profiles')).status,429);
    const exit=await c.call('exit',{},1);
    assert.equal(exit.status,200);
    assert.match(exit.headers['set-cookie'],/Max-Age=0$/);
    assert.equal((await waiting[0]).status,401);
    assert.equal((await c.call('profiles')).status,401);
    gateway.revoke('demo-pressure1');
    assert.equal((await waiting[1]).status,401);
    gateway.advance(90000);
    for(const r of await Promise.all(waiting.slice(2)))assert.equal(r.status,200);
  }finally{unblock();}
  for(const r of await Promise.all(pending))assert.equal(r.status,200);
  assert.equal(gateway.active,0);
  assert.equal(gateway.watches.size,0);
});

test('new grant epoch rejects old login proofs, sessions and views on both workers',async()=>{
  const uid='demo-regrant',c=client(uid);
  await c.login();
  const pending=await c.exchange();
  const oldView=c.headers['x-sandbox-view'];
  gateway.grants.get(uid).epoch++;
  assert.equal((await c.request(pending)).status,401);
  for(const worker of [0,1])assert.equal((await c.call('session',{},worker)).status,401);
  await c.login();
  const r=c.reader('profiles');
  r.headers['x-sandbox-view']=oldView;
  assert.equal((await c.request(r,1)).status,401);
});

test('lease survives login expiry, stays bounded and cannot leak a stale reply',async()=>{
  const c=client('demo-resume');
  await c.login();
  const lease=await c.adopt();
  gateway.advance(900000);
  assert.equal((await c.call('renew',lease,1)).status,401);
  await c.login();
  assert.equal(JSON.parse((await c.call('session',{},1)).body).adoption.leaseId,lease.leaseId);
  const reply=await c.call('post',lease,0,{beforeDisclosure:async()=>{
    assert.equal((await c.call('release',lease,1)).status,200);
  }});
  assert.equal(reply.status,401);
  assert.equal(reply.body,'{}');
  const next=await c.adopt();
  const exit=await c.call('exit',{},1,{releaseUnavailable:true});
  assert.equal(exit.status,200);
  assert.equal((await c.call('post',next,0)).status,401);
  await c.login();
  assert.equal(JSON.parse((await c.call('session')).body).adoption.leaseId,next.leaseId);
  gateway.advance(1800000);
  await c.login();
  assert.equal(JSON.parse((await c.call('session')).body).adoption,null);
});

test('interactive fixture gates the original picker and only serves a self-contained child frame',async t=>{
  const {adapter,uid}=require('../../scripts/stage3/interface-access');
  const from='http://127.0.0.1:15169';
  assert.throws(()=>adapter(assets,origin));
  const app=adapter(assets,from);
  t.after(()=>app.gateway.close());
  const getFrame=cookie=>app.handle(1,{...get('/frame',cookie),frameNavigation:true});
  const context=cookie=>app.handle(0,post('/session/context',{},{cookie}));
  const shell=await app.handle(0,get());
  assert.match(shell.body,/id="continue" disabled/);
  assert(!shell.body.includes('id="profiles"'));
  assert.equal((await getFrame()).status,403);
  assert.equal((await context()).status,401);
  const {nonce}=JSON.parse((await app.handle(0,challenge())).body);
  assert.equal((await app.handle(0,post('/session/login',{nonce,uid:'other'}))).status,403);
  const login=await app.handle(1,post('/session/login',{nonce}));
  assert.equal(login.status,200);
  const cookie=login.headers['set-cookie'].split(';')[0];
  const csrf=JSON.parse((await context(cookie)).body).csrf;
  assert(csrf&&csrf===JSON.parse(login.body).csrf);
  assert.equal((await app.handle(1,post('/session/context',{},{cookie,origin:'null'}))).status,403);
  assert.equal((await app.handle(0,get('/frame',cookie))).status,403);
  assert.equal((await app.handle(0,get('/',cookie))).body,assets.get('/').toString());
  const picker=await app.handle(0,get('/picker.js',cookie));
  assert(picker.body===assets.get('/picker.js').toString().replaceAll(from,origin));
  const r=await getFrame(cookie);
  assert.equal(r.status,200);
  assert.equal(r.headers['cache-control'],'no-store');
  const policy=r.headers['content-security-policy'];
  assert(policy.includes("connect-src 'none'")&&policy.includes("frame-ancestors 'self'"));
  assert(policy!==(await getFrame(cookie)).headers['content-security-policy']);
  const names=Array.from(assets.get('/frame').toString().matchAll(/<script src="([^"]+)"/g),m=>m[1]);
  const embedded=Array.from(r.body.matchAll(/<script nonce="([^"]+)" src="data:text\/javascript;base64,([^"]+)"/g));
  assert.equal(embedded.length,16);
  assert.equal(embedded.length,names.length);
  for(const [i,[,key,body]] of embedded.entries()){
    assert(policy.includes("script-src 'nonce-"+key+"'"));
    const js=Buffer.from(body,'base64').toString();
    assert(js===assets.get(names[i]).toString().replaceAll(from,origin));
    assert(!js.includes(csrf)&&!js.includes(cookie)&&!js.includes(uid));
  }
  assert(!r.body.includes(csrf)&&!r.body.includes(cookie)&&!r.body.includes(uid));
  app.gateway.revoke(uid);
  assert.equal((await getFrame(cookie)).status,403);
  assert.equal((await context(cookie)).status,401);
  assert((await app.handle(0,get('/',cookie))).headers['set-cookie'].includes('Max-Age=0'));
});

test('transfer bridge keeps visitor identities separate and rechecks pending replies',async t=>{
  const {adapter}=require('../../scripts/stage3/interface-access');
  const from='http://127.0.0.1:15169';
  const calls=[];
  const create=async uid=>{
    const app=adapter(assets,from,{uid,reader:async(account,data,view)=>{
      calls.push([account,data.command,view]);
      if(data.command==='watch')app.gateway.revoke(uid);
      return {status:200,value:{changed:true}};
    }});
    t.after(()=>app.gateway.close());
    const {nonce}=JSON.parse((await app.handle(0,challenge())).body);
    const login=await app.handle(0,post('/session/login',{nonce}));
    const headers={cookie:login.headers['set-cookie'].split(';')[0],
      'x-sandbox-csrf':JSON.parse(login.body).csrf,'x-sandbox-view':'current'};
    return {app,request:command=>post('/reader',{command},headers)};
  };
  const a=await create('demo-transfera'),b=await create('demo-transferb');
  assert.equal((await b.app.handle(0,a.request('session'))).status,401);
  assert.equal((await a.app.handle(1,b.request('session'))).status,401);
  assert.equal(calls.length,0);
  const denied=await a.app.handle(0,a.request('watch'));
  assert.equal(denied.status,401);
  assert.equal(denied.body,'{}');
  assert.equal((await a.app.handle(0,a.request('session'))).status,401);
  assert.equal((await b.app.handle(1,b.request('session'))).status,200);
  assert.deepEqual(calls,[['demo-transfera','watch','current'],['demo-transferb','session','current']]);
});

test('a returning tab requires a new login and cannot mix the two browser sessions',async t=>{
  const {adapter}=require('../../scripts/stage3/interface-access');
  const uid='demo-transfera',epochs=[];
  const app=adapter(assets,'http://127.0.0.1:15169',{uid,reader:async(account,data,view,epoch)=>{
    assert.equal(account,uid);
    epochs.push(epoch);
    return {status:200,value:{}};
  }});
  t.after(()=>app.gateway.close());
  const exchange=async()=>{
    const {nonce}=JSON.parse((await app.handle(0,challenge())).body);
    return app.handle(1,post('/session/login',{nonce}));
  };
  const login=async()=>{
    const res=await exchange();
    assert.equal(res.status,200);
    return {cookie:res.headers['set-cookie'].split(';')[0],'x-sandbox-csrf':JSON.parse(res.body).csrf};
  };
  const read=(headers,i=0)=>app.handle(i,post('/reader',{command:'identify'},headers));
  const first=await login();
  assert.equal((await read(first)).status,200);
  app.gateway.revoke(uid);
  assert.equal((await exchange()).status,401);
  const cutoff=app.gateway.now;
  app.gateway.invite(uid,{epoch:3,withdrawal:{epoch:2,outcome:'released'},
    reinvitedAt:{toMillis:()=>cutoff}});
  assert.equal((await exchange()).status,401);
  app.gateway.advance(1);
  const fresh=await login();
  for(const worker of [0,1]){
    assert.equal((await read(first,worker)).status,401);
    const mixed=await read({...first,cookie:fresh.cookie},worker);
    assert.equal(mixed.status,403);
    assert.equal(mixed.headers['x-sandbox-reset'],'1');
    assert.equal((await read(fresh,worker)).status,200);
  }
  assert.deepEqual(epochs,[1,3,3]);
});

test('late expiry and sign-out can only clear their own login cookie',async t=>{
  const {adapter,uid}=require('../../scripts/stage3/interface-access');
  const app=adapter(assets,'http://127.0.0.1:15169');
  t.after(()=>app.gateway.close());
  async function login(){
    const {nonce}=JSON.parse((await app.handle(0,challenge())).body);
    const reply=await app.handle(1,post('/session/login',{nonce}));
    assert.equal(reply.status,200);
    return reply.headers['set-cookie'].split(';')[0];
  }
  const context=cookie=>app.handle(0,post('/session/context',{},{cookie}));
  const first=await login();
  const firstScope=JSON.parse((await context(first)).body).scope;
  app.gateway.revoke(uid);
  const delayed=await app.handle(0,get('/',first));
  assert.equal(delayed.headers['set-cookie'].split('=')[0],first.split('=')[0]);
  app.gateway.invite(uid,{epoch:3});
  const fresh=await login();
  const current=JSON.parse((await context(fresh)).body);
  assert(firstScope&&current.scope&&firstScope!==current.scope);
  assert(first.split('=')[0]!==fresh.split('=')[0]);
  for(const cookies of [[first,fresh],[fresh,first]]){
    const r=await context(cookies.join('; '));
    assert.equal(r.status,200);
    assert(JSON.parse(r.body).scope===current.scope);
  }
  assert.equal((await context(first)).status,401);
  assert.equal((await context(first.split('=')[0]+'='+fresh.split('=')[1])).status,401);
  assert.equal((await context(fresh+'; '+fresh)).status,401);
  const headers={cookie:fresh,'x-sandbox-csrf':current.csrf};
  const request=command=>app.handle(1,post('/reader',{command},headers));
  headers['x-sandbox-view']=JSON.parse((await request('identify')).body).view;
  const exit=await request('exit');
  const later=await login();
  assert.equal(exit.status,200);
  assert(exit.headers['set-cookie'].startsWith(fresh.split('=')[0]+'=;'));
  assert(!exit.headers['set-cookie'].startsWith(later.split('=')[0]+'='));
  assert.equal((await context(later)).status,200);
});

test('sandbox redraw updates all summary labels without replacing the buttons',()=>{
  const js=assets.get('/main.js').toString();
  const start=js.indexOf('const updateSummaryStrip =');
  const end=js.indexOf('const updateTopicListContainer',start);
  assert(start>=0&&end>start);
  const buttons=new Map(['chat','voting','tasks'].map(key=>['.summary-link[data-section="'+key+'"]',{}]));
  const strip=Object.freeze({querySelector:selector=>buttons.get(selector)});
  const document={querySelector:selector=>selector==='.summary-strip'?strip:null};
  const update=require('node:vm').runInNewContext(
    '(discussionsCount,activeIssuesCount,todoCount)=>{'+js.slice(start,end)+'updateSummaryStrip();}',
    {document,stage:{pending:()=>2}});
  for(const count of [1,2]){
    update(count,4,3);
    assert.deepEqual([...buttons.values()].map(button=>button.textContent),
      ['Discussions: '+count,'Active votes: 4 · Pending: 2','To Do: 3']);
  }
});
