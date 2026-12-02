"""Independent sequential smoke-phase audit; no Node output used as a source oracle."""
import json,sys
from pathlib import Path
import contribution_source as S
import contribution_offline as C
from check_contribution_voting_emulator import check as check_generation

def check_bridge(bridge,selected):
    S.require(bridge['history_hash']==bridge['initial_history_hash']==bridge['joined_history_hash']==bridge['round_history_hash'] and bridge['changed_epoch_hash']!=bridge['history_hash'],'source_bridge')
    C.compare(selected['actions'],bridge['readback']['actions']);S.require(bridge['source_binding']==selected['binding'],'source_binding');result=check_generation(bridge['readback']);C.compare(bridge['board'],bridge['readback']['board']);return result

def check(admission,frames):
    S.require(frames['version']==admission['version'] and len(frames['frames'])==32,'source_admission');expected=admission['cases'];rows=[];maximum=0;readings=0
    for declared,frame in zip(expected,frames['frames']):
        S.require(declared['case_id']==frame['case_id'] and declared['error']==frame['expected_error'],'source_cases')
        if declared['error'] is not None:
            try:S.resolve(frame['bundle'],frame.get('actor_ids'))
            except ValueError as error:S.require(str(error)==declared['error'] and frame['code']==declared['error'] and frame['status']=='expected_refusal','source_refusal')
            else:raise ValueError('missing_refusal')
            rows.append(dict(case_id=frame['case_id'],status='expected_refusal',code=declared['error']))
        else:
            S.require(frame['status']=='passed','source_status');result=S.check(frame);maximum=max(maximum,result['max_absolute_error']);readings+=result['selected'];rows.append(dict(case_id=frame['case_id'],**result))
    bridge=frames['bridge'];S.require(bridge['history_hash']==bridge['initial_history_hash']==bridge['joined_history_hash']==bridge['round_history_hash'] and bridge['changed_epoch_hash']!=bridge['history_hash'],'source_bridge')
    base=frames['frames'][0];selected=S.resolve(base['bundle']);maximum=max(maximum,check_bridge(bridge,selected)['max_absolute_error'])
    return dict(complete=True,cases=rows,case_count=len(rows),action_readings=readings,bridge_member_rows=len(bridge['readback']['board']['members']),max_absolute_error=maximum,assurance='fixture_bound')
if __name__=='__main__':
    directory=Path(sys.argv[1]);a=json.loads((directory/'admission.json').read_text(encoding='utf-8'));file=directory/'node-frames.json';S.require(file.stat().st_size<=2*1024**2,'source_report_limit');x=json.loads(file.read_text(encoding='utf-8'));result=check(a,x);out=directory/'independent.json'
    with out.open('x',encoding='utf-8') as target:json.dump(result,target,indent=2);target.write('\n')
    print(json.dumps({k:v for k,v in result.items() if k!='cases'}))
