import copy
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import contribution_offline as C
CASES=json.loads((Path(__file__).parent/'fixtures/contribution_cases.json').read_text())

class ContributionTests(unittest.TestCase):
    def test_worked_examples(self):
        for case in CASES:
            with self.subTest(case=case['name']):
                before=copy.deepcopy(case)
                p=C.prepare_public(case['public'])
                r=C.score_action(p,case['action'])
                self.assertAlmostEqual(r['temporary_values'][0],case['expected'][0],places=12)
                self.assertAlmostEqual(r['temporary_values'][7],case['expected'][1],places=12)
                self.assertEqual(round(r['alignment'],4),case['cosine'])
                self.assertEqual(C.score_action(p,case['action']),r)
                self.assertEqual(case,before)
    def test_cs_current_only(self):
        f=copy.deepcopy(CASES[2]);f['public']['shifts']['work'][0]=10;f['public']['activation']['cs']['work']=.3
        p=C.prepare_public(f['public']);self.assertEqual(p['current'][0],68)
        r=C.score_action(p,f['action']);f['action']['historical_snapshot']['activation']['cs']['work']=0
        self.assertEqual(C.score_action(p,f['action']),r)
    def test_overlap(self):
        f=copy.deepcopy(CASES[0]['public']);f['preferences'][0]=100;f['activation']['cr'][0]=1;f['preferences'][7]=50;f['activation']['cr'][7]=1
        self.assertEqual(C.prepare_public(f)['current'][0],32.5)
        f['preferences'][7]=None;self.assertEqual(C.prepare_public(f)['current'][0],0)
    def test_signed_and_no_history(self):
        self.assertEqual(C.normalize([0,0]),[0,0]);self.assertEqual(C.normalize([-1,1]),[-.5,.5])
        f=copy.deepcopy(CASES[0]);f['action']['domains']=[-100]*10
        r=C.evaluate(f['public'],[f['action']],['2','3'])
        self.assertLess(r['members'][0]['C'],0);self.assertEqual(r['members'][1]['C_norm'],0)
    def test_ballots_and_marks(self):
        a=copy.deepcopy(CASES[0]['action']);a['kind']='vote';self.assertEqual(C.magnitude(a)[1],0)
        self.assertAlmostEqual(C.marks({'member_ids':['2','3'],'entries':[{'uid':'2','tag':'good'},{'uid':'3','tag':'rude'}]}),.25)
    def test_input_refusals(self):
        for value in (True,'1',float('nan'),float('inf'),-1):
            f=copy.deepcopy(CASES[0]['public']);f['activation']['cs']['work']=value
            with self.assertRaises(ValueError):C.prepare_public(f)
        f=copy.deepcopy(CASES[2]);f['action']['historical_snapshot']['issue_id']='wrong'
        with self.assertRaises(ValueError):C.evaluate(f['public'],[f['action']],['2'])
        with self.assertRaises(ValueError):C.evaluate(CASES[0]['public'],[CASES[0]['action']]*2,['2'])
    def test_full_checker_detects_altered_diagnostics_or_number(self):
        x=C.evaluate(CASES[0]['public'],[CASES[0]['action']],['2'])
        y=copy.deepcopy(x);y['actions'][0]['diagnostics']=[]
        with self.assertRaises(ValueError):C.compare(x,y)
        y=copy.deepcopy(x);y['members'][0]['C']+=.0001
        with self.assertRaises(ValueError):C.compare(x,y)

    def test_conflicting_snapshot_content(self):
        f=copy.deepcopy(CASES[2]);b=copy.deepcopy(f['action']);b['action_id']='other';b['historical_snapshot']['preferences'][0]=20
        with self.assertRaisesRegex(ValueError,'snapshot_conflict'):C.evaluate(f['public'],[f['action'],b],['2'])

    def test_retained_corrected_pilot(self):
        import hashlib
        root=Path(__file__).resolve().parents[1]/'specs/tasks/Contribution-evidence-20261130-corrected'
        raw=(root/'pilot.json').read_bytes();summary=json.loads((root/'summary.json').read_text(encoding='utf-8'))
        self.assertEqual(hashlib.sha256(raw).hexdigest(),summary['pilot_sha256'])
        x=json.loads(raw);self.assertEqual(len(x['actions']),120);self.assertEqual(len(x['members']),24)
        for public in x['publics']:
            C.compare(C.evaluate(public,x['actions'],x['members']),x['results'][public['public_id']])
