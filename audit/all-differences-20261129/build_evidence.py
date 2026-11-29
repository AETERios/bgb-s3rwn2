"""Cross-reference original stems, option polarity, answers and existing corrections.
Only exact fact/counterexample matches can produce a verified contrast.
Similar wording is never sufficient to declare an option factually false.
"""
from pathlib import Path
import re,json,collections,unicodedata,difflib,subprocess
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).parent
import sys
sys.path.insert(0,str(ROOT/"audit/evidence-20261129"))
SLOT=r'\{\{blank(?::[^}]*)?\}\}|[（(]\s*[)）]|_{2,}'
META=re.compile(r'以上(?:各项|选项|均|都|皆|全部|全都|答案)|上述(?:各项|选项|均|都|皆|全部|全都|答案)|^\s*(?:以上|上述)\s*[。．.]?$|均正确|均不正确|都正确|都不正确|无法确定|无法判断|[A-DＡ-Ｄ][和、及与][A-DＡ-Ｄ]')
CITATION=r'《[^》]+》\s*第[\d一二三四五六七八九十百零]+条(?:规定)?'
def clean(s):return re.sub(CITATION,'',unicodedata.normalize('NFKC',s)).strip(' ()（）\n\t')
def norm(s):
 # Decimal points, ratios and comparison signs carry meaning; never collapse 1.5 to 15 or ≥ to ≤.
 return ''.join(re.findall(r'[\u3400-\u9fffA-Za-z0-9%‰℃°≤≥≠<>=+×÷/±*−-]|(?<=\d)[.:](?=\d)',clean(s))).lower()
def dataset(text,name):return json.loads(re.search(r'<script[^>]*id="'+name+'"[^>]*>(.*?)</script>',text,re.S).group(1))
def encode(data):return json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</',r'<\/')
def inject(text,name,data):
 tag='<script type="application/json" id="'+name+'">'+encode(data)+'</script>'
 pat=r'<script[^>]*id="'+name+'"[^>]*>.*?</script>'
 assert re.search(pat,text,re.S)
 return re.sub(pat,lambda _:tag,text,flags=re.S)
def intent(q):
 s=re.sub(SLOT,'',clean(q['q'])).rstrip(' .。?？:：')
 # A content word such as "错误显示" or "正确/错误按钮" is not a negative question.
 if re.search(r'(?:表述|说法|叙述|描述|论述|理解|规定|叙说|认识|分析|下列|以下|下述|有关|关于).*(?:不正确|错误)(?:的)?(?:是|有|为)?$',s):return 'negative_statement'
 if re.search(r'(?:表述|说法|叙述|描述|论述|理解|规定|认识|分析|下列|以下|下述|有关|关于).*(?<!不)正确(?:的)?(?:是|有|为)?$',s) and '不正确' not in s:return 'positive_statement'
 if re.search(r'不属于|不包括|不符合|不包含|不应|不是|除外|不需要|不适用',s):return 'contextual_negative'
 return 'answer_in_context'
def original(q):return not q.get('d') and not q.get('auto') and '派生练习' not in q.get('t','')
def complete_statement(text):
 s=norm(text)
 return len(s)>=10 and not META.search(text) and bool(re.search(r'[:：]|应|必须|不得|不能|可以|应当|不准|禁止|严禁|为|是|占|等于|包括|组成|属于|不超过|不低于|不少于|以上|以下|km|公里|分钟|小时|[0-9].*(?:m|米|秒|%)',text))
