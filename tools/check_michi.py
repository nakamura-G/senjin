"""道筋のあるステージ（霞野・赤柵の谷・鬼灯の湖・天狗の峰）の検査。約30秒。
  python3 tools/check_michi.py
2m の升目で「歩く・跳ぶ（2.6mまでの段）・泳ぐ（水面）」と、覚えた技（壁＝崖を登る、水蜘蛛＝岩の幕を潜る）で
どこまで行けるかを調べる。竹の柵と門は開く物として通す。低い抜け穴は伏せて通れる物として通す。竹の跳ね板は着く所へつなぐ。
  - 霞野：技なしで、拠点3つと崖の祠の岩の柱の下まで行ける。崖の上の宝（棚）は技なしでは届かない
  - 赤柵の谷：壁なしではゴールに届かない。壁があれば拠点・ゴール・水蜘蛛の巻に届く。水の奥の宝は水蜘蛛が要る
  - 鬼灯の湖：水蜘蛛なしではゴールに届かない。水蜘蛛と壁で拠点・ゴール・二の苦無・天狗の巻に届く
  - 天狗の峰（空）：柱の島を跳ぶ・クナイ・凧・上昇気流で結ぶ。凧なしでは風の帯の先へ、風読みなしでは鷹の巣へ届かない
  - 宝箱が床の上にある。霞野の崖の祠の柱を、技なしで「跳ぶ→頂点でクナイ→飛ぶ」で登れる
最後に ALL OK か NG を出す。"""
import json, os, subprocess, sys

