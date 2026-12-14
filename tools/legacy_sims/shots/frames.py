"""Contact sheet of named frames: python3 frames.py OUT name1 name2 ... (reads assets/manifest.js and assets/more.js)"""
import json, re, sys, os
from PIL import Image, ImageDraw
ROOT = os.environ.get('DUCK_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
def load(p, pat):
    s = open(os.path.join(ROOT, p)).read()
    m = re.search(pat, s, re.S)
    return json.loads(m.group(1))
A = load('assets/manifest.js', r'window\.DDD_ASSETS = (\{.*\});')
try:
    M = load('assets/more.js', r'\(window\.DDD_ASSETS, (\{.*\})\);')
    A['images'].update(M['images']); A['frames'].update(M['frames'])
except Exception as e:
    print('no more.js', e)
out, names = sys.argv[1], sys.argv[2:]
sheets = {}
tiles = []
for n in names:
    if n not in A['frames']:
        print('missing', n); continue
    im, x, y, w, h, ax, ay = A['frames'][n]
    if im not in sheets:
        sheets[im] = Image.open(os.path.join(ROOT, A['images'][im])).convert('RGBA')
    tiles.append((n, sheets[im].crop((x, y, x + w, y + h)), ax, ay))
pad, W = 16, 1800
rows, cur, rw, rh = [], [], 0, 0
for t in tiles:
    w, h = t[1].size
    if rw + w + pad > W and cur:
        rows.append((cur, rh)); cur, rw, rh = [], 0, 0
    cur.append(t); rw += w + pad; rh = max(rh, h + 24)
if cur: rows.append((cur, rh))
H = sum(r[1] + pad for r in rows) + pad
img = Image.new('RGBA', (W, H), (90, 150, 200, 255))
d = ImageDraw.Draw(img)
y = pad
for cur, rh in rows:
    x = pad
    for n, t, ax, ay in cur:
        img.alpha_composite(t, (x, y))
        d.text((x, y + t.size[1] + 2), n, fill=(0, 0, 0))
        d.ellipse([x + ax - 3, y + ay - 3, x + ax + 3, y + ay + 3], outline=(255, 0, 0))
        x += t.size[0] + pad
    y += rh + pad
img.save(out)
print(out, img.size)
