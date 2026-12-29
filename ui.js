// 閃迅の画面（和紙・墨・朱）。部品と絵だけ。どの画面を出すかは index.html のメインスクリプトが決める。
// 画面は #dlg の中の #uiS（舞台）に描く。舞台は高さ360を基準に拡大し、横幅は画面に合わせて伸びる（最小640）。
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
// ---- 墨の刷毛・判子：紙に描いたようなでこぼこを SVG で作り、背景に敷く ----
const rnd=s=>()=>{s=(s*16807)%2147483647;return s/2147483647};
const hash=t=>{let h=7;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))%2147483646;return h+1};
const cache={};
function brush(w,h,seed,col){const k=`b${w}_${h}_${seed}_${col}`;if(cache[k])return cache[k];const r=rnd(seed);let top='',bot='';const n=Math.max(12,Math.min(40,(w/8)|0));
 for(let i=0;i<=n;i++){const x=w*i/n,t=Math.sin(Math.PI*i/n),e=i<3?(3-i)*4:0;top+=`${x.toFixed(1)},${(h*.12+r()*h*.08+e*.5+(1-t)*h*.1).toFixed(1)} `}
 for(let i=n;i>=0;i--){const x=w*i/n,t=Math.sin(Math.PI*i/n);bot+=`${x.toFixed(1)},${(h*.88-r()*h*.08-(1-t)*h*.16).toFixed(1)} `}
 let fl='';for(let i=0;i<5;i++){const x=w*(.1+r()*.8),y=h*(.2+r()*.6);fl+=`<rect x='${x.toFixed(1)}' y='${y.toFixed(1)}' width='${(8+r()*w*.15).toFixed(1)}' height='${(.6+r()*1.2).toFixed(1)}' fill='%23ffffff' opacity='.07'/>`}
 return cache[k]=`url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><polygon points='${top}${bot}' fill='${col}'/>${fl}</svg>")`}
function stamp(w,h,seed,col){const k=`s${w}_${h}_${seed}_${col}`;if(cache[k])return cache[k];const r=rnd(seed),p=[],j=()=>(r()-.5)*3;
 for(let i=0;i<=10;i++)p.push([w*i/10+j(),2+j()]);for(let i=0;i<=6;i++)p.push([w-2+j(),h*i/6+j()]);
 for(let i=10;i>=0;i--)p.push([w*i/10+j(),h-2+j()]);for(let i=6;i>=0;i--)p.push([2+j(),h*i/6+j()]);
 let holes='';for(let q=0;q<7;q++)holes+=`<circle cx='${(r()*w).toFixed(1)}' cy='${(r()*h).toFixed(1)}' r='${(r()*1.6+.4).toFixed(1)}' fill='%23f4ecda' opacity='.5'/>`;
 return cache[k]=`url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><polygon points='${p.map(q=>q.map(v=>v.toFixed(1)).join(',')).join(' ')}' fill='${col}'/><rect x='4' y='4' width='${w-8}' height='${h-8}' fill='none' stroke='%23ffffff' stroke-opacity='.28' stroke-width='1.2'/>${holes}</svg>")`}
function paint(root){root.querySelectorAll('[data-brush],[data-stamp],[data-sumi]').forEach(e=>{const w=e.offsetWidth,h=e.offsetHeight;if(!w||!h)return;const sd=hash(e.textContent+w);
 e.style.backgroundImage=e.hasAttribute('data-stamp')?stamp(w,h,sd,'%23b8321f'):brush(w,h,sd,e.hasAttribute('data-sumi')?'%232a231c':'%231c1814')})}
// ---- 押した時の関数：組み立て中は pending に貯め、描いた時に入れ替える ----
let FN=[],PEN=[];
const f=fn=>{PEN.push(fn);return ` data-f="${PEN.length-1}"`};
// ---- 舞台の大きさ ----
function fit(){const root=$('dlg'),st=$('uiS');if(!root||root.hidden||!st)return;const cs=getComputedStyle(root),pl=parseFloat(cs.paddingLeft)||0,pr=parseFloat(cs.paddingRight)||0,pt=parseFloat(cs.paddingTop)||0,pb=parseFloat(cs.paddingBottom)||0;
 const aw=Math.max(200,root.clientWidth-pl-pr),ah=Math.max(150,root.clientHeight-pt-pb),s=Math.min(ah/360,aw/640),W=aw/s,H=ah/s;
 if(st._k!==`${W}|${H}`){st._k=`${W}|${H}`;st.style.width=W+'px';st.style.height=H+'px';st.style.transform=`scale(${s})`;st.style.left=pl+'px';st.style.top=pt+'px';requestAnimationFrame(()=>paint(st))}}
