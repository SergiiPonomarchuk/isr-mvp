"""One finite offline assessment pilot; intake is safe before author card review."""
import argparse,datetime,hashlib,json,os,shutil,subprocess,sys,time,threading
from pathlib import Path
from audit_capacity_phase_a import free_memory,child_memory
import contribution_assessment as A
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'scratch/contribution-assessment';FLAGS=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0
PILOT_STARTED=False
ADMISSION=ROOT/'specs/tasks/Contribution-assessment-admission.json'
REQUIRED_PINS=['functions/contribution-assessment.js', 'functions/contribution-source.js', 'functions/contribution-offline.js', 'functions/contribution-voting.js', 'functions/isr.js', 'functions/lifecycle.js', 'functions/experiments/publication/artifact.js', 'functions/experiments/contribution-capture/core.js', 'functions/experiments/contribution-voting/fixture.js', 'functions/experiments/contribution-assessment/inputs.js', 'functions/experiments/contribution-assessment/network.js', 'functions/experiments/contribution-assessment/worker.js', 'functions/experiments/contribution-assessment/cases.js', 'scripts/contribution_assessment.py', 'scripts/run_contribution_assessment.py', 'scripts/check_contribution_capture.py', 'scripts/contribution_source.py', 'scripts/contribution_offline.py', 'scripts/contribution_voting.py', 'scripts/check_contribution_voting_emulator.py', 'scripts/isr_core.py', 'scripts/audit_capacity_phase_a.py', 'specs/tasks/Contribution-assessment-fixtures/cards.json', 'specs/tasks/Contribution-assessment-fixtures/rubric.json', 'specs/tasks/Contribution-assessment-fixtures/bindings.json', 'specs/tasks/Contribution-assessment-fixtures/REVIEW.md', 'specs/tasks/Contribution-assessment-fixtures/review.json', 'specs/tasks/Contribution-capture-evidence/final-739675b/capture-7-human-readback.json', 'specs/tasks/Contribution-evidence-20261130-corrected/pilot.json', 'docs/ISR-Values-Taxonomy-v1.md']
LIMITS=dict(seconds=120,actions=4,cases=16,artifact_bytes=16777216,report_bytes=2097152,test_bytes=4194304)
def stamp_ns(ns,upper=True):
    if type(ns) is not int or ns<0:raise RuntimeError('assessment_clock')
    ms=(ns+999999)//1000000 if upper else ns//1000000
    return (datetime.datetime(1970,1,1,tzinfo=datetime.timezone.utc)+datetime.timedelta(milliseconds=ms)).isoformat(timespec='milliseconds').replace('+00:00','Z')
def stamp(upper=True):return stamp_ns(time.time_ns(),upper)
def total(path):return sum(p.stat().st_size for p in path.rglob('*') if p.is_file()) if path.exists() else 0
def write_new(path,value):
    raw=(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf8')
    with path.open('xb') as f:f.write(raw);f.flush();os.fsync(f.fileno())
    actual=path.read_bytes()
    if actual!=raw:raise RuntimeError('publication_readback')
    return hashlib.sha256(actual).hexdigest()
def gate(a):
    if a.get('version')!='assessment-admission-1' or a.get('session_id')!='assessment_20261202_01':raise RuntimeError('assessment_admission')
    if a.get('status')!='approved_for_pilot' or not a.get('review_digest'):raise RuntimeError('assessment_review_required')
def pins(a):
    if set(a['source_pins'])!=set(REQUIRED_PINS) or a['limits']!=LIMITS:raise RuntimeError('admission_source_or_limit_set')
    for name,h in a['source_pins'].items():
        file=(ROOT/name).resolve()
        if not file.is_relative_to(ROOT) or hashlib.sha256(file.read_bytes()).hexdigest()!=h:raise RuntimeError('source_pin_changed')
    subprocess.run(['git','diff','--quiet','HEAD','--',*a['source_pins'],str(ADMISSION.relative_to(ROOT))],cwd=ROOT,check=True)
    subprocess.run(['git','ls-files','--error-unmatch',*a['source_pins'],str(ADMISSION.relative_to(ROOT))],cwd=ROOT,check=True,capture_output=True)
def environment(directory=None):
    env=os.environ.copy()
    for name in ('GEMINI_API_KEY','GOOGLE_API_KEY','FIREBASE_TOKEN','FIRESTORE_EMULATOR_HOST'):env.pop(name,None)
    env.update(PYTHONUTF8='1',PYTHONIOENCODING='utf-8',PYTHONDONTWRITEBYTECODE='1')
    if directory:
        env.update(TMP=str(directory),TEMP=str(directory),TMPDIR=str(directory),GOOGLE_APPLICATION_CREDENTIALS=str(directory/'no-credentials.json'))
    return env
def run_child(command,input,deadline,rss_limit,directory,tag):
    if free_memory()<1024**3:raise RuntimeError('assessment_memory_prerequisite')
    output=directory/(tag+'-stdout.json');error=directory/(tag+'-stderr.txt');peak=0
    with output.open('xb') as out,error.open('xb') as err:
        p=subprocess.Popen(command,cwd=ROOT,env=environment(directory),stdin=subprocess.PIPE if input is not None else subprocess.DEVNULL,stdout=out,stderr=err,creationflags=FLAGS)
        try:
            if input is not None:
                def feed():
                    try:p.stdin.write(input);p.stdin.close()
                    except (BrokenPipeError,OSError):pass
                threading.Thread(target=feed,daemon=True).start()
            while p.poll() is None:
                if time.monotonic()>=deadline:raise RuntimeError('assessment_deadline')
                try:peak=max(peak,child_memory(p.pid))
                except RuntimeError:
                    if p.poll() is None:raise
                if peak>rss_limit or child_memory(os.getpid())>128*1024**2:raise RuntimeError('assessment_rss')
                if total(BASE)+total(ROOT/'specs/tasks/Contribution-assessment-evidence')>16*1024**2:raise RuntimeError('assessment_file_limit')
                if total(directory)>2*1024**2:raise RuntimeError('assessment_report_limit')
                time.sleep(.05)
            if p.returncode:raise RuntimeError('assessment_child_failed_'+tag)
        finally:
            if p.poll() is None:p.terminate();p.wait(timeout=5)
    if time.monotonic()>deadline:raise RuntimeError('assessment_deadline')
    if output.stat().st_size>2*1024**2:raise RuntimeError('assessment_output_limit')
    return json.loads(output.read_text(encoding='utf8')),peak
def intake():
    p=subprocess.run(['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-assessment/worker.js'),'intake'],cwd=ROOT,env=environment(),capture_output=True,timeout=30,creationflags=FLAGS)
    if p.returncode or len(p.stdout)>2*1024**2:raise RuntimeError('intake_failed')
    frame=json.loads(p.stdout)['frame'];check=A.check(frame)
    return frame,check
