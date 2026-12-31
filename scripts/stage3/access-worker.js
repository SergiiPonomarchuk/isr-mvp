'use strict';
// Test-only transport. Exercise the real HTTP handler without binding a port.
// The parent owns the synthetic identity store and fake transaction boundary.
const {parentPort}=require('node:worker_threads');
const {Readable}=require('node:stream');
const {service}=require('../stage2/service');
const {PROJECT}=require('../../functions/sandbox/operations');
const origin='http://127.0.0.1:15169';

const requests=new (require('node:async_hooks').AsyncLocalStorage)();
// Calls for a request are sequential. Each concurrent request has its own port.
async function call(kind,data){
  const port=requests.getStore();
  const result=await new Promise(resolve=>{
    port.once('message',resolve);
    port.postMessage({kind,data});
  });
  if(result.error)throw Object.assign(Error('Mock denial'),{code:result.error});
  return result.value;
}
const identity={
  resolve:(req,res,command)=>call('resolve',command),
  exit:async()=>{}
};
const shared={
  identify:()=>call('identify'),
  resolve:(_,view)=>call('view',view),
  wait:(_,auth,data)=>call('operation',data),
  grant:async()=>{},
  exit:()=>call('exit')
};
const server=service({projectId:PROJECT},new Map(),origin,identity,{
  shared,record:async()=>{},dispatch:(_,data)=>call('operation',data)
});

parentPort.on('message',({port,body,view})=>requests.run(port,()=>{
  const req=Object.assign(Readable.from([Buffer.from(body)]),{
    method:'POST',url:'/reader',
    headers:{host:new URL(origin).host,origin,'content-type':'application/json','x-sandbox-view':view}
  });
  const res={
    setHeader(){},writeHead(status){this.status=status;},
    end(text){
      port.postMessage({kind:'response',status:this.status,text});
      port.close();
    }
  };
  server.emit('request',req,res);
}));