function render(html,cls){const st=$('uiS');FN=PEN;PEN=[];st.className=cls||'';st.innerHTML=html;st._k='';fit();paint(st);const sc=st.querySelector('.scrl[data-keep]');return st}
document.addEventListener('DOMContentLoaded',()=>{});
// 押した物は指を離した時に動かす（iPhoneでは click が遅れたり来なかったりする）。少しでも動かしたら（なぞって巻物を送った時）押さない
function bind(){const root=$('dlg');if(!root||root._b)return;root._b=1;let dn=null,lastT=0;
 const fire=(e,t)=>{if(!t||!root.contains(t))return;if(t.classList.contains('off')&&!t.hasAttribute('data-offok'))return;const fn=FN[+t.dataset.f];if(fn){e.preventDefault();lastT=performance.now();UI.tap&&UI.tap(t);fn(e,t)}};
 root.addEventListener('pointerdown',e=>{const t=e.target.closest('[data-f]');dn=t?{t,x:e.clientX,y:e.clientY,id:e.pointerId}:null});
 root.addEventListener('pointerup',e=>{const d=dn;dn=null;if(!d||d.id!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)>14)return;const t=e.target.closest('[data-f]')||d.t;if(t!==d.t)return;fire(e,t)});
 root.addEventListener('pointercancel',()=>{dn=null});
 root.addEventListener('click',e=>{if(performance.now()-lastT<700){e.preventDefault();return}fire(e,e.target.closest('[data-f]'))});
 addEventListener('resize',fit)}
// ---- 部品（HTML の文字列を返す） ----
const SHU=`<i></i>`;
const shu=(n,sm)=>`<span class="shu${sm?' s':''}">${SHU.repeat(Math.max(0,n|0))}</span>`;
const MATI={wood:['木','m-ki'],iron:['鉄','m-te'],paper:['紙','m-wa'],powder:['火','m-hi'],herb:['薬','m-ya'],urushi:['漆','m-ur'],koban:['金','m-ko']};
const mat=(k,big)=>{const m=MATI[k]||['？','m-te'];return`<span class="mat ${m[1]}${big?' big':''}">${m[0]}</span>`};
// 札（巻物・部品）：o={ch,t,c,d,so,nw,sel,sm,f,off,cls,title}
function fuda(o){return`<div class="fuda t${o.t|0}${o.sel?' sel':''}${o.sm?' sm':''}${o.off?' dim':''}${o.cls?' '+o.cls:''}"${o.f?f(o.f):''}>${o.c!=null?`<span class="c">${o.c}</span>`:''}${esc(o.ch)}${o.d?`<span class="d">${SHU.repeat(o.d)}</span>`:''}${o.so?`<span class="so">${o.so===true?'装':o.so}</span>`:''}${o.nw?'<span class="nw">新</span>':''}</div>`}
const fudaEmpty=(sm,fn,lab)=>`<div class="fuda empty${sm?' sm':''}"${fn?f(fn):''}>${lab||''}</div>`;
// 升目：n＝全部、a＝埋まっている、p＝入れたら増える分（越える分は×）、seal＝封（まだ使えない）
function masu(n,a,p=0,seal=0){let h='';const P=a+p;for(let i=0;i<n;i++)h+=`<i class="${i<a?'f':i<P?'p':''}"></i>`;for(let i=n;i<P;i++)h+='<i class="o"></i>';for(let i=0;i<seal;i++)h+='<i class="fu"></i>';return`<div class="masu">${h}</div>`}
const inkan=(lab,fn,off,x='')=>`<span class="inkan${off?' off':''}" data-stamp${fn?f(fn):''}>${lab}${x}</span>`;
const sumib=(lab,fn,off)=>`<span class="sumib${off?' off':''}" data-sumi${fn?f(fn):''}>${lab}</span>`;
const kofuda=(lab,fn,o={})=>`<span class="kofuda ${o.dark?'wood dark':o.wood?'wood':'shiraki'}${o.on?' on':''}${o.off?' off':''}"${fn?f(fn):''}${o.style?` style="${o.style}"`:''}>${lab}</span>`;
const kaku=(lab,o={})=>`<span class="kakuin"${o.style?` style="${o.style}"`:''}>${lab}</span>`;
// 手持ち／入用：rows=[[k,名前,手持ち,入用]]
function need(rows){return`<table class="need"><tr><th></th><th>手持ち／入用</th></tr>${rows.map(([k,n,h,q])=>`<tr><td>${mat(k)}${esc(n)}</td><td class="n"><span class="${h<q?'short':''}">${fmt(h)}</span> / ${fmt(q)}</td></tr>`).join('')}</table>`}
const fmt=n=>(+n).toLocaleString('ja-JP');
// 画面の骨組み：o={title,mark,say:[who,text],rank,money,back:[lab,fn]|null,foot,body,cls}
function screen(o){const hd=`<div class="hd">${o.title?`<div class="title" data-brush>${esc(o.title)}${o.mark?`<span class="rakkan">${esc(o.mark)}</span>`:''}</div>`:''}${o.say?`<div class="say"><span class="who">${esc(o.say[0])}</span><span class="ln">${o.say[1]}</span></div>`:'<div class="sp"></div>'}${o.rank!=null?`<div class="rank wood">位<b>${o.rank}</b></div>`:''}${o.money!=null?`<div class="money wood"><span class="koban"></span>${fmt(o.money)}</div>`:''}</div>`;
 const ft=`<div class="ft">${o.back!==null?`<span class="back wood"${f(()=>{const g=o.back?o.back[1]:UI.close;UI.back?UI.back(g):g()})}><span>←</span>${o.back?o.back[0]:'閉じる'}</span>`:''}<div class="sp"></div>${o.foot||''}</div>`;
 return render(`${hd}<div class="bd">${o.body||''}</div>${ft}`,o.cls)}
