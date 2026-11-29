from pathlib import Path
import json, re, subprocess

ROOT=Path(__file__).resolve().parents[2]
def blocks(html):
    return dict(re.findall(r'<script id="([^"]+)" type="application/json">(.*?)</script>',html,re.S))
before=blocks(subprocess.check_output(['git','show','48e7106:index.html'],cwd=ROOT).decode())
after=blocks((ROOT/'index.html').read_text(encoding='utf-8'))
assert before.keys()==after.keys()
for name in before:
    if name!='jidiao-merged-data':assert before[name]==after[name],name
old=json.loads(before['jidiao-merged-data']);data=json.loads(after['jidiao-merged-data'])
assert data==json.loads((ROOT/'audit/jidiao-merged-20261126/collection-data.json').read_text(encoding='utf-8'))
sources={s['sourceId']:s for s in data['originals']};groups={g['id']:g for g in data['groups']}
assert len(sources)==len(data['originals'])==3842
assert data['extra']==old['extra']
for source in old['originals']:assert source==sources[source['sourceId']]
for g in old['groups']:
    new=groups[g['id']]
    assert all(new[k]==g[k] for k in ['id','book','article','title'])
    assert new['originals'][:len(g['originals'])]==g['originals']
    for i,p in enumerate(g['passages']):
        assert all(new['passages'][i][k]==v for k,v in p.items() if k!='sources')
        assert set(p['sources'])<=set(new['passages'][i]['sources'])
    changed=[p['text'] for p in new['passages']]!=[p['text'] for p in g['passages']]
    assert bool(new.get('contentVersion'))==changed
bank=json.loads(after['bank-data']);bankids={q['i'] for q in bank['q']}|{q['i'] for q in data['extra']}
assert all(s['practiceId'] in bankids for s in sources.values())
assert data['practiceIds']==list(dict.fromkeys(s['practiceId'] for s in data['originals']))
grouped=[sid for g in data['groups'] for sid in g['originals']]
assert len(grouped)==len(set(grouped))==3842 and set(grouped)==set(sources)
for g in data['groups']:
    for p in g['passages']:assert p['text'] and set(p['sources'])<=set(g['originals'])
assert sum(bool(s.get('note')) for s in sources.values())==14
assert len([s for s in sources.values() if s['sourceId'].startswith('JM-X-')])==3038
print('PASS 3,038 source rows mapped; 804 old originals and all old group IDs preserved')
print('PASS both collection payloads identical; 9 other embedded data blocks unchanged')
print('PASS practice links, group membership, passage provenance and 14 image warnings')
