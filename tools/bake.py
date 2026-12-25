"""Bake tools/gouache*.js into img/*.webp with headless Chrome or Edge, and the colour formulas into js/dyes.js.

    python tools/bake.py            all pictures
    python tools/bake.py bear-*,sun only these
    python tools/bake.py dyes       only the things in many colours
"""
import http.server, json, os, pathlib, re, shutil, subprocess, sys, tempfile, threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
BROWSERS = [r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe']
WORKERS = 4
done, errors, saved, dyes, lock = [], [], [], {}, threading.Event()
DYES = ROOT / 'js' / 'dyes.js'
HEAD = "'use strict';\n// Written by tools/bake.py. One stored picture (`from`) becomes other colours by these formulas; `keep` lists the colours\n// that need the small picture with the parts that stay as they are on top. See tools/dyes.js.\nconst DYES = {\n"


def write_dyes():
    old = DYES.read_text(encoding='utf-8') if DYES.exists() else ''
    rows = dict(re.findall(r'^  "([a-z-]+)": (\{.*\}),$', old, re.M))
    rows.update({k: json.dumps(v['dye'], separators=(',', ':')) for k, v in dyes.items()})
    # What a formula makes now needs no picture of its own.
    for k, v in dyes.items():
        for name in [f'{k}-{c}' for c in v['dye']['to']] + ([] if 'keep' in v['dye'] else [f'{k}-keep']):
            (ROOT / 'img' / f'{name}.webp').unlink(missing_ok=True)
    DYES.write_text(HEAD + ''.join(f'  "{k}": {rows[k]},\n' for k in sorted(rows)) + '};\n', encoding='utf-8', newline='\n')


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a):
        super().__init__(*a, directory=str(ROOT))

    def do_POST(self):
        body = self.rfile.read(int(self.headers['content-length']))
        name = self.path.rsplit('/', 1)[-1]
        if self.path.startswith('/save/') and re.fullmatch(r'[a-z0-9-]+', name):
            (ROOT / 'img' / f'{name}.webp').write_bytes(body)
            saved.append((name, len(body)))
        elif self.path.startswith('/dye/'):
            dyes[name] = json.loads(body)
        elif self.path == '/error':
            errors.append(body.decode())
        elif self.path == '/done':
            done.append(1)
            if len(done) == WORKERS:
                lock.set()
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    (ROOT / 'img').mkdir(exist_ok=True)
    browser = next(b for b in BROWSERS if os.path.exists(b))
    server = Server(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    env = {k: v for k, v in os.environ.items() if k.lower() not in ('http_proxy', 'https_proxy')}
    procs, dirs = [], []
    for i in range(WORKERS):
        d = tempfile.mkdtemp(prefix='bake-')
        dirs.append(d)
        url = f'http://127.0.0.1:{server.server_port}/tools/bake.html?part={i}/{WORKERS}&only={only}'
        procs.append(subprocess.Popen([browser, '--headless=new', '--no-first-run', f'--user-data-dir={d}', '--remote-debugging-port=0', url], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    ok = lock.wait(100)
    for p in procs:
        subprocess.run(['taskkill', '/PID', str(p.pid), '/T', '/F'], capture_output=True)
    for d in dirs:
        shutil.rmtree(d, ignore_errors=True)
    print(f'{len(saved)} pictures, {sum(s for _, s in saved) // 1024} KB', '' if ok else '(timed out)')
    if dyes:
        write_dyes()
        for k, v in sorted(dyes.items()):
            print(f"  {k}: from {v['dye']['from']}, off by", ', '.join(f'{c} {d:.1f}' for c, d in v['far'].items()), '| keep' if 'keep' in v['dye'] else '')
    for e in errors:
        print('ERROR', e)


main()
