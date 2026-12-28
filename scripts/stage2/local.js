'use strict';
const {randomUUID}=require('node:crypto');
const {approved}=require('./moderator');
const {service}=require('./service');
function localIdentity(isModerator,cookie){
  const sessions=new Map();
  function remember(res,id){
    res.setHeader('Set-Cookie',cookie+'='+id+'; HttpOnly; SameSite=Strict; Path=/reader'+(id?'':'; Max-Age=0'));
  }
  return {
    resolve(req,res,command,now){
      for(const [id,v] of sessions)if(v.until<=now)sessions.delete(id);
      let key=(req.headers.cookie||'').split('; ').find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1);
      if(command==='enter' && !sessions.has(key)){
        key=randomUUID();
        const ref=randomUUID().replaceAll('-','').slice(0,24);
        sessions.set(key,{key,ref,uid:'stage6d-'+randomUUID(),name:'Local visitor '+ref,until:now+8*3600000});
        remember(res,key);
      }
      const v=sessions.get(key);
      if(!v)return null;
      const owner=isModerator(v.ref);
      return {...v,owner,reviewer:owner};
    },
    exit(req,res,subject){sessions.delete(subject.key);remember(res,'');}
  };
}
function localServer(db,files,origin,isModerator=approved,cookie='isr_stage6d'){
  return service(db,files,origin,localIdentity(isModerator,cookie));
}
module.exports={localServer};