JS = r"""(()=>{const G=__G,out=[],WY=-1;
function reach(key,sk){const K=G.kuni,I=K.info,TH=G.TH,S=2,L=356,N=Math.floor(L*2/S)+1,idx=(x,z)=>Math.round((z+L)/S)*N+Math.round((x+L)/S);
 const rt=I.rt,skip=new Set([...(K.rtf?K.rtf.fences.map(f=>f.box):[]),...(K.rtf?K.rtf.gates.map(g=>g.box):[])]);
 const HO=(rt&&rt.holes)||[],hole=b=>HO.some(h=>(Math.abs(b.min.z-h.z0)<.01&&Math.abs(b.max.z-h.z1)<.01)||(Math.abs(b.min.x-h.x0)<.01&&Math.abs(b.max.x-h.x1)<.01));
 const hit=(x,z,y0,y1)=>G.ev('nearB')(x-.6,z-.6,x+.6,z+.6).some(b=>!skip.has(b)&&!hole(b)&&x>b.min.x-.5&&x<b.max.x+.5&&z>b.min.z-.5&&z<b.max.z+.5&&b.max.y>y0&&b.min.y<y1);
 const inR=I.L.inRoute,seen=new Uint8Array(N*N),q=[],sp=I.spawn;const st=idx(sp[0],sp[2]);seen[st]=1;q.push([sp[0],sp[2]]);
 const pads=(rt&&rt.pads)||[];
 while(q.length){const [x,z]=q.pop(),ga=TH(x,z),wa=ga<WY-1.2;
  const nb=[[x+S,z],[x-S,z],[x,z+S],[x,z-S]];for(const p of pads)if(Math.hypot(x-p.x,z-p.z)<2)nb.push([Math.round(p.to[0]/S)*S,Math.round(p.to[1]/S)*S]);
  for(const [bx,bz] of nb){if(Math.abs(bx)>L-4||Math.abs(bz)>L-4||inR(bx,bz)>9)continue;const k=idx(bx,bz);if(seen[k])continue;const gb=TH(bx,bz),wb=gb<WY-1.2;let ok;
   if(!wb){const base=wa?WY:ga,up=gb-base;ok=(up<=2.6||sk.kabe||(pads.some(p=>Math.hypot(x-p.x,z-p.z)<2)&&Math.hypot(bx-x,bz-z)>S+.1))&&!hit(bx,bz,gb+.4,gb+1.7)}
   else{const surf=!hit(bx,bz,WY-1.2,WY+.3);ok=surf||(sk.mizu&&!hit(bx,bz,gb+.2,gb+1.6));if(!wa&&ga-WY>2.6+(sk.kabe?99:0)&&false)ok=false}
   if(ok){seen[k]=1;q.push([bx,bz])}}}
 return (x,z,r=3)=>{for(let dx=-r;dx<=r;dx+=S)for(let dz=-r;dz<=r;dz+=S){const k=idx(Math.round((x+dx)/S)*S,Math.round((z+dz)/S)*S);if(seen[k])return true}return false}}
const test=(key,rows)=>{G.ev(`closeDlg();enterKuni('${key}')`);const K=G.kuni,I=K.info;for(const r of rows(K,I))out.push(r);
 let bad=0;for(const c of I.chests){const gy=G.ev(`groundY(new THREE.Vector3(${c[0]},${c[1]+.5},${c[2]}))`);if(Math.abs(gy-c[1])>.6)bad++}out.push([`${K.def.name}・宝箱`,`${I.chests.length}個`,bad===0,bad?`${bad}個が床から離れている`:'すべて床の上'])};
const R=(key,sk)=>reach(key,sk);
test('michi1',(K,I)=>{const a=R('michi1',{}),st=I.steps[0],tana=I.chests[I.chests.length-1],tt=G.ev('groundY(new THREE.Vector3('+tana[0]+','+(tana[1]+.5)+','+tana[2]+'))'),gl=I.goal;return[
 ...K.sites.map(s=>[`霞野・${s.si.name}`,'技なし',a(s.si.x,s.si.z),'']),
 ['霞野・崖の祠の柱の下','技なし',a(st[0],st[2],5),''],
 ['霞野・村の脇道の宝箱','技なし',a(I.chests[3][0],I.chests[3][2]),''],
 ['霞野・崖の上の宝（岩の棚）','まわりより10m以上高い岩の上',tana[1]-G.TH(tana[0]+5,tana[2]+5)>10&&Math.abs(tt-tana[1])<.6,`高さ ${(tana[1]-G.TH(tana[0]+5,tana[2]+5)).toFixed(1)}m`],
 ['霞野・ゴール','技なしでは柱を登る（check_kasumi と同じ柱）',!a(gl[0],gl[2],1),''],['霞野・古地図と試しの門','技なし',a(I.chizu[0],I.chizu[2])&&a(I.trial.x,I.trial.z),'']]});
test('michi2',(K,I)=>{const a=R('michi2',{}),b=R('michi2',{kabe:1}),c=R('michi2',{kabe:1,mizu:1}),gl=I.goal,mz=I.okugi.find(o=>o.id==='mizu'),wc=I.chests.find(c=>c[0]>140);return[
 ['赤柵の谷・ゴール','壁なしでは届かない',!a(gl[0],gl[2]),''],
 ...K.sites.map(s=>[`赤柵の谷・${s.si.name}`,'壁あり',b(s.si.x,s.si.z),'']),
 ['赤柵の谷・水蜘蛛の巻','壁あり',b(mz.x,mz.z),''],['赤柵の谷・ゴール','壁あり',b(gl[0],gl[2]),''],
 ['赤柵の谷・古地図と試しの門','壁あり',b(I.chizu[0],I.chizu[2])&&b(I.trial.x,I.trial.z),''],['赤柵の谷・水の奥の宝','水蜘蛛なしでは届かない',!b(wc[0],wc[2]),''],['赤柵の谷・水の奥の宝','水蜘蛛あり',c(wc[0],wc[2]),'']]});
test('michi3',(K,I)=>{const a=R('michi3',{kabe:1}),b=R('michi3',{kabe:1,mizu:1}),gl=I.goal,ni=I.okugi.find(o=>o.id==='ni'),tg=I.okugi.find(o=>o.id==='tengu');return[
 ['鬼灯の湖・ゴール','水蜘蛛なしでは届かない',!a(gl[0],gl[2]),''],
 ...K.sites.map(s=>[`鬼灯の湖・${s.si.name}`,'水蜘蛛・壁',b(s.si.x,s.si.z),'']),
 ['鬼灯の湖・二の苦無の巻','水蜘蛛・壁',b(ni.x,ni.z),''],['鬼灯の湖・天狗の巻','水蜘蛛・壁',b(tg.x,tg.z),''],['鬼灯の湖・ゴール','水蜘蛛・壁',b(gl[0],gl[2]),''],['鬼灯の湖・古地図と試しの門','水蜘蛛・壁',b(I.chizu[0],I.chizu[2])&&b(I.trial.x,I.trial.z),'']]});
// 天狗の峰（空）：柱の島どうしを「跳ぶ（二段）・クナイ（二の苦無で宙に止めて渡る）・凧で滑る・上昇気流」で結ぶ。強風の帯を通る渡りはクナイが使えない
function sky(key,sk){const K=G.kuni,I=K.info,F=KuniMap.DEFS[key].fixed,W=F.winds||[],dr=F.drafts||[];
 const nodes=F.route.map(p=>({p,y:p[0][2],r:p[0][3]/2}));
 const sd=(a,b)=>{let m=1e9;const A=a.p,B=b.p;for(let i=0;i<Math.max(1,A.length);i++)for(let j=0;j<Math.max(1,B.length);j++){const pa=A[Math.min(i,A.length-1)],pb=B[Math.min(j,B.length-1)];m=Math.min(m,Math.hypot(pa[0]-pb[0],pa[1]-pb[1]))}
  // 2点の道は線分：端点と線分の距離も見る
  const seg=(P,Q)=>{let m=1e9;for(const q of Q)for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/l));m=Math.min(m,Math.hypot(a[0]+dx*t-q[0],a[1]+dz*t-q[1]))}return m};
  return Math.min(m,seg(A,B),seg(B,A))-a.r-b.r};
 const zr=n=>{const zs=n.p.map(q=>q[1]);return[Math.min(...zs)-n.r,Math.max(...zs)+n.r]};
 const windy=(a,b)=>{const[a0,a1]=zr(a),[b0,b1]=zr(b),lo=Math.min(a1,b1),hi=Math.max(a0,b0);return W.some(w=>w.z1>Math.min(lo,hi)&&w.z0<Math.max(lo,hi))};
 const jumpH=2.85+(sk.tengu?2.8:0),gl=(h)=>h*15;
 const can=(a,b)=>{const g=sd(a,b),dh=b.y-a.y;if(g<=1)return Math.abs(dh)<2.6;const wd=windy(a,b);
  if(g<=(sk.tengu?15:7)+Math.sqrt(Math.max(0,-dh))*6&&dh<=jumpH-.3)return true;
  if(!wd&&sk.ni)return true;if(!wd&&sk.kabe&&g<=26&&dh<=26)return true;
  if(sk.tako&&g<=gl(a.y+jumpH-b.y))return true;return false};
 const dn=sk.kaze&&sk.tako?dr.map(d=>({p:[[d.x,d.z]],y:d.y+d.h,r:d.r,d})):[];
 const seen=new Set([0]),q=[0],all=[...nodes,...dn];
 while(q.length){const i=q.pop(),a=all[i];all.forEach((b,j)=>{if(seen.has(j))return;let ok;
   if(b.d)ok=a.y>=b.d.y&&(windy(a,b)?sd(a,b)<=gl(a.y+jumpH-b.d.y):sd(a,b)<=gl(a.y+jumpH-b.d.y)||sk.ni);
   else ok=can(a,b);if(ok){seen.add(j);q.push(j)}})}
 return(x,z)=>{for(const i of seen){const n=all[i];if(n.d)continue;if(sd(n,{p:[[x,z]],r:0})<=1)return true}return false}}
test('michi4',(K,I)=>{const base={kabe:1,mizu:1,ni:1,tengu:1},a=sky('michi4',base),b=sky('michi4',{...base,tako:1}),c=sky('michi4',{...base,tako:1,kaze:1}),gl=I.goal,ok=id=>I.okugi.find(o=>o.id===id),S=K.sites;return[
 ['天狗の峰・鴉の物見','二の苦無・天狗',a(S[0].si.x,S[0].si.z),''],['天狗の峰・凧の巻','二の苦無・天狗',a(ok('tako').x,ok('tako').z),''],['天狗の峰・古地図','二の苦無・天狗',a(I.chizu[0],I.chizu[2]),''],['天狗の峰・試しの門','凧あり',b(I.trial.x,I.trial.z),''],
 ['天狗の峰・焚き火（風の帯の先）','凧なしでは届かない',!a(I.camps[0][0],I.camps[0][2]),''],['天狗の峰・天狗の陣','凧あり',b(S[1].si.x,S[1].si.z),''],['天狗の峰・風読みの巻','凧あり',b(ok('kaze').x,ok('kaze').z),''],
 ['天狗の峰・鷹の巣','風読みなしでは届かない',!b(S[2].si.x,S[2].si.z),''],['天狗の峰・鷹の巣','風読みあり',c(S[2].si.x,S[2].si.z),''],['天狗の峰・ゴールと三の苦無','風読みあり',c(gl[0],gl[2])&&c(ok('san').x,ok('san').z),''],
 ['天狗の峰・鷹の籠と鷹匠の牢',`${K.sites[1].hcage?'籠あり':'籠なし'}・${K.sites[2].tcage?'牢あり':'牢なし'}`,!!(K.sites[1].hcage&&K.sites[2].tcage),'']]});
return JSON.stringify(out)})()"""

here = os.path.dirname(os.path.abspath(__file__))
# 霞野の崖の祠の岩の柱を、技なしで「跳ぶ→頂点でクナイ→飛ぶ」で登れるか（check_kasumi.py と同じ動かし方）
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'check_kasumi.py'), encoding='utf-8').read()
CLIMB = src.split('CLIMB = r"""')[1].split('"""')[0].replace("enterKuni('kasumi')", "enterKuni('michi1')").replace('祠を技なしで登る', '霞野・崖の祠の柱を技なしで登る')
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
