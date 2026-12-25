"""The one building: the tower on the home page, and every drawing and figure that shows it elsewhere.

The home page's hero is a photograph of this tower, rendered from _src/model.js, and the instrument shows the
building lying down, its sales curve and its readings from launch to week 48 (the lie-home, curve-home and facts-home parts, which _src/home.js moves with
the reader's scroll). Everything else that shows a building (the developers page's six steps, the specimen
weekly report and its price list, the two journal notes that quote the report, the specimen project site, the launch
drawings on the market pages and the home's three bays) shows this one, at one moment of one sale, so a visitor can
follow one tower from the first screen to the last sheet. It is an illustration, never a real project, and every
drawing of it says so.

Run from the repo root after changing anything here: python3 tools/building.py, then tools/version.py and tools/csp.py
(the drawings are markup, not script, so the security policy itself does not change).
python3 tools/building.py --check writes nothing: it names each page that is stale and exits 1 if there is one.
python3 tools/building.py --preview FILE writes every part into one page, to look at them side by side.

Each part is written between a pair of markers in its pages, <!-- building:NAME --> and <!-- /building:NAME -->.

The tower (as _src/model.js builds it)
  34 levels. Levels 1 to 3 are the podium (a two-storey lobby with its mezzanine, and the amenities), never for sale.
  Levels 4 to 34 hold two residences each, one on the bay side (east) and one on the city side (west): 62 in all, the
  four on levels 33 and 34 the penthouses, drawn in behind the deepest terraces. Above the roof, the crown: a louvred
  screen round the plant, tallest over the bay. The plans slim and twist a little as they rise, and the terraces swell
  round them as a tide whose crests climb the facade.
  Drawn here in elevation from the south, east to the right, from the plans themselves (a port of floorPlan in
  model.js: change both together).

The sale (as the home's instrument and the launch planner have it at par)
  Release one, the middle floors (levels 12 to 20, eighteen residences), sets the price and sells in the first three
  months. Release two, the upper floors and the penthouses (levels 21 to 34), follows on its evidence. Release three,
  the lower floors (levels 4 to 11), comes last. Within that, residences sell in the stacking plan's order (RANK in
  model.js, ported below): the bay side ahead of the city side, top down within each release, with a little scatter.
  The lender's pre-sale threshold is half the residences, 31; at par it is met in month 14, as ground breaks.
  The specimen report stands in week 48, a little ahead of par.
"""
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# ------------------------------------------------------------------------------------------------ the tower
FLOORS, SLAB, PODIUM, CROWN = 34, 0.16, 3, 32
RES0, RES1 = PODIUM, FLOORS            # level indices (0-based) that hold residences: 3..33, levels 4 to 34
SCREEN_H, BEACON = 2.6, 1.1


def clamp(v, a, b):
    return max(a, min(b, v))


def rrect(hx, hz, r, na, ns):
    """A rounded rectangle traced counterclockwise in plan, with an outward normal at every point (model.js rrect)."""
    pts, cx, cz = [], [1, -1, -1, 1], [1, 1, -1, -1]
    for q in range(4):
        ox, oz, a0 = cx[q] * (hx - r), cz[q] * (hz - r), q * math.pi / 2
        for j in range(na + 1):
            a = a0 + j / na * math.pi / 2
            pts.append((ox + r * math.cos(a), oz + r * math.sin(a), math.cos(a), math.sin(a)))
        a1, nq = a0 + math.pi / 2, (q + 1) % 4
        sx, sz = ox + r * math.cos(a1), oz + r * math.sin(a1)
        ex, ez = cx[nq] * (hx - r) + r * math.cos(a1), cz[nq] * (hz - r) + r * math.sin(a1)
        for j in range(1, ns + 1):
            t = j / (ns + 1)
            pts.append((sx + (ex - sx) * t, sz + (ez - sz) * t, math.cos(a1), math.sin(a1)))
    return pts


def floor_plan(k, na=6):
    """Level k's glass line and slab edge, turned by the tower's twist (model.js floorPlan)."""
    def swell(x, z):
        a = math.atan2(z, x)
        return clamp(0.5 + 0.34 * math.sin(2 * a + k * 0.24) + 0.2 * math.sin(a - k * 0.13), 0, 1) ** 2.2
    if k < PODIUM:
        glass = rrect(6.2, 4.2, 1.1, na, 3)
        off = (lambda x, z: 0.08) if k == 0 else (lambda x, z: 0.22 + 0.7 * swell(x, z))
    else:
        t = min(1, (k - PODIUM) / (CROWN - PODIUM))
        sc = 1 - 0.12 * t
        amp = 0.4 + 1.25 * t ** 1.3 + 0.55 * clamp((k - CROWN + 3) / 3, 0, 1) ** 2
        if k < CROWN:
            glass, off = rrect(3.1 * sc, 2.6 * sc, 1.7 * sc, na, 3), (lambda x, z: 0.15 + amp * swell(x, z))
        else:
            glass, off = rrect(2.5, 2.05, 1.4, na, 3), (lambda x, z: 0.5 + 1.6 * swell(x, z))
    rot = 0 if k < PODIUM else 0.12 * min(1, (k - PODIUM) / (CROWN - PODIUM))
    c, s = math.cos(rot), math.sin(rot)
    R = lambda x, z: (c * x - s * z, s * x + c * z)
    g = [R(x, z) for x, z, _, _ in glass]
    e = [R(x + nx * off(x, z), z + nz * off(x, z)) for x, z, nx, nz in glass]
    return g, e


PLANS = [floor_plan(k) for k in range(FLOORS)]
MEZZ = [(x, z) for x, z, _, _ in rrect(5.0, 3.0, 0.6, 2, 2)]


def slab_plan(k):
    """The slab under level k (k = FLOORS is the roof): as wide as whatever it carries or roofs over."""
    if k == 1:
        return MEZZ
    if k in (PODIUM, CROWN, FLOORS):
        return PLANS[k - 1][1]
    return PLANS[k][1]


def crest(x, z):
    return SCREEN_H * (0.4 + 0.6 * (0.5 + 0.5 * math.cos(math.atan2(z, x) - 0.35)) ** 1.4)


def span(pts):
    xs = [p[0] for p in pts]
    return min(xs), max(xs)


# The elevation from the south (east to the right), in model units: x across, y up from the ground.
class Elevation:
    def __init__(self):
        self.slab = [span(slab_plan(k)) for k in range(FLOORS + 1)]          # slab edge under level k (and the roof)
        self.glass = [span(PLANS[k][0]) for k in range(FLOORS)]               # glass line of level k
        self.glass[1] = self.glass[0]                                         # the mezzanine sits behind the lobby glass
        g = PLANS[FLOORS - 1][0]
        scr = []
        for x, z in g:
            d = math.hypot(x, z)
            scr.append((x - 0.2 * x / d, z - 0.2 * z / d))
        # the screen's near half, west to east, its top following the crest
        front = sorted((x, FLOORS + SLAB + crest(x, z)) for x, z in scr if z <= 0.05)
        self.screen = (span(scr), front)
        # where a level splits between its city side (west) and bay side (east): the plumb core's middle
        self.mid = 0.0
        self.top = FLOORS + SLAB + SCREEN_H
        self.width = max(hi for lo, hi in self.slab) - min(lo for lo, hi in self.slab)


EL = Elevation()

# ------------------------------------------------------------------------------------------------ the sale


def hash3(a, b, c=0):
    x = math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
    return x - math.floor(x)


