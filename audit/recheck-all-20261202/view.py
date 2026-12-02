import json,sys
from pathlib import Path
R=json.loads(Path(__file__).with_name('inventory.json').read_text('utf-8'))['rows']
group=sys.argv[1] if len(sys.argv)>1 else 'all'
R=[r for r in R if group=='all' or r['rule']==group or (group=='core' and r['rule'] in ['技规','机统规','机运规','铁路机车运用管理规则','铁路机车调度工作规则','铁路机车操作规则','机务行车安全管理规则'])]
i=int(sys.argv[2]) if len(sys.argv)>2 else 0
detail=len(sys.argv)>3
s='';start=i
while i<len(R):
 r=R[i];line=r['id']+' '+r['q']['q'].strip()+'\n'
 if detail:
  for m in r['bankMatches'][:2]:line+='  B '+m['id']+' '+str(m['answer'])+' '+m['text'][:160]+'\n'
  for m in r['primaryMatches'][:1]:line+='  P '+m['source']+' '+m['article']+' p'+str(m['page'])+' '+str(m['coverage'])+'\n'
 if len((s+line).encode())>3500 and i>start:break
 s+=line;i+=1
print(s+'NEXT '+str(i)+'/'+str(len(R)))
