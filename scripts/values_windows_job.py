"""Install as job.py beside the existing private scripts directory on Windows."""
import ctypes as c, sys, getpass, sqlite3, datetime, subprocess, json, time
from pathlib import Path
from contextlib import closing, contextmanager
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scripts'))
import values_bulk_free as b
import values_paired_free as paired
from values_free_project import PROJECT, PROJECT_NUMBER, gcloud_reader, project_window
vault=root/'free.dpapi'
pause=root/'paused'
task='ISR Values Free'

class Blob(c.Structure):
    _fields_=[('size',c.c_uint32),('data',c.c_void_p)]

def protect(data, encrypt):
    buf=c.create_string_buffer(data)
    src=Blob(len(data),c.addressof(buf))
    dst=Blob()
    api=c.windll.crypt32
    fn=api.CryptProtectData if encrypt else api.CryptUnprotectData
    if not fn(c.byref(src),None,None,None,None,1,c.byref(dst)):
        raise RuntimeError('Windows encryption failed')
    try:
        return c.string_at(dst.data,dst.size)
    finally:
        c.memset(dst.data,0,dst.size)
        c.windll.kernel32.LocalFree(c.c_void_p(dst.data))

def log(msg):
    with (root/'status.log').open('a',encoding='utf8') as f:
        print(datetime.datetime.now().isoformat(timespec='seconds'),msg,file=f)

def enroll():
    print('Use a dedicated Google AI Studio project with billing disabled. Keep it Free.')
    if input('Verify the project shows Free, then type FREE to confirm: ').strip()!='FREE':
        return
    data=getpass.getpass('Free Gemini key (hidden): ').strip().encode('ascii')
    if len(data)<25 or not data.isalnum() and not data.replace(b'-',b'').replace(b'_',b'').isalnum():
        raise SystemExit('Invalid key format')
    enc=protect(data,True)
    if protect(enc,False)!=data: raise RuntimeError()
    tmp=root/'pending.dpapi'
    tmp.write_bytes(enc)
    tmp.replace(vault)
    print('Encrypted for this Windows account. Starting quota check.')
    subprocess.run(['C:/Windows/System32/schtasks.exe','/Run','/TN',task],check=True)

@contextmanager
def awake(api=None):
    # ES_CONTINUOUS | ES_SYSTEM_REQUIRED. Leave display and user sleep alone.
    if api is None:
        api = c.windll.kernel32.SetThreadExecutionState
    if not api(0x80000001):
        raise RuntimeError("cannot request system availability")
    try:
        yield
    finally:
        api(0x80000000)


def run(test):
    if pause.exists(): return log('Paused')
    if not test and not vault.exists(): return log('Waiting for Free enrollment')
    if not b.LEDGER.is_file(): return log('Waiting for drive A')
    if b.MODEL!='gemini-3.1-flash-lite': raise RuntimeError()
    with b.execution_lock(True), closing(sqlite3.connect(b.LEDGER.as_uri()+('?mode=ro' if test else '?mode=rw'),uri=True)) as db:
        sources,labels=b.inventory(),b.regen.taxonomy()
        max_body = b.check_plan(db, sources, labels, False)
        if (root / paired.MARKER).exists() or test:
            max_body = max(max_body, max(len(job[2]) for job in paired.prepare(sources, labels)))
        def count():
            return db.execute('select count(*) from bulk31_profiles').fetchone()[0]
        if test:
            log(f'Offline plan: {count()} profiles; maximum request {max_body} bytes')
            return
        if count() == len(sources):
            log('Complete')
            subprocess.run(['C:/Windows/System32/schtasks.exe','/Change','/TN',task,'/Disable'],check=True)
            return
        prior = json.loads((root / 'contribution-pr138-verification.json').read_text(encoding='utf8'))
        enrolled = datetime.datetime.fromisoformat(prior['checked_at']).timestamp()
        if prior['project'] != PROJECT or prior['project_number'] != PROJECT_NUMBER or vault.stat().st_mtime > enrolled:
            return log('Free credential enrollment requires project verification')
        cli = root.parent / 'Google' / 'Cloud SDK' / 'google-cloud-sdk' / 'bin' / 'gcloud.cmd'
        try:
            window = project_window(gcloud_reader(cli), time.time, max_body,
                                    ledger=db, report=log)
        except Exception as error:
            return log('Free quota preflight refused: ' + (str(error) if type(error) is ValueError else type(error).__name__))
        available = window.remaining(db, time.time())
        log(f'Profiles {count()} Pacific-day allowance {available}')
        if not available:
            return
        if db.execute("select 1 from attempts where (uid like 'bulk31-v1/%' or uid like 'paired153/%') and state='quota' and sent>=?", (window.start,)).fetchone():
            return log('Waiting for the next Pacific quota day')
        if stop := b.uncertainty_limit(db, window):
            return log(stop)
        try:
            with awake():
                key = protect(vault.read_bytes(), False).decode('ascii')
                pilot_stop = paired.run_once(root, db, sources, labels, window, key, log)
                if pilot_stop:
                    return log(pilot_stop)
                available = window.remaining(db, time.time())
                if not available:
                    return
                stop = b.run(db, sources, labels, available, 500, key,
                             request_day=window, report=log)
                if stop:
                    log(stop)
        except SystemExit as e:
            if 'quota' in str(e).lower(): return log('Quota stop')
            pause.touch()
            log('Paused after uncertain response')
            raise
        finally:
            remaining = window.remaining(db, time.time())
            totals = dict(db.execute("select state,count(*) from bulk31_profiles group by state"))
            used, tokens = db.execute("""
                select count(*),coalesce(sum(json_extract(usage,'$.totalTokenCount')),0)
                from (select * from attempts union all select * from previous_attempts)
                where sent >= ? and sent < ?
            """, (window.start, window.end)).fetchone()
            log(f"Candidates {totals.get('candidate',0)} held {totals.get('needs_review',0)} "
                f"daily reservations {used} reported tokens {tokens} allowance {remaining}")

if __name__ != '__main__': pass
elif sys.argv[1:]==['enroll']: enroll()
elif sys.argv[1:]==['test']:
    if protect(protect(b'self-test',True),False)!=b'self-test': raise RuntimeError()
    run(True)
    print('Offline test OK')
elif sys.argv[1:]==['scheduled']:
    try: run(False)
    except Exception as e:
        log('Stopped '+type(e).__name__)
        sys.exit(1)
