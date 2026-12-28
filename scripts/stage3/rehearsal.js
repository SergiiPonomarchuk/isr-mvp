'use strict';
// Test harness only. Never part of either runtime package.
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {build}=require('./build');
const project='demo-isr-sandbox';
const port=15149;
const origin='http://127.0.0.1:'+port;
const profiles=['1016','8418','1'];
const sessions=new Map();
const accounts=new Map();
const authority={
  inviteOnly:true,
  verify(req){
    const cookie=(req.headers.cookie||'').split('; ').find(v=>v.startsWith('simulation='));
    return sessions.get(cookie?.slice(11));
  },
  access:uid=>accounts.get(uid),
  logout(req,res,subject){
    for(const [key,value] of sessions)if(value.uid===subject.uid && JSON.stringify([value.uid,value.sessionId])===subject.key)
      sessions.delete(key);
  }
};
function enroll(id){
  assert(profiles.includes(id));
  const key=randomUUID();
  const uid='synthetic-'+id;
  sessions.set(key,{verified:true,uid,sessionId:randomUUID(),name:'Trial account '+(id==='1'?'B':'A'),
    audience:project,issuer:'https://securetoken.google.com/'+project,provider:'google.com',
    expiresAt:Date.now()+3600000,disabled:false,revoked:false});
  if(!accounts.has(uid))accounts.set(uid,{enabled:true,invited:true,owner:id==='1',reviewer:id==='1'});
  return key;
}
async function signIn(page,id){
  const key=enroll(id);
  await page.context().addCookies([{url:origin,name:'simulation',value:key,httpOnly:true,sameSite:'Strict'}]);
  await page.goto(origin);
  await page.locator('#profiles').waitFor();
}
async function seed(db){
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18149');
  assert.equal(process.env.GCLOUD_PROJECT,project);
  assert.equal(db.projectId,project);
  assert.equal((await db.listCollections()).length,0,'Disposable database must be empty');
  const batch=db.batch();
  const source='stage4-public';
  const weights={'1016':3,'8418':3,'1':4};
  for(const id of profiles){
    batch.create(db.doc('users/'+id),{uid:Number(id),displayName:'Resident '+id,sandboxEligible:true,
      socialRelations:[],skills:[],birthDate:'1990-01-01',geography:[{type:'home',geo:[47.594,7.614]}]});
    batch.create(db.doc('microcommunity_members/'+source+'_'+id),{user_id:Number(id),
      microcommunity_id:source,displayName:'Resident '+id,relevance_score:.8,expertise_score:.5,isr_score:weights[id]});
  }
  batch.create(db.doc('microcommunities/'+source),{issue_id:source,microcommunity_id:source,member_count:3});
  batch.create(db.doc('discussions/'+source),{topic:'Bilim square lighting',creator_uid:'1016',
    created_at:new Date().toISOString(),ends:'2026-12-09',isr_scores:weights,participants:profiles,message_count:0});
  batch.create(db.doc('users/9000'),{uid:9000,displayName:'Resident 9000',sandboxEligible:true,
    socialRelations:[],skills:[],birthDate:'1990-01-01',geography:[{type:'home',geo:[47.5,7.5]}]});
  await batch.commit();
}
function server(db,dir){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  assert.equal(manifest.mode,'account');
  for(const [file,digest] of Object.entries(manifest.server)){
    const content=fs.readFileSync(path.join(dir,'server',file));
    assert.equal(createHash('sha256').update(content).digest('hex'),digest);
  }
  const files=new Map();
  for(const [route,{file,sha256}] of Object.entries(manifest.assets)){
    const bytes=fs.readFileSync(path.join(dir,file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256);
    files.set(route,bytes);
  }
  return require(path.resolve(dir,'server/scripts/stage2/account.js')).accountServer(db,files,origin,authority);
}
async function prepare(db){
  const out=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'bilim-identity-'));
  for(const mode of ['local','account']){
    const dir=path.join(out,mode);
    const m=build(dir,mode,port);
    console.log(mode,Object.keys(m.assets).length,'client assets',Object.keys(m.server).length,'server files');
    require(path.join(dir,'server/scripts/stage2/'+mode+'.js'));
  }
  await seed(db);
  return path.join(out,'account');
}
async function profile(visitor){
  const link=visitor.frame.locator('#menu [data-section=profile]');
  await visitor.frame.locator('#menu-button').click();
  await link.click();
  await visitor.get('button[data-decision]').first().click();
  await visitor.frame.locator('dialog [name=nationality]').fill('Bilim exercise');
  await visitor.frame.locator('dialog').getByRole('button',{name:'Save',exact:true}).click();
  await visitor.get('li').filter({hasText:'Nationality: Bilim exercise'}).waitFor();
  await visitor.page.reload();
  await visitor.frame.locator('.summary-link:visible').first().waitFor();
}
module.exports={authority,accounts,sessions,enroll,origin,port,server,prepare,profile,signIn};