// ---- 武器の絵（墨の輪郭＋鋼の階調。★5の銘は火の色） ----
const DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="uSt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d666e"/><stop offset=".35" stop-color="#c9d0d6"/><stop offset=".55" stop-color="#f4f7f9"/><stop offset="1" stop-color="#9aa3ab"/></linearGradient>
<linearGradient id="uSt2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f5"/><stop offset=".5" stop-color="#9aa4ad"/><stop offset="1" stop-color="#4a535b"/></linearGradient>
<radialGradient id="uStR" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c3cbd2"/><stop offset="1" stop-color="#4b545c"/></radialGradient>
<linearGradient id="uFi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a1608"/><stop offset=".4" stop-color="#ff7a2a"/><stop offset=".6" stop-color="#ffe0a0"/><stop offset="1" stop-color="#c2380f"/></linearGradient>
<linearGradient id="uMo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3f6a"/><stop offset=".4" stop-color="#b9c3ff"/><stop offset=".6" stop-color="#ffffff"/><stop offset="1" stop-color="#6e74b8"/></linearGradient>
<linearGradient id="uGo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#d9a933"/><stop offset="1" stop-color="#7a560f"/></linearGradient>
<linearGradient id="uWd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5f36"/><stop offset="1" stop-color="#3e2614"/></linearGradient>
<radialGradient id="uCl" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#8b7a66"/><stop offset=".55" stop-color="#3b3027"/><stop offset="1" stop-color="#15100c"/></radialGradient>
<filter id="uGl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs></svg>`;
const K='#1c1814';
// 柄巻き（菱の目）
const ito=(x0,x1,y,h)=>{let s=`<rect x="${x0}" y="${y-h/2}" width="${x1-x0}" height="${h}" rx="1.5" fill="#1f1611" stroke="${K}" stroke-width="1.2"/>`;for(let x=x0+1.5;x<x1-3;x+=5)s+=`<path d="M${x} ${y}l2.5 ${-h/2+1.2}l2.5 ${h/2-1.2}l-2.5 ${h/2-1.2}z" fill="#d8c8a0"/>`;return s};
function blade(fill,x0,x1,w,tip){// 刃：峰は上、刃は下。tip＝切っ先の角度の出
 return`<path d="M${x0} ${50-w*.45}L${x1-tip} ${50-w*.5}L${x1} ${50-w*.05}L${x1-tip*.9} ${50+w*.42}L${x0} ${50+w*.55}Z" fill="${fill}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>
 <path d="M${x0+2} ${50+w*.18}q6 -2.5 12 0t12 0t12 0t12 0t12 0" transform="translate(0 0)" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" clip-path="none"/>
 <path d="M${x0} ${50-w*.15}L${x1-tip} ${50-w*.22}" stroke="${K}" stroke-opacity=".35" stroke-width=".8"/>`}