def order(runs):
    """The order residences sell in, as a stacking plan records it (model.js order): r[k*2+s] is the rank of the
    residence on level index k, side s (0 bay, 1 city)."""
    r = [1e9] * ((FLOORS + 1) * 2)
    n = 0
    for k0, k1, l0, l1 in runs:
        u = []
        for k in range(k0, k1 + 1):
            for s in (0, 1):
                v = k1 - k + ((l0 + (l1 - l0) * hash3(k, 1, 11)) if s else 0) + (hash3(k, s, 7) - 0.5) * 2.6
                u.append({'k': k, 's': s, 'v': v})
        for s in (0, 1):
            q = [o for o in u if o['s'] == s]
            vs = sorted(o['v'] for o in q)
            for i, o in enumerate(sorted(q, key=lambda o: -o['k'])):
                o['v'] = vs[i]
        for q in sorted(u, key=lambda o: o['v']):
            r[q['k'] * 2 + q['s']] = n
            n += 1
    return r


# model.js RANK: release one (indices 11-19, levels 12-20), release two (20-33, levels 21-34), release three (3-10)
RELEASES = [(11, 19), (20, RES1 - 1), (RES0, 10)]
RANK = order([[11, 19, 1, 2.5], [20, RES1 - 1, 3.5, 6], [RES0, 10, 1, 2.5]])
RESIDENCES = (RES1 - RES0) * 2
THRESHOLD = RESIDENCES // 2


def release_of(k):
    for i, (a, b) in enumerate(RELEASES):
        if a <= k <= b:
            return i
    return -1


def sold(k, s, n):
    """Whether the residence at level index k, side s is among the first n to sell."""
    return RES0 <= k < RES1 and RANK[k * 2 + s] < n


def by_rank():
    return sorted(((RANK[k * 2 + s], k, s) for k in range(RES0, RES1) for s in (0, 1)))


# The curve at par (_src/instrument.js model(0), _src/planner.js): the share under contract at the end of each month.
def par_curve(months=40, t=0.5):
    base, s, left, G = 0.035, [0.0], 1.0, -1
    for m in range(months):
        a = base * (3 if m < 3 else 1)
        if G > -1:
            top = G + 24 - 6
            if G <= m < G + 2:
                a *= 1.3
            elif top <= m < top + 3:
                a *= 1.5
            elif m >= G + 24:
                a *= 1.25
        left *= 1 - a
        s.append(1 - left)
        if G < 0 and m + 1 >= 12 and s[m + 1] >= t:
            G = m + 1
    return s, G


PAR, GROUND = par_curve()
WEEKS_A_MONTH = 52 / 12


def plan_at(week):
    m = week / WEEKS_A_MONTH
    i = min(int(m), len(PAR) - 2)
    return RESIDENCES * (PAR[i] + (PAR[i + 1] - PAR[i]) * (m - i))


# The specimen's week, and its contracts week by week: release one sells out in the first thirteen weeks, then the
# pace settles a little ahead of par.
WEEK = 48
CONTRACTS = [0, 3, 6, 8, 10, 11, 12, 13, 14, 15, 15, 16, 17, 18, 18, 18, 19, 19, 20, 20, 20, 21, 21, 21, 22, 22,
             22, 23, 23, 23, 24, 24, 24, 25, 25, 25, 26, 26, 26, 27, 27, 27, 28, 28, 28, 29, 29, 29, 30]
assert len(CONTRACTS) == WEEK + 1 and all(b >= a for a, b in zip(CONTRACTS, CONTRACTS[1:]))
SIGNED = CONTRACTS[WEEK]
RESERVED = 2
PLAN_NOW = round(plan_at(WEEK))
# the week the threshold falls at the last eight weeks' pace, and at par
PACE = (CONTRACTS[WEEK] - CONTRACTS[WEEK - 8]) / 8
MEET = WEEK + math.ceil((THRESHOLD - SIGNED) / PACE)
MEET_PAR = next(w for w in range(200) if plan_at(w) >= THRESHOLD)


def state(k, s, n=SIGNED, reserved=RESERVED, open_releases=2):
    """'sold', 'res', 'open' or 'later' for one residence when n have sold."""
    rk = RANK[k * 2 + s]
    if rk < n:
        return 'sold'
    if rk < n + reserved:
        return 'res'
    return 'open' if release_of(k) < open_releases else 'later'


COUNTS = {}
for _k in range(RES0, RES1):
    for _s in (0, 1):
        COUNTS[state(_k, _s)] = COUNTS.get(state(_k, _s), 0) + 1

# ------------------------------------------------------------------------------------------------ the prices
# Launch prices by band of floors (level numbers, 1-based) and side, for the lowest floor of the band; each floor above
# adds a step. Interior areas in square feet. The penthouses, levels 33 and 34, are priced each.
LINES = {
    0: dict(no="01", area=1720, step=20000),   # bay side, three bedrooms (residence 2501 on the project site)
    1: dict(no="02", area=1640, step=15000),   # city side, two bedrooms and a den
}
BANDS = [  # (lowest level, highest level, bay price, city price)
    (33, 34, 5_650_000, 4_870_000),
    (29, 32, 4_120_000, 3_260_000),
    (25, 28, 3_860_000, 3_060_000),
    (21, 24, 3_620_000, 2_875_000),
    (18, 20, 3_440_000, 2_735_000),
    (15, 17, 3_300_000, 2_620_000),
    (12, 14, 3_160_000, 2_510_000),
    (8, 11, 2_980_000, 2_370_000),
    (4, 7, 2_840_000, 2_260_000),
]
PH_AREA = {0: 1720, 1: 1640}


def price(level, s):
    for lo, hi, bay, city in BANDS:
        if lo <= level <= hi:
            base = bay if s == 0 else city
            return base if lo >= 33 else base + (level - lo) * LINES[s]['step']
    raise ValueError(level)


RELEASE_ONE = [(k + 1, s) for k in range(RELEASES[0][0], RELEASES[0][1] + 1) for s in (0, 1)]
RELEASE_ONE_LIST = sum(price(l, s) for l, s in RELEASE_ONE)
# deposits held: a fifth of each contract's price (the week 45 step on the bay side, levels 29 to 32, came after
# every contract on them so far)
ESCROW = 0.2 * sum(price(k + 1, s) for _, k, s in by_rank()[:SIGNED])


def money(v, lang='en'):
    """A price in millions as each language's price list writes it: $3.16M, or 3,16&nbsp;mi in Portuguese (the list's
    head says US$)."""
    m = f'{v / 1e6:.2f}'
    return m.replace('.', ',') + '&nbsp;mi' if lang == 'pt' else f'${m}M'


def dollars(v, lang='en'):
    """A whole price: $3,160,000, or US$&nbsp;3.160.000 in Portuguese."""
    t = f'{round(v):,}'
    return 'US$&nbsp;' + t.replace(',', '.') if lang == 'pt' else '$' + t


