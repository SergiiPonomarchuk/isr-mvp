"use strict";
// A numeric loopback lookup is a local identity operation, not a DNS request.
function lookup(host,options,callback){
 if(host!=='127.0.0.1')throw new Error('contribution_dns_refused');
 if(typeof options==='function'){callback=options;options={};}
 if(typeof callback!=='function')throw new Error('contribution_dns_callback');
 const all=options&&typeof options==='object'&&options.all;
 process.nextTick(()=>all?callback(null,[{address:'127.0.0.1',family:4}]):callback(null,'127.0.0.1',4));
}
function install(){const dns=require('node:dns');dns.lookup=lookup;dns.promises.lookup=async(host,options={})=>{if(host!=='127.0.0.1')throw new Error('contribution_dns_refused');return options.all?[{address:'127.0.0.1',family:4}]:{address:'127.0.0.1',family:4};};const refuse=()=>{throw new Error('contribution_dns_refused');};for(const name of Object.keys(dns))if(name.startsWith('resolve')||name==='reverse'||name==='lookupService')dns[name]=refuse;for(const name of Object.keys(dns.promises))if(name.startsWith('resolve')||name==='reverse'||name==='lookupService')dns.promises[name]=refuse;dns.Resolver=refuse;dns.promises.Resolver=refuse;}
module.exports={install,lookup};
