"""Independent strict fixture source-history selection and hash checker; no SDK/provider IO."""
import copy,datetime,hashlib,json,math,re,struct,sys
import contribution_offline as C
VERSION='contribution-source-1';POLICY='contribution-source-selection-1';HASH='contribution-source-hash-1'
LIMITS=dict(actors=8,issues=4,events=24,contexts=12,membership_marks=8)
GROUPS=('issues','events','publics','contexts','memberships','assessments','marks')
IDS=dict(issues='issue_id',events='event_id',publics='public_snapshot_id',contexts='context_id',memberships='membership_id',assessments='assessment_id',marks='mark_id')
FIELDS={
 'issues':'issue_id public_id initial_context_id lifecycle',
 'events':'event_id action_id issue_id actor_uid kind occurred_at completed_at ordinal known_at membership_id membership_hash content_hash',
 'publics':'public_snapshot_id issue_id public_id public_vov_version effective_at known_at preferences',
 'contexts':'context_id issue_id public_snapshot_id public_snapshot_hash known_at value_context',
 'memberships':'membership_id issue_id effective_at known_at member_ids',
 'assessments':'assessment_id issue_id event_id event_hash known_at domains time_hours experience_normal experience_person experience_min result evidence_hash',
 'marks':'mark_id issue_id event_id event_hash membership_id membership_hash known_at entries'}
MANIFEST='version selection_version hash_version calculation_version context_version mapping_version taxonomy_version source_kind source_id source_revision cutoff actor_ids coverage limits record_hashes'
COVERAGE='issues events contexts memberships assessments marks'
def require(ok,code):
    if not ok:raise ValueError(code)
def shape(x,keys):
    if isinstance(keys,str):keys=keys.split()
    require(type(x) is dict and set(x)==set(keys),'source_fields')
