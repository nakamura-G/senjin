"""Start screen check: on every iPhone landscape size the start button is fully on screen, is the element
under its centre, and tapping it starts the game (HUD shown, no error box). Run: python3 tools/check_layout.py"""
import sys
from playwright.sync_api import sync_playwright
from _common import ROOT, launch, serve
SIZES = [(852, 393), (874, 402), (932, 430), (956, 440)]   # iPhone 15 以降の横画面（作者は15以降だけ）
srv = serve(ROOT, 8790); ok = True
with sync_playwright() as p:
    b = launch(p)
    for w, h in SIZES:
        pg = b.new_page(viewport={'width': w, 'height': h}, service_workers='block', has_touch=True, is_mobile=True)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:8790/index.html'); pg.wait_for_timeout(1500)
        r = pg.evaluate("""()=>{const b=document.getElementById('go').getBoundingClientRect();const el=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
          return {inView:b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth,hit:el&&el.id}}""")
        pg.tap('#go'); pg.wait_for_timeout(300)
        started = pg.is_visible('#hud'); err = pg.is_visible('#err')
        good = r['inView'] and r['hit'] == 'go' and started and not err and not errs; ok &= good
        print(w, h, r, 'started:', started, 'errors:', errs or ('error box' if err else 'none'), 'OK' if good else 'NG')
        pg.close()
    b.close()
srv.shutdown(); print('ALL OK' if ok else 'PROBLEM'); sys.exit(0 if ok else 1)
