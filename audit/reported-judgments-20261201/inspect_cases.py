import sys,re,json
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
ROOT=Path(__file__).resolve().parents[2]
s=(ROOT/'index.html').read_text('utf-8')
datasets={m[1]:json.loads(m[2]) for m in re.finditer(r'<script[^>]*id="([^"]+-data)"[^>]*>(.*?)</script>',s,re.S)}
if __name__=='__main__':
 if len(sys.argv)>1:
  needle=sys.argv[1]
  if needle.startswith('fn:'):
   pos=s.find(needle[3:]);print(s[pos:pos+2000]);sys.exit()
  bank=datasets['bank-data']['q']
  rows=[q for q in bank if q['i'] in needle.split(',')]
  print(json.dumps(rows,ensure_ascii=False).encode('utf-8')[:3100].decode('utf-8','ignore'));sys.exit()
 d=datasets['judgment-explanation-data']
 print(json.dumps({k:type(v).__name__ for k,v in d.items()}))
 print(json.dumps(d['entries'][0],ensure_ascii=False)[:900])
 script=s[s.rfind('<script>'):]
 print('\n'.join(m[0][:220] for m in re.finditer(r'.{0,60}(?:bank_contrast|bank_option_contrast|verified).{0,140}',script) if 'status' in m[0])[-1300:])
