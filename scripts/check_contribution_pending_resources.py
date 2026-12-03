"""Independent native/API reservation journal verification. No SDK or network."""
import base64,hashlib,json,re,struct
from pathlib import Path
import contribution_source as S
SESSION='pending_review_ui_20261203_01'
CASES=['pr-1-import','pr-2-review','pr-3-publish','pr-4-race','pr-5-preview','pr-6-audit','pr-7-human']
def require(ok,code):
    if not ok:raise ValueError(code)
def pack(x):
    if x is None:return ['null']
    if type(x)is bool:return ['boolean',x]
    if type(x)in(int,float):return ['number',base64.b64encode(struct.pack('>d',x)).decode()]
    if type(x)is str:return ['string',x]
    if type(x)is list:return ['array',[pack(v) for v in x]]
    if type(x)is dict:return ['object',[[k,pack(x[k])] for k in sorted(x,key=lambda k:k.encode('utf-16-be'))]]
    raise ValueError('journal_type')
def digest(x):return hashlib.sha256(json.dumps(pack(x),ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def integer(x):require(type(x)is int and x>=0,'counter');return x
def journal(file):
    raw=Path(file).read_bytes();require(len(raw)<=16*1024**2 and (not raw or raw.endswith(b'\n')),'journal_size_or_torn');previous='0'*64;out=[]
    for line in raw.splitlines():
        x=json.loads(line.decode('utf8',errors='strict'));h=x.pop('digest');require(x['session']==SESSION and x['previous']==previous and digest(x)==h,'journal_hash');out.append(x);previous=h
    return out,previous

def check(directory,frame):
    directory=Path(directory);a=json.loads((directory/'admission.json').read_text(encoding='utf8'));manifest=digest(a);rows,last=journal(directory/'rpc-journal.jsonl');totals={k:0 for k in ('reads','writes','bytes','commits')};cases={};active=None;paths=set();steps={}
    for r in rows:
        require(r['manifest']==manifest,'journal_manifest')
        if r['kind']=='start':
            cid=r['case_id'];require(active is None and cid==CASES[len(cases)] and cid not in cases,'case_order');meta=json.loads((directory/('case-'+cid+'.json')).read_text());require(meta['admission_hash']==manifest and r['deadline']==meta['wall_deadline'],'case_deadline');cases[cid]=dict(deadline=r['deadline'],**{k:0 for k in totals});active=cid
        elif r['kind']=='charge':
            require(r['case_id']==active and active in cases,'active_case');steps[r['step']]=steps.get(r['step'],0)+1;require(steps[r['step']]<=3,'attempt_limit')
            for k,cap in dict(reads=1024,writes=256,bytes=524288,commits=96).items():v=integer(r[k]);totals[k]+=v;cases[active][k]+=v;require(cases[active][k]<=cap,'case_budget')
            for p in r['paths']:require(type(p)is str and p.startswith('contribution_pending_review_trials/'+SESSION+'/'),'journal_path');paths.add(p)
        elif r['kind']=='end':require(r['case_id']==active and r['status']=='passed','case_end');active=None
        else:raise ValueError('journal_kind')
    for k,cap in dict(reads=8192,writes=2048,bytes=8388608,commits=768).items():require(totals[k]<=cap,'global_budget')
    require(len(paths)<=1536 and {r['key'] for r in frame['records']}<=paths,'path_budget')
    api,api_last=journal(directory/'api-journal.jsonl');calls=mutations=0;operations={}
    for r in api:
        require(calls<=integer(r['calls'])<=calls+1 and mutations<=integer(r['mutations'])<=mutations+1,'api_monotone');calls=r['calls'];mutations=r['mutations'];require(calls<=1536 and mutations<=128,'api_budget')
        current=r.get('operations',{});require(set(operations)<=set(current),'operation_reset')
        for key,value in current.items():require(operations.get(key,0)<=integer(value)<=operations.get(key,0)+1 and value<=3,'operation_attempts')
        operations=current
    expected=frame['resources'];require(expected['rpc_totals']==totals and expected['paths']==len(paths) and expected['api_calls']==calls and expected['mutations']==mutations,'resource_totals');require(expected['rpc_digest']==last and expected['api_digest']==api_last,'resource_heads');require(expected['case_id'] in cases and cases[expected['case_id']]==expected['case'],'resource_case')
    require(expected['max_request']<=16384 and expected['max_document']<=524288,'wire_budget')
    return dict(journals_verified=True,totals=totals,paths=len(paths),api_calls=calls,mutations=mutations)
