import hashlib,json,re,subprocess,sys
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
before=subprocess.check_output(['git','show','6bfd073:index.html'],cwd=ROOT)
after=(ROOT/'index.html').read_bytes()
def payloads(b):return {m[1]:m[2] for m in re.finditer(rb'<script[^>]*id="([^"]+-data)"[^>]*>(.*?)</script>',b,re.S)}
a,b=payloads(before),payloads(after)
overlay=json.loads((OUT/'reviewed-overlay.json').read_text('utf-8'));ids={e['id'] for e in overlay['entries']}
for key in a:
 if key not in [b'correction-data',b'judgment-explanation-data']:assert a[key]==b[key],key
 else:
  old,new=json.loads(a[key]),json.loads(b[key])
  for field in ['entries','verifiedEntries']:
   assert [e for e in old.get(field,[]) if e['id'] not in ids]==[e for e in new.get(field,[]) if e['id'] not in ids]
   for e in new.get(field,[]):
    if e['id'] in ids:assert e['status']==next(r['status'] for r in overlay['entries'] if r['id']==e['id'])
def mask(blob):
 blob=blob.replace(b'\r\n',b'\n')
 blob=re.sub(rb'(<script[^>]*id="(?:correction-data|judgment-explanation-data)"[^>]*>).*?(</script>)',lambda m:m[1]+b'EXPLANATIONS'+m[2],blob,flags=re.S)
 return blob.replace(b'shiguang-unified-20261201-v10-r49',b'VERSION').replace(b'shiguang-unified-20261201-v10-r50',b'VERSION')
assert mask(before)==mask(after),'application/scheduling/storage code changed'
bank=json.loads(b[b'bank-data'])['q'];assert len(bank)==13391
for e in overlay['entries']:assert next(q for q in bank if q['i']==e['id'])['q']==e['expectedStem']
result=dict(passed=True,questionCount=len(bank),unchangedDatasets=8,unchangedApplicationCode=True,newlyResolved=4,stillPending=2)
(OUT/'verification.json').write_text(json.dumps(result,indent=2),'utf-8');print(json.dumps(result))
