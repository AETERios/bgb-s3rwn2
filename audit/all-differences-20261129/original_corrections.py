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
    from reported_contrasts import apply_reported_contrasts
    from repair_loco_correction import apply_repair_loco_correction
    from repair_return_correction import apply_repair_return_correction
    import runpy
    apply_full_review = runpy.run_path(str(ROOT / 'audit/full-review-20261130/apply_review.py'))['apply_full_review']
    return apply_repair_return_correction(apply_full_review(apply_repair_loco_correction(apply_reported_contrasts(apply_source_review(html)))))


def apply_source_review(html):
    """Only manually reviewed contrasts with complete, reproducible evidence are promoted."""
    from build_evidence import norm, original, source, SLOT

    def read(name):
        return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])

    bank = read('bank-data')
    questions = {q['i']: q for q in bank['q']}
    collection = json.loads((ROOT / 'audit/jidiao-merged-20261126/collection-data.json').read_text('utf-8'))
    originals = {o['sourceId']: o for o in collection['originals']}
    rows = json.loads((Path(__file__).parent / 'source-review-r41.json').read_text('utf-8'))
    datasets = {name: read(name) for name in ['correction-data', 'judgment-explanation-data']}
    for row in rows:
        q = questions[row['id']]
        assert q['q'] == row['expectedStem'] and q['k'] == 'j' and q['a'] == 0
        quote = row['sourceQuote']
        if row['status'] == 'original_correction':
            o = originals[row['sourceId']]
            assert o['kind'] == 'j' and o['q']['a'] == 0 and quote == o['sourceCorrection']
            sources = [{
                'kind': 'user_source', 'title': o['source'], 'sourceId': o['sourceId'],
                'questionId': o['practiceId'], 'questionStem': o['q']['q'], 'judgmentAnswer': False,
                'locator': f"判断原题{o['number']} · 判断表第{o['row']}行E列“正确答案” · {o['citation']}",
                'quote': quote, 'sourceSha256': SHA,
                'version': '用户所附2023年竞赛题库（20230613版）；按原表明确订正学习。',
            }]
        else:
            sq = questions[row['sourceId']]
            assert original(sq) and sq['i'] != q['i']
            index = row.get('sourceOptionIndex')
            if sq['k'] == 'j':
                assert sq['a'] == 1 and quote == sq['q']
            elif sq['k'] == 'f':
                assert quote in sq['x']
            else:
                assert sq['k'] == 'c' and index == sq['a']
                assert quote == re.sub(SLOT, lambda _: sq['o'][index], sq['q'])
            sources = [source(sq, quote, index, row['sourceRule'])]
        opposite = [other for other in questions.values() if original(other) and other['k'] == 'j'
                    and other['a'] == 0 and norm(other['q']) == norm(row.get('correctedText', quote))]
        if row['status'] == 'conflict':
            conflicting = questions[row['conflictSourceId']]
            assert conflicting in opposite
            sources.append(source(conflicting, conflicting['q'], rule='judgment_answer'))
        else:
            assert not opposite, (q['i'], 'Conflicting answer requires review')
        correction = {key: copy.deepcopy(row[key]) for key in ['id', 'status', 'explanation']}
        correction['sources'] = sources
        if row.get('correctedText'):
            correction['correctedText'] = row['correctedText']
        correction['note'] = ('原题库答案存在冲突；保留原题与原答案，待核对条款。' if row['status'] == 'conflict'
                              else '已逐项核对题干条件和完整错点；仅按所附资料口径学习，原题与原答案保持不变。')
        for name, data in datasets.items():
            matches = [entry for key in ['entries', 'verifiedEntries'] for entry in data.get(key, [])
                       if entry['id'] == q['i']]
            if not matches:
                data['entries'].append(copy.deepcopy(correction))
            for entry in matches:
                entry.clear()
                entry.update(copy.deepcopy(correction))
    for name, data in datasets.items():
        data['revision'] = data['revision'].split('+source-r41')[0] + '+source-r41'
        payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        html = re.sub(r'(<script[^>]*id="' + name + r'"[^>]*>).*?(</script>)',
                      lambda m: m[1] + payload + m[2], html, count=1, flags=re.S)
    return html


if __name__ == '__main__':
    path = ROOT / 'index.html'
    path.write_text(apply_original_corrections(path.read_text('utf-8')), 'utf-8')
    print('Applied original Excel correction and 18 reviewed source contrasts')
