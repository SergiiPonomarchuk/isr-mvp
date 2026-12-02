"""Independent audit of captured records and diagnostic source projections; no SDK."""
import datetime,json,sys
from pathlib import Path
import contribution_source as S

VERSION='contribution-capture-1'
ACTORS=['10','100','101','102']
INSTANCES=['automated_main','automated_race','human_main']
def require(ok,code):
    if not ok:raise ValueError(code)
def native(t):
    require(set(t)=={'seconds','nanoseconds'} and type(t['seconds']) is int and type(t['nanoseconds']) is int and 0<=t['seconds']<253402300800 and 0<=t['nanoseconds']<10**9,'native_time')
    return t['seconds'],t['nanoseconds']
def iso(t):
    sec,nano=native(t);ms=sec*1000+(nano+999999)//1000000
    return datetime.datetime.fromtimestamp(ms/1000,datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
def wrap(row):return {k:row[k] for k in ('value','committed_at','update_time','request_time')}
def project(f):
    state=f['epoch']['value']['state'];i=state['instance_id'];opened=iso(f['context']['committed_at'])
    membership=dict(membership_id=state['membership_id'],issue_id=i,effective_at=opened,known_at=opened,member_ids=ACTORS)
    public=dict(public_snapshot_id=state['public_id'],issue_id=i,public_id=state['public_id'],public_vov_version='capture_vov_1',effective_at=opened,known_at=opened,preferences=f['context']['value']['preferences'])
    context=dict(context_id=state['context_id'],issue_id=i,public_snapshot_id=state['public_id'],public_snapshot_hash=S.hash_value(public),known_at=opened,value_context=dict(version='value-context-1',snapshot_id=state['context_id'],issue_id=i,taxonomy_version='1.0',parameters_version='capture_parameters_1',public_vov_version='capture_vov_1',effective_from=opened,preferences=public['preferences'],activation=f['context']['value']['activation'],provenance=f['context']['value']['provenance']))
    events=[];marks=[]
    for row in f['events']:
        e=row['value'];stamp=iso(row['committed_at']);event=dict(event_id=e['event_id'],action_id=e['action_id'],issue_id=i,actor_uid=e['actor_uid'],kind=e['kind'],occurred_at=stamp,completed_at=stamp if e['kind']=='task' else None,ordinal=e['ordinal'],known_at=stamp,membership_id=state['membership_id'],membership_hash=S.hash_value(membership),content_hash=e['content_hash']);events.append(event)
        selected=next((r for r in f['marks'] if r['value']['mark_id']==state['selected_marks'].get(e['event_id'])),None)
        marks.append(dict(mark_id=selected['value']['mark_id'] if selected else e['event_id']+'_empty',issue_id=i,event_id=e['event_id'],event_hash=S.hash_value(event),membership_id=state['membership_id'],membership_hash=S.hash_value(membership),known_at=iso(selected['committed_at']) if selected else stamp,entries=selected['value']['entries'] if selected else []))
    lifecycle=[dict(state='open',effective_at=opened,known_at=opened,revision='opened')]
    if f['closure']:
        stamp=iso(f['closure']['committed_at']);lifecycle.append(dict(state='closed',effective_at=stamp,known_at=stamp,revision='closed_'+str(f['closure']['value']['revision'])))
    input=dict(manifest=dict(version=S.VERSION,selection_version=S.POLICY,hash_version=S.HASH,calculation_version='contribution-offline-1',context_version='value-context-1',mapping_version='cr-domains-1',taxonomy_version='1.0',source_kind='synthetic_fixture',source_id='capture_'+i,source_revision='epoch_'+str(state['revision']),cutoff=iso(f['epoch']['committed_at']),actor_ids=ACTORS,coverage=dict(issues=True,events=True,contexts=True,memberships=True,assessments=False,marks=True),limits=S.LIMITS,record_hashes={}),issues=[dict(issue_id=i,public_id=state['public_id'],initial_context_id=state['context_id'],lifecycle=lifecycle)],events=events,publics=[public],contexts=[context],memberships=[membership],assessments=[],marks=marks)
    input['manifest']['record_hashes']={S.record_key(g,r):S.hash_value(r) for g in S.GROUPS for r in input[g]}
    try:S.resolve(input)
    except ValueError as exc:require(str(exc)=='source_incomplete','resolver_refusal')
    else:raise ValueError('false_complete_history')
    return dict(version='capture_projection-1',assurance='fixture_bound',epoch_id=state['epoch_id'],capture_epoch_hash=S.hash_value(f['epoch']),capture_record_hashes=[S.hash_value(r) for r in [f['context'],f['public'],f['membership'],*f['events'],*f['marks'],*([f['closure']] if f['closure'] else [])]],native_epoch_commit=f['epoch']['committed_at'],cutoff_projection='ceil_millisecond_with_logical_revision',assessment_status='pending',resolver_refusal='source_incomplete',input=input)

def check(frame,previous=None):
    require(frame['version']==VERSION and frame['session_id']=='contribution_capture_20261202_01','frame')
    rows={}
    prefix='contribution_capture_trials/'+frame['session_id']+'/'
    allowed={'controls','tasks','events','contexts','publics','memberships','mark_revisions','commands','epochs','projections'}
    for r in frame['records']:
        require(set(r)=={'key','value','committed_at','update_time','request_time'} and r['key'].startswith(prefix),'record')
        parts=r['key'][len(prefix):].split('/');require(len(parts)==2 and parts[0] in allowed,'path')
        require(r['key'] not in rows,'duplicate');require(native(r['committed_at'])==native(r['update_time']),'commit_binding');native(r['request_time']);S.hash_value(r['value']);rows[r['key']]=r
    if previous:
        for r in previous['records']:
            if r['key'][len(prefix):].split('/')[0] not in ('controls','tasks'):
                require(r['key'] in rows and S.hash_value(rows[r['key']])==S.hash_value(r),'immutable_rewrite')
    reports=[]
    def row(c,k):return wrap(rows[prefix+c+'/'+k])
    for i in INSTANCES:
        control=row('controls',i);state=control['value'];require(state['version']==VERSION and state['instance_id']==i and 0<=state['revision']<=24,'control')
        epoch_count=0
        for rev in range(state['revision']+1):
            epoch=row('epochs',i+'_epoch_'+str(rev));s=epoch['value']['state'];require(epoch['value']['source_hash']==S.hash_value(s) and s['revision']==rev and s['epoch_id']==i+'_epoch_'+str(rev),'epoch_hash');epoch_count+=1
            if rev==state['revision']:require(S.hash_value(s)==S.hash_value(state) and native(epoch['committed_at'])==native(control['committed_at']),'mixed_epoch')
            f=dict(epoch=epoch,context=row('contexts',s['context_id']),public=row('publics',s['public_id']),membership=row('memberships',s['membership_id']),events=[row('events',key) for key in s['events']],marks=[row('mark_revisions',key) for key in s['mark_revisions']],closure=row('events',s['closure_id']) if s['closure_id'] else None)
            require(f['membership']['value']['member_ids']==ACTORS==f['public']['value']['member_ids'],'denominator')
            for r in [f['context'],f['public'],f['membership'],*f['events'],*f['marks'],*([f['closure']] if f['closure'] else [])]:require(native(r['committed_at'])<=native(epoch['committed_at']) and r['value']['instance_id']==i,'future_record')
            completed=set();last=(0,0)
            for ordinal,r in enumerate(f['events'],1):
                e=r['value'];require(e['ordinal']==ordinal and e['event_id']==e['action_id'] and e['event_id']==s['events'][ordinal-1] and e['actor_uid'] in ACTORS and e['kind'] in ('task','task_msg') and e['task_id'] in s['task_ids'] and e['content_hash']==S.hash_value(e['text']) and e['context_id']==s['context_id'] and e['membership_id']==s['membership_id'] and e['public_id']==s['public_id'] and e['revision']<=rev,'event')
                require(native(r['committed_at'])>=last,'event_order');last=native(r['committed_at'])
                if e['kind']=='task':
                    require(e['task_id'] not in completed and e['actor_uid']==ACTORS[s['task_ids'].index(e['task_id'])],'task_owner');completed.add(e['task_id'])
            selected={}
            for r in f['marks']:
                m=r['value'];require(m['target_id'] in s['events'] and m['membership_id']==s['membership_id'] and m['revision']<=rev,'mark')
                entries=[(e['uid'],e['tag']) for e in m['entries']];require(len(set(entries))==len(entries) and all(uid in ACTORS and tag in ('good','funny','flood','rude','foolish') for uid,tag in entries),'mark_eligibility');selected[m['target_id']]=m['mark_id']
            require(selected==s['selected_marks'] and len(s['events'])<=6 and s['raw_count']==len(s['events'])+len(s['mark_revisions'])+bool(f['closure'])<=24 and s['feedback_status']=='open','raw_count')
            require((len(completed)==2)==(s['work_status']=='closed')==bool(f['closure']),'automatic_closure')
            if f['closure']:
                closure=f['closure'];require(closure['value']['vote_hash']==s['vote_hash'] and s['closed_epoch']==i+'_epoch_'+str(closure['value']['revision']),'closure_binding')
                closure_epoch=row('epochs',s['closed_epoch']);require(native(closure['committed_at'])==native(closure_epoch['committed_at']),'atomic_closure')
                tasks_at_close=[r for r in f['events'] if r['value']['kind']=='task'];require(max(native(r['committed_at']) for r in tasks_at_close)==native(closure['committed_at']),'final_task_atomic')
            expected=project(f)
            projection=rows.get(prefix+'projections/'+i+'_projection_'+str(rev))
            if projection:
                input=expected.pop('input');expected['input_hash']=S.hash_value(input)
                require(S.hash_value(projection['value'])==S.hash_value(expected),'projection_mismatch')
        for ti,key in enumerate(state['task_ids']):
            task=row('tasks',key)['value'];events=[r['value'] for r in f['events'] if r['value']['kind']=='task' and r['value']['task_id']==key];require(task['assigned_uid']==ACTORS[ti] and task['status']==('done' if events else 'pending') and task['event_id']==(events[0]['event_id'] if events else None),'current_task')
        reports.append(dict(instance=i,revision=state['revision'],epochs=epoch_count,events=len(state['events']),closure_count=bool(state['closure_id']),work_status=state['work_status'],feedback_status=state['feedback_status']))
    for r in frame['records']:
        if r['key'][len(prefix):].split('/')[0]=='commands':
            receipt=r['value'];require(receipt['actor_uid'] in ACTORS and receipt['result']['actor_uid']==receipt['actor_uid'] and receipt['result']['instance_id']==receipt['instance_id'] and receipt['result']['feedback_status']=='open','receipt');epoch=row('epochs',receipt['result']['epoch_id']);require(receipt['result']['revision']==epoch['value']['revision'],'receipt_epoch')
    return dict(complete=True,instances=reports,records=len(rows),assessment_refusal='source_incomplete',source_projections_independent=True,immutable_prefix_checked=previous is not None)
if __name__=='__main__':
    file=Path(sys.argv[1]);require(file.stat().st_size<=16*1024**2,'file_limit');frame=json.loads(file.read_text(encoding='utf8'));previous=json.loads(Path(sys.argv[2]).read_text(encoding='utf8')) if len(sys.argv)>2 else None;print(json.dumps(check(frame,previous)))
