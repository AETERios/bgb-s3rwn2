"""Restrict automatic proposals to localized, substantive contrasts in the same cited clause."""
from pathlib import Path
import collections
import json
import re
from review_candidates import tokens, citation

HERE = Path(__file__).parent
NUM = re.compile(r'(?:\d+(?:[.:]\d+)?|[一二三四五六七八九十百千万两]+)$')
MODALS = {'', '不', '未', '非', '无', '有', '不得', '不准', '必须', '严禁', '禁止',
          '应', '应当', '可以', '允许', '不能', '不应', '可', '不可', '不许', '不必'}
PAIRS = {('以上', '以下'), ('以下', '以上'), ('以内', '以外'), ('以外', '以内'),
         ('上', '下'), ('下', '上'), ('左', '右'), ('右', '左'), ('前', '后'), ('后', '前'),
         ('红', '黄'), ('红', '绿'), ('黄', '红'), ('黄', '绿'), ('绿', '红'), ('绿', '黄'),
         ('年', '月'), ('月', '年'), ('增', '减'), ('减', '增'), ('挂', '甩'), ('甩', '挂')}


def substantive(change):
    a, b = change['wrong'], change['right']
    if a and b and NUM.fullmatch(a) and NUM.fullmatch(b):
        return 'numeric_threshold'
    if a != b and a in MODALS and b in MODALS:
        return 'requirement_or_negation'
    if (a, b) in PAIRS:
        return 'explicit_qualifier'
    return None


def main():
    rows = json.loads((HERE / 'compact-review.json').read_text('utf-8'))
    facts = json.loads((HERE / 'facts.json').read_text('utf-8'))
    positive = collections.defaultdict(list)
    for fact in facts:
        positive[tokens(fact['text'])].append(fact)
    proposals, rejected = [], []
    for row in rows:
        reasons = [substantive(c) for c in row['changes']]
        # A true statement matching the alleged false stem is a conflict, not a correction.
        matching_true = [f for f in positive[tokens(row['stem'])] if f['source']['questionId'] != row['id']]
        if matching_true:
            rejected.append({'id': row['id'], 'reason': 'contradictory_positive_fact'})
            continue
        if not row['sameCitation'] or not all(reasons):
            continue
        if row['hit']['source']['rule'] not in ['judgment_answer', 'retained_source_text', 'original_explicit_correction']:
            continue
        if row['hit']['ratio'] < .88:
            continue
        # More than one incompatible high-recall source must be reviewed instead of picking the first.
        alternatives = []
        from review_candidates import differences
        for hit in row['hits']:
            if not citation(row['stem']).intersection(citation(hit['text'])):
                continue
            cs = differences(row['stem'], hit['text'])
            if cs and len(cs) == len(row['changes']) and all(substantive(c) for c in cs):
                if tokens(hit['text']) != tokens(row['hit']['text']):
                    alternatives.append(hit)
        if alternatives:
            rejected.append({'id': row['id'], 'reason': 'incompatible_alternative_sources'})
            continue
        proposals.append({'id': row['id'], 'expectedStem': row['stem'], 'previousStatus': row['status'],
                          'correctedText': row['hit']['text'], 'changes': row['changes'],
                          'sources': [f['source'] for f in positive[tokens(row['hit']['text'])]][:3],
                          'rule': 'same_clause_localized_contrast', 'checks': reasons})
    (HERE / 'structured-proposals.json').write_text(json.dumps(proposals, ensure_ascii=False, indent=2), 'utf-8')
    (HERE / 'rejected-proposals.json').write_text(json.dumps(rejected, ensure_ascii=False, indent=2), 'utf-8')
    print(json.dumps({'proposals': len(proposals), 'rejectedForConflict': len(rejected),
                      'checks': dict(collections.Counter(c for p in proposals for c in p['checks']))}))


if __name__ == '__main__':
    main()
