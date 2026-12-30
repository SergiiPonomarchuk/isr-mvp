'use strict';

// Short-lived, single-process invalidations. A watch is granted only on a
// successful, lease-checked read. Never transmit message content over it.
function signals(){
  const versions=new Map(), waiting=new Set();
  const version=id=>versions.get(id)||0;
  function change(topic){
    versions.set(topic,version(topic)+1);
    for(const w of waiting) if(w.topic===topic) w.finish(true);
  }
  function wait(res,visitor,data,now){
    const {topicId:topic,leaseId}=data;
    const grant=visitor.topics.get(topic);
    if(!grant || grant.leaseId!==leaseId || grant.expiresAt<=now) return null;
    if(version(topic)!==data.version) return Promise.resolve(true);
    if(waiting.size>=100)return null;
    return new Promise(resolve=>{
      const stop=()=>finish(false);
      function finish(changed){
        clearTimeout(timer);
        waiting.delete(watcher);
        res.off('close',stop);
        resolve(changed);
      }
      const watcher={topic,finish};
      const timer=setTimeout(stop,Math.min(25000,visitor.until-now,grant.expiresAt-now));
      waiting.add(watcher);
      res.once('close',stop);
    });
  }
  function renew(visitor,binding){
    for(const grant of visitor.topics.values()){
      if(grant.leaseId===binding.leaseId)
        grant.expiresAt=Math.min(visitor.until,binding.expiresAt);
    }
  }
  return {version,change,wait,renew};
}
module.exports={signals};
