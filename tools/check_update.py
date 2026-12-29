"""Update check: with GitHub Pages' 10-minute cache header simulated, each relaunch must show the newest
version, and the last stored version must still start offline, and page and parts must never come from different versions. Run: python3 tools/check_update.py"""
import os, re, sys, shutil, tempfile
from playwright.sync_api import sync_playwright
from _common import ROOT, launch, serve
tmp = tempfile.mkdtemp(); site = os.path.join(tmp, 'site')
shutil.copytree(ROOT, site, ignore=shutil.ignore_patterns('.git', 'tools'))
sys.path.insert(0, os.path.join(ROOT, 'tools')); import bump as B
def bump(tag, n):   # 部品（kumo.js）にも版の印を付け、画面と部品がそろっているかを見る
    B.bump(site, tag, n); f = os.path.join(site, 'kumo.js'); s = re.sub(r"\nwindow\.__stamp=.*", '', open(f).read()); open(f, 'w').write(s + "\nwindow.__stamp='%s';" % tag)
MIX = "document.querySelector('#ver').textContent==='Ver '+(window.__stamp||'?')"
srv = serve(site, 8791, {'Cache-Control': 'max-age=600'}); res = []
with sync_playwright() as p:
    b = launch(p); ctx = b.new_context(viewport={'width': 844, 'height': 390})
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(2500); pg.reload(); pg.wait_for_timeout(1000)
    res.append(('first', pg.inner_text('#ver'))); bump('UPDATE-A', 900); pg.close()
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(3000); res.append(('relaunch 1', pg.inner_text('#ver'))); pg.close()
    bump('UPDATE-B', 901)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(3000); res.append(('relaunch 2', pg.inner_text('#ver'))); pg.close()
    bump('UPDATE-C', 902)   # 開いてすぐ（新しい版の取り込みが終わる前に）始めても、画面と部品が同じ版か
    ctx.route('**/*.woff2*', lambda r: r.abort() if r.request.service_worker else r.continue_())
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.click('#go'); pg.wait_for_timeout(1500); res.append(('同じ版（取り込み前に開始）', pg.inner_text('#ver'), pg.evaluate(MIX))); pg.close()
    ctx.set_offline(True)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8791/index.html'); pg.wait_for_timeout(1500); res.append(('offline', pg.inner_text('#ver'), pg.evaluate(MIX), pg.evaluate("Promise.all([Kumo.load(),Kumo.loadJo()]).then(()=>true).catch(()=>false)")))
    b.close()
srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
for r in res: print(*r)
ok = res[1][1] == 'Ver UPDATE-A' and res[2][1] == 'Ver UPDATE-B' and res[3][1] == 'Ver UPDATE-C' and res[3][2] and res[4][1] == 'Ver UPDATE-B' and res[4][2] and res[4][3]
print('ALL OK' if ok else 'PROBLEM'); sys.exit(0 if ok else 1)
