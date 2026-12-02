import hashlib,json,re,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
old=subprocess.check_output(['git','show','bc53b3f:index.html'],cwd=ROOT).decode('utf-8')
new=(ROOT/'index.html').read_text('utf-8')
pattern=r'(<script[^>]*id="([^"]+)"[^>]*>)(.*?)(</script>)'
def datasets(s):return {m[2]:m[3] for m in re.finditer(pattern,s,re.S)}
a,b=datasets(old),datasets(new);changed=[]
for key in a:
 if a[key]!=b[key]:changed.append(key)
assert sorted(changed)==['correction-data','judgment-explanation-data']
for key in changed:
 x,y=json.loads(a[key]),json.loads(b[key]);xx={e['id']:e for e in x['entries']};yy={e['id']:e for e in y['entries']}
 assert list(xx)==list(yy)
 assert [i for i in xx if xx[i]!=yy[i]]==['U-W-J0304']
 e=yy['U-W-J0304'];assert e['status']=='pending' and e['sourceFound'] and not e.get('correctedText')
 assert e['sources'][0]['url'].endswith('#page=16') and '第18条' in e['sources'][0]['locator']
 assert 'search' not in e
 if key=='judgment-explanation-data':assert sum(v['status'] in ('pending','conflict') for v in yy.values())==331
def mask(s):
 for key in changed:s=re.sub(r'(<script[^>]*id="'+key+r'"[^>]*>).*?(</script>)',r'\1__OVERLAY__\2',s,flags=re.S)
 return s.replace('shiguang-unified-20261202-v10-r53','shiguang-unified-20261202-v10-r52').replace('e.sourceFound?"已找到规章原文 · 标错依据待核对":','')
assert mask(old)==mask(new)
swold=subprocess.check_output(['git','show','bc53b3f:sw.js'],cwd=ROOT).decode('utf-8')
assert (ROOT/'sw.js').read_text('utf-8').replace('v10-r53','v10-r52')==swold
proof=json.loads((OUT/'evidence.json').read_text('utf-8'))
assert hashlib.sha256((ROOT/'audit/pending-source-review-20261202/statistics-2020.pdf').read_bytes()).hexdigest()==proof['source']['sha256']
pages=json.loads((ROOT/'audit/pending-source-review-20261202/statistics-2020.pages.json').read_text('utf-8'))
norm=lambda s:re.sub(r'\s','',s)
assert norm('进行整修及机务段自定（报铁路局集团公司备案）的加装改造项目的机车，自实际开始时起至完成交出时止。') in norm(pages[15])
assert '第十八条' in pages[11] and '第十九条' in pages[16]
result={'passed':True,'targetOnly':True,'unchangedDatasets':8,'unresolved':331,'storageAndSchedulingUnchanged':True,'sourcePdfHashVerified':True}
(OUT/'verification.json').write_text(json.dumps(result,indent=2),'utf-8');print(json.dumps(result))
