"""Independent pending-action intake/refusal tests; no SDK or positive real-card run."""
import copy,json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import check_contribution_pending_review as P

class PendingReview(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw=(ROOT/'specs/tasks/Contribution-assessed-history-ui-evidence/review-497fc67/review-final-readback.json').read_bytes()
        cls.source=P.imported(cls.raw)
        cls.packet=json.loads((ROOT/'specs/tasks/Contribution-pending-review-fixtures/packet.json').read_text(encoding='utf8'))

    def test_exact_import_and_new_event_identity(self):
        s=self.source;self.assertEqual(len(s['base_input']['events']),5);self.assertEqual(s['base_input']['events'][-1]['ordinal'],5);self.assertEqual(s['binding']['action_id'],P.EVENT);self.assertEqual(s['binding']['kind'],'task_msg');self.assertEqual(s['witness']['mark_provenance'],'retained_writer_no_comment_mark_channel');self.assertEqual(s['report']['value']['status'],'pending_review')
        self.assertEqual(s['witness_hash'],self.packet['import_witness_hash'])
        with self.assertRaises(ValueError):P.imported(b' '+self.raw)

    def test_real_card_is_draft_with_explicit_estimates_not_a_publication(self):
        r=P.intake(self.source,self.packet['card'],self.packet['report_decision']);self.assertEqual(r['status'],'draft');self.assertFalse(r['missing']);self.assertEqual(r['card_hash'],'42e8bf07893710c3da77189558441c2960a351a132c5dbf7bc1fe6b3c6a19fa4');self.assertEqual(r['report_decision_hash'],'1ea14fb983c9f76829dc468737ddb1600e1de3fe0fc5478ca8166537c1bf577d');self.assertNotIn('C',r);self.assertTrue(all(d['state']=='not_engaged' and d['score'] is None and d['items'] is None for d in r['card']['domains']))

    def test_missing_evidence_is_not_an_assessed_zero(self):
        for mutate in (lambda c:c['operands']['time_hours'].update(value=None),lambda c:c['domains'][0].update(state='insufficient_evidence'),lambda c:c.update(outcome_evidence_refs=[])):
            c=copy.deepcopy(self.packet['card']);mutate(c);r=P.intake(self.source,c,self.packet['report_decision']);self.assertEqual(r['status'],'needs_evidence');self.assertTrue(r['missing'])

    def test_strict_schema_literal_operand_and_report_link_refusals(self):
        for mutate in (lambda c:c.update(accepted=True),lambda c:c['evidence'][0].update(text='changed'),lambda c:c['operands']['time_hours'].update(value=True),lambda c:c['operands']['experience_min'].update(value=0),lambda c:c['binding'].update(actor_uid='10'),lambda c:c['domains'][1].update(score=0)):
            c=copy.deepcopy(self.packet['card']);mutate(c)
            with self.assertRaises((ValueError,TypeError)):P.intake(self.source,c,self.packet['report_decision'])
        d=copy.deepcopy(self.packet['report_decision']);d['target_card_hash']='0'*64
        with self.assertRaises(ValueError):P.intake(self.source,self.packet['card'],d)

    def test_admission_is_pending_with_no_review_file(self):
        p=json.loads((ROOT/'specs/tasks/Contribution-pending-review-admission.json').read_text(encoding='utf8'));self.assertIn(p['status'],('author_reviewed_runtime_preparation','approved_for_sdk','complete_spent'));self.assertEqual(p['review']['card_hash'],p['packet_card_hash']);self.assertEqual(p['review']['report_decision_hash'],p['packet_report_decision_hash']);self.assertEqual(p['review']['reviewer'],'author')

class PendingReviewRetainedEvidence(unittest.TestCase):
    def test_complete_native_cases_human_acceptance_and_closed_journals(self):
        import verify_contribution_pending_evidence as Evidence
        out=Evidence.verify()
        self.assertTrue(out['complete']);self.assertEqual(len(out['cases']),7)
        self.assertEqual(out['max_absolute_error'],0)
        self.assertTrue(out['session_spent']);self.assertTrue(out['human_accepted']);self.assertTrue(out['ports_closed'])

if __name__=='__main__':unittest.main()
