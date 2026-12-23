"""Draws the home page's facade (#services) and writes it into index.html, es/index.html and pt/index.html, inside
<svg class="facade">. Run it after changing a drawing here, then tools/version.py and tools/csp.py (the drawing is markup,
not script, so the security policy itself does not change).

One building front of three bays under a shared cornice, on one ground line, and in the bays one building at three
stages, the firm's three practices in order:

  I   Development advisory: the typical floor of the tower on the home page (level 18), pinned to the drafting sheet
      before the design is final: the terrace's edge swelling like a tide and the glass behind it, eight columns, a
      core of two lifts, the stair and the lift lobby, the party wall, two residences (the bay side east, the city side
      west), each with its door off the lobby and a bedroom in either corner, a dimension string on the column lines,
      a scale bar and a north point in the sheet's title strip. The bay-side residence is priced, in bronze.
  II  Sales & marketing: the same tower in elevation, 34 levels from tools/building.py (the port of _src/model.js), its
      terraces stepping round it level by level and the louvred screen of its crown, the sales pavilion under its
      long canopy at the foot, and a level rule beside it whose bronze bracket is release one, sold out. The
      residences under contract, the weekly report's thirty, stand in bronze each in its place.
  III Private clients: the same tower's front door at street level, drawn closer: the canopy on its one column, the
      pavilion's glass and screens, a pair of tall doors with the right leaf open, the light inside falling down the
      two steps to the pavement, and the tower's terraces going on up past the top of the bay.

Each bay is one <g> (the page's CSS lights the bronze in the <g> of the practice in hand, by its position, so the three
stay the only <g> elements in the drawing). Pens, as DESIGN.md sets them: "pf" profile, plain object, "dt" detail,
"hatch" hatch; "w" is poche (cut wall, filled in ink), "k" a solid mark in ink, "b" bronze (what is priced or sold, and
the light), "br" a bronze line. Every stroked path draws itself in order of its --i, profile first; the fills carry the
--i of the last line of their bay, so they come in once their outlines stand.
"""
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
# the building in every bay is the tower on the home page, from the same port of _src/model.js the specimens use
from building import (EL, FLOORS, PODIUM, CROWN, PLANS, RES0, RES1, RELEASES, SIGNED, cell, sold,  # noqa: E402
                      tower_paths, outline as tower_outline)
G = 296.5                                           # the bays' floor, where each drawing stands


def n(v):
    s = f'{v:.2f}'.rstrip('0').rstrip('.')
    return '0' if s == '-0' else s


class Pen:
    def __init__(self):
        self.out = []
        self.i = 0

    def path(self, d, cls=''):
        c = f' class="{cls}"' if cls else ''
        self.out.append(f'<path{c} style="--i:{self.i}" pathLength="1" d="{d}"/>')
        self.i += 1

    def fill(self, d, cls):
        # a fill comes in with the last line drawn before it
        self.out.append(f'<path class="{cls}" style="--i:{max(self.i - 1, 0)}" d="{d}"/>')


def rect(x, y, w, h):
    return f'M{n(x)} {n(y)}h{n(w)}v{n(h)}h{n(-w)}Z'


def line(x1, y1, x2, y2):
    return f'M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}'


def hline(x1, x2, y):
    return f'M{n(x1)} {n(y)}H{n(x2)}'


def vline(x, y1, y2):
    return f'M{n(x)} {n(y1)}V{n(y2)}'


def circle(cx, cy, r):
    return f'M{n(cx - r)} {n(cy)}a{n(r)} {n(r)} 0 1 0 {n(2 * r)} 0a{n(r)} {n(r)} 0 1 0 {n(-2 * r)} 0'


