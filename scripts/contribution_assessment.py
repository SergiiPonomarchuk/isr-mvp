"""Independent assessment intake/source projection checker. No SDK/provider IO."""
import copy,hashlib,json,math,re,sys
import contribution_source as S
import contribution_offline as C
import check_contribution_capture as Capture
VERSION='contribution-assessment-1';PROJECTION='assessment-source-projection-1';COUNTS=[18,17,8,18,6,6,21,18,6,27]
def require(x,c):
    if not x:raise ValueError(c)
def shape(x,keys):require(type(x) is dict and set(x)==set(keys),'assessment_fields')
def text(x,maximum=2048):require(type(x) is str and x.strip() and len(x.encode('utf8'))<=maximum,'assessment_text');S.hash_value(x);return x
def identifier(x):require(type(x) is str and re.fullmatch(r'[-a-zA-Z0-9_]{1,64}',x) and x not in ('__proto__','constructor','prototype'),'assessment_id');return x
def number(x,lo,hi=math.inf):require(type(x) in (int,float) and math.isfinite(x) and lo<=x<=hi,'assessment_number');return x
def stamp(x):
    try:S.stamp(x)
    except Exception:raise ValueError('assessment_time')
    return x
def digest(x):require(type(x) is str and re.fullmatch('[0-9a-f]{64}',x),'assessment_hash');return x
def bounded(x,n):S.hash_value(x);require(len(json.dumps(x,ensure_ascii=False,separators=(',',':')).encode('utf8'))<=n,'assessment_limit')
def capture(raw,pin):
    shape(pin,['sha256','epoch_id']);digest(pin['sha256']);require(type(raw) is bytes and len(raw)<=1048576,'assessment_limit');require(hashlib.sha256(raw).hexdigest()==pin['sha256'],'capture_hash')
    x=json.loads(raw.decode('utf8',errors='strict'));Capture.check(x)
    rows={r['key'].split('/')[-2]+'/'+r['key'].split('/')[-1]:Capture.wrap(r) for r in x['records']};state=rows['controls/human_main']['value'];require(state['epoch_id']==pin['epoch_id'] and state['work_status']=='closed' and len(state['events'])==4,'capture_universe')
    f=dict(epoch=rows['epochs/'+state['epoch_id']],context=rows['contexts/'+state['context_id']],public=rows['publics/'+state['public_id']],membership=rows['memberships/'+state['membership_id']],events=[rows['events/'+i] for i in state['events']],marks=[rows['mark_revisions/'+i] for i in state['mark_revisions']],closure=rows['events/'+state['closure_id']])
    return dict(version=VERSION,raw_sha256=pin['sha256'],frame=f,projection=Capture.project(f),epoch_hash=S.hash_value(f['epoch']))
def binding(snapshot,event_id):
    f=snapshot['frame'];row=next((e for e in f['events'] if e['value']['event_id']==event_id),None);require(row,'assessment_event');v=row['value'];state=f['epoch']['value']['state']
    return dict(event_id=v['event_id'],action_id=v['action_id'],actor_uid=v['actor_uid'],issue_id='human_main',task_id=v['task_id'],kind=v['kind'],content_hash=v['content_hash'],captured_row_hash=S.hash_value(row),context_id=state['context_id'],context_hash=S.hash_value(f['context']),public_id=state['public_id'],public_hash=S.hash_value(f['public']),membership_id=state['membership_id'],membership_hash=S.hash_value(f['membership']))
def rubric(r,expected):
    shape(r,['version','taxonomy_version','item_ids','experience_unit','experience_definition','result_anchors','provenance']);require(r['version']=='assessment-rubric-1' and r['taxonomy_version']=='1.0' and r['experience_unit']=='relevant_practice_hours' and S.hash_value(r)==digest(expected),'assessment_rubric');text(r['experience_definition']);text(r['provenance']);shape(r['result_anchors'],['zero','one','above_one'])
    for v in r['result_anchors'].values():text(v)
    require(type(r['item_ids']) is list and len(r['item_ids'])==10,'assessment_items');seen=set()
    for index,xs in enumerate(r['item_ids']):
        require(type(xs) is list and len(xs)==COUNTS[index],'assessment_items')
        for item in xs:require(type(item) is str and re.fullmatch(str(index+1)+r'\.\d+\.\d+\.[a-z]',item) and item not in seen,'assessment_items');seen.add(item)
