"""Independent whole-native-row audit for the new bounded review rehearsal. No SDK."""
import base64,copy,gzip,io,json,re,sys
from pathlib import Path
import check_contribution_pending_review as P
import contribution_source as S
import contribution_offline as Math
import check_contribution_capture as Capture
import check_contribution_voting_emulator as Voting
VERSION='pending-review-ui-1';SESSION='pending_review_ui_20261203_01';INSTANCES=['automated_main','automated_race','human_main'];ACTORS=['10','100','101','102']
require=P.require;shape=P.shape;equal=lambda a,b:require(S.hash_value(a)==S.hash_value(b),'native_binding')

def check(frame,previous=None):
    require(frame['version']==VERSION and frame['session_id']==SESSION,'native_session')
    rows={};prefix='contribution_pending_review_trials/'+SESSION+'/'
    allowed={'controls','source_nodes','source_epochs','reports','review_cards','review_decisions','assessment_nodes','assessment_epochs','inputs','drafts','generations','commands'}
    for r in frame['records']:
        shape(r,['key','value','committed_at','update_time','request_time']);key=r['key'];require(type(key)is str and key.startswith(prefix) and key not in rows,'native_path');parts=key[len(prefix):].split('/');require(len(parts) in (2,4) and parts[0] in allowed,'native_path')
        if len(parts)==4:require(parts[0]=='generations' and parts[2] in ('nodes','members'),'native_path')
        for name in parts[1::2]:require(re.fullmatch(r'[-a-zA-Z0-9_]{1,160}',name) and name not in ('constructor','prototype','__proto__'),'native_id')
        require(Capture.native(r['committed_at'])==Capture.native(r['update_time']) and Capture.native(r['request_time'])<=Capture.native(r['committed_at']),'native_commit');S.hash_value(r['value']);rows[key]=r
    require(len(rows)<=1536,'native_paths')
    if previous:
        for old in previous['records']:
            col=old['key'][len(prefix):].split('/')[0]
            if col!='controls':require(old['key'] in rows,'native_deleted');equal(rows[old['key']],old)
    def row(c,k):require(prefix+c+'/'+k in rows,'native_missing_'+c);return rows[prefix+c+'/'+k]
    def blob(c,k,kind,maximum=262144):
        m=row(c,k)['value'];shape(m,['version','kind','hash','bytes','chunks']);require(m['version']==VERSION and m['kind']==kind and type(m['bytes'])is int and 0<m['bytes']<=maximum and 0<len(m['chunks'])<=64,'native_manifest');raw=''
        for n,d in enumerate(m['chunks']):
            shape(d,['id','hash']);v=row(c,d['id'])['value'];shape(v,['version','kind','index','text']);require(v['version']==VERSION and v['kind']==kind and v['index']==n and type(v['text'])is str,'native_chunk');P.bounded(v,7168);equal(S.hash_value(v),d['hash']);raw+=v['text']
        require(len(raw.encode('utf8'))==m['bytes'],'native_blob_size');out=json.loads(raw);equal(S.hash_value(out),m['hash']);return out
    cap=blob('source_nodes','import','import',1048576);shape(cap,['codec','raw_gzip_base64','witness_hash']);require(cap['codec']=='retained-gzip-base64-1' and len(cap['raw_gzip_base64'])<=262144,'import_codec')
    compressed=base64.b64decode(cap['raw_gzip_base64'],validate=True);require(base64.b64encode(compressed).decode()==cap['raw_gzip_base64'],'import_codec')
    with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as f:raw=f.read(1048577)
    require(len(raw)<=1048576,'import_limit');source=P.imported(raw);equal(cap['witness_hash'],source['witness_hash'])
    packet=blob('review_cards','packet','packet');shape(packet,['version','status','import_witness_hash','base_review_hash','card','report_decision']);require(packet['version']=='pending-review-packet-1' and packet['status']=='draft','packet');equal(packet['import_witness_hash'],source['witness_hash']);equal(packet['base_review_hash'],source['witness']['base_review_hash']);prepared=P.intake(source,packet['card'],packet['report_decision'])
    expected_review=json.loads((Path(__file__).resolve().parents[1]/'specs/tasks/Contribution-pending-review-fixtures/review.json').read_text(encoding='utf8'));review_pin=S.hash_value(expected_review);equal(frame['review_digest'],review_pin)
    earlier=blob('inputs','earlier','earlier');shape(earlier,['target','generation_hash','input']);equal(S.hash_value(earlier['target']),source['witness']['earlier_target_hash']);equal(earlier['generation_hash'],source['witness']['earlier_generation_hash']);equal(earlier['input'],source['earlier_input']);S.resolve(earlier['input'])
    native_report=row('reports',P.REPORT);equal(native_report['value'],source['report']['value']);require(native_report['value']['status']=='pending_review','report_mutation')
    commands={k.split('/')[-1]:r for k,r in rows.items() if k[len(prefix):].split('/')[0]=='commands'}
    for key,r in commands.items():shape(r['value'],['version','operation_id','actor_uid','request_hash','result']);require(r['value']['version']==VERSION and r['value']['operation_id']==key,'receipt');P.digest(r['value']['request_hash'])
    first_ids=[e['event_id'] for e in source['base_input']['events']]
    initial={m['event_id']:copy.deepcopy(m['entries']) for m in source['base_input']['marks']};initial[P.EVENT]=[]
    def epoch(r,i):
        v=r['value'];shape(v,['version','instance_id','revision','import_witness_hash','event_ids','marks']);require(v['version']==VERSION and v['instance_id']==i and type(v['revision'])is int and 0<=v['revision']<=24 and v['import_witness_hash']==source['witness_hash'] and v['event_ids'][:5]==first_ids and len(v['event_ids']) in (5,6) and len(set(v['event_ids']))==len(v['event_ids']),'epoch');shape(v['marks'],v['event_ids'])
        for eid,es in v['marks'].items():require(type(es)is list and len(es)<=20,'marks');Math.marks(dict(member_ids=ACTORS,entries=es))
        require(Capture.native(source['source_epoch']['committed_at'])<=Capture.native(r['committed_at']),'source_backdate');return v
    for i in INSTANCES:
        eps=sorted([r for k,r in rows.items() if k[len(prefix):].split('/')[0]=='source_epochs' and r['value'].get('instance_id')==i],key=lambda r:r['value']['revision'])
        require(eps,'missing_epochs')
        for n,r in enumerate(eps):
            v=epoch(r,i);require(v['revision']==n and r['key'].endswith('/'+i+'_source_'+str(n)),'epoch_order')
            if n==0:equal(v['marks'],initial);require(v['event_ids']==first_ids,'initial_events');continue
            old=eps[n-1]['value'];require(Capture.native(eps[n-1]['committed_at'])<=Capture.native(r['committed_at']),'epoch_time')
            same=[c for c in commands.values() if c['value']['result'].get('source_epoch')==i+'_source_'+str(n) and c['committed_at']==r['committed_at']]
            require(len(same)==1,'epoch_receipt');receipt=same[0];op=receipt['value']['operation_id']
            if v['event_ids']!=old['event_ids']:
                require(i=='automated_race' and len(old['event_ids'])==5 and v['event_ids']==old['event_ids']+['automated_race_pending_6'] and op=='supervisor_sixth','sixth_universe');equal({k:v['marks'][k] for k in old['marks']},old['marks']);require(v['marks']['automated_race_pending_6']==[],'sixth_marks')
                ev=row('source_nodes','automated_race_pending_6');equal(ev['committed_at'],r['committed_at']);equal(ev['value'],dict(version=VERSION,event_id='automated_race_pending_6',action_id='automated_race_pending_6',actor_uid='102',task_id='human_main_task_1',kind='task_msg',ordinal=6,text='Fixed sixth unassessed comment refusal control.'))
                req=dict(version=VERSION,instance_id=i,command='supervisor_append_sixth',operation_id=op,source_epoch=i+'_source_'+str(n-1),event_id='automated_race_pending_6')
            else:
                changes=[e for e in v['marks'] if v['marks'][e]!=old['marks'][e]];require(len(changes)==1,'mark_transition');event=changes[0];before=old['marks'][event];after=v['marks'][event];added=[x for x in after if x not in before];removed=[x for x in before if x not in after];require(len(added)+len(removed)==1,'mark_delta');entry=(added or removed)[0]
                req=dict(version=VERSION,instance_id=i,actor_uid=entry['uid'],command='set_reaction',operation_id=op,source_epoch=i+'_source_'+str(n-1),event_id=event,tag=entry['tag'],present=bool(added))
            equal(receipt['value']['request_hash'],S.hash_value(req));require(receipt['value']['actor_uid']==req.get('actor_uid','supervisor'),'receipt_owner')
    proofs={};errors=[]
    for k,r in rows.items():
        if k[len(prefix):].split('/')[0]!='assessment_epochs':continue
        a=r['value'];shape(a,['version','instance_id','source_epoch_id','source_epoch_hash','import_witness_hash','base_review_hash','review','review_hash','card_hash','report_decision_hash','publication_operation_id']);i=a['instance_id'];require(i in INSTANCES and a['version']==P.PROJECTION,'assessment')
        equal(a['review'],expected_review);equal(a['review_hash'],review_pin);equal(a['import_witness_hash'],source['witness_hash']);equal(a['base_review_hash'],prepared['base_review_hash']);equal(a['card_hash'],prepared['card_hash']);equal(a['report_decision_hash'],prepared['report_decision_hash'])
        e=row('source_epochs',a['source_epoch_id']);epoch(e,i);equal(a['source_epoch_hash'],S.hash_value(P.wrap(e)));require(len(e['value']['event_ids'])==5,'incomplete_publication')
        receipt=commands[a['publication_operation_id']];equal(receipt['committed_at'],r['committed_at']);req=dict(version=VERSION,instance_id=i,actor_uid='author_review',command='publish',operation_id=a['publication_operation_id'],source_epoch=a['source_epoch_id']);equal(receipt['value']['request_hash'],S.hash_value(req));require(receipt['value']['actor_uid']==req.get('actor_uid','supervisor'),'receipt_owner');require(receipt['value']['actor_uid']=='author_review','reviewer');equal(receipt['value']['result'],dict(assessment_id=k.split('/')[-1],source_epoch=a['source_epoch_id'],decision_id='decision_'+i));equal(row('review_decisions','decision_'+i)['value'],packet['report_decision'])
        w=dict(version=P.PROJECTION,source_epoch_id=a['source_epoch_id'],source_epoch_hash=S.hash_value(P.wrap(e)),source_committed_at=e['committed_at'],assessment_committed_at=r['committed_at'],receipt_committed_at=receipt['committed_at'],operation_id=a['publication_operation_id'])
        proofs[k.split('/')[-1]]=P.project(source,prepared,expected_review,review_pin,e['value']['marks'],w)
    require(len(frame['assessments'])==len(proofs),'assessment_proof_count')
    for proof in frame['assessments']:errors.append(Math.compare(proofs[proof['id']],proof['projection']))
    generations={}
    for proof in frame['generations']:
        data=blob('generations',proof['id'],'preview');shape(data,['version','instance_id','assessment_id','source_epoch_id','generation_hash']);require(data['version']==VERSION and data['instance_id']==proof['instance_id'],'generation');equal(data,proof['data']);projection=proofs[data['assessment_id']];require(data['source_epoch_id']==projection['witness']['source_epoch_id'],'preview_source');g=proof['generation'];equal(g['generation_hash'],data['generation_hash']);require(g['cutoff']==projection['input']['manifest']['cutoff'] and g['input']['public_id']=='pending_target_'+data['instance_id'],'preview_cutoff')
        require([m['uid'] for m in g['input']['members']]==ACTORS,'preview_members');equal(g['input']['members'],source['target']['members']);equal(g['input']['activation'],source['target']['activation']);equal(g['input']['weights'],source['target']['weights']);result=Voting.check(dict(profiles=g['input']['members'],public=g['public_input'],coverage=g['coverage'],actions=projection['resolved']['actions'],diagnostics=g['diagnostics'],board=g['board']));errors.append(result['max_absolute_error']);generations[proof['id']]=proof
    for i in INSTANCES:
        control=row('controls',i+'_source');v=control['value'];shape(v,['version','instance_id','revision','epoch_id','assessment_id','assessment_count','review_decision_id','preview_ids']);require(v['version']==VERSION and v['instance_id']==i and type(v['revision'])is int and 0<=v['revision']<=24 and type(v['assessment_count'])is int and 0<=v['assessment_count']<=4 and len(v['preview_ids'])<=4,'control');e=row('source_epochs',v['epoch_id']);require(e['value']['revision']==v['revision'] and Capture.native(e['committed_at'])<=Capture.native(control['committed_at']),'head');pubs=[a for a in frame['assessments'] if a['instance_id']==i];require(len(pubs)==v['assessment_count'],'assessment_counter')
        if v['assessment_id']:require(v['assessment_id'] in proofs and proofs[v['assessment_id']]['witness']['source_epoch_id']==v['epoch_id'] and len(e['value']['event_ids'])==5,'current_coverage')
        if v['review_decision_id']:require(v['review_decision_id']=='decision_'+i,'decision_id');equal(row('review_decisions',v['review_decision_id'])['value'],packet['report_decision'])
        for preview in v['preview_ids']:require(preview in generations,'missing_preview')
        for pid in v['preview_ids']:
            proof=generations[pid];req_result=dict(preview_id=pid,generation_hash=proof['data']['generation_hash'],source_epoch=proof['data']['source_epoch_id']);matches=[r for r in commands.values() if r['value']['result']==req_result];require(len(matches)==1,'preview_receipt');receipt=matches[0];req=dict(version=VERSION,instance_id=i,actor_uid='10',command='preview',operation_id=receipt['value']['operation_id'],source_epoch=proof['data']['source_epoch_id'],assessment_id=proof['data']['assessment_id']);equal(receipt['value']['request_hash'],S.hash_value(req));require(receipt['value']['actor_uid']==req.get('actor_uid','supervisor'),'receipt_owner');require(pid=='p_'+S.hash_value(req)[:48],'preview_id')
    for v in frame['views']:
        i=v['instance_id'];control=row('controls',i+'_source')['value'];require(v['version']==VERSION and v['actor_uid']=='10' and v['source_epoch']==control['epoch_id'],'view');equal(v['card'],packet['card']);equal(v['report']['raw'],source['report']['value']);require(v['earlier']['target_hash']==source['witness']['earlier_target_hash'] and v['earlier']['generation_hash']==source['witness']['earlier_generation_hash'],'earlier_vote');equal(S.hash_value(v['earlier']['target']),S.hash_value(earlier['target']['value']));equal(v['earlier']['board'],source['earlier_generation']['board']);require(v['earlier']['cutoff']==source['earlier_generation']['cutoff'],'earlier_cutoff');require(v['work_status']=='closed' and v['feedback_status']=='open','closure')
        if control['assessment_id']:require(v['status']=='published' and v['queue']['actions']==0 and v['publication']['selected']==5,'coverage_view')
        else:require(v['status']!='published' and v['queue']['actions']==len(row('source_epochs',control['epoch_id'])['value']['event_ids'])-4,'pending_view')
        if v['preview']:require(v['preview']['preview_id'] in generations,'view_preview');g=generations[v['preview']['preview_id']]['generation'];errors.extend([Math.compare(v['preview']['board'],g['board']),Math.compare(v['preview']['diagnostics'],g['diagnostics'])])
    maximum=max(errors,default=0);require(maximum<=1e-12,'numeric_error')
    return dict(complete=True,records=len(rows),assessments=len(proofs),generations=len(generations),max_absolute_error=maximum)

if __name__=='__main__':
    try:
        path=Path(sys.argv[1]);require(path.stat().st_size<=1048576,'readback_limit');x=json.loads(path.read_text(encoding='utf8'));previous=None
        if len(sys.argv)>2:previous=json.loads(Path(sys.argv[2]).read_text(encoding='utf8'))
        out=check(x,previous)
        if 'resources' in x:
            import check_contribution_pending_resources as Resources
            out.update(Resources.check(path.parent,x))
    except (ValueError,TypeError,KeyError,StopIteration,UnicodeError) as e:print(json.dumps(dict(complete=False,code=str(e))));raise SystemExit(1)
    print(json.dumps(out,separators=(',',':')))
