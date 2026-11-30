"""Checked post-overhaul repair classification; keep source versions explicit."""
import copy
import json
import re

ID = 'U-W-J0228'
REVISION = 'repair-return-20261130-r47'
PDF_URL = 'https://jacksing.top/upload/sucai/《铁路机车统计规则》-铁发改%20[2020]%20203号.pdf'
QUOTE = 'C6修或大修、C5修或轻大修、C4修或中修机车回本段后进行整修时，自实际整修时起至实际完成交车时止（包括机车信号、机车自动停车装置、列车无线调度电话、列车运行监控记录装置等行车安全设备的安装时间）。'


def apply_repair_return_correction(html):
    def read(name):
        return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])

    bank = {q['i']: q for q in read('bank-data')['q']}
    target, source = bank[ID], bank['U-X-S0580']
    assert target['k'] == 'j' and target['a'] == 0
    assert target['q'].endswith('至实际完成交车时止转入其他机车')
    assert source['a'] == 1 and source['o'][1] == '其他检修机车'
    corrected = target['q'].replace('转入其他机车', '按其他检修机车统计') + '。'
    correction = {
        'id': ID, 'status': 'bank_option_contrast', 'correctedText': corrected,
        'explanation': '错在统计类别：“其他机车”应为“其他检修机车”。C6修或大修、C5修或轻大修、C4修或中修机车回本段后整修，自实际整修时起至实际完成交车时止，属于“其他检修机车”。不要与“入厂、段修理前拆卸行车安全设备”的另一种情形混用；后者按非运用其他机车统计。',
        'changes': [{'wrong': '其他机车', 'right': '其他检修机车'}],
        'note': '已核对2020年《铁路机车统计规则》第十八条（二）3“其他检修机车”下第（3）项的完整情形，并与竞赛单选580的整修类别交叉核对。原Word标第19条，竞赛原表及2020年规则标第18条，分别保留；此处按所附资料口径学习，不将公开副本认定为2026现行规则。',
        'sources': [
            {'kind': 'web', 'title': '《铁路机车统计规则》（铁发改〔2020〕203号）原文PDF',
             'url': PDF_URL, 'locator': '第十八条（二）3“其他检修机车”第（3）项 · 正文第16页',
             'quote': '3.其他检修机车：（3）' + QUOTE,
             'version': '2020年规则公开副本；核对修竣回段后整修的具体情形及上级分类标题。',
             'checkedAt': '2026-11-30'},
            {'kind': 'user_source', 'title': '客观试题汇总（不含计算题）.xlsx',
             'questionId': source['i'], 'sourceId': 'JM-X-S0580',
             'questionStem': source['q'], 'optionLabel': 'B', 'optionText': source['o'][1],
             'answerLabel': 'B', 'quote': source['q'].replace('（）', source['o'][1]),
             'locator': '单选原题580 · 单选表第582行 · 原表引2020年规则第十八条',
             'sourceSha256': 'cfca2949e3b265386e892ff24a7cc5a41a5d50c066ffa39f953664dcc3132113',
             'rule': 'positive_statement_answer', 'statementTruth': True,
             'version': '用户所附2023年竞赛题库（20230613版）；与原始导入记录核对。'},
        ],
        'auditReviewed': True, 'auditRevision': REVISION,
    }
    for name in ('correction-data', 'judgment-explanation-data'):
        data = read(name)
        matches = [e for key in ('entries', 'verifiedEntries') for e in data.get(key, []) if e['id'] == ID]
        assert matches
        for entry in matches:
            entry.clear()
            entry.update(copy.deepcopy(correction))
        suffix = '+repair-return-r47'
        data['revision'] = data['revision'].replace(suffix, '') + suffix
        payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        html = re.sub(r'(<script[^>]*id="' + name + r'"[^>]*>).*?(</script>)',
                      lambda m: m[1] + payload + m[2], html, count=1, flags=re.S)
    return html
