import copy
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import contribution_offline as C
import check_contribution_emulator as Audit
import run_contribution_emulator as Supervisor

class EmulatorAuditTests(unittest.TestCase):
    def data(self):
        x=json.loads((ROOT/'specs/tasks/Contribution-evidence-20261130-corrected/pilot.json').read_text(encoding='utf-8'))
        x['prepared_publics']={p['public_id']:C.prepare_public(p) for p in x['publics']}
        return x
    def test_actual_readback_shape_is_checked_including_public_preparation(self):
        x=self.data();r=Audit.check(x)
        self.assertTrue(r['complete']);self.assertEqual(r['action_readings'],360);self.assertEqual(r['member_rows'],72)
        altered=copy.deepcopy(x);altered['prepared_publics'][x['publics'][0]['public_id']]['current'][0]+=.01
        with self.assertRaises(ValueError):Audit.check(altered)
    def test_corrupt_member_or_missing_row_cannot_pass_independent_audit(self):
        x=self.data();x['results'][x['publics'][0]['public_id']]['members'][0]['C']+=1
        with self.assertRaises(ValueError):Audit.check(x)
        x=self.data();x['results'][x['publics'][0]['public_id']]['actions'].pop()
        with self.assertRaises(ValueError):Audit.check(x)
    def test_memory_gate_precedes_launcher_or_report_directory_creation(self):
        with patch.object(Supervisor,'verify_pins'),patch.object(Supervisor,'closed_ports',return_value=True),patch.object(Supervisor,'free_memory',return_value=1024**3),patch.object(Supervisor.subprocess,'Popen') as popen:
            with self.assertRaisesRegex(RuntimeError,'startup_memory_prerequisite'):Supervisor.main()
            popen.assert_not_called()
    def test_stop_targets_only_the_exact_owned_process(self):
        process=unittest.mock.Mock();process.pid=98765;process.poll.return_value=None
        with patch.object(Supervisor.os,'name','nt'),patch.object(Supervisor.subprocess,'run') as run:
            Supervisor.stop(process)
            self.assertEqual(run.call_args.args[0],['taskkill','/PID','98765','/T','/F'])
            process.wait.assert_called_once()

    def test_continuation_requires_unchanged_zero_rpc_failure_and_retained_time(self):
        import hashlib,uuid
        folder=ROOT/'scratch/contribution-emulator-e1/unit'/('continuation-'+str(uuid.uuid4()))
        folder.mkdir(parents=True)
        old={'status':'stopped','code':'emulator_start_failed','cases':[],'ports_closed':True,'source_commit':'source','elapsed_seconds':35.64,'reserved_file_bytes':256*1024**2}
        p=folder/'report.json';p.write_text(json.dumps(old),encoding='utf-8')
        a={'previous_startup_report_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'previous_source_commit':'source','retained_elapsed_seconds':35.64}
        self.assertEqual(Supervisor.continuation_history(folder,a),old)
        (folder/'rpc-journal.jsonl').write_text('reserved',encoding='utf-8')
        with self.assertRaisesRegex(RuntimeError,'zero_rpc'):Supervisor.continuation_history(folder,a)

    def test_read_retry_requires_retained_charges_and_only_remaining_case_time(self):
        import hashlib,uuid
        folder=ROOT/'scratch/contribution-emulator-e1/unit'/('read-retry-'+str(uuid.uuid4()));prior=folder/'continuation-1';prior.mkdir(parents=True)
        report={'source_commit':'source','status':'stopped','code':'matrix_stopped','ports_closed':True,'cases':[{'case_id':'e1-01-sealed-parity','status':'technical_stop','elapsed_seconds':12.0}],'elapsed_seconds':64.0,'reserved_file_bytes':256*1024**2}
        (prior/'report.json').write_text(json.dumps(report),encoding='utf-8');(prior/'rpc-journal.jsonl').write_text(json.dumps({'reads':1,'writes':0,'bytes':0,'commits':0})+'\n',encoding='utf-8')
        a={'previous_read_report_sha256':hashlib.sha256((prior/'report.json').read_bytes()).hexdigest(),'carry_from':{'journal_sha256':hashlib.sha256((prior/'rpc-journal.jsonl').read_bytes()).hexdigest()},'previous_read_source_commit':'source','retained_elapsed_seconds':64.0,'retained_case_seconds':12.0,'case1_remaining_ms':108000,'cases':['e1-01-sealed-parity']}
        self.assertEqual(Supervisor.resolver_retry_history(folder,a),report)
        a['case1_remaining_ms']=120000
        with self.assertRaisesRegex(RuntimeError,'retained_case_time_changed'):Supervisor.resolver_retry_history(folder,a)

    def test_owned_keepalive_process_requires_and_records_real_termination(self):
        import shutil,subprocess
        if not shutil.which('node'):self.skipTest('Node unavailable for owned-process stop proof')
        process=subprocess.Popen(['node','--max-old-space-size=256','-e',"console.log('ready');setInterval(()=>{},1000)"],stdout=subprocess.PIPE,text=True,creationflags=Supervisor.FLAGS)
        try:
            self.assertEqual(process.stdout.readline().strip(),'ready')
            outcome=Supervisor.stop(process)
            self.assertTrue(outcome['requested']);self.assertTrue(outcome['command_succeeded'])
            self.assertNotEqual(outcome['exit_code'],0);self.assertEqual(outcome['pid'],process.pid)
        finally:
            if process.poll() is None:Supervisor.stop(process)
            process.stdout.close()

    def test_retained_actual_sdk_readbacks_and_evidence_hashes(self):
        import hashlib
        folder=ROOT/'specs/tasks/Contribution-emulator-e1-evidence/run-a42e486'
        hashes=json.loads((folder/'artifact-hashes.json').read_text(encoding='utf-8'))
        for name,digest in hashes.items():
            self.assertEqual(hashlib.sha256((folder/name).read_bytes()).hexdigest(),digest)
        readings=members=0
        for p in folder.glob('readback-*.json'):
            result=Audit.check(json.loads(p.read_text(encoding='utf-8')))
            readings+=result['action_readings'];members+=result['member_rows']
        self.assertEqual(readings,1446);self.assertEqual(members,297)
        summary=json.loads((folder.parent/'sdk-summary.json').read_text(encoding='utf-8'))
        self.assertFalse(summary['parent_forced_termination_proven'])
        self.assertEqual(summary['e1_acceptance'],'pending_explicit_parent_termination_proof')

    def test_completed_carry_requires_exact_all_case_history_and_preserves_time(self):
        import hashlib,uuid
        folder=ROOT/'scratch/contribution-emulator-e1/unit'/('complete-'+str(uuid.uuid4()));prior=folder/'continuation-2';prior.mkdir(parents=True)
        old={'status':'completed','ports_closed':True,'cases':[{'status':'passed'} for _ in range(10)],'source_commit':'source','elapsed_seconds':122.187,'admitted_case_seconds':55.952,'reserved_file_bytes':256*1024**2}
        (prior/'report.json').write_text(json.dumps(old),encoding='utf-8')
        (prior/'admission.json').write_text('{}',encoding='utf-8');(prior/'rpc-journal.jsonl').write_text('charged',encoding='utf-8')
        a={'completed_carry':{'files':{name:hashlib.sha256((prior/name).read_bytes()).hexdigest() for name in ('report.json','admission.json','rpc-journal.jsonl')}},'previous_completed_source':'source','retained_elapsed_seconds':122.187,'retained_case_seconds':55.952,'cases':['e1-11-parent-kill-proof']}
        self.assertEqual(Supervisor.completed_history(folder,a),old)
        a['retained_case_seconds']=0
        with self.assertRaisesRegex(RuntimeError,'charge'):Supervisor.completed_history(folder,a)
        a['retained_case_seconds']=55.952;(prior/'rpc-journal.jsonl').write_text('altered',encoding='utf-8')
        with self.assertRaisesRegex(RuntimeError,'changed'):Supervisor.completed_history(folder,a)

    def test_forced_termination_evidence_hashes_and_independent_readback(self):
        import hashlib
        folder=ROOT/'specs/tasks/Contribution-emulator-e1-evidence/run-95c69ad'
        hashes=json.loads((folder/'artifact-hashes.json').read_text(encoding='utf-8'))
        for name,digest in hashes.items():self.assertEqual(hashlib.sha256((folder/name).read_bytes()).hexdigest(),digest)
        check=Audit.check(json.loads((folder/'readback-e1-11-parent-kill-proof.json').read_text(encoding='utf-8')))
        self.assertEqual(check['action_readings'],360);self.assertEqual(check['member_rows'],72);self.assertEqual(check['max_absolute_error'],0)
        summary=json.loads((folder.parent/'final-sdk-summary.json').read_text(encoding='utf-8'))
        self.assertTrue(summary['parent_forced_termination_proven']);self.assertTrue(summary['original_limits_respected']);self.assertEqual(summary['e1_acceptance'],'complete_sdk_slice_only')
