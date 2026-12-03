from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
sources={x['key']:x for f in ['source-manifest.json','official-manifest.json','supplement-manifest.json'] for x in json.loads((OUT/f).read_text('utf-8')) if x.get('textChars',0)>800}
def compact(s):return re.sub(r'\s+','',s).translate(str.maketrans({',':'，',';':'；','(':'（',')':'）'}))
def evidence(key,quote,article=''):
 p=OUT/'sources'/(key+'.pages.json');pages=json.loads(p.read_text('utf-8')) if p.exists() else [{'page':None,'text':(OUT/'sources'/(key+'.txt')).read_text('utf-8')}];full='';loc=[]
 for page in pages:
  t=compact(page['text']);full+=t;loc.extend([page['page']]*len(t))
 needle=compact(quote);pos=full.find(needle);assert pos>=0,(key,quote[:50]);pg=sorted({x for x in loc[pos:pos+len(needle)] if x is not None});meta=sources[key]
 return dict(kind='web',title=meta['title'],version=key,locator=article+(' · PDF第'+','.join(map(str,pg))+'页' if pg else ' · 官方网页正文'),url=meta['url']+('#page='+str(pg[0]) if pg and '#' not in meta['url'] else ''),quote=needle)
decisions={}
def add(id,key,quote,why,article='',status='verified_web'):
 decisions[id]=dict(id=id,status=status,explanation=why,correctedText=compact(quote) if status=='verified_web' else '',sourceFound=True,correctionScope='cited_rule',sources=[evidence(key,quote,article)],reviewedAt='2026-12-04',note='已核对所引版本原文；原题、给定答案及学习记录保留，未据此确认本次考试指定版本。')
tech=json.loads((OUT/'tech-review.json').read_text('utf-8'))
for x in tech:
 a=x['article'];quote=x['source'].strip()
 # Exclude printed running page numbers from corrected text; full article stays available in evidence.
 why='已取得2014普速《技规》第'+str(a)+'条原文。该版本条文与题库判错依据仍需对照，不能因已找到同条号就认定完整错因。'
 if a==353:why='本条用“接车线末端无隔开设备”规定禁止同时接发的条件；题干换成“有脱轨器”。仅凭本条尚不能证明脱轨器满足此处隔开要求，还需隔开设备定义及适用站细，不能直接据此认定可以同时接发。'
 if x['id']=='j2-0296':why='已找到本条原文，确实规定货物列车列尾主机的安装与摘解由车务人员负责。当前所引版本支持题干，尚不能解释题库为何判错，需核对题库版本或答案。'
 if x['id']=='j1-0603':why='已找到本条原文，其中允许通知司机或显示向前移动手信号。现有文字不足以把采用手信号本身认定为错误，需核对题库版本或完整题意。'
 add(x['id'],'tech-normal-2014',quote,why,'第'+str(a)+'条',status='pending')

