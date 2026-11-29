"""Audit source coverage and protect all data unrelated to reviewed explanations."""
import argparse
import collections
import hashlib
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
BASELINE = '8ccb45975600566b64a34074ee88e198635e72a5'


def datasets(html):
    return {re.search(r'id="([^"]+)"', tag)[1]: json.loads(body)
            for tag, body in re.findall(r'<script([^>]*type="application/json"[^>]*)>(.*?)</script>', html, re.S)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--xlsx', type=Path)
    args = parser.parse_args()
    current_html = (ROOT / 'index.html').read_text('utf-8')
    before = datasets(subprocess.run(['git', 'show', BASELINE + ':index.html'], cwd=ROOT,
                                    capture_output=True, check=True).stdout.decode('utf-8'))
    after = datasets(current_html)
    reviewed = json.loads((HERE / 'source-review-r41.json').read_text('utf-8'))
    changed_ids = {row['id'] for row in reviewed}
    for name, old in before.items():
        if name not in ['correction-data', 'judgment-explanation-data']:
            assert old == after[name], name
            continue
        old, new = old.copy(), after[name].copy()
        old.pop('revision')
        new.pop('revision')
        for key in ['entries', 'verifiedEntries']:
            if key in old:
                old[key] = [e for e in old[key] if e['id'] not in changed_ids]
                new[key] = [e for e in new[key] if e['id'] not in changed_ids]
        assert old == new, name
    previous = {e['id']: e for e in before['judgment-explanation-data']['entries']}
    judgments = {e['id']: e for e in after['judgment-explanation-data']['entries']}
    for row in reviewed:
        entry = judgments[row['id']]
        assert entry['status'] == row['status'] and entry['explanation'] == row['explanation']
        assert entry['sources'] and not entry.get('search')
        assert entry['status'] == 'conflict' or entry.get('correctedText')
    from original_corrections import apply_original_corrections
    assert apply_original_corrections(current_html) == current_html, 'Rebuild must be idempotent'
    collection = json.loads((ROOT / 'audit/jidiao-merged-20261126/collection-data.json').read_text('utf-8'))
    explicit = [o for o in collection['originals'] if o['kind'] == 'j' and o.get('sourceCorrection')]
    false_rows = [o for o in explicit if o['q']['a'] == 0]
    coverage = collections.Counter(judgments[o['practiceId']]['status'] for o in false_rows)
    # Every original false judgment with an explicit correction must be covered or flagged as conflicting.
    assert set(coverage) <= {'original_correction', 'conflict'}, coverage
    workbook_check = None
    if args.xlsx:
        from openpyxl import load_workbook
        digest = hashlib.sha256(args.xlsx.read_bytes()).hexdigest()
        assert digest == 'cfca2949e3b265386e892ff24a7cc5a41a5d50c066ffa39f953664dcc3132113'
        workbook = load_workbook(args.xlsx, read_only=True, data_only=True)
        rows = {i: row for i, row in enumerate(workbook['判断'].iter_rows(values_only=True), 1)}
        clean = lambda value: re.sub(r'\s+', '', str(value or ''))
        for original in explicit:
            assert clean(rows[original['row']][4]) == clean(original['sourceCorrection']), original['sourceId']
        workbook.close()
        workbook_check = {'sha256': digest, 'explicitCorrectionCellsChecked': len(explicit), 'mismatches': 0}
    report = {
        'baseline': BASELINE, 'questions': len(after['bank-data']['q']),
        'falseJudgments': len(judgments),
        'unrelatedDatasetsPreserved': 8, 'otherQuestionExplanationsPreserved': True,
        'reviewed': len(reviewed), 'specificExplanationsAdded': sum(r['status'] != 'conflict' for r in reviewed),
        'additionalConflictsIdentified': sum(r['status'] == 'conflict' for r in reviewed),
        'beforeStatuses': dict(collections.Counter(e['status'] for e in previous.values())),
        'afterStatuses': dict(collections.Counter(e['status'] for e in judgments.values())),
        'originalExcelFalseRowsWithExplicitCorrection': len(false_rows),
        'originalExcelFalseRowCoverage': dict(coverage), 'workbookVerification': workbook_check,
        'remainingPending': [e['id'] for e in judgments.values() if e['status'] == 'pending'],
        'remainingCandidateOnly': [e['id'] for e in judgments.values() if e['status'] == 'bank_contrast'],
        'reviewLimit': '全量筛查不等于全部人工审定。相似度候选仅作线索；本次人工核实并更新18处，其余未确认结论保持原状态。',
    }
    (HERE / 'source-review-r41-result.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    print(json.dumps({key: value for key, value in report.items() if key not in
                      ['remainingPending', 'remainingCandidateOnly', 'beforeStatuses', 'afterStatuses']}, ensure_ascii=False))


if __name__ == '__main__':
    main()
