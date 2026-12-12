"""Author-run, pinned Firestore pilot. Default operation uses only a local copy."""
import argparse
import copy
import hashlib
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

import audit_values_stages as audit
from vectorizer.run import format_for_firestore

BASE = Path('A:/BackUp/isr-mvp')
REPORT = BASE/'values-independent-review-113/firestore-compare-20261212T183505Z.json'
PIN = '261d99c5ee4d6ddf2f08364b301f935f157062b303c0993d0dbe5ecf22bbdab1'
PROJECT = 'project-a3d59130-5adf-4677-9e2'
FIELD = 'values_taxonomy'


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False)


def load_pilot(batch='pilot25'):
    raw = REPORT.read_bytes()
    require(hashlib.sha256(raw).hexdigest() == PIN, 'comparison changed')
    report = audit.parse(raw.decode())
    uids = report['proposed_pilot']
    require(report['project'] == PROJECT and len(set(uids)) == len(uids) == 25, 'scope')
    if batch == 'remaining28':
        uids = sorted(set(report['profiles']).difference(uids), key=int)
        require(len(uids) == 28, 'remaining scope')
    desired, original, descriptions = {}, {}, {}
    for uid in uids:
        row = report['profiles'][uid]
        require(row['state'] == 'fill_missing' and row['missing'] == [FIELD] and not row['conflicts'], 'scope')
        data = (BASE/'values-regeneration'/f'{uid}-step2-independent.json').read_bytes()
        require(hashlib.sha256(data).hexdigest() == row['source_sha256'], 'candidate drift')
        vector = audit.parse(data.decode())
        require(str(vector['meta']['uid']) == uid, 'identity')
        original[uid] = row['update_time']
        desired[uid] = format_for_firestore(vector)
    for file in Path('C:/isr-mvp/db/values').glob('values*.json'):
        for row in audit.parse(file.read_text(encoding='utf-8-sig')):
            uid = str(row['uid'])
            if uid in desired and audit.sha1(row.get('values_description')) == desired[uid]['meta']['hash']:
                descriptions[uid] = row['values_description']
    require(descriptions.keys() == desired.keys(), 'missing bound description')
    return desired, original, descriptions


class Firestore:
    def __init__(self, client):
        self.client = client

    def read(self, uids):
        refs = [self.client.collection('users').document(uid) for uid in uids]
        snapshots = self.client.get_all(refs, field_paths=['uid','values_description',FIELD], retry=None, timeout=60)
        return {s.id:(s.to_dict(), s.update_time) for s in snapshots if s.exists}

    def commit(self, updates):
        batch = self.client.batch()
        for uid, (value, stamp) in updates.items():
            ref = self.client.collection('users').document(uid)
            batch.update(ref, {FIELD:value}, option=self.client.write_option(last_update_time=stamp))
        results = batch.commit(retry=None, timeout=60)
        require(len(results) == len(updates), 'uncertain commit')
        return {uid:r.update_time.isoformat() for uid,r in zip(updates,results)}


def execute(mode, store, journal, data, delete=None):
    desired, original, descriptions = data
    journal.execute('create table if not exists events (event text primary key, receipt text)')
    def record(event, receipt=None):
        journal.execute('insert into events values (?,?)',(event,canonical(receipt)))
        journal.commit()
    events = dict(journal.execute('select event,receipt from events'))
    snapshots = store.read(desired)
    require(snapshots.keys() == desired.keys(), 'missing existing user')
    updates = {}
    present = set()
    for uid,(doc,stamp) in snapshots.items():
        timestamp = stamp if isinstance(stamp,str) else stamp.isoformat()
        require(('uid' not in doc or str(doc['uid']) == uid) and doc.get('values_description') == descriptions[uid],
                'profile changed: '+uid)
        if FIELD in doc:
            require(canonical(doc[FIELD]) == canonical(desired[uid]), 'taxonomy conflict: '+uid)
            present.add(uid)
        elif mode == 'apply':
            require(timestamp == original[uid], 'profile timestamp changed: '+uid)
        updates[uid] = (desired[uid],stamp)
    if mode == 'verify':
        require(present == desired.keys(), 'verification incomplete')
        return f'Verified {len(desired)} profiles'
    if mode == 'rollback':
        if not present and 'rollback_intent' in events:
            return f'Verified rollback of {len(desired)} fields'
        require('acknowledged' in events and present == desired.keys(), 'rollback requires acknowledged pilot')
        owned = json.loads(events['acknowledged'])
        for uid,(_,stamp) in snapshots.items():
            require((stamp if isinstance(stamp,str) else stamp.isoformat()) == owned[uid], 'rollback ownership changed')
            updates[uid] = (delete,stamp)
        require('rollback_intent' not in events, 'rollback already attempted')
        record('rollback_intent')
        store.commit(updates)
        after = store.read(desired)
        require(after.keys() == desired.keys() and all(FIELD not in doc for doc,_ in after.values()), 'rollback verification')
        return f'Rolled back and verified {len(desired)} fields'
    if present == desired.keys() and 'intent' in events:
        return 'Verified desired state after prior attempt; zero new writes'
    require(not present and 'intent' not in events, 'existing fields or unresolved prior attempt')
    record('intent')
    stamps = store.commit(updates)
    record('acknowledged', stamps)
    return execute('verify',store,journal,data)


