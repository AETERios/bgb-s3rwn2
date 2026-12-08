"""Rebuild the explanation overlay, leaving the ten original JSON blocks intact."""
from pathlib import Path
import re, json, hashlib, collections, difflib, bisect

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).parent
SRC = ROOT / 'audit/full-regulation-sources-20261204'
def read(p): return json.loads(p.read_text('utf-8'))
def save(p,x): p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
html = (ROOT/'index.html').read_text('utf-8')
D={re.search(r'id="([^"]+)"',a)[1]:json.loads(c) for a,c in re.findall(r'<script([^>]*)>(.*?)</script>',html,re.S) if 'application/json' in a}
Q={q['i']:q for q in D['bank-data']['q']+D['jidiao-merged-data']['extra']}
J={e['id']:e for e in D['judgment-explanation-data']['entries']}
C={e['id']:e for e in D['correction-data']['verifiedEntries']}
O={e['id']:e for e in D['objective-explanation-data']['entries']}
OS=D['objective-explanation-data']['sources']
oldsrc=(ROOT/'source-explanations.js').read_text('utf-8')
CURATED=json.loads(oldsrc.split('const data = ',1)[1].split(';\n',1)[0])
GUIDE=read(ROOT/'guide-data.json');TOPICS=read(ROOT/'topic-data.json')['topics']
GT={t['id']:t for t in GUIDE['topics']};MEMBERS=collections.defaultdict(list)
for t in TOPICS:
    for id in t['ids']:MEMBERS[id].append(GT[t['id']])
SLOT=re.compile(r'\{\{blank(?::[^}]*)?\}\}|[（(]\s*[)）]|_{2,}')
PREFIX=re.compile(r'^[（(]?\s*《[^》]+》\s*第[\d一二三四五六七八九十百零〇\s]+条\s*[）)]?\s*(?:规定[:：]?)?')
def body(t): return PREFIX.sub('',t or '').strip()
def norm(t): return re.sub(r'[\s，,。；;：:、（）()“”‘’"\u3000·]','',t or '')
def tidy(t):
    t=re.sub(r'^[正确错误对错]+[。．.：:]\s*','',t or '').strip()
    return re.sub(r'\s+',' ',t).strip()
BOILER=re.compile(r'^(?:按本题给定答案|本题给定答案|该选项为本题|题库答案|本题应选|原题只给|原题附有|当前未找到|错误原因待核对|暂不编造|尚缺与题干|已复查当前全部|现有独立判断|现有可靠原句|保留原题|尚未找到|暂无|尚缺能|这句话是|其他题的给定答案|题库内交叉)')
def substantive(t):
    t=tidy(t)
    return t if len(t)>5 and not BOILER.match(t) else ''
def unique(xs): return list(dict.fromkeys(x for x in xs if x))
def resolved_refs(refs): return [OS[s['ref']] if 'ref' in s else s for s in refs or []]

man=[]
for f in ['source-manifest.json','official-manifest.json','supplement-manifest.json']:
    man.extend(e for e in read(SRC/f) if e.get('textChars',0)>2000 and not e['key'].startswith('beijing'))
