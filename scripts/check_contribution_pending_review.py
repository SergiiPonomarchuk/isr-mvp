"""Independent pinned import, one-card intake and five-action numeric audit. No SDK."""
import copy,hashlib,json,math,re,sys
import contribution_source as S
import contribution_assessment as A
import contribution_offline as C
import check_contribution_capture as Capture
import check_contribution_assessed_ui as Old
import check_contribution_voting_emulator as Voting
VERSION='pending-action-assessment-1';PROJECTION='pending-source-projection-1'
RAW_SHA='0c5ce36d46f088c6ce515d4ee965877f03c965aa060713ffcac8b89ca411f4f1'
SESSION='assessed_history_ui_review_20261203_01';EVENT='c_64c0712e-c705-428e-9c42-0d76e5780093';REPORT='r_25d5a59e-1ad4-4b12-bf3d-8ec13cd2e270'
COUNTS=A.COUNTS
require=A.require;shape=A.shape;text=A.text;identifier=A.identifier;number=A.number;digest=A.digest;stamp=A.stamp;bounded=A.bounded;rubric=A.rubric

def wrap(r):return {k:r[k] for k in ('value','committed_at','update_time','request_time')}
def binding(snapshot,event_id):require(event_id==EVENT,'pending_event');return snapshot['expected_binding']
def imported(raw):
    require(type(raw)is bytes and len(raw)<=1048576 and hashlib.sha256(raw).hexdigest()==RAW_SHA,'retained_source_hash')
    x=json.loads(raw.decode('utf8',errors='strict'));Old.check(x,expected_session=SESSION)
    prefix='contribution_assessed_ui_trials/'+SESSION+'/'
    rows={r['key'][len(prefix):]:wrap(r) for r in x['records']}
    def blob(col,key,kind):
        m=rows[col+'/'+key]['value'];require(m['kind']==kind,'blob_kind');v=json.loads(''.join(rows[col+'/'+d['id']]['value']['text'] for d in m['chunks']));require(S.hash_value(v)==m['hash'],'blob_hash');return v
    cap=blob('source_nodes','baseline','capture');approved=blob('assessment_nodes','approved','assessment')
    snap=A.capture(cap['capture_raw'].encode(),cap['capture_pin']);base=copy.deepcopy(snap['projection']['input']);state=snap['frame']['epoch']['value']['state']
    comment=rows['source_nodes/'+EVENT];v=comment['value'];report=rows['reports/'+REPORT];epochs=[rows['source_epochs/human_main_source_'+str(n)] for n in range(4)]
    root=rows['controls/human_main_source'];require(root['value']['revision']==3 and root['value']['epoch_id']=='human_main_source_3' and root['committed_at']==epochs[3]['committed_at'],'retained_head')
    initial={m['event_id']:copy.deepcopy(m['entries']) for m in base['marks']};ids=[e['event_id'] for e in base['events']]
    require(epochs[0]['value']['marks']==initial and epochs[0]['value']['comment_ids']==[],'retained_initial')
    for n in range(1,4):
        expected=copy.deepcopy(initial)
        if n==2:expected[ids[0]]=[dict(uid='101',tag='good')]
        require(epochs[n]['value']['marks']==expected and epochs[n]['value']['comment_ids']==[EVENT] and Capture.native(epochs[n-1]['committed_at'])<=Capture.native(epochs[n]['committed_at']),'retained_epoch_chain')
        if n>=2:
            receipts=[r for k,r in rows.items() if k.startswith('commands/') and r['value']['result'].get('source_epoch')=='human_main_source_'+str(n)]
            require(len(receipts)==1,'retained_receipt');r=receipts[0]
            req=dict(version='contribution-assessed-ui-1',command='set_reaction',instance_id='human_main',actor_uid='101',operation_id=r['value']['operation_id'],source_epoch='human_main_source_'+str(n-1),event_id=ids[0],tag='good',present=n==2)
            require(r['value']['request_hash']==S.hash_value(req) and r['committed_at']==epochs[n]['committed_at'],'retained_receipt')
    intro=rows['commands/'+EVENT[2:]];req=dict(version='contribution-assessed-ui-1',command='add_comment',instance_id='human_main',actor_uid='102',operation_id=EVENT[2:],source_epoch='human_main_source_0',task_id=v['task_id'],text=v['text'])
    require(intro['value']['request_hash']==S.hash_value(req) and intro['committed_at']==comment['committed_at']==epochs[1]['committed_at'],'retained_introduction')
    rep=rows['commands/'+REPORT[2:]];req=dict(version='contribution-assessed-ui-1',command='save_report',instance_id='human_main',actor_uid='10',operation_id=REPORT[2:],event_id=report['value']['event_id'],text=report['value']['text'])
    require(rep['value']['request_hash']==S.hash_value(req) and rep['committed_at']==report['committed_at'],'retained_report')
    member=base['memberships'][0];event=dict(event_id=EVENT,action_id=EVENT,issue_id='human_main',actor_uid=v['actor_uid'],kind='task_msg',occurred_at=Capture.iso(comment['committed_at']),completed_at=None,ordinal=5,known_at=Capture.iso(comment['committed_at']),membership_id=member['membership_id'],membership_hash=S.hash_value(member),content_hash=S.hash_value(dict(text=v['text'],task_id=v['task_id'])))
    base['events'].append(event)
    bind=dict(event_id=EVENT,action_id=EVENT,actor_uid=v['actor_uid'],issue_id='human_main',task_id=v['task_id'],kind='task_msg',content_hash=event['content_hash'],captured_row_hash=S.hash_value(comment),context_id=state['context_id'],context_hash=S.hash_value(snap['frame']['context']),public_id=state['public_id'],public_hash=S.hash_value(snap['frame']['public']),membership_id=state['membership_id'],membership_hash=S.hash_value(snap['frame']['membership']))
    target=rows['controls/human_main_target'];g=next(p['generation'] for p in x['generations'] if p['id']==target['value']['generation_id'])
    witness=dict(version=PROJECTION,raw_sha256=RAW_SHA,original_capture_hash=snap['raw_sha256'],epoch_hashes=[S.hash_value(e) for e in epochs],head_hash=S.hash_value(root),comment_hash=S.hash_value(comment),introduction_receipt_hash=S.hash_value(intro),event_ids=[e['event_id'] for e in base['events']],binding=bind,mark_provenance='retained_writer_no_comment_mark_channel',base_review_hash=approved['review_pin'],base_card_hashes=approved['pins']['card_hashes'],report_hash=S.hash_value(report),earlier_target_hash=S.hash_value(target),earlier_generation_hash=g['generation_hash'])
    return dict(witness=witness,witness_hash=S.hash_value(witness),binding=bind,comment=comment,report=report,base_input=base,base_cards=approved['cards'],rubric=approved['rubric'],rubric_hash=approved['pins']['rubric_hash'],source_epoch=epochs[3],earlier_input=x['assessments'][0]['input'],earlier_target=target,earlier_generation=g,target=blob('inputs','target','target')['target'])

