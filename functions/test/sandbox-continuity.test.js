'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../scripts/stage2/session.js'),'utf8');

test('local renew updates only the current lease and never extends the session',()=>{
  const {renew}=require('../../scripts/stage2/signals').signals();
  const visitor={until:30,topics:new Map([['a',{leaseId:'one',expiresAt:10}],['b',{leaseId:'two',expiresAt:12}]])};
  renew(visitor,{leaseId:'one',expiresAt:50});
  assert.equal(visitor.topics.get('a').expiresAt,30);
  assert.equal(visitor.topics.get('b').expiresAt,12);
});

async function client(failure){
  let renew,resets=0;
  const elements=[];
  const listeners={},seen=[],delays=[],messages=[];
  const contentWindow={postMessage:value=>messages.push(value)};
  const window={addEventListener:(k,v)=>{listeners[k]=v;}};
  const document={documentElement:{},body:{dataset:{mode:'sandbox-reader',project:'demo-isr-sandbox'},append(el){elements.push(el);}},
    querySelector:()=>({}),createElement:()=>({contentWindow,remove(){this.removed=true;},setAttribute(){},append(...children){this.children=children;}}),addEventListener(k,v){listeners[k]=v;},
    head:{append:s=>s.onload()}};
  const expiresAt=Date.now()+600000;
  const response=value=>({ok:true,status:200,json:async()=>value});
  async function fetch(url,{body}){
    const data=JSON.parse(body);
    if(data.command==='identify')return response({view:'test',until:expiresAt});
    if(data.command==='adopt')return response({leaseId:'one',expiresAt});
    seen.push(data);
    return failure(seen.length);
  }
  await vm.runInNewContext(source,{document,window,fetch,TypeError,AbortController,
    location:{origin:'http://127.0.0.1:5118',replace(){resets++;}},BroadcastChannel:class{},
    setTimeout(fn,ms){if(ms<=4000){delays.push(ms);queueMicrotask(fn);}},
    setInterval(fn){renew=fn;},clearTimeout(){},clearInterval(){}});
  await window.readerSession.auth.onAuthStateChanged(()=>{});
  void window.readerSession.call({command:'adopt'});
  await new Promise(resolve=>setImmediate(resolve));
  const send=command=>listeners.message({source:contentWindow,origin:'null',data:{command,topicId:'garden',version:7}});
  return {elements,listeners,document,expiresAt,send,seen,delays,messages,renew,resets:()=>resets,clear:listeners.pagehide};
}
test('unavailable watches stop after three retries at one, two and four seconds',async()=>{
  const c=await client(()=>({status:503,ok:false}));
  await c.send('watch');
  assert.deepEqual(c.delays,[1000,2000,4000]);
  assert.equal(c.seen.length,4);
  assert(c.seen.every(x=>x.version===7&&x.leaseId==='one'));
});
test('a broken response body resumes from the last displayed version once',async()=>{
  const c=await client(n=>({ok:true,status:200,json:async()=>{
    if(n===1)throw new TypeError('connection lost');
    return {changed:true};
  }}));
  await c.send('watch');
  assert.equal(c.seen.length,2);
  assert.equal(c.messages.length,1);
  assert.equal(c.messages[0].event,'refresh');
});
test('no retries on revoked, refused or exhausted watches or uncertain posts',async()=>{
  for(const status of [401,403,429]){
    const c=await client(()=>({ok:false,status}));
    await c.send('watch');
    assert.equal(c.seen.length,1);
  }
  const c=await client(()=>{throw new TypeError('lost');});
  await c.send('post');
  assert.equal(c.seen.length,1);
});

