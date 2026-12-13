#!/usr/bin/env python3
"""Duck Dunk Diving - the art kit.

This is tools/make_art.py from the session that made the original game, rebuilt line by line from that session's
transcript. Drawn again, its backgrounds (sky, sea, city, wall, dojo, rooftops), every duck, every outfit and all
the bike, junk and pickup pieces come out pixel for pixel like the PNGs in assets/.

Some of it was never in the transcript, and is missing here: the sun, the clouds, the NO FLYING sign, the ring and
splash drawings, the egg buttons, the title, the panels, the kid, Robo-Duck, the story props and the comic
backgrounds. Those functions only raise NotImplementedError, so this file cannot rebuild the original sheets.
It does not have to: the original PNGs and assets/manifest.js are kept exactly as they were.

What it is for: tools/more_art.py imports it and draws new things in the same style (thick black outlines, flat
colours, wobbly hand-drawn lines, no anti-aliasing) into sheets of their own.
"""
import contextlib
import json
import math
import os
import random
import zlib

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('ART_OUT') or os.path.join(ROOT, 'assets')    # ART_OUT: draw somewhere else, e.g. to compare
os.makedirs(OUT, exist_ok=True)

INK = (26, 20, 32, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)
NEAREST = Image.Resampling.NEAREST


# ------------------------------------------------------------------ colours
def rgba(c):
    return tuple(c) if len(c) == 4 else (c[0], c[1], c[2], 255)


def mix(c, d, t):
    return tuple(int(round(c[i] + (d[i] - c[i]) * t)) for i in range(3)) + (255,)


def light(c, t=0.3):
    return mix(c, (255, 255, 255), t)


def dark(c, t=0.2):
    return mix(c, (0, 0, 0), t)


def canvas(w, h):
    img = Image.new('RGBA', (int(w), int(h)), CLEAR)
    return img, ImageDraw.Draw(img)


# ------------------------------------------------------------------ geometry
def ellipse_pts(cx, cy, rx, ry, n=None):
    if n is None:
        n = max(18, int((rx + ry) * 0.6))
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def circle(cx, cy, r, n=None):
    return ellipse_pts(cx, cy, r, r, n)


def arc(cx, cy, rx, ry, a0, a1, n=None):
    if n is None:
        n = max(4, int(abs(a1 - a0) / 10))
    out = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        out.append((cx + rx * math.cos(a), cy + ry * math.sin(a)))
    return out


def rrect(x0, y0, x1, y1, r, n=6):
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def xform(pts, ox=0.0, oy=0.0, sx=1.0, sy=1.0, rot=0.0, px=0.0, py=0.0):
    """Scale + rotate (degrees, clockwise on screen) around pivot, then move."""
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    out = []
    for x, y in pts:
        x, y = (x - px) * sx, (y - py) * sy
        out.append((px + x * c - y * s + ox, py + x * s + y * c + oy))
    return out


def move(pts, dx, dy):
    return [(x + dx, y + dy) for x, y in pts]


# ------------------------------------------------------------------ wobble
_seed = [17]


def nseed():
    _seed[0] += 1
    return _seed[0]


@contextlib.contextmanager
def own_seed(name):
    """Every new drawing goes in here: it gets its wobble from its name, and all the others stay exactly as they are."""
    keep, _seed[0] = _seed[0], zlib.crc32(name.encode()) % 1000000
    yield
    _seed[0] = keep


def resample(pts, closed, step):
    P = list(pts) + ([pts[0]] if closed else [])
    lens, total = [], 0.0
    for i in range(len(P) - 1):
        L = math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])
        lens.append(L)
        total += L
    if total < 1e-6:
        return [tuple(p) for p in pts], 0.0
    n = max(3 if closed else 1, int(round(total / step)))
    count = n if closed else n + 1
    out, si, acc = [], 0, 0.0
    for k in range(count):
        t = total * k / n
        while si < len(lens) - 1 and acc + lens[si] < t:
            acc += lens[si]
            si += 1
        L = lens[si]
        u = 0.0 if L < 1e-9 else min(1.0, max(0.0, (t - acc) / L))
        a, b = P[si], P[si + 1]
        out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
    return out, total


def wobble(pts, closed=True, amp=2.0, step=6.0, seed=None):
    """Hand-drawn wobble: push the path along its normal by smooth noise."""
    if amp <= 0:
        return [tuple(p) for p in pts]
    if seed is None:
        seed = nseed()
    R = random.Random(seed)
    rs, total = resample(pts, closed, step)
    n = len(rs)
    if n < 3:
        return rs
    comps = []
    for k in range(3):
        lam = R.uniform(50, 130) / (k + 1)
        cyc = total / lam
        if closed:
            cyc = max(1, round(cyc))
        comps.append((cyc, R.uniform(0, 2 * math.pi), 1.0 / (k + 1)))
    norm = sum(c[2] for c in comps)
    out = []
    for i in range(n):
        if closed:
            a, b = rs[(i - 1) % n], rs[(i + 1) % n]
            s = i / n
        else:
            a, b = rs[max(0, i - 1)], rs[min(n - 1, i + 1)]
            s = i / max(1, n - 1)
        tx, ty = b[0] - a[0], b[1] - a[1]
        L = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / L, tx / L
        off = amp * sum(w * math.sin(2 * math.pi * c * s + ph) for c, ph, w in comps) / norm
        out.append((rs[i][0] + nx * off, rs[i][1] + ny * off))
    return out


# ------------------------------------------------------------------ painting
def fillpoly(d, pts, color):
    if len(pts) >= 3:
        d.polygon([(round(x), round(y)) for x, y in pts], fill=rgba(color))


def brush(d, pts, w, color=INK, closed=False):
    """MS Paint round brush: stamp hard-edged discs along the path."""
    if not pts:
        return
    color = rgba(color)
    r = max(0.5, w / 2.0)
    P = list(pts) + ([pts[0]] if closed else [])
    step = max(0.7, w / 5.0)
    for i in range(len(P) - 1):
        x0, y0 = P[i]
        x1, y1 = P[i + 1]
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / step))
        for k in range(n):
            t = k / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            d.ellipse([x - r, y - r, x + r, y + r], fill=color)
    x, y = P[-1]
    d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def shape(d, pts, fill, w=7, amp=2.0, step=6.0, outline=INK, seed=None):
    q = wobble(pts, True, amp, step, seed) if amp > 0 else list(pts)
    if fill is not None:
        fillpoly(d, q, fill)
    if w > 0:
        brush(d, q, w, outline, closed=True)
    return q


def stroke(d, pts, w, color=INK, amp=1.2, step=5.0, seed=None):
    q = wobble(pts, False, amp, step, seed) if amp > 0 and len(pts) > 1 else list(pts)
    brush(d, q, w, color, closed=False)
    return q


def union(d, polys, fill, w=7, outline=INK, amp=2.0, step=6.0):
    """Fill several overlapping shapes as one blob with a single outer outline."""
    qs = [wobble(p, True, amp, step) if amp > 0 else list(p) for p in polys]
    for q in qs:
        fillpoly(d, q, outline)
        brush(d, q, w * 2, outline, True)
    for q in qs:
        fillpoly(d, q, fill)
    return qs


def paste_rot(img, part, cx, cy, deg):
    """Paste a separately drawn piece rotated (degrees, counter-clockwise on screen), centred on (cx, cy)."""
    r = part.rotate(deg, resample=NEAREST, expand=True)
    img.alpha_composite(r, (int(cx - r.width / 2), int(cy - r.height / 2)))


def outlined_stroke(d, pts, w_in, color, w_out=None, amp=1.0):
    if w_out is None:
        w_out = w_in + 8
    q = wobble(pts, False, amp, 5.0) if amp > 0 else list(pts)
    brush(d, q, w_out, INK)
    brush(d, q, w_in, color)
    return q


# ------------------------------------------------------------------ font
def build_glyphs():
    G = {}
    G['A'] = (4.2, [[(0, 6), (2.1, 0), (4.2, 6)], [(0.9, 3.9), (3.3, 3.9)]])
    G['B'] = (4.0, [[(0, 6), (0, 0)],
                    [(0, 0), (2.2, 0)] + arc(2.2, 1.45, 1.55, 1.45, -90, 90)[1:] + [(0, 2.9)],
                    [(0, 2.9), (2.4, 2.9)] + arc(2.45, 4.45, 1.6, 1.55, -90, 90)[1:] + [(0, 6)]])
    G['C'] = (4.2, [arc(2.3, 3, 2.3, 3, -40, -320)])
    G['D'] = (4.0, [[(0, 0), (0, 6)], [(0, 0), (1.6, 0)] + arc(1.6, 3, 2.4, 3, -90, 90)[1:] + [(0, 6)]])
    G['E'] = (3.7, [[(3.7, 0), (0, 0), (0, 6), (3.7, 6)], [(0, 3), (2.9, 3)]])
    G['F'] = (3.7, [[(3.7, 0), (0, 0), (0, 6)], [(0, 3), (2.9, 3)]])
    G['G'] = (4.4, [arc(2.3, 3, 2.3, 3, -40, -330) + [(4.3, 3.3), (2.5, 3.3)]])
    G['H'] = (4.0, [[(0, 0), (0, 6)], [(4, 0), (4, 6)], [(0, 3), (4, 3)]])
    G['I'] = (2.0, [[(0, 0), (2, 0)], [(1, 0), (1, 6)], [(0, 6), (2, 6)]])
    G['J'] = (4.0, [[(1.2, 0), (4, 0)], [(3.2, 0), (3.2, 4.2)] + arc(1.7, 4.2, 1.5, 1.8, 0, 180)[1:]])
    G['K'] = (4.0, [[(0, 0), (0, 6)], [(3.9, 0), (0, 3.8)], [(1.3, 2.7), (4, 6)]])
    G['L'] = (3.6, [[(0, 0), (0, 6), (3.6, 6)]])
    G['M'] = (5.0, [[(0, 6), (0, 0), (2.5, 3.6), (5, 0), (5, 6)]])
    G['N'] = (4.0, [[(0, 6), (0, 0), (4, 6), (4, 0)]])
    G['O'] = (4.6, [arc(2.3, 3, 2.3, 3, 0, 360)])
    G['P'] = (3.9, [[(0, 6), (0, 0), (2.3, 0)] + arc(2.3, 1.6, 1.6, 1.6, -90, 90)[1:] + [(0, 3.2)]])
    G['Q'] = (4.7, [arc(2.3, 3, 2.3, 3, 0, 360), [(2.9, 4.3), (4.7, 6.3)]])
    G['R'] = (4.0, [[(0, 6), (0, 0), (2.3, 0)] + arc(2.3, 1.6, 1.6, 1.6, -90, 90)[1:] + [(0, 3.2)],
                    [(1.9, 3.2), (4, 6)]])
    G['S'] = (4.0, [arc(2, 1.5, 1.9, 1.5, -15, -270) + arc(2, 4.5, 2.0, 1.5, -90, 165)[1:]])
    G['T'] = (4.0, [[(0, 0), (4, 0)], [(2, 0), (2, 6)]])
    G['U'] = (4.0, [[(0, 0), (0, 4)] + arc(2, 4, 2, 2, 180, 0)[1:] + [(4, 0)]])
    G['V'] = (4.2, [[(0, 0), (2.1, 6), (4.2, 0)]])
    G['W'] = (5.2, [[(0, 0), (1.3, 6), (2.6, 2.2), (3.9, 6), (5.2, 0)]])
    G['X'] = (4.0, [[(0, 0), (4, 6)], [(4, 0), (0, 6)]])
    G['Y'] = (4.0, [[(0, 0), (2, 3), (4, 0)], [(2, 3), (2, 6)]])
    G['Z'] = (4.0, [[(0, 0), (4, 0), (0, 6), (4, 6)]])
    G['0'] = (4.0, [arc(2, 3, 2, 3, 0, 360)])
    G['1'] = (3.2, [[(0.4, 1.3), (1.8, 0), (1.8, 6)], [(0.4, 6), (3.2, 6)]])
    G['2'] = (4.0, [arc(2, 1.9, 1.9, 1.9, -165, 10) + [(0, 6), (4, 6)]])
    G['3'] = (3.9, [arc(1.9, 1.5, 1.9, 1.5, -160, 90) + arc(1.9, 4.5, 2.0, 1.5, -90, 160)[1:]])
    G['4'] = (4.2, [[(3, 6), (3, 0), (0, 4.1), (4.2, 4.1)]])
    G['5'] = (3.9, [[(3.8, 0), (0.5, 0), (0.3, 2.7)] + arc(1.9, 4.1, 2.0, 1.9, -125, 150)])
    G['6'] = (3.9, [[(3.5, 0.3), (2.3, 0.3), (1.1, 1.2), (0.3, 2.9)] + arc(2, 4.1, 1.9, 1.9, 180, 540)])
    G['7'] = (4.0, [[(0, 0), (4, 0), (1.5, 6)]])
    G['8'] = (4.0, [arc(2, 1.5, 1.7, 1.5, 0, 360), arc(2, 4.5, 2, 1.5, 0, 360)])
    G['9'] = (3.9, [arc(2, 1.9, 1.9, 1.9, 0, 360), [(3.9, 1.9), (3.8, 3.7), (3.0, 5.2), (1.9, 5.9), (0.5, 5.8)]])
    G['!'] = (1.0, [[(0.5, 0), (0.5, 4)], [(0.5, 5.6), (0.5, 5.9)]])
    G['?'] = (3.8, [arc(1.9, 1.6, 1.9, 1.6, -165, 60) + [(1.9, 4.0)], [(1.9, 5.6), (1.9, 5.9)]])
    G['.'] = (0.8, [[(0.4, 5.6), (0.4, 5.9)]])
    G[','] = (0.8, [[(0.6, 5.4), (0.1, 7.0)]])
    G[':'] = (0.8, [[(0.4, 1.8), (0.4, 2.1)], [(0.4, 5.6), (0.4, 5.9)]])
    G["'"] = (0.8, [[(0.5, 0), (0.4, 1.6)]])
    G['-'] = (2.4, [[(0, 3.1), (2.4, 3.1)]])
    G['+'] = (3.0, [[(0, 3), (3, 3)], [(1.5, 1.5), (1.5, 4.5)]])
    G['x'] = (2.8, [[(0, 2), (2.8, 5.6)], [(2.8, 2), (0, 5.6)]])
    G['/'] = (2.6, [[(0, 6), (2.6, 0)]])
    G['>'] = (2.8, [[(0, 1), (2.8, 3), (0, 5)]])
    G['<'] = (2.8, [[(2.8, 1), (0, 3), (2.8, 5)]])
    G['('] = (1.4, [arc(2.7, 3, 2.6, 3.4, 235, 125)])
    G[')'] = (1.4, [arc(-1.3, 3, 2.6, 3.4, -55, 55)])
    G['%'] = (3.4, [[(0, 6), (3.4, 0)], arc(0.7, 1, 0.6, 0.8, 0, 360), arc(2.7, 5, 0.6, 0.8, 0, 360)])
    return G


GL = build_glyphs()


def text_metrics(cap):
    u = cap / 6.0
    fw = max(2, int(round(0.95 * u)))
    ow = max(2, int(round(0.42 * u)))
    return u, fw, ow, fw + 2 * ow


