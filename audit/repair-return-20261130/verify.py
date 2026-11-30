"""Verify the reported correction and preserve every unrelated bank dataset."""
from collections import Counter
import json
from pathlib import Path
import re
import runpy
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
BASE = '3472893d054f58f50447a56d18b01fe62ae68e02'
html = (ROOT / 'index.html').read_text('utf-8')
before = subprocess.check_output(['git', 'show', BASE + ':index.html'], cwd=ROOT).decode('utf-8')


def read(text, name):
    return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', text, re.S)[1])


names = re.findall(r'<script[^>]*id="([^"]+-data)"', html)
changed = {'correction-data', 'judgment-explanation-data'}
for name in names:
    old, new = read(before, name), read(html, name)
    if name not in changed:
        assert old == new, name
        continue
    for key in old.keys() | new.keys():
        if key == 'revision':
            continue
        if key in ('entries', 'verifiedEntries'):
            old_entries = {e['id']: e for e in old.get(key, [])}
            new_entries = {e['id']: e for e in new.get(key, [])}
            assert old_entries.keys() == new_entries.keys()
            assert all(e == new_entries[i] for i, e in old_entries.items() if i != 'U-W-J0228')
        else:
            assert old.get(key) == new.get(key)
entry = next(e for e in read(html, 'judgment-explanation-data')['entries'] if e['id'] == 'U-W-J0228')
assert entry['status'] == 'bank_option_contrast'
assert entry['changes'] == [{'wrong': '其他机车', 'right': '其他检修机车'}]
assert entry['sources'][0]['quote'].startswith('3.其他检修机车：（3）C6修')
assert entry['sources'][1]['questionId'] == 'U-X-S0580'
assert not any(k in entry for k in ['search', 'related', 'partialEvidence'])
assert '第十八条' in entry['note'] and '第19条' in entry['note']
repair = runpy.run_path(str(ROOT / 'audit/all-differences-20261129/repair_return_correction.py'))['apply_repair_return_correction']
assert repair(html) == html, 'not idempotent'
sys.path.insert(0, str(ROOT / 'audit/all-differences-20261129'))
rebuild = runpy.run_path(str(ROOT / 'audit/all-differences-20261129/original_corrections.py'))['apply_original_corrections']
rebuilt = rebuild(html)
assert all(read(rebuilt, name) == read(html, name) for name in names), 'rebuild loses corrections'
node = r'C:/Users/eilot/.workbuddy/binaries/node/versions/22.22.2-3/node.exe'
for i, m in enumerate(re.finditer(r'<script([^>]*)>(.*?)</script>', html, re.S)):
    if 'application/json' in m[1] or 'src=' in m[1]:
        continue
    path = HERE / ('syntax-' + str(i) + '.js')
    path.write_text(m[2], 'utf-8')
    result = subprocess.run([node, '--check', str(path)], capture_output=True, text=True)
    assert result.returncode == 0, result.stderr[-1200:]
assert 'shiguang-unified-20261130-v10-r47' in html
assert 'shiguang-unified-20261130-v10-r47' in (ROOT / 'sw.js').read_text('utf-8')
statuses = Counter(e['status'] for e in read(html, 'judgment-explanation-data')['entries'])
result = dict(passed=True, questionCount=len(read(html, 'bank-data')['q']),
              unchangedDatasets=len(names)-2, onlyChangedQuestion='U-W-J0228',
              idempotent=True, fullRebuildPreserved=True,
              remainingUnresolved=sum(statuses[s] for s in ['pending', 'bank_contrast', 'conflict']))
(HERE / 'data-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), 'utf-8')
print(json.dumps(result, ensure_ascii=False))
