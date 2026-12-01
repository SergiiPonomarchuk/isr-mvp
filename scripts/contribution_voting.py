"""Independent pure signed-score/voting-power checker; no SDK/provider imports."""
import math
from isr_core import normalize_by_mean
from contribution_offline import normalize
VERSION='contribution-voting-1'
def numeric(x,lo=-math.inf,hi=math.inf):
    if type(x) not in (int,float) or not math.isfinite(x) or not lo<=x<=hi:raise ValueError('invalid_number')
    return x

def aggregate(members,weights):
    if not isinstance(members,list) or not members:raise ValueError('empty_public')
    keys=('w_relevance','w_expertise','w_contribution')
    for k in keys:numeric(weights[k],0,1)
    if abs(sum(weights[k] for k in keys)-1)>1e-12:raise ValueError('weight_sum')
    seen=set()
    for m in members:
        uid=m['uid']
        if not isinstance(uid,str) or not 0<len(uid)<=256 or uid in ('__proto__','constructor','prototype'):raise ValueError('invalid_id')
        if uid in seen:raise ValueError('duplicate_member')
        seen.add(uid)
        numeric(m['R'],0,1);numeric(m['E'],0);numeric(m['C'])
        for k in ('R','E'):
            numeric(m[k]*1000)
            if abs(m[k]*1000-round(m[k]*1000))>1e-8:raise ValueError('unrounded_re')
    numeric(sum(m['E'] for m in members))
    rn=normalize_by_mean([m['R'] for m in members]);en=normalize_by_mean([m['E'] for m in members]);cn=normalize([m['C'] for m in members])
    rows=[]
    for m,rv,ev,cv in zip(members,rn,en,cn):
        signed=numeric(weights[keys[0]]*rv+weights[keys[1]]*ev+weights[keys[2]]*cv)
        rows.append(dict(uid=m['uid'],R=m['R'],E=m['E'],C=m['C'],R_norm=rv,E_norm=ev,C_norm=cv,signed_isr=signed,voting_weight=max(0,signed)))
    return dict(version=VERSION,calculation_version='contribution-offline-1',mapping='cr-domains-1',weights={k:weights[k] for k in keys},members=rows)

if __name__=='__main__':
    import json,sys
    x=json.load(sys.stdin)
    print(json.dumps(aggregate(x['members'],x['weights'])))
