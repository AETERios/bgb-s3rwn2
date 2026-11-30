"""Checked repair-locomotive definition, with original workbook provenance."""
import copy
import json
import re

ID = 'U-W-J0128'
QUOTE = '检修机车：为等待修理和修理中的机车。'
PDF_URL = 'https://jacksing.top/upload/sucai/《铁路机车统计规则》-铁发改%20[2020]%20203号.pdf'
SHA = 'cfca2949e3b265386e892ff24a7cc5a41a5d50c066ffa39f953664dcc3132113'


def apply_repair_loco_correction(html):
    def read(name):
        return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])

    bank = {q['i']: q for q in read('bank-data')['q']}
    question = bank[ID]
    assert question['k'] == 'j' and question['a'] == 0
    assert '处于修理中和等待检修交车' in question['q']
    source = bank['U-X-M0369']
    assert source['k'] == 'm' and source['a'] == [2, 3]
    assert source['o'] == ['定检', '临修', '等待修理', '修理中']
    single = bank['U-N-S0411']
    assert single['a'] == 3 and single['o'][3] == '等待修理和修理中的机车'
    correction = {
        'id': ID, 'status': 'bank_option_contrast', 'correctedText': QUOTE,
        'explanation': '错在“等待检修交车”，应为“等待修理”。检修机车包括等待修理和修理中的机车。竞赛多选第369题明确选C“等待修理”、D“修理中”；单选U-N-S0411也选“等待修理和修理中的机车”。',
        'changes': [{'wrong': '等待检修交车', 'right': '等待修理'}],
        'note': '已核对原始Excel多选表第371行及2020年《铁路机车统计规则》第十八条（二）的同一定义。原Word题干标第19条，原表及2020年规则标第18条，分别保留出处，不改原题、答案和学习记录。',
        'sources': [
            {
                'kind': 'user_source', 'title': '客观试题汇总（不含计算题）.xlsx',
                'questionId': 'U-X-M0369', 'sourceId': 'JM-X-M0369',
                'locator': '多选原题369 · 多选表第371行F/G/H/J列 · 《机车统计规则》（铁发改〔2020〕203号）第十八条',
                'questionStem': source['q'], 'optionLabel': 'C、D',
                'optionText': '等待修理；修理中', 'answerLabel': 'C、D',
                'rule': 'positive_statement_answer', 'statementTruth': True,
                'quote': QUOTE, 'sourceSha256': SHA,
                'version': '用户所附2023年竞赛题库（20230613版）；按原表所引2020年规则核对。',
            },
            {
                'kind': 'bank', 'questionId': 'U-N-S0411',
                'questionStem': single['q'], 'optionLabel': 'D',
                'optionText': single['o'][3], 'answerLabel': 'D',
                'rule': 'positive_statement_answer', 'statementTruth': True,
                'quote': QUOTE, 'version': '现有题库单选题及给定答案，用作交叉核对。',
            },
            {
                'kind': 'web', 'title': '《铁路机车统计规则》（铁发改〔2020〕203号）原文PDF',
                'url': PDF_URL, 'locator': '第十八条（二）检修机车 · 正文第14页',
                'quote': QUOTE, 'version': '2020年规则公开副本；已核对定义原句。',
                'checkedAt': '2026-11-30',
            },
        ],
        'auditReviewed': True, 'auditRevision': 'repair-loco-20261130-r45',
    }
    for name in ['correction-data', 'judgment-explanation-data']:
        data = read(name)
        entries = [e for e in data['entries'] if e['id'] == ID]
        assert len(entries) == 1
        entries[0].clear()
        entries[0].update(copy.deepcopy(correction))
        suffix = '+repair-loco-r45'
        data['revision'] = data['revision'].replace(suffix, '') + suffix
        payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        html = re.sub(r'(<script[^>]*id="' + name + r'"[^>]*>).*?(</script>)',
                      lambda m: m[1] + payload + m[2], html, count=1, flags=re.S)
    return html
