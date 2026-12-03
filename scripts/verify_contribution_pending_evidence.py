"""Read-only retained pending-review acceptance verifier; no SDK/provider access."""
import copy,datetime,hashlib,json,tempfile
from pathlib import Path
import check_contribution_pending_native as Native
import check_contribution_pending_resources as Resources
ROOT=Path(__file__).resolve().parents[1]
EVIDENCE=ROOT/'specs/tasks/Contribution-pending-review-evidence/run-adda092'
require=Resources.require

def verify():
    manifest=json.loads((EVIDENCE/'sha256.json').read_text(encoding='utf8'));require(len(manifest)==42,'evidence_count')
    for name,expected in manifest.items():
        require('/' not in name and '\\' not in name and name!='lease.json','evidence_path');raw=(EVIDENCE/name).read_bytes();require(hashlib.sha256(raw).hexdigest()==expected,'evidence_hash');require(b'"nonce"' not in raw and b'"GEMINI_API_KEY"' not in raw,'evidence_secret')
    a=json.loads((EVIDENCE/'admission.json').read_text());report=json.loads((EVIDENCE/'report.json').read_text());require(report['source_commit']=='adda092b5c2993af7d7d42ed089631a5f3250d33' and report['status']=='review_finished' and report['human_accepted'] and report['ports_closed'] and not report['unrun'],'acceptance')
    require(len(report['cases'])==6 and all(c['status']=='passed' for c in report['cases']),'automatic_cases');require(report['provider_calls']==report['live_writes']==0,'scope')
    require(report['elapsed_seconds']<=5400 and report['api_peak_rss']<=512*1024**2 and report['client_peak_rss']<=256*1024**2 and report['artifact_bytes']<=128*1024**2,'resources')
    observation=json.loads((EVIDENCE/'human-acceptance-observation.json').read_text());require(observation['author_statement']=='all good' and observation['members']==4 and observation['selected_actions']==5 and observation['new_comment_contribution']==0 and observation['new_comment_marks']==[] and observation['report_disposition']=='reviewed_no_change' and observation['earlier_winner']==0,'human_result')
    require(datetime.datetime.fromisoformat(observation['observed_at']).timestamp()<report['human_deadline'],'human_deadline')
    shutdown=json.loads((EVIDENCE/'independent-shutdown.json').read_text());require(shutdown['session_spent'] and all(x['closed'] for x in shutdown['ports']) and {x['port'] for x in shutdown['ports']}==set(a['ports']),'shutdown')
    rpc_raw=(EVIDENCE/'rpc-journal.jsonl').read_bytes().splitlines(keepends=True);api_raw=(EVIDENCE/'api-journal.jsonl').read_bytes().splitlines(keepends=True)
    rpc_rows,rpc_last=Resources.journal(EVIDENCE/'rpc-journal.jsonl');Resources.journal(EVIDENCE/'api-journal.jsonl')
    ends=[r for r in rpc_rows if r['kind']=='end'];require([r['case_id'] for r in ends]==Resources.CASES and all(r['status']=='passed' for r in ends),'closed_case_journal')
    require(rpc_rows[-1]['kind']=='end' and rpc_rows[-1]['case_id']==Resources.CASES[-1],'terminal_case')
    def prefix(lines,head):
        for n,line in enumerate(lines):
            if json.loads(line)['digest']==head:return b''.join(lines[:n+1]),n
        raise ValueError('evidence_journal_head')
    base=ROOT/'scratch/contribution-pending-review-tests';base.mkdir(parents=True,exist_ok=True)
    proofs=[];previous=None
    with tempfile.TemporaryDirectory(prefix='retained-proof-',dir=base) as name:
        work=Path(name);require(work.resolve().is_relative_to(base.resolve()),'temp_path')
        for fname in ['admission.json']+['case-'+cid+'.json' for cid in Resources.CASES]:(work/fname).write_bytes((EVIDENCE/fname).read_bytes())
        for cid in Resources.CASES:
            frame=json.loads((EVIDENCE/(cid+'-readback.json')).read_text());numeric=Native.check(frame,previous);rr,rpc_at=prefix(rpc_raw,frame['resources']['rpc_digest']);ar,_=prefix(api_raw,frame['resources']['api_digest']);(work/'rpc-journal.jsonl').write_bytes(rr);(work/'api-journal.jsonl').write_bytes(ar);ledger=Resources.check(work,frame);proofs.append(dict(case_id=cid,**numeric,**ledger));previous=frame
        require(rpc_at==len(rpc_raw)-2,'post_audit_charges');require(json.loads(rpc_raw[-1])['kind']=='end','post_audit_terminal')
    final=proofs[-1];require(final['totals']==report['stored_audit']['total'] and final['paths']==report['stored_audit']['paths'] and final['api_calls']==report['stored_audit']['api_calls'] and final['mutations']==report['stored_audit']['mutations'],'final_totals')
    return dict(complete=True,evidence_files=len(manifest),cases=proofs,max_absolute_error=max(p['max_absolute_error'] for p in proofs),terminal_rpc_digest=rpc_last,ports_closed=True,human_accepted=True,session_spent=True)

if __name__=='__main__':print(json.dumps(verify(),separators=(',',':')))
