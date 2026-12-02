"""Read-only, reproducible answer-pattern census; no changes to question data."""
import collections, hashlib, html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).parent
source = (ROOT / 'index.html').read_text('utf-8')
bank_raw = re.search(r'id="bank-data"[^>]*>(.*?)</script>', source, re.S)[1]
bank = json.loads(bank_raw)
questions = bank['q']
NAMES = {'W':'新Word（机调）','N':'补充1及技能认定','B':'2023背规','P':'党建及公共知识','C':'2023竞赛','O':'考试宝运用','S':'运用专业资料及公开补充','J':'技规题库','G':'事规题库'}
TERMS = ['必须','应当','应','严禁','禁止','不得','不准','不应','不能','可以','可','允许','一般','原则上','特殊情况','必要时','除','均','都','全部','任何','一律','一切','无论','只要','只有','一定','必然','肯定','绝对','始终','任何情况下','必须停车','严禁停车','不得超过','不超过','不小于','不少于']
GROUPS = {'义务及禁令':'必须|应当|严禁|禁止|不得|不准','绝对范围或结果':'均|都|全部|任何|一律|一切|无论|只要|一定|必然|肯定|绝对|始终','带条件或例外':'一般|原则上|特殊情况|必要时|除|但|如果|当|时，应','强制词与绝对词合并':'必须|应当|严禁|禁止|不得|不准|均|都|全部|任何|一律|一切|无论|只要|一定|必然|肯定|绝对|始终'}

def ratio(hit, total):
    return {'n':total,'correct':hit,'pct':round(100*hit/total,2) if total else None}

def statement(q):
    # Do not match rule titles or cited article numbers as statement cues.
    text=q['q']
    return re.sub(r'^\s*[（(].*?[）)]\s*','',text)

def judge(rows):
    return ratio(sum(q['a']==1 for q in rows),len(rows))

def combination(q):
    return ''.join(chr(65+i) for i in sorted(q['a']))

def choice(rows):
    single=[q for q in rows if q['k']=='c' and isinstance(q.get('a'),int) and 0<=q['a']<len(q.get('o',[]))]
    multi=[q for q in rows if q['k']=='m']
    sc=collections.Counter(chr(65+q['a']) for q in single)
    mc=collections.Counter(combination(q) for q in multi)
    by_options={}
    for n in sorted({len(q['o']) for q in single+multi}):
        ss=[q for q in single if len(q['o'])==n]
        mm=[q for q in multi if len(q['o'])==n]
        by_options[str(n)]={'single':dict(collections.Counter(chr(65+q['a']) for q in ss)),
          'multiN':len(mm),'combinations':dict(collections.Counter(combination(q) for q in mm).most_common()),
          'answerCounts':dict(sorted(collections.Counter(len(q['a']) for q in mm).items())),
          'allCorrect':sum(len(q['a'])==n for q in mm),
          'marginal':{chr(65+i):ratio(sum(i in q['a'] for q in mm),len(mm)) for i in range(n)}}
    lengths={}
    for mode in ('longest','shortest'):
        unique=[]; tied=0; weighted=0
        for q in single:
            sizes=[len(re.sub(r'\s','',v)) for v in q['o']]
            target=(max if mode=='longest' else min)(sizes)
            candidates=[i for i,v in enumerate(sizes) if v==target]
            weighted+=(q['a'] in candidates)/len(candidates)
            if len(candidates)==1:unique.append(q['a']==candidates[0])
            else:tied+=1
        lengths[mode]={'unique':ratio(sum(unique),len(unique)),'ties':tied,'randomWithinTiesPct':round(100*weighted/len(single),2) if single else None}
    four=[q for q in single if len(q['o'])==4]
    unique=[]; fallback_hits=0
    for q in four:
        sizes=[len(re.sub(r'\s','',v)) for v in q['o']]
        candidates=[i for i,v in enumerate(sizes) if v==max(sizes)]
        if len(candidates)==1:unique.append((q,candidates[0]))
        fallback_hits += q['a']==(candidates[0] if len(candidates)==1 else 1)
    lengths['fourOption']={'uniqueLongest':ratio(sum(q['a']==i for q,i in unique),len(unique)),
        'alwaysBOnSameSubset':ratio(sum(q['a']==1 for q,i in unique),len(unique)),
        'longestElseB':ratio(fallback_hits,len(four))}
    return {'singleN':len(single),'singleLetters':dict(sc.most_common()),'multiN':len(multi),'multiCombinations':dict(mc.most_common()),'byOptionCount':by_options,'lengthHeuristics':lengths}

