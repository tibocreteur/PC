# Police « Setup Pix », dessinée pour ce site. Grille 5 x 9 ; deux cases qui se touchent en diagonale
# sont reliées par deux congés, d'où les angles échancrés. Relancer : python fonts/build.py
import base64, io, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

U, R = 100, 55   # côté d'une case, rayon des congés
G = {
'0':".###.|#...#|#...#|#...#|#...#|#...#|#...#|#...#|.###.",
'1':"..#|.##|#.#|..#|..#|..#|..#|..#|..#",
'2':".###.|#...#|....#|....#|.###.|#....|#....|#....|#####",
'3':"####.|....#|....#|....#|.###.|....#|....#|....#|####.",
'4':"#...#|#...#|#...#|#...#|.####|....#|....#|....#|....#",
'5':"#####|#....|#....|####.|....#|....#|....#|#...#|.###.",
'6':".###.|#...#|#....|#....|####.|#...#|#...#|#...#|.###.",
'7':"#####|....#|....#|...#.|...#.|..#..|..#..|..#..|..#..",
'8':".###.|#...#|#...#|#...#|.###.|#...#|#...#|#...#|.###.",
'9':".###.|#...#|#...#|#...#|.####|....#|....#|#...#|.###.",
'A':".###.|#...#|#...#|#...#|#####|#...#|#...#|#...#|#...#",
'B':"####.|#...#|#...#|#...#|####.|#...#|#...#|#...#|####.",
'C':".###.|#...#|#....|#....|#....|#....|#....|#...#|.###.",
'D':"####.|#...#|#...#|#...#|#...#|#...#|#...#|#...#|####.",
'E':"#####|#....|#....|#....|####.|#....|#....|#....|#####",
'F':"#####|#....|#....|#....|####.|#....|#....|#....|#....",
'G':".###.|#...#|#....|#....|#.###|#...#|#...#|#...#|.###.",
'H':"#...#|#...#|#...#|#...#|#####|#...#|#...#|#...#|#...#",
'I':"###|.#.|.#.|.#.|.#.|.#.|.#.|.#.|###",
'J':"....#|....#|....#|....#|....#|....#|#...#|#...#|.###.",
'K':"#...#|#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#|#...#",
'L':"#....|#....|#....|#....|#....|#....|#....|#....|#####",
'M':"#...#|##.##|##.##|#.#.#|#.#.#|#...#|#...#|#...#|#...#",
'N':"#...#|##..#|##..#|#.#.#|#.#.#|#..##|#..##|#...#|#...#",
'O':".###.|#...#|#...#|#...#|#...#|#...#|#...#|#...#|.###.",
'P':"####.|#...#|#...#|#...#|####.|#....|#....|#....|#....",
'Q':".###.|#...#|#...#|#...#|#...#|#...#|#.#.#|#..#.|.##.#",
'R':"####.|#...#|#...#|#...#|####.|#.#..|#..#.|#...#|#...#",
'S':".###.|#...#|#....|#....|.###.|....#|....#|#...#|.###.",
'T':"#####|..#..|..#..|..#..|..#..|..#..|..#..|..#..|..#..",
'U':"#...#|#...#|#...#|#...#|#...#|#...#|#...#|#...#|.###.",
'V':"#...#|#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..|..#..",
'W':"#...#|#...#|#...#|#...#|#.#.#|#.#.#|##.##|##.##|#...#",
'X':"#...#|#...#|.#.#.|.#.#.|..#..|.#.#.|.#.#.|#...#|#...#",
'Y':"#...#|#...#|#...#|.#.#.|..#..|..#..|..#..|..#..|..#..",
'Z':"#####|....#|....#|...#.|..#..|.#...|#....|#....|#####",
'%':"##..#|##..#|...#.|...#.|..#..|.#...|.#...|#..##|#..##",
'€':"..###|.#...|#....|####.|#....|####.|#....|.#...|..###",
'+':".....|.....|..#..|..#..|#####|..#..|..#..|.....|.....",
'-':"....|....|....|....|####|....|....|....|....",
'×':".....|.....|#...#|.#.#.|..#..|.#.#.|#...#|.....|.....",
'&':".##..|#..#.|#..#.|.##..|.##..|#..#.|#...#|#..#.|.##.#",
',':".|.|.|.|.|.|.|#|#|#",
'.':".|.|.|.|.|.|.|#|#",
':':".|.|#|#|.|.|.|#|#",
"'":"#|#|.|.|.|.|.|.|.",
'/':"....#|....#|...#.|...#.|..#..|.#...|.#...|#....|#....",
}
ACCENTS = {'acute': [(3,-3),(2,-2)], 'grave': [(1,-3),(2,-2)], 'hat': [(2,-3),(1,-2),(3,-2)]}

