"""Build 'Xeno': a procedural alien cipher face. One glyph per a-z / 0-9, same shape for upper case."""
import math, sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

UPM, ADV, W = 1000, 620, 62
def rng(seed):
    s = seed & 0xFFFFFFFF
    def r():
        nonlocal s
        s = (s + 0x6D2B79F5) & 0xFFFFFFFF
        t = s
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296
    return r

def poly(pen, pts):
    pts = [(round(x), round(y)) for x, y in pts]
    pen.moveTo(pts[0])
    for p in pts[1:]: pen.lineTo(p)
    pen.closePath()

def area(pts):
    return sum(pts[i][0]*pts[i-1][1] - pts[i-1][0]*pts[i][1] for i in range(len(pts))) / 2

def cw(pts):  # TrueType outer contours run clockwise (negative signed area in y-up coords)
    return pts if area(pts) < 0 else pts[::-1]
def ccw(pts):
    return pts[::-1] if area(pts) < 0 else pts

def stroke(pen, x1, y1, x2, y2, w=W):
    dx, dy = x2-x1, y2-y1; L = math.hypot(dx, dy) or 1
    nx, ny = -dy/L*w/2, dx/L*w/2
    poly(pen, cw([(x1+nx, y1+ny), (x2+nx, y2+ny), (x2-nx, y2-ny), (x1-nx, y1-ny)]))

def circ(cx, cy, r, n=32, a0=0, a1=2*math.pi):
    return [(cx + r*math.cos(a0 + (a1-a0)*i/n), cy + r*math.sin(a0 + (a1-a0)*i/n)) for i in range(n)]

def ring(pen, cx, cy, r, w=W):
    poly(pen, cw(circ(cx, cy, r+w/2)))
    poly(pen, ccw(circ(cx, cy, r-w/2)))

def dot(pen, cx, cy, r=46):
    poly(pen, cw(circ(cx, cy, r, 20)))

