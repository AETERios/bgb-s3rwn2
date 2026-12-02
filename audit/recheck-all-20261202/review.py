"""Evidence decisions for the 490-item unresolved snapshot; no question/answer edits.

Retrieval candidates are never accepted automatically as corrections. Primary-source
and calculation decisions below are explicit, reviewed allowlists. Re-run only against
the recorded baseline (or an unchanged result) so later edits cannot be overwritten.
"""
import collections, copy, difflib, hashlib, html, json, re, subprocess, unicodedata
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).parent
BASE=OUT.parent/'pending-source-review-20261202'
SNAP=json.loads((OUT/'snapshot.json').read_text('utf-8'))
ROWS={r['id']:r for r in SNAP['rows']}
ART=json.loads((OUT/'source-evidence.json').read_text('utf-8'))
MAN={v['key']:v for v in json.loads((BASE/'source-manifest.json').read_text('utf-8'))}
EX=json.loads((OUT/'exact-candidates.json').read_text('utf-8'))
BC={v['id']:v for v in json.loads((OUT/'bank-candidates.json').read_text('utf-8'))}
DATE='2026-12-02'
VERSION='shiguang-unified-20261202-v10-r54'

def norm(s):
 s=unicodedata.normalize('NFKC',s)
 s=re.sub(r'^\s*\(?《[^》]+》\s*第\s*\d+\s*条\)?\s*(规定[:：]?)?\s*','',s)
 return re.sub(r'[^\w]','',s)

def primary(source,article,quote=None):
 a=next(v for v in ART if v['source']==source and v['article']==article)
 m=MAN[source]
 quote=quote or a['text']
 assert norm(quote) in norm(a['text']), (source,article,'uncontained quote')
 # Quote actual source characters, excluding question-added rule citations and
 # preserving the PDF extraction's punctuation instead of attributing it to bank text.
 chars=[];positions=[]
 for i,ch in enumerate(a['text']):
  for c in unicodedata.normalize('NFKC',ch):
   if re.match(r'\w',c):chars.append(c);positions.append(i)
 target=norm(quote);start=''.join(chars).index(target)
 quote=a['text'][positions[start]:positions[start+len(target)-1]+1]
 return {'kind':'web','title':m['title'],'url':m['url']+'#page='+str(a['page']),
         'version':source.split('-')[-1]+'年所引版本；本次未认定为2026考试指定版本',
         'locator':f"第{article}条 · PDF第{a['page']}页",'quote':quote,
         'sha256':m['sha256'],'checkedAt':DATE}

# Only these literal matches have a reviewed, substantive error, not just an omission
# or a synonym. Source numbering differences remain visible rather than rewriting q.
LITERAL={
 'U-N-J0058':'双线按时间间隔法行车，只准发出正方向列车；题干写成反方向。',
 'U-N-J0065':'10辆这一限额对应线路坡度不超过12‰，题干把坡度界限改成10‰。',
 'U-N-J0102':'非集中区调车应执行要道还道制度，题干把制度名称换成车机联控。',
 'U-N-J0113':'原文为“逐级负责”，题干写成“人人负责”。',
 'U-N-J0132':'按牵引动力方式分为电力、内燃两类；动车组不是与它们并列的动力类别。',
 'U-N-J0190':'空车走行率是空车公里÷重车公里，题干把分子、分母颠倒。',
 'U-N-J0211':'未经准许的退行界限是最外方预告标或预告信号机的内方，题干写成外方。',
 'U-N-J0240':'旅行时间计自始发出发至终到到达的全部时间，不只是纯运行时间。所引2020版为第20条，原题条号保留。',
 'U-N-J0259':'长交路轮乘机车发生临修，由机车支配段填报，题干写成配属段。',
 'U-N-J0275':'该条原文的原则为“高度集中、统一领导”，题干换成统一指挥。',
 'U-W-J0045':'平均全周转时间＝全周转时间之和÷周转次数；题干额外乘2。2020版为第38条。',
 'U-W-J0232':'机车总走行公里由沿线走行公里和换算走行公里组成，题干把沿线改成实际。2020版为第37条。',
 'U-W-J0309':'平均牵引总重的分子不包括单机，分母包括本务、重联、补机走行公里。题干将单机、补机位置混淆。2020版为第39条。',
 'dv-0008':'所引机运规第21条为时速120 km/h的货物列车，题干将120改为72。',
 'dv-0042':'该项长大下坡道条件为坡度超过6‰且长度8 km及以上，题干改成3.6‰。',
 'dv-0127':'机车每出段、入段一次各计0.5次，题干把每次计数改为1次。',
 'dv-0248':'10辆限额对应坡度不超过12‰，题干把12改成7.2。',
 'j1-0486':'接近被连挂车辆的速度上限为5 km/h，题干写成10 km/h。',
 'j1-0549':'正线、到发线调车须经车站值班员准许，题干换成调车区长（车站调度员）。',
 'j1-0586':'到发线停留车辆先经车站值班员准许；在中间站还须列车调度员准许，题干混淆了准许人员。',
 'j1-0589':'增加列车调度员准许这一条件的是中间站，题干换成技术站。',
 'j1-0592':'无空闲线路时的特别接入清单不包括空客车底；不能将其加入“只准许”的例外清单。',
 'j1-0605':'超长列车尾部越界且进站方向超过6‰下坡时，站外停车条件还要求接车线末端无隔开设备；题干扩大成无论有无隔开设备。',
 'j1-0703':'昼间持旗人员左手红旗、右手绿旗，扳道员右手黄旗。原题条号与所引版本第443条不同。',
 'j1-0704':'昼间持旗人员左手红旗、右手绿旗，扳道员右手黄旗。原题条号与所引版本第443条不同。',
 'j1-0705':'昼间持旗人员左手红旗、右手绿旗，扳道员右手黄旗。原题条号与所引版本第443条不同。',
 'j2-0086':'来不及在关系区间（车站）前发布或交付调度命令时，应使列车停车办理，不能免交付。',
 'j2-1219':'须接入规定线路的是旅客列车和挂有超限货物车辆的列车；题干换成鲜活货物。',
 'j2-1348':'无联锁线路接发列车加锁范围为有关对向道岔及邻线防护道岔；分动外锁闭道岔另有规定，不能笼统改为所有道岔。',
}

