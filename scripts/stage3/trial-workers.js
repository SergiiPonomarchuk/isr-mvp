'use strict';
// Shared offline drivers only. Credentials travel to the two loopback workers in memory.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createHash}=require('node:crypto');
const {once}=require('node:events');
const {PROJECT}=require('../../functions/sandbox/operations');
const hash=x=>createHash('sha256').update(x).digest('hex');
const ports=[15169,15170];
const local=port=>'http://127.0.0.1:'+port;
const children=[];

async function start(cwd,port,manifest,claims){
  assert(ports.includes(port));
  const env={GCLOUD_PROJECT:PROJECT,FIRESTORE_EMULATOR_HOST:'127.0.0.1:18169',
    BILIM_DATABASE:'(default)',BILIM_PORT:String(port),BILIM_ORIGIN:local(port),
    BILIM_RUNTIME:'trial',BILIM_MANIFEST:hash(manifest)};
  for(const key of ['SystemRoot','TEMP','TMP'])if(process.env[key])env[key]=process.env[key];
  const proc=spawn(process.execPath,['--no-global-search-paths','server/scripts/stage3/candidate.js'],
    {env,cwd,windowsHide:true,stdio:['pipe','pipe','ignore']});
  children.push(proc);
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Startup timeout')),60000);
    proc.once('exit',()=>{clearTimeout(timer);reject(Error('Startup refused'));});
    proc.stdout.on('data',chunk=>{if(chunk.toString().includes('Ready')){clearTimeout(timer);resolve();}});
    proc.stdin.end(JSON.stringify(claims));
  });
}
async function send(v,data,view=v.view,port=v.port){
  assert(ports.includes(port));
  const response=await fetch(local(port)+'/reader',{method:'POST',redirect:'error',
    headers:{origin:local(port),'content-type':'application/json',cookie:v.cookie,'x-sandbox-view':view||''},
    body:JSON.stringify(data),signal:AbortSignal.timeout(110000)});
  const text=await response.text();
  return {status:response.status,value:text?JSON.parse(text):{}};
}

async function stopWorkers(){
  for(const proc of children.splice(0))if(proc.exitCode===null&&!proc.signalCode){
    const done=once(proc,'exit');
    proc.kill();
    await done;
  }
}
module.exports={hash,ports,start,send,stopWorkers};
