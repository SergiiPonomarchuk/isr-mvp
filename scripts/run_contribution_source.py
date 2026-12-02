"""One finite approved pure source-history smoke. No SDK/emulator/provider access."""
import hashlib,json,os,shutil,subprocess,sys,time
from pathlib import Path
from audit_capacity_phase_a import free_memory,child_memory
ROOT=Path(__file__).resolve().parents[1]
FLAGS=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0
ID='source_history_20261202_01'
def total(directory):return sum(p.stat().st_size for p in directory.rglob('*') if p.is_file())
def main():
    admission_file=ROOT/'specs/tasks/Contribution-source-history-admission.json';a=json.loads(admission_file.read_text(encoding='utf-8'))
    if a['version']!='contribution-source-prototype-1' or a['session_id']!=ID or len(a['cases'])!=32:raise RuntimeError('source_admission')
    for file,digest in a['source_pins'].items():
        path=(ROOT/file).resolve()
        if not path.is_relative_to(ROOT) or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise RuntimeError('source_pin_changed')
    subprocess.run(['git','ls-files','--error-unmatch','specs/tasks/Contribution-source-history-admission.json'],cwd=ROOT,capture_output=True,check=True)
    subprocess.run(['git','diff','--quiet','HEAD','--',*a['source_pins'].keys(),'specs/tasks/Contribution-source-history-admission.json'],cwd=ROOT,check=True)
    if free_memory()<1024**3:raise RuntimeError('source_memory_prerequisite')
    if shutil.disk_usage(ROOT).free<16*1024**2:raise RuntimeError('source_disk_prerequisite')
    directory=ROOT/'scratch/contribution-source'/ID;directory.mkdir(parents=True,exist_ok=False);(directory/'admission.json').write_bytes(admission_file.read_bytes())
    start=time.monotonic();deadline=time.time()+120;(directory/'deadline.json').write_text(json.dumps({'wall_deadline':int(deadline*1000)}),encoding='utf-8')
    env=os.environ.copy()
    for key in ('GEMINI_API_KEY','GOOGLE_API_KEY','FIREBASE_TOKEN','GOOGLE_APPLICATION_CREDENTIALS','FIRESTORE_EMULATOR_HOST'):env.pop(key,None)
    env.update(PYTHONDONTWRITEBYTECODE='1',PYTHONUTF8='1',PYTHONIOENCODING='utf-8')
    report={'version':a['version'],'session_id':ID,'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'admission_sha256':hashlib.sha256(admission_file.read_bytes()).hexdigest(),'phases':[],'status':'running','provider_calls':0,'database_calls':0,'automated_reruns':0,'deadline':deadline};child=None
    def limits():
        artifacts=total(ROOT/'scratch/contribution-source')+total(ROOT/'specs/tasks/Contribution-source-history-evidence')+total(ROOT/'specs/tasks/Contribution-source-history-fixtures')
        if artifacts>16*1024**2:raise RuntimeError('source_artifact_limit')
        if total(directory)>2*1024**2:raise RuntimeError('source_report_limit')
        report['artifact_bytes']=artifacts
    def save():limits();(directory/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    try:
        for label,args in [('node',['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-source/worker.js'),str(directory)]),('independent',['python',str(ROOT/'scripts/check_contribution_source_smoke.py'),str(directory)])]:
            if time.time()>=deadline or time.monotonic()-start>=120:raise RuntimeError('source_deadline')
            stdout=(directory/(label+'-stdout.txt')).open('w',encoding='utf-8');stderr=(directory/(label+'-stderr.txt')).open('w',encoding='utf-8');child=subprocess.Popen(args,cwd=ROOT,env=env,stdout=stdout,stderr=stderr,creationflags=FLAGS);peak=0
            try:
                while child.poll() is None:
                    if time.time()>=deadline or time.monotonic()-start>=120:raise RuntimeError('source_deadline')
                    try:peak=max(peak,child_memory(child.pid))
                    except (OSError,RuntimeError):
                        if child.poll() is None:raise RuntimeError('source_rss_unproven')
                    if peak>512*1024**2:raise RuntimeError('source_rss_limit')
                    limits();time.sleep(.05)
            finally:stdout.close();stderr.close()
            report['phases'].append({'phase':label,'exit_code':child.returncode,'peak_rss_bytes':peak,'elapsed_seconds':time.monotonic()-start});save()
            if child.returncode:raise RuntimeError('source_'+label+'_technical_stop')
        independent=json.loads((directory/'independent.json').read_text(encoding='utf-8'));report.update(status='passed',independent_summary={k:v for k,v in independent.items() if k!='cases'})
    except Exception as error:report.update(status='stopped',code=str(error))
    finally:
        if child is not None and child.poll() is None:
            if os.name=='nt':subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True,creationflags=FLAGS,timeout=15)
            else:child.terminate()
            child.wait(timeout=10)
        report['elapsed_seconds']=time.monotonic()-start;save()
    print(json.dumps({'status':report['status'],'code':report.get('code'),'elapsed_seconds':report['elapsed_seconds'],'summary':report.get('independent_summary'),'report':str(directory/'report.json')}))
    return 0 if report['status']=='passed' else 1
if __name__=='__main__':raise SystemExit(main())
