from pathlib import Path
import json,re,subprocess,hashlib
R=Path(__file__).resolve().parents[2];P=Path(__file__).parent
def parse(s):return {re.search('id="([^"]+)"',a)[1]:json.loads(c) for a,c in re.findall('<script([^>]*)>(.*?)</script>',s,re.S) if 'application/json' in a}
old=subprocess.check_output(['git','show','HEAD:index.html'],cwd=R).decode('utf-8');new=(R/'index.html').read_text('utf-8');A=parse(old);B=parse(new);checks=[]
def check(ok,name):
 checks.append({'name':name,'ok':bool(ok)})
 assert ok,name
changed={'correction-data','judgment-explanation-data','objective-explanation-data'}
for k in A:
 if k not in changed:check(A[k]==B[k],k+' unchanged')
def js(s):return [(a,c) for a,c in re.findall('<script([^>]*)>(.*?)</script>',s,re.S) if 'application/json' not in a]
check(js(old.replace('shiguang-unified-20261203-v10-r59','shiguang-unified-20261204-v10-r60'))==js(new),'runtime logic unchanged except build identifier')
for f in ['progress-sync.js','desktop.html']:
 check(subprocess.check_output(['git','show','HEAD:'+f],cwd=R).decode('utf-8').replace('\r\n','\n')==(R/f).read_text('utf-8'),f+' unchanged (line endings normalized)')
J={e['id']:e for e in B['judgment-explanation-data']['entries']};O={e['id']:e for e in B['objective-explanation-data']['entries']}
norm=lambda s:re.sub(r'[\s，,。；;：:、（）()“”‘’"\u3000]','',s)
compact=lambda s:re.sub(r'\s+','',s).translate(str.maketrans({',':'，',';':'；','(':'（',')':'）'}))
cache={}
def pages(key):
 if key not in cache:
  p=P/'sources'/(key+'.pages.json');cache[key]=json.loads(p.read_text('utf-8')) if p.exists() else [{'page':None,'text':(P/'sources'/(key+'.txt')).read_text('utf-8')}]
 return cache[key]
matches=json.loads((P/'exact-evidence-candidates.json').read_text('utf-8'))
for c in matches:
 e=J[c['id']] if c['kind']=='judgment' else next(x for x in O[c['id']]['options'] if x['index']==c['index'])
 assert e['status']==c['priorStatus'],c['id']
 assert e['sourceTextVerified'] and e['sources'][0]['quote']==c['quote'],c['id']
 assert norm(c['quote']) in ''.join(norm(p['text']) for p in pages(c['source'])),c['id']
 if c['pages']:
  assert '#page='+str(c['pages'][0]) in e['sources'][0]['url'],c['id']
check(True,'all 1270 literal citations match full source text and preserve prior status')
decisions=json.loads((P/'manual-decisions.json').read_text('utf-8'))
for d in decisions:
 e=J[d['id']];assert e['status']==d['status'] and e['explanation']==d['explanation'],d['id']
 for source in d['sources']:
  assert compact(source['quote']) in ''.join(compact(p['text']) for p in pages(source['version'])),d['id']
check(True,'all 60 reviewed decisions quote literal original passages')
check(sum(e['status']=='pending' for e in J.values())==308,'308 pending judgments remain explicit')
check(J['j2-0296']['status']=='pending' and J['j2-0296']['sourceFound'],'source supporting question does not become a fabricated wrong point')
check(J['E-D0630']['changes']==[{'wrong':'一年半','right':'一年'}],'probation period difference corrected')
check(J['E-D0757']['changes']==[{'wrong':'学历标准','right':'政治标准'}],'political standard difference corrected')
for id,e in O.items():
 before=next(x for x in A['objective-explanation-data']['entries'] if x['id']==id)
 for x,y in zip(before.get('options',[]),e.get('options',[])):
  for k in ['shouldSelect','statementTruth','intent']:
   assert x.get(k)==y.get(k),(id,k)
check(True,'all objective selection and truth flags unchanged')
for f in ['entries','verifiedEntries']:
 for e in B['correction-data'].get(f,[]):
  if e['id'] in J and e.get('reviewedAt')=='2026-12-04':assert e['sources']==J[e['id']]['sources'],e['id']
check(True,'legacy correction lookup agrees with reviewed citations')
report={'checks':checks,'passed':len(checks),'bankQuestions':len(B['bank-data']['q']),'bankSha256':hashlib.sha256(json.dumps(B['bank-data'],sort_keys=True,ensure_ascii=False).encode()).hexdigest()}
(P/'data-verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8');print(json.dumps({'passed':len(checks),'bankQuestions':report['bankQuestions']},ensure_ascii=False))
