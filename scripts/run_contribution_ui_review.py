"""Author-requested one-hour local review. Retains all original cumulative charges."""
import hashlib,json,os,queue,shutil,socket,subprocess,threading,time
from pathlib import Path
from run_contribution_ui import ROOT,FLAGS,PORTS,closed,total,pins,stop,free_memory,child_memory
ID='contribution_ui_review_20261202_01';OLD='contribution_ui_20261202_01'
def main():
    source=ROOT/'specs/tasks/Contribution-ui-review-admission.json';a=json.loads(source.read_text(encoding='utf-8'))
    if a['session_id']!=ID or a['review_extension']['previous_session']!=OLD:raise RuntimeError('review_admission')
    pins(a);subprocess.run(['git','diff','--quiet','HEAD','--',*a['source_pins'].keys(),'specs/tasks/Contribution-ui-review-admission.json'],cwd=ROOT,check=True)
    if not closed():raise RuntimeError('port_collision')
    if free_memory()<2*1024**3:raise RuntimeError('startup_memory_prerequisite')
    if shutil.disk_usage(ROOT).free<4*1024**3 or shutil.disk_usage('C:/').free<1024**3:raise RuntimeError('disk_prerequisite')
    previous=ROOT/'scratch/contribution-ui'/OLD
    for file,digest in a['review_extension']['retained_files'].items():
        if hashlib.sha256((previous/file).read_bytes()).hexdigest()!=digest:raise RuntimeError('previous_evidence_changed')
    directory=ROOT/'scratch/contribution-ui'/ID;directory.mkdir(exist_ok=False)
    (directory/'admission.json').write_bytes(source.read_bytes());(directory/'original-admission.json').write_bytes((previous/'admission.json').read_bytes())
    for name in ['rpc-journal.jsonl','api-journal.jsonl']:(directory/name).write_bytes((previous/name).read_bytes())
    (directory/'tmp').mkdir();(directory/'java-tmp').mkdir();env=os.environ.copy()
    for name in ('GEMINI_API_KEY','FIREBASE_TOKEN','GOOGLE_API_KEY'):env.pop(name,None)
    env.update(CONTRIBUTION_UI_TESTS='1',GCLOUD_PROJECT=a['project'],FIRESTORE_EMULATOR_HOST=a['host'],NODE_PATH='C:/isr-mvp/functions/node_modules',JAVA_TOOL_OPTIONS='-Xmx1g -Djava.io.tmpdir='+str(directory/'java-tmp'),FIREBASE_CLI_DISABLE_USAGE_REPORTING='1',NO_UPDATE_NOTIFIER='1',CI='1',PYTHONDONTWRITEBYTECODE='1',GOOGLE_APPLICATION_CREDENTIALS=str(directory/'forbidden-credentials.json'),TMP=str(directory/'tmp'),TEMP=str(directory/'tmp'),TMPDIR=str(directory/'tmp'))
    config={'emulators':{'firestore':{'host':'127.0.0.1','port':8080,'websocketPort':9161},'hub':{'host':'127.0.0.1','port':44901},'logging':{'host':'127.0.0.1','port':45901},'ui':{'enabled':False},'singleProjectMode':True}};(directory/'firebase.json').write_text(json.dumps(config),encoding='utf-8')
    cli=Path(os.environ['APPDATA'])/'npm/node_modules/firebase-tools/lib/bin/firebase.js';jar=Path.home()/'.cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar'
    if not cli.is_file() or not jar.is_file():raise RuntimeError('installed_runtime_missing')
    started=time.time();outer=started+65*60;server=emulator=None;lines=queue.Queue();report={'session_id':ID,'previous_session':OLD,'status':'starting','started_at':started,'outer_deadline':outer,'automated_reruns':0,'provider_calls':0,'live_writes':0,'peak_server_rss':0}
    def save():
        if total(ROOT/'scratch')+total(ROOT/'specs/tasks/Contribution-ui-evidence')>128*1024**2:raise RuntimeError('artifact_limit')
        if sum(p.stat().st_size for p in directory.glob('*.json*'))>16*1024**2:raise RuntimeError('report_limit')
        if total(ROOT/'scratch')-total(directory)>32*1024**2:raise RuntimeError('test_pool_limit')
        temp=directory/'report.tmp';temp.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');os.replace(temp,directory/'report.json')
    def monitor():
        if time.time()>=outer:raise RuntimeError('outer_deadline')
        if server:
            if server.poll() is not None:raise RuntimeError('server_stopped')
            rss=child_memory(server.pid);report['peak_server_rss']=max(report['peak_server_rss'],rss)
            if rss>512*1024**2:raise RuntimeError('server_rss_limit')
        save()
    out=(directory/'emulator-stdout.txt').open('w',encoding='utf-8');err=(directory/'emulator-stderr.txt').open('w',encoding='utf-8');serr=(directory/'server-stderr.txt').open('w',encoding='utf-8')
    try:
        emulator=subprocess.Popen(['node','-r',str(ROOT/'functions/experiments/contribution-ui/startup-network.js'),str(cli),'emulators:start','--only','firestore','--project',a['project'],'--config',str(directory/'firebase.json'),'--non-interactive'],cwd=directory,env=env,stdout=out,stderr=err,creationflags=FLAGS)
        ready=False
        for _ in range(180):
            if emulator.poll() is not None:raise RuntimeError('emulator_start_failed')
            with socket.socket() as sock:
                sock.settimeout(.2)
                if sock.connect_ex(('127.0.0.1',8080))==0:ready=True;break
            time.sleep(.5)
        if not ready:raise RuntimeError('emulator_start_timeout')
        if free_memory()<1024**3:raise RuntimeError('server_memory_prerequisite')
        deadline=min(time.time()+3600,outer-30);binding=subprocess.check_output(['node','-e',"console.log(require(process.argv[1]).hash(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'))))",str(ROOT/'functions/experiments/contribution-ui/guard.js'),str(directory/'admission.json')],env=env,cwd=ROOT,text=True).strip()
        (directory/'lease.json').write_text(json.dumps({'expires_at':int(deadline*1000),'nonce':os.urandom(24).hex()}),encoding='utf-8');(directory/'case-ui-09-human.json').write_text(json.dumps({'admission_hash':binding,'case_id':'ui-09-human','wall_deadline':int(deadline*1000)}),encoding='utf-8')
        server=subprocess.Popen(['node','--max-old-space-size=256',str(ROOT/'functions/experiments/contribution-ui/server.js'),str(directory)],cwd=ROOT,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=serr,text=True,encoding='utf-8',creationflags=FLAGS)
        def pump():
            for line in server.stdout:lines.put(line)
        threading.Thread(target=pump,daemon=True).start();result=None
        while time.time()<min(deadline,started+180):
            monitor()
            try:result=json.loads(lines.get(timeout=.15));break
            except queue.Empty:pass
        if not result or not result.get('ready') or result.get('case_id')!='ui-09-human':raise RuntimeError('review_start_failed')
        report.update(status='human_review',human_deadline=deadline);save();print(json.dumps({'review_ready':True,'expires_at':deadline,'session_id':ID}),flush=True)
        while time.time()<deadline:
            monitor()
            if (directory/'review-finished.json').exists():
                server.stdin.write(json.dumps({'command':'end'})+'\n');server.stdin.flush()
                final=json.loads(lines.get(timeout=min(30,max(.1,deadline-time.time()))))
                if final.get('error'):raise RuntimeError('final_audit_'+final['error'])
                report.update(status='review_finished',stored_audit=final);break
            time.sleep(.5)
        else:report['status']='review_expired'
    except Exception as exc:report.update(status='stopped',code=str(exc))
    finally:
        stop(server);stop(emulator);out.close();err.close();serr.close()
        for _ in range(40):
            if closed():break
            time.sleep(.25)
        report.update(ports_closed=closed(),elapsed_seconds=time.time()-started);save();print(json.dumps({'status':report['status'],'code':report.get('code'),'ports_closed':report['ports_closed']}),flush=True)
    return 0 if report['status'] in ('review_expired','review_finished') and report['ports_closed'] else 1
if __name__=='__main__':raise SystemExit(main())
