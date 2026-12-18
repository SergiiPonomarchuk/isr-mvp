'use strict';

// Local test sessions only. There is no HTTP endpoint for granting a role.
// The random visitor reference is public to its own browser, not a credential.
const fs=require('node:fs');
const path=require('node:path');
function file(id) {
  if (!/^[0-9a-f]{24}$/.test(id)) throw Error('Use the visitor reference from the sandbox menu.');
  return path.join(process.env.LOCALAPPDATA,'ISR-Sandbox-Preview','moderators',id);
}
function approved(id){
  try {
    return Date.now()-fs.statSync(file(id)).mtimeMs < 8*3600000;
  } catch {return false;}
}
if(require.main===module){
  const [, , action,id]=process.argv;
  const target=file(id);
  if(action==='grant'){
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,'Local sandbox test session only.');
  }else if(action==='revoke'){
    fs.rmSync(target,{force:true});
  }else throw Error('Expected grant or revoke and a visitor reference.');
  console.log('Local moderator role updated. Refresh the sandbox.');
}
module.exports={approved};
