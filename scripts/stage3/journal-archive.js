'use strict';
// Operator-side files for the synthetic emulator only. Nothing here is
// imported by a worker. DPAPI binds each protected block to CurrentUser.
// A caller must supply the expected pins independently of the files.
const fs = require('node:fs'), path = require('node:path');
const {randomUUID,createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const {gzipSync,gunzipSync} = require('node:zlib');
const {canonical,decode} = require('./review-backup');
const target = 'demo-isr-sandbox/(default)';
const max = 2*1024*1024;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const ensure = condition => { if(!condition)throw Error('Invalid recovery evidence'); };
const pin = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

function protect(blocks,open=false){
  ensure(process.platform==='win32' && process.env.SystemRoot);
  const method=open?'Unprotect':'Protect';
  // Input and output are pipes. Never put a payload, passphrase or key
  // in a command line, environment variable, diagnostic or temporary file.
  const program=[
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName System.Security",
    "while($null -ne ($line=[Console]::ReadLine())){",
    "$raw=[Convert]::FromBase64String($line)",
    "$out=[Security.Cryptography.ProtectedData]::"+method+"($raw,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)",
    "[Console]::WriteLine([Convert]::ToBase64String($out))",
    "}"
  ].join('\n');
  const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const answer=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',program],{
    windowsHide:true,input:blocks.map(b=>b.toString('base64')).join('\n')+'\n',
    encoding:'utf8',maxBuffer:32*1024*1024,timeout:60000});
  ensure(answer.status===0);
  const output=answer.stdout.trim().split(/\r?\n/).map(s=>Buffer.from(s,'base64'));
  ensure(output.length===blocks.length&&output.every(b=>b.length>0&&b.length<=max));
  return output;
}
function write(file,bytes){
  const fd=fs.openSync(file,'wx',0o600);
  try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
}
function read(file){
  const stat=fs.lstatSync(file);
  ensure(stat.isFile()&&stat.size>0&&stat.size<=max);
  return fs.readFileSync(file);
}
const pageName=(dir,i)=>path.join(dir,'changes-'+i+'.bin');
const encode=row=>gzipSync(canonical(row));
const unpack=data=>JSON.parse(gunzipSync(data,{maxOutputLength:max}),decode);
const entriesPerPage=20;

function snapshot(rows,base,dir,register){
  ensure(pin(base));
  const entries=Object.entries(rows).sort(([a],[b])=>a<b?-1:a>b?1:0);
  ensure(entries.length>0&&entries.length<400);
  const run=randomUUID(),blocks=[];
  for(let i=0;i<entries.length;i+=entriesPerPage){
    const data={run,seq:blocks.length,entries:entries.slice(i,i+entriesPerPage)};
    ensure(Buffer.byteLength(canonical(data))<=max);
    blocks.push(encode(data));
  }
  const pages=protect(blocks);
  const manifest=Buffer.from(canonical({v:1,target,run,base,count:entries.length,
    pages:pages.map(sha),content:sha(canonical(rows))}));
  const journal=sha(manifest);
  // This drill knows exactly one confirmed removal. Missing or unknown
  // decisions must never be interpreted as permission to restore everything.
  const [decision]=protect([encode({v:1,target,run,base,journal,withdrawals:['synthetic-hour4']})]);
  fs.mkdirSync(dir);
  fs.mkdirSync(register);
  pages.forEach((b,i)=>write(pageName(dir,i),b));
  write(path.join(register,'withdrawals.bin'),decision);
  write(path.join(dir,'manifest.json'),manifest);
  return {journal,register:sha(decision)};
}

function verify(base,dir,register,expected,load=read,transform=protect,exists=fs.existsSync){
  ensure(pin(base)&&pin(expected.journal)&&pin(expected.register));
  const raw=load(path.join(dir,'manifest.json'));
  ensure(sha(raw)===expected.journal);
  const m=JSON.parse(raw);
  ensure(m.v===1&&m.target===target&&m.base===base&&typeof m.run==='string'&&
    Number.isSafeInteger(m.count)&&m.count>0&&m.count<400&&Array.isArray(m.pages)&&
    m.pages.length===Math.ceil(m.count/entriesPerPage));
  const decision=load(path.join(register,'withdrawals.bin'));
  const laterFile=path.join(register,'later.bin');
  const decisions=[decision];
  if(exists(laterFile))decisions.push(load(laterFile));
  ensure(sha(Buffer.concat(decisions))===expected.register);
  const pages=m.pages.map((digest,i)=>{
    const bytes=load(pageName(dir,i));
    ensure(sha(bytes)===digest);
    return bytes;
  });
  const [registration,...clear]=transform([...decisions,...pages],true).map(unpack);
  ensure(registration.v===1&&registration.target===target&&registration.base===base&&
    registration.run===m.run&&registration.journal===expected.journal&&
    Array.isArray(registration.withdrawals)&&registration.withdrawals.length===1&&
    registration.withdrawals[0]==='synthetic-hour4');
  const actors=[...registration.withdrawals];
  if(decisions.length===2){
    const later=clear.shift();
    ensure(later.v===1&&later.target===target&&later.base===base&&later.run===m.run&&
      later.predecessor===sha(decision)&&later.journal===expected.journal&&
      Array.isArray(later.withdrawals)&&later.withdrawals.length===1&&
      later.withdrawals[0]==='synthetic-hour5');
    actors.push(later.withdrawals[0]);
  }
  const rows={};
  clear.forEach((page,i)=>{
    ensure(page.run===m.run&&page.seq===i&&Array.isArray(page.entries)&&
      page.entries.length===Math.min(entriesPerPage,m.count-i*entriesPerPage));
    for(const [key,value] of page.entries){
      ensure(typeof key==='string'&&key.includes('/')&&!Object.hasOwn(rows,key));
      rows[key]=value;
    }
  });
  ensure(Object.keys(rows).length===m.count&&sha(canonical(rows))===m.content);
  return {rows,actors,run:m.run,pages:m.pages.length};
}
// Append this fixture's later, independently confirmed post withdrawal.
// Keep the previous sealed decision. Never replace or edit the backup.
function appendWithdrawal(base,dir,register,expected){
  const prior=verify(base,dir,register,expected);
  ensure(prior.actors.length===1);
  const actor='synthetic-hour5';
  const events=Object.entries(prior.rows).filter(([k,v])=>
    k.startsWith('sandboxActivity/')&&v.accountUid===actor);
  ensure(events.length===1&&events[0][1].kind==='thread.post');
  const raw=read(path.join(register,'withdrawals.bin'));
  ensure(sha(raw)===expected.register);
  const [later]=protect([encode({v:1,target,base,run:prior.run,journal:expected.journal,
    predecessor:expected.register,withdrawals:[actor]})]);
  write(path.join(register,'later.bin'),later);
  const current={journal:expected.journal,register:sha(Buffer.concat([raw,later]))};
  ensure(verify(base,dir,register,current).actors.length===2);
  return current;
}

module.exports={snapshot,verify,appendWithdrawal,read,protect};
