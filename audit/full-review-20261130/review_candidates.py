from pathlib import Path
import collections
import difflib
import json
import re
import runpy
from retrieve import norm, clean

HERE = Path(__file__).parent


def citation(text):
    return set(re.findall(r'《([^》]+)》\s*第([\d一二三四五六七八九十百零]+)条', text))


def tokens(text):
    # Parentheses and mathematical symbols are meaningful in formulas and wagon signs.
    import unicodedata
    text = re.sub(r'(?<!\d)[.:]|[.:](?!\d)', '', clean(text))
    return ''.join(c for c in unicodedata.normalize('NFKC', text)
                   if c.isalnum() or c in '().:△□%‰℃°≤≥≠<>=+×÷/±*−-').lower()


def differences(a, b):
    a, b = tokens(a), tokens(b)
    result = []
    for op, i, j, k, l in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op != 'equal':
            if a[i:j] and b[k:l] and re.fullmatch(r'[\d.]+', a[i:j]) and re.fullmatch(r'[\d.]+', b[k:l]):
                while i > 0 and a[i-1] in '0123456789.': i -= 1
                while j < len(a) and a[j] in '0123456789.': j += 1
                while k > 0 and b[k-1] in '0123456789.': k -= 1
                while l < len(b) and b[l] in '0123456789.': l += 1
            result.append({'wrong': a[i:j], 'right': b[k:l],
                           'before': a[max(0, i-12):i] + '【' + a[i:j] + '】' + a[j:j+12],
                           'after': b[max(0, k-12):k] + '【' + b[k:l] + '】' + b[l:l+12]})
    return result


def main():
    rows = json.loads((HERE / 'judgment-candidates.json').read_text('utf-8'))
    queue = []
    for e in rows:
        if e['status'] not in ['pending', 'bank_contrast']:
            continue
        for hit in e['hits']:
            src = hit['source']
            if hit['ratio'] < .78:
                continue
            target_refs, source_refs = citation(e['stem']), citation(hit['text'])
            if target_refs and source_refs and not target_refs.intersection(source_refs):
                continue
            changes = differences(e['stem'], hit['text'])
            if not changes or len(changes) > 3:
                continue
            if not all(len(c['wrong']) <= 12 and len(c['right']) <= 16 for c in changes):
                continue
            queue.append({**e, 'hit': hit, 'changes': changes,
                          'sameCitation': bool(target_refs.intersection(source_refs))})
            break
    queue.sort(key=lambda e: (-e['hit']['ratio'], e['id']))
    (HERE / 'compact-review.json').write_text(json.dumps(queue, ensure_ascii=False), 'utf-8')
    signatures = collections.defaultdict(list)
    for i, e in enumerate(queue):
        signatures[';'.join(c['wrong']+'→'+c['right'] for c in e['changes'])].append(i)
    result = sorted(signatures.items(), key=lambda x: (-len(x[1]), x[0]))
    (HERE / 'difference-groups.json').write_text(json.dumps(result, ensure_ascii=False), 'utf-8')
    print(json.dumps({'reviewableCandidates': len(queue), 'differenceGroups': len(result)}))


if __name__ == '__main__':
    main()
