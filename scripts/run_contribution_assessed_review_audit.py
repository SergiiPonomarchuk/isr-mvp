"""Bounded independent audit subprocess, no SDK/provider access."""
import json,os,subprocess,sys,time
from pathlib import Path
from audit_capacity_phase_a import child_memory
flags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0
root=Path(__file__).resolve().parent
limit=float(sys.argv[1]);args=sys.argv[2:]
p=subprocess.Popen([sys.executable,str(root/'check_contribution_assessed_review.py'),*args],stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=flags)
peak=0
try:
 while p.poll() is None:
  try:peak=max(peak,child_memory(p.pid))
  except (OSError,RuntimeError):
   if p.poll() is None:raise
  if peak>256*1024**2 or child_memory(os.getpid())>128*1024**2:raise RuntimeError('audit_rss_limit')
  if time.time()>=limit:raise RuntimeError('audit_deadline')
  time.sleep(.02)
 out,err=p.communicate(timeout=2)
 if p.returncode or len(out)>65536 or len(err)>65536:raise RuntimeError('independent_audit_failed')
 result=json.loads(out.decode('utf-8'));result['peak_python_rss']=peak
 print(json.dumps(result))
finally:
 if p.poll() is None:p.kill();p.wait(timeout=5)
