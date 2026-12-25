# The rules register: every law, tax and practice figure the site states lives in tools/rules.json with its source, the
# day it was last read against that source and the day it must be read again, and every dated market sheet carries its
# own next review in tools/marketsheet.py. This reads both and says what is due.
#   python3 tools/rules.py            lists every rule and sheet by review date, with the days left
#   python3 tools/rules.py --check    prints nothing when all is well; otherwise names each rule past its review date
#                                     and each page that no longer says what its rule records, and exits 1 (a test runs
#                                     it). A rule due within 30 days is named on stderr without failing.
#   python3 tools/rules.py --find ID  shows every page, in each language, whose text matches the rule's words, and
#                                     whether the rule lists it: use it when a figure is added to a page or moved
#   python3 tools/rules.py --today YYYY-MM-DD   reads the dates as of another day (with either of the above)
#
# tools/rules.json, one entry per rule
#   id        a short name, unique
#   rule      what the site says, in one plain sentence
#   law       the statute, regulation or measure it rests on ("Market practice, not law" for a practice figure)
#   source    where to read it: the address the pages cite, or for a practice figure, what it was read from
#   checked   the day the pages' words were last read against the source (YYYY-MM-DD)
#   review    the day they must be read again: the next day the law can change (Florida's laws take effect July 1,
#             New York's taxes move with the April budget, Texas's laws September 1 after a session, California's
#             January 1), and never more than a year after checked
#   why       why that review day
#   pages     the English pages that state it; each page's Spanish and Portuguese twins (its hreflang links) are
#             checked with it
#   find      {en, es, pt}: patterns (Python regular expressions, case ignored, never starting straight after a digit)
#             that must all match the page's visible text in that language, so a figure changed on a page without
#             changing its rule fails the check
#
# When a rule is due: read the source; if the law changed, change every page in pages (and its twins) and the rule;
# then set checked to today and review to the next date the law can change. A market sheet is refreshed with
# tools/marketsheet.py, which moves its own dates.
import ast, calendar, datetime, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
args = sys.argv[1:]
check = '--check' in args
today = datetime.date.fromisoformat(args[args.index('--today') + 1]) if '--today' in args else datetime.date.today()
SOON = 30

def text(path):
    """A page's visible words, with tags, scripts, styles and drawings taken out and spaces made plain."""
    t = (ROOT / path).read_text(encoding='utf-8')
    t = re.sub(r'<(script|style|svg)\b.*?</\1>', ' ', t, flags=re.S)
    t = html.unescape(re.sub(r'<[^>]+>', ' ', t))
    t = t.replace('\u00a0', ' ').replace('\u202f', ' ').replace('\u2011', '-').replace('\u2010', '-')
    return re.sub(r'\s+', ' ', t)

def twins(path):
    """{lang: path} for an English page and its Spanish and Portuguese versions, read from its hreflang links."""
    t = (ROOT / path).read_text(encoding='utf-8')
    out = {'en': path}
    for lang, key in (('es', 'es'), ('pt', 'pt-BR')):
        m = re.search(r'<link rel="alternate" hreflang="%s" href="https://centamont\.com/([^"]+)"' % key, t)
        if m: out[lang] = m.group(1)
    return out

def says(path, pats):
    """The patterns a page's words fail to match. No pattern matches straight after a digit, a point or a comma, so
    5 days is not found inside 15 days, nor 2 percent inside 0.2 percent."""
    t = text(path)
    return [p for p in pats if not re.search(r'(?<![\d.,])(?:%s)' % p, t, re.I)]

def sheets():
    """Each dated market sheet as (page, next review as the last day of its month)."""
    src = (ROOT / 'tools' / 'marketsheet.py').read_text(encoding='utf-8')
    node = next(n for n in ast.parse(src).body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'SHEETS')
    table = ast.literal_eval(node.value)  # read, never run: running marketsheet.py rewrites the pages
    out = []
    for page, s in table.items():
        y, mo = map(int, s['next'].split('-'))
        out.append((page, datetime.date(y, mo, calendar.monthrange(y, mo)[1]), s['asof']))
    return out

R = json.loads((ROOT / 'tools' / 'rules.json').read_text(encoding='utf-8'))['rules']
errors, soon = [], []

ids = [r['id'] for r in R]
for i in sorted({i for i in ids if ids.count(i) > 1}): errors.append(f'{i}: the id is used twice')
for r in R:
    for k in ('id', 'rule', 'law', 'source', 'checked', 'review', 'why', 'pages', 'find'):
        if not r.get(k): errors.append(f"{r.get('id', '?')}: no {k}")
    try:
        r['_c'], r['_r'] = datetime.date.fromisoformat(r['checked']), datetime.date.fromisoformat(r['review'])
    except (KeyError, ValueError):
        errors.append(f"{r.get('id', '?')}: checked and review must be dates written YYYY-MM-DD"); continue
    if r['_r'] <= r['_c']: errors.append(f"{r['id']}: review comes before checked")
    elif (r['_r'] - r['_c']).days > 366: errors.append(f"{r['id']}: review is more than a year after checked")

if '--find' in args:
    rid = args[args.index('--find') + 1]
    r = next((r for r in R if r['id'] == rid), None)
    if not r: sys.exit(f'no rule {rid}')
    listed = {p for e in r['pages'] for p in twins(e).values()}
    allp = sorted(str(p.relative_to(ROOT)) for p in ROOT.glob('**/*.html')
                  if not any(s.startswith(('.', '_', 'node_modules')) for s in p.relative_to(ROOT).parts))
    for p in allp:
        lang = 'es' if p.startswith('es/') else 'pt' if p.startswith('pt/') else 'en'
        if not says(p, r['find'][lang]): print(('listed    ' if p in listed else 'NOT LISTED'), p)
    for p in sorted(listed):
        lang = 'es' if p.startswith('es/') else 'pt' if p.startswith('pt/') else 'en'
        if says(p, r['find'][lang]): print('MISSING   ', p)
    sys.exit(0)

for r in R:
    if '_r' not in r: continue
    for e in r['pages']:
        if not (ROOT / e).exists(): errors.append(f"{r['id']}: {e} does not exist"); continue
        t = twins(e)
        for lang in ('es', 'pt'):
            if lang not in t: errors.append(f"{r['id']}: {e} has no {lang} version")
        for lang, p in t.items():
            miss = says(p, r['find'].get(lang, []))
            if miss: errors.append(f"{r['id']}: {p} no longer says {' / '.join(miss)}; change the page or the rule")
    left = (r['_r'] - today).days
    if left < 0: errors.append(f"{r['id']}: past its review date {r['review']} (read {r['checked']}); read {r['source']}")
    elif left <= SOON: soon.append(f"{r['id']}: due {r['review']}, in {left} days")

for page, due, asof in sheets():
    left = (due - today).days
    if left < 0: errors.append(f'{page}: its market sheet (figures as of {asof}) was due for review by {due}; run the refresh in tools/marketsheet.py')
    elif left <= SOON: soon.append(f'{page}: market sheet due by {due}, in {left} days')

if check:
    for e in errors: print(e)
    for s in soon: print(s, file=sys.stderr)
    sys.exit(1 if errors else 0)

rows = [(r['_r'], r['id'], r['law']) for r in R if '_r' in r] + [(d, p, f'market sheet, figures as of {a}') for p, d, a in sheets()]
for d, i, law in sorted(rows):
    left = (d - today).days
    print(f"{d}  {('OVERDUE' if left < 0 else f'{left} days'):>9}  {i:30}  {law}")
for e in errors: print('!', e)
sys.exit(1 if errors else 0)
