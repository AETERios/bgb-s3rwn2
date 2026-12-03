import json,re,collections,unicodedata,difflib,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
raw=(ROOT/'index.html').read_text('utf-8')
D={m[1]:json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"\x00]+)"[^>]*>(.*?)</script>',raw,re.S)}
Q={q['i']:q for q in D['bank-data']['q']}
Q.update({v['practiceId']:dict(v['q'],i=v['practiceId']) for v in D['jidiao-merged-data']['originals']})
A=json.loads((ROOT/'audit/pending-source-review-20261202/source-articles.json').read_text('utf-8'))
def norm(s):
 s=unicodedata.normalize('NFKC',s)
 s=re.sub(r'^\s*[（(].*?[）)]','',s)
 return re.sub(r'[^\w‰△]','',s)
def grams(n):return {n[i:i+3] for i in range(len(n)-2)}
AI=collections.defaultdict(set);AN=[]
for i,a in enumerate(A):
 n=norm(a['text']);AN.append(n)
 for g in grams(n):AI[g].add(i)
# Include correct choice texts and true judgments, rather than only almost-identical true judgments.
BQ=[];BI=collections.defaultdict(set)
for q in Q.values():
 if q.get('d') or q['k'] not in ('j','s','m'):continue
 if q['k']=='j' and q['a']!=1:continue
 ans=q.get('o') or []
 indices=q['a'] if q['k']=='m' else [q['a']]
 text=q['q']+('；正确选项：'+'、'.join(ans[x] for x in indices if isinstance(x,int) and x<len(ans)) if ans else '')
 k=len(BQ);BQ.append((q,text,norm(text)))
 for g in grams(norm(text)):BI[g].add(k)
rows=[]
for e in D['judgment-explanation-data']['entries']:
 if e['status']!='pending':continue
 q=Q.get(e['id']);assert q,e['id']
 n=norm(q['q']);gs=grams(n);hits=collections.Counter(i for g in gs for i in AI[g]);ac=[]
 for i,c in hits.most_common(3):
  a=A[i];coverage=c/max(1,len(gs));m=difflib.SequenceMatcher(None,n,AN[i],autojunk=False)
  best=sum(v.size for v in m.get_matching_blocks())/max(1,len(n))
  ac.append(dict(source=a['source'],article=a['article'],page=a['page'],coverage=round(coverage,3),sequence=round(best,3),exact=n in AN[i]))
 bh=collections.Counter(i for g in gs for i in BI[g]);bc=[]
 for i,c in bh.most_common(4):
  b,t,bn=BQ[i]
  if b['i']==q['i']:continue
  bc.append(dict(id=b['i'],text=t,coverage=round(c/max(1,len(gs)),3)))
 rows.append(dict(id=e['id'],question=q['q'],answer=q['a'],rule=(re.search(r'《([^》]+)》',q['q']) or ['','unknown'])[1],primary=ac,bank=bc))
report=dict(baseline=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),count=len(rows),sourceArticles=len(A),bankQuestions=len(Q),method='citation-stripped character trigrams across full articles; all correct judgments and correct single/multiple choices; candidates require manual evidence review',rows=rows)
(OUT/'retrieval.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps(dict(pending=len(rows),strongPrimary=[dict(id=r['id'],q=r['question'],a=r['primary'][0]) for r in rows if r['primary'] and r['primary'][0]['coverage']>=.78]),ensure_ascii=False))