def shape(pen, pts):
    # même sens de rotation pour tous les contours, sinon les recouvrements se trouent
    area = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(pts, pts[1:]+pts[:1]))
    if area > 0: pts = pts[::-1]
    pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()

def glyph(cells):
    pen = TTGlyphPen(None)
    X = lambda x: 50 + x*U
    Y = lambda y: (9-y)*U
    for x, y in cells:
        r = x+1; b = y+1
        shape(pen, [(X(x),Y(y)),(X(r),Y(y)),(X(r),Y(b)),(X(x),Y(b))])
        if (x+1,y) in cells: shape(pen, [(X(r)-3,Y(y)),(X(r)+3,Y(y)),(X(r)+3,Y(b)),(X(r)-3,Y(b))])
        if (x,y+1) in cells: shape(pen, [(X(x),Y(b)+3),(X(r),Y(b)+3),(X(r),Y(b)-3),(X(x),Y(b)-3)])
    for x, y in cells:
        for dx in (1,-1):
            if (x+dx,y+1) in cells and (x+dx,y) not in cells and (x,y+1) not in cells:
                vx, vy = X(x+(1 if dx > 0 else 0)), Y(y+1)
                for sx, sy in ((dx,1),(-dx,-1)):          # case vide en haut, puis en bas
                    a, v, c = (vx+sx*R, vy), (vx, vy), (vx, vy+sy*R)
                    area = (v[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(v[1]-a[1])
                    if area > 0: a, c = c, a
                    pen.moveTo(v); pen.lineTo(a); pen.qCurveTo(v, c); pen.closePath()
    return pen.glyph()

glyphs, widths, cmap = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (600,0)}, {}
def add(char, cells, cols):
    name = 'u%04X' % ord(char)
    glyphs[name] = glyph(cells); widths[name] = (cols*U+100, 0); cmap[ord(char)] = name
def cells_of(s):
    return {(x,y) for y, row in enumerate(s.split('|')) for x, c in enumerate(row) if c == '#'}

for ch, s in G.items():
    add(ch, cells_of(s), len(s.split('|')[0]))
    if ch.isalpha(): cmap[ord(ch.lower())] = cmap[ord(ch)]
for ch, base, acc in (('É','E','acute'),('È','E','grave'),('Ê','E','hat'),('À','A','grave'),('Â','A','hat'),('Î','I','hat'),('Ô','O','hat')):
    dx = -1 if base == 'I' else 0
    add(ch, cells_of(G[base]) | {(x+dx,y) for x, y in ACCENTS[acc]}, len(G[base].split('|')[0]))
    cmap[ord(ch.lower())] = cmap[ord(ch)]
for ch, cols in ((' ',2.4),('\u00a0',2.4),('\u202f',1.6)):
    add(ch, set(), cols)
cmap[0x2212] = cmap[ord('-')]; cmap[0x2019] = cmap[ord("'")]

order = list(glyphs)
for n in order:
    g = glyphs[n]; g.recalcBounds(None); widths[n] = (int(widths[n][0]), getattr(g, 'xMin', 0))
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(widths)
fb.setupHorizontalHeader(ascent=1000, descent=-200)
fb.setupNameTable({'familyName':'Setup Pix','styleName':'Regular'})
fb.setupOS2(sTypoAscender=1000, sTypoDescender=-200, usWinAscent=1250, usWinDescent=250, sCapHeight=900)
fb.setupPost()
fb.font.flavor = 'woff2'
out = io.BytesIO(); fb.save(out)
here = os.path.dirname(os.path.abspath(__file__))
open(os.path.join(here,'setup-pix.css'),'w').write(
    '@font-face{font-family:"Setup Pix";src:url(data:font/woff2;base64,%s) format("woff2");font-display:block}\n'
    % base64.b64encode(out.getvalue()).decode())
print('ok', len(order), 'glyphes', len(out.getvalue()), 'octets')