// クナイ：大きな輪、縄を巻いた短い柄、元が広く先へまっすぐ細る木の葉形の刃（真ん中に筋）
const KUNAI=F=>`<circle cx="13" cy="50" r="9" fill="none" stroke="${K}" stroke-width="4.6"/><circle cx="13" cy="50" r="9" fill="none" stroke="#b9c1c8" stroke-width="1.8"/>
 <path d="M21 46.6 L42 45 L42 55 L21 53.4 Z" fill="#2a1d14" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>${[0,1,2,3].map(i=>`<path d="M${24+i*4.6} 46.2 l2.6 7.6" stroke="#b8321f" stroke-width="2"/>`).join('')}
 <path d="M42 44.6 L56 37 L97 50 L56 63 L42 55.4 Z" fill="${F}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
 <path d="M44 50 L95 50" stroke="${K}" stroke-opacity=".5" stroke-width="1.3"/><path d="M45 47 L56 40.6 L92 49.2 L56 48.6 Z" fill="#fff" fill-opacity=".45"/>`;
const ART={
 hook:(F)=>`<g transform="rotate(-28 50 50)"><path d="M50 20 C38 12 44 4 30 -2" stroke="#8a5a2a" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="50" cy="20" r="5" fill="none" stroke="${K}" stroke-width="3"/>
  <path d="M50 25 V80 M50 62 C50 80 32 84 26 68 M50 62 C50 80 68 84 74 68" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M50 25 V80 M50 62 C50 80 32 84 26 68 M50 62 C50 80 68 84 74 68" stroke="#c9d1da" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M26 68 l-4 -7 M74 68 l4 -7 M50 80 l0 8" stroke="${K}" stroke-width="4" stroke-linecap="round"/></g>`,
 horoku:()=>`<g><path d="M54 22 C62 12 70 14 74 6" stroke="#6a4a2a" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="75" cy="5" r="5" fill="#ffb030"/><circle cx="75" cy="5" r="2.4" fill="#fff3c0"/>
  <rect x="42" y="18" width="16" height="10" rx="2" fill="#3a2a20" stroke="${K}" stroke-width="2"/><circle cx="50" cy="58" r="32" fill="#2a2220" stroke="${K}" stroke-width="3"/><path d="M30 46 A24 24 0 0 1 48 32" stroke="#6a5a50" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 62 Q50 72 78 62" stroke="#b8322a" stroke-width="4" fill="none"/></g>`,
 katana:(F)=>`<g transform="rotate(-38 50 50)">${ito(6,30,50,9)}<rect x="3" y="45.5" width="4" height="9" rx="1" fill="url(#uGo)" stroke="${K}"/>
  <rect x="30" y="41" width="4.5" height="18" rx="1" fill="url(#uGo)" stroke="${K}" stroke-width="1.2"/><rect x="34.5" y="46.5" width="4" height="7" fill="url(#uGo)" stroke="${K}" stroke-width=".8"/>${blade(F,38.5,97,8,9)}</g>`,
 kodachi:(F)=>`<g transform="rotate(-50 50 50) translate(6 -6) scale(.86)">${ito(8,26,50,8)}<rect x="26" y="43" width="4" height="14" rx="1" fill="url(#uGo)" stroke="${K}"/>${blade(F,30,92,7,8)}</g>
  <g transform="rotate(-130 50 50) translate(6 6) scale(.86)">${ito(8,26,50,8)}<rect x="26" y="43" width="4" height="14" rx="1" fill="url(#uGo)" stroke="${K}"/>${blade(F,30,92,7,8)}</g>`,
 kama:(F)=>`<path d="M58 62 q14 10 22 2 q6 -8 -4 -12" fill="none" stroke="${K}" stroke-width="2.6" stroke-dasharray="4 2.5"/><circle cx="74" cy="50" r="6" fill="url(#uStR)" stroke="${K}" stroke-width="1.4"/>
  <g transform="rotate(-48 50 50)"><rect x="8" y="46" width="52" height="8" rx="3" fill="url(#uWd)" stroke="${K}" stroke-width="1.4"/><rect x="12" y="45" width="3" height="10" fill="#c29a3a"/><rect x="50" y="45" width="3" height="10" fill="#c29a3a"/>
  <path d="M58 46 L64 44 Q92 40 96 64 Q84 50 64 54 L58 54Z" fill="${F}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/><path d="M66 48 Q86 46 92 58" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.1"/></g>`,
 nata:(F)=>`<g transform="rotate(-38 50 50)"><rect x="6" y="45" width="30" height="10" rx="3" fill="url(#uWd)" stroke="${K}" stroke-width="1.4"/><circle cx="14" cy="50" r="1.6" fill="#c29a3a"/><circle cx="26" cy="50" r="1.6" fill="#c29a3a"/>
  <path d="M36 43 L90 40 L96 46 L94 60 L36 57Z" fill="${F}" stroke="${K}" stroke-width="1.7" stroke-linejoin="round"/><path d="M38 54 L93 55.5" stroke="#fff" stroke-opacity=".75" stroke-width="1.3"/><path d="M38 45 L88 42.5" stroke="${K}" stroke-opacity=".4"/></g>`,
 kunai:(F)=>`<g transform="rotate(-42 50 50)">${KUNAI(F)}</g>`,
 shuri:(F)=>`<g transform="rotate(18 50 50)"><path d="M50 6 L58 42 L94 50 L58 58 L50 94 L42 58 L6 50 L42 42Z" fill="${F==='url(#uSt)'?'url(#uStR)':F}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M50 8 L50 92 M8 50 L92 50" stroke="#fff" stroke-opacity=".55" stroke-width="1.1"/><path d="M50 6 L58 42 L50 50Z M94 50 L58 58 L50 50Z M50 94 L42 58 L50 50Z M6 50 L42 42 L50 50Z" fill="${K}" fill-opacity=".22"/>
  <circle cx="50" cy="50" r="6" fill="#efe3c6" stroke="${K}" stroke-width="2"/></g>`,
 fuma:(F)=>`<g transform="rotate(10 50 50)">${[0,90,180,270].map(a=>`<path transform="rotate(${a} 50 50)" d="M50 44 Q58 22 47 2 Q70 18 62 46Z" fill="${F==='url(#uSt)'?'url(#uSt2)':F}" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/><path transform="rotate(${a} 50 50)" d="M52 40 Q58 24 50 8" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>`).join('')}
  <circle cx="50" cy="50" r="11" fill="#2a1d14" stroke="${K}" stroke-width="2"/><circle cx="50" cy="50" r="5" fill="#efe3c6" stroke="#c29a3a" stroke-width="2"/></g>`,
 senbon:(F)=>`${[-14,0,14].map(a=>`<g transform="rotate(${-40+a} 50 52)"><path d="M10 52 L94 52" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/><path d="M12 51.6 L92 51.6" stroke="#dfe5ea" stroke-width="1.4" stroke-linecap="round"/><rect x="8" y="49.5" width="9" height="5" rx="1" fill="#b8321f" stroke="${K}" stroke-width=".8"/></g>`).join('')}`,
 metsu:()=>`<circle cx="30" cy="30" r="12" fill="#bdb6aa" opacity=".75"/><circle cx="20" cy="44" r="9" fill="#d4cec2" opacity=".7"/><circle cx="40" cy="20" r="8" fill="#a8a194" opacity=".7"/>
  <ellipse cx="58" cy="60" rx="26" ry="30" fill="#f1ead8" stroke="${K}" stroke-width="2"/><path d="M40 46 l8 6 l-4 7 l9 4 l-3 8" fill="none" stroke="${K}" stroke-width="1.8"/><ellipse cx="50" cy="50" rx="8" ry="11" fill="#fff" opacity=".6"/>
  <path d="M54 34 q4 -6 10 -4" fill="none" stroke="#b8321f" stroke-width="2.4"/>`,
 bomb:(F)=>`<g transform="rotate(-42 50 50)">${KUNAI(F)}<g transform="rotate(8 30 52)"><path d="M22 53 H40 L41 88 Q31 85 21 89 Z" fill="#f3ead3" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/><path d="M25 57 H37 L37.6 83 Q31 81 24.4 84 Z" fill="none" stroke="#b8321f" stroke-width="1.2"/><text x="31" y="77" font-family="Daiji,serif" font-size="15" text-anchor="middle" fill="#b8321f">爆</text><path d="M22 53 H40" stroke="#b8321f" stroke-width="2.4"/></g></g>`,
 fuki:(F)=>`<g transform="rotate(-36 50 50)"><rect x="4" y="54" width="82" height="11" rx="3" fill="#b98a4a" stroke="${K}" stroke-width="2"/><path d="M7 57 H83" stroke="#f0d49a" stroke-width="2" stroke-linecap="round"/><path d="M30 54 V65 M58 54 V65" stroke="#6b4a2c" stroke-width="2.4"/><rect x="2" y="52" width="9" height="15" rx="2" fill="#2a1d14" stroke="${K}" stroke-width="1.4"/><rect x="79" y="52.5" width="7" height="14" rx="1.5" fill="#b8321f" stroke="${K}" stroke-width="1.4"/>
   <path d="M34 36 L84 36" stroke="${K}" stroke-width="4.6" stroke-linecap="round"/><path d="M36 35.6 L82 35.6" stroke="#dfe5ea" stroke-width="2" stroke-linecap="round"/><path d="M82 31.5 L97 36 L82 40.5Z" fill="${F}" stroke="${K}" stroke-width="1.4" stroke-linejoin="round"/><path d="M40 36 L20 25 Q25 36 20 47Z" fill="#b8321f" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/><path d="M36 36 L24 31 M36 36 L24 41" stroke="#f3ead3" stroke-width="1.6"/></g>`,
 smoke:()=>`<circle cx="70" cy="24" r="14" fill="#cfcbc2" opacity=".8"/><circle cx="82" cy="40" r="10" fill="#bdb8ae" opacity=".75"/><circle cx="56" cy="14" r="9" fill="#e2ded6" opacity=".8"/>
  <circle cx="44" cy="60" r="28" fill="url(#uCl)" stroke="${K}" stroke-width="2.2"/><path d="M22 52 Q44 40 66 52" fill="none" stroke="#9a9488" stroke-width="2"/><rect x="50" y="28" width="10" height="7" rx="2" fill="#6b4a2c" stroke="${K}" transform="rotate(30 55 31)"/><path d="M58 30 q6 -6 12 -6" fill="none" stroke="#9a9488" stroke-width="2.4"/>`,
 doku:(F)=>`${[-10,10].map(a=>`<g transform="rotate(${-40+a} 50 52)"><path d="M12 52 L90 52" stroke="${K}" stroke-width="3.2" stroke-linecap="round"/><path d="M14 51.6 L88 51.6" stroke="#dfe5ea" stroke-width="1.3" stroke-linecap="round"/><path d="M72 52 L90 52" stroke="#6fbf3a" stroke-width="2.2" stroke-linecap="round"/><rect x="8" y="49.5" width="9" height="5" rx="1" fill="#3a6a2a" stroke="${K}" stroke-width=".8"/></g>`).join('')}
  <path d="M80 70 q-8 10 0 16 q8 -6 0 -16z" fill="#7ad04a" stroke="${K}" stroke-width="1.4"/><circle cx="78" cy="80" r="1.6" fill="#fff" opacity=".8"/>`,
 yumi:()=>`<path d="M30 8 Q78 50 30 92" fill="none" stroke="${K}" stroke-width="6.5" stroke-linecap="round"/><path d="M30 8 Q78 50 30 92" fill="none" stroke="#7a4a22" stroke-width="3.6" stroke-linecap="round"/>
  ${[24,50,76].map(y=>`<rect x="${y===50?52:y<50?43:43}" y="${y-2}" width="5" height="4" fill="#1c1814" transform="rotate(${y<50?-38:y>50?38:0} ${y===50?54:45} ${y})"/>`).join('')}<path d="M30 9 L30 91" stroke="#efe3c6" stroke-width="1.3"/>
  <g transform="rotate(-8 50 50)"><path d="M14 50 L92 50" stroke="${K}" stroke-width="2.6"/><path d="M92 50 l-9 -4.5 l2 4.5 l-2 4.5z" fill="url(#uSt)" stroke="${K}" stroke-width="1.2"/><path d="M14 50 l8 -5 M14 50 l8 5 M19 50 l8 -5 M19 50 l8 5" stroke="#b8321f" stroke-width="2"/></g>`,
 kabura:()=>`<g transform="rotate(-34 50 50)"><path d="M6 50 L74 50" stroke="${K}" stroke-width="3"/><path d="M6 50 l9 -6 M6 50 l9 6 M12 50 l9 -6 M12 50 l9 6" stroke="#f3ead3" stroke-width="2.4"/>
  <ellipse cx="78" cy="50" rx="9" ry="7" fill="#c29a3a" stroke="${K}" stroke-width="1.8"/><circle cx="76" cy="47.5" r="1.8" fill="#1c1814"/><circle cx="81" cy="52" r="1.8" fill="#1c1814"/><path d="M87 50 L97 50 l-4 -4 M97 50 l-4 4" stroke="${K}" stroke-width="2.2" fill="none"/></g>
  <path d="M74 20 q8 -6 14 0 M70 14 q12 -10 22 0" fill="none" stroke="#c29a3a" stroke-width="2" stroke-linecap="round"/>`,
 ami:()=>`<path d="M14 30 Q50 8 86 30 L80 82 Q50 94 20 82Z" fill="#d9c39a" fill-opacity=".25" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/>
  ${[0,1,2,3,4].map(i=>`<path d="M${22+i*14} ${24-(i===2?6:i%4?3:0)} L${24+i*13} 86" stroke="${K}" stroke-width="1.4"/>`).join('')}${[0,1,2,3].map(i=>`<path d="M${17+i*1.5} ${38+i*13} Q50 ${30+i*16} ${83-i*1.5} ${38+i*13}" fill="none" stroke="${K}" stroke-width="1.4"/>`).join('')}
  ${[[20,82],[36,88],[50,90],[64,88],[80,82]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="url(#uStR)" stroke="${K}" stroke-width="1"/>`).join('')}`,
 maki:()=>[[32,40,0],[66,36,30],[48,70,60]].map(([x,y,r])=>`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 -17 L4 -2 L15 9 L0 4 L-15 9 L-4 -2Z" fill="url(#uSt2)" stroke="${K}" stroke-width="1.7" stroke-linejoin="round"/><path d="M0 -15 L0 3" stroke="#fff" stroke-opacity=".6"/></g>`).join('')
};
// 武器の絵：w＝種類、o={mei,s(★),cls}
function wIcon(w,o={}){const a=ART[w];if(!a)return`<svg viewBox="0 0 100 100" class="wic ${o.cls||''}"><text x="50" y="64" font-size="44" text-anchor="middle" font-family="Daiji,serif">？</text></svg>`;
 const F=o.mei?(w==='kunai'?'url(#uMo)':'url(#uFi)'):'url(#uSt)',c=o.mei?(w==='kunai'?'#4a55a8':'#c2380f'):'#1c1814';
 const bg=o.bg?`<path d="M10 84 Q44 52 90 14" stroke="${c}" stroke-opacity=".13" stroke-width="22" stroke-linecap="round" fill="none"/><path d="M20 90 Q60 60 96 30" stroke="${c}" stroke-opacity=".08" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="86" cy="12" r="2.4" fill="${c}" fill-opacity=".2"/><circle cx="93" cy="24" r="1.5" fill="${c}" fill-opacity=".2"/>`:'';
 return`<svg viewBox="0 0 100 100" class="wic ${o.cls||''}">${bg}<g${o.mei?' filter="url(#uGl)"':''}>${a(F)}</g></svg>`}
