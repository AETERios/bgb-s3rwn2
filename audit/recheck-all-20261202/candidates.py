import json,re,unicodedata,difflib
from pathlib import Path
OUT=Path(__file__).parent;BASE=OUT.parent/'pending-source-review-20261202'
R=json.loads((OUT/'inventory.json').read_text('utf-8'))['rows']
A=json.loads((BASE/'source-articles.json').read_text('utf-8'))
def norm(s):
 s=unicodedata.normalize('NFKC',s)
 s=re.sub(r'^\s*\(?《[^》]+》\s*第\s*\d+\s*条\)?\s*(规定[:：]?)?\s*','',s)
 return re.sub(r'[^\w]','',s)
AN=[(norm(a['text']),a) for a in A]
P=[]
for r in R:
 e=r['judgment'];c=r['correction'] or {};q=r['q']['q']
 options=[('original',q),('corrected',e.get('correctedText','')),('previous',c.get('previousClaim',''))]
 for role,t in options:
  n=norm(t)
  if len(n)<18:continue
  for an,a in AN:
   if n in an:
    changes=[(q[i:j],t[k:l]) for tag,i,j,k,l in difflib.SequenceMatcher(None,norm(q),n,autojunk=False).get_opcodes() if tag!='equal']
    P.append({'id':r['id'],'role':role,'text':t,'source':a['source'],'article':a['article'],'page':a['page'],'changes':changes})
(OUT/'exact-candidates.json').write_text(json.dumps(P,ensure_ascii=False,indent=2),'utf-8')
print('exact literal candidates',len(P),'questions',len({p['id'] for p in P}))
for p in P:print(p['id'],p['role'],p['source'],p['article'],p['text'][:100])