def arc(pen, cx, cy, r, a0, a1, w=W):
    n = 24
    outer = [(cx + (r+w/2)*math.cos(a0+(a1-a0)*i/n), cy + (r+w/2)*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
    inner = [(cx + (r-w/2)*math.cos(a0+(a1-a0)*i/n), cy + (r-w/2)*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
    poly(pen, cw(outer + inner[::-1]))

X0, X1, MID, TOP = 90, 530, 310, 700
BASES = ['spine', 'ring', 'vee', 'hat', 'arcL', 'arcR', 'tri', 'twin', 'gate', 'zig']
MODS = ['dotTop', 'dotIn', 'dotLow', 'bar', 'tickL', 'tickR', 'slash', 'mini', 'foot', 'crown']

def build(ch, seed):
    r = rng(seed)
    base = BASES[int(r()*len(BASES))]
    mods = []
    for _ in range(1 + int(r()*2)):
        m = MODS[int(r()*len(MODS))]
        if m not in mods: mods.append(m)
    return base, tuple(sorted(mods))

def draw(pen, base, mods):
    if base == 'spine': stroke(pen, MID, 0, MID, TOP)
    elif base == 'ring': ring(pen, MID, 330, 200)
    elif base == 'vee': stroke(pen, X0, TOP, MID, 0); stroke(pen, MID, 0, X1, TOP)
    elif base == 'hat': stroke(pen, X0, 0, MID, TOP); stroke(pen, MID, TOP, X1, 0)
    elif base == 'arcL': arc(pen, MID+40, 350, 230, math.pi*0.35, math.pi*1.65)
    elif base == 'arcR': arc(pen, MID-40, 350, 230, -math.pi*0.65, math.pi*0.65)
    elif base == 'tri':
        pts = [(X0, 30), (X1, 30), (MID, TOP)]
        for i in range(3): stroke(pen, *pts[i], *pts[(i+1) % 3])
    elif base == 'twin': stroke(pen, X0+60, 0, X0+60, TOP); stroke(pen, X1-60, 0, X1-60, TOP)
    elif base == 'gate': stroke(pen, X0, 0, X0, TOP-60); stroke(pen, X1, 0, X1, TOP-60); stroke(pen, X0-W/2, TOP-60, X1+W/2, TOP-60)
    elif base == 'zig': stroke(pen, X0, TOP, X1, TOP); stroke(pen, X1, TOP, X0, 0); stroke(pen, X0, 0, X1, 0)
    for m in mods:
        if m == 'dotTop': dot(pen, MID, TOP+90)
        elif m == 'dotIn': dot(pen, MID, 330, 40)
        elif m == 'dotLow': dot(pen, MID, -110)
        elif m == 'bar': stroke(pen, X0-20, 360, X1+20, 360)
        elif m == 'tickL': stroke(pen, X0-30, TOP, X0+110, TOP-120)
        elif m == 'tickR': stroke(pen, X1+30, 0, X1-110, 120)
        elif m == 'slash': stroke(pen, X0, 120, X1, 560)
        elif m == 'mini': ring(pen, X1-20, TOP-30, 60, 44)
        elif m == 'foot': stroke(pen, X0, 0, X1, 0)
        elif m == 'crown': stroke(pen, X0+40, TOP+70, X1-40, TOP+70)

chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
seen, specs = set(), {}
for i, ch in enumerate(chars):
    seed = 7919 * (i + 1)
    while True:
        sp = build(ch, seed)
        if sp not in seen: break
        seed += 104729
    seen.add(sp); specs[ch] = sp

order = ['.notdef', 'space'] + [f'x_{c}' for c in chars] + ['x_period', 'x_comma', 'x_colon', 'x_hyphen', 'x_question', 'x_excl']
fb = FontBuilder(UPM, isTTF=True)
fb.setupGlyphOrder(order)
cmap = {32: 'space'}
for c in chars:
    cmap[ord(c)] = f'x_{c}'
    if c.isalpha(): cmap[ord(c.upper())] = f'x_{c}'
cmap.update({ord('.'): 'x_period', ord(','): 'x_comma', ord(':'): 'x_colon', ord('-'): 'x_hyphen', ord('?'): 'x_question', ord('!'): 'x_excl'})
fb.setupCharacterMap(cmap)
glyphs = {}
def g(fn):
    p = TTGlyphPen(None); fn(p); return p.glyph()
glyphs['.notdef'] = g(lambda p: ring(p, MID, 330, 180, 30))
glyphs['space'] = TTGlyphPen(None).glyph()
for c in chars: glyphs[f'x_{c}'] = g(lambda p, c=c: draw(p, *specs[c]))
glyphs['x_period'] = g(lambda p: dot(p, MID, 40, 50))
glyphs['x_comma'] = g(lambda p: stroke(p, MID+30, 90, MID-40, -110))
glyphs['x_colon'] = g(lambda p: (dot(p, MID, 40, 46), dot(p, MID, 420, 46)))
glyphs['x_hyphen'] = g(lambda p: stroke(p, X0+40, 330, X1-40, 330))
glyphs['x_question'] = g(lambda p: (ring(p, MID, 470, 140), dot(p, MID, 40)))
glyphs['x_excl'] = g(lambda p: (stroke(p, MID, 220, MID, TOP), dot(p, MID, 40)))
fb.setupGlyf(glyphs)
metrics = {n: (ADV if n != 'space' else 380, glyphs[n].xMin if hasattr(glyphs[n], 'xMin') and glyphs[n].numberOfContours else 0) for n in order}
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=900, descent=-260)
fb.setupNameTable({'familyName': 'Xeno', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=900, sTypoDescender=-260, usWinAscent=900, usWinDescent=260, sxHeight=520, sCapHeight=700)
fb.setupPost()
fb.font['head'].fontRevision = 1.0
out = sys.argv[1]
fb.save(out.replace('.woff2', '.ttf'))
fb.font.flavor = 'woff2'
fb.save(out)
print({c: specs[c] for c in 'saad'})
