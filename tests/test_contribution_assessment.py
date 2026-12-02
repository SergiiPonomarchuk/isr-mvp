import copy,json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import contribution_assessment as A
from run_contribution_assessment import gate,stamp_ns
ROOT=Path(__file__).resolve().parents[1]
class AssessmentTests(unittest.TestCase):
    def test_real_gate_is_closed_and_unit_cannot_become_author(self):
        with self.assertRaisesRegex(RuntimeError,'review_required'):gate(dict(json.loads((ROOT/'specs/tasks/Contribution-assessment-admission.json').read_text()),status='awaiting_author_review',review_digest=None))
        record=dict(version='assessment-review-1',review_id='unit',reviewer='author',scope='unit_control',card_hashes={},reviewed_at='2026-12-03T00:00:00.000Z')
        with self.assertRaisesRegex(ValueError,'assessment_review'):A.review(record,A.S.hash_value(record))
    def test_declared_cards_and_exact_taxonomy_are_drafts(self):
        root=ROOT/'specs/tasks/Contribution-assessment-fixtures';cards=json.loads((root/'cards.json').read_text());r=json.loads((root/'rubric.json').read_text());pins=json.loads((root/'bindings.json').read_text());self.assertEqual(len(cards),4);self.assertFalse(pins['approved']);A.rubric(r,pins['rubric_hash']);self.assertEqual([A.S.hash_value(c) for c in cards],list(pins['card_hashes'].values()));self.assertEqual(sum(map(len,r['item_ids'])),145)
        for c in cards:self.assertNotIn('accepted',c);self.assertNotIn('force',c)
    def test_boolean_numeric_and_wrong_unit_metadata_do_not_coerce(self):
        for x in (True,False,float('inf'),float('nan')):
            with self.assertRaisesRegex(ValueError,'assessment_number'):A.number(x,0)
        with self.assertRaisesRegex(ValueError,'assessment_time'):A.stamp('2026-02-30T00:00:00.000Z')

    def test_file_publication_bounds_do_not_round_availability_backwards(self):
        self.assertEqual(stamp_ns(100000000001,False),'1970-01-01T00:01:40.000Z')
        self.assertEqual(stamp_ns(100000000001),'1970-01-01T00:01:40.001Z')
        self.assertEqual(stamp_ns(100999999999),'1970-01-01T00:01:41.000Z')