# ------------------------------------------------------------------------------------------------ words
W = {
    'en': dict(level='Level', city='City', bay='Bay', side='Side', this_week='This week', weeks='Weeks since launch',
               week='Week', roof='Roof', lobby='Lobby', r=['Release one', 'Release two', 'Release three'],
               stack_aria='Specimen inventory by level of the tower on our home page: {sold} residences under contract, '
                          '{res} reserved, {open} available and {later} not yet released, on levels 4 to 34.',
               pace_aria='Specimen pace: {signed} contracts by week {week} against {plan} in the plan. The pre-sale '
                         'threshold, half of the {n} residences, is {t}.',
               f_plan='Against plan', f_meet='Threshold of {t}, at this pace', f_par='Threshold, in the plan',
               f_esc='Deposits in escrow'),
    'es': dict(level='Piso', city='Ciudad', bay='Bahía', side='Lado', this_week='Esta semana',
               weeks='Semanas desde el lanzamiento', week='Semana', roof='Cubierta', lobby='Vestíbulo',
               r=['Primera etapa', 'Segunda etapa', 'Tercera etapa'],
               stack_aria='Inventario de ejemplo por piso de la torre de nuestra página de inicio: {sold} residencias '
                          'bajo contrato, {res} reservadas, {open} disponibles y {later} aún sin salir a la venta, en '
                          'los pisos 4 a 34.',
               pace_aria='Ritmo de ejemplo: {signed} contratos en la semana {week}, frente a {plan} en el plan. El '
                         'umbral de preventa, la mitad de las {n} residencias, es {t}.',
               f_plan='Frente al plan', f_meet='Umbral de {t}, a este ritmo', f_par='Umbral, en el plan',
               f_esc='Depósitos en garantía'),
    'pt': dict(level='Andar', city='Cidade', bay='Baía', side='Lado', this_week='Esta semana',
               weeks='Semanas desde o lançamento', week='Semana', roof='Cobertura', lobby='Lobby',
               r=['Primeira etapa', 'Segunda etapa', 'Terceira etapa'],
               stack_aria='Estoque de exemplo por andar da torre da nossa página inicial: {sold} residências sob '
                          'contrato, {res} reservadas, {open} disponíveis e {later} ainda fora de venda, nos andares '
                          '4 a 34.',
               pace_aria='Ritmo de exemplo: {signed} contratos na semana {week}, contra {plan} no plano. O patamar de '
                         'pré-venda, metade das {n} residências, é {t}.',
               f_plan='Contra o plano', f_meet='Patamar de {t}, neste ritmo', f_par='Patamar, no plano',
               f_esc='Depósitos em garantia'),
}


def f1(v):
    s = f'{v:.1f}'
    return s[:-2] if s.endswith('.0') else s


# ------------------------------------------------------------------------------------------------ the elevation
def tower_paths(S, X, Y, upto=FLOORS, glass_to=None, crown=True, detail=True, cls=None):
    """The tower in elevation as drawn lines: slabs (terrace edges), glass lines between them, the crown's screen.
    upto: levels framed; glass_to: levels glazed (default all framed). Returns {class: path data}."""
    cls = cls or {}
    glass_to = upto if glass_to is None else glass_to
    d = {'slab': [], 'glass': [], 'crown': [], 'louvre': []}
    for k in range(min(upto, FLOORS) + 1):
        if k == upto and upto < FLOORS:
            break
        lo, hi = EL.slab[k]
        y0, y1 = Y(k), Y(k + SLAB)
        d['slab'].append(f'M{f1(X(lo))} {f1(y0)}H{f1(X(hi))}' + (f'M{f1(X(lo))} {f1(y1)}H{f1(X(hi))}' if detail else ''))
    for k in range(min(glass_to, FLOORS)):
        lo, hi = EL.glass[k]
        y0, y1 = Y(k + SLAB), Y(k + 1)
        d['glass'].append(f'M{f1(X(lo))} {f1(y0)}V{f1(y1)}M{f1(X(hi))} {f1(y0)}V{f1(y1)}')
    if crown and upto >= FLOORS:
        (lo, hi), front = EL.screen
        y0 = Y(FLOORS + SLAB)
        pts = ' '.join(f'{f1(X(x))} {f1(Y(y))}' for x, y in front)
        d['crown'].append(f'M{f1(X(lo))} {f1(y0)}L{pts}L{f1(X(hi))} {f1(y0)}')
        if detail:
            # louvres: verticals under the crest, every third of a unit
            n = int((hi - lo) / 0.36)
            for i in range(1, n):
                x = lo + (hi - lo) * i / n
                yt = min(front, key=lambda p: abs(p[0] - x))[1]
                d['louvre'].append(f'M{f1(X(x))} {f1(y0)}V{f1(Y(yt) + 0.6)}')
    return {k: ''.join(v) for k, v in d.items() if v}


def outline(S, X, Y, upto=FLOORS, ribbed=False):
    """The tower's outline up to level upto: podium, the glass envelope with the terraces as one smooth edge, and the
    crown once it stands (or a flat top where the frame stops)."""
    left, right = [], []
    for k in range(min(upto, FLOORS)):
        glo, ghi = EL.glass[k]
        slo, shi = EL.slab[k]
        if ribbed and k >= PODIUM:
            # each slab's terrace edge, then the glass set back above it: the tide, as the eye sees it
            left += [(slo, k), (slo, k + SLAB), (glo, k + SLAB), (glo, k + 1)]
            right += [(shi, k), (shi, k + SLAB), (ghi, k + SLAB), (ghi, k + 1)]
            continue
        lo, hi = (min(glo, slo), max(ghi, shi)) if k < PODIUM else (glo - 0.25, ghi + 0.25)
        left += [(lo, k), (lo, k + 1)]
        right += [(hi, k), (hi, k + 1)]
    if ribbed and upto >= FLOORS:
        lo, hi = EL.slab[FLOORS]
        left += [(lo, FLOORS), (lo, FLOORS + SLAB)]
        right += [(hi, FLOORS), (hi, FLOORS + SLAB)]
    if upto >= FLOORS:
        (clo, chi), front = EL.screen
        cap = [(clo, FLOORS + SLAB)] + [(x, y) for x, y in front] + [(chi, FLOORS + SLAB)]
    else:
        cap = []
    pts = [(left[0][0], 0)] + left + cap + right[::-1] + [(right[0][0], 0)]
    out, last = [], None
    for x, y in pts:
        p = (f1(X(x)), f1(Y(y)))
        if p != last:
            out.append(p)
        last = p
    return 'M' + 'L'.join(f'{a} {b}' for a, b in out)


def cell(k, s, X, Y, inset=0.0):
    """The rectangle of one residence in elevation: between its slabs, from the glass line to the core's middle."""
    lo, hi = EL.glass[k]
    x0, x1 = (EL.mid, hi) if s == 0 else (lo, EL.mid)
    return X(x0) + inset, Y(k + 1) + inset, X(x1) - X(x0) - 2 * inset, Y(k + SLAB) - Y(k + 1) - 2 * inset


