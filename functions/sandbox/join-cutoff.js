'use strict';

const {isExpired,todayIn}=require('../lifecycle');
const PROJECT='demo-isr-sandbox';

function openForJoin(round,now){
  return !!round && round.phase==='chat' && !round.joinClosed && !round.result &&
    !isExpired(round.ends,todayIn(undefined,new Date(now))) &&
    !!round.support && !Object.keys(round.support).length;
}

module.exports={PROJECT,openForJoin};
