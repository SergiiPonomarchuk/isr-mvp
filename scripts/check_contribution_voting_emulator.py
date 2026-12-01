"""Independent actual-readback numerical audit; no SDK/provider imports."""
import json,sys
from pathlib import Path
import contribution_offline as C
import contribution_voting as B
import isr_core as I

def check(x):
    errors=[]
    def compare(a,b):
        error=C.compare(a,b);errors.append(error);return error
    if x.get('kind')=='signed':
        compare(B.aggregate(x['members'],x['weights']),x['board'])
        if 'threshold' in x:
            t=x['threshold'];b=B.aggregate(t['members'],t['weights']);compare(b,t['board']);pool=sum(m['voting_weight'] for m in b['members']);share=b['members'][0]['voting_weight']/pool;compare(share,t['management']['share']['start_voting']);assert abs(share-.3)<1e-12 and t['management']['action']=='start_voting'
        return dict(complete=True,control_rows=len(x['members']),action_readings=0,member_rows=len(x['members']),max_absolute_error=max(errors,default=0))
    profiles=x['profiles'];pub=x['public'];coverage={}
    def group(key,n,read):
        result=[];cover=[]
        for i in range(n):
            valid=[(read(p)[i],p['R']) for p in profiles if read(p)[i] is not None and p['R']>0]
            weight=sum(w for v,w in valid);result.append(sum(v*w for v,w in valid)/weight if weight else None);cover.append(dict(weight=weight,count=len(valid)))
        coverage[key]=cover;return result
    domains=group('domains',10,lambda p:p['values']['domains']);preferences=group('preferences',36,lambda p:p['values']['preferences']);shifts={};shift_coverage={}
    for key in ('work','family','private','crisis'):
        shifts[key]=group('shift',10,lambda p:p['values']['shifts'][key]);shift_coverage[key]=coverage.pop('shift')
    coverage['shifts']=shift_coverage
    compare(domains,pub['domains']);compare(preferences,pub['preferences']);compare(shifts,pub['shifts']);compare(coverage,x['coverage'])
    ids=[p['uid'] for p in profiles];expected=C.evaluate(pub,x['actions'],ids);compare(expected,x['diagnostics'])
    raw={m['uid']:m['C'] for m in expected['members']};board=B.aggregate([dict(uid=p['uid'],R=p['R'],E=p['E'],C=raw[p['uid']]) for p in profiles],x['board']['weights']);compare(board,x['board'])
    if 'outcome' in x:
        effective={m['uid']:m['voting_weight'] for m in board['members']};votes={uid:opt for uid,opt in x['votes'].items() if effective.get(uid,0)>0};t=I.tally(votes,effective,2);compare(t['scores'],x['outcome']['tally']['scores']);pool=sum(effective.values());voted=sum(r['weight'] for r in t['counted']);compare(pool,x['outcome']['pool']);compare(voted/pool if pool else 0,x['outcome']['share']);assert t['winner']==x['outcome']['winner'] and x['outcome']['result']=='todo' and len(x['tasks'])==1
        compare(pool,x['management']['pool']);assert x['management']['action']=='finish_voting';compare(x['management']['share']['finish_voting'],1)
    return dict(complete=True,action_readings=len(expected['actions']),member_rows=len(profiles),max_absolute_error=max(errors,default=0))
if __name__=='__main__':
    if sys.argv[1]=='-':
        raw=sys.stdin.read(16*1024**2+1);assert len(raw.encode('utf-8'))<=16*1024**2
    else:
        p=Path(sys.argv[1]);assert p.stat().st_size<=16*1024**2;raw=p.read_text(encoding='utf-8')
    print(json.dumps(check(json.loads(raw))))
