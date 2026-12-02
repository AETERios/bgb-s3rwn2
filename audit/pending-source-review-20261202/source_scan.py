import collections, difflib, json, re, unicodedata
from pathlib import Path
from scan import OUT, BANK, DATA, norm, grams

def number(s):
    s=unicodedata.normalize('NFKC',s)
    if s.isdigit():return int(s)
    digits=dict(zip('零一二三四五六七八九',range(10)));total=0;n=0
    for c in s:
        if c in digits:n=digits[c]
        elif c in '十百千':total+=(n or 1)*{'十':10,'百':100,'千':1000}[c];n=0
    return total+n

def clean(s):
    return re.sub(r'\s+','',unicodedata.normalize('NFKC',s)).translate(str.maketrans({'ꎬ':'，','ꎮ':'。','ꎻ':'；','ꎺ':'：','«':'《','»':'》'}))

def run():
    sources=[]
    for meta in {m['key']:m for m in json.loads((OUT/'source-manifest.json').read_text('utf-8')) if 'pages'in m}.values():
        pages=json.loads((OUT/(meta['key']+'.pages.json')).read_text('utf-8'))
        articles=[];current=None
        for page,text in enumerate(pages,1):
            text=re.sub(r'^\s*[—－-]?\s*[0-9０-９]+\s*[—－-]?\s*$', '', text, flags=re.M)
            text=clean(text);hits=list(re.finditer(r'第([零一二三四五六七八九十百千0-9]+)条',text))
            if current:
                continuation=text[:hits[0].start()] if hits else text
                current['text']+=continuation
                if continuation:current['endPage']=page
            for i,h in enumerate(hits):
                current=dict(source=meta['key'],article=number(h[1]),page=page,endPage=page,text=text[h.start():hits[i+1].start() if i+1<len(hits) else len(text)])
                articles.append(current)
        for a in articles:
            a['text']=re.sub(r'[—―-][0-9]+[—―-]','',a['text']);sources.append(a)
    (OUT/'source-articles.json').write_text(json.dumps(sources,ensure_ascii=False,indent=2),'utf-8')
    inv=collections.defaultdict(set)
    for i,a in enumerate(sources):
        a['_n']=norm(a['text']);a['_g']=grams(a['_n'])
        for g in a['_g']:inv[g].add(i)
    output=[]
    for entry in DATA['judgment-explanation-data']['entries']:
        if entry['status'] not in ('pending','conflict'):continue
        q=BANK[entry['id']];n=norm(q['q']);g=grams(n);counts=collections.Counter()
        for x in g:counts.update(inv[x])
        top=sorted(counts,key=lambda i:counts[i]/max(1,len(g))-.05*len(sources[i]['_g'])/max(1,len(g)),reverse=True)[:4]
        output.append(dict(id=q['i'],question=q['q'],matches=[{**{k:v for k,v in sources[i].items() if not k.startswith('_')},'coverage':round(counts[i]/max(1,len(g)),3)} for i in top]))
    (OUT/'source-retrieval.json').write_text(json.dumps(output,ensure_ascii=False,indent=2),'utf-8')
    print(json.dumps(dict(articles=len(sources),reviewed=len(output))))

if __name__=='__main__':run()
