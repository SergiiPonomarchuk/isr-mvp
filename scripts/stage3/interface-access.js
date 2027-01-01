'use strict';
// In-memory test adapter only. The browser can never choose an account.
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {origin,rehearsal,shell}=require('./access-rehearsal');
const profile={id:'4186',displayName:'Bilim Example',age:44,profession:'Teacher'};
const uid='demo-invited';
const base="default-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; ";
const top=base+"frame-ancestors 'none'; frame-src 'self'; connect-src 'self'; "+
  "script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:";
const types={js:'text/javascript',css:'text/css',jpg:'image/jpeg',png:'image/png'};

function signIn(nonce){
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Bilim test sign-in</title>'+
    '<main><h1>ISR Sandbox</h1><p>Offline simulation with a fictional identity.</p>'+
    '<label><input type="checkbox" id="consent"> I agree to use only invented details.</label>'+
    '<button id="continue" disabled>Continue with simulated account</button><p role="status"></p></main>'+
    '<script nonce="'+nonce+'">('+interaction.toString()+')();</script></html>';
}
function interaction(){
  const consent=document.querySelector('#consent'),button=document.querySelector('#continue');
  consent.onchange=()=>button.disabled=!consent.checked;
  async function send(path,data){
    const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),redirect:'error'});
    if(!response.ok||!response.headers.get('content-type')?.startsWith('application/json'))throw Error();
    return response.json();
  }
  button.onclick=async()=>{
    if(!consent.checked)return;
    button.disabled=true;
    try{
      const {nonce}=await send('/session/challenge',{consent:true});
      const result=await send('/session/login',{nonce});
      if(result.pending){
        consent.checked=false;
        document.querySelector('[role=status]').textContent=
          'Access pending. Contact the test organizer privately, then sign in again after confirmation.';
        return;
      }
      // Cookies are shared across tabs, but the previous dashboard and
      // its view are still in memory. Signal a reset without sharing data.
      const changes=new BroadcastChannel('sandbox-stage6d');
      changes.postMessage('signed-in');
      changes.close();
      location.replace('/');
    }catch{
      consent.checked=false;
      document.querySelector('[role=status]').textContent='Sandbox access unavailable.';
    }
  };
}
function adaptSession(source){
  const init='    let observe;';
  const header="'X-Sandbox-View':user?.uid||''";
  const refused='if(res.status===401) reset();';
  const identified='      await observe(auth.currentUser);';
  const adopted='      adoption=selected;';
  const channel="const changes=new BroadcastChannel('sandbox-stage6d');";
  const freeze="document.addEventListener('freeze',suspend);";
  assert([init,header,refused,identified,adopted,channel,freeze].every(fragment=>source.includes(fragment)));
  return source.replace(init,`    const context=()=>fetch('/session/context',{method:'POST',
      headers:{'Content-Type':'application/json'},body:'{}',redirect:'error'});
    const bootstrap=await context();
    if(!bootstrap.ok)return location.replace('/');
    const {csrf,scope}=await bootstrap.json();
    if(!csrf||!scope)throw Error();
`+init).replace(header,header+",'X-Sandbox-CSRF':csrf")
    // A stale tab can report expiry, release or logout after another
    // sign-in. Those messages only apply to siblings of the same login.
    .replace(channel,`const changes=new BroadcastChannel('sandbox-stage6d-'+scope);
    const logins=new BroadcastChannel('sandbox-stage6d');
    async function verifyLogin(){
      try{
        const reply=await context();
        if(reply.status===401||(reply.ok&&(await reply.json()).scope!==scope))reset();
      }catch{ /* Revalidate when online again. */ }
    }
    logins.onmessage=event=>{if(event.data==='signed-in')verifyLogin();};`)
    .replace(freeze,freeze+`
    window.addEventListener('offline',suspend);
    window.addEventListener('online',()=>{
      if(!document.hidden)return frame?check(false):verifyLogin();
    });`)
    .replace(refused,`if(res.status===401){changes.postMessage('expired');reset();}
        // A sleeping tab may have missed sign-in. Reset only this tab on
        // a replaced session. Ordinary permission denials stay local.
        if(res.status===403&&res.headers.get('x-sandbox-reset')==='1')reset();`)
    // Only a successful adoption signals sibling pickers. Resuming a
    // session must not trigger a cycle of tab reloads.
    .replace(adopted,adopted+"\n      if(data.command==='adopt')changes.postMessage('adopted');")
    // The original timer starts on adoption. Protect a picker left open too.
    .replace(identified,`      if(view)setTimeout(reset,Math.max(0,until-Date.now()));
`+identified);
}

