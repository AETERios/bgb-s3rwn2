"""Apply only the reviewed return-question explanation; never rebuild the bank."""
import copy
import hashlib
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(__file__).resolve().parent
FULL = ROOT / 'audit/full-explanations-20261209'

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf8')

review = read(OUT / 'review.json')
manual = read(FULL / 'decisions.json')
evidence = read(ROOT / 'explanation-evidence.json')
coverage = read(FULL / 'coverage.json')
metadata = {x['key']: x for x in read(ROOT / 'audit/full-regulation-sources-20261204/source-manifest.json') if 'key' in x}

for qid, change in review.items():
    # Keep the same canonical manual-decision format used by the full builder.
    manual[qid] = change
    entry = evidence['entries'][qid]
    before_status = entry['status']
    entry.update(copy.deepcopy({k: v for k, v in change.items() if k != 'refs'}))
    entry.pop('base', None)
    for ref in change['refs']:
        meta = metadata[ref['key']]
        year = re.search(r'(?:19|20)\d{2}', ref['key'])
        source = {
            'kind': 'regulation', 'sourceKey': ref['key'],
            'title': meta['title'], 'url': meta.get('url', ''),
            'page': ref.get('page'), 'quote': ref.get('quote', ''),
            'edition': meta.get('scope', '') or (year.group(0) + '年所引版本' if year else ''),
            'locator': '第' + str(ref['article']) + '条' if ref.get('article') else ''
        }
        key = hashlib.sha256(json.dumps(source, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]
        evidence['sources'][key] = source
        if key not in entry['refs']:
            entry['refs'].append(key)
    if before_status != entry['status']:
        coverage['coverage'][before_status] -= 1
        coverage['coverage'][entry['status']] = coverage['coverage'].get(entry['status'], 0) + 1

unresolved = [x for x in read(FULL / 'unresolved.json') if x['id'] not in review]
coverage['unresolved'] = len(unresolved)
coverage['sources'] = len(evidence['sources'])
(FULL / 'decisions.json').write_text(json.dumps(manual, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
save(ROOT / 'explanation-evidence.json', evidence)
save(FULL / 'coverage.json', coverage)
save(FULL / 'unresolved.json', unresolved)

for name in ['index.html', 'sw.js']:
    path = ROOT / name
    content = path.read_text(encoding='utf8')
    old = 'shiguang-unified-20261209-v10-r72'
    new = 'shiguang-unified-20261209-v10-r73'
    assert content.count(old) == 1 or (old not in content and content.count(new) == 1), name
    path.write_text(content.replace(old, new), encoding='utf8', newline='')
print(json.dumps({'questionsUpdated': list(review), 'unresolved': len(unresolved), 'version': 'r73'}, ensure_ascii=False))
