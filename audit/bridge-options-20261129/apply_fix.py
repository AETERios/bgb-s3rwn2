"""Apply the reviewed bridge explanation without regenerating other explanations."""
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'audit/evidence-20261129'))
from curated_options import apply_curated_options


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('</', r'<\/')


html_path = ROOT / 'index.html'
html = html_path.read_text(encoding='utf-8')
pattern = lambda name: r'(<script[^>]*id="' + name + r'"[^>]*>)(.*?)(</script>)'
bank = json.loads(re.search(pattern('bank-data'), html, re.S)[2])
match = re.search(pattern('objective-explanation-data'), html, re.S)
data = json.loads(match[2])
entries = {e['id']: e for e in data['entries']}
reviewed = {}
apply_curated_options(reviewed, {q['i']: q for q in bank['q']})
for key, entry in reviewed.items():
    for option in entry['options']:
        refs = []
        for source in option['sources']:
            if source not in data['sources']:
                data['sources'].append(source)
            refs.append({'ref': data['sources'].index(source)})
        option['sources'] = refs
    entries[key] = entry
data.update(entries=list(entries.values()), revision='objective-explanations-20261129-r33')
html = html[:match.start(2)] + encode(data) + html[match.end(2):]
old = 'const wrong=holes.length===1?q.q.replace(slot,()=>q.o[i]):q.o[i];'
new = 'const wrong=detail.comparisonText ?? (holes.length===1?q.q.replace(slot,()=>q.o[i]):q.o[i]);'
assert old in html or new in html
html = html.replace(old, new).replace('shiguang-unified-20261129-v10-r32', 'shiguang-unified-20261129-v10-r33')
html_path.write_text(html, encoding='utf-8')
sw = ROOT / 'sw.js'
sw.write_text(sw.read_text(encoding='utf-8').replace('shiguang-unified-20261129-v10-r32', 'shiguang-unified-20261129-v10-r33'), encoding='utf-8')
print('Applied one reviewed question; original bank and records untouched.')