// ---- お知らせ（伝書に朱の「会得」）：o={head,title,icon,from,to,masu:[n,a,p,seal],note,seal,btn,fn}
function notice(o){return render(`<div class="ntc"><div class="makimono"><div class="jiku l"></div><div class="jiku r"></div><div class="body">
 <div class="nh">${esc(o.head||'修行の成果')}</div><div class="nt">${esc(o.title)}</div>
 <div class="nv">${o.icon?`<div class="maru big">${o.icon}</div>`:''}${o.from!=null?`<div class="nn"><span class="o">${o.from}</span><span class="arw">▶</span><span class="up">${o.to}</span></div>`:''}${o.text?`<div class="nx">${o.text}</div>`:''}</div>
 ${o.masu?`<div class="nm">${masu(...o.masu)}</div>`:''}${o.note?`<div class="nno">${o.note}</div>`:''}
 <div class="nb">${sumib(o.btn||'承知',o.fn||UI.close)}</div></div><div class="hanin">${esc(o.seal||'会得')}</div></div></div>`,'ntcS')}
// 気づかれた方角の弧。L＝[{a:向き（上が0、時計回り）,k:0怪しみ/1細い赤/2見つかった,s:満ち具合,o:濃さ,t:見つかってからの残り,h:'上'|'下'|''}]
let siG=null;
function sight(L){const box=$('sight');if(!box)return;if(!siG){const A=(r,d)=>{const q=d*Math.PI/180;return `M${(-Math.sin(q)*r).toFixed(1)} ${(-Math.cos(q)*r).toFixed(1)}A${r} ${r} 0 0 1 ${(Math.sin(q)*r).toFixed(1)} ${(-Math.cos(q)*r).toFixed(1)}`};
 box.innerHTML='<svg viewBox="-150 -150 300 300" aria-hidden="true">'+Array(6).fill(`<g style="display:none"><path d="${A(124,17)}" fill="none" stroke="#140f0a" stroke-opacity=".62" stroke-width="13" stroke-linecap="round"/><path d="${A(124,16)}" pathLength="100" fill="none" stroke-width="7"/><path d="M-13 -134L0 -152L13 -134Q0 -139 -13 -134Z" stroke="#140f0a" stroke-width="2"/><g><rect x="-13" y="-13" width="26" height="26" rx="4" fill="#c3281c" stroke="#fff2d6" stroke-width="1.5"/><text text-anchor="middle" y="6.5" font-size="18" font-weight="900" fill="#fff2d6"></text></g></g>`).join('')+'</svg>';siG=[...box.querySelectorAll('svg>g')].map(g=>({g,bg:g.children[0],fg:g.children[1],tip:g.children[2],st:g.children[3],r:g.children[3].firstChild,tx:g.children[3].lastChild}))}
 let n=0;const used=[];for(const q of L){if(n>=siG.length)break;if(used.some(a=>Math.abs(Math.atan2(Math.sin(a-q.a),Math.cos(a-q.a)))<.42))continue;used.push(q.a);const e=siG[n++],deg=q.a*180/Math.PI,red=q.k>0,pop=q.k===2?1+Math.max(0,q.t-2.75)*1.6:1;
  e.g.style.display='';e.g.setAttribute('transform',`rotate(${deg.toFixed(1)}) scale(${pop.toFixed(3)})`);e.g.setAttribute('opacity',q.o.toFixed(2));e.bg.setAttribute('stroke-width',q.k===2?17:q.k?8:13);
  e.fg.setAttribute('stroke',red?'#ff3a22':q.s>.7?'#ff9a2a':'#ffd84a');e.fg.setAttribute('stroke-width',q.k===2?11:q.k?4:7);const s=red?100:Math.max(4,q.s*100);e.fg.setAttribute('stroke-dasharray',`0 ${((100-s)/2).toFixed(1)} ${s.toFixed(1)} 200`);
  e.tip.style.display=q.k===1?'none':'';e.tip.setAttribute('fill',q.k===2?'#ff3a22':'#ffd84a');const ch=q.k===2&&q.t>1.2?'見':q.h;e.st.style.display=ch?'':'none';if(ch){e.st.setAttribute('transform',`translate(0 -98) rotate(${(-deg).toFixed(1)}) scale(${ch==='見'?1:.72})`);e.r.setAttribute('fill',ch==='見'?'#c3281c':'#2a2118');if(e.tx.textContent!==ch)e.tx.textContent=ch}}
 for(;n<siG.length;n++)siG[n].g.style.display='none'}
const UI={esc,f,render,sight,screen,paint,fit,bind,shu,mat,fuda,fudaEmpty,masu,inkan,sumib,kofuda,kaku,need,fmt,wIcon,notice,MATI,close:()=>{},tap:null};
window.UI=UI;
function init(){if(!$('uDefs')){const d=document.createElement('div');d.id='uDefs';d.innerHTML=DEFS;document.body.appendChild(d)}bind()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
