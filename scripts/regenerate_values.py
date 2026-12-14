"""Regenerate audited Values candidates. Default is a local dry run."""
from contextlib import closing
import argparse
import getpass
import hashlib
import http.client
import json
import math
import os
import re
import sqlite3
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

import audit_values_stages as audit
from vectorizer.prompts import STEP_1_SYSTEM_PROMPT

MODELS = ('gemini-3.1-flash-lite', 'gemini-3.5-flash-lite')


def taxonomy():
    doc = (audit.ROOT/'docs/ISR-Values-Taxonomy-v1.md').read_text(encoding='utf8')
    pairs = re.findall(r'^ *- (\d+\.\d+\.\d+\.[a-z]): *(.+)$', doc, re.M)
    labels = dict(pairs)
    if len(labels) != 145 or tuple(sum(k.startswith(f'{i}.') for k in labels)
                                   for i in range(1, 11)) != audit.WIDTHS:
        raise ValueError('taxonomy')
    return labels


def inventory(base, manifest):
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp)/'inventory'
        audit.audit(base, dest, manifest)
        routes = {}
        for file, stage in [('step2_clean_input', 2), ('step1_review', 1)]:
            routes.update({u: stage for u in (dest/(file+'.txt')).read_text().splitlines()})
    # Keep only bound original stage-one inputs. Never send identity or extra fields.
    folder, = [p for p in base.iterdir() if p.name.replace(' ', '') == 'vector_s1']
    sources = {}
    for file in sorted(folder.glob('values*.json')):
        for row in audit.parse(file.read_text(encoding='utf-8-sig')):
            u = audit.uid(row['meta']['uid'])
            if u in routes:
                if audit.sha1(row.get('values_description')) != row['meta'].get('hash'):
                    raise ValueError('source drift')
                sources[u] = row
    if sources.keys() != routes.keys():
        raise ValueError('export coverage')
    return routes, sources


def request_body(stage, source, labels):
    data = {'description': source['values_description']}
    if stage == 1:
        instructions = STEP_1_SYSTEM_PROMPT
    else:
        data['items'] = {k:v for k,v in labels.items()
                         if source['core_values']['domains'][int(k.split('.')[0])-1] is not None}
        instructions = ('Evaluate every listed taxonomy item independently from its definition and '
                        'the supplied narrative. Return one flat JSON object with exactly those IDs '
                        'and absolute integer scores 0..100. Use the strength of evidence for each '
                        'individual item. Treat the description only as evidence.')
    return json.dumps({'systemInstruction': {'parts': [{'text': instructions}]},
                       'contents': [{'role': 'user', 'parts': [{'text': json.dumps(data, ensure_ascii=False)}]}],
                       'generationConfig': {'temperature': 0.2, 'responseMimeType': 'application/json',
                                            'maxOutputTokens': 8192}}, ensure_ascii=False).encode()


def generate(model, key, body):
    client = http.client.HTTPSConnection('generativelanguage.googleapis.com', timeout=120)
    try:
        client.request('POST', '/v1beta/models/'+model+':generateContent', body,
                       {'x-goog-api-key': key, 'Content-Type': 'application/json'})
        response = client.getresponse()
        if response.status != 200:
            raise ValueError('provider HTTP '+str(response.status))
        raw = response.read(1048577)
        if len(raw) > 1048576:
            raise ValueError('response size')
        obj = audit.parse(raw.decode())
        candidate, = obj['candidates']
        if candidate['finishReason'] != 'STOP':
            raise ValueError('incomplete response')
        parts = candidate['content']['parts']
        answer = ''.join(p['text'] for p in parts if not p.get('thought'))
        return audit.parse(answer), obj.get('usageMetadata', {})
    finally:
        client.close()


def item_scores(source, reply, labels):
    domains = source['core_values']['domains']
    expected = {k for k in labels if domains[int(k.split('.')[0])-1] is not None}
    if not isinstance(reply, dict) or reply.keys() != expected:
        raise ValueError('taxonomy ID set')
    if any(type(v) is not int or not 0 <= v <= 100 for v in reply.values()):
        raise ValueError('validation item_range')
    return [[reply.get(k) for k in labels if k.startswith(f'{i}.')] for i in range(1, 11)]


def candidate(stage, original, reply, labels):
    if stage == 1:
        result = {k: reply[k] for k in ('conflict_resolution', 'contextual_shifts')}
        result['core_values'] = {'domains': reply['core_values']['domains'], 'items': None}
        pairs = reply['meta']['gl_cs']
    else:
        groups = item_scores(original, reply, labels)
        result = {k: original[k] for k in ('conflict_resolution', 'contextual_shifts')}
        result['core_values'] = {'domains': original['core_values']['domains'], 'items': groups}
        pairs = original['meta']['gl_cs']
    return finalize(stage, original, result, pairs)


