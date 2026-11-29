"""Apply corrections explicitly supplied in original documents, including dedup aliases."""
import copy
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ID = 'U-N-J0252'
STEM = '牵引总重吨公里为机车牵引列车（不包括单机牵引车辆）完成的工作量。'
QUOTE = '牵引总重吨公里：为机车牵引列车（包括单机牵引车辆）完成的工作量。'
SHA = 'cfca2949e3b265386e892ff24a7cc5a41a5d50c066ffa39f953664dcc3132113'


def apply_original_corrections(html):
    def read(name):
        return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])

    bank = read('bank-data')
    question = next(q for q in bank['q'] if q['i'] == ID)
    assert question['q'] == STEM and question['k'] == 'j' and question['a'] == 0
    assert bank['dup']['U-X-J0387'] == ID
    # Independently checked against original workbook 判断!A389:J389, including E389.
    # The previous y:b reference points back to this question; it is not evidence.
    source = {
        'kind': 'user_source', 'title': '客观试题汇总（不含计算题）.xlsx',
        'locator': '判断原题387 · 判断表第389行E列“正确答案” · 原表引《机车统计规则》（铁发改〔2020〕203号）第三十七条',
        'sourceId': 'JM-X-J0387', 'questionId': ID, 'questionStem': STEM,
        'judgmentAnswer': False, 'quote': QUOTE, 'sourceSha256': SHA,
        'version': '用户所附2023年竞赛题库（20230613版）；按原表明确订正学习。',
    }
    correction = {
        'id': ID, 'status': 'original_correction', 'correctedText': QUOTE,
        'explanation': '错在“不包括”。原表“正确答案”明确写的是“包括单机牵引车辆”：单机牵引车辆完成的工作量，也计入牵引总重吨公里。',
        'changes': [{'wrong': '不包括单机牵引车辆', 'right': '包括单机牵引车辆'}],
        'sources': [source],
        'note': '依据原始Excel的明确订正栏，已覆盖本题错误点；不再把去重别名引用当作独立原文。',
    }
    for name in ['correction-data', 'judgment-explanation-data']:
        data = read(name)
        matches = [e for e in data['entries'] if e['id'] == ID]
        assert len(matches) == 1
        matches[0].clear()
        matches[0].update(copy.deepcopy(correction))
        data['revision'] = data['revision'].split('+source-r40')[0] + '+source-r40'
        payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        html = re.sub(r'(<script[^>]*id="' + name + r'"[^>]*>).*?(</script>)',
                      lambda m: m[1] + payload + m[2], html, count=1, flags=re.S)
    return html


if __name__ == '__main__':
    path = ROOT / 'index.html'
    path.write_text(apply_original_corrections(path.read_text('utf-8')), 'utf-8')
    print('Applied original Excel correction: U-N-J0252 / 判断!E389')