def rrect(x0, y0, x1, y1, r):
    """a rectangle with round corners, drawn clockwise from the top edge"""
    return (f'M{n(x0 + r)} {n(y0)}H{n(x1 - r)}A{n(r)} {n(r)} 0 0 1 {n(x1)} {n(y0 + r)}V{n(y1 - r)}'
            f'A{n(r)} {n(r)} 0 0 1 {n(x1 - r)} {n(y1)}H{n(x0 + r)}A{n(r)} {n(r)} 0 0 1 {n(x0)} {n(y1 - r)}'
            f'V{n(y0 + r)}A{n(r)} {n(r)} 0 0 1 {n(x0 + r)} {n(y0)}Z')


# ------------------------------------------------------------------------------------------- the frame and the cornice
def frame():
    """The ground and the building's front: the plinth on its line of earth, the outer frame, the cornice, the attic
    and the pilasters, each with a plinth block and a cap, between the bays."""
    out = ['<rect class="lt" x="23" y="59" width="369" height="237"/><rect class="lt" x="408" y="59" width="384" height="237"/>'
           '<rect class="lt" x="808" y="59" width="369" height="237"/>']
    out.append('<path class="pf" style="--i:0" pathLength="1" d="M0 310.5H1200M8 296.5H1192"/>')
    # the earth, in two halves so a phone can keep one of them
    marks = [f'M{x} 311l-9 9' for x in range(12, 1200, 16)]
    out.append(f'<path class="hatch" style="--i:1" pathLength="1" d="{"".join(marks[0::2])}"/>')
    out.append(f'<path class="hatch alt" style="--i:1" pathLength="1" d="{"".join(marks[1::2])}"/>')
    out.append('<path class="pf" style="--i:1" pathLength="1" d="M8.5 310V46.5H1191.5V310M8 58.5H1192"/>')
    d = 'M8 44.5H1192M8 42.5H1192M0 34.5H1200V28.5H0ZM2 26.5H1198M40 26.5V16.5H1160V26.5M40 18.5H1160'
    out.append(f'<path class="ent" style="--i:2" pathLength="1" d="{d}"/>')
    attic = [f'M{x} 18.5V26.5' for x in (400, 800)] + [rect(x, 20.5, w, 4) for x, w in ((48, 344), (408, 384), (808, 344))]
    out.append(f'<path class="ent dt" style="--i:3" pathLength="1" d="{"".join(attic)}"/>')
    dent = ''.join(f'M{x} 40.5h4v-6h-4Z' for x in range(12, 1190, 8))
    out.append(f'<path class="ent dt dent" style="--i:3" pathLength="1" d="{dent}"/>')
    pil = []
    for a, b in ((8.5, 22.5), (392.5, 407.5), (792.5, 807.5), (1177.5, 1191.5)):
        pil += [vline(x, 58.5, G) for x in (a, b) if x not in (8.5, 1191.5)]
        # a plinth block at the foot and a cap under the architrave, a little wider than the shaft
        x0, x1 = max(a - 2, 8.5), min(b + 2, 1191.5)
        pil += [hline(x0, x1, 286.5), hline(x0, x1, 64.5), hline(x0, x1, 62.5)]
        pil += [vline(x0, 286.5, G) if x0 > 8.5 else '', vline(x1, 286.5, G) if x1 < 1191.5 else '']
    out.append(f'<path class="dt" style="--i:3" pathLength="1" d="{"".join(pil)}"/>')
    return '\n        '.join(out)


# ---------------------------------------------------------------------------------------- I: the typical floor, on paper
TYP = 17                                            # level 18, a typical floor of release one


def typical():
    """Level 18's glass line and terrace edge from the tower's own model, turned back square to the sheet (the model
    twists the tower a little floor by floor; a plan is drawn on the building's grid)."""
    g, e = PLANS[TYP]
    rot = 0.12 * min(1, (TYP - PODIUM) / (CROWN - PODIUM))
    c, s_ = math.cos(-rot), math.sin(-rot)
    turn = lambda p: (c * p[0] - s_ * p[1], s_ * p[0] + c * p[1])
    return [turn(q) for q in g], [turn(q) for q in e]


