import collections, json, re, subprocess
from scan import ROOT, OUT, norm
from reviewed import ROWS

BASE='980b2aadb44f7520b01c0964bcef4d0b0c4fc320'
before=subprocess.check_output(['git','show',BASE+':index.html'],cwd=ROOT)
after=(ROOT/'index.html').read_bytes()
def payloads(b):return {m[1].decode():m[2] for m in re.finditer(rb'<script[^>]*id="([^"]+-data)"[^>]*>(.*?)</script>',b,re.S)}
a,b=payloads(before),payloads(after)
review=json.loads((OUT/'reviewed-overlay.json').read_text('utf-8'));ids={x['id'] for x in review['entries']}
assert len(ids)==54==len(ROWS)
checks=0
for key in a:
    if key not in ['correction-data','judgment-explanation-data']:
        assert a[key]==b[key],key;checks+=1;continue
    old,new=json.loads(a[key]),json.loads(b[key])
    assert {k:v for k,v in old.items() if k not in ['revision','entries','verifiedEntries']}=={k:v for k,v in new.items() if k not in ['revision','entries','verifiedEntries']}
    for field in ['entries','verifiedEntries']:
        assert [e for e in old.get(field,[]) if e['id'] not in ids]==[e for e in new.get(field,[]) if e['id'] not in ids]
    for row in review['entries']:
        matches=[e for field in ['entries','verifiedEntries'] for e in new.get(field,[]) if e['id']==row['id']]
        assert matches
        for e in matches:
            assert e['status']=='verified_web' and e['correctedText']==row['correctedText']
            assert e['explanation'] and e['sources'][0]['quote'] and '#page='in e['sources'][0]['url']
            assert not any(x in e for x in ['search','auditConflict','partialEvidence'])
            assert e['changes'] and '2026' in e['note']
        checks+=1
def mask(blob):
    blob=blob.replace(b'\r\n',b'\n')
    blob=re.sub(rb'(<script[^>]*id="(?:correction-data|judgment-explanation-data)"[^>]*>).*?(</script>)',lambda m:m[1]+b'EXPLANATIONS'+m[2],blob,flags=re.S)
    return re.sub(rb'shiguang-unified-2026120[12]-v10-r5[12]',b'VERSION',blob)
assert mask(before)==mask(after),'runtime, storage, migration or scheduling code changed'
assert mask(subprocess.check_output(['git','show',BASE+':sw.js'],cwd=ROOT))==mask((ROOT/'sw.js').read_bytes())
checks+=2
bank=json.loads(b['bank-data']);byid={q['i']:q for q in bank['q']}
for row in review['entries']:assert row['expectedStem']==byid[row['id']]['q']
reported=next(x for x in review['entries'] if x['id']=='U-W-J0145')
assert reported['correctedText'].count('救援列车')==2 and '救援机车' not in reported['correctedText']
assert '发布救援列车出动调度命令' in norm(reported['sources'][0]['quote'])
statuses=collections.Counter(e['status'] for e in json.loads(b['judgment-explanation-data'])['entries'])
assert statuses['pending']+statuses['conflict']==331
checks+=3
result=dict(passed=True,checks=checks,resolved=54,pending=statuses['pending'],conflict=statuses['conflict'],unchangedDatasets=8,unmodifiedRuntime=True,baseline=BASE)
(OUT/'verification.json').write_text(json.dumps(result,indent=2),'utf-8');print(json.dumps(result))
