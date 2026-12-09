"""Build complete topic membership from original questions, without changing banks."""
import hashlib, json, re, subprocess, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AUDIT = Path(__file__).resolve().parent
html = (ROOT / 'index.html').read_bytes().decode('utf-8')
def embedded(name):
    return json.loads(re.search(r'<script\b[^>]*id=["\x27]' + re.escape(name) + r'["\x27][^>]*>(.*?)</script>', html, re.S)[1])
bank = embedded('bank-data')['q'] + embedded('jidiao-merged-data')['extra']
guide = json.loads((ROOT / 'guide-data.json').read_text(encoding='utf-8'))
previous_path = ROOT / 'topic-data.json'
previous = {t['id']: t['ids'] for t in json.loads(previous_path.read_text(encoding='utf-8'))['topics']} if previous_path.exists() else {}
qmap = {q['i']: q for q in bank}

# Match the actual question and options, not an entire explanatory article in x.
# Fill-in answers restore words hidden by {{blank:N}} before classification.
rules = {
 'jibao': r'机报\s*[-—－]?\s*[0-9]|机车运用检修状况报表|分机型机车台日报表|机车运用效率报表|机车能源消耗报表|机车型号工作成绩综合报表|机车修竣定检走行公里报表',
 'jitong': r'机统[一二三四五六七八九十0-9]|机务本段运转日志|机车检修走行公里统计簿|站段分界点日志|非图定客运机车运行登记簿|机车临修登记票|机车检修登记簿|机车段修竣工交验单',
 'three-axes': r'配属机车|支配机车|非运用机车|机车.*(?:配属关系|支配关系|工作状态)',
 'control': r'长期备用|长备|非支配|封存',
 'working': r'运用机车.*(?:包括|分为|是指|定义)|非运用机车|应急备用',
 'roles': r'本务机车|临时合并|重联机车|有动力附挂|补机',
 'transport': r'运输种别|工作种别|路用工作',
 'reserve-boundary': r'短期备用|长期备用|长备|短备',
 'reserve-authority': r'(?:备用|封存|长备|短备).*(?:批准|决定|命令|权限)|(?:批准|决定|命令).*(?:备用|封存|长备|短备)',
 'reserve-restore': r'解除.*(?:备用|长备|短备)|(?:备用|长备|短备).*(?:解除|恢复|达到出段)|平均气温',
 'reserve-start': r'备用.*(?:时分|时起|开始|算起)|加入时分|解除时分',
 'reserve-abnormal': r'备用.*(?:检修|超期|起机|修理|超出|临时使用)|无令|超过备用',
 'emergency-sealed': r'应急备用|封存',
 'repair-levels': r'C[1-6]修|修程|修制|机车.*(?:大修|中修|小修|辅修|集中修|状态修)',
 'diagram-types': r'周转图|周转时间图|周转示意图|交路图|周转计划图',
 'routing': r'机车交路|长交路|短交路|肩回|循环运转|环形运转',
 'crew': r'乘务制度|值乘方式|包乘制|轮乘制|轮包结合|双班单司机|单班单司机|双司机',
 'turnaround': r'纯运转时间|全周转时间|旅行时间|机车周转一次',
 'time-boundaries': r'全周转时间|站停留时间|站停时间|机车.*停留时间|接车.*交车|交车.*接车',
 'distance': r'总走行公里|沿线走行公里|辅助走行公里|本务机车走行公里|单机走行公里|重联走行公里|补机走行公里',
 'converted-distance': r'换算.*(?:公里|台日)|(?:调车|其他工作).*(?:20km|5km|4km|20公里|5公里|4公里)|台小时.*(?:24|台日)',
 'speeds': r'日车公里|技术速度|旅行速度',
 'ratios': r'单机率|重联率|补机率|运用率|空车走行率',
 'tonne-km': r'吨公里|平均分劈|牵引.*(?:40%|30%)',
 'productivity': r'台日产量|平均总重|平均牵引总重|平均组成辆数',
 'loco-plan': r'机车工作计划|日.*班.*机车.*计划',
 'traffic-plan': r'调度日计划|调整计划|列车阶段计划|阶段列车计划|第一班.*(?:18|6)|第二班.*(?:18|6)',
 'report-morning': r'(?:值班主任|值班副主任|机务段调度).*(?:汇报|调查报告|接班后)|调查报告|(?:9:00|21:00|10:00|22:00|9时|21时|10时|22时).*(?:汇报|上报)',
 'report-return': r'(?:回送|滞留).*(?:汇报|报告|上报|报送)|(?:司机报单|统计).*(?:18|结算|报送|标准数据|网络上报)',
 'notice-report': r'运行揭示.*(?:核对|检查|终止|发布)|事故认定书|安监报2|(?:事故|伤亡).*(?:7日|七日|伤亡变化)',
 'command-authority': r'(?:机车调度|调度命令).*(?:总公司|铁路局|集团公司|由谁|发布|权限)|(?:总公司|铁路局|集团公司).*机车调度.*命令',
 'rescue': r'救援列车|救援机车|救援队|出动时间',
 'single-haul': r'单机.*挂车|挂车.*单机|往复.*单机|单机挂运',
 'return-source-gaps': r'弹停|走行部.*故障|制动系统.*故障|未安装行车安全装备',
 'track-types': r'铁路线路.*分为|(?:站线|正线|段管线|岔线|安全线|避难线).*(?:是指|是为|是从|是接|是连接|包括|用途|定义)|(?:指|称为).*(?:段管线|岔线|安全线|避难线)|(?:正线|站线|段管线|岔线|安全线|避难线)是',
 'turnout': r'道岔.*定位|安全线.*开通的位置|避难线.*开通的位置',
 'signal-distance': r'显示距离|高柱出站|矮型出站|信号.*(?:1000m|800m|400m|200m|1000米|800米|400米|200米)',
 'parking': r'警冲标|超过.*6.*(?:‰|千分)',
}
accident_memberships = json.loads((ROOT / 'audit/accident-guide-20261209/memberships.json').read_text(encoding='utf-8'))
rules.update({id: r'(?!)' for id in accident_memberships})
assert set(rules) == {t['id'] for t in guide['topics']}
def norm(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', str(text)))
def stem(q):
    text = q['q']
    if q['k'] == 'f':
        text = re.sub(r'\{\{blank:(\d+)\}\}', lambda m: str(q['a'][int(m[1])-1]), text)
    return text
originals = [q for q in bank if not q.get('auto')]
texts = {q['i']: norm(stem(q) + ' '.join(q.get('o', []))) for q in originals}
def fingerprint(q):
    return (q['k'], norm(q['q']), tuple(norm(x) for x in q.get('o', [])), json.dumps(q.get('a'), ensure_ascii=False, sort_keys=True))
topics, coverage = [], []
for t in guide['topics']:
    regex = re.compile(rules[t['id']], re.I | re.S)
    seeds = [x['id'] for x in t['related']]
    matched = list(dict.fromkeys(seeds + accident_memberships.get(t['id'], []) + [q['i'] for q in originals if regex.search(texts[q['i']])]))
    # Keep existing question positions stable so saved topic progress remains valid.
    matched_set = set(matched)
    matched = list(dict.fromkeys([id for id in previous.get(t['id'], []) if id in matched_set] + matched))
    ids, seen, aliases = [], {}, {}
    for id in matched:
        q = qmap[id]
        assert not q.get('auto'), id
        key = fingerprint(q)
        if key in seen:
            aliases[id] = seen[key]
        else:
            seen[key] = id
            ids.append(id)
    assert ids, t['id']
    topics.append({'id': t['id'], 'title': t['title'], 'category': t['category'], 'ids': ids})
    coverage.append({'id': t['id'], 'rule': rules[t['id']], 'matched': matched, 'ids': ids, 'duplicates': aliases,
                     'banks': sorted({qmap[id]['b'] for id in matched})})
payload = {'v': 1, 'updated': guide['updated'], 'topics': topics}
(ROOT / 'topic-data.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
(AUDIT / 'coverage.json').write_text(json.dumps({'originalQuestions': len(originals), 'topics': coverage}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
baseline = {'head': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
            'blocks': {id: hashlib.sha256(body.encode()).hexdigest() for id, body in re.findall(r'<script[^>]*id=["\x27]([^"\x27]+)["\x27][^>]*type=["\x27]application/json["\x27][^>]*>(.*?)</script>', html, re.S)}}
if not (AUDIT / 'baseline.json').exists():
    (AUDIT / 'baseline.json').write_text(json.dumps(baseline, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'topics': len(topics), 'memberships': sum(len(t['ids']) for t in topics), 'uniqueQuestions': len({id for t in topics for id in t['ids']}), 'counts': {t['id']: len(t['ids']) for t in topics}}, ensure_ascii=False))
