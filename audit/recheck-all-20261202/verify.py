"""Validate evidence provenance and exact preservation of unrelated app data/code."""
import collections, hashlib, json, re, subprocess
from decimal import Decimal as D
from pathlib import Path
import review

ROOT=review.ROOT;OUT=review.OUT
old=subprocess.check_output(['git','show',review.SNAP['baseline']+':index.html'],cwd=ROOT).decode('utf-8')
new=(ROOT/'index.html').read_text('utf-8')
pat=r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>'
rawold={m[1]:m[2] for m in re.finditer(pat,old,re.S)}
rawnew={m[1]:m[2] for m in re.finditer(pat,new,re.S)}
data={k:json.loads(v) for k,v in rawnew.items()}
checks=[]
def check(name,ok):
 assert ok,name
 checks.append(name)

check('ten embedded JSON sets preserved',rawold.keys()==rawnew.keys() and len(rawold)==10)
for k,v in rawold.items():
 if k not in ('judgment-explanation-data','correction-data'):check('unchanged JSON bytes: '+k,v==rawnew[k])
J={e['id']:e for e in data['judgment-explanation-data']['entries']}
C={e['id']:e for e in data['correction-data']['entries']}
bank={q['i']:q for q in data['bank-data']['q']}
audit=json.loads((OUT/'review.json').read_text('utf-8'))
check('all 490 unique items have decisions',len(audit['entries'])==490 and {e['id'] for e in audit['entries']}==review.ROWS.keys())
check('all bank stems options answers IDs and metadata unchanged',json.loads(rawold['bank-data'])==data['bank-data'])
for key in ('judgment-explanation-data','correction-data'):
 before={e['id']:e for e in json.loads(rawold[key])['entries']};after={e['id']:e for e in data[key]['entries']}
 check('overlay IDs preserved: '+key,before.keys()==after.keys())
 check('unrelated explanations preserved: '+key,all(v==after[k] for k,v in before.items() if k not in review.ROWS))
for ident,r in review.ROWS.items():
 e=J[ident]
 assert e['reviewedAt']=='2026-12-02',ident
 if e['status']=='pending':assert not e.get('correctedText'),ident+' unresolved full correction'
 if ident in C:
  for k in ('status','explanation','correctedText','sources','sourceFound','partialEvidence','correctionScope'):
   assert C[ident].get(k)==e.get(k),(ident,k,'stale correction overlay')
check('all decisions dated, no full pending claims, correction overlays consistent',True)

# Check quotations against cached full PDF pages, not just a possibly truncated
# article parser, and independently hash the original source PDFs.
pages={}; used=set()
for e in audit['entries']:
 if e['outcome']=='primary_source_verified':
  for s in e['sources']:
   if s.get('sha256'):
    key=next(k for k,m in review.MAN.items() if m['sha256']==s['sha256'])
    if key not in pages:pages[key]=json.loads((review.BASE/(key+'.pages.json')).read_text('utf-8'))
    full=''.join(re.sub(r'^\s*\d+\s*$','',re.sub(r'[—－-]\s*\d+\s*[—－-]','',p),flags=re.M) for p in pages[key])
    assert review.norm(s['quote']) in review.norm(full),(e['id'],'quote not in PDF pages')
    used.add(key)
   else:
    assert s['quote'] in (OUT/'accident-official.txt').read_text('utf-8'),e['id']
for key in used:
 check('PDF hash and quote containment: '+key,hashlib.sha256((review.BASE/(key+'.pdf')).read_bytes()).hexdigest()==review.MAN[key]['sha256'])
check('all 62 primary decisions have edition-specific evidence',sum(e['outcome']=='primary_source_verified' for e in audit['entries'])==62)
for ident in ('j1-1322','j1-1605','j1-1688','j1-1730','U-X-J0239','j2-0312'):
 check('answer contradiction retained: '+ident,J[ident]['status']=='conflict' and not J[ident].get('correctedText'))
for ident in ('U-W-J0008','U-W-J0340','U-W-J0304','U-W-J0082','U-W-J0011','j1-0496','j2-0270','j2-0294','j2-1484'):
 check('insufficient evidence not promoted: '+ident,J[ident]['status']=='pending' and not J[ident].get('correctedText'))