# ------------------------------------------------------------------------------------------------ parts
def stack_svg(lang, klass='rp-stack', label=True, live=False):
    """Inventory by level, drawn on the tower's own elevation: each residence in its place, by its state.
    live: the home page's instrument, which moves the week as the reader scrolls (_src/home.js), so each residence
    carries its rank in the order of sale and its release."""
    w = W[lang]
    S, top = 13.5, 26
    H = round(top + EL.top * S + 52)
    cx = 150
    X = lambda x: cx + x * S
    Y = lambda y: top + (EL.top - y) * S
    aria = w['stack_aria']
    if live:  # (on the home page itself, the tower is the one in its photograph)
        aria = aria.replace(*{'en': ('of the tower on our home page', 'of the illustrative tower'),
                              'es': ('de la torre de nuestra página de inicio', 'de la torre ilustrativa'),
                              'pt': ('da torre da nossa página inicial', 'da torre ilustrativa')}[lang])
    o = [f'<svg class="{klass}" viewBox="0 0 300 {H}" role="img" aria-label="'
         + aria.format(sold=COUNTS.get('sold', 0), res=COUNTS.get('res', 0), open=COUNTS.get('open', 0),
                                  later=COUNTS.get('later', 0)) + '">',
         '<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
         '<line x1="0" y1="0" x2="0" y2="5" class="rp-hatch"/></pattern></defs>']
    p = tower_paths(S, X, Y, detail=False)
    o.append(f'<path class="rp-el" d="{p["slab"]}"/>')
    o.append(f'<path class="rp-el cr" d="{p["crown"]}"/>')
    # podium glass and the crown's louvres, lightly
    pg = ''.join(f'M{f1(X(EL.glass[k][0]))} {f1(Y(k + SLAB))}V{f1(Y(k + 1))}M{f1(X(EL.glass[k][1]))} {f1(Y(k + SLAB))}V{f1(Y(k + 1))}' for k in range(PODIUM))
    o.append(f'<path class="rp-el" d="{pg}"/>')
    for k in range(RES0, RES1):
        lv = k + 1
        o.append(f'<text class="rp-t" x="{f1(X(-4.6))}" y="{f1(Y(k + 0.5) + 4)}" text-anchor="end">{lv}</text>')
        for s in (1, 0):
            st = state(k, s)
            x, y, cw, ch = cell(k, s, X, Y, 1.0)
            fill = ' fill="url(#hatch)"' if st == 'res' else ''
            data = f' data-r="{RANK[k * 2 + s]}" data-l="{release_of(k)}"' if live else ''
            o.append(f'<rect class="rp-c {st}" x="{f1(x)}" y="{f1(y)}" width="{f1(cw)}" height="{f1(ch)}"{fill}{data}/>')
    # the three releases, bracketed on the bay side
    bx = X(5.0)
    for i, (a, b) in enumerate(RELEASES):
        y0, y1 = Y(b + 1) + 1.5, Y(a + SLAB) - 1.5
        o.append(f'<path class="rp-br" d="M{f1(bx - 4)} {f1(y0)}H{f1(bx)}V{f1(y1)}H{f1(bx - 4)}"/>')
        o.append(f'<text class="rp-t up rp-rl" x="{f1(bx + 8)}" y="{f1((y0 + y1) / 2)}" transform="rotate(90 {f1(bx + 8)} {f1((y0 + y1) / 2)})" text-anchor="middle">{w["r"][i]}</text>')
    # the podium's name, and the two sides under the drawing, each set off from the middle so long words never meet
    o.append(f'<text class="rp-t up" x="{f1(X(0))}" y="{f1(Y(1.2))}" text-anchor="middle">{w["lobby"]}</text>')
    yb = Y(0) + 22
    o.append(f'<text class="rp-t up" x="{f1(X(-0.35))}" y="{f1(yb)}" text-anchor="end">{w["city"]}</text>')
    o.append(f'<text class="rp-t up" x="{f1(X(0.35))}" y="{f1(yb)}">{w["bay"]}</text>')
    o.append(f'<line class="rp-axis" x1="{f1(X(-7))}" x2="{f1(X(7))}" y1="{f1(Y(0))}" y2="{f1(Y(0))}"/>')
    o.append('</svg>')
    return ''.join(o)


def ahead_path(x, y):
    """The field between the contracts and the plan wherever the contracts lead it (the new sheet fills it in patina; where
    they fall behind, the field closes to nothing, since behind the plan is never filled). Its top runs along the higher of
    the two week by week, with the weeks where they cross added, and its foot back along the plan."""
    top, foot = [], []
    for wk in range(WEEK + 1):
        a, p = CONTRACTS[wk], plan_at(wk)
        if wk:
            a0, p0 = CONTRACTS[wk - 1], plan_at(wk - 1)
            d0, d1 = a0 - p0, a - p
            if d0 * d1 < 0:
                t = d0 / (d0 - d1)
                v = p0 + t * (p - p0)
                top.append((wk - 1 + t, v)); foot.append((wk - 1 + t, v))
        top.append((wk, max(a, p))); foot.append((wk, p))
    pts = top + foot[::-1]
    return 'M' + 'L'.join(f'{f1(x(w))} {f1(y(n))}' for w, n in pts) + 'Z'


def pace_svg(lang):
    w = W[lang]
    X0, X1, Y0, Y1, WK = 40, 548, 18, 424, 60
    x = lambda wk: X0 + (X1 - X0) * wk / WK
    y = lambda n: Y1 - (Y1 - Y0) * n / RESIDENCES
    o = [f'<svg class="rp-pace" viewBox="0 0 560 474" role="img" aria-label="'
         + w['pace_aria'].format(signed=SIGNED, week=WEEK, plan=PLAN_NOW, n=RESIDENCES, t=THRESHOLD) + '">']
    for n, cl in ((RESIDENCES / 4, 'rp-grid'), (THRESHOLD, 'rp-lim'), (RESIDENCES * 3 / 4, 'rp-grid'), (RESIDENCES, 'rp-grid')):
        yy = f1(y(n))
        o.append(f'<line class="{cl}" x1="{X0}" x2="{X1}" y1="{yy}" y2="{yy}"/>')
        if cl != 'rp-grid' or n == RESIDENCES:
            o.append(f'<text class="rp-t" x="32" y="{f1(y(n) + 4)}" text-anchor="end">{round(n)}</text>')
    o.append(f'<line class="rp-axis" x1="{X0}" x2="{X1}" y1="{Y1}" y2="{Y1}"/>')
    for wk in range(0, WK + 1, 12):
        o.append(f'<text class="rp-t" x="{f1(x(wk))}" y="444" text-anchor="middle">{wk}</text>')
    o.append(f'<line class="rp-now" x1="{f1(x(WEEK))}" x2="{f1(x(WEEK))}" y1="{Y0}" y2="{Y1}"/>')
    o.append(f'<text class="rp-t up" x="{f1(x(WEEK) - 6)}" y="42" text-anchor="end">{w["this_week"]}</text>')
    plan = 'M' + 'L'.join(f'{f1(x(wk))} {f1(y(plan_at(wk)))}' for wk in range(0, WK + 1, 2))
    o.append(f'<path class="rp-plan" d="{plan}"/>')
    o.append(f'<path class="rp-ahead" d="{ahead_path(x, y)}"/>')
    act = 'M' + 'L'.join(f'{f1(x(wk))} {f1(y(n))}' for wk, n in enumerate(CONTRACTS))
    o.append(f'<path class="rp-act" d="{act}"/>')
    o.append(f'<path class="rp-proj" d="M{f1(x(WEEK))} {f1(y(SIGNED))}L{f1(x(MEET))} {f1(y(THRESHOLD))}"/>')
    o.append(f'<circle class="rp-ring" cx="{f1(x(MEET))}" cy="{f1(y(THRESHOLD))}" r="3.5"/>')
    o.append(f'<text class="rp-m" x="{f1(x(MEET) + 7)}" y="{f1(y(THRESHOLD) - 9)}">{w["week"]} {MEET}</text>')
    o.append(f'<circle class="rp-dot" cx="{f1(x(WEEK))}" cy="{f1(y(SIGNED))}" r="4"/>')
    o.append(f'<text class="rp-t up" x="{X1}" y="470" text-anchor="end">{w["weeks"]}</text>')
    o.append('</svg>')
    return ''.join(o)