def plan():
    p = Pen()
    CX, CY = 207.5, 172                             # the plan's centre: the core's middle, on the party wall
    U = 21                                          # one model unit, in the bay's units
    SX0, SY0, SX1, SY1 = 87.5, 78.5, 327.5, 284.5   # the sheet
    TS = 266.5                                      # the title strip's top
    P = lambda x, z: (CX + x * U, CY - z * U)       # north up, the bay (east) to the right
    ring = lambda pts: 'M' + 'L'.join(f'{n(P(x, z)[0])} {n(P(x, z)[1])}' for x, z in pts) + 'Z'
    glass, edge = typical()
    gx = max(x for x, z in glass)
    zn = max(z for x, z in glass)                   # the glass on the north and south faces, where they run straight
    # the sheet first, pinned at its two top corners, with its title strip along the foot
    p.path(rect(SX0, SY0, SX1 - SX0, SY1 - SY0) + hline(SX0, SX1, TS) + vline(287.5, TS, SY1), 'dt')
    # the floor plate: the terrace's edge in the profile pen, swelling like a tide; the glass behind it
    p.path(ring(edge), 'pf')
    p.path(ring(glass))
    # the core: two lifts on the north, the stair on the south, the lift lobby between, opening east and west
    KX, KZ = 1.1, 1.0
    core = []
    for x0, x1 in ((-0.95, -0.08), (0.08, 0.95)):
        a, b = P(x0, 0.9), P(x1, 0.3)
        core += [rect(a[0], a[1], b[0] - a[0], b[1] - a[1]), line(a[0], a[1], b[0], b[1]), line(b[0], a[1], a[0], b[1])]
    a, b = P(-0.95, -0.3), P(0.95, -0.9)
    core += [rect(a[0], a[1], b[0] - a[0], b[1] - a[1])] + [vline(a[0] + i * (b[0] - a[0]) / 12, a[1], b[1]) for i in range(1, 12)]
    core.append(hline(a[0], b[0], (a[1] + b[1]) / 2))
    p.path(''.join(core), 'dt')
    # two residences, a door to each off the lobby, and in each a bedroom in either corner on its own door
    rooms, doors = [], []
    for sx in (1, -1):
        for sz in (1, -1):
            # the bedroom's wall: on from the core's corner toward the glass, with its door in it
            a, b, c2 = P(sx * KX, sz * KZ), P(sx * 1.75, sz * KZ), P(sx * 2.35, sz * KZ)
            g_ = P(sx * (gx - 0.02), sz * KZ)
            rooms.append(hline(b[0], a[0], a[1]) if sx > 0 else hline(a[0], b[0], a[1]))
            rooms.append(hline(c2[0], g_[0], a[1]))
            r = abs(c2[0] - b[0])
            sweep = 1 if sx * sz > 0 else 0
            doors.append(f'M{n(b[0])} {n(b[1])}V{n(b[1] - sz * r)}A{n(r)} {n(r)} 0 0 {sweep} {n(c2[0])} {n(c2[1])}')
            # the bath and dressing room behind it, between the core's line and the party wall
            t = P(sx * KX, sz * (zn - 0.02))
            rooms.append(vline(a[0], a[1], t[1]))
        # the entry, through the core's east or west wall
        e0, e1 = P(sx * KX, 0.22), P(sx * KX, -0.22)
        r = abs(e1[1] - e0[1])
        doors.append(f'M{n(e0[0])} {n(e0[1])}H{n(e0[0] + sx * r)}A{n(r)} {n(r)} 0 0 {1 if sx > 0 else 0} {n(e1[0])} {n(e1[1])}')
    p.path(''.join(rooms), 'dt')
    p.path(''.join(doors), 'dt')
    # the dimension string over the north front, on the column lines, and the column grid above it
    xs = [P(-gx, 0)[0], P(-1.2, 0)[0], CX, P(1.2, 0)[0], P(gx, 0)[0]]
    top = P(0, max(z for x, z in edge))[1] - 8
    dim = [hline(xs[0] - 5, xs[-1] + 5, top)] + [vline(x, top - 4, top + 5) for x in xs]
    dim += [line(x - 2.5, top + 2.5, x + 2.5, top - 2.5) for x in xs]
    dim += [circle(x, top - 10, 3.5) + vline(x, top - 6.5, top - 4) for x in xs[1:-1]]
    p.path(''.join(dim), 'dt')
    # the title strip: a scale bar in four parts, and the north point
    p.path(rect(99.5, 273.5, 64, 4) + ''.join(vline(x, 273.5, 277.5) for x in (115.5, 131.5, 147.5)) + circle(307.5, 275.5, 5.5)
           + 'M307.5 268.5L310 279L307.5 277L305 279Z', 'dt')
    p.path(circle(SX0 + 6, SY0 + 6, 1.6) + circle(SX1 - 6, SY0 + 6, 1.6), 'dt')
    # the priced residence, the bay side, in bronze: inside the glass east of the party wall, less the core's half
    east = [q for q in glass if q[0] > 0.001]
    i = next(j for j in range(len(glass)) if glass[j][0] > 0.001 and glass[j - 1][0] <= 0.001)
    east = [glass[(i + j) % len(glass)] for j in range(len(glass)) if glass[(i + j) % len(glass)][0] > 0.001]
    z0, z1 = east[0][1], east[-1][1]
    pts = [(0, z0)] + east + [(0, z1), (0, KZ if z1 > 0 else -KZ), (KX, KZ if z1 > 0 else -KZ), (KX, -KZ if z1 > 0 else KZ), (0, -KZ if z1 > 0 else KZ)]
    p.fill(ring([(x + (0.06 if x <= 0.001 else 0), z) for x, z in pts]), 'b')
    # the cut: the core's walls (the entries are gaps), the party wall, and the columns
    w = []
    def wall(x0, z0_, x1, z1_, t=2.5):
        a, b = P(x0, z0_), P(x1, z1_)
        xa, xb, ya, yb = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])
        if xb - xa < t:
            xa, xb = (xa + xb - t) / 2, (xa + xb + t) / 2
        if yb - ya < t:
            ya, yb = (ya + yb - t) / 2, (ya + yb + t) / 2
        w.append(rect(xa, ya, xb - xa, yb - ya))
    wall(-KX, KZ, KX, KZ)
    wall(-KX, -KZ, KX, -KZ)
    for sx in (1, -1):
        wall(sx * KX, KZ, sx * KX, 0.22)
        wall(sx * KX, -0.22, sx * KX, -KZ)
    wall(-0.95, 0.27, 0.95, 0.27, 1.5)
    wall(0, KZ, 0, zn - 0.02, 3.2)
    wall(0, -KZ, 0, -zn + 0.02, 3.2)
    for x in (-1.2, 1.2):
        for z in (zn - 0.14, -zn + 0.14):
            a = P(x, z)
            w.append(rect(a[0] - 3, a[1] - 3, 6, 6))
    for x in (gx - 0.14, -gx + 0.14):
        a = P(x, 0)
        w.append(rect(a[0] - 3, a[1] - 3, 6, 6))
    p.fill(''.join(w), 'w')
    p.fill(rect(99.5, 273.5, 16, 4) + rect(131.5, 273.5, 16, 4) + 'M307.5 268.5L310 279L307.5 277Z', 'k')
    return p.out


