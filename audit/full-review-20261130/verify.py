"""Check immutable question data, evidence provenance, rebuilds and exact overlay scope."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import runpy
import subprocess
from apply_review import apply_full_review, read_data, fingerprint
from retrieve import BASE_COMMIT, SLOT
from review_candidates import tokens

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
old = subprocess.check_output(['git', 'show', BASE_COMMIT + ':index.html'], cwd=ROOT).decode('utf-8')
html = (ROOT / 'index.html').read_text('utf-8')
overlay = json.loads((HERE / 'approved-overlay.json').read_text('utf-8'))
names = [re.search(r'id="([^"]+)"', tag)[1] for tag in re.findall(r'<script[^>]*>', html)
         if 'type="application/json"' in tag and 'id=' in tag]
assert len(names) == 10, names
before, after = ({n: read_data(s, n) for n in names} for s in (old, html))
changed = {n for n in names if before[n] != after[n]}
assert changed == {'correction-data', 'judgment-explanation-data', 'objective-explanation-data'}, changed
assert fingerprint(after['bank-data']) == overlay['bankFingerprint']
bank = {q['i']: q for q in after['bank-data']['q']}
assert len(bank) == 13391
assert re.search(r'<script[^>]*id="bank-data"[^>]*>(.*?)</script>', old, re.S)[1] == re.search(r'<script[^>]*id="bank-data"[^>]*>(.*?)</script>', html, re.S)[1]
approved = {r['id'] for r in overlay['judgments'] + overlay['conflicts']}
assert 'j1-1336' not in approved and 'j2-1169' not in approved
for name in ['correction-data', 'judgment-explanation-data']:
    for key in ['entries', 'verifiedEntries']:
        b = {e['id']: e for e in before[name].get(key, [])}
        a = {e['id']: e for e in after[name].get(key, [])}
        assert not (b.keys() - a.keys())
        assert all(a[i] == e for i, e in b.items() if i not in approved), name
for row in overlay['judgments']:
    assert row['expectedStem'] == bank[row['id']]['q']
    assert row['sources'] and row['changes'] and row['correctedText'] and row['explanation']
    for s in row['sources']:
        q = bank[s['questionId']]
        assert fingerprint(q) == row['sourceFingerprints'][q['i']]
        if s['rule'] == 'judgment_answer':
            assert q['k'] == 'j' and q['a'] == 1
            assert tokens(s['quote']) == tokens(q['q'])
        elif s['rule'] == 'retained_source_text':
            assert tokens(s['quote']) in tokens(q.get('x') or q['q'])
        elif s['rule'] == 'single_blank_answer':
            assert q['k'] == 'c' and s['optionIndex'] == q['a']
            rebuilt = re.sub(SLOT, lambda _: q['o'][q['a']], q['q'])
            assert tokens(rebuilt) == tokens(s['quote']), q['i']
        elif s['rule'] == 'multiple_answer_composition':
            assert q['k'] == 'm'
            rebuilt = re.sub(SLOT, lambda _: '、'.join(q['o'][i] for i in q['a']), q['q'])
            assert tokens(rebuilt) == tokens(s['quote'])
    for name in ['correction-data', 'judgment-explanation-data']:
        e = next(e for e in after[name]['entries'] if e['id'] == row['id'])
        assert e['status'] == 'bank_option_contrast' and e['correctedText'] == row['correctedText']
updates = {(e['id'], e['index']) for e in overlay['objectives']}
assert ('j2-1097', 1) not in updates, 'a multi-choice list fragment must not be judged as the entire statement'
objbefore = {e['id']: e for e in before['objective-explanation-data']['entries']}
objective_count = 0
for e in after['objective-explanation-data']['entries']:
    assert len(e['options']) == len(bank[e['id']]['o'])
    for option in e['options']:
        i = option['index']; prev = objbefore[e['id']]['options'][i]
        objective_count += 1
        assert option.get('shouldSelect') == prev.get('shouldSelect'), (e['id'], i)
        if (e['id'], i) not in updates:
            assert option == prev
        else:
            assert option['sources'] and option['explanation']
assert objective_count == 19257
assert tokens('1.5米') != tokens('15米')
assert tokens('1/3') != tokens('1/5')
assert tokens('△1') != tokens('△2')
assert tokens('(3+5)/2') != tokens('3+5/2')
assert apply_full_review(html) == html
import sys
sys.path.insert(0, str(ROOT / 'audit/all-differences-20261129'))
repair = runpy.run_path(str(ROOT / 'audit/all-differences-20261129/original_corrections.py'))['apply_original_corrections']
rebuilt = repair(html)
assert all(read_data(rebuilt, n) == after[n] for n in names), 'full rebuild lost fixes'
assert 'shiguang-unified-20261130-v10-r46' in html
assert 'shiguang-unified-20261130-v10-r46' in (ROOT / 'sw.js').read_text('utf-8')
scripts = [m[2] for m in re.finditer(r'<script([^>]*)>(.*?)</script>', html, re.S)
           if 'application/json' not in m[1] and 'src=' not in m[1]]
node = r'C:/Users/eilot/.workbuddy/binaries/node/versions/22.22.2-3/node.exe'
for i, script in enumerate(scripts):
    p = HERE / ('syntax-' + str(i) + '.js'); p.write_text(script, 'utf-8')
    result = subprocess.run([node, '--check', str(p)], capture_output=True, text=True, encoding='utf-8')
    assert result.returncode == 0, result.stderr[-1200:]
judgments = after['judgment-explanation-data']['entries']
pending = [e['id'] for e in judgments if e['status'] in ['pending', 'bank_contrast', 'conflict']]
result = dict(passed=True, unchangedDatasets=7, bankQuestionsUnchanged=len(bank),
              judgmentContrastsAdded=len(overlay['judgments']), optionsAudited=objective_count,
              objectiveChanges=len(updates), judgmentStatuses=dict(Counter(e['status'] for e in judgments)),
              unresolvedJudgmentCount=len(pending), unresolvedJudgmentIds=pending,
              syntaxCheckedScripts=len(scripts), idempotent=True, fullRebuildPreserved=True)
(HERE / 'data-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), 'utf-8')
print(json.dumps({k: v for k, v in result.items() if k != 'unresolvedJudgmentIds'}, ensure_ascii=False))
