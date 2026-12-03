from pathlib import Path
import re,json,collections
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
def norm(t):
 return re.sub(r'[\s，,。；;：:、（）()“”‘’"\u3000]','',t)
def body(t):
 t=re.sub(r'^[（(]?\s*《[^》]+》\s*第[\d一二三四五六七八九十百零〇\s]+条\s*[）)]?\s*(规定[:：]?)?','',t)
 return t.strip()
raw=(ROOT/'index.html').read_text('utf-8');D={re.search('id="([^"]+)"',a)[1]:json.loads(c) for a,c in re.findall('<script([^>]*)>(.*?)</script>',raw,re.S) if 'application/json' in a};Q={q['i']:q for q in D['bank-data']['q']}
sources=[]
for f in ['source-manifest.json','official-manifest.json','supplement-manifest.json']:
 sources.extend(e for e in json.loads((OUT/f).read_text('utf-8')) if e.get('textChars',0)>2000 and not e['key'].startswith('beijing'))
corpus={}
for e in sources:
 p=OUT/'sources'/(e['key']+'.pages.json');pages=json.loads(p.read_text('utf-8')) if p.exists() else [{'page':None,'text':(OUT/'sources'/(e['key']+'.txt')).read_text('utf-8')}]
 t='';loc=[]
 for page in pages:
  z=norm(page['text']);t+=z;loc.extend([page['page']]*len(z))
 corpus[e['key']]=(e,t,loc)
aliases=[('高铁技规','tech-high-2014'),('技规','tech-normal-2014'),('铁路技术管理规程','tech-normal-2014'),('机统规','statistics-2020'),('铁路机车统计规则','statistics-2020'),('机运规','operation-2015'),('铁路机车运用管理规则','operation-2015'),('机调规','dispatch-2017'),('铁路机车调度规则','dispatch-2017'),('机车操规','driving-2012'),('铁路机车操作规则','driving-2012'),('事规','accident-rule-2007'),('铁路交通事故调查处理规则','accident-rule-2007'),('党章','charter-2022'),('安全生产法','official-03')]
blocked=['行规','机运细','调补','站细','行补规','高铁调规']
def eligible(q,key):
 names=re.findall(r'《([^》]+)》',q['q'])
 if any(n in blocked for n in names):return False
 expected=next((v for name in names for k,v in aliases if name==k),None)
 if expected:return key==expected
 return True
cache={}
def find(q,t):
 n=norm(body(t))
 if len(n)<28 or '{{' in n or len(n)>2000:return None
 for key,(e,s,loc) in corpus.items():
  if not eligible(q,key):continue
  pos=s.find(n)
  if pos<0:continue
  pg=sorted({p for p in loc[pos:pos+len(n)] if p is not None});return dict(source=key,pages=pg,quote=body(t),matchedChars=len(n),offset=pos)
 return None
out=[]
for e in D['objective-explanation-data']['entries']:
 q=Q[e['id']]
 for o in e.get('options',[]):
  if o.get('status')=='verified_web':continue
  t=o.get('correctedText','');f=find(q,t)
  if f:out.append(dict(id=e['id'],kind='objective',index=o['index'],priorStatus=o.get('status'),**f))
for e in D['judgment-explanation-data']['entries']:
 if e.get('status') in ['verified_web','verified_calculation']:continue
 t=e.get('correctedText','');f=find(Q[e['id']],t)
 if f:out.append(dict(id=e['id'],kind='judgment',priorStatus=e.get('status'),**f))
(OUT/'exact-evidence-candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),'utf-8');print(json.dumps(dict(matches=len(out),questions=len({x['id'] for x in out}),kinds=dict(collections.Counter(x['kind'] for x in out)),sources=dict(collections.Counter(x['source'] for x in out)))))
