'use strict';
// Disposable offline package only. No local visitor, network sign-in or grant writer.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const digest=x=>createHash('sha256').update(x).digest('hex');
const project='demo-isr-sandbox',namespace='demo-isr-sandbox-default';
const lifetime=15*60*1000;

function target(env){
  assert.equal(env.GCLOUD_PROJECT,project);
  assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18169');
  assert.equal(env.BILIM_DATABASE,'(default)');
  assert.equal(env.BILIM_RUNTIME,'trial');
  assert(['15169','15170'].includes(env.BILIM_PORT));
  assert.equal(env.BILIM_ORIGIN,'http://127.0.0.1:'+env.BILIM_PORT);
  for(const key of ['FIREBASE_CONFIG','GOOGLE_APPLICATION_CREDENTIALS','GOOGLE_CLOUD_PROJECT',
    'FIREBASE_AUTH_EMULATOR_HOST','NODE_PATH','NODE_OPTIONS'])assert(!env[key]);
  return env.BILIM_ORIGIN;
}

// The independent exercise supplies a one-time list of synthetic login
// digests on stdin. It cannot assign roles or modify the server clock.
function logins(records){
  const table=new Map();
  assert(Array.isArray(records)&&records.length>0&&records.length<=24);
  for(const row of records){
    // Earlier fixtures all start at epoch 1. Never infer a newer grant
    // from a policy lookup when checking an old login.
    const tagged=Object.hasOwn(row,'invitationEpoch');
    assert.deepEqual(Object.keys(row).sort(),tagged?
      ['digest','invitationEpoch','issued','uid']:['digest','issued','uid']);
    const invitationEpoch=tagged?row.invitationEpoch:1;
    assert(Number.isSafeInteger(invitationEpoch)&&invitationEpoch>0);
    assert(/^demo-[a-z0-9]{1,24}$/.test(row.uid)&&typeof row.uid==='string');
    assert(typeof row.digest==='string'&&/^[0-9a-f]{64}$/.test(row.digest)&&!table.has(row.digest));
    assert(Number.isSafeInteger(row.issued)&&row.issued>0&&row.issued<=Date.now());
    table.set(row.digest,{uid:row.uid,name:'Synthetic '+row.uid,sessionId:row.digest,
      invitationEpoch,authenticatedAt:row.issued,
      expiresAt:row.issued+lifetime,verified:true,revoked:false,disabled:false,
      audience:project,issuer:'https://securetoken.google.com/'+project,provider:'google.com'});
  }
  return req=>{
    const cookie=req.headers.cookie;
    if(!/^bilim=[a-f0-9]{64}$/.test(cookie))return null;
    const record=table.get(digest(cookie));
    return record?.expiresAt>Date.now()?record:null;
  };
}

function assets(root,expected,origin){
  const raw=fs.readFileSync(path.join(root,'manifest.json'));
  assert.equal(digest(raw),expected);
  const m=JSON.parse(raw);
  assert.equal(m.mode,'trial');
  assert.equal(m.origin,'http://127.0.0.1:15169');
  assert.equal(path.join(root,m.entry),__filename);
  for(const [name,hash] of Object.entries(m.server))
    assert.equal(digest(fs.readFileSync(path.join(root,'server',name))),hash);
  return new Map(Object.entries(m.assets).map(([route,asset])=>{
    const bytes=fs.readFileSync(path.join(root,asset.file));
    assert.equal(digest(bytes),asset.sha256);
    return [route,/\.(png|jpg)$/.test(route)?bytes:bytes.toString().replaceAll(m.origin,origin)];
  }));
}

async function run(){
  const origin=target(process.env);
  const root=path.resolve(__dirname,'../../..');
  const files=assets(root,process.env.BILIM_MANIFEST,origin);
  const verify=logins(JSON.parse(fs.readFileSync(0,'utf8')));
  const {getFirestore}=require('firebase-admin/firestore');
  const {initializeApp}=require('firebase-admin/app');
  const {runtime,validLedger}=require('./cohort-runtime');
  const {pinned}=require('./generation');
  const {accountIdentity}=require('../stage2/account');
  const {service}=require('../stage2/service');
  const db=getFirestore(initializeApp({projectId:project}));
  const rt=runtime(db,namespace,Date.now,false,{requirePolicy:true,packed:true});
  const [marker,ledger]=await db.getAll(rt.marker,rt.ledger());
  assert(validLedger(ledger.data()));
  // Include both preflight reads and the bookkeeping operation itself.
  assert(await rt.record(2,0,true));
  assert(rt.shared&&rt.cleanup&&marker.get('version')===pinned&&!ledger.get('closed'));
  const authority=accountIdentity({verify,inviteOnly:true,
    async access(uid){
      const policy=(await db.collection('sandboxAccess').doc(uid).get()).data();
      return Number.isSafeInteger(policy?.epoch)?policy:null;
    },
    logout(req,res){res.setHeader('Set-Cookie','bilim=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/');}
  });
  const server=service(db,files,origin,authority,rt);
  server.on('error',()=>process.exit(1));
  server.listen(Number(process.env.BILIM_PORT),'127.0.0.1',()=>console.log('Ready'));
}
if(require.main===module)run().catch(()=>{console.error('Offline startup refused');process.exit(1);});
module.exports={target,logins,namespace,lifetime};