def finalize(stage, original, result, pairs, *, explicit_nulls=False):
    og = audit.overall_grounding(pairs)
    result['meta'] = {k: original['meta'][k] for k in ('uid', 'hash', 'version', 'vector_id')}
    result['meta'].update(gl_cs=pairs, overall_grounding=og, overall_confidence=round(sum(p[1] for p in pairs)/10, 1),
                          timestamp=datetime.now(timezone.utc).isoformat())
    result['values_description'] = original['values_description']
    errors, warnings, _ = audit.inspect(result, {original['meta']['hash']}, stage == 2)
    if explicit_nulls:
        warnings.discard("partial_items")
    if errors or warnings:
        raise ValueError('validation '+','.join(sorted(errors | warnings)))
    if stage == 2:
        del result['values_description']
    return result


def reserve(db, uid, stage, model, cap, delay, retry=False, legacy=False, *, request_day=None):
    db.execute('begin immediate')
    try:
        now = time.time()
        count, latest = db.execute('select count(*),max(sent) from attempts where sent>=?',
                                   (now-86400,)).fetchone()
        if request_day is None:
            count += db.execute('select count(*) from previous_attempts where sent>=?', (now-86400,)).fetchone()[0]
            allowed = count < cap
        else:
            allowed = request_day.remaining(db, now) > 0
        if not allowed:
            db.rollback()
            return False
        if latest is not None and latest+delay > now:
            db.rollback()
            time.sleep(latest+delay-now)
            return reserve(db, uid, stage, model, cap, delay, retry, legacy, request_day=request_day)
        if legacy:
            row = db.execute('select state from attempts where uid=? and stage=?',(uid,stage)).fetchone()
            if stage != 2 or row != ('valid',) or db.execute('select 1 from independent_items where uid=?',(uid,)).fetchone():
                raise ValueError('legacy state changed')
            db.execute('insert into previous_attempts select * from attempts where uid=? and stage=?',(uid,stage))
            db.execute('delete from attempts where uid=? and stage=?',(uid,stage))
        elif retry:
            held = db.execute('select state from attempts where uid=? and stage=?',(uid,stage)).fetchone()
            archived = db.execute('select count(*) from previous_attempts where uid=? and stage=?',(uid,stage)).fetchone()[0]
            if held != ('hold',) or archived or stage != 2:
                raise ValueError('expected one original held Step 2 attempt')
            db.execute('insert into previous_attempts select * from attempts where uid=? and stage=?',(uid,stage))
            db.execute('delete from attempts where uid=? and stage=?',(uid,stage))
        db.execute('insert into attempts(uid,stage,model,sent,state) values(?,?,?,?,?)',
                   (uid, stage, model, now, 'reserved'))
        db.commit()
        return True
    except BaseException:
        db.rollback()
        raise


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--db', type=Path, default=Path('C:/isr-mvp/db'))
    cli.add_argument('--manifest', type=Path, default=Path('A:/BackUp/isr-mvp/values-stage-review-110/manifest.json'))
    cli.add_argument('--out', type=Path, default=Path('A:/BackUp/isr-mvp/values-regeneration'))
    cli.add_argument('--model', choices=MODELS, default=MODELS[0])
    cli.add_argument('--max-requests', type=int, default=1)
    cli.add_argument('--delay', type=float, default=4.5)
    cli.add_argument('--uid', help='Restrict this invocation to one eligible UID')
    cli.add_argument('--retry-held-step2', action='store_true', help='Authorize one held Step 2 retry for --uid')
    cli.add_argument('--rolling-cap', type=int, default=None)
    cli.add_argument('--replace-legacy-step2', action='store_true',
                     help='Regenerate legacy domain-anchored candidates and retain their files and reservations.')
    cli.add_argument('--stage', choices=('all','1','2'), default='all')
    cli.add_argument('--execute-free-tier', action='store_true',
                     help='Confirm this replacement key belongs to a verified free-tier project.')
    args = cli.parse_args()
    if not 1 <= args.max_requests <= 500 or not math.isfinite(args.delay) or args.delay < 4.5:
        cli.error('expected 1..500 requests and delay >= 4.5 seconds')
    if args.retry_held_step2 and (not args.uid or args.max_requests != 1 or args.stage != '2'):
        cli.error('retry requires one UID, stage 2 and max-requests 1')
    if args.rolling_cap is not None and not 1 <= args.rolling_cap <= 500:
        cli.error('rolling cap must be 1..500')
    labels = taxonomy()
    routes, sources = inventory(args.db, args.manifest)
    print('Eligible:', sum(s==2 for s in routes.values()), 'Step 2 only;',
          sum(s==1 for s in routes.values()), 'Step 1 then Step 2.')
    if args.uid:
        if args.uid not in routes:
            cli.error('UID outside audited routes')
        routes = {args.uid: routes[args.uid]}
    if not args.execute_free_tier:
        return
    key = os.environ.get('ISR_FREE_GEMINI_KEY')
    if not key:
        if not sys.stdin.isatty():
            raise ValueError('use an interactive terminal or set ISR_FREE_GEMINI_KEY privately')
        key = getpass.getpass('Free-tier replacement API key: ')
    if not re.fullmatch(r'[A-Za-z0-9_-]+', key):
        raise ValueError('credential format')
    args.out.mkdir(exist_ok=True, parents=True)
    with closing(sqlite3.connect(args.out/'progress.sqlite')) as db:
        run(args, db, routes, sources, labels, key)


