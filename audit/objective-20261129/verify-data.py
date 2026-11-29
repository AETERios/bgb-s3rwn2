from pathlib import Path
import re,json,subprocess,unicodedata
ROOT=Path(__file__).resolve().parents[2]
s=(ROOT/'index.html').read_text('utf-8')
def datasets(text):return dict(re.findall(r'<script[^>]*id="([^\"]+-data)"[^>]*>(.*?)</script>',text,re.S))
def norm(s):return re.sub(r'[^\u3400-\u9fffA-Za-z0-9]','',unicodedata.normalize('NFKC',s)).lower()
old=datasets(subprocess.run(['git','show','HEAD:index.html'],cwd=ROOT,capture_output=True,check=True).stdout.decode('utf-8'));ds=datasets(s)
old.pop('objective-explanation-data',None)
assert len(old)==9 and all(ds[k]==v for k,v in old.items()),'Existing dataset changed'
qs={q['i']:q for q in json.loads(ds['bank-data'])['q']};entries=json.loads(ds['objective-explanation-data'])['entries']
assert len(entries)==len({e['id'] for e in entries})
refs=verified=0
for e in entries:
 q=qs[e['id']];assert q['k'] in ['c','m']
 assert len(e['options'])==len({o['index'] for o in e['options']})
 for o in e['options']:
  assert 0<=o['index']<len(q['o'])
  for source in o['sources']:
   sq=qs[source['questionId']];assert sq['k']=='f' and not sq.get('auto') and not sq.get('d')
   assert norm(source['quote']) in norm(sq['x'])
  if o['status']=='verified_bank':
   verified+=1;assert any(norm(o['correctedText']) in norm(qs[source['questionId']]['x']) for source in o['sources'])
  else:
   refs+=1
   assert o['status']=='reference' and 'explanation' not in o
   if o['relation']=='verbatim':assert norm(q['o'][o['index']]) in norm(o['sources'][0]['quote'])
assert qs['U-N-S0392']['a']==2 and verified==3
print(json.dumps({'unchangedDatasets':len(old),'questionsWithReferences':len(entries),'referenceOptions':refs,'manuallyVerifiedOptions':verified,'provenance':'passed'}))
