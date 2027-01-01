'use strict';
// Compose an offline review overlay on two installed trial payloads.
// Pin both applications, the exact dependency lock and the only allowed
// difference. No cloud launcher, verifier doubles or operator driver.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const digest = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const pins = [
  '819bd836a4d2af581bcabb6dc9dcc699b15ab131365a07585ebc30691735aa35',
  'd7dadc124fbf5f7f9421a04dd7974063857879cb05fec843c2573284311741aa'
];
const previousReview = '8ac0eb7e7a38c7e705b2846be318398b4b316b9302f4a2982c54620274ecd239';
const adapter = ['routes', 'proof-policy', 'entry-worker', 'shared-entry', 'admission'];
function inspect(dir, index) {
  const read = file => fs.readFileSync(path.join(dir,file));
  const bytes = read('manifest.json');
  assert.equal(digest(bytes), pins[index]);
  assert.equal(digest(read('package-lock.json')), '108de33c36faab7f3d32490eb20c11e965f244a6fe952a5b58cd14368fb65987');
  const m = JSON.parse(bytes);
  for (const [file, hash] of Object.entries(m.server)) assert.equal(digest(read('server/' + file)), hash);
  for (const asset of Object.values(m.assets)) assert.equal(digest(read(asset.file)), asset.sha256);
  const overlay = {};
  for (const name of adapter) {
    const file = name + '.js';
    const contents = read('server/scripts/stage3/' + file);
    if(index===1)assert(contents.equals(fs.readFileSync(path.join(__dirname,file))));
    overlay[file] = digest(contents);
  }
  const review = {base:pins[index], overlay};
  assert.deepEqual(JSON.parse(read('review.json')), review);
  const revision=digest(JSON.stringify(review));
  if(index===0)assert.equal(revision,previousReview);
  return {m, read, revision};
}
function check(previous, current) {
  const [a, b] = [previous,current].map(inspect);
  const changes = Object.keys(a.m.server).filter(k => a.m.server[k] !== b.m.server[k]);
  assert.deepEqual(changes.sort(), ['functions/sandbox/operations.js','scripts/stage2/read.js','scripts/stage3/cohort-runtime.js']);
  assert.deepEqual({...a.m,server:Object.keys(a.m.server)}, {...b.m,server:Object.keys(b.m.server)});
  return [a,b];
}
if (require.main === module) {
  const dirs = process.argv.slice(2);
  assert.equal(dirs.length,2);
  // Keep the installed, digest-pinned PR215 reference immutable.
  inspect(dirs[0],0);
  {
    const dir=dirs[1], index=1;
    assert.equal(digest(fs.readFileSync(path.join(dir,'manifest.json'))),pins[index]);
    const overlay = {};
    for (const name of adapter) {
      const file = name + '.js', body = fs.readFileSync(path.join(__dirname,file));
      fs.writeFileSync(path.join(dir,'server/scripts/stage3',file),body,{flag:'wx'});
      overlay[file] = digest(body);
    }
    fs.writeFileSync(path.join(dir,'review.json'), JSON.stringify({base:pins[index],overlay}), {flag:'wx'});
  }
  console.log('Verified review revisions',check(...dirs).map(x=>x.revision));
}
module.exports = {check, inspect};