def curve_home(lang):
    """The home page's instrument: its curve is drawn by _src/home.js to the pixel size it is given (so its figures
    stay at the page's type sizes on a phone as on a desktop), from the contracts week by week and the plan written here."""
    w = W[lang]
    plan = ','.join(f1(round(plan_at(wk), 1)) for wk in range(0, 61))
    return (f'<div class="ins-curve" id="insCurve" role="img" aria-label="'
            + w['pace_aria'].format(signed=SIGNED, week=WEEK, plan=PLAN_NOW, n=RESIDENCES, t=THRESHOLD)
            + f'" data-c="{",".join(map(str, CONTRACTS))}" data-p="{plan}" data-n="{RESIDENCES}" data-t="{THRESHOLD}"'
            f' data-meet="{MEET}" data-par="{MEET_PAR}" data-res="{RESERVED}" data-open="{next(wk for wk, n in enumerate(CONTRACTS) if n >= len(RELEASE_ONE))}"></div>')


def lie_home(lang):
    """The home page's instrument: the building lying down, its levels 4 to 34 left to right, the city side above the bay
    side, each residence a cell that _src/home.js fills in by its rank in the order of sale and its release, and under
    them the three releases (the cells' columns and the releases' spans, 8, 9 and 14 levels, are set in home.css)."""
    w = W[lang]
    aria = w['stack_aria'].replace(*{'en': ('of the tower on our home page', 'of the illustrative tower'),
                                     'es': ('de la torre de nuestra página de inicio', 'de la torre ilustrativa'),
                                     'pt': ('da torre da nossa página inicial', 'da torre ilustrativa')}[lang])
    aria = aria.format(sold=COUNTS.get('sold', 0), res=COUNTS.get('res', 0), open=COUNTS.get('open', 0),
                       later=COUNTS.get('later', 0))
    o = [f'<div class="ins-lie" role="img" aria-label="{aria}">']
    for s, name in ((1, w['city']), (0, w['bay'])):
        o.append(f'<span class="lie-k" aria-hidden="true">{name}</span><div class="lie-row">')
        for k in range(RES0, RES1):
            o.append(f'<i class="rp-c {state(k, s)}" data-r="{RANK[k * 2 + s]}" data-l="{release_of(k)}"></i>')
        o.append('</div>')
    o.append('<div class="lie-rel" aria-hidden="true">')
    for i in (2, 0, 1):
        a, b = RELEASES[i]
        o.append(f'<span><b>{w["r"][i]}</b> {a + 1}–{b + 1}</span>')
    o.append('</div></div>')
    return ''.join(o)


def facts_home(lang):
    """The readings under the home page's curve: against the plan and the deposits held move with the week (from the
    deposits week by week written here); the two weeks the threshold falls are this week's forecasts."""
    w = W[lang]
    esc = ','.join(f'{0.2 * sum(price(k + 1, s) for _, k, s in by_rank()[:n]) / 1e6:.1f}' for n in CONTRACTS)
    m = f'{ESCROW / 1e6:.1f}'
    e = 'US$&nbsp;' + m.replace('.', ',') + '&nbsp;mi' if lang == 'pt' else f'${m}M'
    d = SIGNED - PLAN_NOW
    return (f'<dl class="ins-facts" id="insFacts" data-e="{esc}">'
            f'<div class="f-up"><dt>{w["f_plan"]}</dt><dd id="insDp">{"+" if d > 0 else "−" if d < 0 else ""}{abs(d)}</dd></div>'
            f'<div class="f-fc"><dt>{w["f_meet"].format(t=THRESHOLD)}</dt><dd>{w["week"]} {MEET}</dd></div>'
            f'<div class="f-fc"><dt>{w["f_par"]}</dt><dd>{w["week"]} {MEET_PAR}</dd></div>'
            f'<div><dt>{w["f_esc"]}</dt><dd id="insEs">{e}</dd></div></dl>')


# The developers page's six steps, each a small elevation of the tower on its site (180 x 186, the ground at 176).
RISE = [  # (levels framed, levels glazed, residences sold, crane, the first release marked, the sales pavilion)
    dict(b=0, sold=0, plan=False),
    dict(b=0, sold=0, plan=True, rel=True, dim=True),
    dict(b=0, sold=18, plan=True, pav=True),
    dict(b=3, sold=32, plan=True, crane=True),
    dict(b=34, g=24, sold=46, crane=True),
    dict(b=34, g=34, sold=62, trees=True),
]


def rise_svg(i):
    st = RISE[i]
    S, G = 3.75, 176
    X = lambda x: 90 + x * S
    Y = lambda y: G - y * S
    o = ['<svg viewBox="0 0 180 186" aria-hidden="true" focusable="false"><path class="gr" d="M0 176H180"/>',
         '<path class="gh" d="' + ''.join(f'M{4 + 10 * j} 183l7 -7' for j in range(18)) + '"/>', '<g class="b">']
    b = st['b']
    # sold residences, standing in the sketch before the frame reaches them (bronze), as the stacking plan has them
    if st['sold']:
        rects = []
        for k in range(RES0, RES1):
            for s in (0, 1):
                if sold(k, s, st['sold']):
                    x, y, w_, h = cell(k, s, X, Y)
                    rects.append(f'M{f1(x)} {f1(y)}h{f1(w_)}v{f1(h)}h{f1(-w_)}z')
        o.append(f'<path class="sold" d="{"".join(rects)}"/>')
    if b < FLOORS:
        o.append(f'<path class="later" d="{outline(S, X, Y)}"/>')
    if st.get('plan') and b < FLOORS:
        fl = ''.join(f'M{f1(X(EL.glass[k][0] - 0.25))} {f1(Y(k))}H{f1(X(EL.glass[k][1] + 0.25))}' for k in range(PODIUM, FLOORS))
        o.append(f'<path class="planf" d="{fl}"/>')
    if st.get('dim'):
        xd = X(6.4)
        ticks = ''.join(f'M{f1(xd)} {f1(Y(k))}h3' for k in range(1, FLOORS))
        o.append(f'<path class="dim" d="M{f1(xd)} {G}V{f1(Y(FLOORS))}M{f1(xd - 4)} {G}h8M{f1(xd - 4)} {f1(Y(FLOORS))}h8"/>')
        o.append(f'<path class="dimt" d="{ticks}"/>')
    if st.get('rel'):
        # the first release, planned: its residences outlined in bronze, where the first contracts will fill them
        a, z = RELEASES[0]
        rects = []
        for k in range(a, z + 1):
            for s in (0, 1):
                x, y, w_, h = cell(k, s, X, Y, 0.35)
                rects.append(f'M{f1(x)} {f1(y)}h{f1(w_)}v{f1(h)}h{f1(-w_)}z')
        o.append(f'<path class="rel" d="{"".join(rects)}"/>')
    if b:
        g = st.get('g', b if b >= FLOORS else 0)
        fl = ''.join(f'M{f1(X(EL.slab[k][0]))} {f1(Y(k))}H{f1(X(EL.slab[k][1]))}' for k in range(1, min(b, FLOORS) + 1))
        o.append(f'<path class="framef" d="{fl}"/>')
        o.append(f'<path class="done" d="{outline(S, X, Y, b, ribbed=True)}"/>')
        if g < b:
            # the open frame above the glass: its columns
            cols = ''.join(f'M{f1(X(c))} {f1(Y(g))}V{f1(Y(min(b, CROWN)))}' for c in (-2.0, -0.7, 0.7, 2.0))
            o.append(f'<path class="framef" d="{cols}"/>')
    if st.get('crane'):
        top = Y(EL.top + 3.2)   # the jib clears the planned crown, so nothing crosses the building
        mx = X(7.6)
        j0, j1 = mx - 34, mx + 12
        o.append(f'<path class="cr" d="M{f1(mx - 2.5)} {G}V{f1(top)}M{f1(mx + 2.5)} {G}V{f1(top)}M{f1(j0)} {f1(top)}H{f1(j1)}M{f1(j0)} {f1(top + 3)}H{f1(j1)}M{f1(mx)} {f1(top - 9)}L{f1(j0)} {f1(top)}M{f1(mx)} {f1(top - 9)}L{f1(j1)} {f1(top)}M{f1(mx)} {f1(top - 9)}V{f1(top)}M{f1(j1 - 4)} {f1(top + 3)}v6h4v-6"/>')
        zz = ''.join(f'L{f1(mx + (2.5 if j % 2 else -2.5))} {f1(G - 5 * j)}' for j in range(1, int((G - top) / 5) + 1))
        o.append(f'<path class="crx" d="M{f1(mx - 2.5)} {G}{zz}"/>')
    if st.get('pav'):
        o.append('<path class="pv" d="M10 176V152H44V176M6 152H48M6 149H48V152M6 149V152"/><path class="pvd" d="M19 176V152M27 176V152M35 176V152M10 158H44"/>')
    if st.get('trees'):
        o.append('<path class="tree" d="M24 176v-9M18 167a6 6 0 0 1 12 0a6 6 0 0 1-12 0M156 176v-9M150 167a6 6 0 0 1 12 0a6 6 0 0 1-12 0"/>')
    if b == 0 and not st.get('pav') and not st.get('plan'):
        lo, hi = X(-8.2), X(8.2)
        o.append(f'<path class="lot" d="M{f1(lo)} 176v-9M{f1(hi)} 176v-9"/><path class="lotl" d="M{f1(lo)} 174H{f1(hi)}"/>')
    o.append('</g></svg>')
    return ''.join(o)


