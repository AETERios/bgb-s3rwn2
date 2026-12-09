"""Add source-backed accident topics without rebuilding existing guide content."""
import hashlib
import json
import re
import subprocess
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AUDIT = Path(__file__).resolve().parent
SOURCE = ROOT / 'audit/full-regulation-sources-20261204/sources'
DATE = '2026-12-09'


def norm(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', str(text)))


def main():
    guide_path = ROOT / 'guide-data.json'
    guide = json.loads(guide_path.read_text(encoding='utf-8'))
    raw = (ROOT / 'index.html').read_text(encoding='utf-8')
    def embedded(name):
        return json.loads(re.search(r'<script\b[^>]*id=["\x27]' + name + r'["\x27][^>]*>(.*?)</script>', raw, re.S)[1])
    bank = embedded('bank-data')['q'] + embedded('jidiao-merged-data')['extra']
    originals = [q for q in bank if not q.get('auto')]
    evidence = json.loads((ROOT / 'explanation-evidence.json').read_text(encoding='utf-8'))
    source = (SOURCE / 'accident-rule-2007.txt').read_text(encoding='utf-8-sig')
    source = re.sub(r'\n\s*\x0c?\s*\d+\s*\n', '\n', source).replace('\x0c', '')
    pages = json.loads((SOURCE / 'accident-rule-2007.pages.json').read_text(encoding='utf-8'))
    manifest = json.loads((ROOT / 'audit/full-regulation-sources-20261204/source-manifest.json').read_text(encoding='utf-8'))
    src = next(x for x in manifest if x['key'] == 'accident-rule-2007')
    guide['sources']['accident'] = {'title': '铁路交通事故调查处理规则', 'edition': '2007 · 铁道部令第30号', 'url': src['url']}

    def ref(section, marker=None):
        needle = norm(marker or section)
        page = next(p['page'] for p in pages if needle in norm(p['text']))
        return {'source': 'accident', 'section': section, 'page': page}

    def items(letter, start, end):
        text = source[source.index(start):source.index(end)]
        return [(m[1] + m[2], norm(m[3])) for m in re.finditer(r'(' + letter + r')(\d+)\.(.*?)(?=' + letter + r'\d+\.|$)', text, re.S)]

    topics = []
    def add(id, title, rows, cue, refs, pattern, tags=()):
        topics.append({'id': id, 'category': 'accident', 'title': title, 'status': '原文对照',
                       'rows': [{'term': a, 'detail': b} for a, b in rows], 'cue': cue,
                       'refs': refs, 'tags': list(tags), 'related': [], '_pattern': pattern})

    add('accident-levels', '事故等级：人数与经济损失', [
        ('特别重大', '死亡≥30人；重伤≥100人；直接经济损失≥1亿元。'),
        ('重大', '死亡10～不足30人；重伤50～不足100人；损失5000万元～不足1亿元。'),
        ('较大', '死亡3～不足10人；重伤10～不足50人；损失1000万～不足5000万元。'),
        ('一般A类', '死亡2人；重伤5～不足10人；损失500万～不足1000万元。'),
        ('一般B类', '死亡1人；重伤1～不足5人；损失100万～不足500万元。'),
        ('边界与等级', '“以上”含本数，“以下”不含本数；重伤包括急性工业中毒。同一事故达到多个等级，按最高等级统计。'),
    ], '死亡门槛记30、10、3、2、1；任一指标达线即可，还须检查脱轨、中断行车等其他升级条件。',
        [ref('第7～13条', '第七条'), ref('第82条', '第八十二条'), ref('第92条', '第九十二条')],
        r'(?:特别重大|重大|较大|一般[AB]类)事故(?!隐患)|事故等级|事故.*(?:死亡|重伤|经济损失)|(?:以上|以下).*本数', ('伤亡', '经济损失', '30人', '10人', '3人'))
    add('accident-derailment', '脱轨与中断：客运、货运分开记', [
        ('客运脱轨', '1辆：一般A类；2～不足18辆：较大；18辆及以上：重大。均须检查是否达到更高等级。'),
        ('货运脱轨', '2～不足4辆：一般B类；4～不足6辆：一般A类；6～不足60辆：较大；60辆及以上：重大。低于B类且符合条款的列车脱轨按C类。'),
        ('脱轨并长时中断', '客运2～不足18辆、货运6～不足60辆，同时中断繁忙干线≥24小时或其他线路≥48小时：重大。'),
        ('特别重大组合', '繁忙干线客运脱轨≥18辆，或货运脱轨≥60辆，同时中断行车≥48小时。'),
        ('单看中断时间', '中断繁忙干线≥6小时，或其他线路≥10小时，达到较大事故条件；还要检查其他更高等级条件。'),
    ], '不能只数脱轨辆数；“繁忙干线＋脱轨辆数＋中断时间”中的“并”表示条件须同时满足。',
        [ref('第8～10条', '第八条'), ref('第12～14条', '第十二条')], r'脱轨|中断(?:铁路)?行车|(?:繁忙干线|其他线路).*(?:小时|事故)', ('客运', '货运', '脱轨辆数', '中断行车'))
    add('accident-ab', '一般A、B类：后果门槛对照', [
        ('繁忙干线中断', 'A：单线或双线之一线≥3小时、双线≥2小时，均不足6小时；B：≥1小时且未达A类以上。'),
        ('其他线路中断', 'A：单线或双线之一线≥6小时、双线≥3小时，均不足10小时；B：≥2小时且未达A类以上。'),
        ('客运耽误本列', 'A：≥4小时；B：≥1小时。'),
        ('客运中途摘车', 'A：≥2辆；B：1辆。'),
        ('客车破损', 'A：报废1辆或大破≥2辆；B：大破1辆。'),
        ('机车、动车组破损', 'A：机车大破≥1台，或动车组中破≥1辆；B：机车中破1台。'),
        ('货运脱轨', 'A：4～不足6辆；B：2～不足4辆。'),
    ], '本表是A4、B4：前提为列车及调车作业发生冲突、脱轨、火灾、爆炸、相撞，并造成所列后果；A、B还分别受“未构成更高等级”限制。',
        [ref('第12条 · A4', '第十二条'), ref('第13条 · B4', '第十三条')], r'一般[AB]类|(?:客车|机车|动车组).*(?:大破|中破|报废)|客运列车.*(?:中途摘车|耽误本列)', ('A类', 'B类', '中破', '大破', '摘车'))
    add('accident-cd', '一般C、D类：容易串题的成对情形', [
        ('冲突、相撞', '列车冲突C1、列车相撞C5；调车冲突D1、调车相撞D4。'),
        ('脱轨、挤道岔', '货运列车脱轨C2；调车脱轨D2；挤道岔D3。'),
        ('列车分离', '客运列车分离C22；货运列车分离D8。'),
        ('调度命令差错', '漏发、错发、漏传、错传导致列车超速：C25；耽误列车：D14。'),
        ('电力机车、动车组', '带电进入停电区：C19；错误进入无接触网线路：D19。'),
        ('凭证、闭塞', '未办或错办闭塞发出列车：C9；错办行车凭证发车或耽误列车：D6。'),
        ('信号', '列车冒进信号或越过警冲标：C10；错办或未及时办理信号致使列车停车：D5。'),
    ], '先看“列车/调车”“客运/货运”“超速/耽误”等限定词，再检查后果是否升为B类及以上。',
        [ref('第14条', '第十四条'), ref('第15条', '第十五条')], r'一般[CD]类|冲突|相撞|分离|挤道岔|停电区|无接触网|漏发|错发|漏传|错传|冒进信号|错办.*闭塞', ('C类', 'D类', '挤道岔', '分离'))
    add('accident-c', '一般C类：C1～C25逐项速查', items('C', '第十四条', '第十五条'),
        '前提是未构成一般B类以上事故；不能把所有“列车故障”都归为C类。', [ref('第14条', '第十四条')], r'一般C类|\bC\d+\b', ('一般C', 'C1', 'C25'))
    add('accident-d', '一般D类：D1～D21逐项速查', items('D', '第十五条', '第十六条'),
        '前提是未构成一般C类以上事故。D21是设备故障：本列客运≥1小时、本列货运≥2小时，固定设备故障延时影响正线正常行车≥2小时。',
        [ref('第15条', '第十五条')], r'一般D类|\bD\d+\b', ('一般D', 'D1', 'D21'))
    add('accident-deadlines', '事故时间：报告、调查、认定分开记', [
        ('现场报告', '事故发生后立即报告；接报后立即按规定上报。'),
        ('伤亡人数变化', '事故死亡、重伤人数在7日内发生变化，导致等级变化的，相应改变事故等级。'),
        ('调查期限', '特别重大60日；重大30日；较大20日；一般10日。自事故发生之日起计算。'),
        ('事故认定书', '事故调查组工作结束后15日之内制作，经批准后送达相关单位。'),
        ('安监报2', '保管3年。'),
        ('安监报4、5', '月、半年、年度后次月5日前报送；长期保存。'),
        ('安监报6－2', '月报次月5日前；年报次年1月10日前。'),
    ], '60/30/20/10是调查期限，15日是调查工作结束后的认定书制作期限；起算点不同。',
        [ref('第17～18条', '第十七条'), ref('第42～43条', '第四十二条'), ref('第85条', '第八十五条')],
        r'事故(?:调查|认定书)|事故.*(?:报告|汇报|补报|伤亡.*变化|重伤.*变化|死亡.*变化)|安监报.*(?:日|年|保管|保存)|调查期限', ('60日', '30日', '20日', '10日', '7日', '15日'))
    add('accident-forms', '安监报：编号、用途与保管', [
        ('安监报1', '铁路交通事故（设备故障）概况表。'),
        ('安监报2', '铁路交通事故处理报告表；保管3年。'),
        ('安监报3', '铁路交通事故基本情况表。'),
        ('安监报4', '铁路交通事故报告表；长期保存。'),
        ('安监报5', '铁路交通事故路外伤亡统计分析表；长期保存。'),
        ('安监报6－1', '铁路作业人员伤亡概况表。'),
        ('安监报6－2', '铁路作业人员伤亡统计报表。'),
    ], '1是概况，3是基本情况；2是处理报告表，4是事故报告表。6－1记概况，6－2做统计。',
        [ref('第19条', '第十九条'), ref('第85条', '第八十五条')], r'安监报|铁路交通事故.*(?:概况表|基本情况表|报告表)|铁路作业人员伤亡.*表', ('安监报1', '安监报2', '安监报3', '安监报6'))
    add('accident-terms', '事故术语：脱轨、中断、耽误', [
        ('脱轨', '车轮落下轨面（包括脱轨后自行复轨），或轮缘顶部高于轨面；因作业需要的除外。每辆（台）脱轨1轮，即按1辆（台）计算。'),
        ('中断铁路行车', '区间或站内事故造成单线、双线区间或其中一线不能行车；从事故发生起至恢复客货列车原牵引方式连续通行止。火灾、爆炸从停车时算起。'),
        ('不按中断行车算', '列车能在站内其他线通行，再回到原正线进入区间。施工封锁区间事故按原计划开通时间起算。'),
        ('耽误列车', '包括区间停车、通过列车站内停车、始发或停车列车晚开、停运、合并、保留等；不以“区间不通”作为唯一条件。'),
    ], '“中断铁路行车”看线路通行条件；“耽误列车”看具体列车运行受影响。脱轨后自行复轨仍计脱轨。',
        [ref('附件1 · 第8项', '8.脱轨'), ref('附件1 · 第14～15项', '14.中断铁路行车')], r'脱轨.*定义|中断铁路行车.*定义|耽误列车.*定义|事故调查处理规则解释|自行复轨|轮缘顶部|原牵引方式', ('脱轨定义', '中断定义', '耽误定义'))
    add('accident-responsibility', '事故责任与统计：定责不等于计件', [
        ('事故性质', '分责任事故和非责任事故。'),
        ('事故责任', '全部责任、主要责任、重要责任、次要责任、同等责任。'),
        ('责任事故计件', '统计在负全部责任、主要责任的单位。'),
        ('发生单位计件', '非责任事故、待定责事故及相撞事故，统计在发生单位。'),
        ('同等责任', '负同等责任或追究同等责任的，在总数中不重复统计件数。'),
        ('多个等级', '一起事故同时符合两个以上等级，按最高等级统计。'),
    ], '“重要责任”和“主要责任”不能互换；责任怎么划分与事故件数记在哪个单位，是两件事。',
        [ref('第49条', '第四十九条'), ref('第81～82条', '第八十一条')], r'事故.*(?:责任|统计|定责)|责任事故|非责任事故|同等责任|主要责任', ('责任事故', '非责任事故', '事故统计', '同等责任'))

    evidence_sources = evidence['sources']
    def context(q):
        text = q['q']
        if q['k'] == 'f':
            text = re.sub(r'\{\{blank:(\d+)\}\}', lambda m: str(q['a'][int(m[1])-1]), text)
        text = norm(text + ' '.join(q.get('o', [])))
        refs = [evidence_sources[r] for r in evidence['entries'].get(q['i'], {}).get('refs', []) if r in evidence_sources]
        accident_refs = [r for r in refs if r.get('sourceKey') in ('accident-rule-2007', 'accident-ordinance-2007')]
        scoped = bool(accident_refs or re.search(r'一般[ABCD]类事故|(?:特别重大|重大|较大)事故(?!隐患)|铁路交通事故|安监报|事故调查处理规则|事故认定书', text))
        return text, scoped, accident_refs

    contexts = {q['i']: context(q) for q in originals}
    memberships = {}
    for t in topics:
        regex = re.compile(t.pop('_pattern'), re.I)
        ids = [q['i'] for q in originals if contexts[q['i']][1] and regex.search(contexts[q['i']][0])]
        # Clause references cover questions whose stem omits the accident class name.
        article = {'accident-c': '第十四条', 'accident-d': '第十五条'}.get(t['id'])
        if article:
            ids += [q['i'] for q in originals if any(article in r.get('locator', '') for r in contexts[q['i']][2])]
        ids = list(dict.fromkeys(ids))
        assert ids, t['id']
        memberships[t['id']] = ids
        t['related'] = [{'id': id} for id in ids[:8]]

    ids = {t['id'] for t in topics}
    guide['topics'] = [t for t in guide['topics'] if t['id'] not in ids] + topics
    if not any(c['id'] == 'accident' for c in guide['categories']):
        guide['categories'].append({'id': 'accident', 'title': '事故分类与处理'})
    guide['updated'] = DATE
    guide_path.write_text(json.dumps(guide, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (AUDIT / 'memberships.json').write_text(json.dumps(memberships, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    baseline = {'head': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
                'blocks': {name: hashlib.sha256(body.encode()).hexdigest() for name, body in re.findall(r'<script[^>]*id=["\x27]([^"\x27]+)["\x27][^>]*type=["\x27]application/json["\x27][^>]*>(.*?)</script>', raw, re.S)}}
    if not (AUDIT / 'baseline.json').exists():
        (AUDIT / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n', encoding='utf-8')

    # Keep the existing downloadable review document in step with the app.
    def md(text):
        return str(text).replace('|', '\\|').replace('\n', '<br>')
    lines = ['## 事故分类与处理', '']
    for t in topics:
        lines += ['### ' + t['title'], '', '| 项目 | 对照要点 |', '| --- | --- |']
        lines += [f'| {md(r["term"])} | {md(r["detail"])} |' for r in t['rows']]
        lines += ['', '**易混点：**' + t['cue'], '']
        for r in t['refs']:
            a = guide['sources'][r['source']]
            lines.append(f'- 依据：[{a["title"]} · {a["edition"]} · {r["section"]} · PDF第{r["page"]}页]({a["url"]}#page={r["page"]})')
        lines += ['', '- 相关题：' + '、'.join(q['id'] for q in t['related']), '']
    md_path = ROOT / '易混考点分类速查.md'
    previous = md_path.read_text(encoding='utf-8')
    footer = previous.rfind('\n---\n')
    body, tail = (previous[:footer], previous[footer:]) if footer >= 0 else (previous, '')
    if '\n## 事故分类与处理' in body:
        body = body[:body.index('\n## 事故分类与处理')]
    md_path.write_text(body.rstrip() + '\n\n' + '\n'.join(lines).rstrip() + '\n' + tail, encoding='utf-8')
    print(json.dumps({'addedTopics': len(topics), 'totalTopics': len(guide['topics']), 'accidentMemberships': {k: len(v) for k, v in memberships.items()}}, ensure_ascii=False))


if __name__ == '__main__':
    main()