def census(rows):
    js=[q for q in rows if q['k']=='j']
    result={'n':len(rows),'kinds':dict(collections.Counter(q['k'] for q in rows)),'judgment':judge(js),'choices':choice(rows)}
    def cue(pattern):
        yes=[q for q in js if re.search(pattern,statement(q))]
        no=[q for q in js if not re.search(pattern,statement(q))]
        return {'present':judge(yes),'absent':judge(no),
          'byBank':{b:judge([q for q in yes if q['b']==b]) for b in NAMES if any(q['b']==b for q in yes)}}
    result['terms']={t:cue(re.escape(t)) for t in TERMS}
    result['cueGroups']={name:cue(pattern) for name,pattern in GROUPS.items()}
    result['byBank']={b:{'name':NAMES[b],'judgment':judge([q for q in js if q['b']==b]),'choices':choice([q for q in rows if q['b']==b])} for b in NAMES}
    return result

# Keep original exam items separate from generated practice; additionally dedupe
# identical normalized stem/options/kind, and retain conflicting keys separately.
original=[q for q in questions if not q.get('d')]
seen={}; dedup=[]; conflicts=[]
for q in original:
    key=json.dumps([q['k'],re.sub(r'\s','',q['q']),q.get('o',[])],ensure_ascii=False)
    answer=json.dumps(q.get('a'),ensure_ascii=False)
    if key in seen:
        prior,prior_answer=seen[key]
        if answer!=prior_answer:conflicts.append([prior['i'],q['i']])
        continue
    seen[key]=(q,answer);dedup.append(q)

result={'date':'2026-12-02','bankSha256':hashlib.sha256(bank_raw.encode()).hexdigest(),
 'method':'Full fixed answer-key census. Percentages are bank frequencies, not guaranteed exam probabilities. Overlapping lexical cues; source key errors are not repaired here. Derived practice is separately excluded. Choice letters assume original option order. Multi-choice combinations measure exact-match credit only.',
 'all':census(questions),'original':census(original),'deduplicatedOriginal':census(dedup),
 'sameStemConflictingAnswers':conflicts,
 'missingSingleAnswer':[q['i'] for q in questions if q['k']=='c' and not isinstance(q.get('a'),int)],
 'multiWithFewerThanTwoAnswers':[q['i'] for q in questions if q['k']=='m' and len(q['a'])<2],
 'certaintySemanticReview':{'word':'一定','assertionIds':['U-W-J0022','U-W-J0114','U-W-J0137','U-X-J0405'],
    'true':2,'false':2,'note':'15 lexical matches include 10 uses such as 一定责任/一定值/一定时 and one negated 不一定. Only four assert certainty; two true, two false. 必然 has two mixed uses. 绝对 and 始终 occur in political expressions. These tiny, mixed samples do not support a certainty heuristic.'}}
assert len(questions)==13391
assert sum(result['all']['kinds'].values())==len(questions)
assert result['all']['choices']['singleN']==3633
assert result['all']['choices']['multiN']==1208
assert result['all']['judgment']['n']==3276
for scope in ('all','original','deduplicatedOriginal'):
    c=result[scope]['choices'];assert sum(c['singleLetters'].values())==c['singleN'];assert sum(c['multiCombinations'].values())==c['multiN']
for q in questions:
    if q['k']=='j':assert type(q['a']) is int and q['a'] in (0,1)
    if q['k']=='m':assert len(q['a'])==len(set(q['a'])) and all(type(i) is int and 0<=i<len(q['o']) for i in q['a'])
(OUT/'statistics.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')

def table(headers, rows):
    return '<table><thead><tr>'+''.join('<th>'+html.escape(str(x))+'</th>' for x in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+html.escape(str(x))+'</td>' for x in row)+'</tr>' for row in rows)+'</tbody></table>'
def rate(r):return f"{r['correct']}/{r['n']}（{r['pct']}%）" if r['n'] else '无样本'