def price_rows(lang, klass=True):
    """The price list's body: one row a band of floors, top down, each cell marked by its release."""
    vh = {'en': ['release one', 'release two', 'release three'],
          'es': ['primera etapa', 'segunda etapa', 'tercera etapa'],
          'pt': ['primeira etapa', 'segunda etapa', 'terceira etapa']}[lang]
    rows = []
    for lo, hi, bay, city in BANDS:
        r = release_of(lo - 1)
        c = ['r1', 'r2', 'kb'][r]
        name = f'{lo}–{hi}'
        cells = ''.join(f'<td class="{c}">{money(v, lang)}<span class="vh">, {vh[r]}</span></td>' for v in (bay, city))
        rows.append(f'<tr><th scope="row">{name}</th>{cells}</tr>')
    return ''.join(rows)



# ------------------------------------------------------------------------------------------------ the project site
# The specimen residence on the project site: the bay side of level 25, drawn in plan with north to the right and the
# bay below, as its sales gallery would show it. Plan units are the model's, at 13 feet to a unit.
FT = 13.0
PLAN_LEVEL = 25
HX, HZ, HR = 3.1 * (1 - 0.12 * (PLAN_LEVEL - 1 - PODIUM) / (CROWN - PODIUM)), 2.6 * (1 - 0.12 * (PLAN_LEVEL - 1 - PODIUM) / (CROWN - PODIUM)), 1.7 * (1 - 0.12 * (PLAN_LEVEL - 1 - PODIUM) / (CROWN - PODIUM))
CORE_X, CORE_Z = 1.1, 1.0


def glass_x(z):
    """The east glass line at z (the plate's own axes, before its twist)."""
    a = abs(z) - (HZ - HR)
    return HX if a <= 0 else (HX - HR) + math.sqrt(max(0.0, HR * HR - a * a))


def terrace_x(z):
    """The terrace edge east of the glass at z: the level's slab edge, its tide swell included."""
    k = PLAN_LEVEL - 1
    t = min(1, (k - PODIUM) / (CROWN - PODIUM))
    amp = 0.4 + 1.25 * t ** 1.3
    x = glass_x(z)
    a = math.atan2(z, x)
    sw = clamp(0.5 + 0.34 * math.sin(2 * a + k * 0.24) + 0.2 * math.sin(a - k * 0.13), 0, 1) ** 2.2
    return x + 0.15 + amp * sw


def ftin(u):
    v = round(u * FT * 2) / 2
    f, i = int(v), round((v - int(v)) * 12)
    return f'{f}′ {i}″'


ROOMS = [  # number, x0, x1, z0, z1 (the room's extent for its size, in plan units)
    (1, 1.55, None, -0.2, 1.0),     # living and dining, on the bay
    (2, 1.55, None, -1.0, -0.2),    # kitchen
    (3, 1.1, None, 1.0, HZ),        # main bedroom, the north-east corner
    (4, 0.0, 1.1, 1.6, HZ),         # main bath
    (5, 0.0, 1.1, 1.0, 1.6),        # dressing room
    (6, 1.1, 1.55, -0.5, 0.5),      # foyer, off the lift lobby
    (7, 1.5, None, -HZ, -1.0),      # second bedroom, the south-east corner
    (8, 0.0, 1.1, -HZ, -1.0),       # third bedroom
    (9, 1.1, 1.5, -HZ, -1.75),      # bath
    (10, 1.1, 1.55, 0.5, 1.0),      # laundry
]


def room_dims(n):
    _, x0, x1, z0, z1 = ROOMS[n - 1]
    x1 = glass_x((z0 + z1) / 2) if x1 is None else x1
    return ftin(z1 - z0), ftin(x1 - x0)


def plan_area():
    """Interior area (the half plate inside the glass, less the core's half) and the terrace's, in square feet."""
    n, a, t = 400, 0.0, 0.0
    for i in range(n):
        z = -HZ + 2 * HZ * (i + 0.5) / n
        dz = 2 * HZ / n
        a += glass_x(z) * dz
        t += (terrace_x(z) - glass_x(z)) * dz
    a -= CORE_X * 2 * CORE_Z
    return round(a * FT * FT / 10) * 10, round(t * FT * FT / 10) * 10


PLAN_WORDS = {
    'en': dict(title='Specimen plan of residence 2501, the bay side of level 25 of the tower on our home page: three '
                     'bedrooms and two baths, living and dining on the bay with the terrace along the whole bay front, '
                     'and the lift lobby at the core. Rooms are numbered; their names follow the drawing.',
               lifts='Lifts', n='N', ft='ft'),
    'es': dict(title='Plano de ejemplo de la residencia 2501, el lado de la bahía del piso 25 de la torre de nuestra '
                     'página de inicio: tres dormitorios y dos baños, salón y comedor sobre la bahía con la terraza a lo '
                     'largo de todo el frente, y el vestíbulo de ascensores en el núcleo. Las estancias van numeradas; '
                     'sus nombres siguen al dibujo.', lifts='Ascensores', n='N', ft='pies'),
    'pt': dict(title='Planta de exemplo da residência 2501, o lado da baía do andar 25 da torre da nossa página inicial: '
                     'três quartos e dois banheiros, estar e jantar sobre a baía com o terraço ao longo de toda a frente, '
                     'e o hall dos elevadores no núcleo. Os ambientes são numerados; seus nomes vêm depois do desenho.',
               lifts='Elevadores', n='N', ft='pés'),
}


