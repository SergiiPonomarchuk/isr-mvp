"""Independent native source/evidence/assessment and Contribution audit. No SDK."""
import copy,json,re,sys
from pathlib import Path
import contribution_source as S
import contribution_assessment as A
import check_contribution_capture as Capture
import contribution_offline as Math
import check_contribution_voting_emulator as Voting

VERSION='contribution-assessed-ui-1'
PROJECTION='assessment-runtime-source-1'
ACTORS=['10','100','101','102']
INSTANCES=['automated_main','automated_race','human_main']
REVIEW='173c8a7da2677686b3d420438451ef1d4293779dba4b7b5353d2580c716105e5'
CAPTURE='2d83003ac73c9115afa72a798a27be939efefc09b70efe37e995926d95dd9d7f'
def require(ok,code):
    if not ok:raise ValueError(code)
def shape(v,fields):require(type(v)is dict and set(v)==set(fields),'fields')
def wrap(row):return {k:row[k] for k in ('value','committed_at','update_time','request_time')}
def equal(a,b):require(S.hash_value(a)==S.hash_value(b),'binding')

def check(frame,previous=None,*,expected_session='assessed_history_ui_20261203_01'):
    require(expected_session in ('assessed_history_ui_20261203_01','assessed_history_ui_review_20261203_01'),'audit_session')
    require(frame['version']==VERSION and frame['session_id']==expected_session,'frame')
    rows={};prefix='contribution_assessed_ui_trials/'+frame['session_id']+'/'
    collections={'controls','source_nodes','source_epochs','reports','assessment_nodes','assessment_epochs','inputs','drafts','ledgers','generations','rounds','commands'}
    for row in frame['records']:
        shape(row,['key','value','committed_at','update_time','request_time']);key=row['key'];require(key.startswith(prefix) and key not in rows,'path')
        parts=key[len(prefix):].split('/');require(len(parts) in (2,4) and parts[0] in collections,'path')
        if len(parts)==4:require(parts[0]=='generations' and parts[2] in ('nodes','members') or parts[0]=='ledgers' and parts[2]=='actions','path')
        for value in parts[1::2]:require(re.fullmatch(r'[-a-zA-Z0-9_]{1,160}',value) is not None,'identifier')
        require(Capture.native(row['committed_at'])==Capture.native(row['update_time']),'native_binding');Capture.native(row['request_time']);S.hash_value(row['value']);rows[key]=row
    if previous:
        for row in previous['records']:
            col=row['key'][len(prefix):].split('/')[0]
            if col not in ('controls','drafts'):
                require(row['key'] in rows,'missing_old');equal(rows[row['key']],row)
    def row(col,key):
        require(prefix+col+'/'+key in rows,'missing_node');return rows[prefix+col+'/'+key]
    def blob(col,key,kind,max_bytes=262144,nested=False):
        m=row(col,key)['value'];shape(m,['version','kind','hash','bytes','chunks']);require(m['version']==VERSION and m['kind']==kind and type(m['bytes'])is int and 0<m['bytes']<=max_bytes and 0<len(m['chunks'])<=64,'manifest')
        raw=''
        for n,d in enumerate(m['chunks']):
            shape(d,['id','hash']);v=row(col,key+'/nodes/'+d['id'] if nested else d['id'])['value'];shape(v,['version','kind','index','text']);require(v['version']==VERSION and v['kind']==kind and type(v['index'])is int and v['index']==n and len(json.dumps(v,separators=(',',':'),ensure_ascii=False).encode())<=7168,'chunk');equal(S.hash_value(v),d['hash']);raw+=v['text']
        require(len(raw.encode())==m['bytes'],'blob_size');value=json.loads(raw);equal(S.hash_value(value),m['hash']);return value
    capture=blob('source_nodes','baseline','capture',1048576);require(capture['capture_pin']['sha256']==CAPTURE and capture['capture_pin']['epoch_id']=='human_main_epoch_9','capture_pin');snap=A.capture(capture['capture_raw'].encode(),capture['capture_pin'])
    approved=blob('assessment_nodes','approved','assessment');equal(approved['review_pin'],REVIEW);intake=A.intake(snap,approved['cards'],approved['rubric'],approved['pins']);A.payload(intake,A.review(approved['review'],REVIEW))
    target=blob('inputs','target','target')
    pilot=json.loads((Path(__file__).resolve().parents[1]/'specs/tasks/Contribution-evidence-20261130-corrected/pilot.json').read_text())
    p=pilot['publics'][0];profiles=[dict(uid=uid,R=(n+1)*.15,E=n+1,values={k:p[k] for k in ('domains','preferences','shifts')}) for n,uid in enumerate(pilot['members'][:4])]
    expected_target=dict(target=dict(version='contribution-voting-1',public_id='assessed_capture_control',members=profiles,activation=p['activation'],weights=dict(w_relevance=.7,w_expertise=.1,w_contribution=.2)),options=[dict(title='Professional lock repair',steps=['Inspect completed lock repair']),dict(title='Temporary repair',steps=['Inspect temporary repair'])]);Math.compare(expected_target,target)
    inputs={};errors=[];count=0
    for key,r in rows.items():
        if key[len(prefix):].split('/')[0]!='assessment_epochs':continue
        v=r['value'];shape(v,['version','instance_id','source_epoch_id','source_epoch_hash','baseline_hash','package_hash','review_hash','card_hashes','publication_operation_id']);i=v['instance_id'];require(i in INSTANCES and v['version']==PROJECTION,'epoch')
        equal(v['baseline_hash'],S.hash_value(capture));equal(v['package_hash'],S.hash_value(approved));equal(v['review_hash'],REVIEW);equal(v['card_hashes'],approved['pins']['card_hashes'])
        e=row('source_epochs',v['source_epoch_id']);state=e['value'];shape(state,['version','instance_id','revision','baseline_hash','marks','comment_ids']);require(state['version']==VERSION and state['instance_id']==i and not state['comment_ids'],'coverage');equal(v['source_epoch_hash'],S.hash_value(wrap(e)));require(Capture.native(e['committed_at'])<=Capture.native(r['committed_at']),'availability')
        receipt=row('commands',v['publication_operation_id']);rv=receipt['value'];shape(rv,['version','operation_id','request_hash','result']);equal(rv['request_hash'],S.hash_value(dict(version=VERSION,instance_id=i,operation_id=v['publication_operation_id'],command='supervisor_publish',source_epoch=v['source_epoch_id'])));equal(rv['result'],dict(assessment_id=key.split('/')[-1],source_epoch=v['source_epoch_id']));equal(receipt['committed_at'],r['committed_at'])
        x=copy.deepcopy(snap['projection']['input']);x['manifest'].update(source_id='assessed_ui_'+i,cutoff=Capture.iso(r['committed_at']),source_revision=S.hash_value(dict(assessment=wrap(r),source=wrap(e),package_hash=S.hash_value(approved))));x['manifest']['coverage']['assessments']=True
        require(set(state['marks'])=={a['event_id'] for a in x['events']},'marks')
        for m in x['marks']:
            m.update(mark_id='m_'+S.hash_value([i,state['revision'],m['event_id']])[:48],entries=copy.deepcopy(state['marks'][m['event_id']]),known_at=Capture.iso(e['committed_at']))
        x['assessments']=[]
        for card in approved['cards']:
            event=next(e for e in x['events'] if e['event_id']==card['binding']['event_id'])
            x['assessments'].append(dict(assessment_id=S.hash_value(card),issue_id=event['issue_id'],event_id=event['event_id'],event_hash=S.hash_value(event),known_at=Capture.iso(r['committed_at']),domains=[d['score'] for d in card['domains']],**{k:o['value'] for k,o in card['operands'].items()},evidence_hash=S.hash_value(dict(card=card,review_hash=REVIEW,rubric_hash=approved['pins']['rubric_hash']))))
        x['manifest']['record_hashes']={S.record_key(g,r):S.hash_value(r) for g in S.GROUPS for r in x[g]};resolved=S.resolve(x);require(len(resolved['actions'])==4 and not resolved['excluded'],'selected');inputs[key.split('/')[-1]]=(x,resolved);count+=1
    require(len(frame['assessments'])==count,'missing_assessment_proof')
    for proof in frame['assessments']:
        x,resolved=inputs[proof['id']];errors.extend([Math.compare(x,proof['input']),Math.compare(resolved,proof['resolved'])])
    generations={}
    for proof in frame['generations']:
        data=blob('generations',proof['id'],'generation',nested=True);g=proof['generation'];shape(data,['version','instance_id','assessment_id','source_epoch_id','members','generation_hash']);require(data['version']==VERSION and data['members']==ACTORS[:len(data['members'])] and len(data['members']) in (3,4),'generation')
        x,resolved=inputs[data['assessment_id']];require(g['cutoff']==x['manifest']['cutoff'] and g['generation_hash']==data['generation_hash'] and g['input']['public_id']=='assessed_target_'+data['instance_id'],'generation_cutoff');equal(g['input']['members'],target['target']['members'][:len(data['members'])]);equal(g['input']['activation'],target['target']['activation']);equal(g['input']['weights'],target['target']['weights']);ids=set(data['members']);actions=[a for a in resolved['actions'] if a['actor_uid'] in ids]
        result=Voting.check(dict(profiles=g['input']['members'],public=g['public_input'],coverage=g['coverage'],actions=actions,diagnostics=g['diagnostics'],board=g['board']));errors.append(result['max_absolute_error']);generations[proof['id']]=g
    for i in INSTANCES:
        src=row('controls',i+'_source')['value'];shape(src,['version','kind','instance_id','revision','epoch_id','assessment_id','report_ids','assessment_count']);require(src['version']==VERSION and src['kind']=='source' and src['instance_id']==i and 0<=src['revision']<=24 and 0<=src['assessment_count']<=4 and len(src['report_ids'])<=4,'control');epoch=row('source_epochs',src['epoch_id'])['value'];require(epoch['revision']==src['revision'] and len(epoch['comment_ids'])<=2,'source_control')
        if src['assessment_id']:
            av=row('assessment_epochs',src['assessment_id'])['value'];require(av['source_epoch_id']==src['epoch_id'] and not epoch['comment_ids'],'current_coverage')
        for cid in epoch['comment_ids']:
            v=row('source_nodes',cid)['value'];shape(v,['version','event_id','actor_uid','task_id','text']);require(v['version']==VERSION and v['event_id']==cid and v['actor_uid'] in ACTORS and len(v['text'].encode())<=1024,'comment')
        for rid in src['report_ids']:
            v=row('reports',rid)['value'];shape(v,['version','report_id','actor_uid','event_id','text','status']);event=next(e for e in snap['frame']['events'] if e['value']['event_id']==v['event_id']);require(v['version']==VERSION and v['report_id']==rid and v['actor_uid']==event['value']['actor_uid'] and v['status']=='pending_review' and len(v['text'].encode())<=1024,'report')
        tk=prefix+'controls/'+i+'_target'
        if tk in rows:
            v=rows[tk]['value'];shape(v,['version','kind','instance_id','revision','phase','generation_id','round_hash','management','choices','outcome','check_count']);require(v['version']==VERSION and v['instance_id']==i and 0<=v['check_count']<=4,'target')
            if v['phase']!='empty':
                g=generations[v['generation_id']];require(g['input']['public_id']=='assessed_target_'+i,'target_generation')
                if v['phase']=='tasks':
                    out=v['outcome'];effective={m['uid']:m['voting_weight'] for m in g['board']['members']};import isr_core as I
                    tally=I.tally(v['choices'],effective,2);errors.append(Math.compare(tally['scores'],out['result']['tally']['scores']));require(out['winner']==tally['winner'] and out['result']['result']=='todo' and [t['text'] for t in out['tasks']]==target['options'][out['winner']]['steps'],'winner')
    maximum=max(errors,default=0);require(maximum<=1e-12,'numeric_mismatch');return dict(complete=True,records=len(rows),assessment_epochs=count,generations=len(generations),max_absolute_error=maximum)

if __name__=='__main__':
    p=Path(sys.argv[1]);require(p.stat().st_size<=16*1024**2,'report_limit')
    print(json.dumps(check(json.loads(p.read_text(encoding='utf-8')),json.loads(Path(sys.argv[2]).read_text(encoding='utf-8')) if len(sys.argv)>2 else None)))