# ----------------------------------------------------------------------------------------------------- II: the tower
def poly(pts, close=False):
    return 'M' + 'L'.join(f'{n(x)} {n(y)}' for x, y in pts) + ('Z' if close else '')


TS_ = 6.1                                           # one level, in the tower bay's units


def tower():
    p = Pen()
    CX = 600
    X = lambda x: CX + x * TS_
    Y = lambda y: G - y * TS_
    # the silhouette first: podium, the glass envelope with its terraces, the crown's screen
    p.path(tower_outline(TS_, X, Y), 'pf')
    t = tower_paths(TS_, X, Y, detail=False)
    # the slabs, each a terrace's edge, and the glass between them
    p.path(t['slab'] + t['glass'], 'dt')
    # the crown: the louvred screen, tallest over the bay
    p.path(t['crown'])
    p.path(tower_paths(TS_, X, Y)['louvre'], 'dt')
    # the sales pavilion at the foot, west of the tower, under its long canopy
    pv = [rect(456, 266.5, 92, 3), f'M462 {n(G)}V269.5M542 269.5V{n(G)}']
    p.path(''.join(pv))
    p.path(''.join(vline(x, 269.5, G) for x in range(474, 542, 12)) + rect(495, 276.5, 14, G - 276.5), 'dt')
    # the level rule on the east: a tick a level, longer every fifth; its bronze bracket is release one, sold out
    RX = X(8.4)
    lr = [vline(RX, Y(0), Y(FLOORS))] + [hline(RX, RX + (6 if k % 5 == 0 else 3), Y(k)) for k in range(FLOORS + 1)]
    p.path(''.join(lr), 'dt')
    a, b = RELEASES[0]
    p.path(f'M{n(RX - 5)} {n(Y(a))}H{n(RX - 2.5)}V{n(Y(b + 1))}H{n(RX - 5)}', 'br')
    # the residences under contract, in bronze, each in its place: the weekly report's thirty, in the stacking plan's order
    cells = []
    for k in range(RES0, RES1):
        for s_ in (0, 1):
            if sold(k, s_, SIGNED):
                x, y, w_, h = cell(k, s_, X, Y, inset=0.35)
                cells.append(rect(x, y, w_, h))
    p.fill(''.join(cells), 'b')
    return p.out


