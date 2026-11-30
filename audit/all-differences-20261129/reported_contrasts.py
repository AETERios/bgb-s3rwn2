"""Preserve useful evidence without promoting a different clause to a full correction."""
import copy
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def apply_reported_contrasts(html):
    def read(name):
        return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])

    questions = {q['i']: q for q in read('bank-data')['q']}
    collection = json.loads((ROOT / 'audit/jidiao-merged-20261126/collection-data.json').read_text('utf-8'))
    originals = {o['sourceId']: o for o in collection['originals']}
    reserve = originals['JM-X-S0143']
    assert reserve['practiceId'] == 'U-X-S0143'
    assert reserve['q']['a'] == 1 and reserve['q']['o'][1] == '48小时'
    quote = reserve['q']['q'].replace('(     )', '48小时')
    assert '平均气温低于零下10℃的寒冷地区，为72小时' in quote
    schedule = originals['JM-F0239']
    assert schedule['practiceId'] == 'U-W-F0239' and schedule['article'] == '71'
    assert '三日内检修计划交路' in schedule['q']['x']
    assert questions['U-W-F0239']['x'] == schedule['q']['x']
    reviews = {
        'U-W-J0178': {
            'explanation': '已找到明确的题库对照：竞赛单选第143题给定答案为48小时，题干另写“平均气温低于零下10℃的寒冷地区，为72小时”。本题写的是“冬季11月15日～3月15日、60小时”，时间和适用条件均与该原题不同。',
            'note': '已核实下列原题及答案，但该来源引用《铁路机车运用管理规则》第86条，本题引用《机运细》第51条。尚未取得本题对应版本第51条全文，不能把另一规章的表述冒充本题完整订正；原题给定答案仍为“错误”。',
            'comparisons': [
                {'label': '特殊情况下的时限', 'question': '60小时', 'source': '72小时'},
                {'label': '适用条件', 'question': '冬季11月15日～3月15日', 'source': '平均气温低于零下10℃的寒冷地区'},
            ],
            'sources': [{
                'kind': 'user_source', 'questionId': reserve['practiceId'], 'sourceId': reserve['sourceId'],
                'title': reserve['source'], 'locator': '单选原题143 · 单选表第145行 · 《铁路机车运用管理规则》第八十六条',
                'questionStem': reserve['q']['q'], 'optionLabel': 'B', 'optionText': '48小时', 'answerLabel': 'B',
                'rule': 'single_blank_answer', 'statementTruth': True, 'quote': quote,
                'sourceSha256': 'cfca2949e3b265386e892ff24a7cc5a41a5d50c066ffa39f953664dcc3132113',
                'version': '用户所附2023年竞赛题库（20230613版）；与本题所引规章、条号不同。',
            }],
        },
        'U-W-J0358': {
            'explanation': '已找到同一份Word中的相关填空：第239题（《机运细》第71条）写的是“安排好机车三日内检修计划交路”。本判断题（第73条）写的是“妥善安排机车二日内周转计划”。此前未把这处可用对照展示出来。',
            'note': '“二日”与“三日”是值得核查的差异，但两题引用第73条、第71条，任务表述也不同，不能仅凭相似文字就断定本题只错了一个数字。尚需对应版本第73条全文才能给出完整订正；原题给定答案仍为“错误”。',
            'comparisons': [
                {'label': '检修相关计划的表述（条款不同）', 'question': '第73条：二日内周转计划', 'source': '第71条：三日内检修计划交路'},
            ],
            'sources': [{
                'kind': 'user_source', 'questionId': schedule['practiceId'], 'sourceId': schedule['sourceId'],
                'title': '1_机调题库.docx', 'locator': '填空原题239 · Word第266段 · 《机运细》第71条',
                'quote': schedule['q']['x'],
                'sourceSha256': '1a17c6db00b46c016b7e46dad3595519a59da42054803ed5b8624387d3446f63',
                'version': '用户Word资料，版本未注明；与本题第73条不同。',
            }],
        },
    }
    for name in ['correction-data', 'judgment-explanation-data']:
        data = read(name)
        for qid, review in reviews.items():
            question = questions[qid]
            assert question['k'] == 'j' and question['a'] == 0
            entries = [e for e in data['entries'] if e['id'] == qid]
            assert len(entries) == 1
            entry = entries[0]
            # Pending remains pending: a related rule is not the missing original clause.
            assert entry['status'] == 'pending'
            for key in ['correctedText', 'search', 'related', 'changes']:
                entry.pop(key, None)
            entry.update(copy.deepcopy(review))
            entry.update(partialEvidence=True, auditReviewed=True, auditRevision='reported-contrasts-20261130-r44')
        suffix = '+reported-r44'
        data['revision'] = data['revision'].replace(suffix, '') + suffix
        payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        html = re.sub(r'(<script[^>]*id="' + name + r'"[^>]*>).*?(</script>)', lambda m: m[1] + payload + m[2], html, count=1, flags=re.S)
    return html
