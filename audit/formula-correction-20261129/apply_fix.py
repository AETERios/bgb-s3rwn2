from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'audit/evidence-20261129'))
from formula_judgments import apply_formula_crossrefs

p = ROOT / 'index.html'
text = p.read_text(encoding='utf-8')
pattern = lambda name: r'(<script[^>]*id="' + name + r'"[^>]*>)(.*?)(</script>)'
bank = json.loads(re.search(pattern('bank-data'), text, re.S)[2])
match = re.search(pattern('judgment-explanation-data'), text, re.S)
data = json.loads(match[2])
entries = {e['id']: e for e in data['entries']}
changed = apply_formula_crossrefs(entries, {q['i']: q for q in bank['q']})
assert changed == ['U-W-J0045'], changed
data.update(entries=list(entries.values()), revision='judgment-explanations-20261129-r35')
encoded = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', r'<\/')
text = text[:match.start(2)] + encoded + text[match.end(2):]
p.write_text(text.replace('shiguang-unified-20261129-v10-r34', 'shiguang-unified-20261129-v10-r35'), encoding='utf-8')
sw = ROOT / 'sw.js'
sw.write_text(sw.read_text(encoding='utf-8').replace('shiguang-unified-20261129-v10-r34', 'shiguang-unified-20261129-v10-r35'), encoding='utf-8')
print(json.dumps({'resolved': changed}))
