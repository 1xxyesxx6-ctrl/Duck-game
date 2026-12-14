#!/usr/bin/env python3
"""Duck Dunk Diving - the new drawings, made after the original game: race day, the wrestling ring, the item pack.

Same style as the original art (it borrows the brushes of tools/art_kit.py), but into sheets of their own, so
nothing of the original game is drawn over: every drawing here gets its wobble from its own name.

Writes:
  assets/more*.png   the new sprites
  assets/more.js     their rects and anchors, added to window.DDD_ASSETS (load it right after assets/manifest.js)

Run:  python tools/more_art.py
"""
import json
import math
import os
import random
import re
import sys

import numpy as np

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import art_kit as K  # noqa: E402
from art_kit import INK, RUST, WHITE, arc, brush, canvas, circle, dark, ellipse_pts, fillpoly, light, move, outlined_stroke, own_seed, rrect, shape, stroke, union, wobble, xform  # noqa: E402,F401

GROUP = 'more'
META = {}
K_META = json.loads(re.search(r'= (\{.*\});', open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'manifest.js'), encoding='utf-8').read(), re.S).group(1))['meta']


def piece(name, fn, w, h, ax, ay):
    """fn(d) paints the drawing on a w x h canvas; (ax, ay) is its anchor."""
    img, d = canvas(w, h)
    with own_seed(name):
        fn(d)
    K.add(GROUP, name, img, ax, ay)


def wear(name, fn):
    """A thing to wear, like make_wear() in the art kit: (0, 0) is the middle of his head (of his body for the back slot)."""
    def paint(d):
        fn(d, lambda pts: [(x + 160, y + 160) for x, y in pts])
    piece(name, paint, 280, 280, 160, 160)


# ================================================================== ROBO-DUCK, racing
# Drawn on the duck's own poses (so he sits on the same bike and swims at the same height as our duck), in the
# story's colours: a silver duck with a black visor, a red-tipped antenna, a glowing chest light and a dark fin.
ROBO = dict(body=(200, 208, 224), wing=(158, 166, 188), beak=(255, 150, 40), belly=(228, 234, 244), metal=(150, 156, 178),
            visor=(40, 38, 56), glow=(110, 232, 255), fin=(96, 100, 120), red=(236, 64, 64))
ALL_POSES = {**K.POSES, **K.EXTRA_POSES, **K.SWIM_POSES, **K.RIDE_POSES}


def robo_feet(d, T, p):
    bx, by, brx, bry = p['body']
    kind, feet = p['feet'], []
    if kind == 'stand':
        feet = [((bx - 14, by + bry + 6), 0), ((bx + 16, by + bry + 8), 0)]
    elif kind == 'dangle':
        feet = [((bx - 30, by + bry + 4), 62), ((bx - 10, by + bry + 10), 52)]
    elif kind == 'apart':
        feet = [((bx - 40, by + bry - 2), 118), ((bx + 14, by + bry + 8), 40)]
    elif kind == 'together':
        feet = [((bx - 22, by + bry + 5), 92), ((bx - 4, by + bry + 9), 78)]
    elif kind == 'tuck':
        feet = [((bx - brx - 4, by + 12), 160), ((bx - brx + 8, by + 22), 170)]
    elif kind == 'pedal':                           # as the duck: the pedals' crank, then hip, knee and foot
        ax, ay, a = K.CRANK[0] - K.RIDER_FORE, K.CRANK[1] + K.RIDER_UP, math.radians(p['pedal'])
        feet = [((ax + k * math.cos(a), ay + k * math.sin(a)), 0) for k in (-17, 17)]
        for (fx, fy), _ in feet:
            outlined_stroke(d, T([(ax, ay), (fx, fy + 6)]), 5, (196, 200, 214), 11, amp=0)
    for (fx, fy), rot in feet:
        if kind == 'stand':
            outlined_stroke(d, T([(fx, fy - 18), (fx, fy - 2)]), 7, ROBO['metal'], 13, amp=0.4)
        if kind == 'pedal':
            hy = by + bry - 8
            outlined_stroke(d, T([(bx + 4, hy), ((bx + 4 + fx) / 2 + 15, (hy + fy) / 2 - 2), (fx, fy - 2)]), 7, ROBO['metal'], 13, amp=0.4)
        shape(d, T(xform(K.FOOT, ox=fx, oy=fy, rot=rot)), ROBO['beak'], w=5, amp=0.8)


def draw_robo(pose, mood='angry', jet=0):
    """mood: angry (slanted eye slits), sad (drooping ones) or dizzy (two crosses). jet: 1 or 2 puts a flame under his fin."""
    p = ALL_POSES[pose]
    C = 130
    img, d = canvas(2 * C + 10, 2 * C + 40)

    def T(pts):
        return [(x + C, y + C + 10) for x, y in pts]

    bx, by, brx, bry = p['body']
    hx, hy = p['head']
    shoulder = (bx + 8, by - 8)
    fin = [(bx - 48, by - 20), (bx - 44, by - 58), (bx - 14, by - 50), (bx - 16, by - 28)]
    if jet:                                         # a flame out of the back of his fin, flickering between two lengths
        long = 50 if jet == 1 else 30
        shape(d, T([(bx - 40, by - 56), (bx - 70, by - 52), (bx - 92 - long, by - 40), (bx - 70, by - 28), (bx - 42, by - 22)]),
              (255, 150, 40), w=5, amp=0.6)
        fillpoly(d, T([(bx - 44, by - 48), (bx - 66, by - 44), (bx - 76 - long * 0.6, by - 39), (bx - 66, by - 34), (bx - 44, by - 30)]),
                 (255, 230, 120))
    shape(d, T(fin), ROBO['fin'], w=6, amp=0.6)
    if p['far'] is not None:
        q = xform(K.WING, ox=shoulder[0] + 10, oy=shoulder[1] - 10, rot=p['far'], sx=0.92, sy=0.92)
        shape(d, T(q), dark(ROBO['wing'], 0.18), w=6, amp=1.2)
    robo_feet(d, T, p)
    body = ellipse_pts(bx, by, brx, bry, 48)
    tail = [(bx + x, by + y) for x, y in K.TAIL]
    union(d, [T(body), T(tail), T(circle(hx, hy, 33, 40))], ROBO['body'], w=7, amp=1.6, step=5)
    fillpoly(d, T(ellipse_pts(bx + 10, by + 14, brx * 0.55, bry * 0.42, 30)), ROBO['belly'])
    stroke(d, T(arc(bx - 4, by + 2, brx - 14, bry - 12, 196, 268, 10)), 3, light(ROBO['body'], 0.6), amp=0.3)   # a seam
    for rx, ry in ((bx - 30, by + 20), (bx - 18, by + 30)):                                                      # rivets
        fillpoly(d, T(circle(rx, ry, 2.6, 8)), dark(ROBO['body'], 0.25))
    stroke(d, T(arc(hx, hy, 24, 24, 200, 248, 8)), 5, WHITE, amp=0.3)                                            # shine
    cx, cy = bx + 16, by + 18                                                                                    # chest light
    shape(d, T(circle(cx, cy, 17, 24)), (226, 232, 242), w=5, amp=0.4)
    shape(d, T(circle(cx, cy, 10, 18)), ROBO['glow'], w=3, amp=0.2)
    fillpoly(d, T(circle(cx - 3, cy - 3, 3, 8)), WHITE)
    outlined_stroke(d, T([(hx - 8, hy - 30), (hx - 14, hy - 74)]), 4, ROBO['metal'], 10, amp=0.2)               # antenna
    shape(d, T(circle(hx - 14, hy - 80, 8, 14)), ROBO['red'], w=4, amp=0.3)
    fillpoly(d, T(circle(hx - 16, hy - 82, 2.5, 8)), WHITE)
    shape(d, T(xform(rrect(-14, -32, 36, -6, 9), ox=hx, oy=hy, rot=-6)), ROBO['visor'], w=5, amp=0.4)          # visor
    g = ROBO['glow']
    if mood == 'angry':
        slits = [[(hx - 4, hy - 24), (hx + 9, hy - 17)], [(hx + 30, hy - 27), (hx + 18, hy - 19)]]
    elif mood == 'sad':
        slits = [[(hx - 4, hy - 16), (hx + 9, hy - 22)], [(hx + 30, hy - 19), (hx + 18, hy - 24)]]
    else:
        slits = [[(hx - 3, hy - 25), (hx + 7, hy - 13)], [(hx + 7, hy - 25), (hx - 3, hy - 13)],
                 [(hx + 17, hy - 27), (hx + 27, hy - 15)], [(hx + 27, hy - 27), (hx + 17, hy - 15)]]
    for s in slits:
        stroke(d, T(s), 5, g, amp=0)
    ub = [(hx + x, hy + y + 6) for x, y in K.UB]                                                                 # bill
    lb = [(hx + x, hy + y + 6) for x, y in K.LB]
    shape(d, T(lb), dark(ROBO['beak'], 0.12), w=5, amp=0.8)
    shape(d, T(ub), ROBO['beak'], w=5, amp=0.8)
    K.near_wing(d, T, shoulder, p['wing'], ROBO['wing'])
    if mood == 'dizzy':                                                                                          # sparks
        for sx, sy, r in ((hx - 40, hy - 60, 10), (hx + 40, hy - 66, 8)):
            q = [(0, -r), (r * 0.3, -r * 0.3), (r, 0), (r * 0.3, r * 0.3), (0, r), (-r * 0.3, r * 0.3), (-r, 0), (-r * 0.3, -r * 0.3)]
            shape(d, T(move(q, sx, sy)), (255, 236, 120), w=3, amp=0.3)
    return img, C, C + 10