class LocalCopy:
    def __init__(self,data):
        desired,original,descriptions = data
        self.rows = {uid:({'uid':uid,'values_description':descriptions[uid], 'control':'preserve'},original[uid])
                     for uid in desired}
        self.before_commit = None
        self.lose_reply = False
        self.commits = 0

    def read(self,uids):
        return copy.deepcopy({uid:self.rows[uid] for uid in uids})

    def commit(self,updates):
        if self.before_commit:
            self.before_commit()
        require(all(self.rows[u][1] == stamp for u,(_,stamp) in updates.items()), 'precondition failed')
        self.commits += 1
        stamps = {}
        for uid,(value,_) in updates.items():
            doc = self.rows[uid][0]
            if value is None:
                del doc[FIELD]
            else:
                doc[FIELD] = copy.deepcopy(value)
            stamps[uid] = 'commit-'+str(self.commits)
            self.rows[uid] = doc,stamps[uid]
        if self.lose_reply:
            raise TimeoutError()
        return stamps


def rehearse(data):
    with closing(sqlite3.connect(':memory:')) as db:
        store = LocalCopy(data)
        execute('apply',store,db,data)
        execute('apply',store,db,data)
        execute('rollback',store,db,data)
        require(store.commits == 2 and all(doc['control']=='preserve' and FIELD not in doc for doc,_ in store.rows.values()),'round trip')
    with closing(sqlite3.connect(':memory:')) as db:
        store = LocalCopy(data)
        uid = next(iter(store.rows))
        store.before_commit = lambda:store.rows.update({uid:(store.rows[uid][0],'concurrent')})
        try:
            execute('apply',store,db,data)
        except ValueError as e:
            require(str(e)=='precondition failed' and store.commits==0,'race')
        else:
            raise AssertionError('race allowed')
    with closing(sqlite3.connect(':memory:')) as db:
        store = LocalCopy(data)
        store.lose_reply = True
        try:
            execute('apply',store,db,data)
        except TimeoutError:
            pass
        execute('apply',store,db,data)
        require(store.commits==1,'duplicate submission')
    return f'{len(data[0])}-profile local rehearsal passed: apply, verify, restart, rollback, race and lost response'


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=['rehearse','apply','verify','rollback'],nargs='?',default='rehearse')
    parser.add_argument('--batch', choices=['pilot25', 'remaining28'], default='pilot25')
    parser.add_argument('--project')
    parser.add_argument('--i-know-this-is-live',action='store_true')
    args=parser.parse_args()
    data=load_pilot(args.batch)
    if args.mode=='rehearse':
        print(rehearse(data))
        return
    require(args.project==PROJECT and args.i_know_this_is_live and not os.environ.get('FIRESTORE_EMULATOR_HOST'),
            'explicit live project required')
    from google.cloud import firestore
    with closing(sqlite3.connect(REPORT.parent/f'{args.batch}-journal.sqlite')) as journal:
        print(execute(args.mode,Firestore(firestore.Client(project=PROJECT)),journal,data,firestore.DELETE_FIELD))


if __name__=='__main__':
    main()
