"""Independent offline Contribution oracle. No database/provider dependencies."""
import datetime
import math

VERSION = 'contribution-offline-1'
CONTEXT = 'value-context-1'
PAIRS = {1:(1,8),2:(6,2),3:(4,5),8:(1,8),12:(2,4),13:(1,3),14:(3,1),18:(1,8),20:(1,3),21:(6,2),24:(7,1),25:(4,2),30:(10,3),31:(10,7),32:(9,8),33:(10,2),35:(10,8),36:(4,8)}
CONTEXTS = ('work','family','private','crisis')
TYPES = {'task':1,'vote_msg':.4,'task_msg':.3,'chat_msg':.1,'vote':0}
TAGS = {'good':1,'funny':.4,'flood':-.3,'rude':-.5,'foolish':-1}

def number(x, low, high=math.inf):
    if type(x) not in (int,float) or not math.isfinite(x) or not low <= x <= high:
        raise ValueError('number_range')
    return x

def identifier(x):
    if not isinstance(x,str) or not 0 < len(x) <= 256:
        raise ValueError('identifier')
    return x

def vector(xs, n, low, high):
    if not isinstance(xs,list) or len(xs)!=n:
        raise ValueError('array_length')
    return [None if x is None else number(x,low,high) for x in xs]

def activations(x):
    cr=vector(x['cr'],36,0,1)
    if set(x['cs'])!=set(CONTEXTS):
        raise ValueError('context_keys')
    return cr,{k:None if x['cs'][k] is None else number(x['cs'][k],0,1) for k in CONTEXTS}

def timestamp(x):
    identifier(x)
    try:
        d=datetime.datetime.strptime(x,'%Y-%m-%dT%H:%M:%S.%fZ')
        if d.strftime('%Y-%m-%dT%H:%M:%S.')+f'{d.microsecond//1000:03d}Z'!=x:
            raise ValueError()
    except ValueError:
        raise ValueError('timestamp') from None
    return x

def finite(x):
    if not math.isfinite(x):
        raise ValueError('numeric_overflow')
    return x

def factors(base, preferences, activation):
    coefficients=[[] for _ in range(10)]
    used,unmapped=[],[]
    for index in range(36):
        p,s=preferences[index],activation[index]
        if p is None or s is None or s==0:
            continue
        pair=PAIRS.get(index+1)
        if pair is None:
            unmapped.append(index+1)
            continue
        l,r=(x-1 for x in pair)
        if base[l] is None or base[r] is None:
            continue
        coefficients[l].append(1+s*(50-p)/50)
        coefficients[r].append(1+s*(p-50)/50)
        used.append(index+1)
    return {'values':[sum(xs)/len(xs) if xs else 1 for xs in coefficients],'used':used,'unmapped':unmapped}

def apply(values, coefficients):
    return [None if x is None else min(100,max(-100,x*k)) for x,k in zip(values,coefficients)]

def prepare_public(x):
    if x['version']!=CONTEXT:
        raise ValueError('context_version')
    identifier(x['public_id'])
    base=vector(x['domains'],10,0,100)
    p=vector(x['preferences'],36,0,100)
    cr,cs=activations(x['activation'])
    if set(x['shifts'])!=set(CONTEXTS):
        raise ValueError('context_keys')
    shifts={k:vector(x['shifts'][k],10,-50,50) for k in CONTEXTS}
    shifted=[]
    for i,v in enumerate(base):
        if v is None:
            shifted.append(None)
            continue
        value=v
        for k in CONTEXTS:
            if cs[k] is not None and shifts[k][i] is not None:
                value+=cs[k]*shifts[k][i]
        shifted.append(min(100,max(0,value)))
    return {'public_id':x['public_id'],'base':base,'current':apply(shifted,factors(base,p,cr)['values'])}

def magnitude(a):
    if a['kind'] not in TYPES:
        raise ValueError('action_type')
    time=number(a['time_hours'],0)
    normal=number(a['experience_normal'],0)
    person=number(a['experience_person'],0)
    minimum=number(a['experience_min'],math.nextafter(0,1))
    result=number(a['result'],0)
    complexity=finite(normal/max(person,minimum))
    return complexity,finite(TYPES[a['kind']]*time*complexity*result)

def marks(x):
    members=[identifier(uid) for uid in x['member_ids']]
    if len(set(members))!=len(members):
        raise ValueError('duplicate_member')
    seen=set()
    counts={k:0 for k in TAGS}
    for r in x['entries']:
        key=(identifier(r['uid']),r['tag'])
        if key[0] not in members or key[1] not in TAGS:
            raise ValueError('mark_eligibility')
        if key in seen:
            raise ValueError('duplicate_mark')
        seen.add(key)
        counts[key[1]]+=1
    return sum(counts[k]/len(members)*TAGS[k] for k in TAGS) if members else 0

