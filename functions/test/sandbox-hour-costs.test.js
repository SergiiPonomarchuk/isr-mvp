'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
process.env.NODE_PATH = [path.resolve(__dirname, '../node_modules'), process.env.NODE_PATH]
  .filter(Boolean).join(path.delimiter);
require('node:module').Module._initPaths();
const {category, collect, headroom} = require('../../scripts/stage3/hour-costs');
const {observe} = require('../../scripts/stage3/worker-observer');

test('hour report groups only allowlisted labels and never request values', () => {
  assert.equal(category(undefined, true), 'cleanup');
  for (const path of ['/session/challenge','/session/login']) assert.equal(category({path}), 'sign-in');
  assert.equal(category({path:'/session/context'}), 'context');
  assert.equal(category({path:'/img/example'}), 'page');
  const reader = raw => category({path:'/reader',raw});
  assert.equal(reader('{'), 'malformed');
  for (const value of ['__proto__','custom',null,['watch']])
    assert.equal(reader(JSON.stringify({command:value})), 'other-reader');
  for (const command of ['dashboard','session','watch','renew','profiles'])
    assert.equal(reader(JSON.stringify({command})), command);
});

test('overlapping reads and notifications keep their original request categories', async t => {
  let notify;
  class Query {
    constructor(firestore) { this.firestore = firestore; }
    async get() { return {size:0}; }
  }
  class Doc {
    constructor(firestore) { this.firestore = firestore; }
    onSnapshot(accept) { notify=accept; }
    async set() {}
    async update(conflict) { if (conflict) throw Object.assign(Error('stale'),{code:9}); }
  }
  const db = {
    doc:() => new Doc(db), getAll:async () => [1,2],
    runTransaction:work => work({get:async () => ({}), getAll:async () => [1,2], delete(){}})
  };
  const meter = observe(db, Query);
  t.after(() => meter.close());
  const doc = db.doc();
  let release;
  const gate = new Promise(resolve => {release=resolve;});
  const watch = meter.measure('watch',async () => {
    doc.onSnapshot(()=>{});
    await gate;
    await db.getAll();
    await assert.rejects(doc.update(true), /stale/);
    await doc.update(false);
  });
  await meter.measure('cleanup',async () => {
    notify({});
    release();
    await new Query(db).get();
    await new Query({}).get(); // Fixture client is excluded.
    await db.runTransaction(async tx => {await tx.get();await tx.getAll();tx.delete();});
    await doc.set();
  });
  await watch;
  assert.equal(meter.stale,1);
  assert.deepEqual(meter.buckets.watch,[1,3,1,0]);
  assert.deepEqual(meter.buckets.cleanup,[1,4,1,1]);
  assert.deepEqual(meter.totals,[7,2,1]);
});

test('hour settlement sums all workers and protects the three recovery reserves', () => {
  const report={};
  collect(report,{session:[1,7,2,0]});
  collect(report,{session:[1,5,1,0],cleanup:[1,3,1,2]});
  assert.deepEqual(report.session,[2,12,3,0]);
  assert.deepEqual(headroom(report,[15,4,2]),{
    ceiling:[40000,16000,16000], remaining:[39985,15996,15998], ordinary:[39785,15796,15798]
  });
  assert.throws(() => headroom(report,[14,4,2]),/Unattributed/);
  const atLimit = [39800,15800,15800];
  assert.deepEqual(headroom({total:[1,...atLimit]},atLimit).ordinary,[0,0,0]);
  for (const i of [0,1,2]) {
    const over = atLimit.slice();
    over[i]++;
    assert.throws(() => headroom({total:[1,...over]},over));
  }
});

test('late notifications and overlapping refusals accrue once to the settled status',async t=>{
  let notify,release;
  class Query { async get(){return {size:2};} }
  class Doc {
    constructor(firestore){this.firestore=firestore;}
    onSnapshot(accept){notify=accept;}
    async set(){}
  }
  const db={doc:()=>new Doc(db),getAll:async()=>[1,2],runTransaction:()=>{}};
  const meter=observe(db,Query);
  t.after(()=>meter.close());
  const gate=new Promise(resolve=>{release=resolve;});
  const old=meter.measure('watch',async()=>{
    db.doc().onSnapshot(()=>{});
    await gate;
    await db.getAll();
    return {status:401};
  });
  await meter.measure('watch',async()=>{
    notify();
    await db.doc().set();
    return {status:200};
  });
  release();
  assert.equal((await old).status,401);
  await meter.measure('cleanup',async()=>{notify();return {removed:0};});
  for(const status of [403,429,429])await meter.measure('detail',async()=>{
    await db.getAll();
    return {status};
  });
  assert.deepEqual({...meter.outcomes},{ok:[2,0,1,0],'watch-401':[1,4,0,0],
    'detail-403':[1,2,0,0],'detail-429':[2,4,0,0]});
  assert.deepEqual(meter.buckets.watch,[2,4,1,0]);
  assert.deepEqual(headroom(meter.outcomes,meter.totals),headroom(meter.buckets,meter.totals));
  await assert.rejects(meter.measure('session',async()=>{throw Error('transport');}),/transport/);
  assert.deepEqual(meter.outcomes.unexpected,[1,0,0,0]);
});
