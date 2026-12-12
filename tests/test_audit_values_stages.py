import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import audit_values_stages as a


class Stages(unittest.TestCase):
    def setUp(self):
        self.h = a.sha1('fixture')
        self.r = dict(values_description='fixture',
                      meta=dict(uid=1, vector_id='fixture', version='1.0', timestamp='2026-12-10T00:00:00Z',
                                overall_confidence=80, gl_cs=[[60, 80] for _ in a.WIDTHS], hash=self.h),
                      core_values=dict(domains=[50]*10, items=[[50]*n for n in a.WIDTHS]),
                      conflict_resolution=[50]*36, contextual_shifts={k: [0]*10 for k in a.CONTEXTS})

    def check_row(self, final=True):
        return a.inspect(self.r, {self.h}, final)

    def test_width_is_second_stage_only(self):
        self.assertEqual(self.check_row(), (set(), set(), 60))
        self.r['core_values']['items'][9].append(50)
        self.assertEqual(self.check_row(False)[0], set())
        self.assertEqual(self.check_row()[0], {'items_10'})
        self.assertEqual(len(self.r['core_values']['items'][9]), 28)

    def test_derived_grounding(self):
        self.r['meta']['overall_grounding'] = 1
        self.r['meta']['gl_cs'][0] = [13, 99]
        self.r['core_values']['domains'][0] = None
        self.r['core_values']['items'][0] = None
        self.assertEqual(self.check_row(), (set(), set(), 55.3))
        self.r['meta']['gl_cs'][1][0] = True
        self.assertIsNone(self.check_row()[2])

    def test_first_stage_mismatch(self):
        self.r['values_description'] += ' '
        self.assertIn('source', self.check_row(False)[0])
        self.assertNotIn('source', self.check_row()[0])

    def test_null_shift(self):
        self.r['core_values']['domains'][0] = None
        self.r['contextual_shifts']['work'][0] = -5
        self.assertIn('null_shift', self.check_row(False)[0])
        self.assertIn('null_items_1', self.check_row()[0])

    def test_provenance_before_rerun(self):
        for args, expected in [
            ((True, False, False, False), 'step2_candidate'),
            ((False, False, False, False), 'cache_only_review'),
            ((True, True, False, False), 'source_review'),
            ((True, False, True, False), 'source_review'),
            ((True, False, False, True), 'inherited_review')]:
            self.assertEqual(a.classify(set(), {'items_10'}, *args, set()), expected)

    def test_malformed(self):
        for raw in ['{"x":1,"x":2}', 'NaN', '1e999', '[1,]']:
            with self.assertRaises(ValueError):
                a.parse(raw)
        for u in [True, '01', 2.5, '../bad']:
            with self.assertRaises(ValueError):
                a.uid(u)

    def test_prompt_warnings(self):
        self.r['meta']['gl_cs'][0][1] = 95
        self.r['core_values']['items'][0][0] = 80
        self.r['core_values']['items'][0] = [0]*18
        self.assertEqual(self.check_row()[1], set())
        self.r['core_values']['items'][0][0] = False
        self.assertIn('items_1', self.check_row()[0])
