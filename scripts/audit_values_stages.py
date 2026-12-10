"""Offline Values triage. No database client, model calls or source edits."""
import argparse
import csv
import hashlib
import json
import math
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from vectorizer.values_metadata import overall_grounding
from vectorizer.prompts import STEP_1_SYSTEM_PROMPT

WIDTHS = (18, 17, 8, 18, 6, 6, 21, 18, 6, 27)
PAIRS = [(int(a)-1, int(b)-1) for a, b in re.findall(r'\(D(\d+) vs D(\d+)\)', STEP_1_SYSTEM_PROMPT)]
CONTEXTS = {'work', 'family', 'private', 'crisis'}


def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError('duplicate key')
    return dict(pairs)


def number(s):
    x = float(s)
    if not math.isfinite(x):
        raise ValueError('nonfinite')
    return x


def parse(s):
    return json.loads(s, object_pairs_hook=unique, parse_constant=number, parse_float=number)


def uid(value):
    if type(value) not in (str, int) or not re.fullmatch('[1-9][0-9]{0,9}', str(value)):
        raise ValueError('invalid synthetic ID')
    return str(value)


def scalar(x, low=0, high=100):
    return type(x) in (int, float) and low <= x <= high


def array(xs, n, low=0, high=100):
    return isinstance(xs, list) and len(xs) == n and all(
        x is None or scalar(x, low, high) for x in xs)


def inspect(r, texts, final):
    """Keep failures independent so an early error cannot hide an item defect."""
    errors, warnings = set(), set()
    m = r['meta']
    if m.get('version') != '1.0':
        errors.add('version')
    if not scalar(m.get('overall_confidence')) or not isinstance(m.get('vector_id'), str) or not m['vector_id'].strip():
        errors.add('metadata')
    try:
        datetime.fromisoformat(m['timestamp'].replace('Z', '+00:00'))
    except (KeyError, AttributeError, TypeError, ValueError):
        errors.add('timestamp')
    h = m.get('hash')
    if h not in texts or (not final and h != sha1(r.get('values_description'))):
        errors.add('source')
    try:
        og = overall_grounding(m.get('gl_cs'))
    except ValueError:
        og = None
        errors.add('grounding')
    core = r.get('core_values')
    core = core if isinstance(core, dict) else {}
    ds, cr, shifts = core.get('domains'), r.get('conflict_resolution'), r.get('contextual_shifts')
    if not array(ds, 10):
        errors.add('domains')
    if not array(cr, 36):
        errors.add('conflicts')
    if not isinstance(shifts, dict) or set(shifts) != CONTEXTS or not all(
            array(v, 10, -50, 50) for v in shifts.values()):
        errors.add('shifts')
    if 'domains' not in errors:
        for i, d in enumerate(ds):
            if d is None and 'shifts' not in errors and any(v[i] != 0 for v in shifts.values()):
                errors.add('null_shift')
            if og is not None and (m['gl_cs'][i][0] < 25) != (d is None):
                warnings.add('grounding_threshold')
        if 'conflicts' not in errors and any(
                (ds[a] is None or ds[b] is None) and cr[i] != 50 for i, (a, b) in enumerate(PAIRS)):
            warnings.add('neutral_conflict')
    if final:
        items = core.get('items')
        if not isinstance(items, list) or len(items) != 10:
            errors.add('items')
        elif 'domains' not in errors:
            for i, (d, group, width) in enumerate(zip(ds, items, WIDTHS), 1):
                if d is None and group is None:
                    continue
                if not array(group, width):
                    errors.add(f'items_{i}')
                elif d is None and any(x is not None for x in group):
                    errors.add(f'null_items_{i}')
                elif d is not None:
                    known = [x for x in group if x is not None]
                    if len(known) != width:
                        warnings.add('partial_items')
                    if known and abs(sum(known)/len(known)-d) > 5:
                        warnings.add('item_mean')
                    if og is not None and m['gl_cs'][i-1][1] >= 95 and any(abs(x-d) > 5 for x in known):
                        warnings.add('high_confidence_spread')
    return errors, warnings, og


def sha1(t):
    return hashlib.sha1(t.encode()).hexdigest() if isinstance(t, str) and t.strip() else None


def inherited(r):
    return ((r.get('core_values') or {}).get('domains'), r.get('conflict_resolution'),
            r.get('contextual_shifts'), r['meta'].get('gl_cs'), r['meta'].get('hash'))


def dump(path, data):
    path.write_text(json.dumps(data, indent=2, sort_keys=True)+'\n', encoding='utf8')


def classify(stage, final, exported, duplicate, syntax, changed, warnings):
    if duplicate or syntax or 'source' in stage | final or 'version' in stage | final:
        return 'source_review'
    if not exported:
        return 'cache_only_review'
    if stage:
        return 'step1_review'
    if changed or any(not e.startswith(('items', 'null_items')) for e in final):
        return 'inherited_review'
    if final:
        return 'step2_candidate'
    return 'prompt_review' if warnings else 'structural_pass'


