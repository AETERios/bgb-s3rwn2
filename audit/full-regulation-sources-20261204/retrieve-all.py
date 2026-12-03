from pathlib import Path
import json,re,collections,math
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
def norm(t):return re.sub(r'[^\u4e00-\u9fffA-Za-z0-9%‰]','',str(t)).lower()
def grams(t):return set(t[i:i+3] for i in range(len(t)-2))
raw=(ROOT/'index.html').read_text('utf-8');D={re.search('id="([^"]+)"',a)[1]:json.loads(c) for a,c in re.findall('<script([^>]*)>(.*?)</script>',raw,re.S) if 'application/json' in a};Q={q['i']:q for q in D['bank-data']['q']}
sources=[]
for f in ['source-manifest.json','official-manifest.json','supplement-manifest.json']:
 sources.extend(e for e in json.loads((OUT/f).read_text('utf-8')) if e.get('textChars',0)>800 and not e['key'].startswith('beijing'))
chunks=[]
for e in sources:
 p=OUT/'sources'/(e['key']+'.pages.json');pages=json.loads(p.read_text('utf-8')) if p.exists() else [{'page':None,'text':(OUT/'sources'/(e['key']+'.txt')).read_text('utf-8')}]
 for page in pages:
  # Overlap within each real PDF page. Cross-page continuation is attached separately during review.
  t=re.sub(r'\s+','',page['text'])
  for start in range(0,len(t),280):
   z=t[start:start+650]
   if len(z)<20:continue
   chunks.append(dict(source=e['key'],page=page['page'],text=z,norm=norm(z)))
inv=collections.defaultdict(set)
for i,c in enumerate(chunks):
 for g in grams(c['norm']):inv[g].add(i)
pending=[e for e in D['judgment-explanation-data']['entries'] if e.get('status')=='pending'];results=[]
for e in pending:
 q=Q[e['id']];n=norm(re.sub(r'[（(]?《[^》]+》[^）)]*[）)]','',q['q']));gs=grams(n);scores=collections.Counter()
 for g in gs:
  weight=math.log(1+len(chunks)/(1+len(inv.get(g,[]))))
  for i in inv.get(g,[]):scores[i]+=weight
 total=sum(math.log(1+len(chunks)/(1+len(inv.get(g,[])))) for g in gs) or 1
 best=[dict(**{k:v for k,v in chunks[i].items() if k!='norm'},score=round(v/total,4)) for i,v in scores.most_common(3)]
 results.append(dict(id=e['id'],question=q['q'],answer=q['a'],matches=best))
(OUT/'pending-retrieval.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps(dict(sources=len(sources),chunks=len(chunks),pending=len(results),topMatchAtLeast08=sum(bool(x['matches']) and x['matches'][0]['score']>=.8 for x in results))))