check('r53 complete explanation and comparisons preserved','不能仅凭省略这一括注' in J['U-W-J0304']['explanation'] and J['U-W-J0304'].get('comparisons') and J['U-W-J0304']['sourceFound'])
check('unverified minimum repair guess not reintroduced','不能把本题的“最低”猜改为“最高”' in J['U-W-J0082']['explanation'])
check('positive wording no longer used as a synonym-only proof','措辞变化' in J['U-W-J0340']['explanation'])

computations={
 'dv-0231':(D(275)*2/D('.78'),'705.1'),
 'dv-0239':(D(210)*2*20/600,'14'),
 'dv-0242':(D(67)-5+14,'76'),
 'dv-0245':(D(90)*171/D('56.1'),'274.3'),
 'dv-0264':(D('16.13')/24,'.67'),
 'dv-0270':(D(13)-D('9.3'),'3.7'),
 'dv-0273':(D(45)*D('.8'),'36'),
 'dv-0276':(D(188)*48/D('18.5'),'487.8'),
 'dv-0279':(D(24763)/285065*100,'8.69'),
 'dv-0284':(D(28)*D('.66'),'18.48'),
 'dv-0295':(D(12600)/600*24/12,'42'),
 'dv-0298':((D(10)+D(8)/60)/24*76,'32.09'),
 'dv-0304':(D(26)*D('.46'),'11.96'),
 'dv-0307':(D(42)*D('.5'),'21'),
 'dv-0310':(D(1166520)/D('3393.6'),'343.7'),
 'dv-0313':(D(186)*48/D('16.5'),'541.1'),
 'dv-0316':(D(22763)/283065*100,'8.04'),
 'dv-0321':(D(2)*200*11/550,'8'),
 'dv-0324':(D('.5')*40,'20'),
 'dv-0327':(D(200)*2*15/500,'12'),
 'dv-0330':(D(65)-3+12,'74'),
 'dv-0336':(D(88)*169/D('54.1'),'274.9'),
 'dv-0339':((D(12600)-12000)/12000*100,'5'),
 'dv-0342':(D(12500)/500*24/12,'50'),
 'dv-0345':(D('16.5')/24,'.69'),
 'dv-0348':(D('17.7')/24,'.74'),
}
for ident,(value,rounded) in computations.items():
 expected=D(rounded);places=max(0,-expected.as_tuple().exponent)
 check('independent decimal calculation: '+ident,abs(value-expected)<=D(5)*D(10)**(-places-1) and J[ident]['status']=='verified_calculation' and rounded.lstrip('0') in J[ident]['explanation'])
check('calculation source and inconsistent original reference distinguished','981.6也算错' in J['dv-0231']['explanation'] and '274.1均不准确' in J['dv-0336']['explanation'])
check('missing table and missing numerator stay pending',all(J[k]['status']=='pending' for k in ('dv-0333','dv-0353','dv-0361')))

def normalized_runtime(s):
 s=re.sub(pat,lambda m:'<json '+m[1]+'>',s,flags=re.S)
 s=re.sub(r'shiguang-unified-\d{8}-v10-r\d+','VERSION',s)
 s=re.sub(r'function judgmentExplanationHTML\(q,e\)\{.*?\n\}', 'REVIEW_RENDERER',s,flags=re.S)
 return s.replace('\r\n','\n')
check('runtime except evidence renderer and version byte-equivalent',normalized_runtime(old)==normalized_runtime(new))
for name in ('sw.js','progress-sync.js','desktop.html'):
 before=subprocess.check_output(['git','show',review.SNAP['baseline']+':'+name],cwd=ROOT).decode('utf-8').replace('\r\n','\n')
 after=(ROOT/name).read_text('utf-8')
 strip=lambda s:re.sub(r'shiguang-unified-\d{8}-v10-r\d+','VERSION',s)
 check(('version-only edit: ' if name=='sw.js' else 'unchanged shared app file: ')+name,strip(before)==strip(after) and (review.VERSION in after if name=='sw.js' else before==after))
check('report contains all 490 rows',(OUT/'report.html').read_text('utf-8').count('<tr data-status=')==490)
result={'passed':True,'checks':len(checks),'reviewed':490,'protectedJSONSets':8,'outcomes':audit['summary']['outcomes'],'checksPassed':checks}
(OUT/'verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({k:v for k,v in result.items() if k!='checksPassed'},ensure_ascii=False))