def plan_svg(lang):
    w = PLAN_WORDS[lang]
    U = 100.0
    ox, oy = 300 - 0 * U, 46                          # z = 0 at the middle; x = 0 (the party wall) at the top
    P = lambda x, z: (ox + z * U, oy + x * U)
    pt = lambda x, z: f'{f1(P(x, z)[0])} {f1(P(x, z)[1])}'
    zs = [-HZ + 2 * HZ * i / 96 for i in range(97)]
    o = [f'<svg class="ps-plan-d" viewBox="0 0 600 484" role="img" aria-labelledby="psPlT"><title id="psPlT">{w["title"]}</title><g class="ps-pg">']
    # the terrace: its edge, the balustrade just inside it, and its deck
    edge = 'M' + 'L'.join(pt(terrace_x(z), z) for z in zs)
    rail = 'M' + 'L'.join(pt(terrace_x(z) - 0.06, z) for z in zs)
    deck = ''.join(f'M{pt(glass_x(z), z)}L{pt(terrace_x(z) - 0.06, z)}' for z in zs[2:-2:4])
    o.append(f'<path class="ps-dk" d="{deck}"/><path class="ps-ob" d="{edge}"/><path class="ps-dt" d="{rail}"/>')
    # the glass line: the north face, the curve round the bay front, the south face
    gl = 'M' + pt(0, HZ) + 'L' + 'L'.join(pt(glass_x(z), z) for z in zs[::-1]) + 'L' + pt(0, -HZ)
    o.append(f'<path class="ps-gl" d="{gl}"/>')
    # the party wall and the core's walls (cut, heavy); doors as gaps
    ex = [f'M{pt(0, HZ)}L{pt(0, -HZ)}', f'M{pt(0, CORE_Z)}L{pt(CORE_X, CORE_Z)}L{pt(CORE_X, 0.22)}', f'M{pt(CORE_X, -0.22)}L{pt(CORE_X, -CORE_Z)}L{pt(0, -CORE_Z)}']
    o.append(f'<path class="ps-ex" d="{"".join(ex)}"/>')
    # the lifts in the lobby
    o.append(f'<path class="ps-dt" d="M{pt(0.15, 0.85)}L{pt(0.65, 0.85)}L{pt(0.65, 0.35)}L{pt(0.15, 0.35)}ZM{pt(0.15, 0.85)}L{pt(0.65, 0.35)}M{pt(0.15, -0.35)}L{pt(0.65, -0.35)}L{pt(0.65, -0.85)}L{pt(0.15, -0.85)}ZM{pt(0.15, -0.35)}L{pt(0.65, -0.85)}"/>')
    o.append(f'<text class="rp-t up" x="{f1(P(0.42, 0)[0])}" y="{f1(P(0.42, 0)[1] + 4)}" text-anchor="middle">{w["lifts"]}</text>')
    # partitions, with a gap where each door stands (z0, z1 along a line of x, or x0, x1 along a line of z)
    def wall_z(z, x0, x1, gaps=()):
        segs, a = [], x0
        for g0, g1 in gaps:
            segs.append((a, g0)); a = g1
        segs.append((a, x1))
        return ''.join(f'M{pt(a, z)}L{pt(b, z)}' for a, b in segs if b > a)
    def wall_x(x, z0, z1, gaps=()):
        segs, a = [], z0
        for g0, g1 in gaps:
            segs.append((a, g0)); a = g1
        segs.append((a, z1))
        return ''.join(f'M{pt(x, a)}L{pt(x, b)}' for a, b in segs if b > a)
    gx = glass_x
    inn = [
        wall_z(1.0, CORE_X, gx(1.0), [(1.62, 1.92)]),            # living | main bedroom
        wall_x(CORE_X, 1.0, HZ, [(1.12, 1.42)]),                 # main bedroom | dressing
        wall_z(1.6, 0, CORE_X, [(0.6, 0.9)]),                    # dressing | main bath
        wall_x(1.55, 0.5, 1.0),                                  # laundry | living
        wall_z(0.5, CORE_X, 1.55, [(1.15, 1.45)]),               # foyer | laundry
        wall_z(-1.0, CORE_X, gx(-1.0), [(1.14, 1.46)]),          # kitchen | the south wing (into its hall)
        wall_x(CORE_X, -HZ, -1.0, [(-1.62, -1.32)]),             # third bedroom | hall
        wall_x(1.5, -HZ, -1.0, [(-1.62, -1.32)]),                # hall | second bedroom
        wall_z(-1.75, CORE_X, 1.5, [(1.15, 1.45)]),              # hall | bath
    ]
    o.append(f'<path class="ps-in" d="{"".join(inn)}"/>')
    # door swings
    def swing(hx, hz, r, a0, a1):
        x0, z0 = hx + r * math.cos(a0), hz + r * math.sin(a0)
        x1, z1 = hx + r * math.cos(a1), hz + r * math.sin(a1)
        (sx0, sy0), (sx1, sy1) = P(x0, z0), P(x1, z1)
        return f'M{pt(hx, hz)}L{f1(sx0)} {f1(sy0)}A{f1(r * U)} {f1(r * U)} 0 0 1 {f1(sx1)} {f1(sy1)}'
    sw = [swing(1.92, 1.0, 0.3, math.pi / 2, math.pi), swing(CORE_X, 1.42, 0.3, -math.pi / 2, 0),
          swing(0.9, 1.6, 0.3, math.pi / 2, math.pi), swing(1.45, 0.5, 0.3, -math.pi, -math.pi / 2),
          swing(CORE_X, -1.32, 0.3, math.pi, 3 * math.pi / 2), swing(1.5, -1.62, 0.3, 0, math.pi / 2),
          swing(1.45, -1.75, 0.3, -math.pi / 2, 0), swing(CORE_X, 0.22, 0.44, 0, -math.pi / 2)]
    o.append(f'<path class="ps-sw" d="{"".join(sw)}"/>')
    # the kitchen's island, and the dining table's place
    o.append(f'<path class="ps-dt" d="M{pt(1.9, -0.82)}L{pt(2.15, -0.82)}L{pt(2.15, -0.32)}L{pt(1.9, -0.32)}Z"/>')
    # room numbers
    spots = {1: (2.25, 0.45), 2: (2.45, -0.62), 3: (1.95, 1.62), 4: (0.55, 2.0), 5: (0.55, 1.3), 6: (1.35, -0.2),
             7: (2.0, -1.68), 8: (0.55, -1.7), 9: (1.3, -2.08), 10: (1.33, 0.76)}
    for n, (x, z) in spots.items():
        sx, sy = P(x, z)
        o.append(f'<text class="ps-no" x="{f1(sx)}" y="{f1(sy + 8)}" text-anchor="middle">{n}</text>')
    sx, sy = P((gx(0.3) + terrace_x(0.3)) / 2 + 0.06, 0.3)
    o.append(f'<text class="ps-no" x="{f1(sx)}" y="{f1(sy + 8)}" text-anchor="middle">11</text>')
    # the overall dimension along the party wall, the north point and the scale bar
    y = oy - 26
    o.append(f'<path class="ps-dm" d="M{f1(P(0, -HZ)[0])} {y}H{f1(P(0, HZ)[0])}M{f1(P(0, -HZ)[0])} {y - 6}V{y + 6}M{f1(P(0, HZ)[0])} {y - 6}V{y + 6}"/>')
    o.append(f'<text class="rp-t ps-dmt" x="300" y="{y + 4}" text-anchor="middle">{ftin(2 * HZ)}</text>')
    by = 452
    o.append(f'<g class="ps-np"><circle cx="40" cy="{by - 4}" r="14"/><path d="M26 {by - 4}H54M54 {by - 4}l-10 -5v10z"/></g><text class="rp-t up" x="60" y="{by + 0.5}">{w["n"]}</text>')
    u10 = 10 / FT * U
    o.append(f'<path class="ps-dm" d="M90 {by + 2}H{f1(90 + u10)}M90 {by - 4}V{by + 8}M{f1(90 + u10 / 2)} {by - 2}V{by + 6}M{f1(90 + u10)} {by - 4}V{by + 8}"/>')
    o.append(f'<text class="rp-t" x="90" y="{by + 24}" text-anchor="middle">0</text><text class="rp-t up" x="{f1(90 + u10 + 2)}" y="{by + 24}" text-anchor="end">10 {w["ft"]}</text>')
    o.append('</g></svg>')
    return ''.join(o)