corpus={}; chunks=[]; inv=collections.defaultdict(set)
def article_number(s):
    if s.isdigit():return int(s)
    digits={'零':0,'〇':0,'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9}
    total=part=0
    for ch in s:
        if ch in digits:part=digits[ch]
        elif ch in {'十':10,'百':100,'千':1000}:total+=(part or 1)*{'十':10,'百':100,'千':1000}[ch];part=0
        else:return None
    return total+part
ARTICLE=re.compile(r'第\s*([\d一二三四五六七八九十百零〇千]+)\s*条')
articles=collections.defaultdict(dict)
for meta in man:
    key=meta['key']; p=SRC/'sources'/f'{key}.pages.json'
    if p.exists(): pages=read(p)
    else:
        p=SRC/'sources'/f'{key}.txt'
        if not p.exists(): continue
        pages=[{'page':None,'text':p.read_text('utf-8')}]
    full=''; starts=[]; nums=[]
    for page in pages:
        starts.append(len(full)); nums.append(page['page']);full+=norm(page['text'])
        # Join PDF line wraps; preserve sentences and their printed conditions.
        text=re.sub(r'—\s*\d+\s*—','',page['text'])
        text=re.sub(r'\s+','',text)
        sentences=re.split(r'(?<=[。！？])',text)
        for sentence in sentences:
            n=norm(sentence)
            if not 22<=len(n)<=1400: continue
            ix=len(chunks); chunks.append({'key':key,'page':page['page'],'quote':sentence,'n':n})
            for gram in set(n[i:i+3] for i in range(len(n)-2)): inv[gram].add(ix)
    corpus[key]={'meta':meta,'text':full,'starts':starts,'pages':nums}
    # Headings at line starts distinguish article boundaries from cross-references.
    raw='\n'.join(re.sub(r'(?m)^\s*(?:[—-]\s*)?\d+\s*(?:[—-]\s*)?$','',p['text']) for p in pages)
    heads=list(re.finditer(r'(?:^|\n)\s*第\s*([\d一二三四五六七八九十百零〇千]+)\s*条',raw))
    for i,h in enumerate(heads):
        text=re.sub(r'\s+','',raw[h.start():heads[i+1].start() if i+1<len(heads) else len(raw)])
        number=article_number(h[1])
        pos=corpus[key]['text'].find(norm(text[:45]));page=nums[max(0,bisect.bisect_right(starts,pos)-1)] if pos>=0 else None
        if number is not None:articles[key][number]={'key':key,'page':page,'quote':text}

ALIAS=[('高铁技规','tech-high-2014'),('普速技规','tech-normal-2014'),('技规','tech-normal-2014'),('铁路技术管理规程','tech-normal-2014'),('机统规','statistics-2020'),('铁路机车统计规则','statistics-2020'),('机车统计规则','statistics-2020'),('机运规','operation-2015'),('铁路机车运用管理规则','operation-2015'),('机调规','dispatch-2017'),('铁路机车调度规则','dispatch-2017'),('机车操规','driving-2012'),('铁路机车操作规则','driving-2012'),('机务行车安全管理规则','safety-2014'),('事规','accident-rule-2007'),('铁路交通事故调查处理规则','accident-rule-2007'),('党章','charter-2022'),('安全生产法','official-03')]
BLOCKED=['行规','机运细','调补','站细','行补规','高铁调规','高铁行规']
ALIAS += [('运规','operation-2015'),('操规','driving-2012')]
catalog=read(SRC/'source-catalog.json'); catids={}
for cat in catalog:
    for id in cat.get('questionIds',[]): catids.setdefault(id,[]).append(cat)
def allowed(q):
    books=re.findall(r'《([^》]+)》',q['q'])
    if any(b in BLOCKED for b in books): return []
    for b in books:
        k=source_key(b)
        if k:return [k] if k in corpus else []
    cats=catids.get(q['i'],[])
    ks=unique(s.get('key') for c in cats for s in c.get('sources',[]) if s.get('key') in corpus)
    if ks: return ks
    # Explicit unresolved local rules must not borrow another jurisdiction's text.
    if cats and any(any(w in c['title'] for w in ['行车组织规则','机车运用管理细则','补充规定']) for c in cats):return []
    return list(corpus)

# The competition originals carry article citations even when the practice stem
# omits them. Retain that attribution rather than guessing the book from a keyword.
citations={}
for s in D['jidiao-merged-data']['originals']:
    raw=s.get('raw','')
    if s.get('sourceId','').startswith('JM-X-') and '具体条文：' in raw:
        citations.setdefault(s.get('practiceId'),raw.split('具体条文：',1)[1])
def citation(q):
    text=q['q'] if ARTICLE.search(q['q']) and '《' in q['q'] else citations.get(q['i'],'')
    b=re.search(r'《([^》]+)》',text);a=ARTICLE.search(text)
    return (b[1],article_number(a[1])) if b and a else None
def source_key(book):
    if book in BLOCKED:return None
    if '铁路技术管理规程' in book and ('高速' in book or '高铁' in book):return 'tech-high-2014'
    if 'CRH' in book:return None
    return next((k for a,k in ALIAS if book==a or a in book),None)
bank_articles=collections.defaultdict(list)
for q in Q.values():
    cite=citation(q)
    if not cite:continue
    if q['k'] in ['f','o','r']:text=q.get('x','')
    elif q['k']=='j' and q.get('a')==1:text=body(q['q'])
    else:continue
    if text and len(norm(text))>=25:
        book,num=cite;bank_articles[(source_key(book) or book,num)].append({'id':q['i'],'quote':body(text)})

def clause_context(q):
    """Return attributed text only; no absent option is inferred to be false."""
    cite=citation(q)
    book,num=cite or ('',None);key=source_key(book)
    candidates=[]
    if key in corpus and num in articles[key]:candidates.append(articles[key][num])
    if cite:candidates += bank_articles.get((key or book,num),[])
    else:
        for k in allowed(q):
            candidates += [{**c,'article':n} for n,c in articles[k].items()]
    stem=norm(SLOT.sub('',body(q['q'])))
    grams=set(stem[i:i+3] for i in range(len(stem)-2))
    if len(grams)<2:return None
    opts=q.get('o',[]);a=q.get('a');indices=a if isinstance(a,list) else [a]
    answers=[norm(opts[i]) for i in indices if isinstance(i,int) and 0<=i<len(opts)]
    option_terms=[norm(o) for o in opts]
    negative=bool(re.search(r'不正确|不属于|不包括|错误|除外|不符合|不应|不宜|不能|不包含|不满足',q['q']))
    # Without an article citation, require a substantial stem and a close textual
    # match in an allowed source. Short category labels cannot establish context.
    if not cite and (len(grams)<14 or negative):return None
    found=[]
    for c in candidates:
        t=c['quote'];n=norm(t)
        overlap=sum(g in n for g in grams)/len(grams)
        # A citation alone is insufficient when the versions/wording differ.
        if overlap<(.45 if cite else .72):continue
        if not negative and answers and not all(a in n or (len(a)>4 and a.endswith('列车') and a[:-2] in n) for a in answers):continue
        sentences=re.split(r'(?<=[。！？ꎮ])',t)
        answer_terms=answers+[a[:-2] for a in answers if len(a)>4 and a.endswith('列车')]
        relevant=[s for s in sentences if sum(g in norm(s) for g in grams)>=max(2,len(grams)*.18) or any(len(a)>=2 and a in norm(s) for a in answer_terms) or (any(len(a)>=2 and a in norm(s) for a in option_terms) and re.search(r'代用|除外|但|不包括|不属于|是指|禁止',s))]
        substantive=[s for s in relevant if not (re.search(r'^\s*为(?:进一步|加强|规范)',s) and re.search(r'制定本(?:规则|办法|细则|规定)',s))]
        if substantive:relevant=substantive
        quote='';previous=-1
        for i,s in enumerate(sentences):
            if s in relevant:
                quote+=('……' if previous>=0 and i>previous+1 else '')+s;previous=i
        # Never truncate a condition mid-sentence to fit an interface.
        if not quote or len(quote)>1100:continue
        found.append((bool(c.get('key')),overlap,{**c,'quote':quote,'article':num or c.get('article')}))
    return max(found,key=lambda x:(x[0],x[1]))[2] if found else None

def exact(q,t):
    n=norm(body(t))
    if len(n)<24 or len(n)>3500 or SLOT.search(n):return None
    for k in allowed(q):
        src=corpus[k];pos=src['text'].find(n)
        if pos>=0:
            page=src['pages'][max(0,bisect.bisect_right(src['starts'],pos)-1)]
            return {'key':k,'page':page,'quote':body(t)}
    return None

def near(q,t):
    n=norm(body(t));ks=set(allowed(q))
    if len(n)<22 or len(n)>1400 or not ks:return []
    grams=set(n[i:i+3] for i in range(len(n)-2));votes=collections.Counter()
    for g in grams:
        for ix in inv.get(g,()):
            if chunks[ix]['key'] in ks:votes[ix]+=1
    out=[]
    for ix,v in votes.most_common(18):
        c=chunks[ix];s=c['n']
        if v<6 or not .40<len(s)/len(n)<2.3:continue
        ratio=difflib.SequenceMatcher(None,n,s,autojunk=False).ratio()
        if ratio>=.57:out.append((round(ratio,4),c))
    return sorted(out,key=lambda x:-x[0])[:3]

def differences(wrong,right):
    # Compare normalized text, preserving negation, digits, units and math signs.
    a=norm(body(wrong));b=norm(body(right))
    changes=[]
    for tag,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
        if tag=='equal':continue
        w=a[i:j];r=b[k:l]
        if not w and r:changes.append('缺少“'+r+'”')
        elif w and not r:changes.append('多了“'+w+'”')
        else:changes.append('“'+w+'”应为“'+r+'”')
    return changes

def canonical(q):
    k=q['k'];a=q.get('a');opts=q.get('o',[])
    if k=='j':
        e=C.get(q['i']) or J.get(q['i'],{})
        return e.get('correctedText') or (body(q['q']) if a==1 else fallback_text(q))
    if k in ['f','o','r']:return tidy(q.get('x'))
    if k in ['c','m']:
        indices=a if isinstance(a,list) else [a]
        answers=[opts[i] for i in indices if isinstance(i,int) and 0<=i<len(opts)]
        # Negative selection is not an assertion that the chosen statement is true.
        if not answers or re.search(r'不正确|不属于|不包括|错误|除外|不符合|不应|不宜|不能|不包含|不满足',q['q']):return ''
        if len(list(SLOT.finditer(q['q'])))==1:
            return body(SLOT.sub(lambda _: '、'.join(answers),q['q']))
        stem=body(q['q']).strip('？?。')
        if len(stem)<5:return ''
        # A short factual answer (date, definition, list) is useful as one fact;
        # keep it together instead of repeating the answer letter for each option.
        return stem.rstrip('：:，,')+'：'+'、'.join(answers)+'。'
    return ''

def fallback_text(q):
    xs=[q.get('x','')]
    if isinstance(q.get('y'),list) and len(q['y'])>1 and q['y'][0]=='o':xs.append(q['y'][1])
    for x in xs:
        x=substantive(x)
        if len(x)>14 and norm(body(x))!=norm(body(q['q'])):return x
    return ''

def focused_changes(q,text):
    candidates=[t for t in re.split(r'(?<=[。！？])',body(text)) if len(norm(t))>=15]
    if not candidates:return []
    n=norm(body(q['q']))
    t=max(candidates,key=lambda t:difflib.SequenceMatcher(None,n,norm(t),autojunk=False).ratio())
    ratio=difflib.SequenceMatcher(None,n,norm(t),autojunk=False).ratio()
    ds=differences(q['q'],t)
    if not ds:
        exceptions=[s for s in candidates if s!=t and re.search(r'除外|例外|但|特殊情况',s)]
        if exceptions:return ['题干未保留例外条件：'+s for s in exceptions]
    # Large additions may be background, not missing requirements of this claim.
    if ratio<.62 or len(ds)>5 or any(len(d)>95 for d in ds):return []
    return ds

def old_sources(q):
    refs=[]
    for e in [J.get(q['i'],{}),C.get(q['i'],{}),O.get(q['i'],{})]:
        refs+=resolved_refs(e.get('sources'))
        for o in e.get('options',[]):refs+=resolved_refs(o.get('sources'))
    return refs

MATCH_CACHE=OUT/'matches.json'
if MATCH_CACHE.exists() and read(MATCH_CACHE).get('_v')==5: matches=read(MATCH_CACHE)['items']
else:
    matches={}
    for q in Q.values():
        texts=unique([canonical(q)]+[o.get('correctedText','') for o in O.get(q['i'],{}).get('options',[])])
        matches[q['i']]=[m for t in texts if (m:=exact(q,t))]
    save(MATCH_CACHE,{'_v':5,'items':matches})

# Pending false statements: retrieval candidates only. Never promote approximate
# text matches into verified corrections without a reviewed decision.
if not (OUT/'pending-candidates.json').exists():
    candidates=[]
    for q in Q.values():
        if q['k']=='j' and q.get('a')==0 and not canonical(q):
            ns=near(q,q['q'])
            candidates.append({'id':q['i'],'q':q['q'],'candidates':[{'similarity':score,**{k:v for k,v in c.items() if k!='n'},'differences':differences(q['q'],c['quote'])} for score,c in ns]})
    save(OUT/'pending-candidates.json',candidates)

def sig(q):
    # Punctuation-insensitive exact duplicate; retain prefixes, conditions & signs.
    return (q['k'],norm(q['q']),tuple(sorted(norm(o) for o in q.get('o',[]))))
groups=collections.defaultdict(list)
for q in Q.values():
    if q['k'] in ['j','c','m'] and q.get('a') is not None and not q.get('answerPending'):groups[sig(q)].append(q)
conflicts={};conflict_groups=[]
for arr in groups.values():
    def answer(q):
        if q['k']=='j':return q['a']
        return tuple(sorted(norm(q['o'][i]) for i in (q['a'] if isinstance(q['a'],list) else [q['a']]) if isinstance(i,int) and i<len(q['o'])))
    if len({answer(q) for q in arr})>1:
        conflict_groups.append([q['i'] for q in arr])
        for q in arr:conflicts[q['i']]=[other['i'] for other in arr if other['i']!=q['i']]

manual=read(OUT/'decisions.json') if (OUT/'decisions.json').exists() else {}
entries={};unresolved=[];coverage=collections.Counter();sources={};details=collections.Counter();followup=[]
def addref(ref):
    if 'key' in ref:
        meta=corpus[ref['key']]['meta']
        year=re.search(r'(?:19|20)\d{2}',ref['key'])
        r={'kind':'regulation','sourceKey':ref['key'],'title':meta['title'],'url':meta.get('url',''),'page':ref.get('page'),'quote':ref.get('quote',''),'edition':meta.get('scope','') or (year[0]+'年所引版本' if year else ''),'locator':('第'+str(ref['article'])+'条') if ref.get('article') else ''}
    else:
        r={k:v for k,v in ref.items() if k in ['kind','title','url','quote','version','edition','locator','questionId','page'] and v}
    # Deduplicate identical references, not just title/URL; preserve exact quote.
    key=hashlib.sha256(json.dumps(r,ensure_ascii=False,sort_keys=True).encode()).hexdigest()[:16]
    sources[key]=r;return key

def guide_context(q):
    text=norm(q['q']+' '.join(q.get('o',[])))
    rows=[];refs=[]
    for t in MEMBERS.get(q['i'],[]):
        relevant=[]
        for row in t['rows']:
            terms=[norm(x) for x in re.split(r'[、/／；;]',row['term'])]
            if any(len(term)>=2 and term in text for term in terms):relevant.append(row['term']+'：'+row['detail'])
        if not relevant:continue
        rows+=relevant
        for r in t['refs']:
            s=GUIDE['sources'][r['source']]
            refs.append({'kind':'guide','title':s['title'],'url':s['url'],'page':r.get('page'),'locator':r.get('section','')})
    return unique(rows)[:4],refs

for q in Q.values():
    id=q['i'];k=q['k']
    if id in CURATED['entries']:coverage['curated']+=1;continue
    entry={'kind':k,'status':'bank_supported','facts':[],'points':[],'refs':[]}
    facts=[];points=[];refs=[];old=J.get(id,{});verified=C.get(id,{})
    if id in conflicts:
        entry.update(status='conflict',summary='同一道题在题库中同时标为正确和错误，暂不评分。',related=conflicts[id]);coverage['conflict']+=1
        entries[id]=entry;continue
    if k=='j':
        e=verified or old
        if e.get('status')=='conflict':
            # Historical conflict flags may mean only a related bank sentence;
            # retain explanation/correction and its uncertainty, not auto-pause.
            entry['status']='disputed'
        corrected=e.get('correctedText','') or (fallback_text(q) if q.get('a')==0 else '')
        why=substantive(e.get('explanation'))
        if corrected:
            facts.append(body(corrected))
            if q.get('a')==0:
                points.extend([why] if why else focused_changes(q,corrected))
            refs+=resolved_refs(e.get('sources'))
        elif q.get('a')==1:
            facts.append(body(q['q']))
            why=substantive(q.get('x'))
            if why and norm(why)!=norm(body(q['q'])):points.append(why)
        else:
            entry['status']='pending';entry['summary']='题库标为错误，具体错因尚待核实。'
    elif k in ['c','m']:
        oe=O.get(id,{})
        summary=substantive(oe.get('summary'))
        if summary:facts.append(summary)
        main=canonical(q)
        if main:facts.append(main)
        opts=q.get('o',[])
        for d in oe.get('options',[]):
            i=d.get('index');corrected=d.get('correctedText','');ex=substantive(d.get('explanation'))
            if corrected:facts.append(body(corrected))
            if not isinstance(i,int) or not 0<=i<len(opts):continue
            letter=chr(65+i)
            edit_only=bool(re.fullmatch(r'(?:(?:“[^”]*”应为“[^”]*”|缺少“[^”]*”|多了“[^”]*”)[；;。\s]*)+',ex)) if ex else False
            if ex and not re.match(r'^(?:正确|错误|该表述成立|本题中的)',ex) and not edit_only:points.append({'option':i,'text':ex})
            refs+=resolved_refs(d.get('sources'))
        clause=clause_context(q)
        if clause:
            year=re.search(r'(?:19|20)\d{2}',clause.get('key',''))
            entry['clause']={'text':clause['quote'].translate(str.maketrans({'ꎬ':'，','ꎮ':'。','«':'《','»':'》'})),'label':('条文（'+year[0]+'版）') if year else '题库条文对照'}
            facts=[f for f in facts if f!=main]
            if clause.get('key'):refs.append(clause)
            else:refs.append({'kind':'question','questionId':clause['id'],'title':'题库条文对照','quote':clause['quote']})
        extra=substantive(q.get('x'))
        if extra:facts.append(extra)
        if not facts and opts and not entry.get('clause'):
            indices=q['a'] if isinstance(q.get('a'),list) else [q.get('a')]
            answers=[opts[i] for i in indices if isinstance(i,int) and 0<=i<len(opts)]
            # This is an answer summary, not a claimed explanation.
            entry['summary']='；'.join(answers)
            entry['status']='pending'
    elif k in ['f','o','r']:
        x=tidy(q.get('x'))
        if x:facts.append(x)
        if k=='f':
            # Show tested terms together; the full sentence retains conditions.
            answers=q.get('a',[])
            if isinstance(answers,list) and answers:entry['terms']=answers
    for m in matches.get(id,[]):refs.append(m)
    context,contextrefs=guide_context(q)
    if context:
        entry['context']=context;refs+=contextrefs
    if id in manual:
        change=manual[id]
        facts=change.get('facts',facts);points=change.get('points',points)
        entry.update({a:b for a,b in change.items() if a not in ['facts','points','refs']})
        refs+=change.get('refs',[])
    facts=unique(tidy(f) for f in facts)
    # Remove semantic duplicates with punctuation/leading citation differences.
    seen=set();facts2=[]
    for f in facts:
        n=norm(body(f))
        if n in seen:continue
        seen.add(n);facts2.append(f)
    if entry.get('clause'):
        n=norm(entry['clause']['text'])
        facts2=[f for f in facts2 if norm(body(f)) not in n]
    entry['facts']=facts2
    entry['points']=list({json.dumps(p,ensure_ascii=False,sort_keys=True):p for p in points}.values())
    # Prefer independently located source text, but keep bank provenance accessible.
    refs+=old_sources(q)
    if matches.get(id) and entry['status'] not in ['pending','disputed','conflict']:entry['status']='source_matched'
    entry['refs']=unique(addref(r) for r in refs)
    if not facts2 and not entry.get('summary') and not entry.get('clause'):entry.update(status='pending',summary='具体依据尚待核实。')
    if entry['status']=='pending':unresolved.append({'id':id,'kind':k,'q':q['q'],'reason':'缺完整错因' if k=='j' else '缺能解释选项的具体依据','sourceBooks':[c['title'] for c in catids.get(id,[])]})
    if k in ['c','m']:
        detail=('source_clause' if '版' in entry['clause']['label'] else 'bank_clause') if entry.get('clause') else 'specific_reason' if entry['points'] else 'unresolved' if entry['status']=='pending' else 'answer_fact'
        entry['detail']=detail;details[detail]+=1
        if detail in ['answer_fact','unresolved']:followup.append({'id':id,'q':q['q'],'kind':k,'level':detail,'sourceBooks':[c['title'] for c in catids.get(id,[])]})
    # References to the original text avoid duplicating thousands of fill/true
    # statements in the download, and always retain their existing full content.
    if facts2==[tidy(q.get('x'))] and q.get('x'):entry['base']='x';entry.pop('facts')
    elif k=='j' and q.get('a')==1 and facts2==[body(q['q'])]:entry['base']='q';entry.pop('facts')
    coverage[entry['status']]+=1;entries[id]=entry

DATA={'v':1,'reviewed':'2026-12-09','sources':sources,'entries':entries}
save(ROOT/'explanation-evidence.json',DATA)
report={'questions':len(Q),'original':len(D['bank-data']['q']),'extra':len(D['jidiao-merged-data']['extra']),'coverage':dict(coverage),'objectiveDetail':dict(details),'sourceMatchedQuestions':sum(bool(x) for x in matches.values()),'sourceMatches':sum(len(x) for x in matches.values()),'exactConflictGroups':conflict_groups,'unresolved':len(unresolved),'objectiveFollowup':len(followup),'sourceDocuments':len(corpus),'sources':len(sources)}
save(OUT/'coverage.json',report);save(OUT/'unresolved.json',unresolved);save(OUT/'objective-followup.json',followup)
save(OUT/'baseline.json',{'embedded':{key:hashlib.sha256(json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()).hexdigest() for key,value in D.items()},'ids':list(Q)})
print(json.dumps(report,ensure_ascii=False))
