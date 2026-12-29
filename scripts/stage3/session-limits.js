'use strict';
// Only the disposable policy-backed worker runtime calls these helpers.
const {randomUUID}=require('node:crypto');
const {hash}=require('../../functions/context-review');
const WATCH_MS=90000;
const MAX_TABS=3, MAX_STARTS=12;
// Finish a quiet request at the Pacific boundary so its successor
// must use the next day's ledger. Do not assume a fixed UTC offset.
function windowMs(now,day){
  const current=day(now);
  if(day(now+WATCH_MS)===current)return WATCH_MS;
  let lo=0,hi=WATCH_MS;
  while(hi-lo>1){
    const mid=Math.floor((lo+hi)/2);
    if(day(now+mid)===current)lo=mid;
    else hi=mid;
  }
  return hi;
}
function ticket(uid){
  return {account:hash(uid),id:randomUUID()};
}
// Admission and settlement already lock this daily ledger. Use the same
// writes for a bounded list per invited account. An interrupted server can
// strand a slot, but only until the deadline. Its budget stays charged.
function claim(row,token,now,windowMs=WATCH_MS){
  const account=row.watches?.[token.account]??{starts:[],open:[]};
  if(!Array.isArray(account.open)||!Array.isArray(account.starts)||
      !account.starts.every(Number.isSafeInteger)||
      !account.open.every(s=>s&&typeof s.id==='string'&&Number.isSafeInteger(s.until)))return false;
  const starts=account.starts.filter(t=>t>now-60000);
  const open=account.open.filter(s=>s.until>now);
  if(starts.length>=MAX_STARTS||open.length>=MAX_TABS)return false;
  token.deadline=now+windowMs;
  token.until=token.deadline+5000;
  starts.push(now);
  open.push({id:token.id,until:token.until});
  row.watches={...row.watches,[token.account]:{starts,open}};
  return true;
}
function release(row,token){
  const account=row.watches?.[token.account];
  if(account)account.open=account.open.filter(s=>s.id!==token.id);
}

// Collection groups also see unrelated subcollections. Match the complete
// digest path and recheck expiry in the same transaction before deleting.
// Logout replaces the session with a minimal marker without an expiry.
function expired(doc,now){
  const parts=doc.ref.path.split('/');
  if(parts[0]!=='sandboxWorkerSessions'||![2,4,6].includes(parts.length)||
      !parts.every((s,i)=>i%2===0||/^[a-f0-9]{64}$/.test(s)))return false;
  if(parts.length===2&&doc.get('active')!==true)return false;
  if(parts.length>=4&&parts[2]!=='views')return false;
  if(parts.length===6&&!['topics','pending'].includes(parts[4]))return false;
  const until=doc.get('until');
  return Number.isSafeInteger(until)&&until<=now;
}
function cleanup(db,reserve,counters){
  return ()=>reserve('cleanup',[48,0,48],()=>db.runTransaction(async tx=>{
    const now=Date.now(),remove=[];
    for(const source of [db.collectionGroup('pending'),db.collectionGroup('topics'),
      db.collectionGroup('views'),db.collection('sandboxWorkerSessions')]){
      const result=await tx.get(source.where('until','<=',now).limit(12));
      counters.reads+=Math.max(1,result.size);
      for(const doc of result.docs)if(expired(doc,now))remove.push(doc.ref);
    }
    for(const ref of remove){counters.deletes++;tx.delete(ref);}
    return remove.length;
  },{maxAttempts:1}));
}
module.exports={windowMs,ticket,claim,release,expired,cleanup,WATCH_MS};