def main():
    global PILOT_STARTED
    parser=argparse.ArgumentParser();parser.add_argument('command',choices=['intake','pilot']);args=parser.parse_args()
    if args.command=='intake':
        frame,check=intake();print(json.dumps(dict(stage='intake_only',status=check['status'],cards=check['cards'],card_hashes=frame['intake']['card_hashes'],products=frame['intake']['products'],independent=check,contribution_calculated=False,pilot_started=False)));return 0
    admission=json.loads(ADMISSION.read_text(encoding='utf8'));gate(admission);pins(admission)
    if free_memory()<1024**3 or shutil.disk_usage(ROOT).free<1024**3 or shutil.disk_usage('C:/' if os.name=='nt' else ROOT).free<1024**3:raise RuntimeError('assessment_host_prerequisite')
    if total(BASE)+total(ROOT/'specs/tasks/Contribution-assessment-evidence')>16*1024**2 or total(BASE/'validation')>4*1024**2:raise RuntimeError('assessment_file_limit')
    review_path=ROOT/'specs/tasks/Contribution-assessment-fixtures/review.json';review=json.loads(review_path.read_text(encoding='utf8'))
    if review['scope']!='captured_human_four' or review['card_hashes']!=admission['card_hashes']:raise RuntimeError('assessment_review_scope')
    authority=A.review(review,admission['review_digest']);directory=BASE/admission['session_id']
    if directory.exists():raise RuntimeError('assessment_session_spent')
    directory.mkdir(parents=True,exist_ok=False);PILOT_STARTED=True
    started=time.monotonic();deadline=started+120;report=dict(status='started',source_commit=None,provider_requests=0,database_requests=0,cases=[],started_at=stamp(),original_seconds=120)
    try:
        report['source_commit']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True,timeout=min(10,max(.1,deadline-time.monotonic()))).strip()
        write_new(directory/'admission.json',admission);write_new(directory/'review.json',review)
        initial,node_peak=run_child(['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-assessment/worker.js'),'intake'],None,deadline,512*1024**2,directory,'intake');frame=initial['frame'];A.check(frame)
        snap=A.capture(frame['capture_raw'].encode('utf8'),frame['capture_pin']);prepared=A.intake(snap,frame['cards'],frame['rubric'],frame['pins']);payload=A.payload(prepared,authority)
        lower=stamp(False);write_new(directory/'payload.json',payload);upper=stamp()
        publication=dict(version='assessment-publication-1',payload_hash=A.S.hash_value(payload),review_hash=authority['digest'],started_at=lower,verified_at=upper);write_new(directory/'publication.json',publication);cutoff=stamp();write_new(directory/'cutoff.json',dict(cutoff=cutoff))
        worker,node_peak2=run_child(['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-assessment/worker.js'),'pilot',str(directory)],None,deadline,512*1024**2,directory,'worker');report['cases']=worker['cases']
        if len(report['cases'])!=16 or any(c['status']!='passed' for c in report['cases']):raise RuntimeError('assessment_case_matrix')
        independent,python_peak=run_child([sys.executable,str(ROOT/'scripts/contribution_assessment.py')],json.dumps(worker['frame'],ensure_ascii=False).encode('utf8'),deadline,256*1024**2,directory,'independent')
        if not independent.get('complete') or independent.get('scope')!='captured_human_four':raise RuntimeError('assessment_independent_failed')
        report.update(status='passed',independent=independent,node_peak_rss=max(node_peak,node_peak2),python_peak_rss=python_peak)
    except Exception as exc:report.update(status='stopped',code=str(exc))
    progress=directory/'case-progress.jsonl'
    if progress.exists():
        if progress.stat().st_size>32768:report.update(status='stopped',code='assessment_progress_limit')
        else:report['cases']=[json.loads(line) for line in progress.read_text(encoding='utf8').splitlines()]
    report['unrun_case_numbers']=[i for i in range(1,17) if not any(int(c['case_id'][:2])==i for c in report['cases'])]
    report.update(elapsed_seconds=time.monotonic()-started,finished_at=stamp(),artifact_bytes=total(BASE)+total(ROOT/'specs/tasks/Contribution-assessment-evidence'))
    write_new(directory/'report.json',report);print(json.dumps(report));return 0 if report['status']=='passed' else 1
if __name__=='__main__':
    try:raise SystemExit(main())
    except RuntimeError as exc:print(json.dumps(dict(complete=False,code=str(exc),pilot_started=PILOT_STARTED)));raise SystemExit(2)
