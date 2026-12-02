"""Snapshot every unresolved explanation, excluding unrelated scope classification."""
import collections,difflib,json,re,subprocess,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
HTML=(ROOT/'index.html').read_text('utf-8')
DATA={m[1]:json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>',HTML,re.S)}
BANK={q['i']:q for q in DATA['bank-data']['q']}
J={e['id']:e for e in DATA['judgment-explanation-data']['entries']}
C={e['id']:e for e in DATA['correction-data']['entries']}
IDS=sorted({i for i,e in J.items() if e['status'] in ('pending','conflict','bank_contrast')}|{i for i,e in C.items() if e['status'] in ('pending','conflict')})
def norm(s):
 s=re.sub(r'^\s*[（(].*?[）)]\s*','',s)
 return re.sub(r'[^\w]','',unicodedata.normalize('NFKC',s))
def grams(s):return {s[i:i+3] for i in range(len(s)-2)}
def run():
 corpus=[]
 for q in BANK.values():
  texts=[('stem',q['q'],q.get('a') if q['k']=='j' else None)]
  if q.get('x'):texts.append(('answer-text',q['x'],None))
  if q.get('o'):
   for i,v in enumerate(q['o']):texts.append(('correct-option' if (i==q['a'] if q['k']=='c' else i in q['a']) else 'other-option',v,None))
   if q['k']=='c' and isinstance(q['a'],int):texts.append(('stem-and-answer',q['q']+' '+q['o'][q['a']],None))
  if q.get('y') and len(q['y'])>1:texts.append(('old-correction',q['y'][1],None))
  if J.get(q['i'],{}).get('correctedText'):texts.append(('explanation-correction',J[q['i']]['correctedText'],None))
  for role,t,a in texts:
   n=norm(t)
   if len(n)>6:corpus.append({'id':q['i'],'role':role,'text':t,'answer':a,'norm':n,'grams':grams(n)})
 inverted=collections.defaultdict(set)
 for i,c in enumerate(corpus):
  for g in c['grams']:inverted[g].add(i)
 sources=json.loads((ROOT/'audit/pending-source-review-20261202/source-articles.json').read_text('utf-8'))
 for s in sources:s['_g']=grams(norm(s['text']))
 rows=[]
 for id in IDS:
  q=BANK[id];n=norm(q['q']);g=grams(n);scores=collections.Counter()
  for t in g:
   for index in inverted.get(t,[]):scores[index]+=1
  candidates=[];seen=set()
  for index,hits in scores.most_common(70):
   c=corpus[index]
   if c['id']==id or (c['id'],c['role']) in seen:continue
   seen.add((c['id'],c['role']));coverage=hits/max(1,len(g));similarity=difflib.SequenceMatcher(None,n,c['norm'],autojunk=False).ratio()
   candidates.append({k:c[k] for k in ['id','role','text','answer']}|{'coverage':round(coverage,3),'similarity':round(similarity,3)})
  candidates.sort(key=lambda c:(c['coverage']+c['similarity'])/2,reverse=True)
  primary=sorted(sources,key=lambda s:len(g&s['_g'])/max(1,len(g)),reverse=True)[:3]
  rule=re.search(r'《([^》]+)》',q['q'])
  rows.append({'id':id,'q':q,'judgment':J.get(id),'correction':C.get(id),'rule':rule[1] if rule else q['b'],
    'bankMatches':candidates[:6],'primaryMatches':[{k:v for k,v in s.items() if k!='_g'}|{'coverage':round(len(g&s['_g'])/max(1,len(g)),3)} for s in primary]})
 (OUT/'inventory.json').write_text(json.dumps({'baseline':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'n':len(rows),'rows':rows},ensure_ascii=False,indent=2),'utf-8')
 print(json.dumps({'n':len(rows),'bankQuestions':len(BANK),'retrievalTexts':len(corpus),'primaryArticles':len(sources),'rules':dict(collections.Counter(r['rule'] for r in rows))},ensure_ascii=False))
if __name__=='__main__':run()
