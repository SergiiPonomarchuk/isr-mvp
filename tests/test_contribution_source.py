import copy,json,math,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import contribution_source as S
ROOT=Path(__file__).resolve().parents[1]
class ContributionSourceTests(unittest.TestCase):
    def base(self):return json.loads((ROOT/'specs/tasks/Contribution-source-history-fixtures/base.json').read_text(encoding='utf-8'))
    def seal(self,x):
        for c in x['contexts']:
            p=next(p for p in x['publics'] if p['public_snapshot_id']==c['public_snapshot_id']);c['public_snapshot_hash']=S.hash_value(p)
        for e in x['events']:e['membership_hash']=S.hash_value(next(m for m in x['memberships'] if m['membership_id']==e['membership_id']))
        for a in x['assessments']:a['event_hash']=S.hash_value(next(e for e in x['events'] if e['event_id']==a['event_id']))
        for m in x['marks']:
            m['event_hash']=S.hash_value(next(e for e in x['events'] if e['event_id']==m['event_id']));m['membership_hash']=S.hash_value(next(r for r in x['memberships'] if r['membership_id']==m['membership_id']))
        x['manifest']['record_hashes']={S.record_key(g,r):S.hash_value(r) for g in S.GROUPS for r in x[g]};return x
    def test_retained_projection_is_unchanged_without_mutating_source(self):
        x=self.base();before=copy.deepcopy(x);out=S.resolve(x);p=json.loads((ROOT/'specs/tasks/Contribution-evidence-20261130-corrected/pilot.json').read_text(encoding='utf-8'));original=[next(a for a in p['actions'] if a['actor_uid']==uid) for uid in x['manifest']['actor_ids']]
        self.assertEqual(len(out['actions']),4)
        for projected,retained in zip(out['actions'],original):self.assertEqual(projected,{k:retained[k] for k in projected})
        self.assertEqual(x,before);self.assertEqual(out['assurance'],'fixture_bound')
    def test_closure_boundary_and_unavailable_closure(self):
        x=self.base();x['manifest']['cutoff']=x['issues'][0]['lifecycle'][1]['known_at'];self.assertEqual(len(S.resolve(x)['actions']),4);x['issues'][0]['lifecycle'][1]['known_at']='2026-12-02T00:00:00.000Z';out=S.resolve(self.seal(x));self.assertEqual(len(out['actions']),0);self.assertTrue(all(r['reason']=='closure_after_cutoff' for r in out['excluded']))
    def test_missing_coverage_does_not_become_zero_history(self):
        x=self.base();x['manifest']['coverage']['assessments']=False
        with self.assertRaisesRegex(ValueError,'source_incomplete'):S.resolve(x)
        x=self.base();x['events']=[];x['assessments']=[];x['marks']=[];self.assertEqual(S.resolve(self.seal(x))['actions'],[])
    def test_hash_types_unicode_and_strict_refusals(self):
        self.assertEqual(S.hash_value(-0.0),S.hash_value(0));self.assertNotEqual(S.hash_value(None),S.hash_value(0));self.assertEqual(len(S.hash_value({'😀':True,'é':[math.nextafter(0,1)]})),64)
        for value in [float('nan'),{'bad':object()},'\ud800',{'\ud800':1}]:
            with self.assertRaises(ValueError):S.hash_value(value)
        x=self.base();x['manifest']['selection_version']='unknown'
        with self.assertRaisesRegex(ValueError,'source_version'):S.resolve(x)
