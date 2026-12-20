"""Update check: with GitHub Pages' 10-minute cache header simulated, each relaunch must show the newest
version, and the last version must still start offline. Run: python3 tools/check_update.py"""
import os, re, sys, shutil, tempfile
from playwright.sync_api import sync_playwright
from _common import ROOT, launch, serve
tmp = tempfile.mkdtemp(); site = os.path.join(tmp, 'site')
shutil.copytree(ROOT, site, ignore=shutil.ignore_patterns('.git', 'tools'))
def bump(tag, ver):
    f = os.path.join(site, 'index.html'); s = open(f).read(); open(f, 'w').write(re.sub(r'Ver [^<]+<', 'Ver ' + tag + '<', s))
    f = os.path.join(site, 'sw.js'); s = open(f).read(); open(f, 'w').write(re.sub(r"senjin-v\d+", 'senjin-' + ver, s))
srv = serve(site, 8791, {'Cache-Control': 'max-age=600'}); res = []
with sync_playwright() as p:
    b = launch(p); ctx = b.new_context(viewport={'width': 844, 'height': 390})
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(2500); pg.reload(); pg.wait_for_timeout(1000)
    res.append(('first', pg.inner_text('#ver'))); bump('UPDATE-A', 'v900'); pg.close()
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(3000); res.append(('relaunch 1', pg.inner_text('#ver'))); pg.close()
    bump('UPDATE-B', 'v901')
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(3000); res.append(('relaunch 2', pg.inner_text('#ver'))); pg.close()
    ctx.set_offline(True)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(1500); res.append(('offline', pg.inner_text('#ver')))
    b.close()
srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
for r in res: print(*r)
ok = res[1][1] == 'Ver UPDATE-A' and res[2][1] == 'Ver UPDATE-B' and res[3][1] == 'Ver UPDATE-B'
print('ALL OK' if ok else 'PROBLEM'); sys.exit(0 if ok else 1)
