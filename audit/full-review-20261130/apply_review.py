"""Idempotently apply reviewed explanations without changing any bank or user data."""
import copy
import hashlib
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent


def read_data(html, name):
    return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])


def fingerprint(q):
    return hashlib.sha256(json.dumps(q, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def apply_full_review(html):
    overlay = json.loads((HERE / 'approved-overlay.json').read_text('utf-8'))
    bank = {q['i']: q for q in read_data(html, 'bank-data')['q']}
    datasets = {n: read_data(html, n) for n in (
        'correction-data', 'judgment-explanation-data', 'objective-explanation-data')}
    for row in overlay['judgments'] + overlay['conflicts']:
        assert bank[row['id']]['q'] == row['expectedStem'], (row['id'], 'question changed')
        for sid, sha in row.get('sourceFingerprints', {}).items():
            assert fingerprint(bank[sid]) == sha, (sid, 'source changed; review required')
        update = {k: copy.deepcopy(row[k]) for k in ('id', 'status', 'explanation', 'correctedText', 'changes', 'sources', 'note') if k in row}
        update['reviewRevision'] = overlay['revision']
        for name in ('correction-data', 'judgment-explanation-data'):
            data = datasets[name]
            matches = [e for key in ('entries', 'verifiedEntries') for e in data.get(key, []) if e['id'] == row['id']]
            if not matches:
                data['entries'].append(copy.deepcopy(update))
            for entry in matches:
                # Old search/candidate notices must not survive a completed explanation.
                if row['status'] == 'bank_option_contrast':
                    for stale in ('search', 'related', 'partialEvidence', 'comparisons'):
                        entry.pop(stale, None)
                entry.update(copy.deepcopy(update))
    objective = {e['id']: e for e in datasets['objective-explanation-data']['entries']}
    for row in overlay['objectives']:
        assert bank[row['id']]['o'][row['index']] == row['expectedOption']
        detail = next(e for e in objective[row['id']]['options'] if e['index'] == row['index'])
        detail.update({k: copy.deepcopy(v) for k, v in row.items() if k not in ('id', 'expectedOption', 'previousStatus')})
        detail['reviewRevision'] = overlay['revision']
    for name, data in datasets.items():
        data['revision'] = data['revision'].split('+full-review-r46')[0] + '+full-review-r46'
        payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        html = re.sub(r'(<script[^>]*id="' + name + r'"[^>]*>).*?(</script>)',
                      lambda m: m[1] + payload + m[2], html, count=1, flags=re.S)
    return html


if __name__ == '__main__':
    path = ROOT / 'index.html'
    path.write_text(apply_full_review(path.read_text('utf-8')), 'utf-8')
    print('Applied reviewed judgment and objective explanation overlay')