def identifier(x):require(type(x) is str and re.fullmatch(r'[-a-zA-Z0-9_]{1,64}',x) is not None and x not in ('__proto__','constructor','prototype'),'source_identifier')
def stamp(x):
    require(type(x) is str and re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z',x) is not None,'source_time')
    try:datetime.datetime.strptime(x,'%Y-%m-%dT%H:%M:%S.%fZ')
    except ValueError:raise ValueError('source_time') from None
    return x
def sequence(xs,n):require(type(xs) is list and len(xs)<=n,'source_limit')
def unique_ids(xs):
    sequence(xs,8)
    for x in xs:identifier(x)
    require(len(set(xs))==len(xs),'source_duplicate')
def number(x,lo,hi=math.inf):require(type(x) in (int,float) and math.isfinite(x) and lo<=x<=hi,'source_numeric')
def vector(xs,n,lo,hi):
    require(type(xs) is list and len(xs)==n,'source_numeric')
    for x in xs:
        if x is not None:number(x,lo,hi)
def digest(x):require(type(x) is str and re.fullmatch('[0-9a-f]{64}',x) is not None,'source_hash')
def hash_value(value):
    nodes=0;active=set()
    def visit(x,depth):
        nonlocal nodes
        nodes+=1;require(depth<=32 and nodes<=60000,'source_limit')
        if x is None:return ['null']
        if type(x) is bool:return ['bool',x]
        if type(x) in (int,float):
            try:n=float(x)
            except OverflowError:raise ValueError('source_numeric') from None
            require(math.isfinite(n),'source_numeric');return ['number',struct.pack('>d',0.0 if n==0 else n).hex()]
        if type(x) is str:
            try:x.encode('utf-8')
            except UnicodeEncodeError:raise ValueError('source_string') from None
            return ['string',x]
        require(type(x) in (dict,list) and id(x) not in active,'source_type');active.add(id(x))
        if type(x) is list:out=['array',[visit(v,depth+1) for v in x]]
        else:
            require(all(type(k) is str for k in x),'source_type')
            try:
                for key in x:key.encode('utf-8')
            except UnicodeEncodeError:raise ValueError('source_string') from None
            out=['object',[[k,visit(x[k],depth+1)] for k in sorted(x,key=lambda k:k.encode('utf-16-be'))]]
        active.remove(id(x));return out
    raw=json.dumps(visit(value,0),ensure_ascii=False,separators=(',',':')).encode('utf-8');return hashlib.sha256(raw).hexdigest()
def record_key(group,row):return group+'/'+row['issue_id']+'/'+row[IDS[group]]
def indexed(rows,key):
    out={}
    for r in rows:
        k=key(r);require(k not in out,'source_duplicate');out[k]=r
    return out
def context_shape(h):
    shape(h,'version snapshot_id issue_id taxonomy_version parameters_version public_vov_version effective_from preferences activation provenance');require(h['version']==C.CONTEXT and h['taxonomy_version']=='1.0','source_version')
    for k in ('snapshot_id','issue_id','parameters_version','public_vov_version'):identifier(h[k])
    stamp(h['effective_from']);vector(h['preferences'],36,0,100);shape(h['activation'],'cr cs');vector(h['activation']['cr'],36,0,1);shape(h['activation']['cs'],'work family private crisis')
    for v in h['activation']['cs'].values():
        if v is not None:number(v,0,1)
    require(type(h['provenance']) is str and 0<len(h['provenance'].encode('utf-16-le'))<=512,'source_type')
def validate(x):
    hash_value(x);require(len(json.dumps(x,ensure_ascii=False,separators=(',',':')).encode('utf-8'))<=1048576,'source_limit');shape(x,['manifest',*GROUPS]);m=x['manifest'];shape(m,MANIFEST)
    versions=dict(version=VERSION,selection_version=POLICY,hash_version=HASH,calculation_version=C.VERSION,context_version=C.CONTEXT,mapping_version='cr-domains-1',taxonomy_version='1.0',source_kind='synthetic_fixture');require(all(m[k]==v for k,v in versions.items()),'source_version');identifier(m['source_id']);identifier(m['source_revision']);stamp(m['cutoff']);unique_ids(m['actor_ids']);shape(m['coverage'],COVERAGE);require(all(v is True for v in m['coverage'].values()),'source_incomplete');shape(m['limits'],LIMITS);require(all(type(m['limits'][k]) in (int,float) and m['limits'][k]==v for k,v in LIMITS.items()),'source_limit')
    for group in GROUPS:
        sequence(x[group],4 if group=='issues' else 12 if group in ('contexts','publics') else 8 if group in ('memberships','marks') else 24)
        for row in x[group]:shape(row,FIELDS[group]);identifier(row['issue_id']);identifier(row[IDS[group]])
    require(len(x['memberships'])+len(x['marks'])<=8,'source_limit');expected={}
    for group in GROUPS:
        for row in x[group]:
            key=record_key(group,row);require(key not in expected,'source_duplicate');expected[key]=hash_value(row)
    shape(m['record_hashes'],expected)
    for key,value in expected.items():digest(m['record_hashes'][key]);require(m['record_hashes'][key]==value,'source_hash')
    issues=indexed(x['issues'],lambda r:r['issue_id']);memberships=indexed(x['memberships'],lambda r:r['membership_id']);events=indexed(x['events'],lambda r:r['event_id']);contexts=indexed(x['contexts'],lambda r:(r['issue_id'],r['context_id']));publics=indexed(x['publics'],lambda r:(r['issue_id'],r['public_snapshot_id']));assessments=indexed(x['assessments'],lambda r:r['event_id']);marks=indexed(x['marks'],lambda r:r['event_id']);indexed(x['events'],lambda r:r['action_id'])
    for r in x['issues']:
        identifier(r['public_id']);identifier(r['initial_context_id']);sequence(r['lifecycle'],2);require(len(r['lifecycle'])>0,'source_lifecycle')
        for e in r['lifecycle']:shape(e,'state effective_at known_at revision');identifier(e['revision']);stamp(e['effective_at']);stamp(e['known_at']);require(e['known_at']>=e['effective_at'],'source_lifecycle')
        first=r['lifecycle'][0];last=r['lifecycle'][-1];require(first['state']=='open' and (len(r['lifecycle'])==1 or last['state']=='closed' and last['effective_at']>=first['effective_at'] and last['known_at']>=first['known_at'] and last['revision']!=first['revision']),'source_lifecycle');require((r['issue_id'],r['initial_context_id']) in contexts,'source_missing_context')
    for r in x['memberships']:
        require(r['issue_id'] in issues,'source_binding');stamp(r['effective_at']);stamp(r['known_at']);require(r['known_at']>=r['effective_at'] and r['known_at']>=issues[r['issue_id']]['lifecycle'][0]['known_at'],'source_time');unique_ids(r['member_ids']);require(all(uid in m['actor_ids'] for uid in r['member_ids']),'source_membership')
    for r in x['publics']:
        issue=issues.get(r['issue_id']);require(issue is not None and r['public_id']==issue['public_id'],'source_binding');identifier(r['public_id']);identifier(r['public_vov_version']);stamp(r['effective_at']);stamp(r['known_at']);require(r['known_at']>=r['effective_at'] and r['known_at']>=issue['lifecycle'][0]['known_at'],'source_time');vector(r['preferences'],36,0,100)
    for r in x['contexts']:
        issue=issues.get(r['issue_id']);p=publics.get((r['issue_id'],r['public_snapshot_id']));identifier(r['public_snapshot_id']);digest(r['public_snapshot_hash']);stamp(r['known_at']);h=r['value_context'];context_shape(h);require(issue is not None and p is not None and r['public_snapshot_hash']==hash_value(p) and h['issue_id']==r['issue_id'] and h['snapshot_id']==r['context_id'] and p['public_vov_version']==h['public_vov_version'] and hash_value(p['preferences'])==hash_value(h['preferences']) and p['effective_at']<=h['effective_from'] and p['known_at']<=r['known_at'] and r['known_at']>=h['effective_from'] and r['known_at']>=issue['lifecycle'][0]['known_at'],'source_context')
        if r['context_id']==issue['initial_context_id']:require(h['effective_from']==issue['lifecycle'][0]['effective_at'],'source_context')
    for e in x['events']:
        issue=issues.get(e['issue_id']);member=memberships.get(e['membership_id'])
        for k in ('action_id','actor_uid','membership_id'):identifier(e[k])
        digest(e['membership_hash']);digest(e['content_hash']);stamp(e['occurred_at']);stamp(e['known_at']);require(e['kind'] in C.TYPES,'source_type');require(issue is not None and e['actor_uid'] in m['actor_ids'] and e['occurred_at']>=issue['lifecycle'][0]['effective_at'] and e['known_at']>=e['occurred_at'],'source_binding')
        if e['kind']=='task':
            if e['completed_at'] is None:require(e['ordinal'] is None,'source_ordinal')
            else:stamp(e['completed_at']);require(e['completed_at']==e['occurred_at'],'source_time');require(type(e['ordinal']) in (int,float) and e['ordinal']>0 and e['ordinal']<=9007199254740991 and e['ordinal']==int(e['ordinal']),'source_ordinal')
        else:require(e['completed_at'] is None and type(e['ordinal']) in (int,float) and e['ordinal']>0 and e['ordinal']<=9007199254740991 and e['ordinal']==int(e['ordinal']),'source_ordinal')
        require(member is not None and member['issue_id']==e['issue_id'] and hash_value(member)==e['membership_hash'] and e['actor_uid'] in member['member_ids'] and member['effective_at']<=e['occurred_at'] and member['known_at']<=e['occurred_at'],'source_membership')
    for issue in x['issues']:
        performed=sorted((e for e in x['events'] if e['issue_id']==issue['issue_id'] and e['ordinal'] is not None),key=lambda e:e['ordinal'])
        for i,e in enumerate(performed):require(e['ordinal']==i+1 and (i==0 or performed[i-1]['occurred_at']<=e['occurred_at']),'source_ordinal')
    for a in x['assessments']:
        e=events.get(a['event_id']);identifier(a['event_id']);digest(a['event_hash']);digest(a['evidence_hash']);stamp(a['known_at']);require(e is not None and a['issue_id']==e['issue_id'] and a['event_hash']==hash_value(e) and a['known_at']>=e['occurred_at'],'source_assessment');vector(a['domains'],10,-100,100)
        try:C.magnitude(dict(a,kind=e['kind']))
        except (ValueError,OverflowError,ZeroDivisionError):raise ValueError('source_force') from None
    for r in x['marks']:
        e=events.get(r['event_id']);member=memberships.get(r['membership_id']);identifier(r['event_id']);identifier(r['membership_id']);digest(r['event_hash']);digest(r['membership_hash']);stamp(r['known_at']);require(e is not None and member is not None and r['issue_id']==e['issue_id'] and member['issue_id']==e['issue_id'] and r['event_hash']==hash_value(e) and r['membership_hash']==hash_value(member) and r['known_at']>=e['occurred_at'] and r['known_at']>=member['known_at'] and member['effective_at']<=r['known_at'],'source_marks');sequence(r['entries'],40)
        for entry in r['entries']:shape(entry,'uid tag');identifier(entry['uid'])
        try:C.marks(dict(member_ids=member['member_ids'],entries=r['entries']))
        except (ValueError,TypeError):raise ValueError('source_marks') from None
    return m,issues,memberships,contexts,publics,assessments,marks

def resolve(x,actor_ids=None):
    m,issues,memberships,contexts,publics,assessments,marks=validate(x);actors=m['actor_ids'][:] if actor_ids is None else actor_ids;unique_ids(actors);require(all(uid in m['actor_ids'] for uid in actors),'source_binding');actions=[];selected=[];excluded=[]
    for e in sorted(x['events'],key=lambda r:(r['occurred_at'],r['action_id'])):
        issue=issues[e['issue_id']];closed=issue['lifecycle'][1] if len(issue['lifecycle'])==2 else None;a=assessments.get(e['event_id']);mark=marks.get(e['event_id']);reason=None
        if e['actor_uid'] not in actors:reason='actor_not_requested'
        elif e['kind']=='task' and e['completed_at'] is None:reason='task_not_completed'
        elif e['occurred_at']>m['cutoff'] or e['known_at']>m['cutoff']:reason='event_after_cutoff'
        elif closed is None or closed['effective_at']>m['cutoff']:reason='issue_open_at_cutoff'
        elif closed['known_at']>m['cutoff']:reason='closure_after_cutoff'
        if reason:excluded.append(dict(action_id=e['action_id'],reason=reason));continue
        require(a is not None and mark is not None,'source_incomplete')
        if a['known_at']>m['cutoff']:reason='assessment_after_cutoff'
        elif mark['known_at']>m['cutoff']:reason='marks_after_cutoff'
        if reason:excluded.append(dict(action_id=e['action_id'],reason=reason));continue
        if e['ordinal']==1:chosen=contexts.get((e['issue_id'],issue['initial_context_id']))
        else:
            candidates=sorted((r for r in x['contexts'] if r['issue_id']==e['issue_id'] and r['value_context']['effective_from']<=e['occurred_at']),key=lambda r:r['value_context']['effective_from'],reverse=True);require(len(candidates)>0,'source_missing_context');require(len(candidates)==1 or candidates[0]['value_context']['effective_from']!=candidates[1]['value_context']['effective_from'],'source_context_ambiguous');chosen=candidates[0]
        require(chosen is not None and chosen['value_context']['effective_from']<=e['occurred_at'],'source_missing_context');require(chosen['known_at']<=e['occurred_at'],'source_context_unavailable');member=memberships[mark['membership_id']]
        action={k:e[k] for k in ('action_id','actor_uid','issue_id','occurred_at','kind')};action['closed']=True
        for k in ('time_hours','experience_normal','experience_person','experience_min','result','domains'):action[k]=copy.deepcopy(a[k])
        action['marks']=dict(member_ids=member['member_ids'][:],entries=copy.deepcopy(mark['entries']));action['historical_snapshot']=copy.deepcopy(chosen['value_context']);actions.append(action)
        selected.append(dict(action_id=e['action_id'],event_id=e['event_id'],context_id=chosen['context_id'],public_snapshot_id=chosen['public_snapshot_id'],event_membership_id=e['membership_id'],assessment_id=a['assessment_id'],mark_id=mark['mark_id'],mark_membership_id=mark['membership_id']))
    payload=dict(version=VERSION,selection_version=POLICY,hash_version=HASH,assurance='fixture_bound',source_id=m['source_id'],source_revision=m['source_revision'],cutoff=m['cutoff'],actor_ids=actors[:],source_digest=hash_value(x),actions=actions,selected=selected,excluded=excluded);return dict(payload,binding=hash_value(payload))

def check(frame):
    expected=resolve(frame['bundle'],frame.get('actor_ids'));C.compare(expected,frame['resolved']);maximum=0
    if 'public' in frame:
        numeric=C.evaluate(frame['public'],expected['actions'],expected['actor_ids']);maximum=C.compare(numeric,frame['calculation'])
    return dict(complete=True,selected=len(expected['actions']),excluded=len(expected['excluded']),max_absolute_error=maximum,binding=expected['binding'])
if __name__=='__main__':
    raw=sys.stdin.read(2*1024**2+1) if sys.argv[1]=='-' else open(sys.argv[1],encoding='utf-8').read(2*1024**2+1);require(len(raw.encode('utf-8'))<=2*1024**2,'source_limit');x=json.loads(raw)
    try:out=check(x) if 'resolved' in x else resolve(x.get('bundle',x),x.get('actor_ids'))
    except ValueError as error:out=dict(complete=False,code=str(error))
    print(json.dumps(out,separators=(',',':'),ensure_ascii=False))
