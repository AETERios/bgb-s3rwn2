"""Compare every new form/name pair with the ruled table in the source PDF."""
import hashlib
import json
import re
import subprocess
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[2]
AUDIT = Path(__file__).resolve().parent
source = ROOT / 'audit/pending-source-review-20261202/statistics-2020.pdf'
guide = json.loads((ROOT / 'guide-data.json').read_text(encoding='utf-8'))
manifest = json.loads((ROOT / 'topic-data.json').read_text(encoding='utf-8'))
baseline = json.loads((AUDIT / 'baseline.json').read_text(encoding='utf-8'))
checks = []


def check(name, result):
    checks.append({'name': name, 'pass': bool(result)})
    assert result, name


def norm(text):
    text = re.sub(r'\s+', '', text).replace('－', '—').replace('-', '—')
    return re.sub(r'^机报—', '机报', text)


expected = {}
with pdfplumber.open(source) as pdf:
    for n in [23, 24]:
        for table in pdf.pages[n].extract_tables():
            for row in table:
                if len(row) == 5 and (row[1] or '').startswith('机报'):
                    expected[norm(row[1])] = norm(row[0])

topic = next(t for t in guide['topics'] if t['id'] == 'jibao')
actual = {norm(r['term']): norm(r['detail']) for r in topic['rows']}
check('33个机报表号和名称与PDF表格逐项相符', len(expected) == 33 and actual == expected)
check('来源定位第36条PDF24至25页', [r['page'] for r in topic['refs']] == [24, 25])
check('保留不连续表号及字母后缀', '机报16' not in actual and actual['机报5—C'] == '货运列车密度表' and actual['机报7—B'] == '货运清算空车车辆走行工作量报表')
document = (ROOT / '易混考点分类速查.md').read_text(encoding='utf-8')
check('复习文档包含全部33项对照', all(r['term'] in document and r['detail'] in document for r in topic['rows']))
for filename, key in [('guide-data.json', 'topics'), ('topic-data.json', 'topics')]:
    old = json.loads(subprocess.check_output(['git', 'show', baseline['head'] + ':' + filename], cwd=ROOT))
    current = guide if filename.startswith('guide') else manifest
    by_id = {t['id']: t for t in current[key]}
    check(filename + '原有37专题内容及题序不变', len(old[key]) == 37 and all(by_id[t['id']] == t for t in old[key]))

jibao_ids = next(t for t in manifest['topics'] if t['id'] == 'jibao')['ids']
check('8道机报及机统对照原题全部纳入', set(jibao_ids) == {'U-X-S0604', 'U-X-S0605', 'U-X-F0385', 'U-N-S0017', 'U-N-S0018', 'U-N-S0290', 'U-N-S0314', 'U-N-S0393'})
report = {'checks': checks, 'source': {'file': str(source.relative_to(ROOT)), 'sha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'edition': '2020 · 铁发改〔2020〕203号', 'pdfPages': [24, 25], 'rows': len(expected)}, 'note': 'U-X-F0385原题称机报9为机车检修成绩报表；本表按2020版名称列示，原题与答案保持原样。'}
(AUDIT / 'source-verification.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'passed': len(checks), 'sourceRows': len(expected), 'trainingQuestions': len(jibao_ids)}, ensure_ascii=False))