test('lost renewal reconciles by session only and accepts the original or extended lease',async()=>{
  for(const extension of [0,600000]){
    const c=await client(n=>{
      if(n===1)throw new TypeError('lost');
      if(n===2)return {ok:false,status:503};
      return {ok:true,json:async()=>({adoption:{leaseId:'one',expiresAt:Date.now()+600000+extension}})};
    });
    await c.renew();
    assert.deepEqual(c.seen.map(x=>x.command),['renew','session','session']);
    assert.equal(c.resets(),0);
  }
});
test('renewal recovery stops at refusal, replacement, expiry or three failed reads',async()=>{
  for(const status of [401,403,429,503]){
    const c=await client(()=>({ok:false,status}));
    await c.renew();
    const expected=status===503?['renew','session','session','session']:
      status===429?['renew','session']:['renew'];
    assert.deepEqual(c.seen.map(x=>x.command),expected);
    assert.equal(c.resets(),1);
  }
  for(const adoption of [null,{leaseId:'two',expiresAt:Date.now()+600000},{leaseId:'one',expiresAt:1},{leaseId:'one'}]){
    const c=await client(n=>n===1?{ok:false,status:503}:{ok:true,json:async()=>({adoption})});
    await c.renew();
    assert.equal(c.resets(),1);
    assert.equal(c.seen.length,2);
  }
  const c=await client(()=>{c.clear();throw new TypeError('offline');});
  await c.renew();
  assert.equal(c.seen.length,1);
  assert.equal(c.resets(),0);
});

test('quota refusal checks the existing lease once and keeps only the same active view',async()=>{
  for(const same of [true,false]){
    const c=await client(n=>n===1?{ok:false,status:429}:
      {ok:true,json:async()=>({adoption:{leaseId:same?'one':'other',expiresAt:c.expiresAt}})});
    await c.renew();
    assert.deepEqual(c.seen.map(x=>x.command),['renew','session']);
    assert.equal(c.resets(),same?0:1);
  }
});
test('temporary detail and post failures retain the current frame without resubmitting',async()=>{
  for(const status of [429,503]){
    const c=await client(()=>({ok:false,status}));
    await c.send('post');
    await c.send('detail');
    assert.deepEqual(c.seen.map(x=>x.command),['post','detail']);
    assert.equal(c.messages.length,2);
    for(const {result} of c.messages){
      assert(result.refused);
      assert.equal(result.limited,status===429);
      assert.equal(result.interrupted,status===503);
    }
    assert.equal(c.resets(),0);
    assert(!c.elements[0].removed);
    c.clear();
    assert(c.elements[0].removed);
  }
});

test('quota pause blocks focus bursts and double resume, checks the lease and retains the displayed version',async()=>{
  const c=await client(n=>n===2?{ok:true,json:async()=>({adoption:{leaseId:'one',expiresAt:c.expiresAt}})}:
    {ok:false,status:429});
  await c.send('watch');
  const notice=c.elements.at(-1);
  assert.equal(notice.id,'notification-pause');
  c.listeners.focus();
  assert.equal(c.messages.length,0);
  const resume=notice.children[1].onclick;
  await Promise.all([resume(),resume()]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(c.seen.map(x=>x.command),['watch','session','watch']);
  assert.equal(c.seen[2].version,7);
  assert.equal(notice.removed,true);
  assert.equal(c.elements.at(-1).id,'notification-pause');
  c.clear();
  assert.equal(c.elements.at(-1).removed,true);
});
test('revoked resume clears the notice and never reads a topic',async()=>{
  const c=await client(n=>({ok:false,status:n===1?429:401}));
  await c.send('watch');
  const notice=c.elements.at(-1);
  await notice.children[1].onclick();
  assert.equal(notice.removed,true);
  assert.equal(c.resets(),1);
  assert.deepEqual(c.seen.map(x=>x.command),['watch','session']);
});
test('a session result from before freeze cannot reveal the returning frame',async()=>{
  let finish;
  const c=await client(()=>new Promise(resolve=>{finish=resolve;}));
  const frame=c.elements[0];
  c.listeners.freeze();
  c.listeners.resume();
  c.listeners.freeze();
  finish({ok:true,json:async()=>({adoption:{leaseId:'one',expiresAt:c.expiresAt}})});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(frame.hidden,true);
  assert.equal(c.messages.length,0);
});