page=['<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>拾光题库答案规律统计</title><style>body{overflow-wrap:anywhere;font:16px/1.7 system-ui;max-width:1050px;margin:32px auto;padding:0 20px;color:#152c36;background:#f7f9f6}h1,h2{line-height:1.3}table{display:block;overflow-x:auto;border-collapse:collapse;width:100%;margin:16px 0;background:white}td,th{text-align:left;padding:8px;border:1px solid #ccd8d4}p{max-width:900px}.scroll{overflow:auto}small{color:#52696c}</style><h1>拾光全部题库：实在不会时的答案倾向</h1><p>2026-12-02 · 全量读取13,391题。统计只读取题库，不修改答案、学习记录或应用。</p><p>这是固定题库的答案频率，不是新考卷的必然概率；同题重复、题库错误、考卷抽题比例与选项打乱均会影响结果。多选以下以“全部选对才得分”为前提，部分分规则需要另行判断。填空、计算、排序没有通用的字母猜法。</p>']
page.append((OUT/'conclusions.html').read_text('utf-8'))
assert result['original']['choices']['byOptionCount']['4']['single']=={'A':837,'C':901,'B':1062,'D':639}
assert result['original']['choices']['lengthHeuristics']['fourOption']['uniqueLongest']['correct']==614
assert result['original']['choices']['lengthHeuristics']['fourOption']['longestElseB']['correct']==1235
assert result['original']['choices']['byOptionCount']['4']['combinations']['ABCD']==387
for scope,label in [('all','全部题目'),('original','剔除派生练习'),('deduplicatedOriginal','剔除派生并合并完全同题')]:
    data=result[scope];c=data['choices']
    page += [f'<h2>{label}（{data["n"]}题）</h2>',f'<p>判断题选“对”：{rate(data["judgment"])}；单选{c["singleN"]}题；多选{c["multiN"]}题。</p>',table(['单选答案','题数','比例'],[(a,n,f'{n/c["singleN"]:.1%}') for a,n in c['singleLetters'].items()]),table(['选项数','多选题数','最常见完整组合（题数）','全选题数'],[(n,s['multiN'],'；'.join(f'{a}：{v}' for a,v in list(s['combinations'].items())[:5]),s['allCorrect']) for n,s in c['byOptionCount'].items() if s['multiN']])]
data=result['original'];page+=['<h2>原始题库判断题：具体用词</h2><p>“必须、不得”是规章常用规范词，不能与“一定、必然、任何情况下”等绝对范围词混为一类。下表是词串匹配，不能替代语义理解；同一道题可命中多个词，样本少的词不宜形成口诀。</p>',table(['措辞','出现时判对','未出现时判对'],[(t,rate(r['present']),rate(r['absent'])) for t,r in data['terms'].items()]),'<h2>不同题库的差异（剔除派生）</h2>',table(['题库','判断选对','单选最常见','多选最常见完整组合'],[(v['name'],rate(v['judgment']),'；'.join(f'{a}：{n}/{v["choices"]["singleN"]}' for a,n in list(v['choices']['singleLetters'].items())[:2]),'；'.join(f'{a}：{n}/{v["choices"]["multiN"]}' for a,n in list(v['choices']['multiCombinations'].items())[:2])) for v in data['byBank'].values()]),'<h2>“最长/最短选项”检验</h2>',table(['规则','唯一最长/短的命中率','长度并列随机取一时的总体命中率'],[(k,rate(v['unique']),str(v['randomWithinTiesPct'])+'%') for k,v in data['choices']['lengthHeuristics'].items() if k in ('longest','shortest')]),'<h2>方法与限制</h2><p>选择字母按题库原始选项顺序；正式考试若打乱顺序，字母倾向不再适用。多选“某个选项经常出现”不等于该组合经常全对。精确同题去重按题型、去空白题干与完整选项；同题异答案冲突保留首条并另行记录，不能据此认定谁正确。词频结论未做独立新考卷验证。</p>',f'<p>精确同题异答案冲突：{len(conflicts)}对。完整分题库、分选项数、选项边际比例与三种统计口径见同目录 statistics.json。</p><small>题库JSON SHA-256：'+result['bankSha256']+'</small></html>']
cue_table=table(['题库','全部判断判对','必须','严禁','禁止','不得','可以','一律'],[(NAMES[b],rate(result['original']['byBank'][b]['judgment']))+tuple(rate(result['original']['terms'][t]['byBank'].get(b,{'n':0})) for t in ['必须','严禁','禁止','不得','可以','一律']) for b in NAMES if result['original']['byBank'][b]['judgment']['n']])
page.insert(-1,'<h2>用词与题源交叉检查</h2><p>每格显示“判对题数/含该词的题数（比例）”。先与同一行的题库基准比较；某词全库正确率高，不代表在每个题库内都提高正确率。</p>'+cue_table)
(OUT/'report.html').write_text(''.join(page),'utf-8')
summary={s:{'n':result[s]['n'],'judgment':result[s]['judgment'],'single':result[s]['choices']['singleLetters'],'multiTop':list(result[s]['choices']['multiCombinations'].items())[:6]} for s in ['all','original','deduplicatedOriginal']}
print(json.dumps(summary,ensure_ascii=False))
