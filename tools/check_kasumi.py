"""霞野（メインの固定の国）の地形の検査。約20秒。
  python3 tools/check_kasumi.py
奥義の巻が「覚える前の技では届かない所」にあり、崖の祠は「跳んでクナイを刺す」だけで登れるかを確かめる。
  - 台地（祠・峠・滝の上）：四方どの向きから歩いても、60°より急な崖（3m以上）に当たる＝歩いて登れない
  - 櫓（物見・大櫓）：巻物が地面から10m以上の高さにある
  - 祠の岩の柱：一段の高さが 跳んだ高さ(2.85m)より高く、跳んだ手の高さ(4.2m)より0.5m以上低い（一番下の柱は跳んで乗れてよい）。横の間がクナイの届く距離より短い
  - 宝箱：地面か床の上にある（埋まっていない・浮いていない）
  - 実際に動かす：覚えた技なしで、祠の柱を「跳ぶ→頂点でクナイ→飛ぶ」で上まで登れる
最後に ALL OK か NG を出す。"""
import json, os, subprocess, sys

JS = r"""(()=>{const G=__G;G.ev("closeDlg();enterKuni('kasumi')");const K=G.kuni,I=K.info,TH=G.TH,out=[];
const KR=G.ev('K_RANGE'),JUMP=13.5*13.5/64,REACH=JUMP+1.35;
for(const o of I.okugi){const y=o.y,g=TH(o.x,o.z);
 if(y-g>9){out.push([o.id,'櫓',y-g>=10,`高さ ${(y-g).toFixed(1)}m`]);continue}
 let worst=1e9;for(let a=0;a<16;a++){const dx=Math.cos(a/16*Math.PI*2),dz=Math.sin(a/16*Math.PI*2);let run=0,best=0,prev=TH(o.x,o.z);
  for(let d=1;d<70;d+=.5){const h=TH(o.x+dx*d,o.z+dz*d),s=(prev-h)/.5;if(s>1.73){run+=prev-h;best=Math.max(best,run)}else run=0;prev=h}worst=Math.min(worst,best)}
 out.push([o.id,'台地',worst>=3,`一番低い崖 ${worst.toFixed(1)}m`])}
const st=I.steps||[];if(st.length){const ok=G.kuni.okugi.find(o=>o.id==='kabe')||I.okugi.find(o=>o.id==='kabe');let prev=null,good=true,txt=[];
 const m=I.okugi.find(o=>o.id==='kabe'),pts=[...st,[m.x,m.y,m.z]];prev=[st[0][0],I.stepBase,st[0][2]];
 for(const p of pts){const dh=p[1]-prev[1],dx=Math.hypot(p[0]-prev[0],p[2]-prev[2]);txt.push(`${dh.toFixed(1)}m/${dx.toFixed(1)}m`);if(!((p===pts[0]||dh>JUMP)&&dh<=REACH-.5&&dx<KR*.8))good=false;prev=p}
 out.push(['祠の岩の柱','段',good,txt.join(' → ')])}
let bad=0;for(const c of I.chests){const gy=G.ev(`groundY(new THREE.Vector3(${c[0]},${c[1]+.5},${c[2]}))`);if(Math.abs(gy-c[1])>.6)bad++}
out.push(['宝箱',`${I.chests.length}個`,bad===0,bad?`${bad}個が床から離れている`:'すべて床の上']);
return JSON.stringify(out)})()"""

CLIMB = r"""(()=>{const G=__G;G.ev("closeDlg();enterKuni('kasumi')");G.ev('save.core.sk={}');const I=G.kuni.info,P=G.P,V=P.pos.constructor,log=[];
const m=I.okugi.find(o=>o.id==='kabe'),tg=I.steps.map(s=>new V(s[0],s[1],s[2]));{const a=tg[tg.length-1],dir=new V(m.x-a.x,0,m.z-a.z).normalize();let q=a.clone();for(let d=0;d<40;d+=.5){q=a.clone().addScaledVector(dir,d);if(G.TH(q.x,q.z)>m.y-.6)break}q.addScaledVector(dir,2.5);q.y=G.TH(q.x,q.z);tg.push(q)}
P.pos.set(tg[0].x,tg[0].y+.05,tg[0].z);P.vel.set(0,0,0);G.step(20);log.push('start y='+P.pos.y.toFixed(1));
for(let i=1;i<tg.length;i++){const t=tg[i];G.ev("for(const e of enemies)e.aware=false");P.vel.set(0,13.5,0);P.onGround=false;let n=0;while(P.vel.y>0.5&&n<60){G.step(1);n++}
 const hand=P.pos.clone().add(new V(0,1.3,0)),d=t.clone().sub(hand).normalize();G.ev("throwCd=0");G.ev(`throwK(new THREE.Vector3(${d.x},${d.y},${d.z}))`);
 let k=null;for(let j=0;j<40;j++){G.step(1);k=G.kunais[G.kunais.length-1];if(!k||k.state!=='fly')break}
 log.push(`${i}: hand ${hand.y.toFixed(1)} → top ${t.y.toFixed(1)}  kunai=${k?k.state:'none'}`);
 if(!k||k.state!=='box'){return JSON.stringify([['祠を技なしで登る','跳んでクナイ',false,log.join(' / ')]])}
 G.ev("warpTo(lastWarp())");G.step(40);log.push(`   warped, y=${P.pos.y.toFixed(1)} ground=${P.onGround}`)}
const top=Math.abs(P.pos.y-tg[tg.length-1].y)<1.2;return JSON.stringify([['祠を技なしで登る','跳んでクナイ',top,`${tg.length-1}回のワープで上へ（y ${P.pos.y.toFixed(1)}）`]])})()"""

here = os.path.dirname(os.path.abspath(__file__))
steps = [["click", "#go"], ["wait", 1200], ["js", JS], ["js", CLIMB]]
r = subprocess.run([sys.executable, os.path.join(here, 'shot.py'), json.dumps(steps)], capture_output=True, text=True)
rows = None
for line in r.stdout.splitlines():
    if line.startswith('[['): rows = (rows or []) + json.loads(line)
    elif line.startswith('PAGEERROR') or line.startswith('error box:') and 'none' not in line: print(line)
if rows is None:
    print(r.stdout[-2000:], r.stderr[-2000:]); print('NG（読み込めない）'); sys.exit(1)
ng = 0
for name, kind, ok, note in rows:
    print(f"{'OK' if ok else 'NG'}  {name}（{kind}）  {note}"); ng += not ok
print('ALL OK' if not ng else f'NG {ng}件'); sys.exit(1 if ng else 0)