def text_width(text, cap, gap=None):
    u, fw, ow, tw = text_metrics(cap)
    if gap is None:
        gap = tw * 0.85 + 0.2 * u
    w = 0.0
    for ch in text:
        if ch == ' ':
            w += 2.2 * u
            continue
        g = GL.get(ch)
        if g:
            w += g[0] * u + gap
    return w - gap


def draw_text(d, text, cx, cy, cap, fill, align='center', seed=3, rot=0.0, base=0.0, gap=None, wob=0.07):
    """Draws chunky outlined letters. All outlines first, then all fills,
    so neighbouring letters merge into one sticker-like silhouette."""
    u, fw, ow, tw = text_metrics(cap)
    if gap is None:
        gap = tw * 0.85 + 0.2 * u
    total = text_width(text, cap, gap)
    x = cx - total / 2 if align == 'center' else (cx if align == 'left' else cx - total)
    top = cy - cap / 2
    R = random.Random(seed)
    placed = []
    for ch in text:
        if ch == ' ':
            x += 2.2 * u
            continue
        g = GL.get(ch)
        if not g:
            continue
        gw, strokes = g
        ang = R.uniform(-rot, rot)
        dy = R.uniform(-base, base)
        pcx, pcy = x + gw * u / 2, top + cap / 2
        sts = []
        for st in strokes:
            pts = [(x + px * u, top + py * u + dy) for px, py in st]
            if ang:
                pts = xform(pts, rot=ang, px=pcx, py=pcy)
            if len(pts) >= 2 and wob > 0:
                pts = wobble(pts, False, wob * u, max(2.0, 0.45 * u), R.randint(1, 10 ** 6))
            sts.append(pts)
        placed.append(sts)
        x += gw * u + gap
    for sts in placed:
        for pts in sts:
            brush(d, pts, tw, INK)
    for sts in placed:
        for pts in sts:
            brush(d, pts, fw, fill)
    return total


def make_font(cap):
    """Bitmap font atlas: white letters with black outline (tinted at runtime)."""
    u, fw, ow, tw = text_metrics(cap)
    off = int(math.ceil(2 + tw / 2))
    cells = []
    for ch in GL:
        gw = GL[ch][0]
        cw = int(math.ceil(gw * u + 2 * off))
        chh = int(math.ceil(cap * 1.25 + 2 * off))
        img, d = canvas(cw, chh)
        draw_text(d, ch, off + gw * u / 2, off + cap / 2, cap, WHITE, seed=ord(ch) * 7, wob=0.05)
        cells.append((ch, img, gw * u))
    W = 1024
    x = y = rowh = 0
    pos = {}
    for ch, img, core in cells:
        if x + img.width > W:
            x = 0
            y += rowh + 2
            rowh = 0
        pos[ch] = (x, y)
        x += img.width + 2
        rowh = max(rowh, img.height)
    H = y + rowh
    atlas = Image.new('RGBA', (W, H), CLEAR)
    gap = tw + 0.15 * u
    glyphs = {}
    for ch, img, core in cells:
        px, py = pos[ch]
        atlas.paste(img, (px, py), img)
        glyphs[ch] = [px, py, img.width, img.height, round(core + gap, 2)]
    info = dict(cap=cap, off=off, gap=round(gap, 2), space=round(2.2 * u + gap, 2), glyphs=glyphs)
    return atlas, info