add('j1-0355','tech-normal-2014','列车机车与第一辆车的车钩摘解'+compact(next(x['source'] for x in tech if x['article']==266)).split('列车机车与第一辆车的车钩摘解')[1].split('列车机车与第一辆车电气连接线')[0],'不能把旅客列车挂头时的软管摘结一概交给调车作业人员。本条按有无列检、车辆乘务员和是否单班单司机分别规定责任人。','第266条')
add('j1-0377','tech-normal-2014','车站的调车工作，由车站调度员（未设车站调度员的由调车区长，未设调车区长的由车站值班员）统一领导。','混淆了领导与指挥：第284条规定调车工作的统一领导人；第285条规定调车长单一指挥。调车长不是因此就担任调车领导人。','第284、285条')
add('j1-0527','tech-normal-2014','手推调车，须取得调车领导人的同意，人力制动机作用必须良好，有胜任人员负责制动。手推调车速度不得超过3km/h。','同意人应为调车领导人，不能写成值班站长；还须满足制动和速度要求。','第298条')
add('j1-0573','tech-normal-2014','中间站停留车辆，无论停留的线路是否有坡道，均应连挂在一起，拧紧两端车辆的人力制动机，并以铁鞋（止轮器、防溜枕木等）牢靠固定。','题干遗漏了必须并用铁鞋等牢靠固定的要求。本条对中间站不按是否超过1‰分开处理，也不能只写连挂和拧紧两端手制动。','第306条')
add('j1-0588','tech-normal-2014','到发线上停留车辆时，须经车站值班员准许，在中间站并须取得列车调度员的准许方可占用，该线路的两端道岔应扳向不能进入的位置并加锁（装有轨道电路除外）。','中间站还必须取得列车调度员准许。题干只列车站值班员，遗漏了中间站的追加准许条件。','第356条')
add('j1-0695','tech-normal-2014','指挥机车向显示人反方向去的信号\n昼间——展开的绿色信号旗上下摇动；\n夜间——绿色灯光上下摇动','应为上下摇动，题干的向上摇动少了向下的动作，不能替代规定显示方式。','第441条第5项')
add('j2-0032','tech-normal-2014','列车运行图是铁路行车组织工作的基础。','原文术语是铁路行车组织工作，题干换成了铁路运输组织工作。','第225条')
add('j2-0069','tech-normal-2014','封锁、开通区间','已逐格核对第13表：封锁、开通区间这一项的圆圈只在车站值班员栏，司机栏为空；题干多列了司机。','第231条第13表第1项（已核对表格列位）')
add('j2-0085','tech-normal-2014','单机附挂车辆','已逐格核对第13表：单机附挂车辆列入须发布调度命令的项目，受令者栏同时列司机和车站值班员，不能说不需要给司机命令。','第231条第13表第14项（已核对表格列位）')
add('j2-0271','tech-normal-2014','货物列车尾部未挂列尾装置时应以吊起尾部车辆软管代替尾部标志。','本条规定的触发条件是尾部未挂列尾装置，题干写成尾部车辆故障；车辆故障不等同于未挂列尾装置。','第253条')
add('j2-1084','tech-normal-2014','车站值班员在办理闭塞时，应确认区间空闲。','列车到达后仍须确认区间空闲并按规定办理闭塞、准备发车进路；不能仅凭上一列车到达就开放出站信号。','第351条')
add('j2-1484','tech-normal-2014','车站接到列车退行的报告后，除立即报告列车调度员外，根据线路占用情况，可开放进站信号机或按引导办法将列车接入站内。','题干遗漏了立即报告列车调度员这一要求；根据占用情况接车不代替立即报告。','第372条')
add('U-N-J0054','accident-rule-2007','采用双管供风的列车因错接风管发出列车，按本项论。','原文明确按关闭折角塞门发出列车或运行中关闭折角塞门这一项论，题干写成不按。','附件1内容解释第24项')
add('U-N-J0185','accident-rule-2007','(3)接发列车人员未及时或错误显示手信号，使列车停车。','本项明确包括未及时或错误显示手信号使列车停车，题干写成不算，否定了条文列举的情形。','附件1内容解释第31项')
add('U-N-J0187','accident-rule-2007','军用列车除有特殊通知外，均视为货运列车。','应为货运列车，不是客运列车；有特殊通知时的例外仍须保留。','附件1内容解释第2项')
add('U-N-J0273','tech-normal-2014','调车组不足3人时，禁止溜放作业；','条文的禁止界限是调车组不足3人，包含只有2人的情况；题干写不足2人，没有完整写出这一人数界限。','第294条第9项')
add('U-N-J0031','operation-2015','线路坡度在12.5‰以上的区段，长大隧道牵引定数在1500吨及其以下的波动尾数，铁路局管内的由铁路局制定，跨铁路局的由相关局协商报总公司批准。','题干把跨局波动尾数写成两局协商商定；所引条文还要求报总公司批准，且前面有区段和牵引定数条件。','第二十一条第一项')
add('U-N-J0032','operation-2015','因天气不良、施工慢行、列车限速等，需要临时减吨时，铁路局管内的由铁路局确定，跨铁路局的由相关铁路局协商确定。','就所引2015版而言，天气不良等造成的跨局临时减吨由相关铁路局协商确定，不能套用波动尾数报总公司批准的要求。原题是否引用更早版本仍需另核。','第二十一条第二项')
add('U-W-J0340','operation-2015','旅客列车不应附挂回送机车，但担当旅客列车任务的客运机车走行部和制动装置良好时，在保证安全的前提下可随旅客列车附挂回送，并按总公司调度命令办理。','所引第69条三处使用旅客列车，题干均换成客运列车。请按原条文术语和全部限制条件记忆，不把这两个范围直接互换。','第六十九条')
add('U-N-J0004','safety-2014','对没有终止期限的运行揭示，机务段运行揭示台按月核对、重新公布，并做好核对记录。','题干列了按月核对和记录，却漏了重新公布。原条文要求核对、重新公布和记录一起落实。','第四十六条')
add('U-N-J0017','driving-2012','机车到达站、段分界点停车，签认出段时分（单班单司机签点办法由铁路局规定），了解挂车股道和经路，执行车机联控，按信号显示出段。','题干遗漏了了解挂车股道和经路、执行车机联控的要求。签点后仍须完成这些环节再按信号出段。','第十二条第3项')
add('dv-0052','tech-high-2014','CTCS-3级列控车载设备按CTCS-3级控车时的模式有完全监控、引导、目视行车、调车、休眠、隔离和待机等模式','设备等级应为CTCS-3级。题干的CTCS-1.8级与原文不符，后面的七种模式对应的是CTCS-3级控车。','第97条')
add('U-W-J0304','statistics-2020','进行整修及机务段自定（报铁路局集团公司备案）的加装改造项目的机车，自实际开始时起至完成交出时止。','已找到其他检修机车分类的原文。原文在机务段自定后注明报铁路局集团公司备案，题干未写这一限定；其他检修分类本身有原文支持，不能再说完全找不到依据。仅此省略能否解释题库判错，仍需题库版本证明。','其他检修机车第4项',status='pending')
(OUT/'manual-decisions.json').write_text(json.dumps(list(decisions.values()),ensure_ascii=False,indent=2),'utf-8');print(json.dumps(dict(reviewed=len(decisions),resolved=sum(x['status']=='verified_web' for x in decisions.values()),sourceFoundPending=sum(x['status']=='pending' for x in decisions.values()))))
