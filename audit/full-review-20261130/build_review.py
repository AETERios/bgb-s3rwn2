"""Build a reviewable overlay; never rewrite the bank or any learning state."""
from pathlib import Path
from collections import defaultdict, Counter
import copy
import hashlib
import json
import re
from review_candidates import tokens, differences, citation
from retrieve import BASE_COMMIT
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
NAMES = ['bank-data', 'correction-data', 'judgment-explanation-data', 'objective-explanation-data']
NOTE = '按所附题库原文及答案交叉核对；来源题号列在下方。未据此认定为现行规章或本次考试审定版本。原题与答案保持不变。'


def read_data(html, name):
    return json.loads(re.search(r'<script[^>]*id="' + name + r'"[^>]*>(.*?)</script>', html, re.S)[1])


def fingerprint(q):
    return hashlib.sha256(json.dumps(q, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def compatible(a, b):
    x, y = citation(a), citation(b)
    return not x or not y or bool(x & y)


def dedup_sources(sources):
    seen, out = set(), []
    for s in sources:
        key = (s.get('questionId'), s.get('optionIndex'), s.get('quote'))
        if key not in seen:
            out.append(copy.deepcopy(s)); seen.add(key)
    return out[:4]


def source(q, quote=None):
    return dict(kind='bank', questionId=q['i'], title=q.get('s', '') or q.get('t', '') or q['i'],
                quote=quote or q.get('x') or q['q'], questionStem=q['q'],
                version='所附题库口径；未认定为现行规章或本次考试审定版本',
                rule='judgment_answer' if q['k'] == 'j' else 'retained_source_text')


def describe(changes):
    out = []
    for d in changes:
        a, b = d['wrong'], d['right']
        if a and b:
            out.append('“' + a + '”应为“' + b + '”')
        elif b:
            out.append('漏了“' + b + '”')
        else:
            out.append('多了“' + a + '”')
    return '；'.join(out) + '。具体位置：' + '；'.join(
        d['before'] + ' → ' + d['after'] for d in changes)


def build():
    html = subprocess.check_output(['git', 'show', BASE_COMMIT + ':index.html'], cwd=ROOT).decode('utf-8')
    data = {n: read_data(html, n) for n in NAMES}
    bank = data['bank-data']['q']; byid = {q['i']: q for q in bank}
    old = {e['id']: e for e in data['judgment-explanation-data']['entries']}
    facts = json.loads((HERE / 'facts.json').read_text('utf-8'))
    positive, false = defaultdict(list), defaultdict(list)
    for f in facts:
        positive[tokens(f['text'])].append(f)
    for q in bank:
        if q['k'] == 'j' and not q['a']:
            false[tokens(q['q'])].append(q)
    decisions = json.loads((HERE / 'review-decisions.json').read_text('utf-8'))
    structured = json.loads((HERE / 'structured-proposals.json').read_text('utf-8'))
    compact = json.loads((HERE / 'compact-review.json').read_text('utf-8'))
    remaining = [r for r in compact if r['sameCitation'] and r['id'] not in {p['id'] for p in structured}]
    proposals = [p for p in structured
                 if p['id'] not in decisions['structuredExcluded']]
    for file, key in [('replacement-queue.json', 'replacementApproved'), ('omission-queue.json', 'omissionApproved')]:
        approved = set(decisions[key])
        for row in remaining:
            if row['id'] in approved:
                proposals.append(dict(id=row['id'], expectedStem=row['stem'], previousStatus=row['status'],
                                      correctedText=row['hit']['text'], changes=row['changes'],
                                      sources=[row['hit']['source']], rule='reviewed_localized_contrast'))
    special = [
        ('U-W-J0028', 'U-W-J0029', None,
         '错在把“两个列车临时合并运行”也归入第二台按重联机车统计。题库同条款明确：这种情况下两台机车均按本务机车统计；单选 U-X-S0559 也选“本务机车”。'),
        ('U-W-J0261', 'U-W-R0013',
         '入厂（段）检修的机车，除事故车和返厂（段）修车外，必须达到运用状态，按专列或有动力附挂方式回送。',
         '漏掉“除事故车和返厂（段）修车外”的例外条件，不能把该要求无条件地概括到全部入厂（段）检修机车。')]
    for target, sid, quote, explanation in special:
        q, sq = byid[target], byid[sid]
        text = quote or sq['q']
        assert tokens(text) in tokens(sq.get('x') or sq['q'])
        sources = [source(sq, text)]
        if target == 'U-W-J0028':
            sources.extend(f['source'] for f in facts if f['source'].get('questionId') == 'U-X-S0559')
        proposals.append(dict(id=target, expectedStem=q['q'], previousStatus=old[target]['status'],
                              correctedText=text, changes=differences(q['q'], text), sources=sources,
                              rule='reviewed_explicit_exception', explanation=explanation))
    approved, rejected = [], []
    for p in proposals:
        q = byid[p['id']]
        assert q['q'] == p['expectedStem'] and q['k'] == 'j' and not q['a']
        assert old[p['id']]['status'] in ('pending', 'bank_contrast')
        if positive[tokens(q['q'])] or false[tokens(p['correctedText'])]:
            rejected.append(dict(id=q['i'], reason='opposite_answer_collision')); continue
        p['sources'] = dedup_sources(p['sources'])
        p['explanation'] = p.get('explanation') or ('对照所附题库同条款：' + describe(p['changes']))
        p['status'] = 'bank_option_contrast'
        p['note'] = NOTE
        p['sourceFingerprints'] = {s['questionId']: fingerprint(byid[s['questionId']])
                                   for s in p['sources'] if s.get('questionId') in byid}
        approved.append(p)
    # Exact opposite answers are surfaced as conflicts, not used to manufacture a correction.
    conflicts = []
    for q in bank:
        if q['k'] != 'j' or q['a'] or old.get(q['i'], {}).get('status') not in ('pending', 'bank_contrast'):
            continue
        hits = [f for f in positive[tokens(q['q'])] if f['source'].get('questionId') != q['i']]
        if hits:
            conflicts.append(dict(id=q['i'], expectedStem=q['q'], status='conflict',
                                  explanation='本题答案判该句错误，但另一题的原文或给定答案认可同一完整表述。题库内部存在冲突，目前不能据此编写唯一订正。',
                                  sources=dedup_sources([f['source'] for f in hits]),
                                  note='保留原题和原答案，请对照下列来源核对适用版本与条款。'))
    reviewed = {**old, **{p['id']: p for p in approved}}
    conflicts_by_id = {p['id']: p for p in conflicts}
    reviewed.update(conflicts_by_id)
    false_explained = defaultdict(list)
    for q in bank:
        e = reviewed.get(q['i'], {})
        if q['k'] == 'j' and not q['a'] and e.get('status') not in ('pending', 'bank_contrast', 'conflict') and e.get('correctedText'):
            false_explained[tokens(q['q'])].append((q, e))
    objective_updates, counts = [], Counter()
    for entry in data['objective-explanation-data']['entries']:
        q = byid[entry['id']]
        for detail in entry['options']:
            counts['optionsAudited'] += 1
            i = detail['index']; text = q['o'][i]
            holes = list(re.finditer(r'\{\{blank(?::[^}]*)?\}\}|[（(]\s*[)）]|_{2,}', q['q']))
            # A selected fragment in a multi-choice list is only one part of the answer.
            # Completing the stem with that fragment alone would falsely diagnose a missing condition.
            if q['k'] == 'm' and holes:
                continue
            if len(holes) == 1:
                h = holes[0]; text = q['q'][:h.start()] + text + q['q'][h.end():]
            key = tokens(text)
            if len(key) < 10: continue
            truth = detail.get('statementTruth')
            phits = [f for f in positive[key] if f['source'].get('questionId') != q['i']
                     and compatible(q['q'], f['source'].get('questionStem', ''))]
            fhits = [(fq, e) for fq, e in false_explained[key] if fq['i'] != q['i'] and compatible(q['q'], fq['q'])
                     and not any(s.get('questionId') == q['i'] for s in e.get('sources', []))]
            update = None
            # A question's selected answer is not the same thing as statement truth, especially with negation.
            if (phits and (truth is False or fhits)) or (fhits and truth is True):
                if detail.get('status') != 'conflict':
                    update = dict(status='conflict', explanation='本题给定答案与其他题的完整表述或订正存在冲突。原答案保留，不能仅凭是否应选断言该句真伪。',
                                  sources=dedup_sources([f['source'] for f in phits] + [source(fq) for fq, _ in fhits]), note=NOTE)
            elif fhits and truth is not True:
                fq, e = fhits[0]
                update = dict(status='bank_option_contrast', explanation=e['explanation'], correctedText=e['correctedText'],
                              comparisonText=text, statementTruth=False, sources=dedup_sources([source(fq)] + e.get('sources', [])), note=NOTE)
            elif phits and truth is True and detail.get('status') in ('pending', 'reference', 'answer_supported'):
                update = dict(status='bank_supported', explanation='该完整表述在另一题的原文或给定正确答案中也有对应。', correctedText=detail.get('correctedText') or text,
                              comparisonText=text, sources=dedup_sources([f['source'] for f in phits]), note=NOTE)
            elif detail.get('status') == 'answer_reconstruction' and detail.get('correctedText'):
                correct = detail['correctedText']
                cross = [f for f in positive[tokens(correct)] if f['source'].get('questionId') != q['i']
                         and compatible(q['q'], f['source'].get('questionStem', ''))]
                if cross and not false[tokens(correct)]:
                    update = dict(status='bank_option_contrast', explanation=detail['explanation'] + '此完整表述另有题库原文或正确答案支持。',
                                  sources=dedup_sources([f['source'] for f in cross]), note=NOTE)
            if update:
                update.update(id=q['i'], index=i, expectedOption=q['o'][i], previousStatus=detail['status'])
                objective_updates.append(update); counts[update['status']] += 1
    result = dict(revision='full-review-20261130-r46', bankFingerprint=fingerprint(data['bank-data']),
                  judgments=approved, conflicts=conflicts, objectives=objective_updates)
    (HERE / 'approved-overlay.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), 'utf-8')
    summary = dict(bankQuestions=len(bank), falseJudgmentsAudited=sum(q['k']=='j' and not q['a'] for q in bank),
                   newJudgmentContrasts=len(approved), newJudgmentConflicts=len(conflicts), rejected=rejected,
                   objectiveChanges=len(objective_updates), objectiveCounts=dict(counts))
    (HERE / 'review-summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), 'utf-8')
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == '__main__':
    build()
