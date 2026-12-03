"""One approved local capture session. No deploy, provider, import/export or credentials."""
import hashlib,json,math,os,queue,shutil,socket,subprocess,sys,threading,time,traceback
from pathlib import Path
from audit_capacity_phase_a import free_memory,child_memory
from contribution_session_control import SessionControl
ROOT=Path(__file__).resolve().parents[1]
PORTS=(8080,5840,5842,44904,45904,9164)
FLAGS=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0

def closed():
    for port in PORTS:
        with socket.socket() as sock:
            sock.settimeout(.2)
            if sock.connect_ex(('127.0.0.1',port))==0:return False
    return True

def total(directory):return sum(p.stat().st_size for p in directory.rglob('*') if p.is_file())
def pins(admission):
    for name,value in admission['source_pins'].items():
        file=(ROOT/name).resolve()
        if not file.is_relative_to(ROOT) or hashlib.sha256(file.read_bytes()).hexdigest()!=value:raise RuntimeError('source_pin_changed')
def stop(process):
    if process is None or process.poll() is not None:return
    if os.name=='nt':subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True,creationflags=FLAGS,timeout=15)
    else:process.terminate()
    try:process.wait(timeout=10)
    except subprocess.TimeoutExpired:process.kill();process.wait(timeout=5)

