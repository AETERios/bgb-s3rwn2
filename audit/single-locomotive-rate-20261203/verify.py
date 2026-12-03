from pathlib import Path
import hashlib,json,re,subprocess

root=Path(__file__).resolve().parents[2]
audit=Path(__file__).resolve().parent
evidence=json.loads((audit/'evidence.json').read_text(encoding='utf-8'))
baseline=evidence['baseline']
old=subprocess.check_output(['git','show',baseline+':index.html'],cwd=root).decode('utf-8')
new=(root/'index.html').read_text(encoding='utf-8')
pattern=r'(<script[^>]*id="([^"]+-data)"[^>]*>)([\s\S]*?)(</script>)'
datasets=lambda s:{m[1]:json.loads(m[2]) for m in re.findall(pattern,s)}
before,after=datasets(old),datasets(new)
checks=[]
def check(v,label):
    if not v:raise AssertionError(label)
    checks.append(label)
check(before.keys()==after.keys(),'all embedded dataset IDs preserved')
for key in before:
    if key not in ['judgment-explanation-data','correction-data']:
        check(before[key]==after[key],key+' unchanged, including original questions, answers, notes and seed dates')
        continue
    a,b=before[key],after[key]
    check(len(a['entries'])==len(b['entries']),key+' entry count unchanged')
    ai={e['id']:e for e in a['entries']};bi={e['id']:e for e in b['entries']}
    check(ai.keys()==bi.keys() and all(ai[i]==bi[i] for i in ai if i!='U-W-J0047'),key+' other entries unchanged')
    check({k:v for k,v in a.items() if k not in ['revision','entries']}=={k:v for k,v in b.items() if k not in ['revision','entries']},key+' other metadata and verifiedEntries unchanged')
    e=bi['U-W-J0047']
    check(e['status']=='verified_web' and e['correctionScope']=='cited_rule',key+' correction is based on the cited rule')
    check('走行公里' in e['correctedText'] and '沿线' in e['correctedText'] and '不包补' in e['correctedText'] and '×100%' in e['correctedText'],key+' full verified formula present')
    check('对数' in e['explanation'] and '本务' in e['explanation'],key+' explains the actual stem error and excludes the old wrong denominator')
    check('第40条' in e['note'] and '第三十九条' in e['note'],key+' article/edition difference explicitly retained')
    check(len(e['sources'])==3 and e['sources'][0]['url'].endswith('#page=30'),key+' primary PDF plus two bank cross-checks linked')
    check('仍缺' not in e['explanation'] and '尚缺' not in e['search'],key+' obsolete not-found claim removed')
def normalize(s):
    s=re.sub(r'(<script[^>]*id="(?:judgment-explanation-data|correction-data)"[^>]*>)[\s\S]*?(</script>)',r'\1\2',s)
    return s.replace('const APP_VERSION = "shiguang-unified-20261203-v10-r57"','const APP_VERSION = "shiguang-unified-20261203-v10-r56"').replace('./progress-sync.js?v=20261203-r57','./progress-sync.js?v=20261203-r56')
check(normalize(old)==normalize(new),'runtime, scheduling, accounting, storage, clozes and sync logic unchanged')
check((root/'progress-sync.js').read_bytes().replace(b'\r\n',b'\n')==subprocess.check_output(['git','show',baseline+':progress-sync.js'],cwd=root).replace(b'\r\n',b'\n'),'progress-sync implementation unchanged')
for name in ['sw.js','desktop.html']:
    actual=(root/name).read_text(encoding='utf-8').replace('20261203-v10-r57','20261203-v10-r56').replace('20261203-r57','20261203-r56')
    expected=subprocess.check_output(['git','show',baseline+':'+name],cwd=root).decode('utf-8')
    check(actual==expected,name+' only cache/script version updated')
pdf=root/'audit/pending-source-review-20261202/statistics-2020.pdf'
check(hashlib.sha256(pdf.read_bytes()).hexdigest()==evidence['source']['sha256'],'independent primary PDF hash matches the reviewed copy')
pages=json.loads((pdf.with_suffix('.pages.json')).read_text(encoding='utf-8'))
page=re.sub(r'\s+','',pages[29])
check('单机率：为单机走行公里占机车沿线走行公里的比重。' in page,'definition found on PDF page 30')
check('单机率=单机走行公里÷机车沿线走行公里（不包补）×100%' in page,'complete formula found on PDF page 30')
check('第三十九条' in re.sub(r'\s+','',pages[27]),'article 39 starts on PDF page 28')
(audit/'verification.json').write_text(json.dumps({'release':'r57','checks':len(checks),'passed':checks},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'checks':len(checks),'unchangedOtherDatasets':8,'changedQuestion':'U-W-J0047'}))
