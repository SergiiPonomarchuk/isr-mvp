import json,sys,unittest,subprocess,shutil
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
import check_contribution_voting_emulator as Check
import contribution_voting as Voting
import run_contribution_voting_emulator as Supervisor
class VotingEmulatorTests(unittest.TestCase):
    def frame(self):
        members=[dict(uid='a',R=.1,E=.1,C=-12),dict(uid='b',R=.7,E=1.45,C=0),dict(uid='c',R=.7,E=1.45,C=0)];weights=dict(w_relevance=.7,w_expertise=.1,w_contribution=.2)
        return dict(kind='signed',members=members,weights=weights,board=Voting.aggregate(members,weights))
    def test_readback_detects_corrupt_voting_power_or_missing_score(self):
        x=self.frame();self.assertEqual(Check.check(x)['member_rows'],3);x['board']['members'][0]['voting_weight']=1
        with self.assertRaises(ValueError):Check.check(x)
        x=self.frame();x['board']['members'].pop()
        with self.assertRaises(ValueError):Check.check(x)
    def test_startup_memory_gate_precedes_launch(self):
        with patch.object(Supervisor,'verify_pins'),patch.object(Supervisor,'closed_ports',return_value=True),patch.object(Supervisor,'free_memory',return_value=1024**3),patch.object(Supervisor.subprocess,'Popen') as launch:
            with self.assertRaisesRegex(RuntimeError,'startup_memory_prerequisite'):Supervisor.main()
            launch.assert_not_called()
    def test_real_owned_keepalive_process_stop_records_proof(self):
        if not shutil.which('node'):self.skipTest('Node unavailable')
        process=subprocess.Popen(['node','-e',"console.log('ready');setInterval(()=>{},1000)"],stdout=subprocess.PIPE,text=True,creationflags=Supervisor.FLAGS)
        try:
            self.assertEqual(process.stdout.readline().strip(),'ready');result=Supervisor.stop(process);self.assertTrue(result['requested']);self.assertTrue(result['command_succeeded']);self.assertNotEqual(result['exit_code'],0);self.assertEqual(result['pid'],process.pid)
        finally:
            if process.poll() is None:Supervisor.stop(process)
            process.stdout.close()

    def test_precise_error_and_retained_sdk_hashes_and_readbacks(self):
        import hashlib
        x=self.frame();x['board']['members'][1]['signed_isr']+=4e-13
        self.assertGreater(Check.check(x)['max_absolute_error'],0)
        folder=ROOT/'specs/tasks/Contribution-voting-emulator-evidence/run-9a0d8b5'
        hashes=json.loads((folder/'artifact-hashes.json').read_text(encoding='utf-8'))
        for name,digest in hashes.items():self.assertEqual(hashlib.sha256((folder/name).read_bytes()).hexdigest(),digest)
        checks=[Check.check(json.loads(p.read_text(encoding='utf-8'))) for p in folder.glob('readback-*.json')]
        self.assertEqual(len(checks),6);self.assertEqual(sum(c['action_readings'] for c in checks),19);self.assertEqual(sum(c['member_rows'] for c in checks),22);self.assertLessEqual(max(c['max_absolute_error'] for c in checks),1e-12)
