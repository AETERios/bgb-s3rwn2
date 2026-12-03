"""Apply literal source citations and separately reviewed decisions; never change bank answers."""
from pathlib import Path
import json,re,collections
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent
path=ROOT/'index.html';raw=path.read_text('utf-8')
pat=re.compile(r'(<script\b[^>]*\bid="([^"]+)"[^>]*>)(.*?)(</script>)',re.S)
D={m[2]:json.loads(m[3]) for m in pat.finditer(raw) if 'application/json' in m[1]}
manifest={e['key']:e for f in ['source-manifest.json','official-manifest.json','supplement-manifest.json'] for e in json.loads((OUT/f).read_text('utf-8'))}
matches=json.loads((OUT/'exact-evidence-candidates.json').read_text('utf-8'))
decisions=json.loads((OUT/'manual-decisions.json').read_text('utf-8'))
J={e['id']:e for e in D['judgment-explanation-data']['entries']}
O={e['id']:e for e in D['objective-explanation-data']['entries']}
versions={'tech-normal-2014':'2014年普速铁路部分','tech-high-2014':'2014年高速铁路部分','statistics-2020':'铁发改〔2020〕203号','driving-2012':'铁运〔2012〕281号','operation-2015':'铁总运〔2015〕314号','safety-2014':'铁总运〔2014〕388号','dispatch-2017':'铁总机辆〔2017〕323号','accident-rule-2007':'2007年《铁路交通事故调查处理规则》','charter-2022':'2022年《中国共产党章程》'}
note='订正文字已与所引版本原文逐字核对（忽略排版空白、标点）；原题与给定答案保留。本次核对不等于确认2026年考试指定版本，适用范围仍以题目条件及所引条款为准。'
for c in matches:
 e=J[c['id']] if c['kind']=='judgment' else next(x for x in O[c['id']]['options'] if x['index']==c['index'])
 src=manifest[c['source']];pages=c['pages'];url=src['url'].split('#')[0]
 citation={'kind':'web','title':src['title'],'version':versions.get(c['source'],src['title']),'locator':('PDF第'+ '、'.join(map(str,pages))+'页') if pages else '全文原文','url':url+('#page='+str(pages[0]) if pages else ''),'quote':c['quote']}
 # Literal coverage validates the quoted correction, not every pre-existing inference.
 # Retain the prior judgment/option status until its complete reasoning is reviewed.
 e.update(sources=[citation],sourceFound=True,sourceTextVerified=True,correctionScope='cited_rule',reviewedAt='2026-12-04',note=note)
J['E-D0630'].update(explanation='预备党员的预备期为一年，题干写成一年半。',changes=[{'wrong':'一年半','right':'一年'}])
J['E-D0757'].update(explanation='发展党员必须把政治标准放在首位，题干将其改为学历标准；原文同时规定经过党的支部，坚持个别吸收的原则。',changes=[{'wrong':'学历标准','right':'政治标准'}])
for e in decisions:
 assert e['id'] in J,e['id']
 reviewed=dict(e,sources=[dict(s,version=versions.get(s['version'],s['version'])) for s in e['sources']])
 J[e['id']].update(reviewed)
 # Prevent obsolete automatic diff chips from contradicting the reviewed explanation.
 J[e['id']].pop('changes',None)
changed_j={c['id'] for c in matches if c['kind']=='judgment'}|{e['id'] for e in decisions}
for field in ['entries','verifiedEntries']:
 for old in D['correction-data'].get(field,[]):
  if old['id'] in changed_j:
   new=J[old['id']]
   for k in ['status','explanation','correctedText','changes','note','sources','sourceFound','sourceTextVerified','correctionScope','reviewedAt']:
    if k in new:old[k]=new[k]
    elif k=='changes':old.pop(k,None)
revision='shiguang-unified-20261204-v10-r60'
modified={'judgment-explanation-data','objective-explanation-data','correction-data'}
for name in modified:D[name]['revision']=revision
def sub(m):
 return m[1]+json.dumps(D[m[2]],ensure_ascii=False,separators=(',',':'))+m[4] if m[2] in modified else m[0]
result=pat.sub(sub,raw).replace('shiguang-unified-20261203-v10-r59',revision)
path.write_text(result,'utf-8')
sw=ROOT/'sw.js';sw.write_text(sw.read_text('utf-8').replace('shiguang-unified-20261203-v10-r59',revision),'utf-8')
stats={'literalCitations':len(matches),'literalQuestions':len({c['id'] for c in matches}),'reviewedQuestions':len(decisions),'newlyResolved':sum(e['status']=='verified_web' for e in decisions),'reviewedSourceFoundPending':sum(e['status']=='pending' for e in decisions),'affectedQuestions':len({c['id'] for c in matches}|{e['id'] for e in decisions}),'remainingPending':sum(e['status']=='pending' for e in J.values()),'revision':revision}
(OUT/'applied-summary.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),'utf-8');print(json.dumps(stats,ensure_ascii=False))
