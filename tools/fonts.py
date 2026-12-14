"""同梱フォント（fonts/*.woff2）を、ゲームで使う字だけに絞って作り直す。
  python3 tools/fonts.py          … 足りない字があれば作り直す（なければ何もしない）
  python3 tools/fonts.py --check  … 足りない字を表示するだけ
元のフォント（Google Fonts、SIL OFL）は tools/.fontsrc/ に置く（なければ raw.githubusercontent.com から取る）。
必要：pip install fonttools brotli"""
import os, re, sys, glob, subprocess, urllib.request
from _common import ROOT
SRC = os.path.join(ROOT, 'tools', '.fontsrc'); OUT = os.path.join(ROOT, 'fonts')
FONTS = {  # 出す名前: (Google Fonts の場所, ファイル名)
    'KaiseiTokumin-ExtraBold': ('kaiseitokumin', 'KaiseiTokumin-ExtraBold.ttf'),
    'ShipporiMincho-Bold': ('shipporimincho', 'ShipporiMincho-Bold.ttf'),
    'YujiSyuku-Regular': ('yujisyuku', 'YujiSyuku-Regular.ttf'),
    'ZenKakuGothicNew-Medium': ('zenkakugothicnew', 'ZenKakuGothicNew-Medium.ttf'),
    'ZenKakuGothicNew-Bold': ('zenkakugothicnew', 'ZenKakuGothicNew-Bold.ttf')}
BASE = ''.join(chr(c) for c in range(0x20, 0x7f)) + ''.join(chr(c) for c in range(0x3041, 0x3097)) + ''.join(chr(c) for c in range(0x30a1, 0x30fb)) \
    + 'ー・「」『』（）、。！？…―〜＋−×÷＝％：；／　〇一二三四五六七八九十百千万▲▼▶◀←→↑↓●○◆◇■□★☆々〆ヶ'

def game_chars():
    s = set(BASE)
    for f in ['index.html', 'ui.js', 'sato.js', 'kuni.js', 'foes.js', 'yashiki.js', 'sora.js', 'chars.js', 'gfx.js'] + glob.glob(os.path.join(ROOT, 'art', '*.js')):
        p = f if os.path.isabs(f) else os.path.join(ROOT, f)
        if os.path.exists(p): s |= set(open(p, encoding='utf-8').read())
    return ''.join(sorted(c for c in s if ord(c) >= 0x20 and not 0xd800 <= ord(c) <= 0xdfff))

def have(name):
    from fontTools.ttLib import TTFont
    p = os.path.join(OUT, name + '.woff2')
    if not os.path.exists(p): return set()
    return set(chr(c) for c in TTFont(p).getBestCmap())

def main():
    chars = game_chars(); cjk = set(c for c in chars if ord(c) > 0x2000)
    def src_has(n):  # 元のフォントにない字（≈ など）は数えない
        from fontTools.ttLib import TTFont
        p = os.path.join(SRC, FONTS[n][1])
        return set(chr(c) for c in TTFont(p).getBestCmap()) if os.path.exists(p) else cjk
    miss = {n: sorted((cjk & src_has(n)) - have(n)) for n in FONTS}
    for n, m in miss.items():
        if m: print(f'{n}: 足りない字 {len(m)}：', ''.join(m[:80]))
    if '--check' in sys.argv: return
    if not any(miss.values()): print('足りない字はない'); return
    os.makedirs(SRC, exist_ok=True)
    txt = os.path.join(SRC, 'chars.txt'); open(txt, 'w', encoding='utf-8').write(chars)
    for n, (fam, fn) in FONTS.items():
        src = os.path.join(SRC, fn)
        if not os.path.exists(src):
            print('取得', fn); urllib.request.urlretrieve(f'https://raw.githubusercontent.com/google/fonts/main/ofl/{fam}/{fn}', src)
        subprocess.run(['pyftsubset', src, f'--text-file={txt}', '--flavor=woff2', '--layout-features=*', f'--output-file={os.path.join(OUT, n + ".woff2")}'], check=True)
        print('作った', n, os.path.getsize(os.path.join(OUT, n + '.woff2')) // 1024, 'KB')

main()