def source(q,quote,index=None,rule='original_text'):
 s={'kind':'bank','questionId':q['i'],'title':q['t'],'quote':quote,'version':'题库给定答案口径；未认定为现行规章或考试审定版本','rule':rule}
 if q['k']=='j' and rule in ['judgment_answer','manual_corroborating_judgment']:s.update(questionStem=q['q'],judgmentAnswer=bool(q['a']))
 if index is not None:
  ans=q['a'] if isinstance(q['a'],list) else [q['a']]
  s.update(kind='bank_option',optionIndex=index,optionLabel=chr(65+index),optionText=q['o'][index],questionStem=q['q'],answerIndices=ans,answerLabel='、'.join(chr(65+i) for i in ans))
  if rule in ['negative_statement_answer','positive_statement_answer','single_blank_answer']:
   s['statementTruth']=(index not in ans) if rule=='negative_statement_answer' else (index in ans)
 return s
def changes(wrong,right):
 a,b=norm(wrong),norm(right)
 spans=[]
 for op,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
  if op=='equal':continue
  if spans and i-spans[-1][1]<=2 and k-spans[-1][3]<=2:spans[-1]=(spans[-1][0],j,spans[-1][2],l)
  else:spans.append((i,j,k,l))
 return [{'wrong':a[i:j],'right':b[k:l]} for i,j,k,l in spans]
def describe(wrong,right):
 cs=changes(wrong,right)
 if len(cs)<=3 and all(len(x['wrong'])<=22 and len(x['right'])<=22 for x in cs):
  return '；'.join(('“'+x['wrong']+'”应为“'+x['right']+'”') if x['wrong'] and x['right'] else ('应补上“'+x['right']+'”' if x['right'] else '应去掉“'+x['wrong']+'”') for x in cs)+'。'
 return '请按下方完整原文对照；原题给定答案支持的是这段表述。'
