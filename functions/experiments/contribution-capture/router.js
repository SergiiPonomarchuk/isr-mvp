"use strict";
const C=require('./core');
async function dispatch(store,r,lease){C.validate(r);C.check(Date.now()<lease.expires_at,'session_expired');if(r.command==='view')return C.view(store,r.instance_id,r.actor_uid);if(r.command==='receipt'){const p=await store.get(store.key('commands',r.operation_id));C.check(p&&p.value.instance_id===r.instance_id&&p.value.actor_uid===r.actor_uid,'receipt_binding');return p.value.result;}return C.command(store,r);}
module.exports={...C,dispatch};
