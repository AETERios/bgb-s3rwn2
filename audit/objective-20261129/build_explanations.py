"""Build evidence references, without inferring truth from string similarity."""
from pathlib import Path
import re,json,unicodedata,collections
ROOT=Path(__file__).resolve().parents[2]
HTML=ROOT/'index.html'
def norm(s):return re.sub(r'[^\u3400-\u9fffA-Za-z0-9]','',unicodedata.normalize('NFKC',s)).lower()
def build():
 text=HTML.read_text('utf-8')
 qs=json.loads(re.search(r'<script[^>]*id="bank-data"[^>]*>(.*?)</script>',text,re.S).group(1))['q']
 qm={q['i']:q for q in qs}
 sources=[];grams=collections.defaultdict(set);definitions=collections.defaultdict(list)
 # Original fill texts only: do not treat distractors or generated clozes as evidence.
 for q in qs:
  if q['k']!='f' or q.get('auto') or q.get('d') or not q.get('x'):continue
  for clause in re.split(r'[。\n；]',q['x']):
   clause=clause.strip()
   if not 12<=len(norm(clause)) or len(clause)>500:continue
   index=len(sources);n=norm(clause)
   sources.append({'kind':'bank','questionId':q['i'],'title':q['t'],'quote':clause+'。','version':'题库所附原文；请以考试指定版本为准'})
   for j in range(len(n)-9):grams[n[j:j+10]].add(index)
   for term in re.findall(r'([\u3400-\u9fff]{4,20})[:：]',clause):definitions[norm(term)].append(index)
 def choose(indices):
  ordered=sorted(indices,key=lambda i:(not bool(re.search(r'《.+?》',sources[i]['quote'])),len(sources[i]['quote']),sources[i]['questionId']))
  return sources[ordered[0]] if ordered else None
 entries=[];counts=collections.Counter()
 for q in qs:
  if q['k'] not in ['c','m']:continue
  options=[]
  for index,option in enumerate(q['o']):
   n=norm(option);ref=None;relation=''
   if len(n)>=12:
    candidates=grams.get(n[:10],set());exact=[i for i in candidates if n in norm(sources[i]['quote'])]
    ref=choose(exact);relation='verbatim' if ref else ''
   if not ref:
    match=re.match(r'^([\u3400-\u9fff]{4,20})[:：]',option.strip())
    if match:
     ref=choose(definitions.get(norm(match[1]),[]));relation='definition_reference' if ref else ''
   if ref:options.append({'index':index,'status':'reference','relation':relation,'sources':[ref]});counts[relation]+=1
  if options:entries.append({'id':q['i'],'options':options})
 target='U-N-S0392';byid={e['id']:e for e in entries}
 e=byid.get(target,{'id':target,'options':[]})
 e['summary']='这题要求选“错误的表述”。C把“补机”换成了“附挂”，因此应选C；D的“按机车台小时换算”符合题库原文，不能因为选D答错，就把D的定义记成错误。'
 verified={
  1:('B的本务机走行公里定义符合题库原文，本题要求选错误项，因此不选B。','U-X-F0389','本务机走行公里：为牵引列车的本务机车走行公里。'),
  2:('C错在把“补机”写成“附挂”，同时没有保留“单机（含有动力附挂）”的说明。“有动力附挂”归在单机的括注内；不能用“附挂”替代并列项目“补机”。','U-W-F0039','机车沿线走行公里：为本务、单机（含有动力附挂）、重联和补机走行公里之和。'),
  3:('D是符合题库原文的定义：换算走行公里按机车“台小时”换算。本题问的是表述错误的一项，所以D不是应选答案。','U-W-F0213','换算走行公里：为按机车台小时换算的走行公里。')}
 opts={o['index']:o for o in e['options']}
 for index,(explanation,sid,quote) in verified.items():
  assert norm(quote) in norm(qm[sid]['x'])
  opts[index]={'index':index,'status':'verified_bank','explanation':explanation,'correctedText':quote,'sources':[{'kind':'bank','questionId':sid,'title':qm[sid]['t'],'quote':qm[sid]['x'],'locator':'《机统规》第38条' if sid.startswith('U-W') else '', 'version':'题库所附原文；请以考试指定版本为准'}]}
 e['options']=[opts[i] for i in sorted(opts)]
 if target not in byid:entries.append(e)
 data={'revision':'objective-explanations-20261129-r29','basis':'人工核对的订正与自动检索原文分开标记；逐字相同和同名定义只作为对照，不据相似度判定选项的语义对错。未找到依据的选项明确待核。','entries':entries}
 encoded=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</',r'<\/')
 tag='<script type="application/json" id="objective-explanation-data">'+encoded+'</script>'
 if 'id="objective-explanation-data"' in text:text=re.sub(r'<script[^>]*id="objective-explanation-data"[^>]*>.*?</script>',lambda _:tag,text,flags=re.S)
 else:
  m=re.search(r'<script[^>]*id="judgment-explanation-data"[^>]*>.*?</script>',text,re.S);assert m;text=text[:m.end()]+'\n'+tag+text[m.end():]
 HTML.write_text(text,'utf-8')
 report={'objectiveQuestions':sum(q['k'] in ['c','m'] for q in qs),'questionsWithReferences':len(entries),'referenceOptions':sum(len(e['options']) for e in entries),'manuallyVerifiedOptions':3,'retrieval':dict(counts),'note':'原文匹配不等于错误原因已全部核实；缺少依据的内容不自动编造。'}
 (Path(__file__).parent/'coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n','utf-8');print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':build()
