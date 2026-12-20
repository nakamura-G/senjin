"""2D character design sheets (front view SVG drawn by code).
Writes docs/design/characters.html: the final designs at about 5 heads, then every variant at 4 heads.
Open it on the phone at https://nakamura-g.github.io/senjin/docs/design/characters.html after pushing.
Run: python3 tools/design/make_sheet.py   (edit variants.py to add or change designs; gen2.py draws them)"""
import os, sys, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gen2; from variants import V
ROOT = os.path.dirname(os.path.dirname(HERE)); OUT = os.path.join(ROOT, 'docs', 'design', 'characters.html')
NAMES = {'kuno': 'くノ一', 'iga': '伊賀流', 'koga': '甲賀流', 'taka': '鷹匠'}
def card(svg, title, note=''):
    return f'<figure>{svg}<figcaption><b>{title}</b><span>{note}</span></figcaption></figure>'
FINAL = dict(heads=5.3, neck=.2, torso=1.35, hip=.55, sh=.74, aw=.17, arm=1.75, w0=.27, w1=.18, fist=.78, lw=2.6)
BASE = dict(gen2.PROP)
gen2.PROP = FINAL
final = ''.join(card(gen2.draw(V[k][0], 'f' + k), f"{NAMES[k]}（{V[k][0]['label'].split('・')[-1]}）", '決定稿') for k in ('kuno', 'iga', 'koga', 'taka'))
gen2.PROP = BASE
sections = ''
for k, vs in V.items():
    sections += f'<h2>{NAMES[k]}の案</h2><div class="row">' + ''.join(card(gen2.draw(v, k + str(i)), v['label'], v.get('note', '')) for i, v in enumerate(vs)) + '</div>'
html = f'''<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>閃迅 キャラデザ</title><style>
body{{margin:0;background:#f4efe6;color:#241c2c;font:15px/1.5 "Hiragino Sans",sans-serif;padding:16px}}
h1{{font-size:26px;margin:4px 0 4px}}h2{{font-size:20px;margin:28px 0 8px}}p.lead{{margin:0 0 12px;color:#5b5262}}
.row{{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}}
figure{{margin:0;background:#fffaf2;border-radius:12px;padding:8px}}figcaption{{display:grid;gap:2px;text-align:center}}figcaption span{{font-size:12px;color:#5b5262}}
</style></head><body><h1>閃迅 キャラデザ</h1><p class="lead">コードで描いた正面図。決定稿は約5頭身、案は4頭身。</p>
<h2>決定稿</h2><div class="row">{final}</div>{sections}</body></html>'''
html = re.sub(r'(\d+\.\d)\d+', r'\1', html)
os.makedirs(os.path.dirname(OUT), exist_ok=True); open(OUT, 'w').write(html); print('wrote', OUT, len(html))
