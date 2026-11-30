"""Independent audit of actual E1 SDK read-back, including prepared public values."""
import json
import sys
from pathlib import Path
import contribution_offline as C

def check(x):
    if len(x['actions'])>120 or len(x['members'])>24 or len(x['publics'])>3:
        raise ValueError('audit_limits')
    maximum=0
    for public in x['publics']:
        maximum=max(maximum,C.compare(C.prepare_public(public),x['prepared_publics'][public['public_id']]))
        maximum=max(maximum,C.compare(C.evaluate(public,x['actions'],x['members']),x['results'][public['public_id']]))
    return dict(complete=True,publics=len(x['publics']),action_readings=len(x['publics'])*len(x['actions']),member_rows=len(x['publics'])*len(x['members']),max_absolute_error=maximum)

if __name__=='__main__':
    p=Path(sys.argv[1])
    if p.stat().st_size>32*1024**2:raise SystemExit('audit_size')
    print(json.dumps(check(json.loads(p.read_text(encoding='utf-8')))))
