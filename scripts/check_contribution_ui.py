"""Independent local UI readback audit. No SDK, credentials or provider imports."""
import json,sys
from pathlib import Path
from check_contribution_voting_emulator import check as base_check
from contribution_offline import compare
from isr_core import tally

def check(frame):
    result=base_check(frame['generation']);control=frame['control'];rows=frame['generation']['board']['members'];ids=[m['uid'] for m in rows]
    assert ids in [['10','100','101'],['10','100','101','102']]
    assert control['history_hash'] and control['generation_hash']
    errors=[result['max_absolute_error']]
    if control['phase']=='tasks':
        stored=frame['outcome'];power={m['uid']:m['voting_weight'] for m in rows};choices=control['choices'];expected=tally({uid:option for uid,option in choices.items() if power.get(uid,0)>0},power,2)
        outcome=stored['outcome'];errors.append(compare(expected['scores'],outcome['tally']['scores']));pool=sum(power.values());voted=sum(r['weight'] for r in expected['counted']);errors.append(compare(pool,outcome['pool']));errors.append(compare(voted/pool,outcome['share']));assert outcome['winner']==expected['winner']==0 and outcome['result']=='todo' and outcome['share']>=.3
        assert len(stored['tasks'])==1 and stored['tasks'][0]['text']=='Inspect completed lock repair'
        support=sum(power.get(uid,0) for uid,action in control['management'].items() if action=='finish_voting');assert support/pool>=.3
        assert stored['round_hash']==control['round_hash']==frame['round']['round_hash'];assert frame['round']['generation_hash']==control['generation_hash']
        result['stored_outcome_checked']=True
    result['max_absolute_error']=max(errors);return result
if __name__=='__main__':
    file=Path(sys.argv[1]);assert file.stat().st_size<=16*1024**2;print(json.dumps(check(json.loads(file.read_text(encoding='utf-8')))))