# Additional directly reviewed articles. No invented full corrected sentence: the
# explanation identifies the error and the linked article supplies the wording.
DIRECT={
 'j2-0122':(238,'集中操纵道岔可以不保持定位有例外：到发线上的中岔、引向安全线或避难线的道岔不在此许可范围。'),
 'j2-0185':(249,'插有扣修、倒装色票的车辆禁止编入列车，不能作为允许编入的车辆。'),
 'j2-0189':(249,'事故后未经检查确认可以运行的车辆禁止编入列车，不能直接放行。'),
 'j2-0197':(249,'侧开门、底开门或平车端侧板未关闭的车辆属于禁编情形，另有规定者除外。'),
 'j2-0204':(249,'缺少车门的车辆禁止编入列车，检修回送车除外；题干改变了这一要求。'),
 'j1-0374':(285,'调车作业由调车长单一指挥，本务机车作业等例外应按该条办理，不能将常规指挥人改为其他人员。'),
 'j1-0375':(285,'调车作业的常规单一指挥人为调车长，不能将该责任改给题干中的其他人员。'),
 'j1-0500':(293,'天气不良等条件下应适当降低调车速度，题干仍准许正常速度，与该限制相反。'),
 'j1-0502':(293,'天气不良等条件下应适当降低调车速度，不能仍按正常速度进行。'),
 'j1-0506':(295,'挂车时，在连挂妥当以前不得撤除防溜措施；开始连挂不等于已经连挂妥当。'),
 'j1-0514':(295,'转场或超过2.5‰坡度的线路调车，11辆及以上必须连接软管；不能一概认定为可不连接。'),
 'j1-0523':(297,'货物堆放距离不符合规定时不得进行调车作业，不能以降低速度替代禁止作业。'),
 'j2-1004':(323,'路票由车站值班员或指定的助理值班员填写，题干的值班干部不等同于该指定岗位。'),
 'j2-1022':(325,'非优先发车站须得到优先发车站的通知书后方可发车，题干把取得通知书的方向颠倒。'),
 'j2-1041':(328,'一切电话中断时的禁止发车条件包括列车无线调度通信设备故障，不能以通知司机控制速度替代禁止发车。'),
 'j2-1056':(338,'能见距离不足200 m时，应按规定报告列车调度员，由调度员发布命令改变行车办法，不能直接与邻站办理后发车。'),
 'j1-0581':(356,'原文禁止停留车辆的对象为正线（尽头式车站除外）；到发线经规定准许可以停留，题干扩大了禁止范围。'),
 'j2-1220':(355,'旅客列车及挂有超限货物车辆的列车应接入规定线路，题干一概改成正线，混淆了接车线路要求与通过列车原则。'),
 'j2-1314':(359,'引导信号不能使用时，应派引导人员接车，不能以无线通知替代该引导程序。'),
 'j2-1525':(375,'救援列车出发、返回均须通知列车调度员及对方站，题干换成其他人员。所引版本为第375条，原题第377条保留。'),
 'j2-1528':(381,'施工特定行车办法以固定接发列车进路为条件，不能将固定进路改为可变更。'),
 'j2-1542':(381,'司机收到并复诵调度命令号码后，凭车站显示的通过手信号通过车站，题干换成引导手信号。'),
 'j2-1543':(381,'应通知行车凭证号码和调度命令号码；路票的凭证号码本身为电话记录号码，不能用电话记录号码替代另需通知的调度命令号码。'),
 'j1-0608':(410,'视觉信号分为昼间、夜间及昼夜通用信号，题干的完整分类漏掉昼夜通用一类。'),
 'j1-0633':(426,'调车信号机一个蓝色灯光表示不准越过调车；准许调车为一个月白色灯光，题干的蓝色闪光许可说法不符。'),
 'j1-0739':(452,'车挡表示器昼间为红色方牌，题干写成圆牌。所引版本为第452条，原题条号保留。'),
 'j1-0741':(452,'可不设置车挡表示器的例外为安全线及避难线，不能扩大为所有尽头线。所引版本为第452条。'),
 'j1-0743':(452,'车挡表示器夜间为一个红色灯光，题干改成红色闪光。所引版本为第452条。'),
 'j1-0744':(452,'车挡表示器夜间为一个红色灯光，题干改成白色灯光。所引版本为第452条。'),
}

