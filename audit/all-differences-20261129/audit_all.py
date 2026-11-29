"""Every bank item and every option receives a traceable audit row. No bank mutation."""
from pathlib import Path
import json,re,collections,subprocess,hashlib,csv,io,unicodedata
from build_evidence import dataset,norm,original,CITATION,changes
HERE=Path(__file__).parent;ROOT=HERE.parents[1]
html=(ROOT/'index.html').read_text('utf-8');bank=dataset(html,'bank-data');qs=bank['q'];qm={q['i']:q for q in qs}
je={e['id']:e for e in dataset(html,'judgment-explanation-data')['entries']};obj=dataset(html,'objective-explanation-data');oe={e['id']:e for e in obj['entries']}
ledger=json.loads((HERE/'option-ledger.json').read_text('utf-8'))['options'];byrow={(r['questionId'],r['optionIndex']):r for r in ledger}
base=subprocess.run(['git','show','6368c0d:index.html'],cwd=ROOT,capture_output=True,check=True).stdout.decode('utf-8');oldj={e['id']:e for e in dataset(base,'judgment-explanation-data')['entries']};oldo={(e['id'],o['index']):o for e in dataset(base,'objective-explanation-data')['entries'] for o in e['options']}
candidates={r['id']:r for r in json.loads((HERE/'judgment-candidates.json').read_text('utf-8'))}
# A full proposition is kept together with its source and question context. Fragments are not promoted to facts.
facts=collections.defaultdict(list)
def fact(text,truth,q,rule,index=None):
 key=norm(text)
 if len(key)<8:return
 record={'id':q['i'],'truth':truth,'rule':rule,'quote':text,'citation':re.findall(CITATION,q['q']+text)}
 if index is not None:record['optionIndex']=index
 if not any(r['id']==record['id'] and r.get('optionIndex')==index and r['truth']==truth for r in facts[key]):facts[key].append(record)
for q in qs:
 if not original(q):continue
 if q['k']=='j':fact(q['q'],q['a']==1,q,'judgment_answer')
 elif q['k']=='f' and q.get('x'):
  fact(q['x'],True,q,'original_text')
  for part in re.split(r'(?<=[。；\n])',q['x']):fact(part.strip(),True,q,'original_clause')
for r in ledger:
 if r['statementTruth'] is not None:fact(r['statement'],r['statementTruth'],qm[r['questionId']],r['rule'],r['optionIndex'])
conflicts=[];conflict_ids=collections.defaultdict(list)
for key,refs in facts.items():
 if {x['truth'] for x in refs}!={True,False}:continue
 idx=len(conflicts)
 conflicts.append({'index':idx,'statement':key,'reason':'同一标准化完整表述同时被给定答案认可和否定；须核对原文件、版本及适用条件，不能自动改答案。','sources':refs})
 for r in refs:conflict_ids[r['id']].append(idx)