def _one(snapshot,cards,r,pins):
    shape(pins,['rubric_hash','card_hashes']);rubric(r,pins['rubric_hash']);bounded(cards,262144);require(type(cards) is list and len(cards)==1,'assessment_universe');f=snapshot['frame'];seen=set();ids=set();hashes={};missing=[];products=[];shape(pins['card_hashes'],[c['card_id'] for c in cards])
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

def intake(source,card,decision):
    shape(decision,['version','decision_id','report_id','report_row_hash','target_event_id','target_event_hash','target_card_hash','reviewer','disposition','reason']);identifier(decision['decision_id']);text(decision['reason']);bounded(decision,8192)
    e=next(e for e in source['base_input']['events'] if e['event_id']==source['report']['value']['event_id']);c=next(c for c in source['base_cards'] if c['binding']['event_id']==e['event_id'])
    require(decision['version']=='report-review-1' and decision['report_id']==REPORT and decision['report_row_hash']==S.hash_value(source['report']) and decision['target_event_id']==e['event_id'] and decision['target_event_hash']==S.hash_value(e) and decision['target_card_hash']==S.hash_value(c) and decision['reviewer']=='author' and decision['disposition'] in ('reviewed_no_change','requires_correction_decision'),'pending_report_binding')
    require(card['binding']==source['binding'],'pending_card_binding');bounded(dict(cards=source['base_cards']+[card],decision=decision),262144)
    snapshot=dict(frame=dict(events=[dict(value=source['comment']['value'])]),expected_binding=source['binding'],raw_sha256=RAW_SHA,epoch_hash=source['witness_hash'])
    pin=dict(rubric_hash=source['rubric_hash'],card_hashes={card['card_id']:S.hash_value(card)})
    old=_one(snapshot,[card],source['rubric'],pin);products=None
    if old['products']:products={k:v for k,v in old['products'][0].items() if k!='card_id'}
    return dict(version=VERSION,status=old['status'],import_witness_hash=source['witness_hash'],base_review_hash=source['witness']['base_review_hash'],card_hash=S.hash_value(card),report_decision_hash=S.hash_value(decision),missing=[x.split(':',1)[1] for x in old['missing']],products=products,card=copy.deepcopy(card),report_decision=copy.deepcopy(decision))