ELEV_WORDS = {
    'en': dict(title='Specimen elevation of the tower on our home page, from the south: 34 levels, the lobby and '
                     'amenities on the first three, two residences on each level above, the penthouses on levels 33 and '
                     '34 behind the deepest terraces, and the crown’s screen over the roof. Level 25, the residence '
                     'drawn below, is marked.', levels='34 levels', lv='L'),
    'es': dict(title='Alzado de ejemplo de la torre de nuestra página de inicio, desde el sur: 34 pisos, el vestíbulo '
                     'y las amenidades en los tres primeros, dos residencias en cada piso por encima, los áticos en los '
                     'pisos 33 y 34 tras las terrazas más hondas, y la celosía de la corona sobre la cubierta. Se marca '
                     'el piso 25, el de la residencia dibujada más abajo.', levels='34 pisos', lv='P'),
    'pt': dict(title='Elevação de exemplo da torre da nossa página inicial, vista do sul: 34 andares, o lobby e as '
                     'áreas comuns nos três primeiros, duas residências em cada andar acima, as coberturas nos andares '
                     '33 e 34 atrás dos terraços mais fundos, e a grelha da coroa sobre o telhado. O andar 25, o da '
                     'residência desenhada abaixo, está marcado.', levels='34 andares', lv='A'),
}


def elev_svg(lang):
    w = ELEV_WORDS[lang]
    S, G = 9.6, 404
    X = lambda x: 150 + x * S
    Y = lambda y: G - y * S
    o = [f'<svg class="ps-fa" viewBox="0 0 300 440" role="img" aria-labelledby="psFaT"><title id="psFaT">{w["title"]}</title>',
         f'<line class="ps-pr" x1="0" y1="{G}" x2="300" y2="{G}"/>']
    k = PLAN_LEVEL - 1
    lo, hi = EL.glass[k]
    o.append(f'<rect class="ps-hi" x="{f1(X(lo))}" y="{f1(Y(k + 1))}" width="{f1(X(EL.mid) - X(lo) + (X(hi) - X(EL.mid)))}" height="{f1(Y(k + SLAB) - Y(k + 1))}"/>')
    p = tower_paths(S, X, Y, detail=True)
    o.append(f'<path class="ps-dt" d="{p["glass"]}{p.get("louvre", "")}"/>')
    o.append(f'<path class="ps-dt" d="{p["slab"]}"/>')
    o.append(f'<path class="ps-ob" d="{outline(S, X, Y, ribbed=True)}"/>')
    # the mullions of the podium's glass, and the lobby's doors
    mul = ''.join(f'M{f1(X(x))} {f1(Y(SLAB))}V{f1(Y(2))}' for x in [-5.0, -3.6, -2.2, -0.8, 0.8, 2.2, 3.6, 5.0])
    o.append(f'<path class="ps-dt" d="{mul}"/>')
    # palms either side, as before
    for cx in (22, 278):
        o.append(f'<path class="ps-dt" d="M{cx} {G}Q{cx + 5} {G - 30} {cx + 2} {G - 62}M{cx + 2} {G - 62}Q{cx + 14} {G - 72} {cx + 24} {G - 64}M{cx + 2} {G - 62}Q{cx - 10} {G - 72} {cx - 20} {G - 64}M{cx + 2} {G - 62}Q{cx + 10} {G - 76} {cx + 18} {G - 74}M{cx + 2} {G - 62}Q{cx - 6} {G - 76} {cx - 13} {G - 75}M{cx + 2} {G - 62}Q{cx + 6} {G - 64} {cx + 14} {G - 52}M{cx + 2} {G - 62}Q{cx - 2} {G - 64} {cx - 10} {G - 52}"/>')
    yl = (Y(k + 1) + Y(k + SLAB)) / 2
    xr = X(max(EL.slab[k][1], EL.slab[k + 1][1])) + 4
    o.append(f'<path class="ps-ld" d="M{f1(xr)} {f1(yl)}H{f1(xr + 18)}"/><text class="rp-t up" x="{f1(xr + 22)}" y="{f1(yl + 4.5)}">{w["lv"]}{PLAN_LEVEL}</text>')
    o.append(f'<text class="rp-t up" x="{f1(X(EL.slab[0][0]))}" y="430">{w["levels"]}</text>')
    o.append('</svg>')
    return ''.join(o)

PARTS = {
    'stack': lambda lang: stack_svg(lang),
    'stack-wk': lambda lang: stack_svg(lang, 'wk-plan'),
    'stack-ps': lambda lang: stack_svg(lang, 'rp-stack ps-stack'),
    'pace': lambda lang: pace_svg(lang),
    'stack-home': lambda lang: stack_svg(lang, 'rp-stack ins-stack', live=True),
    'curve-home': lambda lang: curve_home(lang),
    'lie-home': lambda lang: lie_home(lang),
    'facts-home': lambda lang: facts_home(lang),
    'price': lambda lang: price_rows(lang),
    'plan-ps': lambda lang: plan_svg(lang),
    'elev-ps': lambda lang: elev_svg(lang),
    **{f'rise-{i + 1}': (lambda lang, i=i: rise_svg(i)) for i in range(6)},
}


def lang_of(path):
    p = str(path)
    return 'es' if '/es/' in p or p.startswith('es/') else 'pt' if '/pt/' in p or p.startswith('pt/') else 'en'


def write(paths, check=False):
    stale = []
    for path in paths:
        s = path.read_text()
        lang = lang_of(path.relative_to(ROOT))
        def sub(m):
            return f'<!-- building:{m.group(1)} -->{PARTS[m.group(1)](lang)}<!-- /building:{m.group(1)} -->'
        t = re.sub(r'<!-- building:([a-z0-9-]+) -->.*?<!-- /building:\1 -->', sub, s, flags=re.S)
        if t != s:
            stale.append(str(path.relative_to(ROOT)))
            if not check:
                path.write_text(t)
    return stale


def summary():
    return (f'week {WEEK}: {SIGNED} of {RESIDENCES} under contract (plan {PLAN_NOW}), threshold {THRESHOLD} at week {MEET} '
            f'(par week {MEET_PAR}, month {GROUND}); counts {COUNTS}; release one {len(RELEASE_ONE)} residences, '
            f'${RELEASE_ONE_LIST / 1e6:.1f}M at list; escrow ${ESCROW / 1e6:.1f}M')


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--summary' in args:
        print(summary())
        for rk, k, s in by_rank()[:SIGNED + RESERVED + 4]:
            print(rk, 'level', k + 1, 'bay' if s == 0 else 'city', state(k, s), price(k + 1, s))
        sys.exit(0)
    if '--preview' in args:
        out = Path(args[args.index('--preview') + 1])
        lang = 'en'
        body = ''.join(f'<h3>{n}</h3><div class="pv-{n}">{f(lang)}</div>' for n, f in PARTS.items() if n != 'price')
        out.write_text(body)
        sys.exit(0)
    pages = [p for p in ROOT.rglob('*.html') if 'node_modules' not in p.parts and '_src' not in p.parts]
    stale = write(pages, check='--check' in args)
    if '--check' in args:
        for p in stale:
            print('stale:', p)
        sys.exit(1 if stale else 0)
    print(summary())