def main():
    admission_file=ROOT/'specs/tasks/Contribution-pending-review-admission.json'
    admission=json.loads(admission_file.read_text(encoding='utf-8'))
    if admission['session_id']!='pending_review_ui_20261203_01' or admission['project']!='demo-contribution-pending-review' or admission['host']!='127.0.0.1:8080':raise RuntimeError('admission_target')
    if admission['status']!='approved_for_sdk' or not admission.get('review_digest') or admission['review']['scope']!='captured_pending_one':raise RuntimeError('author_review_required')
    pins(admission)
    if admission['preflight']['network_calls']!=0 or admission['preflight']['max_request']>16384 or admission['preflight']['mutations_reserved']>128:raise RuntimeError('preflight_refused')
    subprocess.run(['git','ls-files','--error-unmatch','specs/tasks/Contribution-pending-review-admission.json'],cwd=ROOT,check=True,capture_output=True)
    subprocess.run(['git','diff','--quiet','HEAD','--',*admission['source_pins'].keys(),'specs/tasks/Contribution-pending-review-admission.json'],cwd=ROOT,check=True)
    if not closed():raise RuntimeError('port_collision')
    if free_memory()<2*1024**3:raise RuntimeError('startup_memory_prerequisite')
    if shutil.disk_usage(ROOT).free<4*1024**3 or shutil.disk_usage('C:/').free<1024**3:raise RuntimeError('disk_prerequisite')
    cli=Path(os.environ['APPDATA'])/'npm/node_modules/firebase-tools/lib/bin/firebase.js'
    jar=Path.home()/'.cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar'
    if not cli.is_file() or not jar.is_file():raise RuntimeError('installed_runtime_missing')
    base=ROOT/'scratch/contribution-pending-review';base.mkdir(parents=True,exist_ok=True);directory=base/admission['session_id'];directory.mkdir(exist_ok=False)
    control=SessionControl(directory,90*60)
    emit=control.emit
    (directory/'admission.json').write_bytes(admission_file.read_bytes());(directory/'tmp').mkdir();(directory/'java-tmp').mkdir()
    env=os.environ.copy()
    for name in ('GEMINI_API_KEY','FIREBASE_TOKEN','GOOGLE_API_KEY'):env.pop(name,None)
    env.update(CONTRIBUTION_PENDING_REVIEW_TESTS='1',GCLOUD_PROJECT=admission['project'],FIRESTORE_EMULATOR_HOST=admission['host'],NODE_PATH='C:/isr-mvp/functions/node_modules',JAVA_TOOL_OPTIONS='-Xmx1g -Djava.io.tmpdir='+str(directory/'java-tmp'),FIREBASE_CLI_DISABLE_USAGE_REPORTING='1',NO_UPDATE_NOTIFIER='1',CI='1',PYTHONDONTWRITEBYTECODE='1',GOOGLE_APPLICATION_CREDENTIALS=str(directory/'forbidden-credentials.json'),TMP=str(directory/'tmp'),TEMP=str(directory/'tmp'),TMPDIR=str(directory/'tmp'))
    config={'emulators':{'firestore':{'host':'127.0.0.1','port':8080,'websocketPort':9164},'hub':{'host':'127.0.0.1','port':44904},'logging':{'host':'127.0.0.1','port':45904},'ui':{'enabled':False},'singleProjectMode':True}}
    (directory/'firebase.json').write_text(json.dumps(config),encoding='utf-8')
    start=control.start_wall;outer=control.outer_wall;lease={'expires_at':int(outer*1000),'nonce':os.urandom(24).hex()};(directory/'lease.json').write_text(json.dumps(lease),encoding='utf-8')
    binding=subprocess.check_output(['node','-e',"console.log(require(process.argv[1]).hash(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'))))",str(ROOT/'functions/experiments/contribution-pending-review/guard.js'),str(directory/'admission.json')],env=env,cwd=ROOT,text=True).strip()
    (directory/'owner.json').write_text(json.dumps({'supervisor_pid':os.getpid(),'started_at':start,'outer_deadline':outer})+'\n',encoding='utf-8')
    report={'session_id':admission['session_id'],'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'cases':[],'status':'starting','provider_calls':0,'live_writes':0,'started_at':start,'outer_deadline':outer,'api_peak_rss':0,'client_peak_rss':0}
    def save():
        report['artifact_bytes']=total(base)+total(ROOT/'scratch/contribution-pending-review-tests')+total(ROOT/'specs/tasks/Contribution-pending-review-evidence')
        if report['artifact_bytes']>128*1024**2:raise RuntimeError('artifact_limit')
        if sum(p.stat().st_size for p in directory.glob('*.json*'))>16*1024**2:raise RuntimeError('report_limit')
        if total(ROOT/'scratch/contribution-pending-review-tests')>32*1024**2:raise RuntimeError('test_pool_limit')
        temp=directory/'report.tmp';temp.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');os.replace(temp,directory/'report.json')
    emulator=server=worker=None;out=(directory/'emulator-stdout.txt').open('w',encoding='utf-8');err=(directory/'emulator-stderr.txt').open('w',encoding='utf-8');servererr=(directory/'server-stderr.txt').open('w',encoding='utf-8');lines=queue.Queue()
    def monitor():
        if child_memory(os.getpid())>128*1024**2:raise RuntimeError('supervisor_rss_limit')
        control.check()
        if server:
            if server.poll() is not None:raise RuntimeError('server_stopped')
            rss=child_memory(server.pid);report['api_peak_rss']=max(report['api_peak_rss'],rss)
            if rss>512*1024**2:raise RuntimeError('server_rss_limit')
        save()
    def response(deadline):
        while time.time()<deadline:
            monitor()
            try:
                data=json.loads(lines.get(timeout=.15))
                if 'error' in data:raise RuntimeError('server_'+data['error'])
                return data
            except queue.Empty:pass
        raise RuntimeError('control_deadline')
    def send(message,deadline):
        server.stdin.write(json.dumps(message)+'\n');server.stdin.flush();return response(deadline)
    def case_meta(case,seconds):
        deadline=control.begin(case,seconds)
        (directory/('case-'+case+'.json')).write_text(json.dumps({'admission_hash':binding,'case_id':case,'wall_deadline':math.floor(deadline*1000)}),encoding='utf-8');return deadline
    try:
        emulator=subprocess.Popen(['node','-r',str(ROOT/'functions/experiments/contribution-pending-review/startup-network.js'),str(cli),'emulators:start','--only','firestore','--project',admission['project'],'--config',str(directory/'firebase.json'),'--non-interactive'],cwd=directory,env=env,stdout=out,stderr=err,creationflags=FLAGS)
        report['owned_processes']={'supervisor':os.getpid(),'emulator':emulator.pid};save()
        ready=False
        for _ in range(180):
            monitor()
            if emulator.poll() is not None:raise RuntimeError('emulator_start_failed')
            with socket.socket() as sock:
                sock.settimeout(.2)
                if sock.connect_ex(('127.0.0.1',8080))==0:ready=True;break
            time.sleep(.5)
        if not ready:raise RuntimeError('emulator_start_timeout')
        if free_memory()<1024**3:raise RuntimeError('server_memory_prerequisite')
        deadline=case_meta(admission['cases'][0],120)
        server=subprocess.Popen(['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-pending-review/server.js'),str(directory)],cwd=ROOT,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=servererr,text=True,encoding='utf-8',creationflags=FLAGS)
        report['owned_processes']['server']=server.pid;save()
        def pump():
            for line in server.stdout:lines.put(line)
        threading.Thread(target=pump,daemon=True).start();response(deadline)
        for index,case in enumerate(admission['cases'][:6]):
            report['active_case']=case
            pins(admission)
            if index:deadline=case_meta(case,120);send({'command':'begin','case_id':case},deadline)
            if free_memory()<1024**3:raise RuntimeError('client_memory_prerequisite')
            cout=(directory/(case+'-stdout.txt')).open('w',encoding='utf-8');cerr=(directory/(case+'-stderr.txt')).open('w',encoding='utf-8')
            worker=subprocess.Popen(['node','--max-old-space-size=128',str(ROOT/'functions/experiments/contribution-pending-review/client.js'),str(directory),str(index)],cwd=ROOT,env=env,stdout=cout,stderr=cerr,creationflags=FLAGS)
            report['owned_processes']['last_client']=worker.pid;save()
            try:
                while worker.poll() is None:
                    monitor();rss=child_memory(worker.pid);report['client_peak_rss']=max(report['client_peak_rss'],rss)
                    if rss>256*1024**2:raise RuntimeError('client_rss_limit')
                    if time.time()>=deadline:raise RuntimeError('case_deadline')
                    time.sleep(.05)
            finally:cout.close();cerr.close()
            if worker.returncode:raise RuntimeError('client_technical_stop_'+case)
            record=send({'command':'end'},deadline);report['cases'].append(record);save();emit({'passed':case})
        if free_memory()<1024**3:raise RuntimeError('browser_memory_prerequisite')
        human=admission['cases'][6];deadline=case_meta(human,60*60);send({'command':'begin','case_id':human},deadline);report.update(status='human_preview',human_deadline=deadline);save();emit({'preview_ready':True,'expires_at':deadline,'directory':str(directory)})
        while time.time()<deadline:
            monitor()
            if (directory/'review-finished.json').exists():
                if free_memory()<1024**3:raise RuntimeError('audit_memory_prerequisite')
                final=send({'command':'end'},deadline)
                report.update(status='review_finished',stored_audit=final);break
            if time.time()>=deadline-25:
                if free_memory()<1024**3:raise RuntimeError('audit_memory_prerequisite')
                final=send({'command':'end'},deadline);report.update(status='preview_expired',stored_audit=final);break
            time.sleep(.5)
        else:
            # Reserve final audit inside the original human deadline, rather than
            # granting an unapproved post-expiry case. Preview auto-stops below.
            report['status']='preview_expired'

    except Exception as exc:report.update(status='stopped',code=str(exc),traceback=traceback.format_exc())
    finally:
        stop(worker);stop(server);stop(emulator);out.close();err.close();servererr.close()
        for _ in range(40):
            if closed():break
            time.sleep(.25)
        finished=[r['case_id'] for r in report['cases']];finished+=([report['stored_audit']['case_id']] if 'stored_audit' in report else []);report['unrun']=[case for case in admission['cases'] if case not in finished]
        report['ports_closed']=closed();report['human_accepted']=report['status']=='review_finished';report['elapsed_seconds']=time.time()-start;save();emit({'status':report['status'],'code':report.get('code'),'ports_closed':report['ports_closed']})
    return 0 if report['status'] in ('preview_expired','review_finished') and report['ports_closed'] else 1
if __name__=='__main__':raise SystemExit(main())
