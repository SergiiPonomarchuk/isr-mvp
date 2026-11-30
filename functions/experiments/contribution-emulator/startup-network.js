"use strict";
// Firebase launcher only: exact loopback emulator ports; no remote fetch/update.
const allowed=new Set([8186,44896,45896,9156]),net=require('node:net'),tls=require('node:tls'),original=net.Socket.prototype.connect;
const refuse=()=>{throw new Error('contribution_startup_network_refused');};
function check(host,port){if(host!=='127.0.0.1'||!allowed.has(Number(port)))refuse();}
net.Socket.prototype.connect=function(...args){let x=args[0];if(Array.isArray(x))x=x[0];check(typeof x==='object'?x.host:args[1],typeof x==='object'?x.port:x);return original.apply(this,args);};
tls.connect=refuse;
for(const name of ['lookup','resolve','resolve4','resolve6'])require('node:dns')[name]=refuse;
require('node:dgram').createSocket=refuse;
const fetch=globalThis.fetch;
if(fetch)globalThis.fetch=(input,...args)=>{const u=new URL(typeof input==='string'||input instanceof URL?input:input.url);if(u.protocol!=='http:')refuse();check(u.hostname,u.port);return fetch(input,...args);};
