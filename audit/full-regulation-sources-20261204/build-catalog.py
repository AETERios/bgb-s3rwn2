from pathlib import Path
import json,collections
OUT=Path(__file__).parent
inventory=json.loads((OUT/'book-inventory.json').read_text('utf-8'));required=json.loads((OUT/'required-titles.json').read_text('utf-8'))
required.extend(x for x in inventory if x['name'] in ['机运细','调补'])
aliases={
 '技规':'铁路技术管理规程（普速铁路部分）','铁路技术管理规程':'铁路技术管理规程（普速铁路部分）','高铁技规':'铁路技术管理规程（高速铁路部分）',
 '机统规':'铁路机车统计规则','机运规':'铁路机车运用管理规则','运规':'铁路机车运用管理规则','机调规':'铁路机车调度规则','机车调度规则':'铁路机车调度规则',
 '操规':'铁路机车操作规则','机车操规':'铁路机车操作规则','机车操作规则':'铁路机车操作规则','事规':'铁路交通事故调查处理规则','党章':'中国共产党章程',
 '安全生产法':'中华人民共和国安全生产法','劳动法':'中华人民共和国劳动法','铁路法':'中华人民共和国铁路法','土地改革法':'中华人民共和国土地改革法','CRH操规':'CRH系列动车组操作规则',
 '十五五规划建议':'中共中央关于制定国民经济和社会发展第十五个五年规划的建议','牵规':'列车牵引计算规程','廉政准则':'中国共产党党员领导干部廉洁从政若干准则',
 '鲜规':'铁路鲜活货物运输规则','危规':'铁路危险货物运输管理规则','加规':'铁路货物装载加固规则','机运细':'郑州局铁路机车运用管理细则','行规':'郑州局普速铁路行车组织规则','调补':'郑州局铁路运输调度规则补充规定',
 '调规':'铁路运输调度规则（普速铁路部分）','高铁调规':'铁路运输调度规则（高速铁路部分）','铁路运输调度规则':'铁路运输调度规则（普速铁路部分）','中国共产党党内监督条例(试行)':'中国共产党党内监督条例（试行）',
 '郑州局集团公司关于修订<郑州局集团公司联控实施细则>部分内容的通知':'郑州局集团公司联控实施细则及修订通知'}
available={'铁路技术管理规程（普速铁路部分）':['tech-normal-2014'],'铁路技术管理规程（高速铁路部分）':['tech-high-2014'],'铁路机车统计规则':['statistics-2020'],'铁路机车操作规则':['driving-2012'],'铁路机车运用管理规则':['operation-2015'],'铁路机车调度规则':['dispatch-2017'],'铁路交通事故调查处理规则':['accident-rule-2007'],'机务行车安全管理规则':['safety-2014'],'中国共产党章程':['charter-2022'],'中国共产党纪律处分条例':['official-02'],'中华人民共和国安全生产法':['official-03'],'中国共产党基层组织选举工作条例':['official-05'],'关于新形势下党内政治生活的若干准则':['official-06'],'中共中央关于制定国民经济和社会发展第十五个五年规划的建议':['official-07'],'中国共产党党内监督条例（试行）':['official-08'],'中国共产党党员领导干部廉洁从政若干准则':['official-09'],'中华人民共和国铁路法':['official-11'],'危险化学品企业特殊作业安全规范':['GB30871-2022']}
searches=json.loads((OUT/'search-results.json').read_text('utf-8')); hits={x['title']:x['hits'] for x in searches}; manifest=[]
for f in ['source-manifest.json','official-manifest.json','supplement-manifest.json','local-manifest.json']:
 manifest.extend(json.loads((OUT/f).read_text('utf-8')))
bykey={x['key']:x for x in manifest};groups={}
for x in required:
 name=aliases.get(x['name'],x['name']);g=groups.setdefault(name,dict(title=name,aliases=[],questionIds=set(),sources=[],searchHits=[]))
 g['aliases'].append(x['name']);g['questionIds'].update(x['ids'])
 for h in hits.get(name,[])+hits.get(x['name'],[]):
  if h not in g['searchHits']:g['searchHits'].append(h)
