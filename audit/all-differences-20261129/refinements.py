"""Reviewed contrasts are explicit, frozen records. Retrieval scores never grant verification."""
from pathlib import Path
import json,re
HERE=Path(__file__).parent

def apply_reviewed(entries,questions):
 from build_evidence import norm,source,intent,SLOT,original,describe,changes
 rows=json.loads((HERE/'reviewed-judgments.json').read_text('utf-8'))
 positive={norm(q['q']) for q in questions.values() if original(q) and q['k']=='j' and q['a']==1}
 negative={norm(q['q']) for q in questions.values() if original(q) and q['k']=='j' and q['a']==0}
 applied=[];blocked=[]
 for r in rows:
  q=questions[r['id']];sq=questions[r['sourceId']];quote=r['sourceQuote'];idx=r.get('sourceOptionIndex')
  assert q['k']=='j' and q['a']==0 and q['q']==r['expectedStem'],r['id']
  assert original(sq) and sq['i']!=q['i']
  if sq['k']=='j':assert sq['a']==1 and quote==sq['q']
  elif sq['k']=='f':assert quote in sq['x']
  else:
   ans=sq['a'] if isinstance(sq['a'],list) else [sq['a']]
   truth=idx not in ans if intent(sq)=='negative_statement' else idx in ans
   assert truth and idx is not None
   if r['sourceRule']=='single_blank_answer':
    expected=re.sub(SLOT,lambda _:sq['o'][idx],sq['q'])
    if not re.search(SLOT,sq['q']):expected=sq['q'].strip().rstrip('?？')+sq['o'][idx]+'。'
    assert quote==expected,(r['id'],quote,expected)
   else:assert quote==sq['o'][idx]
  corrected=r.get('correctedText',quote)
  if norm(q['q']) in positive or norm(corrected) in negative:
   blocked.append(r['id']);continue
  e=entries[q['i']];e.update(status='bank_option_contrast',correctedText=corrected,
   explanation=r.get('explanation',describe(q['q'],corrected)),
   sources=[source(sq,quote,idx,r['sourceRule'])],changes=changes(q['q'],corrected),
   note='已逐项复核题干、给定答案和对应原题：下方列出具体差异及出处。仅按所附题库口径，不认定为现行规章审定；原题和原答案保留。',
   auditReviewed=True,auditRevision='all-differences-20261129-r36')
  for key in ['search','related']:e.pop(key,None)
  applied.append(r['id'])
 (HERE/'reviewed-result.json').write_text(json.dumps({'applied':applied,'blockedByConflict':blocked},ensure_ascii=False,indent=2)+'\n','utf-8')

def finalize_judgments(entries,questions):
 from build_evidence import changes,describe
 counts={'staleNotesCleared':0,'differenceDetailsAdded':0,'unverifiedContrastsKeptSeparate':0}
 for e in entries.values():
  q=questions[e['id']]
  if e.get('correctedText'):
   e['changes']=changes(q['q'],e['correctedText'])
   if not e.get('explanation'):
    e['explanation']=describe(q['q'],e['correctedText']);counts['differenceDetailsAdded']+=1
  if e['status']=='bank_contrast':
   e['note']='候选原文与题干的差异已列出，但仍未逐题确认能覆盖全部错误点；不能把文字差异直接当成唯一错因。原题、原答案保留。'
   counts['unverifiedContrastsKeptSeparate']+=1
  elif e['status'] not in ['pending','conflict'] and e.get('correctedText') and re.search('未找到|尚未找到|不能凭相似句|尚不能确定',e.get('note','')):
   e['note']='已有下列原资料订正或题库给定答案依据，差异见上方；仅按所附资料口径学习。原题和原答案保留。';counts['staleNotesCleared']+=1
 (HERE/'cleanup-result.json').write_text(json.dumps(counts,ensure_ascii=False,indent=2)+'\n','utf-8')


def apply_conflicts(entries,questions,ledger):
 from build_evidence import norm,original,source
 import collections
 positive=collections.defaultdict(list);negative=collections.defaultdict(list)
 def add(text,truth,q,index=None,rule='original_text'):
  n=norm(text)
  if len(n)>=8:(positive if truth else negative)[n].append(source(q,text,index,rule))
 for q in questions.values():
  if not original(q):continue
  if q['k']=='j':add(q['q'],q['a']==1,q,rule='judgment_answer')
  elif q['k']=='f' and q.get('x'):
   add(q['x'],True,q)
   for part in re.split(r'(?<=[。；\n])',q['x']):add(part.strip(),True,q)
 for r in ledger:
  if r['statementTruth'] is not None:add(r['statement'],r['statementTruth'],questions[r['questionId']],r['optionIndex'],r['rule'])
 changed=[]
 for e in entries.values():
  q=questions[e['id']];opposing=positive.get(norm(q['q']),[]);candidate_opposing=negative.get(norm(e.get('correctedText','')),[])
  if not opposing and not candidate_opposing:continue
  if e['status']!='conflict':changed.append(e['id'])
  detail='本题判错，但同一句话在其他原题的给定答案中被认可。' if opposing else '此前的订正候选，在其他原题的给定答案中也被判错。'
  e['auditConflict']={'previousStatus':e['status'],'previousExplanation':e.get('explanation',''),'kind':'opposite_answer' if opposing else 'candidate_contradicted'}
  e.update(status='conflict',explanation=detail+'这属于题库来源或适用口径冲突，尚不能确定唯一错因。',note='保留原题、原答案和双方依据。下方订正只作冲突参考，不作为已核实的正确说法；须回核指定版本。')
  sources=list(e.get('sources',[]));seen={(x.get('questionId'),x.get('optionIndex'),x.get('quote')) for x in sources}
  for src in (opposing+candidate_opposing):
   k=(src.get('questionId'),src.get('optionIndex'),src.get('quote'))
   if k not in seen:sources.append(src);seen.add(k)
  e['sources']=sources[:8]
 (HERE/'conflict-overlay-result.json').write_text(json.dumps({'newlyFlagged':changed},ensure_ascii=False,indent=2)+'\n','utf-8')