def project(source,prepared,review,review_pin,marks,w):
    shape(review,['version','review_id','reviewer','scope','import_witness_hash','base_review_hash','card_hash','report_decision_hash','reviewed_at']);identifier(review['review_id']);stamp(review['reviewed_at']);require(review['version']=='pending-action-review-1' and review['scope'] in ('captured_pending_one','constructed_unit_control') and review['reviewer']==('author' if review['scope']=='captured_pending_one' else 'constructed_unit_authority') and S.hash_value(review)==digest(review_pin),'pending_review_required')
    require(prepared['status']=='draft' and all(prepared[k]==review[k] for k in ('import_witness_hash','base_review_hash','card_hash','report_decision_hash')),'pending_review_changed')
    shape(w,['version','source_epoch_id','source_epoch_hash','source_committed_at','assessment_committed_at','receipt_committed_at','operation_id']);require(w['version']==PROJECTION,'pending_publication');identifier(w['source_epoch_id']);identifier(w['operation_id']);digest(w['source_epoch_hash'])
    require(w['assessment_committed_at']==w['receipt_committed_at'] and Capture.native(source['source_epoch']['committed_at'])<=Capture.native(w['source_committed_at'])<=Capture.native(w['assessment_committed_at']),'pending_publication_time');cutoff=Capture.iso(w['assessment_committed_at']);require(cutoff>=review['reviewed_at'],'pending_publication_time')
    x=copy.deepcopy(source['base_input']);shape(marks,[e['event_id'] for e in x['events']])
    for es in marks.values():require(type(es)is list and len(es)<=20,'pending_marks');C.marks(dict(member_ids=['10','100','101','102'],entries=es))
    x['manifest'].update(source_id='pending_review_human',cutoff=cutoff,source_revision=S.hash_value(dict(version=PROJECTION,import_witness_hash=source['witness_hash'],base_review_hash=prepared['base_review_hash'],review_hash=review_pin,card_hash=prepared['card_hash'],report_decision_hash=prepared['report_decision_hash'],marks=marks,witness=w)));x['manifest']['coverage']['assessments']=True;x['assessments']=[]
    for card in source['base_cards']+[prepared['card']]:
        event=next(e for e in x['events'] if e['event_id']==card['binding']['event_id']);rh=review_pin if card is prepared['card'] else prepared['base_review_hash']
        x['assessments'].append(dict(assessment_id=S.hash_value(card),issue_id=event['issue_id'],event_id=event['event_id'],event_hash=S.hash_value(event),known_at=cutoff,domains=[d['score'] for d in card['domains']],**{k:o['value'] for k,o in card['operands'].items()},evidence_hash=S.hash_value(dict(card=card,review_hash=rh,rubric_hash=source['rubric_hash']))))
    x['marks']=[dict(mark_id='m_'+S.hash_value([w['source_epoch_id'],e['event_id']])[:48],issue_id=e['issue_id'],event_id=e['event_id'],event_hash=S.hash_value(e),membership_id=e['membership_id'],membership_hash=e['membership_hash'],known_at=Capture.iso(w['source_committed_at']),entries=copy.deepcopy(marks[e['event_id']])) for e in x['events']]
    x['manifest']['record_hashes']={S.record_key(g,r):S.hash_value(r) for g in S.GROUPS for r in x[g]};bounded(x,1048576);resolved=S.resolve(x);require(len(resolved['actions'])==5 and not resolved['excluded'],'pending_source_incomplete')
    return dict(version=PROJECTION,assurance='fixture_bound',scope=review['scope'],import_witness_hash=source['witness_hash'],review_hash=review_pin,witness=copy.deepcopy(w),input=x,resolved=resolved)

def check(frame):
    source=imported(frame['retained_raw'].encode('utf8'));p=frame['packet'];prepared=intake(source,p['card'],p['report_decision']);maximum=max(C.compare(source['witness'],frame['import_witness']),C.compare(prepared,frame['intake']))
    out=dict(complete=True,status=prepared['status'],max_absolute_error=maximum)
    if 'projection' in frame:
        expected=project(source,prepared,frame['review'],frame['review_pin'],frame['marks'],frame['publication']);maximum=max(maximum,C.compare(expected,frame['projection']))
        if 'generation' in frame:
            g=frame['generation'];v=Voting.check(dict(profiles=g['input']['members'],public=g['public_input'],coverage=g['coverage'],actions=expected['resolved']['actions'],diagnostics=g['diagnostics'],board=g['board']));maximum=max(maximum,v['max_absolute_error'])
        out.update(selected=5,scope=frame['review']['scope'],max_absolute_error=maximum)
    return out

if __name__=='__main__':
    try:
        raw=sys.stdin.buffer.read(2*1024**2+1);require(len(raw)<=2*1024**2,'pending_limit');out=check(json.loads(raw.decode('utf8',errors='strict')))
    except (ValueError,TypeError,KeyError,StopIteration,UnicodeError) as e:out=dict(complete=False,code=str(e))
    print(json.dumps(out,ensure_ascii=False,separators=(',',':')))
