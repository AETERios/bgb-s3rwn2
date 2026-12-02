"""Read-only retrieval across every original stem, option and answer text."""
import collections, difflib, json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).parent
HTML = (ROOT / 'index.html').read_text('utf-8')
DATA = {m[1]: json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"]+)"[^>]*>(.*?)</script>', HTML, re.S)}
BANK = {q['i']: q for q in DATA['bank-data']['q']}

def norm(s):
    s = re.sub(r'^.*?》[^)）]*[)）]', '', s) if s.startswith(('(', '（')) and '》' in s else s
    s = re.sub(r'^《[^》]+》(?:第\d+条(?:规定)?[：:]?|规定)?', '', s)
    return re.sub(r'[^\w]', '', unicodedata.normalize('NFKC', s))

def grams(s):
    return set(s[i:i+3] for i in range(len(s)-2))

def run():
    corpus = []
    for q in BANK.values():
        texts = [('stem', q['q'])]
        if q.get('x'): texts.append(('answerText', q['x']))
        if q.get('o'): texts.extend(('option:' + str(i), v) for i, v in enumerate(q['o']))
        if q.get('y') and q['y'][0] == 'o' and q['y'][1]: texts.append(('originalCorrection', q['y'][1]))
        if q['k'] == 'c' and q.get('o') and isinstance(q.get('a'), int) and re.search(r'[（(][\s\u00a0]*(?:[）)])', q['q']):
            texts.append(('correctOptionRestored', re.sub(r'[（(][\s\u00a0]*[）)]', q['o'][q['a']], q['q'])))
        for kind, text in texts:
            n = norm(text)
            if len(n) >= 8: corpus.append(dict(id=q['i'], kind=kind, text=text, n=n, grams=grams(n)))
    inv = collections.defaultdict(set)
    for i, c in enumerate(corpus):
        for g in c['grams']: inv[g].add(i)
    unresolved = [x for x in DATA['judgment-explanation-data']['entries'] if x['status'] in ('pending','conflict')]
    result = []
    for entry in unresolved:
        q = BANK[entry['id']]; n = norm(q['q']); g = grams(n); counts=collections.Counter()
        for x in g: counts.update(inv[x])
        possible=[]
        for i, count in counts.items():
            c=corpus[i]
            if c['id']==q['i']:continue
            dice=2*count/(len(g)+len(c['grams']))
            if dice>=.25:possible.append((dice,i))
        candidates=[]
        for dice,i in sorted(possible,reverse=True)[:35]:
            c=corpus[i];ratio=difflib.SequenceMatcher(None,n,c['n'],autojunk=False).ratio()
            candidates.append(dict(id=c['id'],kind=c['kind'],ratio=round(ratio,4),text=c['text'],answer=BANK[c['id']].get('a')))
        candidates.sort(key=lambda c:c['ratio'],reverse=True)
        result.append(dict(id=q['i'],status=entry['status'],question=q['q'],candidates=candidates[:5]))
    (OUT/'bank-retrieval.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')
    summary=dict(scanned=len(result),bankQuestions=len(BANK),textCandidates=len(corpus),nearMatches=sum(bool(r['candidates']) and r['candidates'][0]['ratio']>=.8 for r in result))
    (OUT/'scan-summary.json').write_text(json.dumps(summary,indent=2),'utf-8')
    print(json.dumps(summary))

if __name__=='__main__':run()
