from pathlib import Path
import hashlib
import json
import re
import subprocess
import xml.etree.ElementTree as E
import zipfile
from reported_contrasts import apply_reported_contrasts

ROOT = Path(__file__).resolve().parents[2]
BASE = Path('C:/Users/eilot/Desktop/杂项')
WORD = BASE / '1_机调题库.docx'
EXCEL = BASE / '080144757_2023年调度职业竞赛背规等参考试题（机车调度）/2023年全路机车调度员职业竞赛题库（20230613版）/客观试题汇总（不含计算题）.xlsx'


def datasets(html):
    return {re.search(r'id="([^"]+)"', tag)[1]: json.loads(body)
            for tag, body in re.findall(r'<script([^>]*type="application/json"[^>]*)>(.*?)</script>', html, re.S)}


html = (ROOT / 'index.html').read_text('utf-8')
before = datasets(subprocess.check_output(['git', 'show', '17fef02:index.html'], cwd=ROOT).decode('utf-8'))
after = datasets(html)
changed = {'correction-data', 'judgment-explanation-data'}
ids = {'U-W-J0178', 'U-W-J0358'}
assert before.keys() == after.keys()
for name, data in after.items():
    if name not in changed:
        assert data == before[name], name
    else:
        old = {e['id']: e for e in before[name]['entries']}
        new = {e['id']: e for e in data['entries']}
        assert old.keys() == new.keys()
        assert {qid for qid in new if new[qid] != old[qid]} == ids
        for qid in ids:
            assert new[qid]['status'] == 'pending' and new[qid]['partialEvidence']
            assert 'correctedText' not in new[qid] and 'search' not in new[qid]
            assert new[qid]['sources'] and new[qid]['comparisons']
        assert new['U-N-J0252']['status'] == 'original_correction'
        assert new['U-N-J0252']['correctedText'] == old['U-N-J0252']['correctedText']
assert apply_reported_contrasts(html) == html, 'idempotent build hook'

ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile(EXCEL) as z:
    shared = [''.join(e.itertext()) for e in E.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', ns)]
    row = E.fromstring(z.read('xl/worksheets/sheet1.xml')).find('m:sheetData/m:row[@r="145"]', ns)
    values = {c.get('r'): shared[int(c.find('m:v', ns).text)] if c.get('t') == 's' else ''.join(c.itertext()) for c in row.findall('m:c', ns)}
    raw = '\n'.join(values.values())
    assert '为72小时' in raw and '平均气温低于零下10℃' in raw
    assert any(v == 'B' for v in values.values()) and any(v == '48小时' for v in values.values())
    assert '第八十六条' in raw

with zipfile.ZipFile(WORD) as z:
    w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
    paragraphs = [''.join(e.text or '' for e in p.iter(w + 't')) for p in E.fromstring(z.read('word/document.xml')).iter(w + 'p')]
    assert '第71条' in paragraphs[265] and '三日内检修' in paragraphs[265]
    assert '第51条' in paragraphs[568] and '60小时' in paragraphs[568]
    assert '第73条' in paragraphs[748] and '二日内周转计划' in paragraphs[748]
entries = {e['id']: e for e in after['judgment-explanation-data']['entries']}
for qid, path in [('U-W-J0178', EXCEL), ('U-W-J0358', WORD)]:
    assert hashlib.sha256(path.read_bytes()).hexdigest() == entries[qid]['sources'][0]['sourceSha256']

result = {'passed': True, 'bankUnchanged': True, 'unchangedDatasets': len(after) - 2,
          'changedExplanationsPerLayer': 2, 'originalSourcesChecked': ['单选!145', 'Word段266/569/749'],
          'unresolvedClausesNotPromoted': True, 'idempotent': True}
(Path(__file__).parent / 'reported-r44-data-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', 'utf-8')
print(json.dumps(result, ensure_ascii=False))
