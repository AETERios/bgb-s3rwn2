import concurrent.futures
import hashlib
import json
import subprocess
import time
from pathlib import Path

root = Path(__file__).resolve().parents[2]
folder = Path(__file__).resolve().parent
commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root).decode().strip()

def fetch(name):
    dest = folder / ('live-' + name)
    url = 'https://aeterios.github.io/bgb-s3rwn2/' + name + '?verify=r50-' + commit[:7] + '-' + str(int(time.time()))
    proc = subprocess.run(['curl.exe', '--max-time', '60', '--compressed', '--silent', '--show-error', '--fail', '--location', '--header', 'Cache-Control: no-cache', url, '--output', str(dest)], capture_output=True)
    expected = subprocess.check_output(['git', 'show', 'HEAD:' + name], cwd=root)
    actual = dest.read_bytes() if dest.exists() else b''
    return {'file': name, 'curlExit': proc.returncode, 'matches': proc.returncode == 0 and actual == expected, 'bytes': len(actual), 'sha256': hashlib.sha256(actual).hexdigest()}

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    files = list(pool.map(fetch, ['index.html', 'sw.js', 'progress-sync.js', 'desktop.html']))
result = {'commit': commit, 'checkedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'allMatch': all(f['matches'] for f in files), 'files': files}
(folder / 'publish-verification.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result))