for name,g in groups.items():
 keys=available.get(name,[]);g['sources']=[bykey[k] for k in keys if k in bykey and bykey[k].get('textChars',0)>800];g['questionIds']=sorted(g['questionIds']);g['questionCount']=len(g['questionIds']);g['status']='已取得全文，逐题核对版本及适用范围' if g['sources'] else '已检索，尚未取得可核对全文'
 g['notes']='题目涉及数按去重题号计算；不代表该范围内全部解析均已核实。'
 if name=='郑州局铁路机车运用管理细则':g.update(status='已定位出版社书目，尚未取得正文',bibliography='https://www.tdpress.com/cms/book/17468',notes='书号151134412。北京局《机车运用管理细则》不能替代郑州局第33条等原文。')
 if name=='郑州局普速铁路行车组织规则':g['notes']='已取得北京局2021全文作为异局对照，但不能据此核实郑州局条款；需题库同版郑州局《行规》及修改单。'
 if name=='CRH系列动车组操作规则':g.update(status='已定位国家铁路局目录，尚未取得附件全文',bibliography='https://source.nra.gov.cn/jglz/fgzd/gfwj/201802/t20180223_336841.shtml')
 if name=='铁路运输调度规则（高速铁路部分）':g.update(status='已定位国家铁路局目录，尚未取得附件全文',bibliography='https://source.nra.gov.cn/xxgk/gkml/ztjg/gfzd/gfxw/zuti/other/201802/t20180222_327741.shtml')
 if name=='机辆通用知识':g.update(status='教材书目待核对具体版次，不能视作已取得原文',notes='可能对应《机车乘务员通用知识》，尚缺题库教材封面、版次及正文，不能把题库复原当成教材原文。')
 if name=='安规':g.update(status='简称适用范围待确定，已收录全国及地方对照资料',sources=[bykey[k] for k in ['safety-2014','local-xinxiang-safety','local-xinxiang-safety-alt','local-luoyang-safety']],notes='全国机务安规、新乡段汇编、洛阳段2025细则属于不同适用层级，不能互相冒充。')
 if name in ['运输监督通知书','运营事业总部安全应急信息管理办法','条例','行补规','关于进一步加强和改良知识分子工作的通知']:
  g['status']='引用名称或文种待辨认，不能据此认定缺一部独立规章';g['notes']='须结合列出的具体题号辨认：可能为表单、示例文件、简称、历史文件或标题异文。'
 if name in ['中国共产党党内监督条例（试行）','中国共产党党员领导干部廉洁从政若干准则']:g['notes']='历史版本，仅供题库原引用年代对照；不能称为现行版本。'
rows=sorted(groups.values(),key=lambda x:-x['questionCount']);(OUT/'source-catalog.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf-8')
lines=['# 拾光题库原文规章核查清单','', '核查日期：2026-12-04。以全部13,391道题的题干引用及原资料书目字段建立依赖清单；不是把每个书名号都当成一部独立规章。','', '全文取得、同版适用和逐题解释是三个分别核对的状态。扫描原版托管在公开镜像时明确保留原文版本、来源地址与SHA-256。已取得异局原文不得代替郑州局；党内旧法规不得当作现行法规。','', '## 所需资料与缺口','', '|原文/书目|涉及题数|取得状态|来源/关键说明|','|---|---:|---|---|']
for g in rows:
 links='；'.join('['+e.get('title',e['key'])+']('+e.get('url',e.get('path',''))+')' for e in g['sources']) or ('[书目/目录]('+g['bibliography']+')' if g.get('bibliography') else '检索记录见 search-results.json')
 lines.append('|'+g['title']+'|'+str(g['questionCount'])+'|'+g['status']+'|'+links+'。'+g['notes']+'|')
lines+=['','## 检索纠错','','旧缓存的 dispatch-2017 键曾被两条不同书目共用；其中一条标题称北京局行规，但实际文件为全国机车调度规则。本轮按正文标题、URL和SHA-256排除错配，重新下载北京局文件。北京局资料仅作异局对照。','','## 留存与使用','','PDF、网页正文、Word提取文本在本地 sources/ 目录供复核，不随网页发布整部文件。source-manifest.json 等清单记录原链接、文件哈希及取得结果；source-catalog.json 保留每部资料对应的全部题号。','', '未取得全文的项目不能靠另一本题库补成“已核实原文”。需要进一步取得的重点是郑州局《行规》《机运细》《调补》及其修改单、题库所引国铁集团内部办法/通知，以及通用知识教材的指定版次。']
(OUT/'原文规章核查清单.md').write_text('\n'.join(lines)+'\n','utf-8');print(json.dumps(dict(requiredGroups=len(rows),fullTextGroups=sum(g['status'].startswith('已取得全文') for g in rows),status=dict(collections.Counter(g['status'] for g in rows))),ensure_ascii=False))
