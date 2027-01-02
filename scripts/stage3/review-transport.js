'use strict';
// Private IPC only. Each worker runs its installed review package.
// Synthetic pairs, the network tripwire and Chrome never enter either image.
const assert = require('node:assert/strict');
const {randomUUID: id} = require('node:crypto');
const {once} = require('node:events');
const {fork} = require('node:child_process');
const path = require('node:path');
const {target, consent} = require('./proof-policy');
const {origin} = target, host = new URL(origin).host;
const {renderAsset} = require('./interface-access');
const {shell} = require('./access-rehearsal');
const {restrictConnections} = require('./shared-check');
const {inspect} = require('./review-build');
const {category} = require('./hour-costs');
const {originalAssets} = require('./authenticated-entry');

async function serve() {
  const index = Number(process.argv[2]);
  const {revision} = inspect(process.cwd(), index);
  const blocked = restrictConnections();
  const installed = require('node:module').createRequire(path.join(process.cwd(),'package.json'));
  const {initializeApp, deleteApp} = installed('firebase-admin/app');
  const {getFirestore, Query} = installed('firebase-admin/firestore');
  const {reviewEntry} = installed('./server/scripts/stage3/shared-entry');
  const app = initializeApp({projectId:'demo-isr-sandbox'});
  const db = getFirestore(app);
  const meter = require('./worker-observer').observe(db,Query);
  const site = reviewEntry(db);
  process.on('message',async ({seq,req,trusted,stats,cleanup})=>{
    try {
      const result = stats ? {totals:meter.totals,buckets:meter.buckets,outcomes:meter.outcomes,stale:meter.stale,refused:blocked(),cpu:process.cpuUsage(),rss:process.memoryUsage().rss} :
        await meter.measure(category(req,cleanup),async () =>
          cleanup ? {removed:await site.cleanup()} : site.request(trusted,req));
      process.send({seq,result});
    } catch { process.send({seq,fault:true}); }
  });
  process.send({revision});
  await once(process,'disconnect');
  meter.close();
  await deleteApp(app);
}

async function start(cwd,index) {
  const {revision,m,read} = inspect(cwd,index);
  const assets = originalAssets(m,read);
  const env = {METADATA_SERVER_DETECTION:'none',GCLOUD_PROJECT:'demo-isr-sandbox',
    FIRESTORE_EMULATOR_HOST:'127.0.0.1:18169'};
  for(const k of ['NODE_PATH','TEMP','TMP','SystemRoot']) if(process.env[k])env[k]=process.env[k];
  const p = fork(__filename,[String(index)],{cwd,env,windowsHide:true,stdio:['ignore','inherit','ignore','ipc']});
  const pending = new Map();
  const finish = (seq,result) => {
    const done=pending.get(seq);
    if(done){pending.delete(seq);done(result);}
  };
  p.on('exit',()=>{for(const seq of pending.keys())finish(seq);});
  try {
    const ready=await Promise.race([once(p,'message',{signal:AbortSignal.timeout(45000)}),once(p,'exit')]);
    assert.equal(ready[0]?.revision,revision);
  } catch(error){p.kill();throw error;}
  p.on('message',({seq,result})=>finish(seq,result));
  const ask = msg => new Promise((resolve,reject)=>{
    const seq=id();
    const timeout=setTimeout(()=>finish(seq),125000);
    pending.set(seq,r=>{
      clearTimeout(timeout);
      r?resolve(r):reject(Error('Review worker unavailable'));
    });
    p.send({...msg,seq});
  });
  return {assets, ask, async stop(){
    if(!p.connected)return;
    const done=once(p,'exit');
    p.disconnect();
    await done;
  }};
}

const pair = uid => ({uid,name:'Synthetic visitor',subject:'synthetic-edge-'+uid,notice:consent,
  owner:false,reviewer:false,state:'active',enabled:true,invited:true,epoch:1,
  revoked:false,disabled:false,validAfter:0,after:Date.now()-10000});
function trusted(v,cookie) {
  const {uid,context}=v;
  const now=Math.floor(Date.now()/1000);
  const valid={verified:true,iat:now,exp:now+3600};
  const p=pair(uid);
  return {uid,context,cookie,iap:{...valid,iss:target.iapIssuer,aud:target.iapAudience,sub:p.subject},
    proof:{...valid,iss:target.authIssuer,aud:target.authAudience,uid,jti:id(),name:p.name,
      provider:'google.com',auth_time:now,disabled:false,revoked:false}};
}
async function call(worker,v,command,data={},status=200) {
  const req={origin,path:'/reader',top:true,method:'POST',raw:JSON.stringify({command,...data}),
    headers:{host,origin,'content-type':'application/json','x-sandbox-csrf':v.csrf,'x-sandbox-view':v.view}};
  const r=await worker.ask({trusted:trusted(v,v.cookie),req});
  if(r.status!==status)console.log('Unexpected status',command,r.status,'expected',status);
  assert.equal(r.status,status);
  return r.value;
}

async function route(worker,v,request) {
  const url=new URL(request.url()),frame=request.frame(),main=frame.page().mainFrame();
  assert.equal(url.origin,origin);
  const {cookie:raw='',...headers}=await request.allHeaders();
  const matches=raw.split(/; */).filter(k=>k.startsWith('__Host-bilim-'));
  let cookie;
  if(matches.length===1){
    const [scope,secret]=matches[0].slice('__Host-bilim-'.length).split('=');
    cookie={scope,secret};
  }
  const req={origin,path:url.pathname+url.search,method:request.method(),top:frame===main,
    frameNavigation:request.isNavigationRequest()&&frame.parentFrame()===main,
    headers:{...headers,host},raw:request.postData()||''};
  const r=await worker.ask({req,trusted:trusted(v,cookie)});
  const policy={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
  if(r.asset||r.shell)return renderAsset(worker.assets,origin,req,{
    status:200,headers:policy,body:r.shell?shell:worker.assets.get(req.path)});
  if(r.cookie){
    v.cookie=r.cookie;
    policy['set-cookie']='__Host-bilim-'+r.cookie.scope+'='+r.cookie.secret+
      '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=900';
  }
  if(r.reset)policy['x-sandbox-reset']='1';
  if(r.value?.csrf)v.csrf=r.value.csrf;
  if(r.value?.view){v.view=r.value.view;v.until=r.value.until;}
  return {status:r.status,body:JSON.stringify(r.value||{}),headers:{...policy,'content-type':'application/json'}};
}

module.exports={start,route,pair,call,origin};
if(require.main===module&&process.send)serve().catch(e=>{
  console.error('Isolated package failure',e.code || e.name);
  process.exit(1);
});