# Missing independent evidence and missing explanations are deliberately counted separately.
independent={'verified_bank','bank_option_contrast','bank_supported'}
weak={'pending','reference','false_without_correction','conflict'}
reasons={'pending':'尚缺能覆盖此选项及题干条件的依据','reference':'只有相关文字，尚不能确认完整选项错因','false_without_correction':'能按答案判断该句有误，但正确说法未复原','conflict':'题库给定答案之间存在冲突','answer_reconstruction':'已按本题答案指出差异，仍缺独立出处','answer_supported':'只有本题给定答案支持，仍缺独立出处'}
rows=[];gaps=[];option_counts=collections.Counter();structural=[];transitions=collections.Counter();newjudgments=[];changedoptions=[]
for q in qs:
 row={'id':q['i'],'type':q['k'],'bank':q['b'],'generated':not original(q),'state':'source_checked','issues':[]}
 issues=row['issues'];qconf=conflict_ids.get(q['i'],[])
 if q.get('answerPending'):row['excludedFromPractice']=True;issues.append('原资料答案待核对，已隔离，不进入正式练习')
 if qconf:row['factConflicts']=qconf;issues.append('同一表述的给定答案存在矛盾（详见冲突记录）')
 if not q.get('q','').strip():issues.append('题干为空');structural.append([q['i'],'empty_stem'])
 if q['k'] in ['c','m']:
  right=q['a'] if isinstance(q['a'],list) else [q['a']];opts=q.get('o',[])
  if not opts or any(not isinstance(x,str) or not x.strip() for x in opts):issues.append('存在缺失或空选项');structural.append([q['i'],'empty_option'])
  if not right or len(set(right))!=len(right) or any(not isinstance(x,int) or x<0 or x>=len(opts) for x in right):issues.append('答案索引无效');structural.append([q['i'],'invalid_answer_index'])
  entry=oe.get(q['i'],{});options={o['index']:o for o in entry.get('options',[])};row['options']=[]
  for i,text in enumerate(opts):
   detail=options.get(i,{'status':'missing'});status=detail['status'];option_counts[status]+=1
   item={'index':i,'status':status,'shouldSelect':i in right,'independentSource':status in independent,'needsExplanation':status in weak or status=='missing'}
   if (lr:=byrow.get((q['i'],i))):item['statementTruth']=lr['statementTruth'];item['intent']=lr['intent']
   row['options'].append(item)
   if status not in independent:gaps.append({'id':q['i'],'option':chr(65+i),'status':status,'reason':reasons.get(status,'解析记录缺失'),'question':q['q'],'text':text,'answer':','.join(chr(65+x) if isinstance(x,int) else str(x) for x in right)})
   prior=oldo.get((q['i'],i),{}).get('status')
   if prior!=status:transitions[(prior,status)]+=1;changedoptions.append({'id':q['i'],'optionIndex':i,'before':prior,'after':status})
  if any(o['status']=='conflict' for o in row['options']) or qconf:row['state']='conflict'
  elif any(o['needsExplanation'] for o in row['options']):row['state']='unresolved';issues.append('部分选项仍未完整解释')
  elif any(not o['independentSource'] for o in row['options']):row['state']='answer_only'
  else:row['state']='has_explanation'
 elif q['k']=='j':
  if q['a'] not in [0,1]:issues.append('判断答案无效');structural.append([q['i'],'invalid_judgment_answer'])
  if q['a']==0:
   e=je.get(q['i'],{});status=e.get('status','missing');row['explanationStatus']=status
   row['state']='unresolved' if status in ['pending','missing'] else 'conflict' if status=='conflict' or qconf else 'candidate_only' if status=='bank_contrast' else 'has_explanation'
   if row['state']!='has_explanation':
    reason='尚缺同一适用条件、能解释全部错误点的完整订正依据' if row['state']=='unresolved' else '有相似原文及差异，但仍未逐题确认全部错因' if row['state']=='candidate_only' else '原答案或订正依据存在冲突，不能自动定论'
    issues.append(reason);gaps.append({'id':q['i'],'option':'','status':status,'reason':reason,'question':q['q'],'text':e.get('correctedText',''),'answer':'错误'})
   if oldj.get(q['i'],{}).get('status')=='pending' and status=='bank_option_contrast':newjudgments.append(q['i'])
   if (c:=candidates.get(q['i'])) and row['state']!='has_explanation':row['candidates']=[{'id':x['id'],'quote':x['text'],'similarity':x['similarity'],'optionIndex':x.get('optionIndex')} for x in c['candidates'][:2]]
  else:row['state']='conflict' if qconf else 'given_true'
 elif q['k']=='f':
  a=q.get('a');text=q.get('x','')
  if not isinstance(a,list) or not a or any(not isinstance(x,str) or not x.strip() for x in a):issues.append('填空答案缺失或无效');structural.append([q['i'],'missing_fill_answer'])
  elif text:
   literal=lambda v:re.sub(r'\s+','',unicodedata.normalize('NFKC',v))
   missing=[x for x in a if literal(x) not in literal(text)]
   if missing:issues.append('部分给定填空答案未在原文中逐字定位（可能含可选字或清洗差异，需复核）');row['unlocatedAnswers']=missing
  if not text:issues.append('缺少可对照的完整原文')
  if issues:row['state']='conflict' if qconf else 'unresolved'
 elif issues:row['state']='unresolved'
 rows.append(row)
# Also expose a correction whose candidate itself is contradicted, without inventing a replacement.
for row in rows:
 e=je.get(row['id'],{});n=norm(e.get('correctedText',''))
 if n and any(r['truth'] is False for r in facts.get(n,[])):
  row['issues'].append('订正候选本身也在别题中被判错，须核对来源');row['state']='conflict';row['correctionConflictSources']=[r['id'] for r in facts[n] if not r['truth']]
finalj=collections.Counter(e['status'] for e in je.values());summary={'revision':'all-differences-20261129-r36','baselineCommit':'6368c0d','bankQuestions':len(qs),'byType':dict(collections.Counter(q['k'] for q in qs)),'allOptions':sum(len(q.get('o',[])) for q in qs if q['k'] in ['c','m']),'originalOptionTruthRecords':len(ledger),'falseJudgments':len(je),'judgmentStatuses':dict(finalj),'optionStatuses':dict(option_counts),'questionStates':dict(collections.Counter(r['state'] for r in rows)),'structuralProblems':structural,'exactStatementConflictGroups':len(conflicts),'newlyResolvedJudgments':len(newjudgments),'newlyResolvedJudgmentIds':newjudgments,'changedOptions':len(changedoptions),'optionStatusTransitions':[{'before':a,'after':b,'count':n} for (a,b),n in transitions.items()],'allSourcesUsed':'仅题库、原资料订正、既有已核对依据；本轮未新增联网核验，不将相似度或答案标签冒充外部核验。','bankSha256':hashlib.sha256(json.dumps(bank,ensure_ascii=False,sort_keys=True).encode()).hexdigest()}
(HERE/'all-questions.json').write_text(json.dumps({'summary':summary,'questions':rows,'conflicts':conflicts},ensure_ascii=False,separators=(',',':'))+'\n','utf-8')
(HERE/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n','utf-8')
(HERE/'changes.json').write_text(json.dumps({'judgments':newjudgments,'options':changedoptions},ensure_ascii=False,indent=2)+'\n','utf-8')
buf=io.StringIO(newline='');writer=csv.DictWriter(buf,fieldnames=['id','option','status','reason','question','text','answer'],lineterminator='\n');writer.writeheader();writer.writerows(gaps);(HERE/'unresolved.csv').write_text(buf.getvalue(),'utf-8-sig')
print(json.dumps({k:summary[k] for k in ['bankQuestions','allOptions','questionStates','exactStatementConflictGroups','newlyResolvedJudgments','changedOptions','structuralProblems']},ensure_ascii=False)[:1800])