# ------------------------------------------------------------------------------------------------ III: the front door
def door():
    p = Pen()
    CX = 992.5
    S = 2.2                                         # this bay is drawn 2.2 times closer than the tower's
    CT, CB = 150.5, 158.5                           # the canopy, top and soffit: a lobby two storeys high
    FL = 282.5                                      # the lobby's floor, two steps up from the pavement
    TOPB = 59                                       # the bay's top: the tower runs on past it, out of the picture
    # the tower above the canopy, at this bay's scale: level 4 up, until the bay's top cuts it
    U = TS_ * S
    Yd = lambda y: CT - (y - PODIUM) * U
    Xd = lambda x: CX + x * U
    west, east = [], []
    slabs, glass = [], []
    for k in range(PODIUM, FLOORS):
        if Yd(k) <= TOPB:
            break
        (slo, shi), (glo, ghi) = EL.slab[k], EL.glass[k]
        y0, y1, y2 = Yd(k), max(Yd(k + 0.16), TOPB), max(Yd(k + 1), TOPB)
        west += [(Xd(slo), y0), (Xd(slo), y1), (Xd(glo), y1), (Xd(glo), y2)]
        east += [(Xd(shi), y0), (Xd(shi), y1), (Xd(ghi), y1), (Xd(ghi), y2)]
        if k > PODIUM:
            slabs.append(hline(Xd(slo), Xd(shi), y0))
        if y1 > TOPB:
            slabs.append(hline(Xd(slo), Xd(shi), y1))
            # the glass: a mullion at each quarter; the middle one is the line between the two residences
            glass.append(''.join(vline(Xd(glo + (ghi - glo) * f_), y1, y2) for f_ in (1 / 4, 1 / 2, 3 / 4)))
    # the silhouette: the terraces' edges and the glass set back above each, up and out of the bay, then the canopy,
    # its one column, the lobby's ends
    p.path(poly(west) + poly(east), 'pf')
    p.path(rect(836, CT, 312, CB - CT) + vline(1138.5, CB, G) + f'M862 {n(G)}V{n(CB)}M1123 {n(CB)}V{n(G)}', 'pf')
    p.path(''.join(slabs) + ''.join(glass), 'dt')
    # the lobby's front: a transom, mullions, a screen of slats either side, the canopy's soffit
    TR, DT = 176.5, 194.5                           # the transom, the doors' head
    pv = [hline(862, 1123, TR), hline(840, 1144, CB - 1), hline(862, 1123, FL)]
    pv += [vline(x, CB, FL) for x in (891, 920, 1065, 1094)]
    p.path(''.join(pv), 'dt')
    # the screens of slats either side (a phone leaves them out: at that size they close into a solid)
    p.path(''.join(vline(x, TR + 4, FL - 2) for a, b in ((864, 918), (1067, 1121)) for x in range(a, b, 4)), 'dt fine')
    # the doors in a stone portal, two tall leaves, the left one shut with its long pull, the right one open into the hall,
    # and a bronze sconce either side
    DL, DR = CX - 30, CX + 30
    dr = [rect(DL - 12, DT - 14, DR - DL + 24, FL - DT + 14), rect(DL - 3, DT - 4, DR - DL + 6, FL - DT + 4),
          vline(CX, DT, FL), rect(DL + 3, DT + 4, CX - DL - 6, FL - DT - 8), rect(CX - 8, DT + 30, 2, 36),
          f'M{n(DR)} {n(DT)}L{n(DR - 10)} {n(DT + 5)}V{n(FL - 5)}L{n(DR)} {n(FL)}']
    p.path(''.join(dr))
    sc = []
    for x in (DL - 21, DR + 21):
        sc += [rect(x - 3, DT + 14, 6, 14), vline(x, DT + 10, DT + 14)]
    p.path(''.join(sc), 'dt')
    # two steps down to the pavement, and a planter either side of them
    st = [f'M{n(CX - 58)} {n(G)}V{n(289.5)}H{n(CX + 58)}V{n(G)}', f'M{n(CX - 50)} {n(289.5)}V{n(FL)}H{n(CX + 50)}V{n(289.5)}']
    for x0 in (872, 1069):
        # a long stone planter, and the clipped hedge in it
        st += [rect(x0, 282.5, 44, 14), rrect(x0 + 2, 274.5, x0 + 42, 282.5, 4)]
    p.path(''.join(st), 'dt')
    # the light inside, through the open leaf, then down each step's face, spreading as it falls, stopping at the pavement
    p.fill(f'M{n(CX + 1)} {n(DT)}H{n(DR - 10)}V{n(FL)}H{n(CX + 1)}Z' + rect(DL - 23, DT + 15, 4, 12) + rect(DR + 19, DT + 15, 4, 12), 'b')
    p.fill(f'M{n(CX - 2)} {n(FL)}H{n(DR - 2)}L{n(DR + 4)} 289.5H{n(CX - 6)}Z'
           f'M{n(CX - 7)} 289.5H{n(DR + 5)}L{n(DR + 11)} {n(G)}H{n(CX - 11)}Z', 'b')
    return p.out


def build():
    groups = []
    start = 4
    for fn in (plan, tower, door):
        fixed = [re.sub(r'--i:(\d+)', lambda m: f'--i:{start + int(m.group(1))}', el) for el in fn()]
        groups.append('<g>' + ''.join(fixed) + '</g>')
        start += 2
    return '\n        '.join(groups)


if __name__ == '__main__':
    body = frame() + '\n        ' + build() + '\n      '
    for name in ('index.html', 'es/index.html', 'pt/index.html'):
        page = ROOT / name
        s = page.read_text()
        a = s.index('>', s.index('<svg class="facade"')) + 1
        b = s.index('</svg>', a)
        page.write_text(s[:a] + '\n        ' + body + s[b:])
        print(name, 'facade written')
