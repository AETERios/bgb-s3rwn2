from pathlib import Path
import json,re,subprocess,tempfile,collections
HERE=Path(__file__).parent; ROOT=HERE.parents[1]
html=(ROOT/'index.html').read_text(encoding='utf-8')
base=subprocess.check_output(['git','show','6368c0d:index.html'],cwd=ROOT).decode('utf-8')
def datasets(s):
 return {m[0]:json.loads(m[1]) for m in re.findall(r'<script[^>]*id="([^"]+-data)"[^>]*>(.*?)</script>',s,re.S)}
a,b=datasets(html),datasets(base);checks=[]
assert len(a)==len(b)==10
for k in a:
 if k not in ['judgment-explanation-data','objective-explanation-data']: assert a[k]==b[k],k
checks.append('All eight original datasets unchanged, including every question, option, answer and correction')
qs=a['bank-data']['q'];qm={q['i']:q for q in qs};assert len(qs)==len(qm)==13391
je=a['judgment-explanation-data']['entries']; jm={e['id']:e for e in je}
assert len(je)==len(jm)==1688
obj=a['objective-explanation-data'];oe=obj['entries'];om={e['id']:e for e in oe}
assert len(oe)==len(om)==4842
assert sum(len(e['options']) for e in oe)==19257
for e in oe:
 assert sorted(o['index'] for o in e['options'])==list(range(len(qm[e['id']]['o'])))
 for o in e['options']:
  for s in o.get('sources',[]):
   if 'ref' in s: assert 0<=s['ref']<len(obj['sources'])
checks.append('Every false judgment and every choice option has exactly one audit entry with valid source references')
report=json.loads((HERE/'all-questions.json').read_text(encoding='utf-8'));summary=report['summary']
assert {r['id'] for r in report['questions']}==set(qm)
assert len(report['questions'])==13391
assert summary['judgmentStatuses']==dict(collections.Counter(e['status'] for e in je))
assert summary['optionStatuses']==dict(collections.Counter(o['status'] for e in oe for o in e['options']))
assert summary['newlyResolvedJudgments']==57 and summary['changedOptions']==59
assert summary['judgmentStatuses']['conflict']==38
assert len(report['conflicts'])==16
checks.append('Full question coverage, gap totals, 57 new judgment comparisons and 59 option changes reconcile')
assert qm['sg-0078']['answerPending'] and next(r for r in report['questions'] if r['id']=='sg-0078')['excludedFromPractice']
assert jm['U-N-J0071']['auditReviewed'] and jm['U-N-J0071']['changes']
assert '×2' not in jm['U-W-J0045']['correctedText'] and len(jm['U-W-J0045']['sources'])>=2
assert qm['U-W-M0044']['a']==[0,1,2] and len(om['U-W-M0044']['options'])==4
checks.append('Known incomplete source remains quarantined; reviewed comparisons and prior formula/bridge fixes retained')
ledger=json.loads((HERE/'option-ledger.json').read_text(encoding='utf-8'))['options']
ls=[o for o in ledger if o['questionId']=='U-N-S0392']; assert len(ls)==4
assert [o['statementTruth'] for o in ls]==[True,True,False,True]
checks.append('Negative-choice answer polarity recorded correctly for every option in the reported example')
from build_evidence import META,norm
assert not META.search('45t及以上吨位的铁路救援起重机')
assert not META.search('标记载重90t及以上的重车')
assert META.search('以上都正确')
assert norm('1.5')!=norm('15') and norm('≥')!=norm('≤')
checks.append('Numeric thresholds are not mistaken for all-of-the-above; numeric differences remain distinct')
node=Path('C:/Users/eilot/.workbuddy/binaries/node/versions/22.22.2-3/node.exe')
scripts=re.findall(r'<script([^>]*)>(.*?)</script>',html,re.S)
reporthtml=(HERE/'report.html').read_text(encoding='utf-8')
with tempfile.TemporaryDirectory() as tmp:
 for i,(attr,js) in enumerate(scripts+re.findall(r'<script([^>]*)>(.*?)</script>',reporthtml,re.S)):
  if 'application/json' in attr or not js.strip():continue
  f=Path(tmp)/f'{i}.js';f.write_text(js,encoding='utf-8');subprocess.run([node,'--check',str(f)],check=True,capture_output=True)
assert 'localStorage' not in reporthtml and 'serviceWorker' not in reporthtml
checks.append('Application and read-only report JavaScript pass syntax checks; report never touches learning storage')
result={'version':'shiguang-unified-20261129-v10-r36','passed':len(checks),'checks':checks}
(HERE/'data-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'passed':len(checks)}))