# ------------------------------------------------------------------ png out
def save_png(img, name):
    arr = np.array(img.convert('RGBA'))
    a = arr[..., 3]
    arr[a < 128] = 0
    arr[..., 3] = np.where(a >= 128, 255, 0).astype(np.uint8)
    h, w = arr.shape[:2]
    flat = arr.reshape(-1, 4).astype(np.uint32)
    packed = (flat[:, 0] << 24) | (flat[:, 1] << 16) | (flat[:, 2] << 8) | flat[:, 3]
    uniq, inv = np.unique(packed, return_inverse=True)
    path = os.path.join(OUT, name)
    if len(uniq) <= 256:
        pal_img = Image.fromarray(inv.reshape(h, w).astype(np.uint8), 'P')
        pal, alpha = [], []
        for v in uniq:
            v = int(v)
            pal += [(v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255]
            alpha.append(v & 255)
        pal_img.putpalette(pal)
        pal_img.save(path, optimize=True, transparency=bytes(alpha))
    else:
        Image.fromarray(arr, 'RGBA').save(path, optimize=True)
    return os.path.getsize(path), len(uniq)


# ------------------------------------------------------------------ registry
SPRITES = {}   # group -> {name: (img, ax, ay)}
NINE = {}      # name -> [l, t, r, b]
META = {}


def add(group, name, img, ax, ay, trim=True):
    if trim:
        bbox = img.getbbox()
        if bbox:
            img = img.crop(bbox)
            ax -= bbox[0]
            ay -= bbox[1]
    SPRITES.setdefault(group, {})[name] = (img, ax, ay)


def piece(name, fn, w, h, ax, ay, **kw):
    """A drawing for the mini games: fn(d) paints it on a w x h canvas, (ax, ay) is its anchor."""
    img, d = canvas(w, h)
    with own_seed(name):
        fn(d)
    add('game', name, img, ax, ay, **kw)


# ================================================================== SKY / SEA
SKY_SCALE = 2


def make_sky():
    W, H = 1024, 900            # half-res: world 2048 wide, 1800 tall above horizon
    img, d = canvas(W, H)
    bands = [(1800, (58, 64, 146)), (1130, (92, 82, 170)), (850, (150, 96, 180)), (610, (224, 112, 154)),
             (420, (248, 146, 112)), (255, (255, 186, 102)), (120, (255, 222, 120))]
    d.rectangle([0, 0, W, H], fill=rgba(bands[0][1]))
    R = random.Random(11)
    for top, col in bands[1:]:
        y0 = (1800 - top) / SKY_SCALE
        comps = [(R.randint(2, 4), R.uniform(0, 6.28), R.uniform(5, 9)),
                 (R.randint(5, 9), R.uniform(0, 6.28), R.uniform(2, 4))]
        pts = []
        for i in range(0, W + 1, 4):
            pts.append((i, y0 + sum(a * math.sin(2 * math.pi * c * i / W + ph) for c, ph, a in comps)))
        pts += [(W, H + 4), (0, H + 4)]
        fillpoly(d, pts, col)
    # long flat cloud streaks near the horizon
    for _ in range(9):
        cx = R.uniform(40, W - 140)
        cy = (1800 - R.uniform(160, 560)) / SKY_SCALE
        L = R.uniform(60, 150)
        fillpoly(d, rrect(cx, cy, cx + L, cy + R.choice([3, 4, 5]), 2, 3), (255, 206, 168))
    # fading stars at the top (only seen on tall phone screens)
    for _ in range(22):
        x, y = R.uniform(20, W - 20), R.uniform(8, 300)
        s = R.choice([1, 2])
        d.rectangle([x - s, y, x + s, y], fill=(255, 250, 220, 255))
        d.rectangle([x, y - s, x, y + s], fill=(255, 250, 220, 255))
    save_png(img, 'sky.png')
    META['sky'] = dict(scale=SKY_SCALE, w=W, h=H, top=list(bands[0][1]), bottom=list(bands[-1][1]), y0=300)


# ------------------------------------------------------------------ art bible, chapter 1 "the old side of town"
# style   : the same flat MS Paint look (wobbly 5-8 px ink outlines, flat fills, no gradients); the town is
#           rusty, cracked and patched, the ducks stay the only clean bright colour in it
# palette : sunrise sky bands + brick, concrete, rust, old plank, faded dojo red, pool tile, murky pool water
# mood    : dawn behind the city - warm sun from behind the skyline, cool violet shadows, the pool catches the light
BRICK, BRICK_D = (182, 92, 76), (140, 64, 56)
CONC, CONC_D, CONC_L = (196, 188, 198), (150, 142, 162), (224, 218, 226)
RUST, RUST_D = (184, 102, 58), (138, 72, 46)
PLANK, PLANK_D = (150, 112, 86), (116, 84, 64)
TIN, TIN_D = (160, 164, 182), (122, 124, 146)
DOJO_RED = (204, 72, 62)
TILE, TILE_D = (172, 226, 232), (120, 184, 198)
MOSS, MOSS_D = (112, 170, 76), (76, 130, 56)
POOL_L, DECK = 60, 40        # world x of the pool's left wall, world y of the deck top


def make_sea():
    """The old pool in cross-section (half-res: world 2048 wide, 1100 deep). Still saved as sea.png."""
    W, H = 1024, 550
    img, d = canvas(W, H)
    S = SKY_SCALE
    floor = 280                                   # px; world y -560
    bands = [(0, (104, 184, 170)), (-40, (86, 162, 154)), (-200, (68, 140, 140)), (-380, (54, 118, 124))]
    d.rectangle([0, 0, W, floor], fill=rgba(bands[0][1]))
    R = random.Random(5)
    for top, col in bands[1:]:
        y0 = -top / S
        comps = [(R.randint(2, 4), R.uniform(0, 6.28), R.uniform(2, 3)), (R.randint(6, 9), R.uniform(0, 6.28), 1.0)]
        pts = [(i, y0 + sum(a * math.sin(2 * math.pi * c * i / W + ph) for c, ph, a in comps)) for i in range(0, W + 1, 4)]
        fillpoly(d, pts + [(W, floor), (0, floor)], col)
    # far-wall tiles seen through the water
    for y in range(14, floor, 18):
        d.line([(0, y), (W, y)], fill=(58, 118, 122, 255))
    for x in range(0, W, 18):
        d.line([(x, 6), (x, floor)], fill=(58, 118, 122, 255))
    # algae on the far wall
    for _ in range(14):
        x, y = R.uniform(20, W - 60), R.uniform(60, floor - 20)
        fillpoly(d, wobble(ellipse_pts(x, y, R.uniform(10, 26), R.uniform(4, 9), 16), True, 1.5), (70, 128, 96))
    d.rectangle([0, 0, W, 2], fill=INK)          # water line
    d.rectangle([0, 3, W, 4], fill=rgba(light(bands[0][1], 0.35)))
    # tiled floor, then old concrete under the pool
    d.rectangle([0, floor, W, H], fill=(112, 102, 124, 255))
    d.rectangle([0, floor, W, floor + 16], fill=rgba(TILE_D))
    for x in range(0, W, 18):
        d.line([(x, floor), (x, floor + 16)], fill=(84, 140, 152, 255))
    d.rectangle([0, floor, W, floor + 1], fill=INK)
    d.rectangle([0, floor + 16, W, floor + 17], fill=INK)
    for _ in range(26):
        x, y = R.uniform(0, W), R.uniform(floor + 30, H - 10)
        fillpoly(d, wobble(ellipse_pts(x, y, R.uniform(4, 10), R.uniform(3, 6), 10), True, 1), (92, 84, 104))
    # the old sewer main under the yard (world y -700..-752), flanged every 256 world units
    py0, py1 = 350, 376
    d.rectangle([0, py0, W, py1], fill=(134, 120, 128, 255))
    d.rectangle([0, py0 + 4, W, py0 + 7], fill=(168, 154, 160, 255))
    d.rectangle([0, py0 - 1, W, py0], fill=INK)
    d.rectangle([0, py1, W, py1 + 1], fill=INK)
    for x in range(64, W, 128):
        shape(d, rrect(x - 7, py0 - 5, x + 7, py1 + 5, 2), (112, 100, 110), w=2, amp=0.2)
        for yy in (py0, py1 - 2):
            fillpoly(d, circle(x, yy + 1, 1.5, 6), INK)
    for x in (230, 610, 900):
        fillpoly(d, [(x, py1 + 1), (x + 8, py1 + 1), (x + 5, py1 + R.uniform(8, 16)), (x + 3, py1 + 5)], RUST)
    vx = 420                                   # valve wheel on a stub
    d.rectangle([vx - 3, py0 - 16, vx + 3, py0], fill=(112, 100, 110, 255))
    brush(d, circle(vx, py0 - 22, 9, 16), 3, RUST_D, closed=True)
    stroke(d, [(vx - 9, py0 - 22), (vx + 9, py0 - 22)], 2, RUST_D, amp=0)
    stroke(d, [(vx, py0 - 31), (vx, py0 - 13)], 2, RUST_D, amp=0)
    # junk on the pool floor (half-res px, sitting on the floor line)
    f = floor
    shape(d, ellipse_pts(110, f - 10, 22, 10, 24), (52, 48, 62), w=3, amp=0.5)            # sunk tyre
    shape(d, ellipse_pts(110, f - 10, 10, 4, 16), (86, 150, 146), w=2, amp=0.2)
    shape(d, [(300, f), (300, f - 20), (310, f - 20), (312, f - 8), (330, f - 6), (332, f)], (120, 84, 60), w=3, amp=0.4)  # boot
    shape(d, rrect(420, f - 14, 434, f, 3), (210, 60, 60), w=3, amp=0.3)                    # can
    shape(d, ellipse_pts(566, f - 8, 12, 8, 16), (255, 214, 58), w=3, amp=0.3)             # lost rubber duck
    shape(d, circle(576, f - 18, 6, 12), (255, 214, 58), w=3, amp=0.2)
    fillpoly(d, [(582, f - 19), (589, f - 17), (582, f - 15)], (255, 140, 28))
    for cx in (700, 744):                                                                     # sunk bike
        brush(d, circle(cx, f - 14, 13, 20), 3, INK, closed=True)
    stroke(d, [(700, f - 14), (716, f - 30), (736, f - 30), (744, f - 14)], 3, (200, 70, 70), amp=0.3)
    stroke(d, [(716, f - 30), (722, f - 14), (700, f - 14)], 3, (200, 70, 70), amp=0.3)
    for x in (380, 470, 640, 820, 880, 960):                                                  # coins
        fillpoly(d, ellipse_pts(x, f - 3, 4, 2.5, 10), (255, 214, 64))
    shape(d, rrect(900, f - 6, 940, f, 2), (60, 56, 72), w=2, amp=0.2)                       # drain
    save_png(img, 'sea.png')
    META['sea'] = dict(scale=S, w=W, h=H, bottom=[112, 102, 124])
    META['pool'] = dict(left=POOL_L, deck=DECK, floor=-(floor + 16) * S, ground=[112, 102, 124])


def make_city():
    """Far skyline of the old town (half-res, tiles every 2048 world units): bottom at world y 80, roofs ~320-540."""
    W, H = 1024, 230
    img, d = canvas(W, H)
    R = random.Random(31)
    lit, unlit = (255, 218, 128), (112, 82, 150)
    roofs = []

    def building(x0, x1, top, col):
        for off in (0, -W):                       # wrap so the tile repeats seamlessly
            if off and x1 <= W:
                continue
            shape(d, [(x0 + off, H + 6), (x0 + off, top), (x1 + off, top), (x1 + off, H + 6)], col, w=3, amp=0.6)
            for wy in range(int(top) + 9, H - 4, 13):
                for wx in range(int(x0) + 6, int(x1) - 7, 10):
                    c = lit if R.random() < 0.2 else unlit
                    d.rectangle([wx + off, wy, wx + 3 + off, wy + 5], fill=rgba(c))
        roofs.append(((x0 + x1) / 2, top))
    for col, lo, hi, wmin, wmax in (((170, 130, 198), 0, 70, 40, 80), ((138, 102, 174), 60, 110, 34, 70)):
        x = 0
        while x < W:
            w = R.uniform(wmin, wmax)
            building(x, x + w, R.uniform(lo, hi), col)
            x += w + R.uniform(-4, 6)
    # antennas on a few near roofs, a water tower, a factory chimney
    for ax, ay in roofs[-12::4]:
        stroke(d, [(ax, ay), (ax, ay - 24)], 3, INK, amp=0.1)
        stroke(d, [(ax - 7, ay - 16), (ax + 7, ay - 16)], 2, INK, amp=0.1)
    tx, ty = 300, 56
    for lx in (tx - 14, tx + 14):
        stroke(d, [(lx, ty), (lx + (lx - tx) * 0.3, ty + 60)], 3, INK, amp=0.2)
    shape(d, rrect(tx - 20, ty - 34, tx + 20, ty, 4), (120, 86, 120), w=3, amp=0.4)
    shape(d, [(tx - 24, ty - 34), (tx, ty - 50), (tx + 24, ty - 34)], (104, 74, 106), w=3, amp=0.3)
    shape(d, [(720, H), (726, 24), (746, 24), (752, H)], (150, 90, 96), w=3, amp=0.4)
    for y in (34, 50):
        d.rectangle([727, y, 745, y + 5], fill=(236, 230, 240, 255))
    save_png(img, 'city.png')
    META['city'] = dict(scale=SKY_SCALE, w=W, h=H, y0=80)


def make_wall():
    """Brick wall of the dojo yard behind the pool, chain-link fence on top (half-res, bottom at world y 0)."""
    W, H = 1024, 170
    img, d = canvas(W, H)
    R = random.Random(44)
    # chain-link fence (world 252-340)
    for k in range(-48, W + 48, 8):
        d.line([(k, 6), (k + 38, 44)], fill=(92, 88, 116, 255))
        d.line([(k + 38, 6), (k, 44)], fill=(92, 88, 116, 255))
    for x in range(0, W, 128):
        shape(d, rrect(x - 3, 2, x + 3, 46, 2), (150, 150, 170), w=2, amp=0.2)
    d.rectangle([0, 3, W, 6], fill=(150, 150, 170, 255))
    d.rectangle([0, 2, W, 2], fill=INK)
    d.rectangle([0, 7, W, 7], fill=INK)
    # bricks (world 18-236) under a concrete cap (world 236-252)
    d.rectangle([0, 44, W, 161], fill=rgba(BRICK))
    for row, y in enumerate(range(52, 161, 13)):
        d.line([(0, y), (W, y)], fill=rgba(BRICK_D), width=2)
        for x in range(16 if row % 2 else 0, W, 32):
            d.line([(x, y), (x, min(161, y + 13))], fill=rgba(BRICK_D), width=2)
    for _ in range(30):                                       # odd lighter / missing bricks
        x, y = R.randrange(0, W - 32, 32) + (2 if R.random() < 0.5 else 18), R.randrange(54, 148, 13)
        c = (90, 46, 40) if R.random() < 0.3 else (204, 116, 96)
        d.rectangle([x, y, x + 12, y + 9], fill=rgba(c))
    d.rectangle([0, 44, W, 52], fill=rgba(CONC))
    d.rectangle([0, 44, W, 45], fill=INK)
    d.rectangle([0, 52, W, 53], fill=INK)
    # a torn poster for the city triathlon beside the tower, in the gap left of the home screen's egg buttons
    shape(d, [(54, 64), (144, 60), (148, 150), (58, 154)], (248, 236, 206), w=3, amp=0.5)
    fillpoly(d, [(58, 64), (144, 62), (145, 84), (59, 86)], DOJO_RED)
    draw_text(d, 'DUCK TRI', 101, 74, 9, WHITE, seed=13)
    stroke(d, [(93, 104), (88, 95)], 2, INK, amp=0)                            # Robo-Duck's head, the favourite
    fillpoly(d, circle(87, 94, 3, 8), (250, 70, 70))
    shape(d, [(106, 112), (127, 114), (125, 120), (106, 121)], (255, 156, 40), w=3, amp=0.2)
    shape(d, circle(96, 115, 14, 20), (198, 206, 222), w=3, amp=0.3)
    shape(d, rrect(94, 106, 113, 114, 2), (36, 40, 60), w=2, amp=0)
    fillpoly(d, rrect(98, 109, 110, 111, 0.5), (90, 236, 255))
    for i, c in enumerate(((255, 255, 255), (90, 170, 240), (240, 90, 80), (255, 190, 60))):
        fillpoly(d, circle(72 + i * 19, 140, 5, 10), c)
    fillpoly(d, [(134, 150), (148, 150), (148, 136)], BRICK)                 # torn corner
    for pts in ([(600, 60), (610, 80), (604, 96)], [(250, 140), (262, 150), (256, 160)]):
        stroke(d, pts, 2, INK, amp=0.3)                                          # cracks
    for _ in range(40):                                                          # moss along the bottom
        x = R.uniform(0, W)
        fillpoly(d, wobble(ellipse_pts(x, 160, R.uniform(4, 10), R.uniform(2, 5), 10), True, 0.8), MOSS)
    # far pool deck the wall stands on (world 0-18)
    d.rectangle([0, 161, W, H], fill=rgba(CONC))
    d.rectangle([0, 161, W, 162], fill=INK)
    save_png(img, 'wall.png')
    META['wall'] = dict(scale=SKY_SCALE, w=W, h=H)


# ================================================================== CLIFF
WOOD = (196, 132, 76)


def bucket(d, P):
    """The coach's upturned bucket (blue, so his orange feet show up against it)."""
    shape(d, P([(-146, DECK), (-138, DECK + 54), (-74, DECK + 54), (-66, DECK)]), (90, 150, 220), w=6, amp=0.8)
    stroke(d, P([(-142, DECK + 12), (-70, DECK + 12)]), 4, dark((90, 150, 220), 0.2), amp=0.3)


def make_cliff():
    """The dojo yard (still saved as cliff.png): near pool deck, rusty diving tower, the old dojo house.
    World x -1100..100, y 800..-40; the game fills the ground below it and draws the pool wall line deeper."""
    X0, Y0 = -1100, 800
    W, H = POOL_L + 40 - X0, Y0 + 40
    img, d = canvas(W, H)

    def P(pts):
        return [(x - X0, Y0 - y) for x, y in pts]

    def at(x, y):
        return (x - X0, Y0 - y)

    R = random.Random(9)
    ground = (112, 102, 124)

    # ---------- the old dojo house (seen on wide screens)
    hx0, hx1, ht = -1060, -392, 372
    q = wobble(P([(hx0, DECK - 4), (hx0, ht), (hx1, ht), (hx1, DECK - 4)]), True, 1.4, 6)
    fillpoly(d, q, PLANK)
    for x in range(hx0 + 30, hx1, 30):
        stroke(d, P([(x, DECK + 4), (x, ht - 6)]), 3, PLANK_D, amp=0.8)
    shape(d, xform(P(rrect(-860, 96, -756, 196, 4)), rot=-4, px=at(-808, 146)[0], py=at(-808, 146)[1]), TIN, w=5, amp=1)
    for rx, ry in ((-848, 186), (-768, 186), (-848, 106), (-768, 106)):
        fillpoly(d, P(circle(rx, ry, 4, 8)), TIN_D)
    shape(d, P(rrect(-1000, 176, -892, 290, 3)), (54, 44, 70), w=6, amp=1)            # boarded-up window
    for a, b in (((-1006, 186), (-886, 280)), ((-1006, 278), (-886, 190))):
        outlined_stroke(d, P([a, b]), 14, light(PLANK, 0.2), 22, amp=0.8)
    fillpoly(d, P(rrect(-596, DECK - 2, -436, 280, 2)), PLANK_D)                      # sliding door + paper panels
    for i in range(2):
        x0 = -586 + i * 76
        shape(d, P(rrect(x0, DECK + 8, x0 + 68, 268, 2)), (240, 228, 200), w=4, amp=0.6)
        for gy in (96, 152, 208):
            stroke(d, P([(x0, gy), (x0 + 68, gy)]), 3, PLANK_D, amp=0.3)
        stroke(d, P([(x0 + 34, DECK + 8), (x0 + 34, 268)]), 3, PLANK_D, amp=0.3)
    shape(d, P([(-500, 160), (-488, 178), (-474, 166), (-480, 150), (-494, 146)]), (54, 44, 70), w=3, amp=0.5)  # torn
    brush(d, q, 7, INK, closed=True)
    draw_text(d, 'KEEP OUT', *at(-690, 250), 16, WHITE, seed=22, rot=6)
    # roof: flared eaves, rusty corrugated tin, a blue tarp held down with bricks
    roof = [(-1112, 404), (-1088, 368), (-366, 368), (-342, 404), (-380, 394), (-560, 532), (-892, 532), (-1074, 394)]
    q = wobble(P(roof), True, 1.6, 6)
    fillpoly(d, q, TIN)
    for i in range(1, 22):
        t = i / 22
        stroke(d, P([(-1080 + 700 * t, 374), (-892 + 332 * t, 528)]), 3, TIN_D, amp=0.4)
    for cx, cy, rx, ry in ((-980, 420, 34, 16), (-700, 470, 28, 12), (-470, 400, 40, 14)):
        fillpoly(d, wobble(P(ellipse_pts(cx, cy, rx, ry, 18)), True, 2), RUST)
    shape(d, P([(-850, 430), (-726, 440), (-740, 506), (-842, 496)]), (90, 150, 220), w=5, amp=1)
    for bx, by in ((-834, 484), (-748, 494)):
        shape(d, P(rrect(bx - 14, by - 8, bx + 14, by + 8, 2)), BRICK, w=4, amp=0.4)
    brush(d, q, 7, INK, closed=True)
    outlined_stroke(d, P([(-900, 534), (-552, 534)]), 12, TIN_D, 20, amp=0.6)
    # crooked DOJO sign over the door (one nail fell out)
    sg, sd = canvas(220, 90)
    shape(sd, rrect(14, 14, 206, 76, 6), WOOD, w=6, amp=1.2)
    draw_text(sd, 'DOJO', 110, 46, 40, WHITE, seed=23)
    fillpoly(sd, circle(28, 28, 5, 8), INK)
    paste_rot(img, sg, *at(-516, 320), 7)
    # paper lantern by the door
    lx = -406
    stroke(d, P([(lx, 368), (lx, 336)]), 3, INK, amp=0)
    shape(d, P(ellipse_pts(lx, 302, 26, 34, 24)), DOJO_RED, w=5, amp=0.8)
    for dx in (-12, 0, 12):
        stroke(d, P([(lx + dx * 0.6, 272), (lx + dx, 302), (lx + dx * 0.6, 332)]), 2, dark(DOJO_RED, 0.3), amp=0.2)
    for yy in (336, 268):
        shape(d, P(rrect(lx - 14, yy - 5, lx + 14, yy + 5, 2)), (255, 200, 70), w=3, amp=0.2)
    # junk out front: dented bin, old tyres, a broom-and-paint-can dumbbell
    shape(d, P([(-746, DECK), (-752, 140), (-676, 140), (-682, DECK)]), TIN, w=6, amp=1.2)
    for yy in (70, 104):
        stroke(d, P([(-748, yy), (-680, yy)]), 3, TIN_D, amp=0.5)
    shape(d, xform(P(rrect(-760, 140, -664, 156, 4)), rot=-12, px=at(-712, 148)[0], py=at(-712, 148)[1]), TIN_D, w=5, amp=0.8)
    for i, ty in enumerate((DECK + 18, DECK + 50, DECK + 82)):
        shape(d, P(ellipse_pts(-980 + i * 6, ty, 56, 17, 28)), (58, 52, 70), w=5, amp=1)
        fillpoly(d, P(ellipse_pts(-980 + i * 6, ty + 3, 30, 6, 16)), (30, 26, 40))
    outlined_stroke(d, P([(-880, DECK + 22), (-776, DECK + 22)]), 8, WOOD, 16, amp=0.4)
    for cx, c in ((-880, (90, 170, 240)), (-776, (240, 210, 70))):                       # tin cans, paint run over the rim
        shape(d, P(rrect(cx - 18, DECK, cx + 18, DECK + 44, 4)), TIN, w=5, amp=0.6)
        fillpoly(d, P([(cx + x, DECK + y) for x, y in ((-15, 41), (15, 41), (15, 24), (9, 20), (4, 29), (-2, 14), (-8, 28), (-15, 26))]), c)

    # ---------- the near pool deck (cracked concrete, weeds) and the pool's left wall
    fillpoly(d, P([(X0 - 10, DECK - 30), (POOL_L, DECK - 30), (POOL_L, -60), (X0 - 10, -60)]), ground)
    slab = wobble(P([(X0 - 10, DECK), (POOL_L - 14, DECK), (POOL_L, DECK - 12), (POOL_L, DECK - 34), (X0 - 10, DECK - 34)]), True, 1.2, 6)
    fillpoly(d, slab, CONC)
    for x in range(-1000, POOL_L - 40, 190):
        stroke(d, P([(x, DECK - 2), (x + 3, DECK - 32)]), 4, CONC_D, amp=0.4)
    for pts in ([(-300, DECK - 4), (-290, DECK - 16), (-302, DECK - 30)], [(-30, DECK - 6), (-18, DECK - 18)],
                [(-640, DECK - 8), (-628, DECK - 20), (-640, DECK - 32)]):
        stroke(d, P(pts), 3, INK, amp=0.4)
    brush(d, slab, 7, INK, closed=True)
    stroke(d, P([(POOL_L, DECK - 30), (POOL_L, -60)]), 6, INK, amp=0)
    for x in (-1040, -870, -420, -380, -222, 8, 34):          # weeds in the cracks
        for k in (-1, 0, 1):
            stroke(d, P([(x + k * 4, DECK + 2), (x + k * 9, DECK + 18 + (k == 0) * 8)]), 4, MOSS_D, amp=0.3)
    # chrome pool ladder hooked over the edge
    for lx in (POOL_L - 14, POOL_L + 2):
        outlined_stroke(d, P([(lx - 30, DECK), (lx - 30, DECK + 54)] + arc(lx - 10, DECK + 54, 20, 20, 180, 0, 8)[1:]
                             + [(lx + 10, DECK + 30), (lx + 12, -40)]), 6, (214, 220, 236), 12, amp=0.3)

    # ---------- the rusty diving tower
    legs = (-288, -86)
    for lx in legs:                                       # footings
        shape(d, P(rrect(lx - 12, DECK - 4, lx + 36, DECK + 26, 3)), CONC_D, w=5, amp=0.8)
    for y0, y1 in ((DECK + 26, 222), (238, 400), (416, 578)):   # X bracing between the legs
        for a, b in (((-264, y0), (-86, y1)), ((-264, y1), (-86, y0))):
            outlined_stroke(d, P([a, b]), 5, RUST_D, 11, amp=0.6)
    for lx in legs:                                       # legs: old steel, rust running down
        shape(d, P(rrect(lx, DECK + 20, lx + 24, 584, 2)), TIN, w=6, amp=0.8)
        for _ in range(3):
            ry = R.uniform(120, 540)
            fillpoly(d, P([(lx + 3, ry), (lx + 21, ry), (lx + 16, ry - R.uniform(30, 70)), (lx + 8, ry - R.uniform(20, 50))]), RUST)
        for ry in range(90, 560, 70):
            fillpoly(d, P(circle(lx + 12, ry, 3, 8)), TIN_D)
    for gy in (222, 400):                                 # cross girders
        shape(d, P(rrect(-300, gy, -50, gy + 16, 2)), RUST, w=6, amp=0.8)
    # ladder up the left side, loop handrails over the top
    for lx in (-372, -342):
        outlined_stroke(d, P([(lx, DECK), (lx, 664)] + arc(lx + 12, 664, 12, 14, 180, 0, 6)[1:] + [(lx + 24, 600)]),
                        6, TIN, 13, amp=0.4)
    for ry in range(DECK + 34, 600, 36):
        outlined_stroke(d, P([(-372, ry), (-342, ry)]), 5, TIN, 11, amp=0.3)
    # platform slab + the old plank board sticking out over the water
    shape(d, P([(-336, 606), (-62, 606), (-62, 580), (-336, 580)]), CONC, w=7, amp=1)
    fillpoly(d, P([(-330, 586), (-68, 586), (-68, 582), (-330, 582)]), CONC_D)
    for dx in (-300, -230, -150, -96):
        fillpoly(d, P([(dx, 578), (dx + 10, 578), (dx + 6, 578 - R.uniform(24, 50)), (dx + 3, 570)]), RUST)
    shape(d, P([(-70, 606), (18, 606), (18, 592), (-70, 592)]), PLANK, w=6, amp=0.6)
    stroke(d, P([(-54, 600), (6, 599)]), 2, PLANK_D, amp=0.3)
    for a, b in (((-40, 606), (-22, 592)), ((-40, 592), (-22, 606))):     # duct-tape patch
        outlined_stroke(d, P([a, b]), 6, (200, 204, 214), 9, amp=0.2)
    # the DOJO banner hanging off the platform, torn at the bottom
    for sx in (-170, -54):
        stroke(d, P([(sx, 580), (sx + (6 if sx < -100 else -6), 560)]), 3, INK, amp=0)
    ban = [(-172, 562), (-50, 560), (-52, 468), (-62, 478), (-76, 462), (-92, 476), (-108, 460), (-124, 474),
           (-140, 462), (-156, 476), (-170, 466)]
    shape(d, P(ban), DOJO_RED, w=6, amp=0.8)
    stroke(d, P([(-166, 552), (-58, 551)]), 4, light(DOJO_RED, 0.25), amp=0.3)
    draw_text(d, 'DOJO', *at(-111, 520), 27, WHITE, seed=24)
    # life ring hung off the right leg (sun-faded)
    cx, cy = -36, 304
    stroke(d, P([(-62, 356), (cx, 344)]), 4, INK, amp=0)
    lr = wobble(P(circle(cx, cy, 40, 36)), True, 0.8)
    fillpoly(d, lr, (250, 244, 236))
    for a0 in (20, 110, 200, 290):
        seg = [(cx + 41 * math.cos(math.radians(a)), cy + 41 * math.sin(math.radians(a))) for a in range(a0, a0 + 50, 5)]
        seg += [(cx + 19 * math.cos(math.radians(a)), cy + 19 * math.sin(math.radians(a))) for a in range(a0 + 45, a0 - 5, -5)]
        fillpoly(d, P(seg), (240, 120, 70))
    hole = P(circle(cx, cy, 20, 24))
    fillpoly(d, hole, CLEAR)
    brush(d, lr, 6, INK, closed=True)
    brush(d, hole, 5, INK, closed=True)
    bucket(d, P)
    save_png(img, 'cliff.png')
    META['cliff'] = dict(x0=X0, y0=Y0, w=W, h=H)


# ================================================================== SKY THINGS
def make_sun():
    img, d = canvas(380, 380)
    raise NotImplementedError('make_sun: not recovered')


def make_clouds(*a, **k):
    raise NotImplementedError('make_clouds: not recovered')


def make_sign(*a, **k):
    raise NotImplementedError('make_sign: not recovered')


def make_water_bits(*a, **k):
    raise NotImplementedError('make_water_bits: not recovered')


def make_ring(*a, **k):
    raise NotImplementedError('make_ring: not recovered')


def make_splash(*a, **k):
    raise NotImplementedError('make_splash: not recovered')

# ================================================================== PICKUPS / BITS
def make_bits():
    img, d = canvas(80, 80)
    polys = [rrect(12, 30, 68, 70, 8), circle(25, 28, 16, 24), circle(55, 28, 16, 24)]
    union(d, polys, (214, 150, 74), w=5, amp=1)
    for q in (rrect(20, 34, 60, 62, 5), circle(26, 30, 9, 18), circle(54, 30, 9, 18)):
        fillpoly(d, q, (255, 228, 160))
    fillpoly(d, circle(34, 46, 2.5, 8), (230, 190, 120))
    fillpoly(d, circle(48, 52, 2, 8), (230, 190, 120))
    add('game', 'bread', img, 40, 46)

    img, d = canvas(60, 86)
    q = [(30, 4), (42, 20), (46, 42), (40, 62), (30, 76), (20, 62), (14, 42), (18, 20)]
    shape(d, q, (250, 250, 252), w=4, amp=1)
    stroke(d, [(30, 10), (30, 82)], 3, INK, amp=0.6)
    stroke(d, [(44, 34), (34, 38)], 3, INK, amp=0.3)
    stroke(d, [(16, 50), (25, 53)], 3, INK, amp=0.3)
    add('game', 'feather', img, 30, 43)

    img, d = canvas(28, 28)
    shape(d, circle(14, 14, 7, 14), (255, 255, 255), w=3, amp=0.4)
    add('game', 'dot', img, 14, 14)

    img, d = canvas(40, 40)
    shape(d, [(20, 2), (25, 15), (38, 20), (25, 25), (20, 38), (15, 25), (2, 20), (15, 15)], (255, 250, 200), w=3,
          amp=0.3)
    add('game', 'sparkle', img, 20, 20)

    img, d = canvas(60, 60)
    union(d, [circle(30, 30, 18, 20), circle(16, 36, 12, 16), circle(44, 38, 12, 16), circle(30, 18, 12, 16)],
          (255, 255, 255), w=4, amp=1)
    add('game', 'poof', img, 30, 32)

    img, d = canvas(40, 56)
    shape(d, [(20, 4), (30, 26), (32, 38), (26, 48), (14, 48), (8, 38), (10, 26)], (150, 214, 255), w=4, amp=0.6)
    fillpoly(d, circle(15, 36, 3, 8), WHITE)
    add('game', 'drop', img, 20, 30)


# ================================================================== JUNK (what the swimming game has to dodge)
def make_junk():
    def junk(name, *how, **kw):
        piece('junk_' + name, *how, **kw)

    def tyre(d):
        shape(d, circle(90, 90, 70, 60), (72, 68, 88), w=8, amp=1)
        for i in range(16):                       # tread
            a = 2 * math.pi * i / 16
            stroke(d, [(90 + 60 * math.cos(a), 90 + 60 * math.sin(a)), (90 + 69 * math.cos(a + 0.1), 90 + 69 * math.sin(a + 0.1))], 5, INK, amp=0)
        stroke(d, arc(90, 90, 48, 48, 195, 275, 16), 7, (128, 124, 150), amp=0.4)
        d.ellipse([60, 60, 120, 120], fill=CLEAR)
        brush(d, wobble(circle(90, 90, 31, 36), True, 0.8), 8, INK, closed=True)
        fillpoly(d, wobble(ellipse_pts(124, 132, 17, 9, 14), True, 1), MOSS)
    junk('tyre', tyre, 180, 180, 90, 90)

    def crate(d):
        box = [(14, 20), (148, 12), (154, 138), (18, 146)]
        shape(d, box, PLANK, w=8, amp=1)
        stroke(d, [(24, 34), (142, 132)], 20, INK, amp=0.4)
        stroke(d, [(24, 34), (142, 132)], 11, (182, 140, 104), amp=0.4)
        for a, b in (((18, 34), (148, 26)), ((20, 130), (152, 122)), ((28, 24), (32, 140)), ((136, 18), (141, 134))):
            stroke(d, [a, b], 22, INK, amp=0.3)
            stroke(d, [a, b], 14, (168, 126, 94), amp=0.3)
        for x, y in ((27, 33), (138, 26), (31, 131), (142, 124)):
            fillpoly(d, circle(x, y, 3.5, 8), (90, 64, 52))
        brush(d, wobble(box, True, 1), 8, INK, closed=True)
        fillpoly(d, wobble(ellipse_pts(52, 143, 26, 8, 14), True, 1), MOSS)
        fillpoly(d, wobble(ellipse_pts(124, 137, 18, 7, 14), True, 1), MOSS_D)
    junk('crate', crate, 170, 162, 84, 79)

    def pipe(d):                                  # a rusty pipe end; the game stretches the shaft down to the pool floor
        d.rectangle([22, 60, 97, 170], fill=rgba(RUST))
        d.rectangle([30, 60, 40, 170], fill=rgba(light(RUST, 0.3)))
        d.rectangle([80, 60, 97, 170], fill=rgba(RUST_D))
        for x in (22, 97):
            d.rectangle([x - 4, 60, x + 4, 170], fill=INK)
        shape(d, rrect(8, 22, 112, 64, 10), RUST, w=8, amp=0.8)
        stroke(d, [(22, 36), (70, 36)], 6, light(RUST, 0.35), amp=0.4)
        for x in (28, 60, 92):
            fillpoly(d, circle(x, 52, 4, 8), INK)
        shape(d, ellipse_pts(60, 22, 44, 11, 30), (40, 32, 44), w=7, amp=0.5)
        fillpoly(d, wobble(ellipse_pts(32, 66, 22, 8, 14), True, 1), MOSS)
    junk('pipe', pipe, 120, 171, 60, 11, trim=False)
    NINE['junk_pipe'] = [0, 84, 0, 4]

    def bag(d):                                   # a plastic bag drifting about like a jellyfish
        for x in (40, 84):
            outlined_stroke(d, arc(x, 44, 14, 32, 180, 360, 14), 9, (226, 236, 246), 19, amp=0.4)
        shape(d, [(22, 46), (50, 52), (74, 52), (102, 46), (112, 92), (104, 118), (92, 134), (84, 116), (72, 142), (60, 118),
                  (46, 140), (38, 116), (24, 132), (14, 96)], (238, 244, 250), w=7, amp=1.2)
        for y in (72, 88):
            stroke(d, [(24, y), (62, y + 5), (102, y)], 6, (96, 150, 232), amp=0.8)
        for x in (49, 75):                        # it looks a bit surprised
            fillpoly(d, circle(x, 106, 4.5, 10), INK)
    junk('bag', bag, 126, 156, 63, 84)


# ================================================================== THE BIKE GAME (an old bike, rooftops, ramps)
# what src/games/bike.js rides on, in world units: ramps (long, high), the pitched roof (half its width, high), a window's column and row
RAMPS, HUMP, COL, ROW = ((240, 95), (240, 150), (230, 215)), (150, 70), 192, 208
PLASTER = (176, 160, 180)


def make_blocks():
    """The houses behind the rooftops (half-res, tiles every 2048 world units): roofs ~110-250, the streets lie in the mist."""
    W, H = 1024, 340
    img, d = canvas(W, H)
    R = random.Random(63)
    lit = (255, 206, 120)
    for col, win, lo, hi in (((126, 94, 164), (104, 76, 142), 0, 44), ((102, 74, 142), (80, 58, 118), 50, 96)):
        x = 0
        while x < W - 30:
            w, top = min(R.uniform(64, 128), W - x), R.uniform(lo, hi) + 16
            if W - x - w < 50:
                w = W - x
            roof = R.choice(('flat', 'flat', 'gable', 'stack'))
            if roof == 'gable':
                shape(d, [(x - 3, top + 1), (x + w / 2, top - 16), (x + w + 3, top + 1)], dark(col, 0.14), w=3, amp=0.4, outline=(58, 42, 86))
            if roof == 'stack':
                shape(d, rrect(x + w * 0.2, top - 15, x + w * 0.2 + 13, top + 4, 1), dark(col, 0.14), w=3, amp=0.3, outline=(58, 42, 86))
            shape(d, [(x, H + 8), (x, top), (x + w, top), (x + w, H + 8)], col, w=3, amp=0.5, outline=(58, 42, 86))
            n = max(2, int((w - 8) / 19))
            for wy in range(int(top) + 13, H, 25):
                for k in range(n):
                    wx = x + w * (k + 0.5) / n
                    d.rectangle([round(wx - 4), wy, round(wx + 4), wy + 12], fill=rgba(lit if R.random() < 0.13 else win))
            x += w
    for top, col in ((205, (90, 66, 128)), (262, (80, 58, 116)), (312, (72, 52, 106))):       # mist, thicker towards the street
        pts = [(x, top + 7 * math.sin(2 * math.pi * 3 * x / W + top) + 4 * math.sin(2 * math.pi * 7 * x / W)) for x in range(0, W + 1, 4)]
        fillpoly(d, pts + [(W, H + 4), (0, H + 4)], col)
    save_png(img, 'blocks.png')
    META['blocks'] = dict(scale=SKY_SCALE, w=W, h=H, y0=250, bottom=[72, 52, 106])


def make_bike():
    RED = (232, 64, 64)
    META['bike'] = dict(ramps=RAMPS, hump=HUMP, col=COL, row=ROW, wall=[BRICK, PLASTER], up=RIDER_UP, fore=RIDER_FORE)

    def wheel(d):
        c = 40
        for i in range(8):
            a = math.pi * i / 4 + 0.2
            stroke(d, [(c, c), (c + 25 * math.cos(a), c + 25 * math.sin(a))], 3, (150, 154, 174), amp=0)
        brush(d, circle(c, c, 24.5, 40), 5, (206, 210, 224), closed=True)
        brush(d, wobble(circle(c, c, 30, 44), True, 0.5), 9, INK, closed=True)
        shape(d, rrect(c + 10, c - 4, c + 19, c + 5, 2), (255, 150, 40), w=3, amp=0)          # reflector: shows that it turns
        shape(d, circle(c, c, 5, 12), (206, 210, 224), w=4, amp=0)
    piece('bike_wheel', wheel, 80, 80, 40, 40)

    def frame(d):                                 # (0, 0) is the anchor: the rider's bottom, just over the saddle
        P = lambda pts: [(x + 120, y + 70) for x, y in pts]
        back, front, crank, seat = (-55, 41), (55, 41), CRANK, (-19, 10)
        tubes = [([back, seat], 6, RED), ([back, crank], 6, RED), ([(40, 6), (45, 26), front], 7, (196, 200, 214)),
                 ([crank, (-22, 0)], 8, RED), ([crank, (39, 4)], 9, RED), ([seat, (36, -7)], 9, RED),
                 ([(40, 6), (34, -20)], 8, (196, 200, 214)), ([(26, -27), (36, -26), (46, -21)], 6, (196, 200, 214))]
        for pts, w, _ in tubes:
            brush(d, P(pts), w + 8, INK)
        for pts, w, c in tubes:
            brush(d, P(pts), w, c)
        outlined_stroke(d, P(arc(*back, 40, 40, 198, 292, 14)), 6, RED, 13, amp=0.4)               # mudguard
        for a, b in (((10, -1), (20, -3)), ((14, 25), (21, 18))):                                   # rust
            stroke(d, P([a, b]), 5, RUST_D, amp=0)
        stroke(d, P([(23, 17), (29, 12)]), 10, (206, 210, 220), amp=0)                             # tape
        shape(d, P(circle(*crank, 12, 18)), RUST, w=5, amp=0.4)
        fillpoly(d, P(circle(*crank, 4, 8)), INK)
        for hub in (back, front):
            shape(d, P(circle(*hub, 5, 10)), (196, 200, 214), w=4, amp=0)
        shape(d, P([(-48, -10), (-32, -8), (2, -5), (5, 2), (-14, 5), (-28, 11), (-46, 8)]), (64, 58, 78), w=5, amp=0.5)   # saddle
        shape(d, P(ellipse_pts(76, -33, 15, 11, 20)), (236, 178, 100), w=5, amp=0.4)                # his bread, in a basket
        shape(d, P([(56, -30), (94, -30), (88, 0), (61, 0)]), (206, 154, 92), w=5, amp=0.6)
        for x0, x1 in ((66, 68), (75, 75), (84, 82)):
            stroke(d, P([(x0, -27), (x1, -3)]), 2, (146, 98, 56), amp=0)
        stroke(d, P([(59, -15), (91, -15)]), 2, (146, 98, 56), amp=0)
    piece('bike_frame', frame, 240, 140, 120, 70)

    # ---------- the houses: a window in every column, the plain wall is filled in by the game
    def window(kind, look):
        def fn(d):
            R = random.Random(kind * 7 + look)
            if kind == 0:                         # a few bricks here and there
                for bx, by in ((R.uniform(4, 16), R.uniform(8, 30)), (R.uniform(140, 148), R.uniform(70, 100)), (R.uniform(6, 14), R.uniform(150, 168)),
                               (R.uniform(120, 146), R.uniform(176, 182))):
                    for x, y, n in ((0, 0, 2), (-8 if bx > 12 else 8, 13, 1)):
                        for k in range(n):
                            fillpoly(d, rrect(bx + x + k * 21, by + y, bx + x + k * 21 + 18, by + y + 10, 2), light(BRICK, 0.14) if (k + look) % 2 else BRICK_D)
            else:                                 # plaster: cracks, and the bricks coming through
                x, y = (10, 150) if look else (150, 24)
                fillpoly(d, wobble(ellipse_pts(x + 12, y + 14, 24, 18, 18), True, 3), BRICK)
                for bx, by in ((0, 2), (14, 13), (-6, 20)):
                    fillpoly(d, rrect(x + bx, y + by, x + bx + 16, y + by + 8, 1), BRICK_D)
                stroke(d, [(160, 120), (168, 136), (160, 150), (170, 168)] if look else [(20, 40), (28, 56), (20, 72)], 3, dark(PLASTER, 0.22), amp=0.6)
            x0, x1, y0, y1 = 58, 134, 40, 156
            frame_c = (236, 226, 214) if kind == 0 else (150, 206, 196)
            shape(d, rrect(x0, y0, x1, y1, 2), (255, 218, 128) if look == 1 else (62, 50, 80), w=6, amp=0.8)
            if look == 1:                         # somebody is at home
                fillpoly(d, [(x0 + 4, y0 + 4), (x0 + 30, y0 + 4), (x0 + 12, y0 + 46), (x0 + 4, y0 + 60)], (232, 120, 96))
                fillpoly(d, [(x1 - 4, y0 + 4), (x1 - 30, y0 + 4), (x1 - 12, y0 + 46), (x1 - 4, y0 + 60)], (232, 120, 96))
            elif look == 0:
                for a, b in (((x0 + 12, y0 + 34), (x0 + 26, y0 + 14)), ((x0 + 16, y0 + 46), (x0 + 32, y0 + 22))):
                    stroke(d, [a, b], 4, (116, 102, 142), amp=0)
            if look != 2:
                stroke(d, [(96, y0 + 3), (96, y1 - 3)], 6, frame_c, amp=0.3)
                stroke(d, [(x0 + 3, 92), (x1 - 3, 92)], 6, frame_c, amp=0.3)
                brush(d, rrect(x0 + 5, y0 + 5, x1 - 5, y1 - 5, 1), 5, frame_c, closed=True)
            else:
                for a, b in (((50, 62), (142, 78)), ((50, 112), (142, 92)), ((50, 130), (142, 142))):
                    outlined_stroke(d, [a, b], 15, light(PLANK, 0.12), 25, amp=0.6)
            if kind == 1 and look != 2:           # shutters, one hanging loose
                for x, rot in ((39, 0), (153, 7 if look else 0)):
                    shape(d, xform(rrect(x - 13, y0 + 2, x + 13, y1 - 2, 2), rot=rot, px=x, py=y0), (92, 156, 152), w=5, amp=0.6)
                    for y in range(y0 + 18, y1 - 10, 16):
                        stroke(d, xform([(x - 7, y), (x + 7, y)], rot=rot, px=x, py=y0), 3, (62, 116, 118), amp=0)
            shape(d, rrect(48, y0 - 16, 144, y0 - 3, 2), CONC, w=5, amp=0.5)
            shape(d, rrect(44, y1 + 2, 148, y1 + 14, 2), CONC, w=5, amp=0.5)
        return fn
    for kind in (0, 1):
        for look in (0, 1, 2):
            piece('wall%d_%d' % (kind, look), window(kind, look), COL, ROW, 0, 0)

    def roof(d):                                  # the slab he rides on; the game stretches its middle over the house
        shape(d, rrect(6, 4, 154, 42, 4), CONC, w=7, amp=0)
        d.rectangle([12, 24, 148, 38], fill=rgba(CONC_D))
        for pts in ([(34, 8), (28, 18), (36, 28)], [(128, 36), (122, 26)]):
            stroke(d, pts, 3, INK, amp=0.3)
        for x, h in ((20, 16), (136, 12)):        # weeds over the edge
            fillpoly(d, wobble([(x - 9, 30), (x + 9, 30), (x + 4, 30 + h), (x - 3, 30 + h * 0.7)], True, 1), MOSS_D)
    piece('roof', roof, 160, 48, 0, 4, trim=False)
    NINE['roof'] = [54, 0, 54, 0]

    def ramp(L, H):                               # a plank board on a pile of junk
        def fn(d):
            P = lambda pts: [(x + 20, H + 20 - y) for x, y in pts]
            a, t = math.atan2(H, L), 16
            u, uy = (36, 18) if H < 100 else (44, 44)
            n = 0
            for j in range(5):
                for i in range(5):
                    x, y = L - 10 - u * (i + 1), j * uy
                    if x * H / L - t * 1.25 < y + uy:
                        continue
                    n += 1
                    box, col = rrect(x, y, x + u, y + uy, 2), BRICK if H < 100 else (PLANK, TIN, PLANK, BRICK, PLANK)[n % 5]
                    shape(d, P(box), col, w=5, amp=0.6)
                    if col == PLANK:
                        stroke(d, P([(x + 8, y + 8), (x + u - 8, y + uy - 8)]), 6, PLANK_D, amp=0.4)
                    elif col == TIN:
                        for k in (14, 29):
                            stroke(d, P([(x + 5, y + k), (x + u - 5, y + k)]), 4, TIN_D, amp=0.3)
                    elif H >= 100:
                        for k in (15, 30):
                            stroke(d, P([(x + 4, y + k), (x + u - 4, y + k)]), 3, BRICK_D, amp=0.2)
            top = (L - 24) * H / L - t
            outlined_stroke(d, P([(L - 24, 0), (L - 24, top)]), 11, PLANK_D, 20, amp=0.4)                 # the post in front
            low = t * (math.sin(a) + math.cos(a) * L / H)
            board = P([(-7, 0), (L, H), (L + t * math.sin(a), H - t * math.cos(a)), (low, 0)])
            shape(d, board, light(PLANK, 0.16), w=0, amp=0)
            for k in range(3):                    # painted lip: here he flies
                f0, f1 = 1 - 0.075 * k, 1 - 0.075 * (k + 1)
                q = [(L * f0, H * f0), (L * f1, H * f1)]
                q += [(x + t * math.sin(a), y - t * math.cos(a)) for x, y in q[::-1]]
                fillpoly(d, P(q), DOJO_RED if k % 2 == 0 else WHITE)
            for f in (0.3, 0.5, 0.7):
                stroke(d, P([(L * f + 1, H * f - 3), (L * f + t * math.sin(a) - 1, H * f - t * math.cos(a) + 3)]), 3, PLANK_D, amp=0)
            brush(d, board, 7, INK, closed=True)
        return fn
    for k, (L, H) in enumerate(RAMPS):
        piece('ramp%d' % k, ramp(L, H), L + 50, H + 40, 20, H + 20)

    def hump(d):                                  # the gable of an attic, tin on top
        hw, hh = HUMP
        P = lambda pts: [(x + hw + 20, hh + 20 - y) for x, y in pts]
        shape(d, P([(-hw + 22, 0), (0, hh - 8), (hw - 22, 0)]), PLANK, w=6, amp=0.6)
        for x in range(-100, 101, 25):
            stroke(d, P([(x, 2), (x, (hw - abs(x)) * hh / hw - 22)]), 3, PLANK_D, amp=0.3)
        shape(d, P(circle(0, 27, 14, 20)), (255, 218, 128), w=5, amp=0.4)
        stroke(d, P([(0, 14), (0, 40)]), 3, INK, amp=0)
        stroke(d, P([(-13, 27), (13, 27)]), 3, INK, amp=0)
        tin = P([(-hw - 4, 0), (0, hh), (hw + 4, 0), (hw - 32, 0), (0, hh - 16), (-hw + 32, 0)])
        shape(d, tin, TIN, w=0, amp=0)
        for x0, x1 in ((-112, -86), (36, 70)):
            f = lambda x: (hw - abs(x)) * hh / hw
            fillpoly(d, P([(x0, f(x0) - 2), (x1, f(x1) - 2), (x1, f(x1) - 13), (x0, f(x0) - 13)]), RUST)
        brush(d, tin, 7, INK, closed=True)
    piece('ramp_hump', hump, 2 * HUMP[0] + 40, HUMP[1] + 40, HUMP[0] + 20, HUMP[1] + 20)

    piece('bucket', lambda d: bucket(d, lambda pts: [(x + 156, DECK + 64 - y) for x, y in pts]), 100, 74, 50, 64)

    # ---------- things at the back of the roofs: pale, so nobody takes them for something to jump over
    far, line = (lambda c: mix(c, (172, 126, 176), 0.5)), (104, 76, 134)

    def tank(d):
        for x0, x1 in ((34, 26), (106, 114)):
            stroke(d, [(x0, 100), (x1, 196)], 8, line, amp=0.4)
        stroke(d, [(30, 150), (110, 150)], 5, line, amp=0.4)
        stroke(d, [(32, 108), (112, 190)], 4, line, amp=0.4)
        shape(d, rrect(20, 48, 120, 112, 5), far(PLANK), w=6, amp=0.8, outline=line)
        for y in (66, 94):
            stroke(d, [(23, y), (117, y)], 5, far(TIN), amp=0.4)
        shape(d, [(12, 50), (70, 12), (128, 50)], far(RUST), w=6, amp=0.8, outline=line)

    def aerial(d):
        stroke(d, [(70, 196), (70, 14)], 7, line, amp=0.5)
        for y, w in ((30, 26), (50, 36), (70, 46)):
            stroke(d, [(70 - w, y + 5), (70 + w, y - 5)], 5, line, amp=0.4)
        stroke(d, [(70, 120), (26, 196)], 3, line, amp=0.3)
        stroke(d, [(70, 120), (114, 196)], 3, line, amp=0.3)
        shape(d, ellipse_pts(88, 8, 12, 8, 14), far((90, 90, 120)), w=4, amp=0.3, outline=line)      # a sparrow
        fillpoly(d, [(99, 5), (108, 8), (99, 11)], far((255, 170, 60)))

    def washing(d):
        for x in (14, 246):
            stroke(d, [(x, 160), (x, 22)], 8, line, amp=0.4)
        stroke(d, [(14, 28), (70, 37), (130, 40), (190, 37), (246, 28)], 4, line, amp=0)
        shape(d, [(34, 34), (94, 38), (110, 60), (98, 70), (90, 62), (90, 108), (40, 106), (42, 60), (32, 66), (20, 54)], far((255, 255, 250)),
              w=5, amp=0.6, outline=line)                                                                 # his karate suit
        stroke(d, [(56, 38), (68, 66), (64, 106)], 4, line, amp=0.4)
        stroke(d, [(78, 38), (68, 66)], 4, line, amp=0.4)
        shape(d, [(42, 80), (90, 82), (90, 91), (42, 89)], far((62, 58, 78)), w=3, amp=0.3, outline=line)
        shape(d, [(126, 40), (166, 40), (170, 86), (152, 88), (147, 66), (140, 88), (122, 86)], far(DOJO_RED), w=5, amp=0.6, outline=line)
        for x in (186, 212):
            shape(d, [(x, 38), (x + 16, 36), (x + 16, 68), (x + 25, 78), (x + 12, 82), (x, 70)], far((120, 200, 240)), w=4, amp=0.5, outline=line)

    def vent(d):
        shape(d, [(30, 160), (32, 60), (98, 60), (100, 160)], far(BRICK), w=6, amp=0.8, outline=line)
        for x, y in ((42, 84), (66, 98), (44, 120), (72, 136), (70, 74)):
            fillpoly(d, rrect(x, y, x + 18, y + 8, 1), far(BRICK_D))
        shape(d, rrect(24, 46, 106, 62, 3), far(CONC), w=6, amp=0.6, outline=line)
        for x in (36, 74):
            shape(d, [(x, 46), (x + 3, 18), (x + 17, 18), (x + 20, 46)], far(RUST), w=5, amp=0.5, outline=line)

    for name, fn, w, h in (('tank', tank, 140, 200), ('aerial', aerial, 140, 200), ('washing', washing, 260, 164), ('vent', vent, 130, 164)):
        piece('roof_' + name, fn, w, h, w / 2, h - 4)


# ================================================================== DUCK
SKINS = {
    'yellow': dict(body=(255, 214, 58), wing=(244, 178, 30), beak=(255, 140, 28), belly=(255, 236, 140)),
    'white': dict(body=(250, 250, 246), wing=(212, 216, 232), beak=(255, 150, 40), belly=(255, 255, 255)),
    'pink': dict(body=(255, 164, 204), wing=(238, 116, 168), beak=(255, 150, 40), belly=(255, 208, 230)),
    'blue': dict(body=(124, 196, 255), wing=(76, 146, 232), beak=(255, 168, 40), belly=(190, 230, 255)),
    'mallard': dict(body=(198, 168, 132), wing=(118, 110, 168), beak=(255, 196, 60), belly=(226, 206, 178),
                    head=(44, 150, 92)),
    'gold': dict(body=(255, 196, 36), wing=(226, 150, 16), beak=(255, 116, 20), belly=(255, 226, 120), sparkle=True),
    'ninja': dict(body=(84, 80, 108), wing=(56, 52, 78), beak=(255, 150, 40), belly=(122, 118, 148)),
    'swamp': dict(body=(146, 184, 84), wing=(98, 138, 62), beak=(236, 160, 64), belly=(200, 220, 140)),
}

POSES = {
    'stand': dict(body=(-6, 14, 56, 44), head=(38, -36), wing=-6, far=None, feet='stand', eyes='normal',
                  beak='closed'),
    'blink': dict(body=(-6, 15, 57, 43), head=(38, -35), wing=-6, far=None, feet='stand', eyes='blink',
                  beak='closed'),
    'crouch': dict(body=(-6, 24, 62, 36), head=(40, -22), wing=-10, far=None, feet='stand', eyes='determined',
                   beak='closed'),
    'flap_up': dict(body=(-6, 10, 56, 44), head=(38, -40), wing=80, far=95, feet='dangle', eyes='determined',
                    beak='open'),
    'flap_mid': dict(body=(-6, 12, 56, 44), head=(38, -38), wing=22, far=32, feet='dangle', eyes='determined',
                     beak='open'),
    'flap_down': dict(body=(-6, 14, 56, 44), head=(38, -36), wing=-48, far=-38, feet='dangle', eyes='determined',
                      beak='open'),
    'dive': dict(body=(-2, 8, 64, 36), head=(54, -18), wing=4, far=None, feet='tuck', eyes='squint',
                 beak='closed'),
    'panic': dict(body=(-6, 12, 56, 44), head=(38, -38), wing=68, far=84, feet='dangle', eyes='wide', beak='open',
                  extra='sweat'),
    'wet': dict(body=(-6, 16, 57, 42), head=(38, -32), wing=-24, far=None, feet='stand', eyes='spiral', beak='open',
                extra='drops'),
    'happy': dict(body=(-6, 12, 56, 44), head=(38, -38), wing=58, far=70, feet='stand', eyes='happy',
                  beak='smile'),
}

# story-only poses: the classic duck's 'sad', and the old coach (grey-brown feathers, bushy white brows, wispy
# beard, black belt, cane). Their sprites are named by pose ('old_sit', 'duck_yellow_sad').
OLD_SKIN = dict(body=(204, 194, 178), wing=(160, 148, 134), beak=(226, 150, 76), belly=(234, 226, 210))
SIT = (-4, 16, 58, 44)
EXTRA_POSES = {
    'sad': dict(body=(-6, 18, 57, 42), head=(36, -28), wing=-22, far=None, feet='stand', eyes='sad', beak='closed',
                extra='tear'),
    'snug': dict(body=(-6, 14, 56, 44), head=(38, -36), wing=-6, far=None, feet='stand', eyes='happy', beak='smile'),
    # the coach's new pupil wears a white belt
    'pupil': dict(body=(-6, 12, 56, 44), head=(38, -38), wing=58, far=70, feet='stand', eyes='happy', beak='smile',
                  belt=True),
    'pupil_crouch': dict(body=(-6, 24, 62, 36), head=(40, -22), wing=-10, far=None, feet='stand', eyes='determined',
                         beak='closed', belt=True),
    'old_sit': dict(body=SIT, head=(40, -30), wing=-10, far=None, feet='sit', eyes='sleepy', beak='closed', cane='plant'),
    'old_talk': dict(body=SIT, head=(42, -34), wing=58, far=None, feet='sit', eyes='brow', beak='open', cane='plant'),
    'old_cheer': dict(body=SIT, head=(40, -36), wing=62, far=104, feet='sit', eyes='happy', beak='smile', cane='up'),
    'old_sigh': dict(body=SIT, head=(40, -22), wing=-16, far=None, feet='sit', eyes='blink', beak='closed', cane='plant',
                     extra='sweat'),
    'old_stand': dict(body=(-4, 12, 58, 44), head=(40, -34), wing=-10, far=None, feet='stand', eyes='sleepy',
                      beak='closed', cane='plant'),
    'old_proud': dict(body=(-4, 12, 58, 44), head=(40, -36), wing=34, far=None, feet='stand', eyes='happy',
                      beak='smile', cane='plant'),
    'old_go': dict(body=(-4, 12, 58, 44), head=(42, -38), wing=58, far=None, feet='stand', eyes='brow', beak='open',
                   cane='plant'),
}

# the swimming game: flat in the water, feet paddling apart and together
SWIM_POSES = {
    'swim1': dict(body=(-4, 10, 61, 39), head=(46, -30), wing=0, far=None, feet='apart', eyes='determined', beak='closed'),
    'swim2': dict(body=(-4, 10, 61, 39), head=(46, -30), wing=10, far=None, feet='together', eyes='determined',
                  beak='closed'),
}

# the bike game: sitting on the bike of make_bike(), a wing on the handlebar, the feet going round with the pedals
RIDER_UP, RIDER_FORE, CRANK = 52, -8, (-2, 43)     # his middle above and ahead of the bike's anchor; the pedals' axle from that anchor
RIDE_POSES = {
    'ride1': dict(body=(-4, 10, 58, 42), head=(42, -34), wing='hold', far=None, feet='pedal', pedal=40, eyes='determined', beak='closed'),
    'ride2': dict(body=(-4, 10, 58, 42), head=(42, -34), wing='hold', far=None, feet='pedal', pedal=130, eyes='determined', beak='closed'),
}

WING = [(8, -10), (-12, -20), (-38, -18), (-60, -8), (-72, 2), (-58, 4), (-62, 12), (-46, 10), (-46, 18),
        (-30, 14), (-26, 22), (-10, 16), (8, 10)]
HOLD = [(-16, -10), (4, -18), (24, -10), (42, 10), (56, 18), (60, 29), (50, 37), (38, 33), (33, 39), (22, 31), (15, 35), (4, 22),
        (-12, 12)]
FOOT = [(-6, -5), (10, -6), (16, 0), (12, 2), (14, 6), (6, 5), (4, 9), (-6, 6)]
UB = [(20, -8), (44, -12), (62, -8), (67, 0), (60, 5), (22, 6)]
LB = [(22, 6), (58, 6), (54, 14), (26, 16)]
TAIL = [(-40, -34), (-82, -44), (-64, -26), (-80, -18), (-52, 4)]
TUFTS = [[(-10, -28), (-20, -50), (-2, -32)], [(-2, -32), (-4, -56), (8, -32)], [(6, -30), (16, -48), (14, -26)]]


def near_wing(d, T, shoulder, rot, col):
    hold = rot == 'hold'
    rot = 0 if hold else rot
    q = xform(HOLD if hold else WING, ox=shoulder[0], oy=shoulder[1], rot=rot)
    shape(d, T(q), col, w=6, amp=1.2)
    for a, b in (((4, -4), (34, 18)), ((0, 8), (16, 22))) if hold else (((-6, -4), (-40, 4)), ((-8, 4), (-28, 12))):
        seg = xform([a, b], ox=shoulder[0], oy=shoulder[1], rot=rot)
        stroke(d, T(seg), 3, dark(col, 0.3), amp=0.3)


def karate_belt(d, T, bx, by, brx, bry, col):
    """A karate belt: a band round the middle of the belly (bowing with it, kept inside the body outline),
    the knot on the front and two short tails, all well above the legs."""
    c = lambda x: 8 * (x / brx) ** 2
    lim = lambda y: brx * math.sqrt(max(0.0, 1 - (y / bry) ** 2)) - 3
    xs = np.linspace(-brx, brx, 16)
    edge = lambda y0, x: (bx + max(-lim(y0 + c(x)), min(lim(y0 + c(x)), x)), by + y0 + c(x))
    shape(d, T([edge(-4, x) for x in xs] + [edge(12, x) for x in xs[::-1]]), col, w=4, amp=0.3)
    seam = mix(col, (150, 140, 160), 0.5)
    stroke(d, T([edge(4, x) for x in xs]), 2, seam, amp=0.2)
    for tail in ([(34, 10), (21, 25), (30, 32), (43, 14)], [(40, 12), (47, 31), (57, 26), (49, 9)]):
        shape(d, T([(bx + x, by + y) for x, y in tail]), col, w=4, amp=0.3)
    shape(d, T(rrect(bx + 31, by - 3, bx + 51, by + 17, 6)), col, w=4, amp=0.2)
    stroke(d, T([(bx + 36, by + 3), (bx + 46, by + 3)]), 3, seam, amp=0)


def draw_duck(skin, pose):
    old = skin == 'old'
    S = OLD_SKIN if old else SKINS[skin]
    p = {**POSES, **EXTRA_POSES, **SWIM_POSES, **RIDE_POSES}[pose]
    C = 160 if old else 130
    img, d = canvas(2 * C + 10, 2 * C + 10)

    def T(pts):
        return [(x + C, y + C + 10) for x, y in pts]

    bx, by, brx, bry = p['body']
    hx, hy = p['head']
    shoulder = (bx + 8, by - 8)
    _seed[0] = ((list(POSES) + list(EXTRA_POSES) + list(SWIM_POSES) + list(RIDE_POSES)).index(pose) * 131 + 7) * 10   # same wobble for every skin

    # far wing (behind body)
    if p['far'] is not None:
        q = xform(WING, ox=shoulder[0] + 10, oy=shoulder[1] - 10, rot=p['far'], sx=0.92, sy=0.92)
        shape(d, T(q), dark(S['wing'], 0.18), w=6, amp=1.2)

    # feet (behind body)
    feet = []
    if p['feet'] == 'stand':
        feet = [((bx - 14, by + bry + 6), 0), ((bx + 16, by + bry + 8), 0)]
    elif p['feet'] == 'dangle':
        feet = [((bx - 30, by + bry + 4), 62), ((bx - 10, by + bry + 10), 52)]
    elif p['feet'] == 'apart':
        feet = [((bx - 40, by + bry - 2), 118), ((bx + 14, by + bry + 8), 40)]
    elif p['feet'] == 'together':
        feet = [((bx - 22, by + bry + 5), 92), ((bx - 4, by + bry + 9), 78)]
    elif p['feet'] == 'tuck':
        feet = [((bx - brx - 4, by + 12), 160), ((bx - brx + 8, by + 22), 170)]
    elif p['feet'] == 'sit':                       # legs dangling over the front of a bucket
        feet = [((bx + 26, by + bry + 24), 24), ((bx + 46, by + bry + 18), 18)]
    elif p['feet'] == 'pedal':                     # the far foot first
        ax, ay, a = CRANK[0] - RIDER_FORE, CRANK[1] + RIDER_UP, math.radians(p['pedal'])
        feet = [((ax + k * math.cos(a), ay + k * math.sin(a)), 0) for k in (-17, 17)]
        for (fx, fy), _ in feet:
            outlined_stroke(d, T([(ax, ay), (fx, fy + 6)]), 5, (196, 200, 214), 11, amp=0)
    for (fx, fy), rot in feet:
        if p['feet'] == 'stand':
            outlined_stroke(d, T([(fx, fy - 18), (fx, fy - 2)]), 7, S['beak'], 13, amp=0.4)
        if p['feet'] == 'sit':
            outlined_stroke(d, T([(fx - 8, fy - 30), (fx, fy - 2)]), 7, S['beak'], 13, amp=0.4)
        if p['feet'] == 'pedal':                   # hip, knee, foot
            hy_ = by + bry - 8
            outlined_stroke(d, T([(bx + 4, hy_), ((bx + 4 + fx) / 2 + 15, (hy_ + fy) / 2 - 2), (fx, fy - 2)]), 7, S['beak'], 13, amp=0.4)
        q = xform(FOOT, ox=fx, oy=fy, rot=rot)
        shape(d, T(q), S['beak'], w=5, amp=0.8)

    # body + tail + head + tufts as one blob
    body = ellipse_pts(bx, by, brx, bry, 48)
    tail = [(bx + x, by + y) for x, y in TAIL]
    headc = circle(hx, hy, 33, 40)
    wisp = [[(-6, -30), (-4, -46), (6, -56), (16, -52), (12, -46), (6, -48), (4, -32)]]   # old: one last curl
    tufts = [[(hx + x, hy + y) for x, y in t] for t in (wisp if old else TUFTS)]
    union(d, [T(body), T(tail), T(headc)] + [T(t) for t in tufts], S['body'], w=7, amp=1.6, step=5)
    if S.get('head'):
        fillpoly(d, T(circle(hx, hy, 31, 40)), S['head'])
        for t in tufts:
            fillpoly(d, T(xform(t, sx=0.75, sy=0.75, px=hx, py=hy - 30)), S['head'])
        stroke(d, T(arc(hx, hy, 30, 30, 70, 140, 8)), 6, (255, 255, 255), amp=0.4)
    fillpoly(d, T(ellipse_pts(bx + 10, by + 14, brx * 0.55, bry * 0.42, 30)), S['belly'])
    fillpoly(d, T(ellipse_pts(hx - 8, hy + 16, 9, 6, 16)), (255, 150, 160))
    if S.get('sparkle'):
        for sx_, sy_, r in ((bx - 26, by - 6, 11), (bx + 18, by + 22, 8)):
            q = [(0, -r), (r * 0.3, -r * 0.3), (r, 0), (r * 0.3, r * 0.3), (0, r), (-r * 0.3, r * 0.3), (-r, 0),
                 (-r * 0.3, -r * 0.3)]
            shape(d, T(move(q, sx_, sy_)), (255, 255, 230), w=3, amp=0.3)

    if old or p.get('belt'):
        karate_belt(d, T, bx, by, brx, bry, (62, 58, 78) if old else (250, 248, 238))   # coach black, pupil white

    # eyes
    e1, e2 = (hx + 2, hy - 14), (hx + 22, hy - 18)
    mode = p['eyes']
    if mode in ('normal', 'determined', 'squint', 'wide', 'spiral', 'sad', 'sleepy', 'brow'):
        ry1, ry2 = (14, 12)
        rx1, rx2 = (11, 9)
        if mode == 'squint':
            ry1, ry2 = 8, 7
        if mode == 'wide':
            rx1, ry1, rx2, ry2 = 13, 16, 11, 14
        if mode == 'sleepy':
            rx1, ry1, rx2, ry2 = 10, 10, 8, 9
        for (ex, ey), rx, ry in ((e1, rx1, ry1), (e2, rx2, ry2)):
            shape(d, T(ellipse_pts(ex, ey, rx, ry, 24)), WHITE, w=4, amp=0.5)
        if mode == 'spiral':
            for (ex, ey), r in ((e1, 9), (e2, 7)):
                sp = [(ex + (r * t / 12.0) * math.cos(t), ey + (r * t / 12.0) * math.sin(t))
                      for t in np.linspace(0.5, 12, 30)]
                stroke(d, T(sp), 3, INK, amp=0)
        else:
            if mode == 'wide':
                pups = [((e1[0], e1[1]), 3.5), ((e2[0], e2[1]), 3)]
            else:
                dy = 3 if mode in ('determined', 'squint') else 5 if mode in ('sad', 'sleepy') else 2
                pups = [((e1[0] + 4, e1[1] + dy), 5.5), ((e2[0] + 3, e2[1] + dy), 4.5)]
            for (px_, py_), r in pups:
                fillpoly(d, T(circle(px_, py_, r, 14)), INK)
                if mode != 'wide':
                    fillpoly(d, T(circle(px_ - 2, py_ - 2, 1.8, 8)), WHITE)
        if mode == 'sleepy':     # heavy old lids over the top half
            for (ex, ey), rx, ry in ((e1, rx1, ry1), (e2, rx2, ry2)):
                lid = [(ex + rx * math.cos(a), ey + ry * math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, 12)]
                fillpoly(d, T(lid + [(ex + rx, ey + 1), (ex - rx, ey + 1)]), S['body'])
                stroke(d, T([(ex - rx - 2, ey + 1), (ex + rx + 2, ey)]), 4, INK, amp=0.2)
        if mode in ('determined', 'squint'):
            top1 = e1[1] - (ry1 + 6)
            top2 = e2[1] - (ry2 + 6)
            stroke(d, T([(e1[0] - 11, top1 - 4), (e1[0] + 8, top1 + 3)]), 5, INK, amp=0.3)
            stroke(d, T([(e2[0] - 7, top2 - 3), (e2[0] + 9, top2 + 3)]), 5, INK, amp=0.3)
        if mode == 'sad':        # brows lifted at the middle
            top1 = e1[1] - (ry1 + 6)
            top2 = e2[1] - (ry2 + 6)
            stroke(d, T([(e1[0] - 11, top1 + 3), (e1[0] + 8, top1 - 4)]), 5, INK, amp=0.3)
            stroke(d, T([(e2[0] - 7, top2 - 3), (e2[0] + 9, top2 + 4)]), 5, INK, amp=0.3)
    elif mode == 'blink':
        for (ex, ey), r in ((e1, 9), (e2, 7)):
            stroke(d, T([(ex - r, ey), (ex, ey + 4), (ex + r, ey)]), 4, INK, amp=0.3)
    elif mode == 'happy':
        for (ex, ey), r in ((e1, 9), (e2, 7)):
            stroke(d, T([(ex - r, ey + 4), (ex, ey - 6), (ex + r, ey + 4)]), 5, INK, amp=0.3)
    if old:   # bushy white brows (droopy when calm, lifted when talking or cheering), crow's feet
        up = 6 if mode in ('brow', 'happy') else 0
        for (ex, ey), s_ in ((e1, 1.0), (e2, 0.85)):
            top = ey - 17 - up
            brow = [(ex - 16 * s_, top + 9), (ex - 10 * s_, top - 1), (ex - 2, top - 5), (ex + 6 * s_, top - 4),
                    (ex + 12 * s_, top + 1), (ex + 5 * s_, top + 2), (ex + 2, top + 6), (ex - 5 * s_, top + 3),
                    (ex - 9 * s_, top + 9)]
            shape(d, T(brow), (252, 252, 248), w=4, amp=0.4)
        for dy_ in (-2, 4):
            stroke(d, T([(e1[0] - 14, e1[1] + dy_), (e1[0] - 21, e1[1] + dy_ * 1.6)]), 2, INK, amp=0)

    # beak
    ub = [(hx + x, hy + y + 6) for x, y in UB]     # bill points are relative to the head centre
    lb = [(hx + x, hy + y + 6) for x, y in LB]
    if p['beak'] in ('open', 'smile'):
        open_a = 16 if p['beak'] == 'open' else 8
        low_a = 22 if p['beak'] == 'open' else 14
        fillpoly(d, T(ellipse_pts(hx + 40, hy + 13, 22, 10 if p['beak'] == 'open' else 7, 20)), (150, 30, 44))
        fillpoly(d, T(ellipse_pts(hx + 36, hy + 17, 10, 4, 12)), (255, 120, 140))
        ub = xform(ub, rot=-open_a, px=hx + 20, py=hy + 5)
        lb = xform(lb, rot=low_a, px=hx + 22, py=hy + 12)
    shape(d, T(lb), dark(S['beak'], 0.12), w=5, amp=0.8)
    shape(d, T(ub), S['beak'], w=5, amp=0.8)
    nx = sum(x for x, _ in ub) / len(ub) - 2
    ny = sum(y for _, y in ub) / len(ub) - 3
    fillpoly(d, T(circle(nx, ny, 2.2, 8)), INK)
    if old:   # wispy beard under the bill
        bt = max(y for _, y in lb)
        shape(d, T([(hx + 12, bt - 6), (hx + 36, bt - 6), (hx + 33, bt + 8), (hx + 29, bt + 22), (hx + 25, bt + 14),
                    (hx + 21, bt + 34), (hx + 17, bt + 12), (hx + 13, bt + 4)]),
              (244, 242, 236), w=4, amp=0.4)

    # the coach's bamboo cane: raised in his wing tip (the wing covers the grip) or planted in front of him
    cane, wood = p.get('cane'), (164, 112, 64)
    if cane == 'up':
        gx, gy = xform([(-58, 0)], ox=shoulder[0], oy=shoulder[1], rot=p['wing'])[0]
        outlined_stroke(d, T([(gx - 5, gy + 30), (gx + 5, gy - 62)] + arc(gx + 14, gy - 62, 9, 10, 180, 360, 8)[1:]),
                        7, wood, 13, amp=0.3)
    near_wing(d, T, shoulder, p['wing'], S['wing'])
    if cane == 'plant':
        gy = by + bry + (54 if p['feet'] == 'sit' else 15)           # bucket height / standing feet
        outlined_stroke(d, T([(bx + 82, gy), (bx + 72, by + 12)] + arc(bx + 81, by + 12, 9, 10, 180, 360, 8)[1:]
                             + [(bx + 90, by + 20)]), 7, wood, 13, amp=0.3)
        for k in (0.35, 0.65):
            stroke(d, T([(bx + 70 + 10 * k, by + 12 + (gy - by - 12) * k), (bx + 84 + 10 * k, by + 12 + (gy - by - 12) * k)]),
                   3, INK, amp=0)

    # extras
    if p.get('extra') == 'sweat':
        for dx, dy in ((-34, -34), (-46, -12)):
            q = [(0, -10), (6, 2), (4, 8), (-4, 8), (-6, 2)]
            shape(d, T(move(q, hx + dx, hy + dy)), (160, 220, 255), w=3, amp=0.3)
    if p.get('extra') == 'drops':
        for dx, dy in ((-64, -20), (60, 10), (-40, -70), (30, -84)):
            q = [(0, -10), (6, 2), (4, 8), (-4, 8), (-6, 2)]
            shape(d, T(move(q, bx + dx, by + dy)), (160, 220, 255), w=3, amp=0.3)
    if p.get('extra') == 'tear':
        q = [(0, -10), (6, 2), (4, 8), (-4, 8), (-6, 2)]
        shape(d, T(move(q, e1[0] - 2, e1[1] + 22)), (160, 220, 255), w=3, amp=0.3)

    # how far below the anchor the sprite rests on the floor (a sitter rests on its bottom)
    foot = by + bry if p['feet'] == 'sit' else max([y for (fx, fy), r in feet for y in [fy + 9]] + [by + bry])
    return img, C, C + 10, (hx, hy), (bx, by), foot


def make_ducks():
    heads, bodies, feet = {}, {}, {}

    def duck(skin, pose, name):
        img, ax, ay, heads[pose], bodies[pose], feet[pose] = draw_duck(skin, pose)
        add('duck', name, img, ax, ay)
    for skin in SKINS:
        for pose in POSES:
            duck(skin, pose, 'duck_%s_%s' % (skin, pose))
    for pose in EXTRA_POSES:
        old = pose.startswith('old')
        duck('old' if old else 'yellow', pose, pose if old else 'duck_yellow_' + pose)
    for poses in (SWIM_POSES, RIDE_POSES):
        with own_seed('swim'):
            for skin in SKINS:
                for pose in poses:
                    duck(skin, pose, 'duck_%s_%s' % (skin, pose))
    META['duck'] = dict(head=heads, body=bodies, foot=feet, poses=list(POSES) + list(SWIM_POSES) + list(RIDE_POSES), skins=list(SKINS))


# ================================================================== THINGS TO WEAR
def make_wear():
    # name: '<slot>_<id>' as in src/items.js. (0, 0) is the middle of his head, for the back slot the middle of his body.
    # A second drawing called name + '2' makes it move.
    def wear(name, fn):
        img, d = canvas(280, 280)
        H = (160, 160)

        def T(pts):
            return [(x + H[0], y + H[1]) for x, y in pts]
        fn(d, T)
        add('duck', name, img, H[0], H[1])

    def party(d, T):
        L, Rr, A = (-24, -26), (18, -34), (-12, -100)
        shape(d, T([L, Rr, A]), (120, 200, 255), w=6, amp=1)
        for t0, t1 in ((0.22, 0.38), (0.56, 0.7)):
            q = [(L[0] + (A[0] - L[0]) * t0, L[1] + (A[1] - L[1]) * t0),
                 (Rr[0] + (A[0] - Rr[0]) * t0, Rr[1] + (A[1] - Rr[1]) * t0),
                 (Rr[0] + (A[0] - Rr[0]) * t1, Rr[1] + (A[1] - Rr[1]) * t1),
                 (L[0] + (A[0] - L[0]) * t1, L[1] + (A[1] - L[1]) * t1)]
            fillpoly(d, T(q), (255, 120, 180))
        brush(d, T(wobble([L, Rr, A], True, 1)), 6, INK, closed=True)
        union(d, [T(circle(A[0], A[1] - 4, 11, 16)), T(circle(A[0] - 8, A[1] + 2, 8, 12)),
                  T(circle(A[0] + 8, A[1] + 2, 8, 12))], (255, 230, 80), w=5, amp=0.8)

    def shades(d, T):
        stroke(d, T([(-30, -12), (-10, -14)]), 5, INK, amp=0.3)
        shape(d, T(rrect(-12, -24, 16, -4, 6)), (34, 30, 44), w=4, amp=0.5)
        shape(d, T(rrect(14, -28, 36, -10, 6)), (34, 30, 44), w=4, amp=0.5)
        stroke(d, T([(-6, -18), (2, -20)]), 3, (220, 220, 240), amp=0)
        stroke(d, T([(19, -22), (25, -24)]), 3, (220, 220, 240), amp=0)

    def swimcap(d, T):
        dome = arc(0, -20, 38, 30, 180, 360, 30)
        shape(d, T(dome), (232, 64, 64), w=6, amp=1)
        band = arc(0, -20, 38, 30, 200, 340, 20) + arc(0, -20, 30, 22, 340, 200, 20)
        fillpoly(d, T(band), (255, 255, 255))
        brush(d, T(wobble(dome, True, 1)), 6, INK, closed=True)
        shape(d, T(circle(0, -50, 6, 10)), (255, 255, 255), w=4, amp=0.3)

    def snorkel(d, T):
        outlined_stroke(d, T([(-22, -10), (-36, -26), (-38, -78)]), 11, (255, 214, 40), 21, amp=0.5)
        shape(d, T(rrect(-46, -92, -28, -76, 5)), (255, 120, 40), w=4, amp=0.4)
        stroke(d, T([(-34, -20), (36, -22)]), 8, (40, 120, 200), amp=0.5)
        shape(d, T(ellipse_pts(12, -18, 26, 16, 30)), (40, 120, 200), w=5, amp=0.6)
        fillpoly(d, T(ellipse_pts(12, -18, 19, 10, 24)), (176, 232, 255))
        stroke(d, T([(2, -22), (10, -25)]), 3, (255, 255, 255), amp=0)

    def pirate(d, T):
        crown = [(-36, -28), (-28, -64), (0, -76), (26, -66), (34, -32)]
        shape(d, T(crown), (44, 40, 52), w=6, amp=1)
        shape(d, T([(-56, -34), (-34, -26), (-36, -18), (-58, -24)]), (44, 40, 52), w=5, amp=0.6)
        shape(d, T([(54, -40), (32, -30), (34, -22), (56, -30)]), (44, 40, 52), w=5, amp=0.6)
        stroke(d, T([(-34, -32), (32, -36)]), 5, (255, 204, 60), amp=0.5)
        for a, b in (((-10, -62), (10, -44)), ((10, -62), (-10, -44))):
            stroke(d, T([a, b]), 5, (255, 255, 255), amp=0)
        shape(d, T(circle(0, -56, 8, 14)), (255, 255, 255), w=3, amp=0.3)
        fillpoly(d, T(circle(-3, -57, 2, 6)), INK)
        fillpoly(d, T(circle(3, -57, 2, 6)), INK)

    def crown(d, T):
        q = [(-30, -26), (-34, -74), (-18, -52), (-2, -84), (12, -54), (28, -78), (28, -26)]
        shape(d, T(q), (255, 204, 50), w=6, amp=1)
        stroke(d, T([(-30, -36), (28, -36)]), 4, (226, 160, 30), amp=0.5)
        shape(d, T(circle(-2, -50, 6, 12)), (232, 52, 72), w=3, amp=0.3)
        shape(d, T(circle(-20, -46, 4, 10)), (70, 140, 255), w=3, amp=0.3)
        shape(d, T(circle(16, -46, 4, 10)), (70, 210, 120), w=3, amp=0.3)
        fillpoly(d, T(circle(-24, -64, 2.5, 8)), (255, 250, 210))

    def propeller(frame):
        def fn(d, T):
            stroke(d, T([(0, -54), (0, -70)]), 5, INK, amp=0)
            if frame == 0:
                shape(d, T(ellipse_pts(-16, -72, 18, 6, 20)), (120, 200, 255), w=4, amp=0.4)
                shape(d, T(ellipse_pts(16, -72, 18, 6, 20)), (255, 230, 80), w=4, amp=0.4)
            else:
                shape(d, T(ellipse_pts(0, -72, 9, 6, 16)), (120, 200, 255), w=4, amp=0.4)
            shape(d, T(circle(0, -72, 4, 8)), (232, 64, 64), w=3, amp=0)
            dome = arc(-2, -26, 35, 28, 180, 360, 30)
            shape(d, T(dome), (232, 64, 64), w=6, amp=1)
            fillpoly(d, T([(-2, -26)] + arc(-2, -26, 35, 28, 240, 300, 8)), (255, 214, 40))
            fillpoly(d, T([(-2, -26)] + arc(-2, -26, 35, 28, 300, 360, 8)), (70, 140, 255))
            brush(d, T(wobble(dome, True, 1)), 6, INK, closed=True)
            stroke(d, T([(-38, -26), (34, -26)]), 6, INK, amp=0.3)
        return fn

    wear('hat_party', party)
    wear('face_shades', shades)
    wear('hat_swimcap', swimcap)
    wear('face_snorkel', snorkel)
    wear('hat_pirate', pirate)
    wear('hat_crown', crown)
    wear('hat_propeller', propeller(0))
    wear('hat_propeller2', propeller(1))

    def headband(frame):                          # a karate headband, its ends flying
        def fn(d, T):
            f = 7 if frame else 0
            for end in ([(-30, -16), (-50, -30 + f), (-70, -24 + f), (-66, -14 + f), (-48, -18 + f), (-32, -6)],
                        [(-30, -12), (-46, -4 - f), (-60, 8 - f), (-50, 14 - f), (-40, 6 - f), (-28, -2)]):
                shape(d, T(end), (206, 48, 52), w=5, amp=0.5)
            outlined_stroke(d, T([(-31, -11), (-24, -24), (-10, -33), (8, -37), (26, -31)]), 9, (232, 64, 64), 18, amp=0.3)
            shape(d, T(circle(-31, -11, 7, 12)), (232, 64, 64), w=4, amp=0.2)
        return fn

    def bowtie(d, T):
        for side in (-1, 1):
            shape(d, T([(2, 34), (2 + side * 29, 18), (2 + side * 31, 34), (2 + side * 29, 51)]), (126, 92, 214), w=5, amp=0.6)
            for x, y in ((14, 30), (23, 40), (24, 27)):
                fillpoly(d, T(circle(2 + side * x, y, 2.6, 8)), (255, 224, 120))
        shape(d, T(rrect(-6, 26, 10, 43, 5)), (160, 130, 240), w=4, amp=0.2)

    def medal(d, T):
        for a in ((-27, 18), (19, 27)):
            outlined_stroke(d, T([a, (-4, 48)]), 9, (70, 140, 235), 17, amp=0.2)
        shape(d, T(circle(-4, 60, 17, 22)), (255, 206, 56), w=5, amp=0.4)
        pts = []
        for i in range(10):
            a, r = -math.pi / 2 + i * math.pi / 5, 10 if i % 2 == 0 else 4.5
            pts.append((-4 + r * math.cos(a), 60 + r * math.sin(a)))
        fillpoly(d, T(pts), (255, 246, 190))

    def cape(frame):                              # flows off his back, behind the tail
        def fn(d, T):
            f = 10 if frame else 0
            edge = [(-96, -66 + f), (-120, -52 + f), (-112, -30), (-126, -8 - f), (-112, 12), (-118, 34 - f), (-92, 40)]
            shape(d, T([(30, -34), (-4, -54), (-52, -62 + f * 0.5)] + edge + [(-40, 34), (10, 10)]), (214, 52, 66), w=6, amp=1)
            for a, b in (((-60, -44), (-104, -34 + f * 0.6)), ((-62, 14), (-104, 18 - f * 0.6))):
                stroke(d, T([a, b]), 4, (158, 34, 54), amp=0.6)
        return fn

    def rocket(frame):                            # strapped to his back, nose forward
        def fn(d, T):
            def P(pts):
                return T(xform(pts, ox=-24, oy=-66, rot=-12))
            L = 44 if frame else 30
            shape(d, P([(-44, -11), (-44 - L * 0.6, -13), (-46 - L, 0), (-44 - L * 0.6, 13), (-44, 11)]), (255, 140, 40), w=5, amp=0.5)
            fillpoly(d, P([(-44, -6), (-44 - L * 0.55, 0), (-44, 6)]), (255, 232, 110))
            shape(d, P([(-40, -12), (-54, -32), (-18, -14)]), (214, 52, 66), w=5, amp=0.4)
            shape(d, P(rrect(-46, -15, 26, 15, 7)), (238, 240, 248), w=6, amp=0.5)
            shape(d, P([(24, -16), (46, -9), (56, 0), (46, 9), (24, 16)]), (214, 52, 66), w=6, amp=0.4)
            shape(d, P(circle(4, -2, 7, 14)), (130, 206, 255), w=4, amp=0.2)
            stroke(d, P([(-30, -15), (-30, 15)]), 5, (70, 140, 235), amp=0)
        return fn

    def helmet(d, T):
        outlined_stroke(d, T([(-24, -22), (-12, 20), (8, 31)]), 4, (70, 66, 86), 9, amp=0.3)             # strap
        dome = [(-40, -25)] + arc(-2, -29, 40, 35, 180, 350, 26) + [(42, -31), (34, -28), (-20, -21)]
        shape(d, T(dome), (72, 190, 130), w=6, amp=0.8)
        for x, y, r in ((-24, -45, -38), (-4, -53, -10), (16, -49, 20)):                                  # vents
            shape(d, T(xform(rrect(-4, -8, 5, 10, 4), ox=x, oy=y, rot=-r)), (30, 92, 70), w=3, amp=0.2)
        stroke(d, T([(-35, -29), (-4, -31), (34, -36)]), 5, (236, 250, 240), amp=0.3)

    for name, fn in dict(hat_helmet=helmet, hat_headband=headband(0), hat_headband2=headband(1), neck_bowtie=bowtie, neck_medal=medal,
                         back_cape=cape(0), back_cape2=cape(1), back_rocket=rocket(0), back_rocket2=rocket(1)).items():
        with own_seed(name):
            wear(name, fn)


# ================================================================== ICONS
def make_icons():
    def icon(name, fn, w=72, h=72):
        img, d = canvas(w, h)
        fn(d)
        add('ui', 'ic_' + name, img, w / 2, h / 2)

    icon('play', lambda d: shape(d, [(22, 14), (58, 36), (22, 58)], (110, 210, 80), w=6, amp=1))

    def bag(d):
        stroke(d, arc(36, 28, 12, 14, 180, 360, 12), 6, INK, amp=0.3)
        shape(d, [(14, 28), (58, 28), (62, 62), (10, 62)], (240, 120, 70), w=6, amp=1)
        stroke(d, [(24, 40), (48, 40)], 4, (255, 210, 120), amp=0.4)
    icon('bag', bag)

    def gear(d):
        pts = []
        for i in range(32):
            a = 2 * math.pi * i / 32
            r = 29 if (i % 4) in (0, 1) else 21
            pts.append((36 + r * math.cos(a), 36 + r * math.sin(a)))
        shape(d, pts, (226, 226, 236), w=6, amp=0.6)
        shape(d, circle(36, 36, 9, 16), (120, 120, 146), w=5, amp=0.3)
    icon('gear', gear)

    def tv(d):
        stroke(d, [(30, 18), (20, 6)], 4, INK, amp=0)
        stroke(d, [(42, 18), (52, 6)], 4, INK, amp=0)
        shape(d, rrect(8, 18, 64, 60, 8), (70, 64, 90), w=5, amp=0.8)
        fillpoly(d, rrect(15, 25, 57, 53, 4), (150, 225, 255))
        shape(d, [(30, 30), (44, 39), (30, 48)], (110, 210, 80), w=3, amp=0.3)
    icon('tv', tv)

    def home(d):
        shape(d, [(10, 36), (36, 12), (62, 36), (54, 36), (54, 62), (18, 62), (18, 36)], (255, 220, 120), w=6, amp=0.8)
        shape(d, rrect(29, 42, 43, 62, 3), (170, 100, 60), w=4, amp=0.3)
    icon('home', home)

    def pause(d):
        shape(d, rrect(18, 14, 30, 58, 4), (255, 255, 255), w=5, amp=0.4)
        shape(d, rrect(42, 14, 54, 58, 4), (255, 255, 255), w=5, amp=0.4)
    icon('pause', pause)

    def sound(d):
        shape(d, [(10, 28), (24, 28), (40, 14), (40, 58), (24, 44), (10, 44)], (255, 255, 255), w=5, amp=0.6)
        stroke(d, arc(42, 36, 10, 12, -50, 50, 8), 5, INK, amp=0)
        stroke(d, arc(42, 36, 20, 22, -50, 50, 10), 5, INK, amp=0)
    icon('sound', sound)

    def music(d):
        stroke(d, [(42, 50), (42, 12)], 6, INK, amp=0.3)
        shape(d, [(42, 12), (60, 20), (60, 32), (42, 24)], (255, 255, 255), w=5, amp=0.4)
        shape(d, ellipse_pts(32, 52, 12, 9, 18), (255, 255, 255), w=5, amp=0.4)
    icon('music', music)

    def vibe(d):
        shape(d, rrect(22, 8, 50, 64, 6), (90, 90, 112), w=5, amp=0.5)
        fillpoly(d, rrect(27, 15, 45, 52, 2), (150, 225, 255))
        stroke(d, [(12, 22), (8, 30), (12, 38), (8, 46)], 4, INK, amp=0)
        stroke(d, [(60, 22), (64, 30), (60, 38), (64, 46)], 4, INK, amp=0)
    icon('vibe', vibe)

    icon('check', lambda d: outlined_stroke(d, [(14, 38), (28, 52), (58, 18)], 9, (110, 210, 80), 19, amp=0.3))

    def star(d):
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = 30 if i % 2 == 0 else 13
            pts.append((36 + r * math.cos(a), 38 + r * math.sin(a)))
        shape(d, pts, (255, 214, 60), w=5, amp=0.6)
    icon('star', star)

    def retry(d):
        pts = arc(36, 36, 20, 20, -60, 230, 24)
        outlined_stroke(d, pts, 8, (255, 255, 255), 18, amp=0.3)
        tip = pts[0]
        shape(d, [(tip[0] - 2, tip[1] - 16), (tip[0] + 14, tip[1] + 2), (tip[0] - 10, tip[1] + 8)],
              (255, 255, 255), w=5, amp=0.3)
    icon('retry', retry)

    def hand(d):
        polys = [rrect(26, 6, 40, 44, 7), rrect(18, 34, 56, 70, 12), ellipse_pts(16, 48, 9, 7, 14),
                 rrect(38, 30, 50, 48, 6), rrect(46, 34, 58, 52, 6)]
        union(d, polys, (255, 255, 255), w=5, amp=0.6)
        stroke(d, [(40, 40), (40, 48)], 3, INK, amp=0)
        stroke(d, [(48, 44), (48, 52)], 3, INK, amp=0)
    icon('hand', hand, 76, 80)


# ================================================================== EGGS
EGGS = {
}  # (the rest of EGGS was not recovered)


def egg_pts(*a, **k):
    raise NotImplementedError('egg_pts: not recovered')


def render_egg(*a, **k):
    raise NotImplementedError('render_egg: not recovered')


def make_eggs(*a, **k):
    raise NotImplementedError('make_eggs: not recovered')


def make_title(*a, **k):
    raise NotImplementedError('make_title: not recovered')


def make_buttons(*a, **k):
    raise NotImplementedError('make_buttons: not recovered')


def make_panels(*a, **k):
    raise NotImplementedError('make_panels: not recovered')


def bread_shape(*a, **k):
    raise NotImplementedError('bread_shape: not recovered')


def make_kid(*a, **k):
    raise NotImplementedError('make_kid: not recovered')


def make_robo(*a, **k):
    raise NotImplementedError('make_robo: not recovered')


def make_story_props(*a, **k):
    raise NotImplementedError('make_story_props: not recovered')

def make_story_icons():
    def icon(name, fn):
        img, d = canvas(72, 72)
        fn(d)
        add('ui', 'ic_' + name, img, 36, 36)

    def fly(d):                                       # a raised wing: smooth front edge, four pointed feathers
        shape(d, [(52, 66), (63, 52), (66, 38), (60, 24), (47, 13), (28, 6), (5, 5), (19, 18), (8, 23), (25, 33), (16, 39),
                  (33, 46), (27, 53), (42, 58)], WHITE, w=4, amp=0)
        for a, b in (((19, 18), (46, 30)), ((25, 33), (50, 42)), ((33, 46), (53, 53))):
            stroke(d, [a, b], 3, (150, 160, 190), amp=0)
    icon('fly', fly)

    def swim(d):
        for y, c in ((28, (90, 170, 240)), (48, (60, 130, 220))):
            pts = [(x, y + 6 * math.sin((x - 6) / 60 * 2 * math.pi * 1.5)) for x in range(6, 67, 4)]
            outlined_stroke(d, pts, 7, c, 14, amp=0)
    icon('swim', swim)

    def bike(d):
        for cx in (18, 54):
            brush(d, circle(cx, 48, 14, 20), 6, INK, closed=True)
        stroke(d, [(18, 48), (32, 26), (50, 26), (54, 48), (36, 48), (18, 48)], 5, (232, 64, 64), amp=0)
        stroke(d, [(36, 48), (32, 26)], 5, (232, 64, 64), amp=0)
        stroke(d, [(26, 20), (38, 20)], 5, INK, amp=0)
        stroke(d, [(50, 26), (52, 16), (60, 16)], 5, INK, amp=0)
    icon('bike', bike)

    def wrestle(d):                                   # luchador mask
        shape(d, [(36, 6), (60, 18), (64, 44), (52, 64), (20, 64), (8, 44), (12, 18)], (230, 60, 70), w=5, amp=0.4)
        fillpoly(d, [(36, 8), (40, 30), (36, 34), (32, 30)], WHITE)
        for ex in (23, 49):
            shape(d, ellipse_pts(ex, 34, 10, 8, 16), WHITE, w=3, amp=0)
            fillpoly(d, circle(ex + 1, 35, 3, 8), INK)
        shape(d, ellipse_pts(36, 52, 15, 7, 16), (255, 156, 40), w=3, amp=0)       # his bill pokes out
        stroke(d, [(23, 53), (49, 53)], 2, INK, amp=0)
    icon('wrestle', wrestle)


def make_story_bgs():
    raise NotImplementedError('make_story_bgs: not recovered')


def pack_group(group, maxw=2048, pad=3):
    items = sorted(SPRITES[group].items(), key=lambda kv: (-kv[1][0].height, -kv[1][0].width))
    atlases = []
    cur = None

    def fresh():
        return dict(x=0, y=0, rowh=0, items=[])
    cur = fresh()
    atlases.append(cur)
    for name, (img, ax, ay) in items:
        w, h = img.size
        if cur['x'] + w > maxw:
            cur['x'] = 0
            cur['y'] += cur['rowh'] + pad
            cur['rowh'] = 0
        if cur['y'] + h > maxw:
            cur = fresh()
            atlases.append(cur)
        cur['items'].append((name, img, ax, ay, cur['x'], cur['y']))
        cur['x'] += w + pad
        cur['rowh'] = max(cur['rowh'], h)
    frames = {}
    files = {}
    for i, a in enumerate(atlases):
        H = a['y'] + a['rowh']
        W = max(it[4] + it[1].width for it in a['items'])
        sheet = Image.new('RGBA', (W, H), CLEAR)
        key = '%s%d' % (group, i)
        for name, img, ax, ay, x, y in a['items']:
            sheet.paste(img, (x, y), img)
            frames[name] = [key, x, y, img.width, img.height, round(ax, 1), round(ay, 1)]
        size, ncol = save_png(sheet, key + '.png')
        files[key] = 'assets/%s.png' % key
        print('  %-8s %4dx%-4d %6.1f KB  %d colours' % (key, W, H, size / 1024, ncol))
    return frames, files


def main():
    print('Drawing backgrounds...')
    make_sky()
    make_sea()
    make_city()
    make_wall()
    make_cliff()
    with own_seed('blocks'):
        make_blocks()
    print('Drawing sprites...')
    make_sun()
    make_clouds()
    make_sign()
    make_water_bits()
    make_ring()
    make_splash()
    make_bits()
    make_junk()
    make_bike()
    make_ducks()
    make_wear()
    make_icons()
    make_eggs()
    make_title()
    make_buttons()
    make_panels()
    print('Drawing the story...')
    make_kid()
    make_robo()
    make_story_props()
    make_story_icons()
    make_story_bgs()
    print('Packing atlases...')
    frames, files = {}, {}
    for group in ('game', 'duck', 'ui', 'story'):
        f, fl = pack_group(group)
        frames.update(f)
        files.update(fl)
    print('Fonts...')
    fonts = {}
    for key, cap in (('big', 84), ('small', 40)):
        atlas, info = make_font(cap)
        size, ncol = save_png(atlas, 'font_%s.png' % key)
        files['font_' + key] = 'assets/font_%s.png' % key
        info['img'] = 'font_' + key
        fonts[key] = info
        print('  font_%s %.1f KB' % (key, size / 1024))
    for name in ('sky', 'sea', 'city', 'wall', 'cliff', 'blocks', 'st_mansion', 'st_night'):
        files[name] = 'assets/%s.png' % name
    manifest = dict(images=files, frames=frames, nine=NINE, fonts=fonts, meta=META)
    with open(os.path.join(OUT, 'manifest.js'), 'w', encoding='utf-8') as fh:
        fh.write('/* generated by tools/make_art.py - do not edit */\nwindow.DDD_ASSETS = ')
        json.dump(manifest, fh, separators=(',', ':'))
        fh.write(';\n')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('Done. assets/ total %.1f KB' % (total / 1024))


if __name__ == '__main__':
    raise SystemExit('Parts of this tool were not recovered, so it cannot rebuild the original sheets (they are kept as they are).\n'
                     'Run tools/more_art.py to draw the new things.')
