import copy,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from contribution_voting import aggregate
class ContributionVotingTests(unittest.TestCase):
    def data(self):return [dict(uid='a',R=.1,E=.1,C=-12),dict(uid='b',R=.7,E=1.45,C=0),dict(uid='c',R=.7,E=1.45,C=0)]
    def weights(self):return dict(w_relevance=.7,w_expertise=.1,w_contribution=.2)
    def test_signed_score_and_distinct_voting_power(self):
        x=self.data();before=copy.deepcopy(x);r=aggregate(x,self.weights())
        self.assertAlmostEqual(r['members'][0]['signed_isr'],-.33);self.assertEqual(r['members'][0]['voting_weight'],0);self.assertEqual(x,before)
    def test_zero_contribution_does_not_inherit_re_equal_shortcut(self):
        x=self.data()
        for m in x:m.update(R=0,E=0,C=0)
        r=aggregate(x,self.weights())
        self.assertTrue(all(m['R_norm']==m['E_norm']==1 and m['C_norm']==0 for m in r['members']))
    def test_invalid_numbers_and_weights_never_get_legacy_coercion(self):
        for key,value in [('R',True),('E',-1),('C',float('inf')),('R',.12345)]:
            x=self.data();x[0][key]=value
            with self.assertRaises(ValueError):aggregate(x,self.weights())
        with self.assertRaises(ValueError):aggregate(self.data(),dict(w_relevance=.7,w_expertise=.1,w_contribution=.3))
