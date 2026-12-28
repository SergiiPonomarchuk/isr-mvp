'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {evaluateDemographics}=require('../demographics');
const {jobRows,relationType,relations}=require('../profile-data');
const {eligibleLinks}=require('../mr1-engine');
function load(file) {
  const context={};
  vm.runInNewContext(fs.readFileSync(require.resolve(file),'utf8'),context);
  return context;
}
test('browser and server use all job maps and ignore status markers',()=>{
  const browser=load('../../prototype/js/relevance.js');
  const standalone=load('../../prototype/relevance_evaluator.js');
  for(const [post,expected] of [[[],false],[null,false],[{},false],[[{},null,{job:2},{job:' '}],false],
    ...['Unemployed','child',' toddler ','retired','STUDENT'].map(job=>[[{job}],false]),
    [[null,{job:'unemployed'},{job:'Electrician'}],true],[[{job:'Student advisor'}],true]]) {
    assert.equal(jobRows(post).length,Number(expected));
    assert.equal(standalone.profileJobRows(post).length,Number(expected));
    for(const employmentStatus of ['employed','unemployed']) {
      const score=Number((employmentStatus==='employed')===expected);
      assert.equal(evaluateDemographics({post},{employmentStatus},2026).score,score);
      assert.equal(browser.localEvaluateDemographics({post},{employmentStatus}),score);
    }
  }
});
test('normalization admits legacy zero ties and preserves stronger explicit ties',()=>{
  const browser=load('../../prototype/js/relevance.js');
  for(const kind of ['mother','father','sister','brother','son','daughter']) {
    for(const suffix of [['in','low'].join('-'),['IN','LOW'].join('_'),['in','low'].join(''),'in law','in-law']) {
      const value=kind+'-'+suffix;
      const row={type:value,relative:10};
      assert.equal(relationType(value),kind+'-in-law');
      assert.equal(browser.profileRelationType(value),kind+'-in-law');
      assert.equal(eligibleLinks({socialRelations:[row]})['10'],0);
      assert.equal(eligibleLinks({socialRelations:[{...row,tie:.6}]})['10'],.6);
      assert.deepEqual(relations(relations([row])),relations([row]));
      assert.equal(row.type,value);
    }
  }
  assert.equal(relationType('in low light'),'in low light');
});
