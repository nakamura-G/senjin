"""Screenshots of the real game (real 3D via software WebGL). Steps are JSON:
  python3 tools/shot.py '[["click","#go"],["wait",800],["down"," "],["wait",900],["shot","glide.png"]]' [844x390]
Step kinds: click/tap <selector>, wait <ms>, key/down/up <key>, js <expression> (printed), shot <file>.
Test hooks: window.__P (player), window.__cam([yaw,pitch]) and window.__G (run/stage internals: buildStage, THEMES,
hashSeed, run, stageInfo, boxes, enemies, state, openPick, stageClear, kill) are added to a temporary copy only."""
import os, re, sys, json, shutil, tempfile
from playwright.sync_api import sync_playwright
from _common import ROOT, launch, serve
steps = json.loads(sys.argv[1]); W, H = (int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '844x390').split('x'))
tmp = tempfile.mkdtemp(); site = os.path.join(tmp, 'site'); shutil.copytree(ROOT, site, ignore=shutil.ignore_patterns('.git', 'tools'))
f = os.path.join(site, 'index.html'); s = open(f).read()
s = re.sub(r"(const save=\{[^;]*?)story:\{\},", r"\1story:{pro:1},", s, count=1)  # skip the one-time prologue in tests
s = s.replace("const P={pos:new V()", "const P=window.__P={pos:new V()", 1).replace("let yaw=0,pitch=.12,", "let yaw=0,pitch=.12;window.__cam=v=>{yaw=v[0];pitch=v[1]};let ", 1)
s = s.replace("let last=performance.now();", "window.__G={scene,renderer,hurt,get kunais(){return kunais},buildStage,enterHub,startRun,talk,openDlg,closeDlg,get save(){return save},get hub(){return hub},get talkSpot(){return talkSpot},genLayout,checkStage,addBox,runEnd,THEMES,hashSeed,openPick,stageClear,kill,get run(){return run},get stageInfo(){return stageInfo},get boxes(){return boxes},get enemies(){return enemies},get state(){return state},get SC(){return SC},sealGet,makeCarrier,panelMaki,panelShop,damage,stunE,openPick,get sealO(){return sealO},sealEv,panelPrep,setW,get wi(){return wi},enterKuni,get kuni(){return kuni},enterYashiki,goYashiki,get ysk(){return ysk},yskTalk,yskHide,yskUnhide,yskPeekDoor,yskEnd,panelYMap,spawnFoe,panelMap,panelBoard,fieldEnd,nearB,get corpses(){return corpses},TH,spawnLord,siteDone,objDone,alertE,get P(){return P},wallNear,kakureOn,toggleProne,cast,yskDon,get fbox(){return fbox},yFaces,get Pk(){return P.kakure},enterSora,skyEnd,soraFloor,get sora(){return sora},get pl(){return pl},get rig(){return rig},setChar,get horos(){return horos},WEAP,ev(x){return eval(x)},step(n,dt=1/30){for(let i=0;i<n&&state=='play';i++){update(dt,dt);updateCamera(dt)}return state}};let last=performance.now();", 1)
open(f, 'w').write(s)
srv = serve(site, 8792)
with sync_playwright() as p:
    b = launch(p); pg = b.new_page(viewport={'width': W, 'height': H}, service_workers='block')
    pg.on('pageerror', lambda e: print('PAGEERROR:', e))
    pg.on('console', lambda m: print('CONSOLE:', m.text[:1500]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text and '404' not in m.text else None)
    pg.goto('http://127.0.0.1:8792/index.html'); pg.wait_for_timeout(2000)
    for st in steps:
        k = st[0]
        if k == 'shot': pg.screenshot(path=st[1]); print('saved', st[1])
        elif k == 'click': pg.click(st[1])
        elif k == 'tap': pg.tap(st[1])
        elif k == 'wait': pg.wait_for_timeout(st[1])
        elif k == 'key': pg.keyboard.press(st[1])
        elif k == 'down': pg.keyboard.down(st[1])
        elif k == 'up': pg.keyboard.up(st[1])
        elif k == 'js': print(pg.evaluate(st[1]))
    print('error box:', pg.inner_text('#err') or 'none')
    b.close()
srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
