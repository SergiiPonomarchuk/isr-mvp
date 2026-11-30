"""Approved Contribution E1 supervisor. Fixed demo target and one finite schedule."""
import hashlib,json,math,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from audit_capacity_phase_a import free_memory,child_memory
ROOT=Path(__file__).resolve().parents[1]
PORTS=(8186,44896,45896,9156)
FLAGS=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def canonical_hash(x):
    # Node canonical typed hashing is intentionally used for the session binding.
    # This helper only performs raw file/source pin verification.
    return hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def closed_ports():
    for port in PORTS:
        with socket.socket() as s:
            s.settimeout(.2)
            if s.connect_ex(('127.0.0.1',port))==0:return False
    return True
def space(root):return shutil.disk_usage(root).free
def total_bytes(directory):
    total=0
    for p in directory.rglob('*'):
        try:
            if p.is_file():total+=p.stat().st_size
        except FileNotFoundError:
            continue
    return total
def verify_pins(a):
    for name,value in a['source_pins'].items():
        p=(ROOT/name).resolve()
        if not p.is_relative_to(ROOT) or digest(p)!=value:raise RuntimeError('source_pin_changed')
def stop(process):
    if process.poll() is not None:
        return {'requested':False,'pid':process.pid,'exit_code':process.returncode,'command_succeeded':False}
    if os.name=='nt':
        command=subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True,creationflags=FLAGS,timeout=15)
        succeeded=command.returncode==0
    else:
        process.terminate();succeeded=True
    try:process.wait(timeout=10)
    except subprocess.TimeoutExpired:process.kill();process.wait(timeout=5)
    return {'requested':True,'pid':process.pid,'exit_code':process.returncode,'command_succeeded':succeeded}

def continuation_history(original,a):
    prior=original/'report.json'
    if digest(prior)!=a['previous_startup_report_sha256']:raise RuntimeError('previous_startup_changed')
    old=json.loads(prior.read_text(encoding='utf-8'))
    if old.get('status')!='stopped' or old.get('code')!='emulator_start_failed' or old.get('cases') or not old.get('ports_closed') or (original/'rpc-journal.jsonl').exists() or list(original.glob('case-*.json')):raise RuntimeError('continuation_not_zero_rpc_startup')
    if old.get('source_commit')!=a['previous_source_commit'] or old.get('elapsed_seconds')!=a['retained_elapsed_seconds'] or old.get('reserved_file_bytes')!=256*1024**2:raise RuntimeError('retained_charge_changed')
    if not 0<=a['retained_elapsed_seconds']<25*60:raise RuntimeError('retained_time_exhausted')
    return old

def resolver_retry_history(original,a):
    prior=original/'continuation-1'
    if digest(prior/'report.json')!=a['previous_read_report_sha256'] or digest(prior/'rpc-journal.jsonl')!=a['carry_from']['journal_sha256']:raise RuntimeError('previous_read_failure_changed')
    old=json.loads((prior/'report.json').read_text(encoding='utf-8'))
    if old.get('source_commit')!=a['previous_read_source_commit'] or old.get('status')!='stopped' or old.get('code')!='matrix_stopped' or not old.get('ports_closed') or len(old.get('cases',[]))!=1 or old['cases'][0]['case_id']!=a['cases'][0] or old['cases'][0]['status']!='technical_stop':raise RuntimeError('previous_read_state')
    if sum(c['elapsed_seconds'] for c in old['cases'])!=a['retained_case_seconds'] or a['case1_remaining_ms']!=120000-math.ceil(a['retained_case_seconds']*1000):raise RuntimeError('retained_case_time_changed')
    if old['elapsed_seconds']!=a['retained_elapsed_seconds'] or not 0<=a['retained_elapsed_seconds']<1500:raise RuntimeError('retained_time_changed')
    if old.get('reserved_file_bytes')!=256*1024**2:raise RuntimeError('retained_files_changed')
    events=[json.loads(x) for x in (prior/'rpc-journal.jsonl').read_text(encoding='utf-8').splitlines()]
    totals={k:sum(x.get(k,0) for x in events) for k in ('reads','writes','bytes','commits')}
    if totals!={'reads':1,'writes':0,'bytes':0,'commits':0}:raise RuntimeError('read_charge_changed')
    return old