def intake(snapshot,cards,r,pins):
    shape(pins,['rubric_hash','card_hashes']);rubric(r,pins['rubric_hash']);bounded(cards,262144);require(type(cards) is list and len(cards)==4,'assessment_universe');f=snapshot['frame'];seen=set();ids=set();hashes={};missing=[];products=[];shape(pins['card_hashes'],[c['card_id'] for c in cards])
    for card in cards:
        shape(card,['version','card_id','binding','rubric_hash','taxonomy_version','evidence','intended_outcome','outcome_evidence_refs','all_null_reason','operands','domains']);require(card['version']==VERSION and card['taxonomy_version']=='1.0' and card['rubric_hash']==pins['rubric_hash'],'assessment_version');identifier(card['card_id']);bounded(card,32768);require(card['card_id'] not in ids,'assessment_duplicate');ids.add(card['card_id']);require(S.hash_value(card['binding'])==S.hash_value(binding(snapshot,card['binding']['event_id'])) and card['binding']['event_id'] not in seen,'assessment_source_binding');seen.add(card['binding']['event_id']);hashes[card['card_id']]=S.hash_value(card);require(hashes[card['card_id']]==digest(pins['card_hashes'][card['card_id']]),'assessment_card_hash');text(card['intended_outcome']);require(type(card['evidence']) is list and 1<=len(card['evidence'])<=12,'assessment_evidence');evidence={}
        for e in card['evidence']:
            shape(e,['evidence_id','kind','text']);identifier(e['evidence_id']);require(e['evidence_id'] not in evidence and e['kind'] in ('captured_text','supplied_synthetic_evidence','logged_metric','reviewed_estimate'),'assessment_evidence');text(e['text'])
            if e['kind']=='captured_text':require(e['text']==next(x for x in f['events'] if x['value']['event_id']==card['binding']['event_id'])['value']['text'],'assessment_evidence_binding')
            evidence[e['evidence_id']]=e
        require(any(e['kind']=='captured_text' for e in evidence.values()),'assessment_evidence_binding')
        def refs(xs,label):
            require(type(xs) is list and len(xs)<=12 and all(type(k) is str for k in xs) and len(set(xs))==len(xs),'assessment_references');require(all(k in evidence for k in xs),'assessment_references')
            if not xs:missing.append(card['card_id']+':'+label)
        refs(card['outcome_evidence_refs'],'outcome_evidence');shape(card['operands'],['time_hours','experience_normal','experience_person','experience_min','result']);known=True;values={}
        for key,o in card['operands'].items():
            shape(o,['value','unit','evidence_refs','reason']);text(o['reason']);expected='hours' if key=='time_hours' else 'intended_outcome_ratio' if key=='result' else r['experience_unit']
            if o['unit'] is None:missing.append(card['card_id']+':'+key+'_unit');known=False
            else:require(o['unit']==expected,'assessment_unit')
            refs(o['evidence_refs'],key+'_evidence')
            if o['value'] is None:known=False;missing.append(card['card_id']+':'+key)
            else:values[key]=number(o['value'],math.nextafter(0,1) if key=='experience_min' else 0)
        require(type(card['domains']) is list and len(card['domains'])==10,'assessment_domains');supported=0
        for index,d in enumerate(card['domains']):
            shape(d,['state','score','confidence','grounding','reason','evidence_refs','items']);require(d['state'] in ('supported_effect','not_engaged','insufficient_evidence'),'assessment_domain_state');number(d['confidence'],0,100);number(d['grounding'],0,40);text(d['reason']);refs(d['evidence_refs'],'domain_'+str(index))
            if d['state']=='supported_effect':
                number(d['score'],-100,100);require(d['score']==int(d['score']) and type(d['items']) is list and len(d['items'])==COUNTS[index],'assessment_items');supported+=1
                for item in d['items']:
                    if item is None:continue
                    shape(item,['score','reason','evidence_refs']);number(item['score'],-100,100);require(item['score']==int(item['score']),'assessment_items');text(item['reason']);refs(item['evidence_refs'],'item_'+str(index))
            else:
                require(d['score'] is None and d['items'] is None,'assessment_null')
                if d['state']=='insufficient_evidence':missing.append(card['card_id']+':domain_'+str(index))
        if not supported:
            if all(d['state']=='not_engaged' for d in card['domains']):text(card['all_null_reason'])
            elif card['all_null_reason'] is not None:text(card['all_null_reason'])
        else:require(card['all_null_reason'] is None,'assessment_null_reason')
        if known:
            complexity,force=C.magnitude(dict(kind=card['binding']['kind'],**values));products.append(dict(card_id=card['card_id'],complexity=complexity,proposed_force=force))
    require(all(e['value']['event_id'] in seen for e in f['events']),'assessment_universe');out=dict(version=VERSION,status='needs_evidence' if missing else 'draft',capture_hash=snapshot['raw_sha256'],capture_epoch_hash=snapshot['epoch_hash'],card_hashes=hashes,rubric_hash=pins['rubric_hash'],missing=missing,products=products,cards=copy.deepcopy(cards),rubric=copy.deepcopy(r));out['binding']=S.hash_value(dict(capture_hash=out['capture_hash'],card_hashes=hashes,rubric_hash=pins['rubric_hash']));return out
