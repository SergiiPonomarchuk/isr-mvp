"""Independent human-only review source, scoring and carried resource audit."""
import hashlib,json,sys
from pathlib import Path
import check_contribution_assessed_ui as Original
import contribution_offline as Math

SESSION='assessed_history_ui_review_20261203_01';CASE='review-1-human'
ROOT=Path(__file__).resolve().parents[1]
def require(ok,code):
    if not ok:raise ValueError(code)

def check(frame,file,previous=None):
    a=json.loads((ROOT/'specs/tasks/Contribution-assessed-history-ui-review-admission.json').read_text(encoding='utf-8'))
    require(a['review_only'] is True and a['session_id']==SESSION and a['cases']==[CASE],'review_admission')
    require(frame['review_only'] is True and frame['session_id']==SESSION,'review_frame')
    Math.compare(a['carry'],frame['carry'])
    evidence=ROOT/'specs/tasks/Contribution-assessed-history-ui-evidence/run-b3e1490';raw=(evidence/'sha256.json').read_bytes()
    require(hashlib.sha256(raw).hexdigest()==frame['carry']['manifest_sha256'],'carry_manifest')
    for name,h in json.loads(raw).items():require('/' not in name and '\\' not in name and hashlib.sha256((evidence/name).read_bytes()).hexdigest()==h,'carry_file')
    result=Original.check(frame,previous,expected_session=SESSION)
    rpc=[json.loads(line) for line in (file.parent/'rpc-journal.jsonl').read_text().splitlines()]
    require(rpc[0]['kind']=='carry' and sum(r['kind']=='carry' for r in rpc)==1,'double_carry');Math.compare(rpc[0]['proof'],frame['carry'])
    fresh={k:0 for k in ('reads','writes','bytes','commits')};paths=set();deadline=None;shortened=False
    for row in rpc[1:]:
        require(row['session']==SESSION,'journal_session')
        if row['kind']=='start':require(deadline is None and row['case_id']==CASE,'review_case');deadline=row['deadline']
        elif row['kind']=='shorten':require(not shortened and row['case_id']==CASE and row['deadline']<=deadline,'deadline_extension');deadline=row['deadline'];shortened=True
        elif row['kind']=='charge':
            require(row['case_id']==CASE,'review_case')
            for k in fresh:require(type(row[k])is int and row[k]>=0,'counter');fresh[k]+=row[k]
            paths.update(row['paths'])
        elif row['kind']=='end':require(row['case_id']==CASE and row['status'] in ('passed','unproven','failed'),'review_end')
        else:raise ValueError('journal_kind')
    cumulative={k:frame['carry']['totals'][k]+fresh[k] for k in fresh};Math.compare(cumulative,frame['cumulative']);Math.compare(fresh,{k:frame['fresh'][k] for k in fresh})
    for k,cap in dict(reads=1024,writes=256,bytes=524288,commits=96).items():require(fresh[k]<=cap,'case_budget')
    for k,cap in dict(reads=8192,writes=2048,bytes=8388608,commits=768).items():require(cumulative[k]<=cap,'total_budget')
    require(frame['fresh']['deadline']==deadline and len(paths)+107==frame['cumulative_paths']<=1536,'review_path_budget')
    api=[json.loads(line) for line in (file.parent/'api-journal.jsonl').read_text().splitlines()];require(api[0]['calls']==150 and api[0]['mutations']==25 and api[0]['carry_proof']==a['carry_hash'],'api_carry')
    require(api[-1]['calls']==frame['api_calls']<=1536 and api[-1]['mutations']==frame['mutations']<=128,'api_budget')
    result.update(carry_verified=True,fresh=fresh,cumulative=cumulative,cumulative_paths=len(paths)+107)
    return result

if __name__=='__main__':
    f=Path(sys.argv[1]);require(f.stat().st_size<=16*1024**2,'report_limit')
    print(json.dumps(check(json.loads(f.read_text(encoding='utf-8')),f,json.loads(Path(sys.argv[2]).read_text(encoding='utf-8')) if len(sys.argv)>2 else None)))