def make_robo_racer():
    for pose, mood, jet in (('swim1', 'angry', 0), ('swim2', 'angry', 0), ('ride1', 'angry', 0), ('ride2', 'angry', 0),
                            ('dive', 'angry', 0), ('flap_mid', 'angry', 1), ('flap_down', 'angry', 2),
                            ('stand', 'angry', 0), ('stand', 'sad', 0), ('wet', 'dizzy', 0)):
        name = 'robo_' + pose + ('' if mood == 'angry' else '_' + mood) + ('_jet' if jet else '')
        with own_seed(name):
            img, ax, ay = draw_robo(pose, mood, jet)
        K.add(GROUP, name, img, ax, ay)


# ================================================================== RACE DAY
def make_race():
    def flag(d, x0, y0, w, h, n, wave):
        """A chequered flag hanging from the top of a pole at (x0, y0): n squares across, waving by `wave`."""
        cw, ch = w / n, h / 3

        def at(i, j):
            x = x0 + i * cw
            return (x, y0 + j * ch + math.sin(i / n * math.pi * 1.5 + wave) * 6 * (i / n))
        cells = [[at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] for i in range(n) for j in range(3)]
        outline = [at(i, 0) for i in range(n + 1)] + [at(n, j) for j in range(1, 4)] + [at(i, 3) for i in range(n, -1, -1)]
        fillpoly(d, outline, WHITE)
        for k, q in enumerate(cells):
            if (k // 3 + k % 3) % 2 == 0:
                fillpoly(d, q, (40, 36, 52))
        K.brush(d, K.wobble(outline, True, 0.8), 6, INK, closed=True)

    def finish(wave):
        def paint(d):
            outlined_stroke(d, [(30, 316), (30, 30)], 9, (226, 226, 236), 17, amp=0.4)           # the pole
            shape(d, circle(30, 24, 11, 16), (255, 214, 58), w=5, amp=0.3)
            flag(d, 38, 34, 150, 96, 6, wave)
            shape(d, rrect(6, 304, 56, 324, 6), (150, 156, 178), w=6, amp=0.4)                     # its foot
        return paint
    piece('race_flag', finish(0), 220, 340, 30, 320)
    piece('race_flag2', finish(1.6), 220, 340, 30, 320)

    def icon(d):
        outlined_stroke(d, [(16, 66), (16, 8)], 5, (226, 226, 236), 11, amp=0.2)
        flag(d, 20, 10, 44, 34, 4, 0.5)
    img, d = canvas(72, 72)
    with own_seed('ic_race'):
        icon(d)
    K.add(GROUP, 'ic_race', img, 36, 36)

    def laurel(d, T):                               # the winner's golden wreath: earned by beating Robo-Duck
        band = arc(2, -6, 38, 38, 206, 330, 16)     # over the top of his head, from the back to above his eyes
        outlined_stroke(d, T(band), 6, (214, 140, 20), 13, amp=0.3)
        for k, t in enumerate((0.08, 0.3, 0.52, 0.74, 0.94)):
            f = t * (len(band) - 1)
            n = min(int(f), len(band) - 2)
            (x0, y0), (x1, y1) = band[n], band[n + 1]
            x, y = x0 + (x1 - x0) * (f - n), y0 + (y1 - y0) * (f - n)
            a = math.degrees(math.atan2(y1 - y0, x1 - x0))
            leaf = xform([(2, 0), (-10, -12), (-30, -14), (-16, -1)], ox=x, oy=y, rot=a - 12)   # swept back, standing up
            shape(d, T(leaf), (255, 210, 60) if k % 2 else (246, 182, 36), w=5, amp=0.3)
            stroke(d, T(xform([(0, -2), (-20, -9)], ox=x, oy=y, rot=a - 12)), 2, (214, 140, 20), amp=0)
        shape(d, T(circle(band[-1][0] + 2, band[-1][1] + 2, 6, 12)), (236, 64, 64), w=4, amp=0.3)   # a red berry at the front
    wear('hat_laurel', laurel)


# ================================================================== WRESTLE
# The old ring behind the dojo, and the luchador masks of the ducks who come to wrestle in it. The red mask can be won.
MASKS = {'mask': ((230, 60, 70), WHITE), 'mask_blue': ((70, 120, 230), (255, 214, 58)),
         'mask_green': ((72, 170, 96), WHITE), 'mask_purple': ((150, 84, 196), (255, 214, 58)),
         'mask_black': ((54, 50, 68), (255, 196, 36))}
EYES = (((2, -14), 13, 16), ((22, -18), 11, 14))    # his eyes, the widest he opens them, from the middle of his head
RUST = (196, 100, 52)


def mask(col, trim):
    """A wrestler's hood over his head: his bill and cheeks stay out, his eyes look out of holes edged in ink, the
    trim colour runs in a flame along the side and a stripe up the crest."""
    def paint(d, T):
        crest = [(-28, -24), (-26, -48), (-22, -58), (-13, -42), (-6, -66), (3, -44), (20, -56), (17, -26)]   # over his tufts
        shape(d, T(crest), col, w=6, amp=0.6)
        edge = arc(0, 0, 38, 38, 158, 354, 26) + [(34, -2), (20, 2), (6, 5), (-10, 9), (-27, 14)]
        shape(d, T(edge), col, w=6, amp=0.8)
        stroke(d, T([(-5, -38), (-6, -58)]), 5, trim, amp=0.2)
        shape(d, T([(-8, -24), (-26, -32), (-19, -19), (-34, -11), (-18, -5), (-29, 6), (-8, -4)]), trim, w=3, amp=0.3)
        for (ex, ey), rx, ry in EYES:               # cut out, so his own eyes look through
            hole = T(ellipse_pts(ex, ey, rx + 1.5, ry + 1.5, 24))
            fillpoly(d, hole, K.CLEAR)
            K.brush(d, hole, 2, INK, closed=True)
    return paint


# The ring, in world units from its left end on the deck's level (world x 40, y 40): an old canvas mat 720 long laid on
# the concrete, from 26 below that level (its front edge) to 6 above (its back edge), and the wrestlers stand 10 below
# it, as low as the coach's bucket, so his speech bubbles stay over their heads. Three ropes 52, 96 and 140 above the
# mat; none along the front, so the wrestlers stay in sight. wr_back goes behind them (mat, back posts and ropes, the
# ropes down the sides), wr_front in front (the front posts).
RING = dict(x0=40, w=720, front=-26, back=6, stand=-10, ropes=(52, 96, 140), posts=(12, 708), backposts=(40, 680))


def make_ring():
    G = RING
    OX, OY, CW, CH = 24, 184, 772, 228

    def P(pts):                                    # ring units (y up) to the canvas
        return [(OX + x, OY - y) for x, y in pts]

    def post(d, x, y0, y1, w, pads):
        shape(d, P(rrect(x - w / 2, y0, x + w / 2, y1, 3)), (150, 156, 178), w=6, amp=0.5)
        for k in range(3):                        # rust running down from the bolts
            yy = y0 + (y1 - y0) * (0.25 + 0.3 * k)
            fillpoly(d, P([(x - 2, yy), (x + 2, yy), (x + 1, yy - 16), (x - 1, yy - 20)]), RUST)
        shape(d, P(rrect(x - w / 2 - 3, y1 - 2, x + w / 2 + 3, y1 + 8, 3)), (110, 116, 138), w=5, amp=0.3)
        for i, h in enumerate(pads):              # the turnbuckle pads, one per rope
            col = (76, 146, 232) if i % 2 else (232, 72, 72)
            shape(d, P(rrect(x - w / 2 - 4, h - 9, x + w / 2 + 4, h + 9, 5)), col, w=5, amp=0.3)

    def rope(d, a, b, col, sag):
        n = 14
        pts = [(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n - sag * math.sin(math.pi * t / n)) for t in range(n + 1)]
        q = outlined_stroke(d, P(pts), 6, col, 13, amp=0.5)
        for t in (0.3, 0.72):                     # tape mends
            i = int(t * (len(q) - 1))
            (x0, y0), (x1, y1) = q[i], q[i + 1]
            stroke(d, [(x0, y0 - 5), (x1, y1 - 5), (x1, y1 + 5), (x0, y0 + 5)], 4, (196, 196, 206), amp=0)
    COLS = ((236, 80, 76), (244, 238, 226), (84, 132, 224))

    def back(d):
        f, b = G['front'], G['back']
        bl, br = G['backposts']
        shape(d, P([(-4, f + 2), (G['w'] + 4, f + 2), (G['w'] + 4, f - 9), (-4, f - 9)]), (190, 174, 144), w=6, amp=0.5)   # its edge
        mat = [(0, f), (G['w'], f), (G['w'] - 20, b), (20, b)]
        shape(d, P(mat), (226, 214, 188), w=7, amp=0.8)
        for x, y, r in ((150, -14, 22), (420, -8, 30), (590, -16, 16), (300, -4, 12)):    # old stains
            fillpoly(d, P(ellipse_pts(x, y, r * 1.6, r * 0.32, 16)), (206, 192, 162))
        for a, c in (((636, -20), (668, -6)), ((636, -6), (668, -20))):                 # a tear, taped over
            stroke(d, P([a, c]), 5, (238, 236, 240), amp=0.2)
        for x in (bl, br):
            post(d, x, b - 4, b + 160, 12, [b + h for h in G['ropes']])
        for i, h in enumerate(G['ropes']):
            rope(d, (bl, b + h), (br, b + h), COLS[i], 6)
            rope(d, (bl, b + h), (G['posts'][0], f + h), COLS[i], 1)
            rope(d, (br, b + h), (G['posts'][1], f + h), COLS[i], 1)

    def front(d):
        f = G['front']
        for x in G['posts']:
            post(d, x, f - 10, f + 180, 16, [f + h for h in G['ropes']])

    for name, fn in (('wr_back', back), ('wr_front', front)):
        piece(name, fn, CW, CH, OX, OY)
    META['wrestle'] = RING


def make_wrestle():
    for name, (col, trim) in MASKS.items():
        wear('face_' + name, mask(col, trim))
    make_ring()


# ================================================================== MORE TO EACH GAME
# Things to dodge, aim for and bounce off in the four lessons. In full colour with ink outlines, unlike the pale
# things at the back of the roofs: these are in the way.
GOLD, GOLD_D, IRON, IRON_D = (255, 206, 58), (226, 150, 24), (120, 126, 148), (86, 90, 112)


def make_dive_things():
    def hoop(half):
        """A circus hoop in the air, seen nearly edge-on: the duck flies through it between its back (left) half and its
        front (right) half. Both are drawn around the same middle, so they meet when drawn at the same place."""
        cx, cy, ox, oy, ix, iy = 40, 112, 30, 98, 15, 82

        def paint(d):
            a0, a1 = (90, 270) if half == 'back' else (-90, 90)
            n = 9
            for k in range(n):                     # stripes, gold and red
                t0, t1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
                band = arc(cx, cy, ox, oy, t0, t1, 6) + arc(cx, cy, ix, iy, t1, t0, 6)
                fillpoly(d, band, GOLD if k % 2 == 0 else (232, 64, 64))
            brush(d, wobble(arc(cx, cy, ox, oy, a0, a1, 30), False, 0.6), 6, INK)
            brush(d, wobble(arc(cx, cy, ix, iy, a0, a1, 30), False, 0.6), 5, INK)
            for a in (a0, a1):                     # where it goes on behind the other half
                r = math.radians(a)
                stroke(d, [(cx + ix * math.cos(r), cy + iy * math.sin(r)), (cx + ox * math.cos(r), cy + oy * math.sin(r))], 5, INK, amp=0)
            if half == 'front':
                stroke(d, arc(cx, cy, (ox + ix) / 2 + 2, (oy + iy) / 2, -60, -20, 6), 4, light(GOLD, 0.6), amp=0)
        return paint
    piece('hoop_back', hoop('back'), 80, 224, 40, 112)
    piece('hoop_front', hoop('front'), 80, 224, 40, 112)

    def gull(up):
        """A seagull, facing right, its wings up or down."""
        def paint(d):
            WH, GR, TIP = (250, 250, 246), (176, 184, 204), (58, 56, 72)
            if up:
                far = [(80, 54), (92, 30), (110, 8), (108, 30), (96, 56)]
            else:
                far = [(80, 66), (92, 90), (110, 108), (104, 86), (96, 64)]
            shape(d, far, dark(GR, 0.15), w=5, amp=0.6)
            tail = [(52, 60), (20, 50), (28, 64), (20, 78), (54, 72)]
            union(d, [ellipse_pts(84, 66, 40, 19, 40), circle(122, 54, 16, 28), tail], WH, w=6, amp=0.8)
            stroke(d, [(70, 74), (104, 76)], 3, (220, 222, 230), amp=0.4)
            shape(d, [(134, 52), (160, 56), (156, 62), (134, 62)], (255, 196, 40), w=4, amp=0.3)
            fillpoly(d, circle(150, 60, 2.4, 8), (236, 64, 64))
            fillpoly(d, circle(126, 49, 3.4, 10), INK)
            if up:
                wing = [(66, 62), (56, 42), (42, 20), (30, 4), (50, 10), (72, 28), (90, 46), (100, 60)]
                tip = [(30, 4), (50, 10), (46, 20), (38, 16)]
            else:
                wing = [(66, 66), (56, 86), (42, 104), (30, 118), (52, 112), (74, 96), (90, 80), (100, 66)]
                tip = [(30, 118), (52, 112), (48, 102), (40, 108)]
            shape(d, wing, GR, w=5, amp=0.6)
            fillpoly(d, tip, TIP)
        return paint
    piece('gull1', gull(True), 170, 124, 84, 66)
    piece('gull2', gull(False), 170, 124, 84, 66)

    def ball(d):                                   # a beach ball, its stripes meeting at a pole up on its left
        cx, cy, r, px, py = 62, 62, 52, 46, 38
        cols = [(236, 64, 64), (250, 250, 246), (70, 130, 230), (255, 214, 58), (250, 250, 246), (96, 190, 96)]
        for k, col in enumerate(cols):
            a0, a1 = -100 + 60 * k, -40 + 60 * k
            fillpoly(d, [(px, py)] + arc(cx, cy, r, r, a0, a1, 12), col)
        for k in range(6):
            a = math.radians(-100 + 60 * k)
            stroke(d, [(px, py), (cx + r * math.cos(a), cy + r * math.sin(a))], 3, INK, amp=0.6)
        shape(d, circle(px, py, 8, 14), (250, 250, 246), w=3, amp=0.2)
        shape(d, circle(cx, cy, r, 48), None, w=7, amp=0.6)
        stroke(d, arc(cx, cy, r - 12, r - 12, 196, 236, 8), 5, WHITE, amp=0)
    piece('ball', ball, 124, 124, 62, 62)

    # the gold ring: the dunk ring's own drawing in gold (red to gold, white to pale gold)
    src = json.loads(re.search(r'= (\{.*\});', open(os.path.join(K.OUT, 'manifest.js'), encoding='utf-8').read(), re.S).group(1))
    sheet = Image.open(os.path.join(K.OUT, 'game0.png')).convert('RGBA')
    swap = {(232, 52, 52): (246, 176, 30), (196, 40, 46): (214, 136, 18), (170, 34, 44): (190, 112, 14),
            (250, 250, 250): (255, 238, 160), (196, 198, 214): (236, 204, 120)}
    for part in ('back', 'front'):
        key, x, y, w, h, ax, ay = src['frames']['ring_' + part]
        img = sheet.crop((x, y, x + w, y + h))
        px = img.load()
        for j in range(h):
            for i in range(w):
                p = px[i, j]
                if p[3] and p[:3] in swap:
                    px[i, j] = swap[p[:3]] + (p[3],)
        K.add(GROUP, 'ring_gold_' + part, img, ax, ay, trim=False)


def make_swim_things():
    def fish(flip):
        """A clownfish, facing left (it swims at the duck); its tail swings between two frames."""
        def paint(d):
            OR, WH = (255, 136, 44), (250, 250, 246)
            tail = xform([(112, 50), (146, 24), (140, 50), (146, 78)], rot=14 if flip else -14, px=112, py=50)
            shape(d, tail, OR, w=6, amp=0.6)
            shape(d, [(64, 26), (80, 8), (100, 14), (96, 28)], OR, w=5, amp=0.5)          # the fin on his back
            body = ellipse_pts(74, 50, 46, 30, 44)
            shape(d, body, OR, w=6, amp=0.8)
            for x0, w0 in ((54, 10), (86, 9)):     # white bands, edged in ink
                band = [(x0 - w0, 22), (x0 + w0, 21), (x0 + w0 + 2, 79), (x0 - w0 - 2, 78)]
                fillpoly(d, band, WH)
                for e in (-w0, w0):
                    stroke(d, [(x0 + e, 22), (x0 + e * 1.15, 79)], 3, INK, amp=0.3)
            shape(d, body, None, w=6, amp=0.8)
            shape(d, [(78, 70), (92, 86), (98, 72)], OR, w=4, amp=0.3)                   # the fin under him
            shape(d, circle(44, 44, 10, 18), WH, w=4, amp=0.3)
            fillpoly(d, circle(41, 45, 5, 12), INK)
            fillpoly(d, circle(43, 42, 1.8, 8), WH)
            stroke(d, [(28, 58), (36, 60)], 4, INK, amp=0)
        return paint
    piece('fish1', fish(False), 160, 100, 74, 50)
    piece('fish2', fish(True), 160, 100, 74, 50)

    def jelly(k):
        """A jellyfish: a pink dome, its arms waving one way, then the other."""
        def paint(d):
            PK, PK_D = (255, 150, 206), (214, 96, 176)
            for i, x in enumerate((38, 56, 74, 92, 108)):
                ph = (i + k) * 1.7
                pts = [(x + 8 * math.sin(ph + y / 22), y) for y in range(78, 176, 6)]
                outlined_stroke(d, pts, 6, PK_D if i % 2 else light(PK_D, 0.25), 13, amp=0.3)
            rx, ry = (54, 52) if k == 0 else (58, 46)
            dome = arc(72, 80, rx, ry, 180, 360, 30) + [(72 + rx, 82)] + [(72 + rx - 12 * j - 6, 80 + (6 if j % 2 == 0 else 0)) for j in range(int(2 * rx / 12))] + [(72 - rx, 82)]
            shape(d, dome, PK, w=6, amp=0.8)
            fillpoly(d, ellipse_pts(54, 56, 12, 8, 14), light(PK, 0.45))
            for x in (62, 84):
                fillpoly(d, circle(x, 66, 4, 10), INK)
            stroke(d, arc(73, 70, 6, 4, 20, 160, 6), 3, INK, amp=0)
        return paint
    piece('jelly1', jelly(0), 144, 190, 72, 80)
    piece('jelly2', jelly(1), 144, 190, 72, 80)

    def anchor(d):                                  # (0, 0) of it: the ring the chain hangs from
        ring = circle(75, 20, 15, 24)
        shape(d, ring, IRON, w=6, amp=0.3)
        fillpoly(d, circle(75, 20, 6, 12), K.CLEAR)
        brush(d, circle(75, 20, 6, 12), 4, INK, closed=True)
        shape(d, rrect(34, 44, 116, 58, 5), IRON, w=6, amp=0.4)                              # the stock
        arms = arc(75, 112, 56, 52, 20, 160, 20)
        outlined_stroke(d, arms, 13, IRON, 25, amp=0.4)
        shape(d, rrect(67, 32, 83, 160, 6), IRON, w=6, amp=0.4)                              # the shank
        for sx in (-1, 1):                                                                  # the flukes
            x, y = 75 + sx * 53, 132
            shape(d, [(x - sx * 2, y + 14), (x + sx * 20, y - 30), (x + sx * 2, y - 8), (x - sx * 14, y - 4)], IRON, w=5, amp=0.3)
        for x, y in ((72, 92), (78, 128), (50, 50)):
            fillpoly(d, ellipse_pts(x, y, 6, 4, 10), RUST)
        stroke(d, [(71, 40), (71, 150)], 3, light(IRON, 0.35), amp=0.2)
    piece('anchor', anchor, 150, 186, 75, 20)

    def chain(d):                                   # two links, drawn again and again from the anchor up to the surface
        shape(d, ellipse_pts(20, 17, 11, 17, 24), IRON_D, w=5, amp=0.2)
        fillpoly(d, ellipse_pts(20, 17, 4, 10, 14), K.CLEAR)
        brush(d, ellipse_pts(20, 17, 4, 10, 14), 3, INK, closed=True)
        shape(d, rrect(16, 30, 24, 66, 3), IRON, w=4, amp=0.2)
    piece('chain', chain, 40, 66, 20, 0)

    def vent(d):                                    # a grate on the pool's floor, bubbling
        shape(d, rrect(8, 18, 162, 52, 10), RUST, w=7, amp=0.6)
        for x in range(26, 150, 22):
            shape(d, rrect(x, 26, x + 10, 44, 3), (40, 32, 44), w=0, amp=0.2)
        stroke(d, [(20, 24), (60, 24)], 4, light(RUST, 0.35), amp=0.2)
    piece('vent', vent, 170, 60, 85, 52)


def make_bike_things():
    CARD, CARD_D, TAPE = (214, 166, 104), (176, 126, 74), (238, 218, 166)

    def box(w, h, mark):
        """A cardboard box on a roof, (0, 0) at the middle of its bottom."""
        def paint(d):
            x0, x1, y1 = 8, 8 + w, 8 + h + 10
            y0 = y1 - h
            shape(d, [(x0, y0), (x1, y0 - 2), (x1 + 2, y1), (x0 - 1, y1)], CARD, w=6, amp=0.6)
            fillpoly(d, [(x0 + 4, y0 + 4), (x1 - 3, y0 + 2), (x1 - 3, y0 + 12), (x0 + 4, y0 + 13)], light(CARD, 0.25))
            stroke(d, [(x0 + 3, y0 + 14), (x1 - 3, y0 + 12)], 3, CARD_D, amp=0.3)
            mx = (x0 + x1) / 2
            fillpoly(d, [(mx - 7, y0 + 1), (mx + 7, y0), (mx + 8, y0 + h * 0.45), (mx - 6, y0 + h * 0.45)], TAPE)
            if mark == 'arrows':                    # this way up
                for ax in (x0 + w * 0.22, x1 - w * 0.22):
                    stroke(d, [(ax, y1 - 10), (ax, y1 - 32)], 4, CARD_D, amp=0)
                    stroke(d, [(ax - 7, y1 - 24), (ax, y1 - 33), (ax + 7, y1 - 24)], 4, CARD_D, amp=0)
            else:                                    # a red stamp
                shape(d, rrect(x0 + 12, y1 - 30, x0 + 44, y1 - 12, 3), None, w=3, amp=0.3, outline=(214, 64, 64))
                stroke(d, [(x0 + 18, y1 - 21), (x0 + 38, y1 - 21)], 3, (214, 64, 64), amp=0.3)
        return paint
    piece('box', box(92, 80, 'arrows'), 112, 104, 54, 98)
    piece('box_small', box(70, 58, 'stamp'), 90, 82, 43, 76)

    def bit(d):                                     # a scrap of a smashed box
        shape(d, [(6, 10), (38, 4), (34, 26), (10, 30)], CARD, w=4, amp=0.4)
        stroke(d, [(12, 14), (30, 12)], 3, CARD_D, amp=0.2)
    piece('box_bit', bit, 44, 36, 22, 18)

    GREY, GREY_D, NECK, NECK2 = (156, 162, 190), (112, 118, 152), (110, 186, 150), (164, 112, 196)

    def pigeon_sit(d):                              # facing right, (0, 0) at his feet
        shape(d, [(34, 44), (6, 34), (12, 50), (36, 56)], GREY_D, w=5, amp=0.4)            # tail
        union(d, [ellipse_pts(44, 46, 28, 19, 30), circle(66, 24, 12, 20)], GREY, w=5, amp=0.6)
        fillpoly(d, [(56, 30), (70, 34), (64, 46), (52, 44)], NECK)
        fillpoly(d, [(56, 36), (66, 40), (60, 48)], NECK2)
        shape(d, [(30, 40), (58, 42), (50, 58), (28, 54)], GREY_D, w=4, amp=0.4)            # wing
        for y in (47, 52):
            stroke(d, [(34, y), (50, y + 1)], 3, INK, amp=0)
        shape(d, [(76, 22), (88, 26), (76, 29)], (70, 66, 80), w=3, amp=0.2)
        fillpoly(d, circle(76, 21, 2.6, 8), WHITE)
        shape(d, circle(68, 20, 3.4, 10), (255, 150, 60), w=2, amp=0)
        fillpoly(d, circle(68, 20, 1.6, 6), INK)
        for x in (38, 50):
            stroke(d, [(x, 62), (x, 72)], 4, (226, 110, 110), amp=0)
            stroke(d, [(x - 5, 73), (x + 6, 73)], 3, (226, 110, 110), amp=0)
    piece('pigeon_sit', pigeon_sit, 96, 80, 44, 74)

    def pigeon_fly(up):
        def paint(d):
            shape(d, [(32, 50), (4, 44), (10, 58), (34, 60)], GREY_D, w=5, amp=0.4)
            union(d, [ellipse_pts(54, 52, 30, 15, 30), circle(84, 42, 12, 20)], GREY, w=5, amp=0.6)
            fillpoly(d, [(74, 44), (88, 48), (80, 58), (70, 56)], NECK)
            shape(d, [(94, 40), (106, 44), (94, 47)], (70, 66, 80), w=3, amp=0.2)
            shape(d, circle(86, 38, 3.2, 10), (255, 150, 60), w=2, amp=0)
            wing = [(46, 50), (34, 20), (26, 2), (50, 14), (66, 48)] if up else [(46, 56), (36, 82), (30, 98), (54, 84), (66, 56)]
            shape(d, wing, GREY_D, w=5, amp=0.5)
            for t in (0.45, 0.65):
                a, b = (wing[1], wing[3])
                stroke(d, [(wing[0][0] + (a[0] - wing[0][0]) * t, wing[0][1] + (a[1] - wing[0][1]) * t),
                           (wing[4][0] + (b[0] - wing[4][0]) * t, wing[4][1] + (b[1] - wing[4][1]) * t)], 3, INK, amp=0)
        return paint
    piece('pigeon_fly1', pigeon_fly(True), 112, 104, 54, 52)
    piece('pigeon_fly2', pigeon_fly(False), 112, 104, 54, 52)


def make_wrestle_things():
    def no_hold(d):
        """The hand of 'hold' (the art kit's icon), crossed out: over a rival who is about to grab, let go."""
        o = lambda pts: move(pts, 12, 10)
        polys = [rrect(26, 6, 40, 44, 7), rrect(18, 34, 56, 70, 12), ellipse_pts(16, 48, 9, 7, 14), rrect(38, 30, 50, 48, 6), rrect(46, 34, 58, 52, 6)]
        union(d, [o(p) for p in polys], WHITE, w=5, amp=0.6)
        stroke(d, o([(40, 40), (40, 48)]), 3, INK, amp=0)
        stroke(d, o([(48, 44), (48, 52)]), 3, INK, amp=0)
        ring, cut = circle(50, 50, 42, 48), [(21, 21), (79, 79)]
        brush(d, ring, 17, INK, closed=True)
        brush(d, cut, 17, INK)
        brush(d, ring, 8, (236, 64, 64), closed=True)
        brush(d, cut, 8, (236, 64, 64))
    piece('no_hold', no_hold, 100, 100, 50, 50)


# ================================================================== COACHES
# The coaches of the three new dojos, drawn on the old coach's own sitting poses: the same body and head as his, so
# each sits on the bucket where he sits and the speech bubble finds his head. Each has his own colours, his own hat and
# his own thing to hold where the old duck holds his cane (planted in front of him, or up in his wing when he cheers):
#   CAPTAIN (swim): a captain's cap, a red neckerchief, an oar with a red blade
#   EL GRANDE (wrestle): a luchador's hood, a gold title belt
#   ACE (bike): a racing helmet with goggles, a stopwatch round his neck, a pump to lean on and a chequered flag to wave
COACH_SKINS = {
    'captain': dict(body=(178, 200, 222), wing=(132, 158, 192), beak=(250, 156, 56), belly=(232, 240, 248)),
    'grande': dict(body=(222, 170, 104), wing=(180, 128, 74), beak=(246, 150, 60), belly=(248, 216, 160)),
    'ace': dict(body=(236, 112, 84), wing=(192, 78, 62), beak=(255, 198, 72), belly=(255, 206, 176)),
}
COACH_POSES = ('sit', 'talk', 'cheer', 'sigh')
COACH_EYES = {'captain': 'sleepy', 'grande': 'determined', 'ace': 'normal'}     # how each looks sitting (the others: as the old duck)
NAVY, OAR_RED, GOLD_BELT = (44, 58, 110), (214, 64, 64), (255, 206, 56)


def coach_eyes(d, T, hx, hy, mode, lid):
    """The duck kit's eyes, for the modes the coaches use. lid: the colour of a sleepy lid (his feathers, or his hood)."""
    e1, e2 = (hx + 2, hy - 14), (hx + 22, hy - 18)
    if mode == 'blink':
        for (ex, ey), r in ((e1, 9), (e2, 7)):
            stroke(d, T([(ex - r, ey), (ex, ey + 4), (ex + r, ey)]), 4, INK, amp=0.3)
        return
    if mode == 'happy':
        for (ex, ey), r in ((e1, 9), (e2, 7)):
            stroke(d, T([(ex - r, ey + 4), (ex, ey - 6), (ex + r, ey + 4)]), 5, INK, amp=0.3)
        return
    (rx1, ry1, rx2, ry2) = (10, 10, 8, 9) if mode == 'sleepy' else (11, 14, 9, 12)
    for (ex, ey), rx, ry in ((e1, rx1, ry1), (e2, rx2, ry2)):
        shape(d, T(ellipse_pts(ex, ey, rx, ry, 24)), WHITE, w=4, amp=0.5)
    dy = 3 if mode == 'determined' else 5 if mode == 'sleepy' else 2
    for (px, py), r in (((e1[0] + 4, e1[1] + dy), 5.5), ((e2[0] + 3, e2[1] + dy), 4.5)):
        fillpoly(d, T(circle(px, py, r, 14)), INK)
        fillpoly(d, T(circle(px - 2, py - 2, 1.8, 8)), WHITE)
    if mode == 'sleepy':
        for (ex, ey), rx, ry in ((e1, rx1, ry1), (e2, rx2, ry2)):
            top = [(ex + rx * math.cos(a), ey + ry * math.sin(a)) for a in [math.pi + i * math.pi / 11 for i in range(12)]]
            fillpoly(d, T(top + [(ex + rx, ey + 1), (ex - rx, ey + 1)]), lid)
            stroke(d, T([(ex - rx - 2, ey + 1), (ex + rx + 2, ey)]), 4, INK, amp=0.2)
    if mode == 'determined':
        stroke(d, T([(e1[0] - 11, e1[1] - 24), (e1[0] + 8, e1[1] - 17)]), 5, INK, amp=0.3)
        stroke(d, T([(e2[0] - 7, e2[1] - 21), (e2[0] + 9, e2[1] - 15)]), 5, INK, amp=0.3)


def coach_bill(d, T, hx, hy, beak, col):
    ub = [(hx + x, hy + y + 6) for x, y in K.UB]
    lb = [(hx + x, hy + y + 6) for x, y in K.LB]
    if beak in ('open', 'smile'):
        open_a, low_a = (16, 22) if beak == 'open' else (8, 14)
        fillpoly(d, T(ellipse_pts(hx + 40, hy + 13, 22, 10 if beak == 'open' else 7, 20)), (150, 30, 44))
        fillpoly(d, T(ellipse_pts(hx + 36, hy + 17, 10, 4, 12)), (255, 120, 140))
        ub = xform(ub, rot=-open_a, px=hx + 20, py=hy + 5)
        lb = xform(lb, rot=low_a, px=hx + 22, py=hy + 12)
    shape(d, T(lb), dark(col, 0.12), w=5, amp=0.8)
    shape(d, T(ub), col, w=5, amp=0.8)
    nx = sum(x for x, _ in ub) / len(ub) - 2
    ny = sum(y for _, y in ub) / len(ub) - 3
    fillpoly(d, T(circle(nx, ny, 2.2, 8)), INK)


def captain_cap(d, H):
    def U(pts):                                     # worn high, so his eyes show under the peak
        return H([(x, y - 7) for x, y in pts])
    shape(d, U([(-36, -28), (-46, -48), (-32, -62), (2, -68), (34, -60), (42, -44), (30, -28)]), (246, 246, 240), w=6, amp=0.8)
    shape(d, U([(-36, -34), (32, -38), (33, -24), (-35, -21)]), NAVY, w=5, amp=0.4)
    shape(d, U([(20, -27), (54, -25), (58, -17), (22, -18)]), (40, 38, 52), w=5, amp=0.4)            # the peak
    shape(d, U(circle(-4, -30, 7, 14)), (255, 206, 56), w=3, amp=0.2)                                 # an anchor on the badge
    stroke(d, U([(-4, -35), (-4, -25)]), 2, INK, amp=0)
    stroke(d, U([(-8, -27), (-4, -24), (0, -27)]), 2, INK, amp=0)


def neckerchief(d, H):
    for tail in ([(2, 30), (-8, 52), (6, 48)], [(12, 30), (18, 54), (26, 44)]):
        shape(d, H(tail), OAR_RED, w=4, amp=0.3)
    shape(d, H(circle(7, 30, 8, 14)), OAR_RED, w=4, amp=0.3)


def grande_hood(d, H, size):
    """The luchador's hood of the WRESTLE mini game's masks, magenta and gold, painted on a layer of its own (its eye
    holes cut out) and laid over his head, so that his own eyes, drawn after it, look out of it."""
    img, d2 = canvas(*size)
    mask((214, 52, 150), (255, 214, 58))(d2, H)
    return img


def title_belt(d, T, bx, by, brx, bry):
    c = lambda x: 8 * (x / brx) ** 2
    lim = lambda y: brx * math.sqrt(max(0.0, 1 - (y / bry) ** 2)) - 3
    xs = [-brx + 2 * brx * i / 15 for i in range(16)]
    edge = lambda y0, x: (bx + max(-lim(y0 + c(x)), min(lim(y0 + c(x)), x)), by + y0 + c(x))
    shape(d, T([edge(-4, x) for x in xs] + [edge(12, x) for x in xs[::-1]]), (70, 46, 40), w=4, amp=0.3)
    shape(d, T(ellipse_pts(bx + 26, by + 6, 22, 16, 28)), GOLD_BELT, w=5, amp=0.4)                   # the plate, with a ruby
    shape(d, T(ellipse_pts(bx + 26, by + 6, 13, 9, 20)), (255, 236, 140), w=3, amp=0.2)
    shape(d, T(circle(bx + 26, by + 6, 5, 10)), (226, 40, 70), w=3, amp=0.2)
    for sx in (-1, 1):
        fillpoly(d, T(circle(bx + 26 + sx * 17, by + 6, 2.4, 8)), (200, 140, 20))


def ace_helmet(d, H):
    dome = [(40, -22), (34, -44), (10, -60), (-22, -60), (-52, -48), (-80, -30), (-48, -26), (-20, -22)]
    shape(d, H(dome), (246, 246, 250), w=6, amp=0.6)
    fillpoly(d, H([(30, -46), (8, -58), (-24, -58), (-60, -42), (-62, -36), (-24, -48), (8, -48), (28, -40)]), (232, 56, 64))
    for x, y in ((-30, -40), (-12, -44), (6, -44)):                                                    # vents
        shape(d, H(rrect(x - 5, y - 3, x + 5, y + 3, 2)), (52, 50, 66), w=2, amp=0)
    stroke(d, H([(36, -32), (-8, -30)]), 5, (52, 50, 66), amp=0.2)                                    # the goggles' strap
    for gx, gy, r in ((8, -32, 9), (26, -34, 8)):
        shape(d, H(circle(gx, gy, r, 16)), (120, 220, 255), w=4, amp=0.2)
        stroke(d, H([(gx - 4, gy - 3), (gx, gy - 5)]), 2, WHITE, amp=0)


def stopwatch(d, H):
    stroke(d, H([(-14, 18), (4, 40)]), 3, INK, amp=0.2)
    stroke(d, H([(22, 22), (10, 40)]), 3, INK, amp=0.2)
    shape(d, H(rrect(2, 38, 12, 44, 2)), (190, 196, 210), w=3, amp=0)
    shape(d, H(circle(7, 54, 12, 20)), (210, 216, 228), w=4, amp=0.2)
    fillpoly(d, H(circle(7, 54, 8, 16)), WHITE)
    stroke(d, H([(7, 54), (11, 48)]), 2, (226, 40, 60), amp=0)


def oar(d, T, top, bottom, up):
    """An oar from its grip (top) down to its blade (bottom); up: held up, the blade over his head."""
    (x0, y0), (x1, y1) = top, bottom
    outlined_stroke(d, T([top, bottom]), 7, (198, 144, 86), 13, amp=0.3)
    a = math.degrees(math.atan2(y1 - y0, x1 - x0)) - 90
    bx, by = (x1, y1)
    blade = xform(rrect(-11, -46, 11, 6, 9), ox=bx, oy=by, rot=a)
    shape(d, T(blade), OAR_RED, w=5, amp=0.4)
    stroke(d, T(xform([(-8, -24), (8, -24)], ox=bx, oy=by, rot=a)), 5, WHITE, amp=0)
    shape(d, T(circle(x0, y0, 6, 10)), (198, 144, 86), w=4, amp=0.2)


def pump(d, T, x, ground, top):
    shape(d, T(rrect(x - 22, ground - 8, x + 22, ground, 3)), (70, 66, 86), w=4, amp=0.2)
    shape(d, T(rrect(x - 7, top + 6, x + 7, ground - 6, 4)), (200, 206, 220), w=5, amp=0.3)
    stroke(d, T([(x - 4, top + 14), (x - 4, ground - 12)]), 2, WHITE, amp=0)
    outlined_stroke(d, T([(x, top + 8), (x, top - 2)]), 4, (90, 90, 110), 9, amp=0)
    shape(d, T(rrect(x - 16, top - 8, x + 16, top, 3)), (52, 50, 66), w=4, amp=0.2)
    stroke(d, T([(x + 7, ground - 30), (x + 22, ground - 14), (x + 30, ground - 4)]), 4, (52, 50, 66), amp=0.3)   # the hose


def wave_flag(d, T, gx, gy):
    outlined_stroke(d, T([(gx - 5, gy + 30), (gx + 5, gy - 62)]), 5, (226, 226, 236), 11, amp=0.2)
    n, cw, ch = 4, 11, 10
    cells = [(i, j) for i in range(n) for j in range(3)]
    ox, oy = gx + 6, gy - 62
    fillpoly(d, T(rrect(ox, oy, ox + n * cw, oy + 3 * ch, 1)), WHITE)
    for i, j in cells:
        if (i + j) % 2 == 0:
            fillpoly(d, T(rrect(ox + i * cw, oy + j * ch, ox + (i + 1) * cw, oy + (j + 1) * ch, 0)), (40, 36, 52))
    K.brush(d, T(rrect(ox, oy, ox + n * cw, oy + 3 * ch, 1)), 4, INK, closed=True)


def draw_coach(cid, pose):
    S, p = COACH_SKINS[cid], K.EXTRA_POSES['old_' + pose]
    C = 160                                         # the old duck's canvas: the same anchor, the same place on the bucket
    size = (2 * C + 10, 2 * C + 10)
    img, d = canvas(*size)

    def T(pts):
        return [(x + C, y + C + 10) for x, y in pts]

    bx, by, brx, bry = p['body']
    hx, hy = p['head']

    def H(pts):                                     # from the middle of his head, as the things the duck wears
        return T([(hx + x, hy + y) for x, y in pts])
    shoulder = (bx + 8, by - 8)
    if p['far'] is not None:
        q = xform(K.WING, ox=shoulder[0] + 10, oy=shoulder[1] - 10, rot=p['far'], sx=0.92, sy=0.92)
        shape(d, T(q), dark(S['wing'], 0.18), w=6, amp=1.2)
    for (fx, fy), rot in (((bx + 26, by + bry + 24), 24), ((bx + 46, by + bry + 18), 18)):      # over the front of the bucket
        outlined_stroke(d, T([(fx - 8, fy - 30), (fx, fy - 2)]), 7, S['beak'], 13, amp=0.4)
        shape(d, T(xform(K.FOOT, ox=fx, oy=fy, rot=rot)), S['beak'], w=5, amp=0.8)
    body = ellipse_pts(bx, by, brx, bry, 48)
    tail = [(bx + x, by + y) for x, y in K.TAIL]
    hair = [] if cid != 'captain' else [[(hx + x, hy + y) for x, y in [(-30, -14), (-44, -10), (-34, -4)]]]   # a tuft out of his cap
    union(d, [T(body), T(tail), T(circle(hx, hy, 33, 40))] + [T(h) for h in hair], S['body'], w=7, amp=1.6, step=5)
    fillpoly(d, T(ellipse_pts(bx + 10, by + 14, brx * 0.55, bry * 0.42, 30)), S['belly'])
    fillpoly(d, T(ellipse_pts(hx - 8, hy + 16, 9, 6, 16)), (255, 150, 160))
    if cid == 'grande':
        title_belt(d, T, bx, by, brx, bry)
        hood = grande_hood(d, H, size)
        img.alpha_composite(hood)
        d = ImageDraw.Draw(img)
    eyes = p['eyes'] if p['eyes'] != 'sleepy' else COACH_EYES[cid]
    coach_eyes(d, T, hx, hy, eyes, (214, 52, 150) if cid == 'grande' else S['body'])
    if cid == 'captain' and eyes not in ('happy', 'blink'):                                    # bushy grey brows
        up = 6 if eyes == 'brow' else 0
        for (ex, ey), s_ in (((hx + 2, hy - 14), 1.0), ((hx + 22, hy - 18), 0.85)):
            top = ey - 17 - up
            stroke(d, T([(ex - 13 * s_, top + 6), (ex - 2, top - 2), (ex + 11 * s_, top + 1)]), 7, (120, 124, 140), amp=0.4)
    if cid == 'ace' and eyes in ('normal', 'brow'):
        for (ex, ey), s_ in (((hx + 2, hy - 14), 1.0), ((hx + 22, hy - 18), 0.85)):
            top = ey - 18 - (5 if eyes == 'brow' else 0)
            stroke(d, T([(ex - 10 * s_, top + 2), (ex + 9 * s_, top - 2)]), 5, INK, amp=0.3)
    coach_bill(d, T, hx, hy, p['beak'], S['beak'])
    if cid == 'captain':
        captain_cap(d, H)
        neckerchief(d, H)
    if cid == 'ace':
        ace_helmet(d, H)
        stopwatch(d, H)
    held, gy = p.get('cane'), by + bry + 54                    # gy: the ground in front of the bucket
    gx, gy_up = xform([(-58, 0)], ox=shoulder[0], oy=shoulder[1], rot=p['wing'])[0]
    if held == 'up' and cid == 'captain':
        oar(d, T, (gx + 2, gy_up + 34), (gx - 2, gy_up - 50), True)
    if held == 'up' and cid == 'ace':
        wave_flag(d, T, gx, gy_up)
    K.near_wing(d, T, shoulder, p['wing'], S['wing'])
    if held == 'plant' and cid == 'captain':
        oar(d, T, (bx + 70, by - 6), (bx + 88, gy - 6), False)
    if held == 'plant' and cid == 'ace':
        pump(d, T, bx + 86, gy, by - 4)
    if p.get('extra') == 'sweat':
        for dx, dy in ((-34, -34), (-46, -12)):
            shape(d, T(move([(0, -10), (6, 2), (4, 8), (-4, 8), (-6, 2)], hx + dx, hy + dy)), (160, 220, 255), w=3, amp=0.3)
    return img, C, C + 10


def make_coaches():
    for cid in COACH_SKINS:
        for pose in COACH_POSES:
            name = 'coach_%s_%s' % (cid, pose)
            with own_seed(name):
                img, ax, ay = draw_coach(cid, pose)
            K.add(GROUP, name, img, ax, ay)


# ================================================================== DOJOS
# The dojos after the old one: the same yard on another side of town, at another time of day. Their sky, skyline, yard
# wall, far rooftops (the BIKE mini game's) and dojo house are the original drawings in other paint: each flat colour
# of them is swapped for another (the ink stays), into images of their own named '<image>_<dojo>'. The pool, its deck,
# the ducks and everything in the games keep their colours, so a game reads the same in every dojo.
#   harbor: noon by the sea, a blue sky, whitewashed walls and a blue roof, a navy banner
#   neon:   night in the middle of town, a starry sky over lit windows, a plum dojo with a magenta banner, lit doors
#   gold:   the golden hour on the rich side of town, a golden roof over red lacquered walls, a purple banner
# The night's unlit windows are partly lit as well, some of them in neon pink and blue.
SKY_BANDS = [(58, 64, 146), (92, 82, 170), (150, 96, 180), (224, 112, 154), (248, 146, 112), (255, 186, 102), (255, 222, 120)]
SKY_STREAK, SKY_STAR = (255, 206, 168), (255, 250, 220)
CITY = dict(back=(170, 130, 198), front=(138, 102, 174), unlit=(112, 82, 150), lit=(255, 218, 128), chimney=(150, 90, 96),
            tower=(120, 86, 120), roof=(104, 74, 106), stripe=(236, 230, 240))
BLOCKS = [(102, 74, 142), (90, 66, 128), (80, 58, 116), (126, 94, 164), (72, 52, 106), (58, 42, 86), (80, 58, 118),
          (104, 76, 142), (108, 81, 141), (88, 64, 122)]
BLOCK_LIT = (255, 206, 120)
WALL = dict(brick=(182, 92, 76), mortar=(140, 64, 56), light=(204, 116, 96), gone=(90, 46, 40))
HOUSE = dict(tin=(160, 164, 182), tin_d=(122, 124, 146), tin_l=(214, 220, 236), plank=(150, 112, 86), plank_d=(116, 84, 64),
             plank_l=(171, 141, 120), red=(204, 72, 62), red_d=(143, 50, 43), red_l=(217, 118, 110), paper=(240, 228, 200))

DOJO_PAINT = {
    'harbor': dict(
        sky=[(70, 136, 216), (88, 156, 228), (112, 178, 238), (140, 198, 244), (168, 214, 248), (196, 230, 252), (222, 242, 255)],
        streak=(255, 255, 255), star=(70, 136, 216),
        city=dict(back=(214, 208, 192), front=(178, 194, 210), unlit=(96, 126, 166), lit=(156, 196, 232), chimney=(206, 112, 88),
                  tower=(156, 120, 92), roof=(122, 90, 70), stripe=(255, 255, 255)),
        blocks=1.0, block_tint=(150, 180, 210), block_lit=(206, 232, 252),
        wall=dict(brick=(232, 232, 224), mortar=(176, 190, 206), light=(244, 244, 238), gone=(124, 144, 166)),
        house=dict(tin=(104, 160, 214), tin_d=(74, 120, 174), tin_l=(176, 214, 242), plank=(226, 220, 204), plank_d=(180, 174, 160),
                   plank_l=(240, 236, 226), red=(46, 84, 164), red_d=(30, 56, 116), red_l=(96, 136, 206))),
    'neon': dict(
        sky=[(14, 14, 40), (20, 20, 56), (28, 26, 70), (40, 32, 86), (56, 40, 104), (80, 52, 124), (112, 64, 142)],
        streak=(66, 48, 108), star=SKY_STAR,
        city=dict(back=(48, 46, 96), front=(34, 32, 74), unlit=(24, 22, 54), lit=(255, 226, 122), chimney=(76, 44, 76),
                  tower=(52, 42, 84), roof=(42, 34, 70), stripe=(255, 96, 186)),
        blocks=0.5, block_tint=(64, 56, 120), block_lit=(255, 214, 120),
        wall=dict(brick=(96, 56, 74), mortar=(64, 38, 56), light=(116, 70, 90), gone=(44, 26, 40)),
        house=dict(tin=(66, 68, 104), tin_d=(48, 50, 82), tin_l=(104, 108, 156), plank=(96, 70, 88), plank_d=(72, 52, 68),
                   plank_l=(122, 94, 112), red=(226, 58, 170), red_d=(150, 30, 120), red_l=(255, 140, 222), paper=(255, 226, 150))),
    'gold': dict(
        sky=[(150, 62, 112), (186, 78, 112), (222, 104, 98), (242, 138, 84), (250, 172, 76), (255, 204, 92), (255, 232, 150)],
        streak=(255, 238, 196), star=(150, 62, 112),
        city=dict(back=(228, 180, 116), front=(198, 142, 92), unlit=(152, 98, 68), lit=(255, 242, 176), chimney=(180, 92, 62),
                  tower=(162, 112, 72), roof=(140, 92, 58), stripe=(255, 255, 255)),
        blocks=0.85, block_tint=(200, 130, 90), block_lit=(255, 238, 170),
        wall=dict(brick=(236, 208, 146), mortar=(196, 160, 102), light=(246, 224, 166), gone=(170, 130, 82)),
        house=dict(tin=(236, 186, 66), tin_d=(196, 146, 46), tin_l=(255, 228, 140), plank=(172, 76, 62), plank_d=(130, 52, 46),
                   plank_l=(198, 106, 88), red=(122, 54, 156), red_d=(86, 32, 112), red_l=(166, 108, 206))),
}


def repaint(img, swap):
    """img with each colour of swap (rgb -> rgb) replaced; the rest, ink and see-through included, as it was."""
    a = np.array(img.convert('RGBA'))
    out = a.copy()
    rgb = a[..., :3]
    for old, new in swap.items():
        hit = np.all(rgb == np.array(old, dtype=np.uint8), axis=-1)
        out[hit, :3] = new
    return Image.fromarray(out, 'RGBA')


def light_windows(img, unlit, choices):
    """The night: each window (a patch of the unlit colour) lit, or not, by its own throw of the dice."""
    a = np.array(img.convert('RGBA'))
    h, w = a.shape[:2]
    hit = np.all(a[..., :3] == np.array(unlit, dtype=np.uint8), axis=-1)
    seen = np.zeros_like(hit)
    R = random.Random(77)
    for y in range(h):
        for x in range(w):
            if not hit[y, x] or seen[y, x]:
                continue
            stack, patch = [(y, x)], []
            seen[y, x] = True
            while stack:
                cy, cx = stack.pop()
                patch.append((cy, cx))
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and hit[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
            if len(patch) > 60:                     # not a window
                continue
            r, col = R.random(), None
            for p, c in choices:
                if r < p:
                    col = c
                    break
                r -= p
            if col:
                for cy, cx in patch:
                    a[cy, cx, :3] = col
    return Image.fromarray(a, 'RGBA')


def make_dojos():
    src = lambda n: Image.open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', n + '.png'))
    files = {}
    for dojo, P in DOJO_PAINT.items():
        sky = dict(zip(SKY_BANDS, P['sky']))
        sky.update({SKY_STREAK: P['streak'], SKY_STAR: P['star']})
        city = {CITY[k]: v for k, v in P['city'].items()}
        k, t = P['blocks'], P['block_tint']
        blocks = {c: tuple(int(min(255, (c[i] * k + t[i] * (1 - k)) if k < 1 else (c[i] * 0.4 + t[i] * 0.6))) for i in range(3)) for c in BLOCKS}
        blocks[BLOCK_LIT] = P['block_lit']
        wall = {WALL[k]: v for k, v in P['wall'].items()}
        house = {HOUSE[k]: v for k, v in P['house'].items()}
        out = dict(sky=repaint(src('sky'), sky), city=repaint(src('city'), city), blocks=repaint(src('blocks'), blocks),
                   wall=repaint(src('wall'), wall), cliff=repaint(src('cliff'), house))
        if dojo == 'neon':
            out['city'] = light_windows(out['city'], P['city']['unlit'],
                                        [(0.3, P['city']['lit']), (0.05, (255, 96, 186)), (0.05, (110, 232, 255))])
        for name, img in out.items():
            key = '%s_%s' % (name, dojo)
            K.save_png(img, key + '.png')
            files[key] = 'assets/%s.png' % key
            m = dict(K_META[name])
            if name == 'sky':
                m.update(top=list(P['sky'][0]), bottom=list(P['sky'][-1]))
            if name == 'blocks':
                m.update(bottom=list(blocks[tuple(K_META['blocks']['bottom'])]))
            META[key] = m
    return files


def make_moon():
    """The night's moon: full and a little cratered."""
    def paint(d):
        shape(d, circle(150, 150, 86, 48), (255, 246, 206), w=7, amp=1.0)
        for x, y, r in ((122, 124, 18), (178, 168, 13), (142, 190, 9), (186, 116, 8)):
            shape(d, circle(x, y, r, 18), (238, 224, 172), w=3, amp=0.4)
        stroke(d, arc(150, 150, 70, 70, 200, 250, 10), 6, WHITE, amp=0.3)
    piece('moon', paint, 300, 300, 150, 150)

    def dojo_icon(d):                               # a little dojo roof over a door, for the DOJOS button
        shape(d, rrect(16, 32, 56, 64, 2), (196, 132, 76), w=4, amp=0.3)
        shape(d, rrect(28, 42, 44, 64, 1), (240, 228, 200), w=3, amp=0.2)
        shape(d, [(2, 30), (12, 32), (22, 16), (50, 16), (60, 32), (70, 30), (62, 40), (10, 40)], (204, 72, 62), w=4, amp=0.4)
        shape(d, rrect(30, 6, 42, 16, 2), (204, 72, 62), w=3, amp=0.2)
    img, d = canvas(72, 72)
    with own_seed('ic_dojo'):
        dojo_icon(d)
    K.add(GROUP, 'ic_dojo', img, 36, 38)

    def whistle(d):                                 # a coach's whistle on its red cord, for the COACH button
        stroke(d, arc(22, 26, 14, 16, 120, 400, 18), 4, (226, 56, 64), amp=0.3)
        shape(d, [(26, 34), (60, 30), (62, 42), (44, 44)], (214, 220, 232), w=4, amp=0.3)
        shape(d, circle(34, 46, 14, 20), (214, 220, 232), w=4, amp=0.3)
        fillpoly(d, circle(34, 46, 5, 10), (90, 94, 112))
        stroke(d, [(30, 40), (36, 37)], 2, WHITE, amp=0)
    img, d = canvas(72, 72)
    with own_seed('ic_coach'):
        whistle(d)
    K.add(GROUP, 'ic_coach', img, 36, 40)


def make_pad_icons():
    """The bike's HOP button: an arrow up (its GO button has the play arrow)."""
    def arrow(d):
        shape(d, [(36, 4), (67, 37), (49, 37), (49, 68), (23, 68), (23, 37), (5, 37)], (255, 214, 64), w=6, amp=0.4)
        stroke(d, [(36, 14), (55, 33)], 4, WHITE, amp=0.2)
    img, d = canvas(72, 72)
    with own_seed('ic_up'):
        arrow(d)
    K.add(GROUP, 'ic_up', img, 36, 38)


def write_manifest(frames, files):
    path = os.path.join(K.OUT, 'more.js')
    data = dict(images=files, frames=frames, meta=META)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('/* generated by tools/more_art.py - do not edit. The new drawings, added to the original ones of assets/manifest.js */\n')
        fh.write('(function (A, M) {\n')
        fh.write('  Object.assign(A.images, M.images); Object.assign(A.frames, M.frames); Object.assign(A.meta, M.meta);\n')
        fh.write('})(window.DDD_ASSETS, ')
        json.dump(data, fh, separators=(',', ':'))
        fh.write(');\n')


def main():
    print('Drawing the new things...')
    make_robo_racer()
    make_race()
    make_wrestle()
    make_dive_things()
    make_swim_things()
    make_bike_things()
    make_wrestle_things()
    make_coaches()
    make_moon()
    make_pad_icons()
    looks = make_dojos()
    frames, files = K.pack_group(GROUP)
    write_manifest(frames, dict(files, **looks))
    print('Done: %d drawings' % len(frames))


if __name__ == '__main__':
    main()
