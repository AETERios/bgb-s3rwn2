"""Validate original-data preservation, every option's provenance and exact contrasts."""
import collections, json, re, subprocess, tempfile
from pathlib import Path
import build_evidence as b

root=b.ROOT
html=(root/'index.html').read_text('utf-8')
baseline=subprocess.run(['git','show','de67f793a77293d4f8acc1e3780ac15fcac4f6b6:index.html'],cwd=root,capture_output=True,check=True).stdout.decode('utf-8')
checks=[]
for name in ['bank-data','scope-data','correction-data','seed-data','derived-context-data','semantic-cloze-data','memory-aid-data','jidiao-merged-data']:
 assert b.dataset(html,name)==b.dataset(baseline,name),name
checks.append('Eight protected datasets, including every original question/option/answer, unchanged')
qm={q['i']:q for q in b.dataset(html,'bank-data')['q']}
ledger=json.loads((b.HERE/'option-ledger.json').read_text('utf-8'))['options']
rows={(r['questionId'],r['optionIndex']):r for r in ledger}
expected={(q['i'],i) for q in qm.values() if b.original(q) and q['k'] in ['c','m'] for i in range(len(q['o']))}
assert len(rows)==len(ledger)==19011 and set(rows)==expected
for r in ledger:
 q=qm[r['questionId']];assert q['o'][r['optionIndex']]==r['optionText']
 ans=q['a'] if isinstance(q['a'],list) else [q['a']]
 valid=bool(ans) and all(isinstance(i,int) and 0<=i<len(q['o']) for i in ans)
 assert r['shouldSelect']==(r['optionIndex'] in ans if valid else None)
 if r['rule']=='negative_statement_answer':assert r['statementTruth'] is (not r['shouldSelect'])
 if r['rule']=='positive_statement_answer':assert r['statementTruth'] is r['shouldSelect']
 if q['k']=='m':assert r['rule']!='single_blank_answer'
checks.append('All 19,011 original options recorded; negative stems invert truth, multi-choice never forms a single-blank sentence')
obj=b.dataset(html,'objective-explanation-data');oe={e['id']:e for e in obj['entries']}
def expand(src):return obj['sources'][src['ref']] if 'ref' in src else src
for e in obj['entries']:
 assert {o['index'] for o in e['options']}==set(range(len(qm[e['id']]['o'])))
 for o in e['options']:
  for packed in o['sources']:
   src=expand(packed)
   if src.get('kind')!='bank_option':continue
   q=qm[src['questionId']];i=src['optionIndex'];assert b.original(q)
   assert q['o'][i]==src['optionText'] and q['q']==src['questionStem']
   assert src['answerIndices']==(q['a'] if isinstance(q['a'],list) else [q['a']])
   if src['rule']=='single_blank_answer':
    assert q['k']=='c' and src['statementTruth'] is (i==q['a'])
    holes=list(re.finditer(b.SLOT,q['q']))
    text=re.sub(b.SLOT,lambda _:q['o'][i],q['q']) if holes else q['q'].strip().rstrip('?？')+q['o'][i]+'。'
    assert b.norm(src['quote'])==b.norm(text)
   elif src['rule']=='negative_statement_answer':assert src['statementTruth'] is (i not in src['answerIndices'])
   elif src['rule']=='positive_statement_answer':assert src['statementTruth'] is (i in src['answerIndices'])
checks.append('Every compressed option source resolves to its original stem, option, given answer and valid inference rule')
pairmap=collections.defaultdict(set)
for r in ledger:
 if r['rule']=='single_blank_answer' and r['statementTruth'] is False:
  q=qm[r['questionId']];right=rows[(q['i'],q['a'])]['statement'];pairmap[b.norm(r['statement'])].add(b.norm(right))
for e in b.dataset(baseline,'judgment-explanation-data')['entries']:
 if e['status'] in ['original_correction','existing_verified','verified_web'] and e.get('correctedText'):pairmap[b.norm(qm[e['id']]['q'])].add(b.norm(e['correctedText']))
manual=next(o for o in oe['U-N-S0392']['options'] if o['index']==2)
pairmap[b.norm(qm['U-N-S0392']['o'][2])].add(b.norm(manual['correctedText']))
positivekeys={b.norm(r['statement']) for r in ledger if r['statementTruth'] is True}
for q in qm.values():
 if b.original(q) and q['k']=='j' and q['a']==1:positivekeys.add(b.norm(q['q']))
jud=b.dataset(html,'judgment-explanation-data');je={e['id']:e for e in jud['entries']}
for e in jud['entries']:
 if e['status']=='bank_option_contrast':
  key=b.norm(qm[e['id']]['q']);assert key not in positivekeys
  assert b.norm(e['correctedText']) in pairmap[key]
  assert any(s.get('questionId')!=e['id'] for s in e['sources'])
for e in obj['entries']:
 for o in e['options']:
  if o['status'] in ['bank_option_contrast','answer_reconstruction']:
   row=rows[(e['id'],o['index'])];assert row['statementTruth'] is False
   assert b.norm(o['correctedText']) in pairmap[b.norm(row['statement'])]
   independent=any(expand(s).get('questionId')!=e['id'] for s in o['sources'])
   assert independent==(o['status']=='bank_option_contrast')
checks.append('All new corrections match exact known counterexamples; own-answer reconstructions never claimed independent')
assert [rows[('U-N-S0392',i)]['statementTruth'] for i in range(4)]==[True,True,False,True]
assert [rows[('U-N-S0392',i)]['shouldSelect'] for i in range(4)]==[False,False,True,False]
reported=je['U-W-J0049'];assert '配属' in reported['explanation'] and '支配' in reported['explanation']
assert {'U-X-S0624','U-N-J0136'}<=set(s['questionId'] for s in reported['sources'])
assert 'search' not in reported and reported['status']=='bank_option_contrast'
checks.append('Both reported examples resolved with polarity, original sources and no stale pending warning')
assert b.norm('1.5%')!=b.norm('15%') and b.norm('≤10')!=b.norm('≥10') and b.norm('17:30')!=b.norm('1730')
assert b.intent({'q':'信号机发生错误显示时应如何处置？'})=='answer_in_context'
assert b.intent({'q':'守株待兔的错误在于：（）。'})=='answer_in_context'
checks.append('Numeric signs/decimals/times and content words cannot create false matches or negative-stem classification')
node='C:/Users/eilot/.workbuddy/binaries/node/versions/22.22.2-3/node.exe'
with tempfile.TemporaryDirectory() as tmp:
 scripts=[m[2] for m in re.finditer(r'<script\b([^>]*)>(.*?)</script>',html,re.S) if 'application/json' not in m[1] and 'src=' not in m[1]]
 for i,script in enumerate(scripts):
  p=Path(tmp)/f'script-{i}.js';p.write_text(script,'utf-8')
  subprocess.run([node,'--check',str(p)],capture_output=True,check=True)
 subprocess.run([node,'--check',str(root/'sw.js')],capture_output=True,check=True)
checks.append('All inline executable scripts and service worker pass node --check')
result={'version':'shiguang-unified-20261129-v10-r30','passed':len(checks),'checks':checks,'indexBytes':(root/'index.html').stat().st_size}
(b.HERE/'data-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n','utf-8')
print(json.dumps({'passed':len(checks),'options':len(rows),'indexBytes':result['indexBytes']}))
