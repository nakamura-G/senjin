"""版を上げる：python3 tools/bump.py 1.24
index.html の「Ver x.y」、sw.js の VERSION、読み込むファイルの ?v=NN を、いつも同じ番号にそろえる（ずれると新しい画面と古い部品が混ざる）。"""
import os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def bump(root, ver, n=None):
    p = os.path.join(root, 'sw.js'); s = open(p).read(); n = n or int(re.search(r"senjin-v(\d+)", s).group(1)) + 1
    open(p, 'w').write(re.sub(r"senjin-v\d+", f'senjin-v{n}', s, count=1))
    p = os.path.join(root, 'index.html'); s = open(p).read(); s = re.sub(r'(<p id="ver">)Ver [^<]+<', rf'\g<1>Ver {ver}<', s); s = re.sub(r'(<script src="[^"?]+\.js)(\?v=\d+)?"', rf'\1?v={n}"', s); open(p, 'w').write(s); return n
if __name__ == '__main__': print('Ver', sys.argv[1], 'senjin-v%d' % bump(R, sys.argv[1]))
