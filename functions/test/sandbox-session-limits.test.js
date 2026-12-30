'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {ticket,claim,release,expired,windowMs,WATCH_MS}=require('../../scripts/stage3/session-limits');

test('three watches per account span tabs and workers, aborted slot expires without refund',()=>{
  const row={used:[31,2,0]},start=123456789;
  const slots=Array.from({length:4},()=>ticket('viewer'));
  for(const token of slots.slice(0,3))assert(claim(row,token,start));
  assert(!claim(row,slots[3],start));
  assert(claim(row,ticket('other'),start));
  release(row,slots[0]);
  assert(claim(row,slots[3],start));
  assert(!claim(row,ticket('viewer'),slots[1].until-1));
  const next=ticket('viewer');
  assert(claim(row,next,slots[1].until));
  release(row,slots[1]);
  assert.deepEqual(row.watches[next.account].open,[{id:next.id,until:next.until}]);
  assert.deepEqual(row.used,[31,2,0]);
  assert(!JSON.stringify(row).includes('viewer'));
});
test('reconnects consume starts even on immediate release, recover after rolling minute',()=>{
  const row={};
  for(let i=0;i<12;i++){
    const token=ticket('user');
    assert(claim(row,token,1000+i));
    release(row,token);
  }
  assert(!claim(row,ticket('user'),60999));
  assert(claim(row,ticket('user'),61000));
  assert(!claim(row,ticket('user'),61000));
  assert(claim(row,ticket('user'),61001));
});
test('quiet waits shorten at Pacific midnight in summer and winter',()=>{
  const day=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(ms);
  for(const date of ['2031-01-02T08:00:00Z','2031-07-02T07:00:00Z']){
    const boundary=Date.parse(date);
    assert.equal(windowMs(boundary-23501,day),23501);
    assert.equal(windowMs(boundary,day),WATCH_MS);
    assert.equal(windowMs(boundary-1,day),1);
  }
});
test('cleanup requires an exact path, safe expiry and active root, never a logout marker',()=>{
  const id='a'.repeat(64),root='sandboxWorkerSessions/'+id,view=root+'/views/'+id;
  const check=(path,until=7,active=true)=>expired({ref:{path},get:k=>({active,until})[k]},7);
  for(const path of [root,view,view+'/topics/'+id,view+'/pending/'+id]){
    assert(check(path));
    assert(!check(path,8));
    assert(!check(path,null));
    assert(!check(path,'7'));
  }
  assert(!check(root,7,false));
  assert(!check(view+'/events/'+id));
  assert(!check('other/'+id+'/views/'+id));
  assert(!check(root+'/views/not-a-digest'));
});