function adapter(assets,from,visitor=null){
  assert.equal(from,'http://127.0.0.1:15169');
  const account=visitor?visitor.uid:uid;
  if(visitor)assert(/^demo-transfer[ab]$/.test(account)&&typeof visitor.reader==='function');
  const gateway=rehearsal(assets,visitor?null:profile,visitor?.reader),connection=gateway.connect();
  gateway.invite(account,{owner:!visitor});
  async function handle(worker,req){
    const path=req.path;
    // Replace the simulated provider hop in the driver, never in a frame.
    if(path==='/session/login'&&req.method==='POST'){
      if(typeof req.raw!=='string'||Buffer.byteLength(req.raw)>65536)return {status:413};
      let input;
      try{input=JSON.parse(req.raw);}catch{return {status:400};}
      if(!input||Object.keys(input).join(',')!=='nonce'||typeof input.nonce!=='string')
        return {status:403};
      const proof=gateway.proof(connection,input.nonce,account);
      req={...req,raw:JSON.stringify({...input,proof})};
    }
    const r=await gateway.request(worker,connection,req);
    return renderAsset(assets,from,req,r);
  }
  return {handle,gateway};
}

// Shared only by the intercepted rehearsals. The caller authorizes the
// request before this function reads any asset or assembles a frame.
function renderAsset(assets,from,req,r){
  const path=req.path;
  const translate=path=>assets.get(path).toString().replaceAll(from,origin);
  // The opaque frame cannot send the top window's Strict cookie for its
  // subresources. Package only the manifest assets referenced by the
  // authorized frame itself. Keep the frame unable to make API requests.
  function dashboard(nonce){
    const scripts=new Set();
    const html=translate('/frame')
      .replace(/<script src="(\/[\w.-]+\.js)"><\/script>/g,(_,src)=>{
        assert(!['/session.js','/picker.js','/sandbox-mode.js'].includes(src));
        assert(!scripts.has(src));
        scripts.add(src);
        const encoded=Buffer.from(translate(src)).toString('base64');
        return '<script nonce="'+nonce+'" src="data:text/javascript;base64,'+encoded+'"></script>';
      })
      .replace('<link rel="stylesheet" href="/styles.css">',()=>'<style>'+translate('/styles.css')+'</style>')
      .replace('src="isr-logo.png"','src="data:image/png;base64,'+assets.get('/isr-logo.png').toString('base64')+'"');
    assert.equal(scripts.size,16);
    assert(!html.includes('src="/')&&!html.includes('href="/styles.css"'));
    return html;
  }
  if(r.status!==200||req.method!=='GET')return r;
  const nonce=randomBytes(18).toString('base64');
  const render=(body,policy,type='text/html; charset=utf-8')=>({
    ...r,body,headers:{...r.headers,'content-type':type,'content-security-policy':policy}
  });
  if(r.body===shell){
    return render(signIn(nonce),base+
      "frame-ancestors 'none'; connect-src 'self'; script-src 'nonce-"+nonce+"'");
  }
  if(path==='/frame'&&!req.frameNavigation)
    return {...r,status:403,body:''};
  if(path==='/')return render(translate(path),top);
  if(path==='/frame')return render(dashboard(nonce),base+
    "frame-ancestors 'self'; connect-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; img-src data:");
  const type=types[path.split('.').pop()];
  assert(type);
  const body=path==='/session.js'?adaptSession(translate(path)):
    type.startsWith('image/')?r.body:translate(path);
  return render(body,base+"frame-ancestors 'none'",type);
}
module.exports={adapter,profile,uid,renderAsset};
