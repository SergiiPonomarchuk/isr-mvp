from contextlib import closing
import json
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import regenerate_values as r


class Regeneration(unittest.TestCase):
    def setUp(self):
        self.labels = r.taxonomy()
        self.row = dict(values_description='fixture', meta=dict(uid=1, hash=r.audit.sha1('fixture'),
                        version='1.0', vector_id='fixture', gl_cs=[[60,80]]*10),
                        core_values={'domains':[50]*10}, conflict_resolution=[50]*36,
                        contextual_shifts={k:[0]*10 for k in r.audit.CONTEXTS})
        self.answer = dict.fromkeys(reversed(self.labels), 0)

    def test_canonical_and_inherited(self):
        self.answer[next(iter(self.labels))] = 2
        row = r.candidate(2,self.row,self.answer,self.labels)
        self.assertEqual(row['core_values']['items'][0][0],52)
        self.assertEqual(r.audit.inherited(row),r.audit.inherited(self.row))
        self.assertEqual(row['meta']['overall_grounding'],60)
        self.assertNotIn('values_description',row)

    def test_bounded_groups_and_deterministic_slots(self):
        self.row['meta']['gl_cs'] = [[60,96],[0,0]]+[[60,80]]*8
        self.row['core_values']['domains'] = [85,None,99]+[50]*7
        answer = {k:(100 if k.endswith('.a') else -100) for k in self.labels
                  if int(k.split('.')[0]) > 2}
        groups = r.item_scores(self.row, answer, self.labels)
        self.assertEqual(groups[0], [85]*18)
        self.assertEqual(groups[1], [None]*17)
        for base, group in zip(self.row['core_values']['domains'][2:],groups[2:]):
            self.assertTrue(all(0<=x<=100 for x in group))
            self.assertLessEqual(abs(sum(group)/len(group)-base),0.5)

    def test_invalid(self):
        del self.answer[next(iter(self.labels))]
        with self.assertRaisesRegex(ValueError,'taxonomy ID'):
            r.candidate(2,self.row,self.answer,self.labels)
        with self.assertRaisesRegex(ValueError,'validation'):
            r.candidate(2,self.row,dict.fromkeys(self.labels,False),self.labels)

    def test_stage_one_and_resume(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            manifest = p/'manifest.json'
            manifest.write_text('{}')
            argv=['regen','--out',str(p/'result'),'--manifest',str(manifest),'--execute-free-tier',
                  '--max-requests','2']
            with patch.object(sys,'argv',argv), patch.dict(r.os.environ,ISR_FREE_GEMINI_KEY='fixture'), \
                 patch.object(r,'inventory',return_value=({'1':1},{'1':self.row})), \
                 patch.object(r,'generate',side_effect=[(self.row,{}),(self.answer,{'totalTokenCount':22})]) as call, \
                 patch.object(r.time,'time',side_effect=[100,106]):
                r.main()
                r.main()
                self.assertEqual(call.call_count,2)
            final=json.loads((p/'result/1-step2.json').read_bytes())
            self.assertEqual(final['meta']['overall_grounding'],60)
            with closing(sqlite3.connect(p/'result/progress.sqlite')) as db:
                self.assertEqual(db.execute("select count(*) from attempts where state='valid'").fetchone(),(2,))

    def test_retry_retains_original_and_quota(self):
        with closing(sqlite3.connect(':memory:')) as db:
            db.execute('create table attempts(uid,stage,model,sent,state,usage,digest,primary key(uid,stage))')
            db.execute('create table previous_attempts as select * from attempts where 0')
            db.execute("insert into attempts values('315',2,'fixture',100,'hold','first',null)")
            db.commit()
            with patch.object(r.time,'time',return_value=200):
                self.assertFalse(r.reserve(db,'315',2,'fixture',1,4.5,True))
                self.assertTrue(r.reserve(db,'315',2,'fixture',2,4.5,True))
                self.assertEqual(db.execute('select usage from previous_attempts').fetchone(),('first',))
                self.assertEqual(db.execute('select state from attempts').fetchone(),('reserved',))

    def test_hold_does_not_retry(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)
            manifest=p/'manifest'
            manifest.write_text('{}')
            with patch.object(sys,'argv',['regen','--out',tmp,'--manifest',str(manifest),'--execute-free-tier']), \
                 patch.dict(r.os.environ,ISR_FREE_GEMINI_KEY='fixture'), \
                 patch.object(r,'inventory',return_value=({'1':2},{'1':self.row})), \
                 patch.object(r,'generate',side_effect=TimeoutError) as send:
                with self.assertRaises(SystemExit):
                    r.main()
                r.main()
                self.assertEqual(send.call_count,1)
