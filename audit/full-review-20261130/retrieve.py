"""Recall-first retrieval. Candidates require review; similarity is never proof."""
from pathlib import Path
import collections
import difflib
import json
import math
import re
import runpy
import subprocess

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).parent
BASE = runpy.run_path(str(ROOT / 'audit/all-differences-20261129/build_evidence.py'))
norm, clean, intent = (BASE[n] for n in ['norm', 'clean', 'intent'])
SLOT = BASE['SLOT']
BASE_COMMIT = '5e90892e9f30163c39926092cc14be555965f36b'


def load():
    html = subprocess.check_output(['git', 'show', BASE_COMMIT + ':index.html'], cwd=ROOT).decode('utf-8')
    data = {n: BASE['dataset'](html, n) for n in ['bank-data', 'judgment-explanation-data', 'objective-explanation-data']}
    return data


def facts(bank):
    out = []
    seen = set()

    def add(q, text, rule, option=None, original=None):
        text = text.strip()
        key = (q['i'], norm(text), option)
        if len(key[1]) < 8 or key in seen:
            return
        seen.add(key)
        src = BASE['source'](q, text, option, rule)
        if q.get('auto'):
            src['note'] = '此题空位由系统生成；引用的是题库保留的完整原文x，不以空位或记忆句作为证据。'
        if original:
            src.update(kind='user_source', sourceId=original['sourceId'], title=original['source'],
                       locator=f"{original['sheet']}原题{original['number']} · {original['sheet']}表第{original['row']}行 · {original['citation']}")
        out.append({'text': text, 'key': key[1], 'source': src})
        return out[-1]

    for q in bank:
        if q.get('d') or '派生练习' in q.get('t', ''):
            continue
        if q['k'] == 'f' and q.get('x'):
            add(q, q['x'], 'retained_source_text')
            for text in re.split(r'(?<=[。；\n])', q['x']):
                add(q, text, 'retained_source_text')
        elif q['k'] == 'j' and q['a'] == 1:
            add(q, q['q'], 'judgment_answer')
        if q['k'] not in ['c', 'm']:
            continue
        ans = q['a'] if isinstance(q['a'], list) else [q['a']]
        if not ans or any(type(i) is not int or not 0 <= i < len(q['o']) for i in ans):
            continue
        mode = intent(q)
        if mode in ['positive_statement', 'negative_statement']:
            for i, option in enumerate(q['o']):
                truth = i in ans if mode == 'positive_statement' else i not in ans
                if truth and BASE['complete_statement'](option):
                    add(q, option, mode + '_answer', i)
        holes = list(re.finditer(SLOT, q['q']))
        if len(holes) == 1 and mode == 'answer_in_context' and not any(BASE['META'].search(o) for o in q['o']):
            # Both single and multiple selections are searchable, but multi fragments remain attributed compositions.
            phrase = '、'.join(q['o'][i] for i in ans)
            text = re.sub(SLOT, lambda _: phrase, q['q'])
            added = add(q, text, 'single_blank_answer' if q['k'] == 'c' else 'multiple_answer_composition', ans[0] if q['k'] == 'c' else None)
            if q['k'] == 'm' and added:
                added['source'].update(questionStem=q['q'], answerLabel='、'.join(chr(65+i) for i in ans),
                                        selectedOptions=[{'label': chr(65+i), 'text': q['o'][i]} for i in ans])
    collection = json.loads((ROOT / 'audit/jidiao-merged-20261126/collection-data.json').read_text('utf-8'))
    qm = {q['i']: q for q in bank}
    for original in collection['originals']:
        if original.get('sourceCorrection') and original.get('practiceId') in qm:
            add(qm[original['practiceId']], original['sourceCorrection'], 'original_explicit_correction', original=original)
    return out


def grams(key):
    return set(key[i:i+2] for i in range(len(key)-1)) | set(key[i:i+3] for i in range(len(key)-2))


class Retriever:
    def __init__(self, records):
        self.records = records
        self.tokens = [grams(r['key']) for r in records]
        self.index = collections.defaultdict(list)
        for i, tokens in enumerate(self.tokens):
            for token in tokens:
                self.index[token].append(i)
        self.weights = {t: math.log(1 + len(records)/len(ids)) for t, ids in self.index.items()}

    def search(self, text, exclude=None, limit=5):
        key = norm(text)
        tokens = grams(key)
        scores = collections.Counter()
        for t in tokens:
            for i in self.index.get(t, []):
                scores[i] += self.weights[t]
        query_weight = sum(self.weights.get(t, 0) for t in tokens) or 1
        ranked = []
        for i, overlap in scores.most_common(50):
            rec = self.records[i]
            if rec['source']['questionId'] == exclude:
                continue
            ratio = difflib.SequenceMatcher(None, key, rec['key'], autojunk=False).ratio()
            score = .55*overlap/query_weight + .45*ratio
            ranked.append((score, ratio, i))
        hits, seen = [], set()
        for score, ratio, i in sorted(ranked, reverse=True):
            rec = self.records[i]
            if rec['key'] in seen:
                continue
            seen.add(rec['key'])
            hits.append({**rec, 'score': round(score, 4), 'ratio': round(ratio, 4)})
            if len(hits) == limit:
                break
        return hits


def main():
    data = load()
    bank = data['bank-data']['q']
    qm = {q['i']: q for q in bank}
    records = facts(bank)
    retriever = Retriever(records)
    judgments = []
    for e in data['judgment-explanation-data']['entries']:
        q = qm[e['id']]
        judgments.append({'id': q['i'], 'status': e['status'], 'stem': q['q'],
                          'hits': retriever.search(q['q'], q['i'])})
    (HERE / 'facts.json').write_text(json.dumps(records, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    (HERE / 'judgment-candidates.json').write_text(json.dumps(judgments, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    results = {'bankQuestions': len(bank), 'indexedFacts': len(records), 'falseJudgmentsSearched': len(judgments),
               'unresolved': sum(e['status'] in ['pending', 'bank_contrast', 'conflict'] for e in judgments),
               'retrievalOnly': True}
    (HERE / 'retrieval-summary.json').write_text(json.dumps(results, indent=2)+'\n', 'utf-8')
    print(json.dumps(results))


if __name__ == '__main__':
    main()
