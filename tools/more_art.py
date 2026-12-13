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
import re
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import art_kit as K  # noqa: E402
from art_kit import INK, RUST, WHITE, arc, brush, canvas, circle, dark, ellipse_pts, fillpoly, light, move, outlined_stroke, own_seed, rrect, shape, stroke, union, wobble, xform  # noqa: E402,F401

GROUP = 'more'
META = {}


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
    frames, files = K.pack_group(GROUP)
    write_manifest(frames, files)
    print('Done: %d drawings' % len(frames))


if __name__ == '__main__':
    main()