def main():
 html=(ROOT/'index.html').read_text('utf-8');qs=dataset(html,'bank-data')['q'];qm={q['i']:q for q in qs}
 baseline=subprocess.run(['git','show','6368c0d:index.html'],cwd=ROOT,capture_output=True,check=True).stdout.decode('utf-8')
 assert dataset(baseline,'bank-data')==dataset(html,'bank-data'),'Question bank changed since the audit baseline; do not overwrite later work.'
 jud=dataset(baseline,'judgment-explanation-data');obj=dataset(baseline,'objective-explanation-data')
 for e in obj['entries']:
  for o in e.get('options',[]):o['sources']=[obj['sources'][x['ref']] if 'ref' in x else x for x in o.get('sources',[])]
 je={e['id']:e for e in jud['entries']};oe={e['id']:e for e in obj['entries']}
 positives=collections.defaultdict(list);negatives=collections.defaultdict(list);pairs=collections.defaultdict(list);ledger=[];templates={}
 def add_fact(text,truth,src):
  key=norm(text)
  if len(key)<8:return
  target=positives if truth else negatives
  if not any(s['questionId']==src['questionId'] and s.get('optionIndex')==src.get('optionIndex') for s in target[key]):target[key].append(src)
 def add_pair(wrong,right,src,rule):
  if len(norm(wrong))>=8 and norm(wrong)!=norm(right):pairs[norm(wrong)].append({'correctedText':right,'source':src,'rule':rule})
 # Seed only from original question data. Explanations generated by previous runs are not new facts.
 for q in qs:
  if not original(q):continue
  if q['k']=='f' and q.get('x'):
   add_fact(q['x'],True,source(q,q['x']))
   for part in re.split(r'(?<=[。；\n])',q['x']):
    if norm(part):add_fact(part.strip(),True,source(q,part.strip()))
  elif q['k']=='j':add_fact(q['q'],q['a']==1,source(q,q['q'],rule='judgment_answer'))
  if q['k'] not in ['c','m']:continue
  mode=intent(q);answer=set(q['a'] if isinstance(q['a'],list) else [q['a']]);valid_answer=bool(answer) and all(isinstance(i,int) and 0<=i<len(q['o']) for i in answer);holes=list(re.finditer(SLOT,q['q']))
  can_complete=valid_answer and q['k']=='c' and len(holes)==1 and mode not in ['negative_statement','positive_statement'] and not any(META.search(x) for x in q['o']) and not re.search(r'下列|以下|哪|何|什么|几种|上述|如下|是否',clean(q['q']))
  suffix_complete=valid_answer and q['k']=='c' and len(holes)==0 and mode=='answer_in_context' and bool(re.search(r'(?:是|为|指|等于)[?？]$',q['q'].strip())) and not any(META.search(x) for x in q['o']) and not re.search(r'下列|以下|哪|何|什么|上述|如下|是否',clean(q['q']))
  can_complete=can_complete or suffix_complete
  def fill_option(option):return q['q'].strip().rstrip('?？')+option+'。' if suffix_complete else re.sub(SLOT,lambda _:option,q['q'])
  correct_text=fill_option(q['o'][q['a']]) if can_complete else None
  if can_complete:templates[q['i']]={'correctedText':correct_text,'correctIndex':q['a']}
  for i,option in enumerate(q['o']):
   selected=i in answer;truth=None;statement=None;rule='selection_only'
   if valid_answer and mode in ['positive_statement','negative_statement'] and complete_statement(option):
    truth=selected if mode=='positive_statement' else not selected;statement=option;rule=mode+'_answer'
   elif can_complete:
    truth=selected;statement=fill_option(option);rule='single_blank_answer'
   row={'questionId':q['i'],'optionIndex':i,'optionText':option,'givenAnswers':sorted(answer) if valid_answer else [],'shouldSelect':selected if valid_answer else None,'intent':mode,'statementTruth':truth,'rule':rule}
   if statement:row['statement']=statement;add_fact(statement,truth,source(q,statement,i,rule))
   ledger.append(row)
   if can_complete and not selected:add_pair(statement,correct_text,source(q,correct_text,q['a'],'single_blank_answer'),'single_blank_counterexample')
 from refinements import apply_reviewed,finalize_judgments,apply_conflicts
 apply_reviewed(je,qm)
 # Explicit original corrections and the three independently checked definitions from r29.
 for e in jud['entries']:
  if (e['status'] in ['original_correction','existing_verified','verified_web'] or e.get('auditReviewed')) and e.get('correctedText'):
   q=qm[e['id']];src=(e.get('sources') or [source(q,e['correctedText'])])[0]
   src={**src,'rule':'existing_explicit_correction'}
   add_fact(e['correctedText'],True,src);add_pair(q['q'],e['correctedText'],src,'explicit_correction')
 for e in obj['entries']:
  for o in e.get('options',[]):
   if o['status']=='verified_bank' and o.get('correctedText'):
    src={**o['sources'][0],'rule':'manual_verified_bank'};add_fact(o['correctedText'],True,src)
    if e['id']=='U-N-S0392' and o['index']==2:add_pair(qm[e['id']]['o'][2],o['correctedText'],src,'manual_verified_bank')
 def dedup_sources(sources,excluded=None):
  seen=set();out=[]
  for src in sorted(sources,key=lambda s:(s.get('questionId')==excluded,s.get('kind')!='bank_option',s.get('questionId',''))):
   key=(src.get('questionId'),src.get('optionIndex'),norm(src.get('quote','')))
   if key not in seen:out.append(src);seen.add(key)
  return out[:4]
 def contrast(text,exclude=None):
  key=norm(text);candidates=pairs.get(key,[]);groups=collections.defaultdict(list)
  for c in candidates:
   target_refs=set(re.findall(CITATION,text));source_refs=set(re.findall(CITATION,c['source'].get('questionStem','')+c['source'].get('quote','')))
   if target_refs and source_refs and not target_refs.intersection(source_refs):continue
   # Another answer supporting the original false sentence is a real conflict.
   if positives.get(key):continue
   groups[norm(c['correctedText'])].append(c)
  if len(groups)!=1:return None
  group=next(iter(groups.values()));right=group[0]['correctedText']
  if negatives.get(norm(right)):return None
  sources=dedup_sources([c['source'] for c in group]+positives.get(norm(right),[]),exclude)
  return {'correctedText':right,'explanation':describe(text,right),'sources':sources,'rule':group[0]['rule'],'changes':changes(text,right)}
 # Upgrade false judgments using exact counterexamples, including previously pending entries.
 judgment_new=0;judgment_conflicts=0
 for q in qs:
  if q['k']!='j' or q['a']!=0:continue
  e=je[q['i']];result=contrast(q['q'],q['i'])
  if result:
   if e['status'] in ['pending','conflict','bank_contrast']:
    prior=e['status']
    prefix=re.match(r'^\s*[（(]?\s*'+CITATION+r'\s*[)）]?\s*',q['q'])
    if prefix and not re.search(CITATION,result['correctedText']):result['correctedText']=prefix[0]+result['correctedText']
    e.update(status='bank_option_contrast',**result,note='已按其他题的题干、选项与给定答案复原，并与本题错误句逐字对应；不是仅凭相似度猜订正。原题、原答案和学习记录保持不变。')
    if prior=='pending':judgment_new+=1
    e.pop('search',None);e.pop('related',None)
  elif positives.get(norm(q['q'])) and e['status'] in ['pending','bank_contrast']:
   e.update(status='conflict',note='题库给定答案存在冲突：本题判错，但其他题的给定答案认可同一句表述。保留原答案，暂不据此作唯一订正。',sources=dedup_sources(positives[norm(q['q'])],q['i']))
   e.pop('correctedText',None);e.pop('explanation',None);judgment_conflicts+=1
 # The reported case has independently checked corroboration from another judgment.
 reported=je['U-W-J0049']
 assert reported['status']=='bank_option_contrast' and '支配' in reported['correctedText']
 corroborating=qm['U-N-J0136'];assert corroborating['k']=='j' and corroborating['a']==1 and corroborating['q']=='机车检修率是检修机车占支配机车的比重。'
 reported['sources']=dedup_sources(reported['sources']+[source(corroborating,corroborating['q'],rule='manual_corroborating_judgment')])
 reported['explanation']='错在“配属”应为“支配”。单选题U-X-S0624的答案B为“支配”；判断题U-N-J0136的相同定义也判为正确。检修率的口径是检修机车占支配机车的比重。'
 # Attach a finding to every option; statement truth is separate from selection correctness.
 byrow={(r['questionId'],r['optionIndex']):r for r in ledger};option_counts=collections.Counter();questions_covered=0
 for q in qs:
  if q['k'] not in ['c','m']:continue
  e=oe.setdefault(q['i'],{'id':q['i'],'options':[]});old={o['index']:o for o in e.get('options',[])};new=[]
  for i,option in enumerate(q['o']):
   row=byrow.get((q['i'],i));o=old.get(i,{'index':i,'status':'pending','sources':[]})
   if row is None:new.append(o);continue
   truth=row['statementTruth'];text=row.get('statement',option);key=norm(text)
   if o['status']=='verified_bank':pass
   elif truth is not None and positives.get(key) and negatives.get(key):
    o={'index':i,'status':'conflict','explanation':'题库中有相同表述被同时判真和判假；暂不选择一方作确定订正。','sources':dedup_sources(positives[key]+negatives[key],q['i'])}
   elif truth is False and (result:=contrast(text,q['i'])):
    independent=any(src.get('questionId')!=q['i'] for src in result['sources'])
    o={'index':i,'status':'bank_option_contrast' if independent else 'answer_reconstruction',**result,'note':'依据其他题给定答案交叉核对。' if independent else '按本题给定答案复原；尚缺独立原文。'}
   elif truth is True and positives.get(key):
    sources=dedup_sources(positives[key],q['i']);independent=any(src.get('questionId')!=q['i'] for src in sources)
    o={'index':i,'status':'bank_supported' if independent else 'answer_supported','explanation':('其他题的给定答案也支持这句表述。' if independent else '按本题给定答案，这句表述成立。')+('本题要求找错误项，因此这一项不应选。' if row['intent']=='negative_statement' else ''),'correctedText':text,'sources':sources,'note':'题库内交叉核对，不等同于现行规章的独立审定。'}
   elif truth is False and negatives.get(key):
    o={**o,'index':i,'status':'false_without_correction','explanation':'依据本题给定答案，该完整表述不成立；已记录为错误表述，但尚未找到足够依据复原正确说法。','sources':dedup_sources(negatives[key],q['i'])}
   else:
    # Even a fragment is useful as contextual evidence, but not a standalone true/false fact.
    independent=dedup_sources(positives.get(norm(option),[]),q['i'])
    independent=[src for src in independent if src.get('questionId')!=q['i']]
    if independent and len(norm(option))>=10 and o['status']=='pending':o={'index':i,'status':'reference','relation':'verbatim','sources':independent}
   o.update(shouldSelect=row['shouldSelect'],statementTruth=truth,intent=row['intent'])
   new.append(o);option_counts[o['status']]+=1
  e['options']=new
  if any(o['status'] not in ['pending','reference','false_without_correction','conflict'] for o in new):questions_covered+=1
 # Save reproducible polarity records, including all non-selected options of negative questions.
 ledger_data={'revision':'bank-evidence-20261129-r36','basis':'statementTruth只表示原题给定答案在该题语境下认可/否定该完整表述；null表示仅能确定该项是否应选。不同题有矛盾时单独标冲突。','options':ledger}
 (HERE/'option-ledger.json').write_text(encode(ledger_data)+'\n','utf-8')
 # Reapply reviewed contextual explanations before packing shared sources.
 from curated_options import apply_curated_options
 apply_curated_options(oe,qm)
 from formula_judgments import apply_formula_crossrefs
 apply_formula_crossrefs(je,qm)
 finalize_judgments(je,qm)
 apply_conflicts(je,qm,ledger)
 # Store repeated evidence once; the loader restores shared source objects for rendering.
 source_table=[];source_ids={}
 for e in oe.values():
  for o in e['options']:
   refs=[]
   for src in o.get('sources',[]):
    key=encode(src)
    if key not in source_ids:source_ids[key]=len(source_table);source_table.append(src)
    refs.append({'ref':source_ids[key]})
   o['sources']=refs
 jud.update(revision='judgment-explanations-20261129-r36');obj.update(revision='objective-explanations-20261129-r36',entries=list(oe.values()),sources=source_table,basis='综合原题、所有选项、给定答案与填空原文。先判断题意，再记录命题真伪；仅同一完整错误句的明确反例可复原订正，文字相似只作参考。')
 html=inject(html,'judgment-explanation-data',jud);html=inject(html,'objective-explanation-data',obj)
 from original_corrections import apply_original_corrections
 html=apply_original_corrections(html)
 jud=dataset(html,'judgment-explanation-data')
 (ROOT/'index.html').write_text(html,'utf-8')
 report={'revision':'bank-evidence-20261129-r36','baselineCommit':'6368c0d','originalOptionRecords':len(ledger),'negativeStatementQuestions':len({r['questionId'] for r in ledger if r['intent']=='negative_statement'}),'recognizedTrueStatements':sum(r['statementTruth'] is True for r in ledger),'recognizedFalseStatements':sum(r['statementTruth'] is False for r in ledger),'positiveFactKeys':len(positives),'exactCounterexampleKeys':len(pairs),'choiceQuestions':len(oe),'choiceQuestionsWithExplanations':questions_covered,'optionStatuses':dict(option_counts),'newlyResolvedPendingJudgments':judgment_new,'additionalJudgmentConflicts':judgment_conflicts,'judgmentStatuses':dict(collections.Counter(e['status'] for e in jud['entries']))}
 (HERE/'coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n','utf-8');print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