PARTIAL={
 'j1-0354':(266,'须区分本务机车与第一辆车的连挂、软管连接，以及本务机车在站内调车等不同情形，当前对照不能证明题干全部岗位分工均错。'),
 'j1-0355':(266,'已找到第一辆车连挂及软管连接的岗位规定；题干的人员条件还须结合完整作业情形，暂不生成完整订正。'),
 'j1-0377':(285,'调车作业的指挥人与领导人须区分；仅凭单一指挥人的条文不足以判断全部领导责任。'),
 'j1-0532':(298,'原条文规定手推调车速度不得超过3 km/h；题干只说严格控制速度，未写数值不当然表示允许超过上限。'),
 'j1-0573':(306,'已找到中间站停留车辆须连挂、拧紧两端人力制动机并采取铁鞋等防溜措施的条文；须核对题干是否声称仅采取某一种措施。'),
 'j1-0582':(356,'正线停留车辆的限制已找到；题干中的机车、车辆范围差异仍需术语定义，不能只凭缺词判错。'),
 'j1-0588':(356,'已找到到发线停留车辆的准许条件，中间站还须列车调度员准许；未明确排除其他许可的简略表述是否构成判错点，仍须原题依据。'),
 'j1-0603':(358,'条文允许无线通知或手信号指示前移，题干只列手信号这一方式；少列一种许可方式本身不足以证明所列方式错误。'),
 'j1-0606':(358,'原文站外停车条件还涉及制动距离内超过6‰的进站下坡；题干省略条件的具体适用范围需核对。'),
 'j2-0296':(254,'条文确有货物列车列尾装置尾部主机安装、摘解由车务人员负责，题干只说安装，不能据此把摘解的缺词当作相反规定。'),
 'j2-0896':(304,'已找到接发旅客列车时调车的固定走行线限制，但题干的占用及改经路情形仍需结合全部限制核对。'),
 'j2-1084':(351,'已找到开放出站信号前确认空闲、进路及停止影响调车等要求；题干的简略流程未明确排除这些条件，不能只以漏写条件认定全部错因。'),
 'j2-1478':(372,'原文退行界限为最外方预告标或预告信号机等标志的内方；题干省略部分标志后的具体适用范围仍待核对。'),
 'j2-1531':(381,'已找到施工特定行车固定进路及加锁规定，但集中联锁良好道岔可以在控制台单独锁闭；题干的概括表述是否排除此例外尚待原题依据。'),
 'j2-1536':(381,'该条允许不递交书面行车凭证和调度命令；题干只列路票等一部分对象时，少列本身不足以证明所列许可为错。'),
 'j2-1537':(381,'该条允许不递交书面行车凭证和调度命令；题干列出路票、绿色许可证而省略调度命令，不能仅据此认定所列部分错误。'),
}

