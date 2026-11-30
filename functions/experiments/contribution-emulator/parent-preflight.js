"use strict";
// Offline only: replay immutable charged journal and measure exact follow-up inventory.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),G=require('./guard'),P=require('./preflight');
const root=path.resolve(__dirname,'../../..');
function sha(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
async function check(a){
 const prior=path.join(root,'scratch/contribution-emulator-e1',a.session_id,'continuation-2');
 if(a.cases.length!==1||a.cases[0]!==G.PARENT_CASE)throw Error('parent_schedule');
 for(const [name,digest]of Object.entries(a.completed_carry.files))if(sha(path.join(prior,name))!==digest)throw Error('prior_changed');
 const old=JSON.parse(fs.readFileSync(path.join(prior,'admission.json'),'utf8'));
 if(G.hash(old)!==a.completed_carry.manifest_hash)throw Error('prior_manifest');
 const b=new G.Budget(path.join(prior,'rpc-journal.jsonl'),a.session_id,G.hash(old));
 if(b.active!==null||b.cases.size!==10||G.CASES.some(id=>b.cases.get(id)?.status!=='passed'))throw Error('prior_state');
 if(G.hash(b.total)!==G.hash(a.retained_totals)||b.paths.size!==a.retained_document_paths)throw Error('retained_counters');
 const inventory=await P.inventory(true),combined={};
 for(const [key,cap]of Object.entries({reads:G.LIMITS.reads,writes:G.LIMITS.writes_total,bytes:G.LIMITS.bytes,commits:G.LIMITS.commits})){
  combined[key]=b.total[key]+inventory.conservative_totals[key];if(combined[key]>cap)throw Error('combined_inventory');
 }
 const paths=new Set([...b.paths,...inventory.document_paths]);
 const added=paths.size-b.paths.size;
 if(paths.size>G.LIMITS.documents||added>1024)throw Error('combined_paths');
 return {version:G.VERSION,network_calls:0,retained_totals:b.total,retained_paths:b.paths.size,combined_totals:combined,combined_paths:paths.size,additional_paths:added,inventory};
}
if(require.main===module){const a=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));check(a).then(r=>{fs.writeFileSync(process.argv[3],JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({complete:true,...r.combined_totals,paths:r.combined_paths,additional_paths:r.additional_paths}));}).catch(e=>{console.error(e.message);process.exitCode=1;});}
module.exports={check};