def audit(base, out, expected=None):
    if len(PAIRS) != 36:
        raise ValueError('conflict order')
    scope = ROOT/'specs/tasks/Values-optional-metadata-scope.json'
    frozen = parse(scope.read_text())
    deferred = set(frozen['deferred'])
    if len(deferred) != 16:
        raise ValueError('scope')
    dirs = [p for p in base.iterdir() if p.name.replace(' ', '') == 'vector_s1']
    if len(dirs) != 1:
        raise ValueError('ambiguous first stage folder')
    files = {}
    texts, first, last = defaultdict(set), {}, defaultdict(list)
    syntax = set()
    def load(p):
        data = p.read_bytes()
        files[p.relative_to(base).as_posix()] = hashlib.sha256(data).hexdigest()
        raw = data.decode('utf-8-sig')
        try:
            return parse(raw), False
        except json.JSONDecodeError:
            # Forensic view only. Every affected ID is quarantined.
            if p.name != 'vector_121-280.json' or not re.search(r',\s*\]\s*\Z', raw):
                raise
            return parse(re.sub(r',\s*\]\s*\Z', ']', raw)), True

    def records(folder, pattern):
        for p in sorted(folder.glob(pattern)):
            rows, broken = load(p)
            if not isinstance(rows, list):
                raise ValueError('expected export list')
            for r in rows:
                yield r, p.name, broken

    backup, _ = load(base/'vectorized_backup.json')
    prior, _ = load(base/'values-vector.json')
    if sorted(files.values()) != sorted(frozen['artifact_hashes']):
        raise ValueError('prior artifact drift')
    protected = (set(backup) | {uid(r['meta']['uid']) for r in prior}) - deferred
    binding = json.dumps(sorted(protected), separators=(',', ':')).encode()
    if len(protected) != 224 or hashlib.sha256(binding).hexdigest() != frozen['candidate_uids_sha256']:
        raise ValueError('protected set drift')
    for r, _, _ in records(base/'values', 'values*.json'):
        u = uid(r['uid'])
        if u not in deferred:
            t = sha1(r.get('values_description'))
            if t:
                texts[u].add(t)
    for r, _, _ in records(dirs[0], 'values*.json'):
        u = uid(r['meta']['uid'])
        if u in deferred:
            continue
        if u in first:
            raise ValueError('duplicate first stage')
        first[u] = r
    cache, _ = load(dirs[0]/'.step1_vector_cache.json')
    for u, r in first.items():
        if cache.get(u) != r:
            raise ValueError('first stage cache disagreement')
    for r, name, broken in records(base/'vectors_of_values', 'vector*.json'):
        u = uid(r['meta']['uid'])
        if u in deferred:
            continue
        last[u].append((r, name))
        if broken:
            syntax.add(u)
    if set(last) != set(cache)-deferred or not set(texts) <= set(last):
        raise ValueError('unpaired inventory')
    scope_hash = hashlib.sha256(scope.read_bytes()).hexdigest()
    if expected is not None:
        pins = parse(expected.read_text(encoding='utf8'))
        if files != pins['files'] or pins['scope_sha256'] != scope_hash:
            raise ValueError('source manifest drift')
    out.mkdir(parents=True, exist_ok=False)
    details, grounding, by_source, shortlist = [], [], [], []
    def record(u, name, meta, score):
        old = meta.get('overall_grounding')
        state = ('unresolved' if score is None else 'missing' if old is None else
                 'matching' if scalar(old) and old == score else 'different')
        by_source.append([u, name, score, state])
    counts = Counter()
    def tags(xs):
        return '|'.join(sorted(xs))
    for u in sorted(last, key=int):
        s = cache[u]
        if uid(s['meta']['uid']) != u:
            raise ValueError('cache key')
        e1, w1, g1 = inspect(s, texts[u], False)
        errors, warnings, changed = set(), set(w1), False
        source = 'export' if u in first else 'cache_only'
        record(u, 'step1_'+source, s['meta'], g1)
        derived = set()
        for r, name in last[u]:
            e2, w2, g2 = inspect(r, texts[u], True)
            record(u, name, r['meta'], g2)
            errors.update(e2)
            warnings.update(w2)
            changed |= inherited(s) != inherited(r)
            if g2 is not None:
                derived.add(g2)
        group = classify(e1, errors, u in first, len(last[u]) > 1, u in syntax, changed, warnings)
        if u in protected:
            group = 'protected_prior'
        if group == 'step2_candidate' and not w1:
            shortlist.append(u)
        counts[group] += 1
        details.append([u, group, source, len(last[u]), int(u in syntax), tags(e1),
                        tags(errors), int(changed), tags(warnings), tags(w1)])
        if g1 is not None and derived == {g1} and all(
                r['meta'].get('gl_cs') == s['meta']['gl_cs'] for r, _ in last[u]):
            old = [r['meta'].get('overall_grounding') for r, _ in last[u]]
            state = 'missing' if all(v is None for v in old) else (
                'matching' if all(scalar(v) and v == g1 for v in old) else 'different')
            grounding.append([u, g1, state, group])
        else:
            grounding.append([u, '', 'unresolved', group])
    for name, header, rows in [
            ('triage', 'uid,route,step1_source,final_rows,syntax_hold,step1_errors,final_errors,changed,review_flags,step1_flags', details),
            ('grounding_by_source', 'uid,source,overall_grounding,previous', by_source),
            ('grounding', 'uid,overall_grounding,previous,route', grounding)]:
        with (out/(name+'.csv')).open('x', newline='', encoding='utf8') as f:
            writer = csv.writer(f)
            writer.writerow(header.split(','))
            writer.writerows(rows)
    (out/'step2_clean_input.txt').write_text(''.join(u+'\n' for u in shortlist))
    (out/'step2_check_first.txt').write_text(''.join(
        row[0]+'\n' for row in details if row[1] == 'step2_candidate' and row[-1]))
    for route in counts:
        (out/(route+'.txt')).write_text(''.join(r[0]+'\n' for r in details if r[1] == route))
    dump(out/'manifest.json', dict(files=files, scope_sha256=scope_hash,
                                  routes=counts, grounding=Counter(r[2] for r in grounding)))
    print('clean step1', len(shortlist))
    print(dict(counts), dict(Counter(r[2] for r in grounding)))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('base', type=Path)
    cli.add_argument('out', type=Path)
    cli.add_argument('--expected', type=Path)
    args = cli.parse_args()
    audit(args.base, args.out, args.expected)
