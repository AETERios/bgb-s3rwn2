"""Apply reviewed explanations only; preserve question bank and user state code."""
import copy,hashlib,json,re,subprocess,sys
from pathlib import Path
from inspect_cases import ROOT,datasets,s
sys.stdout.reconfigure(encoding='utf-8')
OUT=Path(__file__).parent
REV='reported-judgments-20261201-r50'
BANK={q['i']:q for q in datasets['bank-data']['q']}
DISPATCH='https://jacksing.top/upload/sucai/%E3%80%8A%E9%93%81%E8%B7%AF%E6%9C%BA%E8%BD%A6%E8%B0%83%E5%BA%A6%E8%A7%84%E5%88%99%E3%80%8B-%E9%93%81%E6%80%BB%E6%9C%BA%E8%BE%86%20%5B2017%5D%20323%E5%8F%B7.pdf'
OPERATION='https://jacksing.top/upload/sucai/%E3%80%8A%E9%93%81%E8%B7%AF%E6%9C%BA%E8%BD%A6%E8%BF%90%E7%94%A8%E7%AE%A1%E7%90%86%E8%A7%84%E5%88%99%E3%80%8B-%E9%93%81%E6%80%BB%E8%BF%90%20%5B2015%5D%20314%E5%8F%B7.pdf'
NOTE='按所引资料版本核对；未据此认定为本次考试审定版本或2026年现行规定。原题和给定答案保留。'
def pdf(quote,locator):
 return dict(kind='web',title='《铁路机车调度规则》铁总机辆〔2017〕323号',url=DISPATCH+'#page=7',locator=locator,version='2017版；原件公开镜像，非发布机关网站',quote=quote)
def bank_source(i):
 q=BANK[i]
 return dict(kind='bank',questionId=i,title=q['t'],quote=q['x'],version='所附竞赛题库给定答案还原原文')
def resolved(i,explanation,corrected,changes,sources,status='verified_web'):
 return dict(id=i,expectedStem=BANK[i]['q'],status=status,explanation=explanation,correctedText=corrected,changes=[dict(wrong=a,right=b) for a,b in changes],sources=sources,note=NOTE,reviewRevision=REV)
rows=[]
rows.append(resolved('U-W-J0231','错在停留时间的归类。因机务责任影响调车作业的时间应计入“机务停留时间”，不是“车务停留时间”；机务停留时间也不只包括技术作业和交接班两项。',
 '(《机统规》第22条) 专用调车机车停留时间中，机务停留时间为机车技术作业、交接班作业及因机务责任影响调车作业时间；车务停留时间为除机务停留时间以外的停留时间。',
 [('因机务责任影响调车作业时间为车务停留时间','因机务责任影响调车作业时间计入机务停留时间')],[bank_source('U-X-F0377'),bank_source('U-X-F0378')],status='verified_bank'))
rows.append(resolved('U-W-J0055','错在表号：“机车检修计划”对应“机调2”，不是“机调3”；机调3是机车运用检修情况。第12条第（四）、（五）项可直接对照。',BANK['U-W-J0055']['q'].replace('(机调3)','(机调2)'),[('机调3','机调2')],[pdf('根据机车检修计划（机调2）组织机车按时入厂、段检修，掌握机车检修进度。','第12条第（四）项；PDF第7页（印刷页7）')]))
rows.append(resolved('U-W-J0241','两个表号写反了：机车运用检修情况是“机调3”，救援列车动态是“机调4”。',BANK['U-W-J0241']['q'].replace('机调4','TEMP').replace('机调3','机调4').replace('TEMP','机调3'),[('机车运用检修情况（机调4）','机车运用检修情况（机调3）'),('救援列车动态（机调3）','救援列车动态（机调4）')],[pdf('掌握本局管内机车运用检修情况（机调3）、救援列车动态（机调4），发布机车相关调度命令。','第12条第（五）项；PDF第7页')]))
rows.append(resolved('U-W-J0318','错在回送动态的表号：应为“机调5”，不是“机调3”。',BANK['U-W-J0318']['q'].replace('机调3','机调5'),[('机调3','机调5')],[pdf('及时安排机车回送，掌握回送动态（机调5），协调解决回送不畅问题，并报告总公司机车调度。','第12条第（七）项；PDF第7页')]))
rows.append(dict(id='U-W-J0082',expectedStem=BANK['U-W-J0082']['q'],status='pending',explanation='本题给定答案为“错误”，但目前还不能确认完整错因。已核对2015版《机运规》第49条：其原文确为“最低一级修程”，不能把本题的“最低”猜改为“最高”。本题引用的是地方《机运细》第34条，仍须核对该版本关于“三日内”和“十日内”及交接程序的完整规定。',sources=[dict(kind='web',title='《铁路机车运用管理规则》铁总运〔2015〕314号',url=OPERATION+'#page=20',locator='第49条；PDF第20页，仅作相关条款参考',version='2015版国铁规则；不能代替本题地方《机运细》第34条',quote='调拨机车应由调出段负责按其最低一级修程范围和相应工艺标准做一次整修，并由交接双方共同提出整修项目，交配属段技术科和驻段验收室备案。')],note='2026-12-01复核：相关原件未覆盖本题全部条件，暂不生成完整订正句。',reviewRevision=REV))
rows.append(dict(id='U-W-J0011',expectedStem=BANK['U-W-J0011']['q'],status='pending',explanation='本题给定答案为“错误”，但尚未找到与本题同局、同版本《行规》第35条对应的完整原文。需要核对“交路区段内”“挂车一次”“三个车站作业”这些条件，现有证据不足以确定具体哪一处错误，不能直接把“三个”改为其他数字。',sources=[],note='2026-12-01已重新检索题库题干、选项、竞赛资料及公开资料；仍缺本题对应版本原文。',reviewRevision=REV))
for row in rows:
 assert BANK[row['id']]['q']==row['expectedStem']
 update={k:v for k,v in row.items() if k!='expectedStem'}
 for name in ['correction-data','judgment-explanation-data']:
  data=datasets[name]
  matches=[e for key in ['entries','verifiedEntries'] for e in data.get(key,[]) if e['id']==row['id']]
  if not matches:data['entries'].append(copy.deepcopy(update))
  for entry in matches:
   for stale in ['search','related','partialEvidence','comparisons','correctedText','changes','sources','note']:
    entry.pop(stale,None)
   entry.update(copy.deepcopy(update))
for name in ['correction-data','judgment-explanation-data']:
 data=datasets[name]
 data['revision']=data['revision'].split('+reported-judgments-')[0]+'+'+REV
 payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
 s=re.sub(r'(<script[^>]*id="'+name+r'"[^>]*>).*?(</script>)',lambda m:m[1]+payload+m[2],s,count=1,flags=re.S)
s=s.replace('shiguang-unified-20261201-v10-r49','shiguang-unified-20261201-v10-r50')
(ROOT/'index.html').write_text(s,'utf-8')
p=ROOT/'sw.js';p.write_text(p.read_text('utf-8').replace('shiguang-unified-20261201-v10-r49','shiguang-unified-20261201-v10-r50'),'utf-8')
(OUT/'reviewed-overlay.json').write_text(json.dumps(dict(revision=REV,resolved=4,pending=2,entries=rows),ensure_ascii=False,indent=2),'utf-8')
print('Applied 4 source-backed explanations; 2 unresolved cases retain specific pending notices.')
