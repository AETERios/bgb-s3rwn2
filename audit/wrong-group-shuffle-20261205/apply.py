from pathlib import Path
import re
R=Path(__file__).resolve().parents[2];P=Path(__file__).parent
p=R/'index.html';s=p.read_text('utf-8')
a=s.index('// Independent five-question drills.');b=s.index('function startExtra(type){',a)
s=s[:a]+(P/'wrong-groups.js').read_text('utf-8')+s[b:]
old='if(type === "wrong"){ startWrongGroups(); return; }'
assert s.count(old)==1
s=s.replace(old,'if(type === "wrong"||type === "wrong-shuffle"){ startWrongGroups(type === "wrong-shuffle"); return; }')
pattern=r'<script\b[^>]*type="application/json"[^>]*>.*?</script>'
blocks=iter(re.findall(pattern,s,re.S))
s=s.replace('shiguang-unified-20261205-v10-r61','shiguang-unified-20261205-v10-r62')
s=re.sub(pattern,lambda m:next(blocks),s,flags=re.S)
p.write_text(s,'utf-8',newline='')
p=R/'sw.js';p.write_text(p.read_text('utf-8').replace('shiguang-unified-20261205-v10-r61','shiguang-unified-20261205-v10-r62'),'utf-8',newline='')
print('Installed randomized wrong-question groups (r62).')
