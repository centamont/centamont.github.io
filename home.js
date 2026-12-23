// © Centamont. Not open source: centamont.com/terms.html. Built from _src/home.js by tools/version.py: edit the source, not this file.
document.addEventListener('DOMContentLoaded', function () {
const header = document.querySelector('header.site'), nav = document.getElementById('mainNav');
if (nav) {
const links = [...nav.querySelectorAll('a')];
const io = new IntersectionObserver((es) => es.forEach((e) => {
if (!e.isIntersecting) return;
links.forEach((a) => (a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}), { rootMargin: '-45% 0px -54% 0px' });
document.querySelectorAll('main > section[id]').forEach((s) => io.observe(s));
const top = document.getElementById('top');
if (top) new IntersectionObserver((es) => { if (es[0].isIntersecting) links.forEach((a) => a.removeAttribute('aria-current')); }, { rootMargin: '0px 0px -60% 0px' }).observe(top);
}
if (header) { const atTop = () => header.classList.toggle('top', scrollY < 8); addEventListener('scroll', atTop, { passive: true }); atTop(); }
const sec = document.getElementById('developers'), box = document.getElementById('insCurve');
if (!sec || !box) return;
const C = box.dataset.c.split(',').map(Number), P = box.dataset.p.split(',').map(Number);
const N = +box.dataset.n, T = +box.dataset.t, MEET = +box.dataset.meet, RES = +box.dataset.res, OPEN = +box.dataset.open, END = C.length - 1;
const wkEl = document.getElementById('insWk'), nEl = document.getElementById('insN'), phs = [...document.querySelectorAll('#insPh li')];
const cells = [...sec.querySelectorAll('.ins-stack .rp-c')].map((c) => ({ el: c, r: +c.dataset.r, l: +c.dataset.l, st: '' }));
const lang = document.documentElement.lang;
const W = ({ es: { weeks: 'Semanas desde el lanzamiento', week: 'Semana', lim: 'Umbral de preventa' }, 'pt-BR': { weeks: 'Semanas desde o lançamento', week: 'Semana', lim: 'Patamar de pré-venda' } })[lang]
|| { weeks: 'Weeks since launch', week: 'Week', lim: 'Pre-sale threshold' };
const NS = 'http://www.w3.org/2000/svg';
const el = (p, tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; };
const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); box.appendChild(svg);
let g = null, w = -1, size = '';
const draw = () => {
const Wd = box.clientWidth, Ht = box.clientHeight; if (!Wd || !Ht) return;
const k = Wd + 'x' + Ht; if (k === size) return; size = k;
svg.setAttribute('viewBox', `0 0 ${Wd} ${Ht}`); svg.replaceChildren();
const L = 30, R = Wd < 360 ? 6 : 14, Tp = 22, B = 40, WK = 60, x = (v) => L + (Wd - L - R) * v / WK, y = (n) => Tp + (Ht - Tp - B) * (1 - n / N), f = (v) => v.toFixed(1);
el(svg, 'line', { class: 'rp-grid', x1: L, x2: Wd - R, y1: f(y(N)), y2: f(y(N)) });
el(svg, 'text', { class: 'rp-t', x: L - 8, y: f(y(N) + 4), 'text-anchor': 'end' }, N);
el(svg, 'line', { class: 'rp-lim', x1: L, x2: Wd - R, y1: f(y(T)), y2: f(y(T)) });
el(svg, 'text', { class: 'rp-t', x: L - 8, y: f(y(T) + 4), 'text-anchor': 'end' }, T);
if (Wd >= 300) el(svg, 'text', { class: 'rp-t up', x: L + 2, y: f(y(T) - 9) }, W.lim);
el(svg, 'line', { class: 'rp-axis', x1: L, x2: Wd - R, y1: f(y(0)), y2: f(y(0)) });
const step = Wd < 340 ? 24 : 12;
for (let v = 0; v <= WK; v += step) el(svg, 'text', { class: 'rp-t', x: f(x(v)), y: f(y(0) + 18), 'text-anchor': 'middle' }, v);
el(svg, 'text', { class: 'rp-t up', x: Wd - R, y: Ht - 2, 'text-anchor': 'end' }, W.weeks);
el(svg, 'path', { class: 'rp-plan', d: 'M' + P.map((v, i) => f(x(i)) + ' ' + f(y(v))).join('L') });
g = { x, y, f, base: y(0), now: el(svg, 'line', { class: 'rp-now', y1: Tp, y2: f(y(0)) }), fill: el(svg, 'path', { class: 'rp-fill' }), act: el(svg, 'path', { class: 'rp-act' }),
proj: el(svg, 'path', { class: 'rp-proj', d: `M${f(x(END))} ${f(y(C[END]))}L${f(x(MEET))} ${f(y(T))}` }), ring: el(svg, 'circle', { class: 'rp-ring', cx: f(x(MEET)), cy: f(y(T)), r: 3.5 }),
meet: el(svg, 'text', { class: 'rp-m', x: f(x(MEET) + (Wd < 360 ? -6 : 7)), y: f(y(T) - 9), 'text-anchor': Wd < 360 ? 'end' : 'start' }, W.week + ' ' + MEET), dot: el(svg, 'circle', { class: 'rp-dot', r: 4 }) };
const at = w; w = -1; show(Math.max(0, at));
};
const show = (v) => {
if (v === w) return; w = v;
const n = C[v];
wkEl.textContent = v; nEl.textContent = n;
let on = 0; phs.forEach((li, i) => { if (+li.dataset.w <= v) on = i; }); phs.forEach((li, i) => li.classList.toggle('on', i === on));
for (const c of cells) {
const st = c.r < n ? 'sold' : v > 0 && c.r < n + RES ? 'res' : c.l === 0 || (c.l === 1 && v >= OPEN) ? 'open' : 'later';
if (st !== c.st) { c.st = st; c.el.setAttribute('class', 'rp-c ' + st); if (st === 'res') c.el.setAttribute('fill', 'url(#hatch)'); else c.el.removeAttribute('fill'); }
}
if (!g) return;
const { x, y, f } = g, pts = C.slice(0, v + 1).map((m, i) => f(x(i)) + ' ' + f(y(m))).join('L');
g.act.setAttribute('d', 'M' + pts);
g.fill.setAttribute('d', `M${pts}L${f(x(v))} ${f(g.base)}L${f(x(0))} ${f(g.base)}Z`);
g.dot.setAttribute('cx', f(x(v))); g.dot.setAttribute('cy', f(y(n)));
g.now.setAttribute('x1', f(x(v))); g.now.setAttribute('x2', f(x(v)));
const end = v >= END; [g.proj, g.ring, g.meet].forEach((e) => e.style.setProperty('visibility', end ? 'visible' : 'hidden'));
};
let raf = 0;
const read = () => {
raf = 0;
const r = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight;
if (span <= 0) { show(END); return; }
const p = Math.min(1, Math.max(0, (-r.top / span - 0.06) / 0.84));
show(Math.round(p * END));
};
const req = () => { if (!raf) raf = requestAnimationFrame(read); };
addEventListener('scroll', req, { passive: true }); addEventListener('resize', req);
if (window.ResizeObserver) new ResizeObserver(() => draw()).observe(box); else addEventListener('resize', draw);
draw(); read();
});
