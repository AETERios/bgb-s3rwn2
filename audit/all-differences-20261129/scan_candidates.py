from pathlib import Path
import sys,re,json,collections,math,difflib,subprocess
HERE=Path(__file__).parent
sys.path.insert(0,str(HERE))
from build_evidence import dataset,norm,original,CITATION,encode
ROOT=HERE.parents[1]
s=(ROOT/'index.html').read_text('utf-8');qs=dataset(s,'bank-data')['q'];qm={q['i']:q for q in qs};baseline=subprocess.run(['git','show','6368c0d:index.html'],cwd=ROOT,capture_output=True,check=True).stdout.decode('utf-8');je=dataset(baseline,'judgment-explanation-data')['entries']
facts={}
def add(text,q,rule,index=None):
 n=norm(text)
 if len(n)<10:return
 key=(n,q['i'],index)
 facts[key]={'text':text,'norm':n,'id':q['i'],'rule':rule}
 if index is not None:facts[key]['optionIndex']=index
for q in qs:
 if not original(q):continue
 if q['k']=='f' and q.get('x'):
  add(q['x'],q,'original_text')
  for part in re.split(r'(?<=[。；\n])',q['x']):add(part.strip(),q,'original_clause')
 elif q['k']=='j' and q['a']==1:add(q['q'],q,'judgment_answer')
for r in json.loads((HERE/'option-ledger.json').read_text('utf-8'))['options']:
 if r.get('statementTruth') is True:add(r['statement'],qm[r['questionId']],r['rule'],r['optionIndex'])
fs=list(facts.values());inv=collections.defaultdict(set)
for i,f in enumerate(fs):
 for gram in {f['norm'][j:j+3] for j in range(len(f['norm'])-2)}:inv[gram].add(i)
def candidates(text,exclude):
 n=norm(text);hit=collections.Counter()
 for gram in {n[j:j+3] for j in range(len(n)-2)}:
  for i in inv.get(gram,()):hit[i]+=1
 out=[];refs=set(re.findall(CITATION,text))
 for i,v in hit.most_common(70):
  f=fs[i]
  if f['id']==exclude:continue
  other=set(re.findall(CITATION,qm[f['id']]['q']+f['text']))
  if refs and other and not refs.intersection(other):continue
  if min(len(n),len(f['norm']))/max(len(n),len(f['norm']))<0.52:continue
  ratio=difflib.SequenceMatcher(None,n,f['norm'],autojunk=False).ratio()
  if ratio>=0.6:out.append({**{k:v for k,v in f.items() if k!='norm'},'similarity':round(ratio,4)})
 return sorted(out,key=lambda x:x['similarity'],reverse=True)[:6]
rows=[]
for e in je:
 if e['status'] not in ['pending','conflict','bank_contrast']:continue
 q=qm[e['id']]
 rows.append({'id':q['i'],'status':e['status'],'generated':not original(q),'text':q['q'],'candidates':candidates(q['q'],q['i'])})
(HERE/'judgment-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'facts':len(fs),'targets':len(rows),'pendingWithCandidate':sum(r['status']=='pending' and bool(r['candidates']) for r in rows),'pendingTopAbove90':sum(r['status']=='pending' and bool(r['candidates']) and r['candidates'][0]['similarity']>=.9 for r in rows)},ensure_ascii=False))