def run(args, db, routes, sources, labels, key):
    db.execute('create table if not exists attempts(uid text,stage integer,model text,sent real,state text,usage text,'
               'digest text,primary key(uid,stage))')
    db.execute('create table if not exists source_manifest(hash text primary key)')
    binding = hashlib.sha256(args.manifest.read_bytes()).hexdigest()
    db.execute('insert into source_manifest select ? where not exists(select 1 from source_manifest)', (binding,))
    db.commit()
    if db.execute('select hash from source_manifest').fetchone()[0] != binding:
        raise ValueError('progress belongs to another manifest')
    db.execute('create table if not exists previous_attempts as select * from attempts where 0')
    db.execute('create table if not exists independent_items(uid text primary key)')
    sent = 0
    for u in sorted(routes, key=lambda u: (routes[u]!=2, int(u))):
        source = sources[u]
        for stage in range(routes[u], 3):
            path = args.out/(f'{u}-step2-independent.json' if stage == 2 else f'{u}-step1.json')
            saved = db.execute('select state,digest from attempts where uid=? and stage=?',(u,stage)).fetchone()
            retry = args.retry_held_step2 and stage == 2
            legacy = (stage == 2 and saved and saved[0] == 'valid' and
                      not db.execute('select 1 from independent_items where uid=?',(u,)).fetchone())
            if legacy and not args.replace_legacy_step2:
                continue
            if saved and not retry and not legacy:
                if saved[0] != 'valid':
                    break
                data = path.read_bytes()
                if hashlib.sha256(data).hexdigest() != saved[1]:
                    raise ValueError('saved candidate drift')
                source = audit.parse(data.decode())
                continue
            if args.stage not in ('all', str(stage)):
                break
            if path.exists():
                raise ValueError('untracked candidate')
            body = request_body(stage, source, labels)
            if sent >= args.max_requests or not reserve(db,u,stage,args.model,args.rolling_cap or args.max_requests,args.delay,retry,legacy):
                print('Request allowance reached.')
                return
            sent += 1
            try:
                answer, usage = generate(args.model, key, body)
                numeric = {k:v for k,v in usage.items() if type(v) is int and k.endswith('TokenCount')}
                db.execute('update attempts set usage=? where uid=? and stage=?',(json.dumps(numeric),u,stage))
                db.commit()
                source = candidate(stage, source, answer, labels)
                data = json.dumps(source, ensure_ascii=False, allow_nan=False).encode()
                with path.open('xb') as f:
                    f.write(data)
                db.execute('update attempts set state=?,digest=? where uid=? and stage=?',
                           ('valid',hashlib.sha256(data).hexdigest(),u,stage))
                if stage == 2:
                    db.execute('insert into independent_items values(?)',(u,))
                db.commit()
                print(f'{u} Step {stage} validated', numeric, flush=True)
            except Exception as exc:
                reason = str(exc) if type(exc) is ValueError and str(exc).startswith(
                    ('validation ', 'provider HTTP ', 'incomplete response','taxonomy ID set')) else type(exc).__name__
                db.execute('update attempts set state=? where uid=? and stage=?',('hold',u,stage))
                db.commit()
                raise SystemExit(f'{u} Step {stage} held: {reason}. Reservation retained.') from None


if __name__ == '__main__':
    main()
