import json,re,difflib,collections,unicodedata
from pathlib import Path
O=Path(__file__).parent
R=json.loads((O/'inventory.json').read_text('utf-8'))['rows']
H=(O.parents[1]/'index.html').read_text('utf-8')
B=json.loads(re.search(r'<script[^>]*id="bank-data"[^>]*>(.*?)</script>',H,re.S)[1])['q']
def norm(s):
 s=unicodedata.normalize('NFKC',s)
 return re.sub(r'[^\w△‰]','',s)
def grams(s):return {s[i:i+3] for i in range(len(s)-2)}
T=[(q,norm(q['q'])) for q in B if q['k']=='j' and q['a']==1 and not q.get('d')]
I=collections.defaultdict(set)
for k,(_,t) in enumerate(T):
 for g in grams(t):I[g].add(k)
P=[]
for r in R:
 q=r['q'];n=norm(q['q']);counts=collections.Counter(k for g in grams(n) for k in I[g])
 cand=[]
 for k,c in counts.most_common(12):
  b,t=T[k]
  if min(len(n),len(t))/max(len(n),len(t))<.8:continue
  m=difflib.SequenceMatcher(None,n,t,autojunk=False)
  if m.ratio()<.87:continue
  changes=[{'wrong':n[i:j],'right':t[k:l]} for tag,i,j,k,l in m.get_opcodes() if tag!='equal']
  cand.append({'id':q['i'],'sourceId':b['i'],'sourceText':b['q'],'similarity':round(m.ratio(),4),'changes':changes})
 if cand:P.append(sorted(cand,key=lambda c:-c['similarity'])[0])
(O/'bank-candidates.json').write_text(json.dumps(P,ensure_ascii=False,indent=2),'utf-8')
print('candidates',len(P),'identical conflicts',sum(not p['changes'] for p in P))
