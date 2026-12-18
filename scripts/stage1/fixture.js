'use strict';
(() => {
  const body = document.body;
  const refused = () => {
    document.documentElement.hidden = false;
    body.replaceChildren('Stage 1 unavailable. Open the isolated preview.');
  };
  if (location.origin !== 'http://127.0.0.1:5028' || location.search || window.firebase ||
      window.stage || body.dataset.mode !== 'sandbox-fixture' || body.dataset.project !== 'demo-isr-sandbox') {
    document.addEventListener('DOMContentLoaded', refused);
    return;
  }
  const roster = [
    ['101','Mira Novak','Female',36,'Architect',0.5,0.5],
    ['102','Leon Weber','Male',42,'Teacher',0.58,0.43],
    ['103','Nina Keller','Female',28,'Designer',0.28,0.39]
  ].map(([id,displayName,gender,age,job,x,y]) => ({id,displayName,gender,age,job,x,y}));
  const key = 'sandbox.stage1.sample';
  const selected = roster.find(p => p.id === sessionStorage.getItem(key));
  const dashboard = location.pathname === '/dashboard';
  if (dashboard && !selected) {
    location.replace('/');
    return;
  }
  const leave = () => { sessionStorage.removeItem(key); location.replace('/'); };
  let observer;
  const auth = {
    currentUser: null,
    onAuthStateChanged(fn) { observer = fn; fn(null); },
    signInWithPopup() {
      auth.currentUser = {getIdTokenResult: async () => ({claims:{}})};
      return observer(auth.currentUser);
    },
    signOut: leave
  };
  function notice() {
    let note = document.getElementById('stage-notice');
    if (!note) {
      note = document.createElement('div');
      note.id = 'stage-notice';
      note.setAttribute('role','status');
      note.style.cssText = 'position:fixed;bottom:1rem;left:1rem;right:1rem;background:#193a50;color:white;padding:12px;text-align:center;border-radius:8px;z-index:2147483647';
      document.body.append(note);
    }
    note.textContent = 'Read-only preview. No changes were saved.';
    setTimeout(() => note.remove(), 3000);
  }
  function block() {
    notice();
    throw Error('Read-only preview');
  }
  async function call(data) {
    if (!auth.currentUser) return block();
    if (data.command === 'session') return {data:{adoption:null}};
    if (data.command === 'profiles') {
      const profiles = roster.filter(p => {
        const g = data.geo;
        const km = g ? Math.hypot((p.x-g.x)*5942,(p.y-g.y)*2591)/936.51 : 0;
        return (!g || km <= g.radiusKm) && (!data.gender || data.gender === p.gender) &&
          (!data.profession || p.job.toLowerCase().includes(data.profession.toLowerCase())) &&
          (!data.search || data.search === p.id || p.displayName.toLowerCase().includes(data.search.toLowerCase())) &&
          p.age >= (data.ageMin ?? 0) && p.age <= (data.ageMax ?? 200) &&
          (!(data.membersOnly || data.votingOnly || data.todoOnly) || p.id !== '103');
      }).map(({id,displayName}) => ({id,displayName,available:true}));
      return {data:{profiles,next:null}};
    }
    if (data.command === 'adopt' && roster.some(p => p.id === data.profileId)) {
      sessionStorage.setItem(key, data.profileId);
      location.assign('/dashboard');
      return new Promise(() => {});
    }
    return block();
  }
  const storage = fields => ({
    getItem: k => fields[k] ?? null,
    setItem: (k,v) => { fields[k] = String(v); }
  });
  const session = storage({userId:selected?.id,userName:selected?.displayName,tourCompleted:'1'});
  const preferences = storage({});
  const data = {users:{},discussions:{},issues:{},microcommunity_members:{},microcommunities:{},actions:{}};
  for (const p of roster) {
    const [firstName,lastName] = p.displayName.split(' ');
    data.users[p.id] = {uid:Number(p.id),displayName:p.displayName,firstName,lastName,gender:p.gender,
      birthDate:(2026-p.age)+'-01-01',post:[{job:p.job}],skills:[],features:[],socialRelations:[],
      geography:[],values_description:'I value accessible public spaces and transparent decisions.'};
  }
  const topics = [
    ['square','Shade trees for Bilim Square',null,0.62],
    ['library','Longer library opening hours',null,0.94],
    ['bridge','A crossing near the park','in_process',0.8],
    ['garden','Community garden beds','tasks',0.77]
  ];
  topics.forEach(([id,title,status,r],index) => {
    const timestamp = '2026-12-1' + (8-index) + 'T09:00:00Z';
    const text = ['Where would you plant the first trees?', 'Could we trial a late opening on Fridays?',
      'Compare the two proposed crossings.', 'The site is ready for planting.'][index];
    const shared = {title,submitter_id:'101',topic:title,description:text,creator_uid:'101',participants:['101','102'],
      created_at:timestamp,ends:'2027-01-2'+index,isr_scores:{101:1.2,102:0.8},
      relevance_scores:{101:r,102:r},message_count:1,last_message_text:text,
      last_message_timestamp:timestamp,last_message_sender_uid:'101',last_message_sender_name:roster[0].displayName};
    data.discussions[id] = {...shared,status:status === 'in_process' ? 'Voting' : status};
    data['discussions/'+id+'/messages'] = {first:{id:'first',uid:'101',text,timestamp,marks:[],child:[]}};
    data.microcommunities[id] = {microcommunity_id:index+1,issue_id:id};
    for (const uid of [101,102]) data.microcommunity_members[id+'_'+uid] = {
      user_id:uid,microcommunity_id:index+1,displayName:data.users[uid].displayName,
      relevance_score:r,expertise_score:0.7,isr_score:shared.isr_scores[uid]};
    if (status) data.issues[id] = {...shared,status,options:['Ramp','Footbridge'],votes:{},
      tasks:status === 'tasks' ? [{id:1,step:'Plan the first planting day',in_charge_uid:'101',
        status:'in_process',deadline:'2027-01-23',comments:[],subtasks:[],results:''}] : []};
  });

  // Snapshots are fresh copies. No network, timers, writes or live listeners.
  function collection(name, filters = [], limit = Infinity) {
    function doc(id) {
      const raw = data[name]?.[id];
      const snap = {id,exists:!!raw,data:()=>structuredClone(raw)};
      return {get:async()=>snap,onSnapshot:fn=>listen(fn,snap),
        collection:child=>collection(name+'/'+id+'/'+child),update:block,set:block,delete:block};
    }
    function snapshot() {
      const docs = Object.entries(data[name] || {}).filter(([id,row]) => filters.every(([k,op,v]) => {
        const x = k === '__name__' ? id : row[k];
        if (op === '==') return v === x;
        if (op === 'in') return v.includes(x);
        if (op === 'array-contains') return x?.includes(v);
        return false;
      })).slice(0,limit).map(([id,row]) => ({id,exists:true,data:()=>structuredClone(row)}));
      return {docs,empty:!docs.length,size:docs.length,forEach:fn=>docs.forEach(fn),
        docChanges:()=>docs.map(doc=>({doc,type:'added'}))};
    }
    return {doc,where:(...cond)=>collection(name,[...filters,cond],limit),
      orderBy:()=>collection(name,filters,limit),limit:n=>collection(name,filters,n),
      get:async()=>snapshot(),onSnapshot:fn=>listen(fn,snapshot()),add:block};
  }
  function listen(fn,value) {
    let active = true;
    queueMicrotask(()=>{if(active) fn(value);});
    return () => {active=false;};
  }
  const firestore = () => ({collection,batch:block,runTransaction:block});
  firestore.FieldPath = {documentId:()=>'__name__'};
  if (dashboard) {
    const writes = ['.topic-send-btn','.deadline-vote-btn','.voting-vote-btn','.task-status-checkbox',
      '.subtask-status-checkbox','#create-check-btn','#create-submit-btn','#values-save-btn',
      '#values-explain-btn','#values-ai-send-btn'];
    document.addEventListener('click', event => {
      if (!event.target.closest(writes.join(','))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      notice();
    }, true);
  }
  body.dataset.fixtureReady = 'true';
  window.stage = Object.freeze({reader:{firestore,functions:block},session,preferences,auth,call,leave,block});
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.hidden = false;
  });
})();