def score_action(pub,a):
    for k in ('action_id','actor_uid','issue_id'):
        identifier(a[k])
    if a['closed'] is not True:
        raise ValueError('issue_not_closed')
    timestamp(a['occurred_at'])
    domains=vector(a['domains'],10,-100,100)
    complexity,force=magnitude(a)
    sentiment=marks(a['marks'])
    result=list(pub['current'])
    historical=None
    diagnostics=[]
    h=a['historical_snapshot']
    if h is None:
        diagnostics.append('historical_context_missing')
    else:
        if h['version']!=CONTEXT or h['taxonomy_version']!='1.0':
            raise ValueError('context_version')
        for k in ('snapshot_id','parameters_version','public_vov_version'):
            identifier(h[k])
        if h['issue_id']!=a['issue_id']:
            raise ValueError('snapshot_issue')
        if timestamp(h['effective_from'])>a['occurred_at']:
            raise ValueError('snapshot_future')
        cr,_=activations(h['activation'])
        historical=factors(pub['base'],vector(h['preferences'],36,0,100),cr)
        result=apply(pub['current'],historical['values'])
    dot=an=vn=0
    for i,a_i in enumerate(domains):
        if a_i is not None and pub['base'][i] is not None:
            dot+=a_i*result[i]
            an+=a_i**2
            vn+=result[i]**2
    alignment=max(-1,min(1,dot/(math.sqrt(an)*math.sqrt(vn)))) if an and vn else 0
    return {'action_id':a['action_id'],'actor_uid':a['actor_uid'],'alignment':alignment,'force':force,'complexity':complexity,'marks':sentiment,'contribution':finite((alignment+sentiment)*force),'temporary_values':result,'historical_factors':historical,'diagnostics':diagnostics}

def normalize(values):
    for x in values:
        number(x,-math.inf)
    total=0
    for x in values:
        total=finite(total+abs(x))
    divisor=total/len(values)+1 if values else 1
    return [x/divisor for x in values]

def evaluate(public,actions,members):
    if len(set(members))!=len(members):
        raise ValueError('duplicate_member')
    for uid in members:
        identifier(uid)
    if len({a['action_id'] for a in actions})!=len(actions):
        raise ValueError('duplicate_action')
    if any(a['actor_uid'] not in members for a in actions):
        raise ValueError('actor_not_member')
    import json
    snapshots={}
    for a in actions:
        h=a.get('historical_snapshot')
        if h is not None:
            key=(h['issue_id'],h['snapshot_id'])
            value=json.dumps(h,sort_keys=True,separators=(',',':'))
            if key in snapshots and snapshots[key]!=value:
                raise ValueError('snapshot_conflict')
            snapshots[key]=value
    pub=prepare_public(public)
    rows=[score_action(pub,a) for a in sorted(actions,key=lambda a:(a['occurred_at'],a['action_id']))]
    sums=dict.fromkeys(members,0)
    for row in rows:
        sums[row['actor_uid']]=finite(sums[row['actor_uid']]+row['contribution'])
    raw=[sums[uid] for uid in members]
    return {'version':VERSION,'mapping':'cr-domains-1','public_id':public['public_id'],'actions':rows,'members':[{'uid':uid,'C':c,'C_norm':norm} for uid,c,norm in zip(members,raw,normalize(raw))]}

def compare(expected,actual,path='$'):
    """Compare full structure, not only totals or display-rounded scores."""
    if type(expected) in (int,float) and type(actual) in (int,float):
        if not math.isfinite(expected) or not math.isfinite(actual) or abs(expected-actual)>1e-12:
            raise ValueError('numeric_mismatch:'+path)
        return abs(expected-actual)
    if type(expected) is not type(actual):
        raise ValueError('type_mismatch:'+path)
    if isinstance(expected,dict):
        if expected.keys()!=actual.keys():
            raise ValueError('keys_mismatch:'+path)
        return max((compare(expected[k],actual[k],path+'.'+k) for k in expected),default=0)
    if isinstance(expected,list):
        if len(expected)!=len(actual):
            raise ValueError('length_mismatch:'+path)
        return max((compare(x,y,path+f'[{i}]') for i,(x,y) in enumerate(zip(expected,actual))),default=0)
    if expected!=actual:
        raise ValueError('value_mismatch:'+path)
    return 0

if __name__=='__main__':
    import json
    import pathlib
    import sys
    source=pathlib.Path(sys.argv[1])
    if source.stat().st_size>32*1024**2:
        raise SystemExit('input_size')
    x=json.loads(source.read_text(encoding='utf-8'))
    if len(x['actions'])>120 or len(x['members'])>24 or len(x['publics'])>3:
        raise SystemExit('pilot_limit')
    errors=[]
    for p in x['publics']:
        result=evaluate(p,x['actions'],x['members'])
        errors.append(compare(result,x['results'][p['public_id']]))
    print(json.dumps({'complete':True,'publics':len(errors),'action_readings':len(errors)*len(x['actions']),'max_absolute_error':max(errors,default=0)}))
