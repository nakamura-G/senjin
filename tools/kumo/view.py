"""体を見る道具：python3 view.py 'hero' out.png '[{"yaw":0.4,"pitch":0.1,"st":{...},"act":"throw","at":0.05}]'"""
import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from _common import launch, serve, ROOT
from playwright.sync_api import sync_playwright
who, out, shots = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]); W, H = 420, 460
html = '''<body style="margin:0;background:#9db8ea"><canvas id=c></canvas><script src=/three.min.js></script><script src=/gfx.js></script><script src=/art/kit.js></script><script src=/art/nature.js></script><script src=/art/arch.js></script><script src=/art/ninja.js></script><script src=/chars.js></script><script src=/foes.js></script><script src=/kumo.js></script>
<script>
const W=%d,H=%d,R=new THREE.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true});
async function go(who,S){R.setSize(W*Math.min(S.length,4),H*Math.ceil(S.length/4));R.setScissorTest(true);R.setClearColor(0x9db8ea);Kumo.CH=await Kumo.getBin('art/kumo-chars.bin');Kumo.U.fogN.value=900;
 S.forEach((s,i)=>{const sc=new THREE.Scene(),g=new THREE.Group();sc.add(g);const rig=(s.who||who)==='hero'?Kumo.hero():Kumo.foe(s.who||who);g.add(rig.root);if(rig.chainGroup)sc.add(rig.chainGroup);const st=Object.assign({mode:'ground',spd:0,vy:0,aim:false,aimPitch:0,pitch:0},s.st);
  const gr=new THREE.Mesh(new THREE.CircleGeometry(1.2,40),new THREE.MeshBasicMaterial({color:0x8a94b8}));gr.rotation.x=-Math.PI/2;if(!s.noG)sc.add(gr);
  for(let k=0;k<(s.n||50);k++){g.position.z+=(s.st&&s.st.spd||0)/60;rig.update(1/60,st)}if(s.act){rig.play(s.act);const n=Math.round((s.at||.05)*60);for(let k=0;k<n;k++)rig.update(1/60,st)}
  const cam=new THREE.PerspectiveCamera(s.fov||30,W/H,.05,100),d=s.d||4,ty=s.ty||.85,y=s.yaw||0,p=s.pitch||.12;cam.position.set(g.position.x+Math.sin(y)*Math.cos(p)*d,ty+Math.sin(p)*d,g.position.z+Math.cos(y)*Math.cos(p)*d);cam.lookAt(g.position.x,ty,g.position.z);
  const X=(i%%4)*W,Y=(Math.ceil(S.length/4)-1-(i>>2))*H;R.setViewport(X,Y,W,H);R.setScissor(X,Y,W,H);R.render(sc,cam)});return R.info.render.triangles}
</script>''' % (W, H)
open(os.path.join(ROOT, '_view.html'), 'w').write(html); srv = serve(ROOT, 8795)
try:
    with sync_playwright() as p:
        b = launch(p); pg = b.new_page(viewport={'width': W * min(4, len(shots)), 'height': H * ((len(shots) + 3) // 4)})
        pg.on('pageerror', lambda e: print('ERR', e)); pg.on('console', lambda m: print('LOG', m.text[:600]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
        pg.goto('http://127.0.0.1:8795/_view.html'); print(pg.evaluate('([w,s])=>go(w,s)', [who, shots])); pg.locator('#c').screenshot(path=out); b.close()
finally: os.remove(os.path.join(ROOT, '_view.html')); srv.shutdown()
