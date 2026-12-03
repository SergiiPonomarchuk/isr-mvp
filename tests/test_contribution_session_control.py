import contextlib,json,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from contribution_session_control import SessionControl

class SessionControlTests(unittest.TestCase):
    def test_backwards_wall_clock_does_not_extend_case(self):
        with tempfile.TemporaryDirectory() as d:
            now=[1000,0];c=SessionControl(d,100,lambda:now[0],lambda:now[1]);self.assertEqual(c.begin('case',20),1020)
            now[:]=[900,21]
            with self.assertRaisesRegex(RuntimeError,'case_deadline'):c.check()

    def test_case_reentry_preserves_original_deadline(self):
        with tempfile.TemporaryDirectory() as d:
            now=[1000,0];c=SessionControl(d,100,lambda:now[0],lambda:now[1]);first=c.begin('case',20)
            now[:]=[1005,5];self.assertEqual(c.begin('case',90),first)
            now[:]=[1021,6]
            with self.assertRaisesRegex(RuntimeError,'case_deadline'):c.check()

    def test_outer_monotonic_deadline_survives_sleep_or_wall_reversal(self):
        with tempfile.TemporaryDirectory() as d:
            now=[1000,0];c=SessionControl(d,100,lambda:now[0],lambda:now[1]);c.begin('case',100)
            now[:]=[500,101]
            with self.assertRaisesRegex(RuntimeError,'session_deadline'):c.check()

    def test_progress_does_not_depend_on_stdout_and_is_bounded(self):
        class BrokenOutput:
            def write(self,_):raise OSError(22,'Invalid argument')
            def flush(self):raise OSError(22,'Invalid argument')
        with tempfile.TemporaryDirectory() as d:
            c=SessionControl(d,100)
            with contextlib.redirect_stdout(BrokenOutput()):c.emit({'passed':'case'})
            self.assertEqual(json.loads((Path(d)/'supervisor-events.jsonl').read_text()),{'passed':'case'})
            with self.assertRaisesRegex(RuntimeError,'supervisor_event_limit'):c.emit({'text':'x'*65536})

if __name__=='__main__':unittest.main()