def completed_history(original,a):
    prior=original/'continuation-2';binding=a['completed_carry']
    if set(binding['files'])!={'report.json','rpc-journal.jsonl','admission.json'}:raise RuntimeError('completed_history_files')
    for name,sha in binding['files'].items():
        if name not in ('report.json','rpc-journal.jsonl','admission.json') or digest(prior/name)!=sha:raise RuntimeError('completed_history_changed')
    old=json.loads((prior/'report.json').read_text(encoding='utf-8'))
    if old.get('status')!='completed' or not old.get('ports_closed') or len(old.get('cases',[]))!=10 or any(c['status']!='passed' for c in old['cases']):raise RuntimeError('completed_history_state')
    if old['source_commit']!=a['previous_completed_source'] or old['elapsed_seconds']!=a['retained_elapsed_seconds'] or old['admitted_case_seconds']!=a['retained_case_seconds'] or old['reserved_file_bytes']!=256*1024**2:raise RuntimeError('completed_history_charge')
    if a['cases']!=['e1-11-parent-kill-proof'] or not 0<=a['retained_elapsed_seconds']<1500 or not 0<=a['retained_case_seconds']<1200:raise RuntimeError('completed_schedule')
    return old

def main():
    parent_kill='--parent-kill-proof' in sys.argv
    resolver_retry='--continue-resolver' in sys.argv
    continuing='--continue-startup' in sys.argv
    a_path=ROOT/('specs/tasks/Contribution-emulator-e1-parent-kill-admission.json' if parent_kill else 'specs/tasks/Contribution-emulator-e1-resolver-admission.json' if resolver_retry else 'specs/tasks/Contribution-emulator-e1-continuation-admission.json' if continuing else 'specs/tasks/Contribution-emulator-e1-admission.json')
    a=json.loads(a_path.read_text(encoding='utf-8'))
    if a['project']!='demo-contribution-e1' or a['host']!='127.0.0.1:8186' or a['session_id']!='contribution_e1_20261130_01':raise RuntimeError('admission_target')
    verify_pins(a)
    if not closed_ports():raise RuntimeError('port_collision')
    if free_memory()<2*1024**3:raise RuntimeError('startup_memory_prerequisite')
    if space(ROOT)<4*1024**3 or os.name=='nt' and space('C:/')<1024**3:raise RuntimeError('disk_prerequisite')
    cli=Path(os.environ.get('APPDATA',''))/'npm/node_modules/firebase-tools/lib/bin/firebase.js' if os.name=='nt' else None
    jar=Path.home()/'.cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar'
    if not cli or not cli.is_file() or not jar.is_file():raise RuntimeError('installed_emulator_prerequisite')
    base=ROOT/'scratch/contribution-emulator-e1';base.mkdir(parents=True,exist_ok=True)
    original=base/a['session_id']
    if parent_kill:completed_history(original,a)
    elif resolver_retry:resolver_retry_history(original,a)
    elif continuing:continuation_history(original,a)
    directory=original/'parent-kill-proof' if parent_kill else original/'continuation-2' if resolver_retry else original/'continuation-1' if continuing else original
    directory.mkdir(exist_ok=False)
    (directory/'admission.json').write_bytes(a_path.read_bytes())
    (directory/'java-tmp').mkdir();(directory/'tmp').mkdir()
    env=os.environ.copy()
    for name in ('GEMINI_API_KEY','FIREBASE_TOKEN','GOOGLE_API_KEY'):env.pop(name,None)
    env.update(CONTRIBUTION_EMULATOR_TESTS='1',GCLOUD_PROJECT=a['project'],FIRESTORE_EMULATOR_HOST=a['host'],NODE_PATH='C:/isr-mvp/functions/node_modules' if os.name=='nt' else env.get('NODE_PATH',''),JAVA_TOOL_OPTIONS='-Xmx1g -Djava.io.tmpdir='+str(directory/'java-tmp'),FIREBASE_CLI_DISABLE_USAGE_REPORTING='1',NO_UPDATE_NOTIFIER='1',CI='1',PYTHONDONTWRITEBYTECODE='1',GOOGLE_APPLICATION_CREDENTIALS=str(directory/'credentials-forbidden.json'),TMP=str(directory/'tmp'),TEMP=str(directory/'tmp'),TMPDIR=str(directory/'tmp'))
    config={'emulators':{'firestore':{'host':'127.0.0.1','port':8186,'websocketPort':9156},'hub':{'host':'127.0.0.1','port':44896},'logging':{'host':'127.0.0.1','port':45896},'ui':{'enabled':False},'singleProjectMode':True}}
    (directory/'firebase.json').write_text(json.dumps(config),encoding='utf-8')
    report={'version':a['version'],'admission_sha256':digest(a_path),'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'source_pins':a['source_pins'],'cases':[],'project':a['project'],'initial_free_bytes':free_memory(),'provider_requests':0,'production_writes':0,'status':'starting','reserved_file_bytes':256*1024**2}
    def save():
        report['new_file_bytes']=total_bytes(base)
        if report['new_file_bytes']>256*1024**2:raise RuntimeError('session_disk_limit')
        (directory/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    session_start=time.monotonic()-a.get('retained_elapsed_seconds',0);report['retained_elapsed_seconds']=a.get('retained_elapsed_seconds',0);emulator=None
    out=(directory/'emulator-stdout.txt').open('w',encoding='utf-8');err=(directory/'emulator-stderr.txt').open('w',encoding='utf-8')
    try:
        if parent_kill:
            subprocess.run(['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-emulator/parent-preflight.js'),str(directory/'admission.json'),str(directory/'offline-inventory.json')],cwd=ROOT,env=env,stdout=out,stderr=err,creationflags=FLAGS,timeout=30,check=True)
        emulator=subprocess.Popen(['node','-r',str(ROOT/'functions/experiments/contribution-emulator/startup-network.js'),str(cli),'emulators:start','--only','firestore','--project',a['project'],'--config',str(directory/'firebase.json'),'--non-interactive'],cwd=directory,env=env,stdout=out,stderr=err,creationflags=FLAGS)
        ready=False
        for _ in range(180):
            if emulator.poll() is not None:raise RuntimeError('emulator_start_failed')
            with socket.socket() as s:
                s.settimeout(.2)
                if s.connect_ex(('127.0.0.1',8186))==0:ready=True;break
            time.sleep(.5)
        if not ready:raise RuntimeError('emulator_start_timeout')
        report['status']='running';report['admitted_case_seconds']=a.get('retained_case_seconds',0);save()
        for index,case in enumerate(a['cases']):
            verify_pins(a)
            if time.monotonic()-session_start>=25*60:raise RuntimeError('session_deadline')
            if free_memory()<1024**3:raise RuntimeError('worker_memory_prerequisite')
            case_start=time.monotonic();case_allowance=min(120,1200-report['admitted_case_seconds'],a.get('case1_remaining_ms',120000)/1000 if index==0 else 120)
            if case_allowance<=0:raise RuntimeError('admitted_case_time_exhausted')
            wall_deadline=int(time.time()*1000)+math.floor(case_allowance*1000)
            # Obtain the exact same typed manifest hash as the Node guard.
            binding=subprocess.check_output(['node','-e',"const G=require(process.argv[1]);console.log(G.hash(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'))))",str(ROOT/'functions/experiments/contribution-emulator/guard.js'),str(directory/'admission.json')],env=env,cwd=ROOT,text=True).strip()
            meta={'admission_hash':binding,'case_id':case,'wall_deadline':wall_deadline}
            (directory/('case-'+case+'.json')).write_text(json.dumps(meta),encoding='utf-8')
            item={'case_id':case,'status':'running','attempts':[]};report['cases'].append(item);save()
            for attempt in range(2 if index==2 or parent_kill else 1):
                if free_memory()<1024**3:raise RuntimeError('worker_memory_prerequisite')
                args=['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-emulator/worker.js'),str(directory),case]
                if attempt:args.append('--resume')
                stdout=(directory/(case+f'-attempt{attempt+1}-stdout.txt')).open('w',encoding='utf-8');stderr=(directory/(case+f'-attempt{attempt+1}-stderr.txt')).open('w',encoding='utf-8')
                worker=subprocess.Popen(args,cwd=ROOT,env=env,stdout=stdout,stderr=stderr,creationflags=FLAGS);peak=0;reason=None;controlled=False;termination=None
                try:
                    while worker.poll() is None:
                        try:peak=max(peak,child_memory(worker.pid))
                        except (OSError,RuntimeError):
                            if worker.poll() is None:reason='rss_monitor_refused';break
                        if peak>512*1024**2:reason='worker_rss_limit';break
                        if time.monotonic()-case_start>case_allowance or time.time()*1000>wall_deadline:reason='case_deadline';break
                        if total_bytes(base)>256*1024**2:reason='session_disk_limit';break
                        marker=directory/'interrupt-ready'
                        if (index==2 or parent_kill) and attempt==0 and marker.exists():
                            checkpoint=json.loads(marker.read_text(encoding='utf-8'))
                            if checkpoint.get('pid')!=worker.pid or parent_kill and (checkpoint.get('cursor')!=4 or checkpoint.get('run')!='run_11_parent_kill'):reason='interrupt_owner';break
                            termination=stop(worker)
                            controlled=termination['requested'] and termination['command_succeeded'] and termination['exit_code'] not in (None,0)
                            if not controlled:reason='controlled_termination_unproven'
                            break
                        time.sleep(.05)
                    if reason:stop(worker)
                finally:
                    if worker.poll() is None:stop(worker)
                    stdout.close();stderr.close()
                item['attempts'].append({'attempt':attempt+1,'exit_code':worker.returncode,'peak_rss_bytes':peak,'controlled_interruption':controlled,'termination':termination,'stop':reason})
                if controlled:save();continue
                if reason or worker.returncode!=0:item['status']=reason or 'technical_stop';break
                result=json.loads((directory/(case+'-worker.json')).read_text(encoding='utf-8'));
                if parent_kill and (attempt!=1 or not item['attempts'][0]['controlled_interruption'] or result.get('resumed_cursor')!=4):raise RuntimeError('parent_kill_recovery_unproven')
                item['worker']=result;item['status']=result['status'];break
            item['elapsed_seconds']=time.monotonic()-case_start;report['admitted_case_seconds']+=item['elapsed_seconds'];verify_pins(a);save()
            if item['status']!='passed':raise RuntimeError('matrix_stopped')
        report['status']='completed'
    except Exception as e:
        report['status']='stopped';report['code']=str(e)
    finally:
        if emulator is not None:stop(emulator)
        out.close();err.close()
        for _ in range(40):
            if closed_ports():break
            time.sleep(.25)
        report['ports_closed']=closed_ports();report['elapsed_seconds']=time.monotonic()-session_start
        completed={x['case_id'] for x in report['cases']};report['unrun']=[c for c in a['cases'] if c not in completed];save()
    print(json.dumps({'status':report['status'],'code':report.get('code'),'passed':sum(c['status']=='passed' for c in report['cases']),'unrun':len(report['unrun']),'ports_closed':report['ports_closed'],'report':str(directory/'report.json')}))
    return 0 if report['status']=='completed' and report['ports_closed'] else 1
if __name__=='__main__':raise SystemExit(main())