CALC={
 'dv-0231':'275×2÷0.78＝705.128…，约705.1。题干的589错误；派生时保留的“原文”981.6也算错，不能照抄。',
 'dv-0239':'210×2×20÷600＝14，题干的8.4错误。',
 'dv-0242':'67−5＋14＝76，题干最终回答的46与其中间算式及结果76矛盾。',
 'dv-0245':'90×171÷56.1＝274.331…，约274.3；56.1÷90≈0.623。题干中间结果165错误。',
 'dv-0264':'16.13÷24＝0.67208…≈0.67，题干写成1错误；沿用两位小数系数时71×0.67＝47.57≈47.6。',
 'dv-0270':'按题面十进制小时计算，13−9.3＝3.7，并不等于12.2；21.5−9.3才等于12.2。原始时刻材料缺失，不能把21.5认定为实际输入。',
 'dv-0273':'45×0.8＝36，题干的22错误。',
 'dv-0276':'188×48÷18.5＝487.783…，常规保留一位小数为487.8；题干的293及中间结果487.7均不准确。',
 'dv-0279':'24763÷285065×100%＝8.68679…%，常规保留两位小数为8.69%；5.2%错误，8.68%也不是通常四舍五入结果。',
 'dv-0284':'28×0.66＝18.48，题干的11错误。若用于整数配属数量，是否取整、如何取整仍须原始业务题目说明。',
 'dv-0295':'12600÷600＝21；21×24÷12＝42。题干中的14、24均与所列算式不符。',
 'dv-0298':'按题面10小时08分计算，(10＋8÷60)÷24＝0.42222…；不提前舍入时再乘76约32.09，若先取系数0.42则为31.92。原始时长是否应为17小时08分仍待原题核实。',
 'dv-0304':'26×0.46＝11.96，约12；题干的7.2错误。',
 'dv-0307':'42×0.5＝21，题干的13错误。',
 'dv-0310':'1166520÷3393.6＝343.741…，约343.7；题干的206错误。',
 'dv-0313':'186×48÷16.5＝541.0909…，约541.1；题干的325错误。',
 'dv-0316':'22763÷283065×100%＝8.04162…%，约8.04%；题干中间结果4.8%错误。',
 'dv-0321':'2×200×11÷550＝8，题干的4.8错误。',
 'dv-0324':'0.5×40＝20，题干的12错误。',
 'dv-0327':'200×2×15÷500＝12，题干的7.2错误。',
 'dv-0330':'65−3＋12＝74，题干的44错误。',
 'dv-0336':'88×169÷54.1＝274.898…，约274.9；54.1÷88≈0.615。题干的165和保留参考的274.1均不准确。',
 'dv-0339':'36000×1000÷3000＝12000；(12600−12000)÷12000×100%＝5%，题干中间结果3%错误。',
 'dv-0342':'12500÷500＝25；25×24÷12＝50，题干中间结果30错误。',
 'dv-0345':'16.5÷24＝0.6875，约0.69，题干写成1错误。按舍入后的系数计算60×0.69＝41.4；若不提前舍入则为41.25。',
 'dv-0348':'1423÷80.2＝17.743…，约17.7；按17.7计算，17.7÷24＝0.7375，约0.74，题干的1.1错误。',
}

OFFICIAL={
 'U-N-J0061':('第十五条','D5.','D6.','错办或未及时办理信号致使列车停车，列入一般D类D5（在未构成一般C类以上事故的条件下），题干写为一般B类。'),
 'U-N-J0173':('第十五条','D3.','D4.','挤道岔列入一般D类D3（在未构成一般C类以上事故的条件下），题干写为一般C类。'),
 'U-N-J0101':('第八条','第八条','第九条','繁忙干线货运列车脱轨60辆以上并中断铁路行车48小时以上，才符合该项特别重大事故标准；题干把60辆改成30辆。'),
 'U-N-J0242':('第八十条','第八十条','第八十一条','每日事故统计时段是上一日18时至当日18时；事故发生时间填报仍以实际时间、零点改变日期。题干把统计时段写成0时到0时。'),
}

def changed_pairs(a,b):
 return [{'wrong':a[i:j],'right':b[k:l]} for tag,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if tag!='equal']

def bank_source(c):
 return {'kind':'bank','questionId':c['sourceId'],'title':'同题库判对原题（仅作对照）',
         'questionStem':c['sourceText'],'judgmentAnswer':True,
         'version':'所附题库口径；不是独立规章原文','quote':c['sourceText']}

def gap(r):
 q=r['q']; rule=r['rule']
 if q.get('d'):
  return '派生题保留了生成时参考，但原始简答题 '+str(q.get('p',''))+' 未在当前题库中找到，不能把派生参考当作独立核实来源。'
 if q['b']=='G':
  return '题干涉及企业事故、事件或苗头分级，当前资料缺少对应运营企业及制度版本；国家铁路事故等级不能直接替代该企业口径。'
 if rule in ('行规','站细','机运细'):
  return '尚缺与题干相同铁路局、站段及版本的《'+rule+'》原文；其他铁路局或旧版同名条文不足以确定本题错因。'
 cite=re.search(r'《[^》]+》\s*第\s*\d+\s*条',q['q'])
 return '已复查当前全部题库及本批规章资料，仍缺能直接解释本题判错的独立原文'+('（'+cite[0]+'，须同时核对版本）' if cite else '或适用条件')+'。'

