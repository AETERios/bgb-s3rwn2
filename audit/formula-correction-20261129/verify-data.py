from pathlib import Path
import copy
import json
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'audit/evidence-20261129'))
from formula_judgments import apply_formula_crossrefs


def datasets(text):
    return {re.search(r'id="([^"]+)"', m[1])[1]: json.loads(m[2])
            for m in re.finditer(r'<script\b([^>]*)>(.*?)</script>', text, re.S)
            if 'application/json' in m[1]}


text = (ROOT / 'index.html').read_text(encoding='utf-8')
current = datasets(text)
baseline = datasets(subprocess.check_output(['git', 'show', 'HEAD:index.html'], cwd=ROOT).decode('utf-8'))
unchanged = [k for k in current if k != 'judgment-explanation-data']
assert len(unchanged) == 9 and all(current[k] == baseline[k] for k in unchanged)
a = {e['id']: e for e in current['judgment-explanation-data']['entries']}
b = {e['id']: e for e in baseline['judgment-explanation-data']['entries']}
assert a.keys() == b.keys() and [k for k in a if a[k] != b[k]] == ['U-W-J0045']
questions = {q['i']: q for q in current['bank-data']['q']}
target = a['U-W-J0045']
assert target['correctedText'] == questions['U-W-J0045']['q'][:-2]
assert {s['questionId'] for s in target['sources']} == {'U-X-F0397', 'U-N-S0587'}
assert 'search' not in target and 'related' not in target
checks = ['Nine other datasets and all original questions unchanged', 'Only reported judgment explanation changed', 'Two agreeing original sources; correction deletes only final ×2']
small = {id: copy.deepcopy(questions[id]) for id in ['U-W-J0045', 'U-X-F0397', 'U-N-S0587']}


def resolve(qs):
    entries = {'U-W-J0045': {'id': 'U-W-J0045', 'status': 'pending'}}
    return apply_formula_crossrefs(entries, qs)


assert resolve(small) == ['U-W-J0045']
for missing in ['U-X-F0397', 'U-N-S0587']:
    assert resolve({k: v for k, v in small.items() if k != missing}) == []
checks.append('Both fill and correctly answered positive choice evidence required')
negative = copy.deepcopy(small)
negative['U-N-S0587']['q'] = negative['U-N-S0587']['q'].replace('正确', '错误')
assert resolve(negative) == []
for key in ['auto', 'd', 'sourceOnly']:
    generated = copy.deepcopy(small)
    generated['U-X-F0397'][key] = 1
    assert resolve(generated) == []
checks.append('Negative questions and generated evidence cannot establish correction')
conflict = copy.deepcopy(small)
conflict['other'] = {**conflict['U-X-F0397'], 'i': 'other', 'x': conflict['U-X-F0397']['x'] + '×3'}
assert resolve(conflict) == []
choice_conflict = copy.deepcopy(small)
choice_conflict['other'] = {**choice_conflict['U-N-S0587'], 'i': 'other', 'a': 1}
assert resolve(choice_conflict) == []
for suffix in ['×1.5', '÷1.5', '×0', '+2']:
    altered = copy.deepcopy(small)
    altered['U-W-J0045']['q'] = altered['U-W-J0045']['q'][:-2] + suffix
    assert resolve(altered) == []
checks.append('Conflicting fill/choice formulas, decimals and other differences remain unresolved')
with tempfile.TemporaryDirectory() as tmp:
    js = Path(tmp) / 'app.js'
    js.write_text(text[text.rfind('<script>') + 8:text.rfind('</script>')], encoding='utf-8')
    for file in [js, ROOT / 'sw.js']:
        subprocess.run([r'C:/Users/eilot/.workbuddy/binaries/node/versions/22.22.2-3/node.exe', '--check', str(file)], check=True, capture_output=True)
checks.append('Application and service worker syntax pass')
result = {'version': 'shiguang-unified-20261129-v10-r35', 'passed': len(checks), 'checks': checks}
(Path(__file__).parent / 'data-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'passed': len(checks)}))
