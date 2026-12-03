"""Durable supervisor events and non-renewing wall/monotonic deadlines."""
import json,os,time
from pathlib import Path

class SessionControl:
    def __init__(self,directory,total_seconds,wall=time.time,monotonic=time.monotonic):
        if total_seconds<=0:raise ValueError('session_duration')
        self.directory=Path(directory)
        if not self.directory.is_dir():raise ValueError('session_directory')
        self.wall=wall;self.monotonic=monotonic
        self.start_wall=wall();self.outer_wall=self.start_wall+total_seconds
        self.outer_mono=monotonic()+total_seconds;self.active=None;self.cases={}

    def begin(self,case_id,seconds):
        self.check()
        if case_id in self.cases:
            self.active=case_id;self.check();return self.cases[case_id][0]
        if seconds<=0:raise ValueError('case_duration')
        self.cases[case_id]=(min(self.outer_wall,self.wall()+seconds),min(self.outer_mono,self.monotonic()+seconds))
        self.active=case_id;return self.cases[case_id][0]

    def check(self):
        if self.wall()>=self.outer_wall or self.monotonic()>=self.outer_mono:raise RuntimeError('session_deadline')
        if self.active:
            wall,mono=self.cases[self.active]
            if self.wall_fn()>=wall or self.monotonic()>=mono:raise RuntimeError('case_deadline')

    def wall_fn(self):return self.wall()

    def emit(self,event):
        raw=(json.dumps(event,allow_nan=False,ensure_ascii=False)+'\n').encode('utf-8')
        file=self.directory/'supervisor-events.jsonl'
        if len(raw)>65536 or (file.stat().st_size if file.exists() else 0)+len(raw)>16*1024**2:raise RuntimeError('supervisor_event_limit')
        with file.open('ab') as out:out.write(raw);out.flush();os.fsync(out.fileno())