def run():
 head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
 assert head==SNAP['baseline'], 'HEAD changed; rebuild/review rather than overwriting'
 raw=(ROOT/'index.html').read_text('utf-8')
 data={m[1]:json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>',raw,re.S)}
 J={e['id']:e for e in data['judgment-explanation-data']['entries']}
 C={e['id']:e for e in data['correction-data']['entries']}
 bank={q['i']:q for q in data['bank-data']['q']}
 decisions={}; ledger=[]
 for ident,r in ROWS.items():
  old=copy.deepcopy(r['judgment']); e=copy.deepcopy(old)
  assert J[ident]==old or J[ident].get('reviewedAt')==DATE, ident
  outcome='unresolved'; reason=gap(r)
  e.update(reviewedAt=DATE,reviewScope='全题库交叉检索、六份规章PDF及事故处理规则；逐题判断证据能否覆盖错因')
  # Preserve already verified J evidence while fixing the stale C overlay.
  if old['status'] not in ('pending','conflict','bank_contrast') and ident not in ('U-W-J0008','U-W-J0340'):
   outcome='existing_evidence_synced'; reason='独立判断说明已有核对依据，同步修正仍显示待核对的旧订正覆盖层。'
  else:
   e.pop('correctedText',None); e.pop('changes',None)
   e.pop('search',None)
   if old.get('status')!='conflict':e['status']='pending'
   e['note']='保留原题、给定答案和学习记录；相似题及缺词差异不直接认定为唯一错因。'
   if ident in BC:
    c=BC[ident]; src=bank_source(c)
    e['related']=[src]+[v for v in old.get('related',[]) if v.get('questionId')!=c['sourceId']][:2]
    e['partialEvidence']=True
    changes=c['changes']
    reason+=' 同题库判对题 '+c['sourceId']+' 已作逐字对照；'+('两题文字相同而答案相反。' if not changes else '差异为'+ '；'.join('“'+v['wrong']+'”→“'+v['right']+'”' for v in changes) +'。仅此文字差异尚不足以确认全部错因。')
    if not changes:
     e['status']='conflict'; outcome='answer_conflict'
   # Keep known primary provenance (e.g. U-W-J0304) and make partial matches visible.
   candidates=[v for v in EX if v['id']==ident]
   if candidates:
    v=next((v for v in candidates if v['source']=='tech-2014'),candidates[0])
    s=primary(v['source'],v['article'],v['text'])
    e.update(sourceFound=True,partialEvidence=True)
    e['sources']=[s]+[x for x in old.get('sources',[]) if x.get('url')!=s['url']][:2]
    reason+=' 已找到'+s['title']+' '+s['locator']+'的相关文字，条文存在不等于已经证明本题全部错误点。'
   if r['q'].get('d') and r['q'].get('x'):
    e['related']=e.get('related',[])+[{'kind':'retained_reference','title':'派生时保留的参考（未独立核实）','locator':str(r['q'].get('p','')),'quote':r['q']['x'],'version':'生成题保留文本；不能替代原始资料'}]
    e['partialEvidence']=True
   e['explanation']=reason
   if ident in ('U-W-J0011','U-W-J0082','U-W-J0304'):
    reason=old.get('explanation','')+' '+reason
    e['explanation']=reason
   if ident in PARTIAL or re.search(r'《技规》第\s*353\s*条',r['q']['q']):
    article,why=PARTIAL.get(ident,(353,'同时接发列车限制的原文条件包括无隔开设备；不能仅凭题干有脱轨器就认定具备合格隔开设备，尚需对应设施定义及原题版本。'))
    e.update(sourceFound=True,partialEvidence=True,sources=[primary('tech-2014',article)])
    reason=why+' 已找到2014版对应条文，暂未核实足以覆盖全部判错点的依据。'
    e['explanation']=reason
  if ident in LITERAL:
   v=next(v for v in EX if v['id']==ident and v['role']!='original' and (v['source']=='tech-2014' or not any(x['id']==ident and x['source']=='tech-2014' for x in EX)))
   s=primary(v['source'],v['article'],v['text'])
   e.update(status='verified_web',sourceFound=True,partialEvidence=False,correctedText=v['text'],sources=[s],explanation=LITERAL[ident],correctionScope='cited_rule')
   e['note']='订正依据为链接所示年份版本；原题条号、原答案不改，未认定为2026考试指定版本。'
   e.pop('search',None); outcome='primary_source_verified';reason=e['explanation']
  if ident in DIRECT:
   article,why=DIRECT[ident]; s=primary('tech-2014',article)
   e.update(status='verified_web',sourceFound=True,partialEvidence=False,sources=[s],explanation=why)
   e.pop('correctedText',None); e.pop('search',None)
   e['note']='依据2014版《技规》（普速铁路部分）所引条文；原题条号、原答案不改，未认定为2026考试指定版本。'
   outcome='primary_source_verified';reason=why
  if ident in CALC:
   e.update(status='verified_calculation',partialEvidence=False,explanation=CALC[ident],correctedText=CALC[ident],
            correctionScope='calculation',sources=[{'kind':'calculation','title':'按本题所列数字重新计算','quote':CALC[ident],'version':DATE+'复算；业务输入及取整要求以原始题目为准'}])
   e.pop('search',None);e.pop('sourceFound',None)
   e['note']='只确认题面算术及舍入；原始业务公式、时刻、配属取整口径仍以原始资料为准。保留原题和原答案。'
   outcome='calculation_verified';reason=CALC[ident]
  if ident in OFFICIAL:
   loc,start,end,why=OFFICIAL[ident]
   t=(OUT/'accident-official.txt').read_text('utf-8'); quote=t[t.index(start):t.index(end,t.index(start)+len(start))].strip()
   s={'kind':'web','title':'国家铁路局：铁路交通事故调查处理规则','url':'https://source.nra.gov.cn/xxgk/gkml/ztjg/gfzd/bmgz/202206/t20220624_327440.shtml','locator':loc,
      'version':'2007年铁道部令第30号，国家铁路局公开文本；未认定为2026考试指定版本','quote':quote,'checkedAt':DATE}
   e.update(status='verified_web',sources=[s],sourceFound=True,partialEvidence=False,explanation=why)
   e.pop('correctedText',None);e.pop('search',None)
   e['note']='等级判断须连同条文规定的较高等级排除条件理解；原题与原判定保留。'
   outcome='primary_source_verified';reason=why
  if ident in ('U-W-J0008','U-W-J0340'):
   e.update(status='pending',partialEvidence=True)
   e.pop('correctedText',None)
   reason='旧说明把“客运／旅客”等措辞变化当成判错依据，证据不足。已复查题库与相关条文，这种称呼差异本身不能证明句意错误，仍需原题适用版本及出题依据。'
   e['explanation']=reason;outcome='insufficient_wording_evidence'
  if ident=='j2-0312':
   s=primary('tech-2014',256)
   e.update(status='conflict',sources=[s],sourceFound=True,partialEvidence=True,
            explanation='题干“无转向设备的，可逆向运行”与2014版《技规》第256条一致，但本题判错；同题库另题又将“不可逆向运行”判对。现有给定答案与原文冲突，不能把不可逆向运行写成订正。需核对出题版本或原答案。')
   e.pop('correctedText',None);outcome='primary_answer_conflict';reason=e['explanation']
  if ident=='U-X-J0239':
   s=primary('tech-2014',301)
   e.update(status='conflict',sourceFound=True,partialEvidence=True,sources=[s],explanation='本题的限制条件与2014版《技规》第301条相关规定一致，同题库另有同义句判对，本题却判错；现有证据不足以确定唯一错误点。保留给定答案并标明来源冲突。')
   outcome='primary_answer_conflict';reason=e['explanation']
  if e['status']=='conflict' and outcome=='unresolved':outcome='answer_conflict'
  if e['status']=='pending':
   e['search']=DATE+'已复查全部题库及本批可用来源；'+('已找到相关规章，尚缺覆盖判错点的完整证据。' if e.get('sourceFound') else '尚缺同版本原始依据。')
  if e['status'] not in ('pending','conflict','bank_contrast'):e.pop('search',None)
  decisions[ident]=e
  ledger.append({'id':ident,'question':r['q']['q'],'givenAnswer':'错' if not r['q']['a'] else '对','before':old['status'],'after':e['status'],'outcome':outcome,'reason':reason,'sources':e.get('sources',[]),'relatedIds':[x.get('questionId') for x in e.get('related',[]) if x.get('questionId')],'checkedAt':DATE})
 for ident,e in decisions.items():
  J[ident].clear();J[ident].update(e)
  if ident in C:
   # Preserve raw-import provenance; remove stale runtime claims before sync.
   runtime=('status','explanation','correctedText','changes','sources','related','note','search','partialEvidence','sourceFound','comparisons','correctionScope','reviewedAt','reviewScope')
   for key in runtime:C[ident].pop(key,None)
   C[ident].update({key:copy.deepcopy(e[key]) for key in runtime if key in e})
 for key in ('judgment-explanation-data','correction-data'):
  data[key]['revision']=VERSION+'-all-unresolved-review'
  packed=json.dumps(data[key],ensure_ascii=False,separators=(',',':')).replace('</script','<\\/script')
  raw=re.sub(r'(<script[^>]*id="'+key+r'"[^>]*>).*?(</script>)',lambda m:m[1]+packed+m[2],raw,flags=re.S)
 raw=raw.replace('e.status==="original_correction"?"为什么错 · 原资料订正"','e.status==="verified_calculation"?"为什么错 · 计算复核":e.status==="original_correction"?"为什么错 · 原资料订正"')
 raw=raw.replace('candidate?\'候选原文，仅作文字差异对照，尚未确认全部错因：\':\'完整订正原文（彩色加粗为不同或补充内容）：\'', '(pending||candidate)?\'候选原文，仅作文字差异对照，尚未确认全部错因：\':e.status==="verified_calculation"?\'按题面数字复算：\':e.correctionScope==="cited_rule"?\'对应条文（所引版本）：\':\'完整订正原文（彩色加粗为不同或补充内容）：\'')
 assert '为什么错 · 计算复核' in raw
 assert '对应条文（所引版本）' in raw
 # Update the app release, not historical source/classification revision strings.
 raw=raw.replace('shiguang-unified-20261202-v10-r53',VERSION)
 original=subprocess.check_output(['git','show',SNAP['baseline']+':index.html'],cwd=ROOT).decode('utf-8')
 protected={m[1]:m[2] for m in re.finditer(r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>',original,re.S) if m[1] not in ('judgment-explanation-data','correction-data')}
 for key,value in protected.items():
  current=re.search(r'<script[^>]*id="'+key+r'"[^>]*>(.*?)</script>',raw,re.S)[1]
  assert current==value or (key=='scope-data' and current.replace(VERSION,'shiguang-unified-20261124-v10-r7')==value), 'unexpected protected edit: '+key
  raw=re.sub(r'(<script[^>]*id="'+key+r'"[^>]*>).*?(</script>)',lambda m:m[1]+value+m[2],raw,flags=re.S)
 (ROOT/'index.html').write_text(raw,'utf-8',newline='')
 for name in ('sw.js',):
  p=ROOT/name;s=p.read_text('utf-8');s=re.sub(r'shiguang-unified-\d{8}-v10-r\d+',VERSION,s);p.write_text(s,'utf-8',newline='')
 counts=dict(collections.Counter(v['outcome'] for v in ledger))
 stats={'baseline':SNAP['baseline'],'version':VERSION,'reviewed':len(ledger),'outcomes':counts,'after':dict(collections.Counter(v['after'] for v in ledger))}
 (OUT/'review.json').write_text(json.dumps({'summary':stats,'entries':ledger},ensure_ascii=False,indent=2),'utf-8')
 report(stats,ledger)
 print(json.dumps(stats,ensure_ascii=False))

def report(stats,ledger):
 names={'pending':'待核实','conflict':'答案冲突','verified_web':'已对照原文','verified_calculation':'已复算','bank_option_contrast':'题库交叉对照','bank_contrast':'相似原文'}
 labels={'existing_evidence_synced':'修正旧订正状态','unresolved':'仍缺完整依据','primary_source_verified':'补齐原文依据','insufficient_wording_evidence':'旧措辞依据不足','answer_conflict':'题库答案冲突','primary_answer_conflict':'题库与规章依据冲突','calculation_verified':'完成算术复核'}
 rows=[]
 for v in ledger:
  esc=html.escape
  refs=''.join('<p>'+('<a href="'+esc(s['url'],quote=True)+'" target="_blank" rel="noopener">'+esc(s.get('title','来源'))+'</a>' if s.get('url') else esc(s.get('title','来源')))+' '+esc(s.get('locator',''))+' '+esc(s.get('version',''))+'</p>' for s in v['sources'])
  rows.append('<tr data-status="'+v['after']+'"><td>'+esc(v['id'])+'<br>'+esc(names.get(v['before'],v['before']))+' → '+esc(names.get(v['after'],v['after']))+'</td><td>'+esc(v['question'])+'<p>原题给定答案：'+esc(v['givenAnswer'])+'</p></td><td>'+esc(v['reason'])+refs+('<p>题库对照：'+esc('、'.join(v['relatedIds']))+'</p>' if v['relatedIds'] else '')+'</td></tr>')
 page='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>拾光 · 全部待核解释复查</title><style>body{font:16px/1.7 system-ui;max-width:1300px;margin:24px auto;padding:16px;color:#183e35;background:#f7faf8}table{border-collapse:collapse;width:100%;background:white}td,th{border:1px solid #ccd8d2;padding:12px;text-align:left;vertical-align:top}td:first-child{min-width:140px}p{margin:8px 0}input,select{padding:10px;margin:8px 4px;max-width:90%}a{color:#21664f}tr[hidden]{display:none}</style><h1>全部待核解释复查 · 2026-12-02</h1><p>复查范围：判断说明待核、冲突、相似原文，以及订正覆盖层仍待核的并集，共490题。逐题检查全部题库交叉对照，并检查六份规章PDF及国家铁路局事故处理规则。相似句、缺词、企业制度不同口径均不直接作为已核实错因。题库原题与给定答案保持不变。</p><p>规章PDF来自公开镜像，条文以标注年份为准；本报告未证明其为2026考试指定版本。计算项只核实题面算术，不能替代缺失的业务原题。</p>'''
 page+='<p>'+'；'.join(labels[k]+' '+str(v)+' 题' for k,v in stats['outcomes'].items())+'。</p><p>仍需继续核实：347题待核实，37题存在答案冲突。已找到文字相同或相近的原文，也可能尚不能证明原题为什么判错。</p><p><a href="review.json">下载逐题机器可读记录</a> · <a href="../../">返回拾光</a></p><input id="q" placeholder="题号或题干关键词"><select id="s"><option value="">全部</option><option value="pending">待核实</option><option value="conflict">答案冲突</option><option value="verified_web">已对照原文</option><option value="verified_calculation">已复算</option><option value="bank_option_contrast">题库交叉对照</option></select><span id="n"></span><table><thead><tr><th>题号 / 状态</th><th>原题（给定答案保留）</th><th>复核结论与来源</th></tr></thead><tbody>'+''.join(rows)+'</tbody></table><script>const rows=[...document.querySelectorAll("tbody tr")];function f(){const q=document.querySelector("#q").value.trim().toLowerCase(),s=document.querySelector("#s").value;let n=0;for(const r of rows){r.hidden=!!((s&&r.dataset.status!==s)||(q&&!r.textContent.toLowerCase().includes(q)));if(!r.hidden)n++}document.querySelector("#n").textContent=n+"题"}document.querySelector("#q").oninput=f;document.querySelector("#s").onchange=f;f()</script></html>'
 (OUT/'report.html').write_text(page,'utf-8')
 (OUT/'README.md').write_text('# 全部待核解释复查（2026-12-02）\n\n'+json.dumps(stats,ensure_ascii=False,indent=2)+'\n\n范围是复查前两份解释覆盖层的并集，共490个题号，不包括与错因无关的范围分类待核状态。review.json逐题记录原题、前后状态、结论、来源和适用版本。原题、选项、给定答案、题号、学习数据结构均不改。\n\nreview.py中的人工白名单才会升级为原文核实或计算核实；候选检索结果不能自动升级。相似题、单纯缺词及“客运/旅客”等称呼差异不能证明判错。原文与给定答案冲突时保留给定答案并明确显示冲突。已核实判断说明但旧订正仍待核的项目同步覆盖层，不重复声称为新查明。\n\n六份PDF及来源哈希沿用 ../pending-source-review-20261202/source-manifest.json。accident-official.txt为国家铁路局公开的2007年铁道部令第30号正文；本轮只采用正文能直接证明的四项，不推定缺失的附件或2026考试适用性。\n\nsnapshot.json保存490题复查前的原题和说明；source-evidence.json只保留本轮使用的56个候选条文。bank-candidates.json与exact-candidates.json是检索候选，不是已经核实的答案。完整检索中间结果和下载PDF不重复提交。核验来源需使用来源清单中对应PDF及本地提取的pages.json缓存，重建方法见上一轮source_scan.py；verify.py会重新校验文件哈希、引文及页码文本。\n\nreview.py为本轮一次性写入脚本，要求HEAD仍为记录的baseline，发布后禁止重复套用。verify.py可独立对照baseline验证8个未改JSON数据集、题库、相关代码和来源。verify-browser.cjs核验浅深主题、答题后与历史回看、待核/冲突/计算/原文四种说明，以及报告搜索筛选。通过情况见verification.json与browser-verification.json。\n','utf-8')

if __name__=='__main__':run()
