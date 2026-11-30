from pathlib import Path
import hashlib
import json
import re
import subprocess
import xml.etree.ElementTree as E
import zipfile
from repair_loco_correction import apply_repair_loco_correction, ID, QUOTE, SHA

ROOT = Path(__file__).resolve().parents[2]
EXCEL = Path('C:/Users/eilot/Desktop/杂项/080144757_2023年调度职业竞赛背规等参考试题（机车调度）/2023年全路机车调度员职业竞赛题库（20230613版）/客观试题汇总（不含计算题）.xlsx')


def datasets(html):
    return {re.search(r'id="([^"]+)"', tag)[1]: json.loads(body)
            for tag, body in re.findall(r'<script([^>]*type="application/json"[^>]*)>(.*?)</script>', html, re.S)}


html = (ROOT / 'index.html').read_text('utf-8')
before = datasets(subprocess.check_output(['git', 'show', 'e145bd7:index.html'], cwd=ROOT).decode('utf-8'))
after = datasets(html)
assert before.keys() == after.keys()
for name, data in after.items():
    if name not in ['correction-data', 'judgment-explanation-data']:
        assert data == before[name], name
    else:
        old = {e['id']: e for e in before[name]['entries']}
        new = {e['id']: e for e in data['entries']}
        assert old.keys() == new.keys()
        assert {qid for qid in new if new[qid] != old[qid]} == {ID}
        assert new[ID]['status'] == 'bank_option_contrast'
        assert new[ID]['correctedText'] == QUOTE
        assert len(new[ID]['sources']) == 3
        assert not any(k in new[ID] for k in ['search', 'related', 'partialEvidence'])
assert hashlib.sha256(EXCEL.read_bytes()).hexdigest() == SHA
ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile(EXCEL) as z:
    strings = [''.join(si.itertext()) for si in E.fromstring(z.read('xl/sharedStrings.xml')).findall('s:si', ns)]
    row = E.fromstring(z.read('xl/worksheets/sheet2.xml')).find('.//s:row[@r="371"]', ns)
    cells = {c.attrib['r']: strings[int(c.find('s:v', ns).text)] if c.attrib.get('t') == 's'
             else c.findtext('s:v', default='', namespaces=ns) for c in row}
assert cells['A371'] == '369' and cells['H371'] == 'CD'
assert cells['F371'] == '等待修理' and cells['G371'] == '修理中'
assert '第十八条' in cells['J371']
assert apply_repair_loco_correction(html) == html
assert 'shiguang-unified-20261130-v10-r45' in html
assert 'shiguang-unified-20261130-v10-r45' in (ROOT / 'sw.js').read_text('utf-8')
result = {'passed': True, 'changedQuestionIds': [ID], 'unchangedDatasets': 8,
          'bankQuestionsUnchanged': len(after['bank-data']['q']), 'originalWorkbookRow': cells,
          'originalWorkbookSha256': SHA, 'idempotent': True}
(Path(__file__).parent / 'repair-r45-data-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', 'utf-8')
print(json.dumps({k: v for k, v in result.items() if k != 'originalWorkbookRow'}, ensure_ascii=False))