def review(record,expected):
    shape(record,['version','review_id','reviewer','scope','card_hashes','reviewed_at']);require(record['version']=='assessment-review-1' and record['scope'] in ('captured_human_four','unit_control'),'assessment_review');identifier(record['review_id']);require(record['reviewer']==('constructed_unit_authority' if record['scope']=='unit_control' else 'author'),'assessment_review');stamp(record['reviewed_at']);require(S.hash_value(record)==digest(expected),'assessment_review_pin');require(len(record['card_hashes'])==4,'assessment_review')
    for key,h in record['card_hashes'].items():text(key,64);digest(h)
    return dict(record=copy.deepcopy(record),digest=expected)
def payload(input,authority):
    require(input['status']=='draft' and input['card_hashes']==authority['record']['card_hashes'],'assessment_review_changed')
    return dict(version=VERSION,capture_hash=input['capture_hash'],capture_epoch_hash=input['capture_epoch_hash'],rubric_hash=input['rubric_hash'],card_hashes=copy.deepcopy(input['card_hashes']),cards=copy.deepcopy(input['cards']),review_hash=authority['digest'],assurance='fixture_bound',scope=authority['record']['scope'])
def project(snapshot,input,authority,receipt,cutoff):
    p=payload(input,authority);shape(receipt,['version','payload_hash','review_hash','started_at','verified_at']);require(receipt['version']=='assessment-publication-1' and receipt['payload_hash']==S.hash_value(p) and receipt['review_hash']==authority['digest'],'assessment_publication');stamp(receipt['started_at']);stamp(receipt['verified_at']);stamp(cutoff);require(receipt['started_at']>=authority['record']['reviewed_at'] and receipt['started_at']>=Capture.iso(snapshot['frame']['epoch']['committed_at']) and receipt['verified_at']>=receipt['started_at'] and cutoff>=receipt['verified_at'],'assessment_publication_time');x=copy.deepcopy(snapshot['projection']['input']);x['manifest'].update(source_id='assessed_human_capture',cutoff=cutoff);x['manifest']['coverage']['assessments']=True;x['assessments']=[]
    for card in input['cards']:
        event=next(e for e in x['events'] if e['event_id']==card['binding']['event_id']);x['assessments'].append(dict(assessment_id=S.hash_value(card),issue_id=event['issue_id'],event_id=event['event_id'],event_hash=S.hash_value(event),known_at=receipt['verified_at'],domains=[d['score'] for d in card['domains']],**{k:o['value'] for k,o in card['operands'].items()},evidence_hash=S.hash_value(dict(card=card,review_hash=authority['digest'],rubric_hash=input['rubric_hash']))))
    snapshot_hash=S.hash_value(dict(version=PROJECTION,capture_epoch_hash=snapshot['epoch_hash'],capture_hash=snapshot['raw_sha256'],event_universe=[e['event_id'] for e in x['events']],selected_mark_hashes=[S.hash_value(m) for m in x['marks']],payload_hash=S.hash_value(p),receipt_hash=S.hash_value(receipt),review_hash=authority['digest'],cutoff=cutoff));x['manifest']['source_revision']=snapshot_hash;x['manifest']['record_hashes']={S.record_key(g,r):S.hash_value(r) for g in S.GROUPS for r in x[g]};bounded(x,1048576);resolved=S.resolve(x);require(len(resolved['actions'])==4 and not resolved['excluded'],'assessment_incomplete_at_cutoff');return dict(version=PROJECTION,assurance='fixture_bound',scope=authority['record']['scope'],snapshot_hash=snapshot_hash,input=x,resolved=resolved,payload=p,receipt=copy.deepcopy(receipt))
def check(frame):
    snap=capture(frame['capture_raw'].encode('utf8'),frame['capture_pin']);out=intake(snap,frame['cards'],frame['rubric'],frame['pins']);maximum=C.compare(out,frame['intake']);result=dict(complete=True,status=out['status'],cards=len(out['cards']),max_absolute_error=maximum)
    if 'projection' in frame:
        authority=review(frame['review'],frame['review_pin']);expected=project(snap,out,authority,frame['receipt'],frame['cutoff']);maximum=max(maximum,C.compare(expected,frame['projection']))
        if 'generation' in frame:
            g=frame['generation'];numeric=C.evaluate(g['public_input'],expected['resolved']['actions'],[p['uid'] for p in g['input']['members']]);maximum=max(maximum,C.compare(numeric,g['diagnostics']));import check_contribution_voting_emulator as V
            reading=dict(profiles=g['input']['members'],public=g['public_input'],coverage=g['coverage'],actions=expected['resolved']['actions'],diagnostics=g['diagnostics'],board=g['board']);maximum=max(maximum,V.check(reading)['max_absolute_error'])
        result.update(scope=authority['record']['scope'],selected=4,max_absolute_error=maximum)
    return result
if __name__=='__main__':
    raw=sys.stdin.buffer.read(2*1024**2+1);require(len(raw)<=2*1024**2,'assessment_limit')
    try:result=check(json.loads(raw.decode('utf8',errors='strict')))
    except ValueError as exc:result=dict(complete=False,code=str(exc))
    print(json.dumps(result,separators=(',',':'),ensure_ascii=False))
