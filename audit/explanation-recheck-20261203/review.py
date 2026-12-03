import json,re,unicodedata,fitz,subprocess,copy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent;SRC=ROOT/'audit/pending-source-review-20261202'
A=json.loads((SRC/'source-articles.json').read_text('utf-8'));M={v['key']:v for v in json.loads((SRC/'source-manifest.json').read_text('utf-8'))}
assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()==json.loads((OUT/'retrieval.json').read_text('utf-8'))['baseline'], 'Baseline changed: review evidence again before applying'
raw=(ROOT/'index.html').read_text('utf-8');D={m[1]:json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>',raw,re.S)}
Q={q['i']:q for q in D['bank-data']['q']};Q.update({v['practiceId']:v['q'] for v in D['jidiao-merged-data']['originals']})
def norm(t):return re.sub(r'[^\w‰△]','',unicodedata.normalize('NFKC',t))
PAGES={k:[p.get_text() for p in fitz.open(SRC/(k+'.pdf'))] for k in M}
decisions=[]
def add(ident,src,article,quote,why,corrected=None):
 # A manual decision must have a literal primary quotation, located in original PDF pages.
 a=next(v for v in A if v['source']==src and v['article']==article)
 assert norm(quote) in norm(a['text']),(ident,'article extraction mismatch')
 pages=PAGES[src];spans=[]
 for i,p in enumerate(pages):
  if norm(quote) in norm(p):spans.append([i+1])
  elif i+1<len(pages) and norm(quote) in norm(p+pages[i+1]):spans.append([i+1,i+2])
 assert spans,(ident,'PDF quotation not found')
 span=min(spans,key=lambda p:len(p));source=M[src]
 decisions.append(dict(id=ident,source=src,article=article,pages=span,quote=quote,explanation=why,correctedText=corrected or quote,url=source['url']+'#page='+str(span[0]),sha256=source['sha256']))
add('U-N-J0204','tech-2014',336,'运行途中,遇机车信号、列车运行监控装置(列控车载设备)发生故障时,司机应立即报告车站值班员或列车调度员。','把机车信号故障的“立即报告”改成了“在前方站停车报告”。所引条文把“前方站停车报告”用于机车综合无线通信设备故障、且备用通信也不能通话的另一种情形。')
add('U-N-J0260','driving-2012',25,'使用磁场削弱时,要在牵引电机端电压接近或达到额定值,电流还有相当余量时,逐级进行。','错误在电流条件：原文要求“电流还有相当余量”，不能把电压、电流都写成接近或达到额定值。')
add('j1-0606','tech-2014',358,'当超长列车尾部停在警冲标外方,接入相对方向的列车时,在进站信号机外制动距离内进站方向为超过6‰的下坡道,而接车线末端无隔开设备,须使列车在站外停车后,再接入站内。','题干漏掉了“进站信号机外制动距离内进站方向为超过6‰的下坡道”这一适用条件，把特定条件下的要求扩大了。')
add('j1-1763','tech-2014',306,'一批调车作业中临时停留的车辆,须拧紧两端车辆的人力制动机或以铁鞋(止轮器)止轮。','所引版本对“一批调车作业中临时停留的车辆”使用“或”，题干写成了“并”。不能把相邻的中间站停留车辆规定直接套到这里。')
add('dv-0059','tech-2014',345,'当未装备列车运行监控装置的动车组列车在CTCS-0/1级区段按机车信号模式运行时,列车按地面信号机显示行车,最高运行速度不超过80km/h。','错在区段等级：所引原文是CTCS-0/1级，题干改成了CTCS-0/1.5级。80 km/h这一数值未改错。')
add('dv-0078','operation-2015',100,'机车司机、副司机配班值乘:客运列车不超过8小时,货运列车不超过10小时。','客运列车的一次乘务作业工作时间上限是8小时，题干改成了4.8小时；货运10小时未改错。对应原文实际为第一百〇五条，旧提取文件把它并入了第100条。')
decisions[-1]['article']=105
add('dv-0148','safety-2014',65,'提高日(班)计划编制质量,及时准确铺画下达3-4小时阶段计划,并作为机车乘务员叫班依据。','原文为3—4小时阶段计划，题干把4改成了2.4。')
add('dv-0169','driving-2012',15,'制动主管达到规定压力后,自阀减压100kPa并保压1min,检查制动主管贯通状态,检车员、车站值班员或车站有关人员检查确认列车最后一辆车发生制动作用','简略试验这里要求保压1 min，题干改成了1.5 min；100 kPa减压量未改错。')
add('dv-0172','driving-2012',15,'在长大下坡道前方的列检作业场需进行持续一定时间的保压试验时,应在列车制动机按全部试验方法试验后,自阀减压100kPa并保压3min,列车不得发生自然缓解。','持续一定时间的保压试验要求保压3 min，题干改成了1.8 min；不要与简略试验的1 min混淆。')
add('dv-0218','driving-2012',30,'单机(包括双机、专列回送的机车,下同)在自动闭塞区间紧急制动停车后,具备移动条件时司机须立即将机车移动不少于15m,再按照先防护后报告的原则,在轨道电路调谐区外使用短路铜线短接轨道电路,然后向就近车站值班员或列车调度员报告停车位置和原因。','所引原文要求具备移动条件时移动不少于15 m，题干改成了9 m；先防护后报告这一顺序未改错。')
add('U-N-J0047','statistics-2020',11,'报废机车:铁路局集团公司接到国铁集团机车报废批准文件,机务段按报废机调命令中规定的时分起取消配属。','取消配属的时分按报废机调命令规定，不能直接以铁路局接到批准文件的时刻代替。机构称谓按所引2020版原文保留。')
add('U-N-J0107','statistics-2020',10,'非配属机车:是指原配属关系不变,根据国铁集团电报命令由他局、段派至本局、段入助及临时加入支配(含长交路轮乘)的机车。','题干把“非配属机车”写成了“配属机车”；临时加入支配并不改变原配属关系。')
add('U-N-J0247','statistics-2020',10,'配属机车:根据国铁集团配属命令,拨交铁路局集团公司及机务段保管、使用,涂有局、段标志,并在资产台账内登记的机车,包括企业自购机车。','原文明写“包括企业自购机车”，题干写成“不包括”。')
add('U-N-J0287','statistics-2020',18,'无令解除擅自投入运用,自备用时起按运用机车统计。','不是只把超过24小时的部分按运用统计，而是从备用时起统计。')
add('U-N-J0119','statistics-2020',15,'路用工作:为担任路用、试验、救援、除雪、回送入厂列车及应急备用的机车。包括:1.牵引无动力机车及机械车辆的机车。2.因机车调拨、出租、助勤、出入厂、试运转(在检修中试运转除外)所开行的单机。3.固定驻在折返段及车站担任工作的机车,回段修理时往返所产生的单机。4.机车在外段、站发生故障,不能继续牵引列车,回段修理时所产生的单机。','原文把外段、站故障后回段修理所产生的单机列在“路用工作”下，不能仅因原来担当货运就按货运单机统计。')
# Every pending item was re-retrieved; only the explicit decisions above become verified.
fixed={e['id']:e for e in decisions};remaining=[]
for key in ['judgment-explanation-data','correction-data']:
 data=D[key]
 for e in data['entries']:
  if e['id'] in fixed:
   f=fixed[e['id']];meta=M[f['source']]
   e.update(status='verified_web',explanation=f['explanation'],correctedText=f['correctedText'],correctionScope='cited_rule',reviewedAt='2026-12-03',reviewScope='全待核对题关键词重检后人工核对原始PDF；PDF页码按实际定位',note='已核对所引规章版本的正文错因；原题、给定答案和学习记录保留。未据此确认2026考试指定版本。',sources=[dict(title=meta['title'],version=f['source'],locator='第'+str(f['article'])+'条 · PDF第'+'—'.join(map(str,f['pages']))+'页',url=f['url'],quote=f['quote'])],search='2026-12-03已核对所引规章PDF原文；资料版本与考试指定版本需分别确认。')
   for k in ['partialEvidence','sourceFound','comparisons']:e.pop(k,None)
  elif e.get('status')=='pending':
   e['search']='2026-12-03已按关键词重检题库及收录规章，尚未核实本题完整错因；这不表示该题没有答案。'
   if key=='judgment-explanation-data':remaining.append(e['id'])
 data['revision']='shiguang-unified-20261203-v10-r58-explanation-recheck'
 raw=re.sub(r'(<script[^>]*id="'+key+r'"[^>]*>).*?(</script>)',lambda m:m[1]+json.dumps(data,ensure_ascii=False,separators=(',',':'))+m[2],raw,flags=re.S)
raw=raw.replace('shiguang-unified-20261203-v10-r57','shiguang-unified-20261203-v10-r58')
(ROOT/'index.html').write_text(raw,'utf-8',newline='')
for name in ['sw.js','desktop.html']:
 p=ROOT/name;s=p.read_text('utf-8');s=s.replace('shiguang-unified-20261203-v10-r57','shiguang-unified-20261203-v10-r58');p.write_text(s,'utf-8',newline='')
(OUT/'decisions.json').write_text(json.dumps(decisions,ensure_ascii=False,indent=2),'utf-8')
(OUT/'remaining.json').write_text(json.dumps(remaining,indent=2),'utf-8')
print(json.dumps(dict(verified=len(decisions),remaining=len(remaining),actualPages={f['id']:f['pages'] for f in decisions})))
