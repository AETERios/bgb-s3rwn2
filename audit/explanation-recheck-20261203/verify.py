import json,re,subprocess,hashlib,unicodedata,fitz
from pathlib import Path
R=Path(__file__).resolve().parents[2];O=Path(__file__).parent
before=subprocess.check_output(['git','show',json.loads((O/'retrieval.json').read_text('utf-8'))['baseline']+':index.html'],cwd=R).decode('utf-8');after=(R/'index.html').read_text('utf-8')
def datasets(s):return {m[1]:json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>',s,re.S)}
B=datasets(before);A=datasets(after);checks=[]
def check(x,t):
 assert x,t
 checks.append(t)
F={v['id']:v for v in json.loads((O/'decisions.json').read_text('utf-8'))};pending={e['id'] for e in B['judgment-explanation-data']['entries'] if e['status']=='pending'}
check(len(pending)==345,'baseline pending count')
retrieved=json.loads((O/'retrieval.json').read_text('utf-8'))
check({r['id'] for r in retrieved['rows']}==pending,'all 345 pending questions included in retrieval, without silently dropping unmatched questions')
check(len(F)==15,'15 explicit primary evidence decisions')
for key in B:
 if key not in ('judgment-explanation-data','correction-data'):
  check(B[key]==A[key],key+' unchanged, preserving all bank questions/options/answers/notes')
  continue
 old={v['id']:v for v in B[key]['entries']};new={v['id']:v for v in A[key]['entries']}
 check(old.keys()==new.keys(),key+' entry IDs unchanged')
 for ident,b in old.items():
  a=new[ident]
  if ident in F:
   f=F[ident];check(a['status']=='verified_web' and a['correctedText']==f['correctedText'] and a['sources'][0]['url']==f['url'],ident+' reviewed correction '+key)
  else:
   x=dict(b);y=dict(a)
   if b.get('status')=='pending':x.pop('search',None);y.pop('search',None)
   check(x==y,ident+' preexisting evidence preserved '+key)
 for k in B[key]:
  if k not in ('entries','revision'):check(B[key][k]==A[key][k],key+' '+k+' unchanged')
check(sum(e['status']=='pending' for e in A['judgment-explanation-data']['entries'])==330,'330 unverified items kept pending')
# Scheduling, storage, synchronization and every other runtime statement are byte-identical after accounting for the specified display edit and release number.
expected=re.sub(r'function judgmentDiffHTML\(.*?(?=function judgmentExplanationHTML)', '', before,flags=re.S)
expected=expected.replace("if(e.correctedText)out+=judgmentDiffHTML(q.q,e.correctedText)+'<small>'","if(e.correctedText)out+='<small>'").replace('if(e.partialEvidence && e.comparisons?.length)','if(e.partialEvidence && !e.correctedText && e.comparisons?.length)')
def stripdata(s):
 s=re.sub(r'(<script[^>]*id="(?:judgment-explanation|correction)-data"[^>]*>).*?(</script>)',r'\1DATA\2',s,flags=re.S)
 return s.replace('shiguang-unified-20261203-v10-r57','shiguang-unified-20261203-v10-r58')
check(stripdata(expected)==stripdata(after),'all other runtime code unchanged, including records/retry scheduling/sync/cloze/history')
check(subprocess.check_output(['git','show','HEAD:progress-sync.js'],cwd=R)==(R/'progress-sync.js').read_bytes(),'progress-sync.js unchanged')
for f in F.values():
 p=R/'audit/pending-source-review-20261202'/(f['source']+'.pdf');check(hashlib.sha256(p.read_bytes()).hexdigest()==f['sha256'],f['id']+' primary PDF checksum')
 doc=fitz.open(p);norm=lambda t:re.sub(r'[^\w‰△]','',unicodedata.normalize('NFKC',t))
 check(norm(f['quote']) in norm(''.join(doc[i-1].get_text() for i in f['pages'])),f['id']+' quote verified at actual PDF page')
(O/'verification.json').write_text(json.dumps(dict(checks=len(checks),passed=checks),ensure_ascii=False,indent=2),'utf-8');print(json.dumps(dict(checks=len(checks),pendingBefore=345,newlyVerified=15,pendingAfter=330)))
