document.addEventListener('DOMContentLoaded',function(){
  // The home page (index.html, es/index.html, pt/index.html): one sheet. Its first screen is the Monday sheet itself.
  const root=document.documentElement,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||root.dataset.motion==='off';
  // The curtain always lifts: whatever happens below, the page is open and its headline up within four seconds.
  setTimeout(()=>{root.classList.remove('intro-on');const h=document.getElementById('top');if(h)h.classList.add('lit')},4000);
  const header=document.querySelector('header.site'),nav=document.getElementById('mainNav');

  // Mark the nav item for the section in view (a section with no nav item clears the mark).
  const links=[...nav.querySelectorAll('a')];
  const navIO=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting)return;
    links.forEach(a=>a.getAttribute('href')==='#'+e.target.id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  }),{rootMargin:'-45% 0px -54% 0px'});
  document.querySelectorAll('main > section[id]').forEach(s=>navIO.observe(s));
  const atTop=()=>header.classList.toggle('top',scrollY<8);addEventListener('scroll',atTop,{passive:true});atTop();

  // Markets: South Florida and New York open first. The survey sweeps in South Florida's coast, then its county lines, then
  // the one stretch of coast that opens now, with Miami, Fort Lauderdale and West Palm Beach together, as New York's reach
  // draws on the overview; then the routes draw out from South Florida in the order of the list, 160 ms apart, and each row
  // lights as its route lands. A row in the list lights its place on the map.
  const chart=document.getElementById('chart'),ov=chart.querySelector('.ov'),sv=chart.querySelector('.sv'),loc=chart.querySelector('.loc'),reach=sv.querySelector('.rch'),fig=chart.querySelector('.map'),NS='http://www.w3.org/2000/svg';
  const order=['sf','ny','ladal','more','intl'],groups=order.map(m=>({a:-1,on:null,draw:[],els:[...chart.querySelectorAll('[data-m="'+m+'"]')]}));
  // (in ms from the start: the coast sweeps in over 500, the county lines tick in from 180, the reach and its points draw from
  // 220 to 620, and the routes leave from 560, 750 each and 160 apart, so the last lands at 1630)
  const T1=500,K0=180,T2=300,R0=220,T3=400,MS=R0+T3,Q0=560,TR=750,GAP=160,MR=TR+GAP*2,MT=Q0+MR,cl=v=>Math.min(1,Math.max(0,v)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  // (the routes are measured in the first frame that paints them, once the map comes near, not while the page loads)
  let armed=false;const arm=()=>{armed=true;const defs=ov.insertBefore(document.createElementNS(NS,'defs'),ov.firstChild);
  // a route keeps its dashes, so it draws through a mask of its own
  chart.querySelectorAll('.arc').forEach((p,k)=>{const mk=defs.appendChild(document.createElementNS(NS,'mask'));mk.id='route'+k;
    ['maskUnits','userSpaceOnUse','x','-20','y','-100','width','760','height','480'].forEach((v,j,a)=>{if(j%2===0)mk.setAttribute(v,a[j+1])});
    const d=mk.appendChild(document.createElementNS(NS,'path'));d.setAttribute('d',p.getAttribute('d'));p.setAttribute('mask','url(#route'+k+')');
    // (and it leaves from the locator's edge, so the reach inside it stays clear)
    const o=mk.appendChild(document.createElementNS(NS,'rect'));['x','y','width','height','transform'].forEach(n=>{if(loc.hasAttribute(n))o.setAttribute(n,loc.getAttribute(n))});
    d.style.setProperty('--len',Math.ceil(p.getTotalLength())+'px');groups[order.indexOf(p.dataset.m)].draw.push(d)})};
  const wide=matchMedia('(min-width:1200px)'),held={},hold=(k,v)=>{v=v.toFixed(4);if(held[k]!==v){held[k]=v;chart.style.setProperty(k,v)}};
  // (a reader who arrives in a hurry finds the plate already drawn: its clock is started as if it had run its course)
  let mraf=0,near=false,tS=0,tR=0;const done=(now,T)=>window.cmHurried&&cmHurried(fig.getBoundingClientRect())?now-T-1:now;
  const paint=()=>{mraf=0;if(!armed)arm();const h=innerHeight,now=performance.now(),lb=loc.getBoundingClientRect().bottom,fb=fig.getBoundingClientRect().bottom;let ms=MS,mr=MR,run=false;
    if(!reduce){
      if(wide.matches){
        // side by side, the plate starts as soon as the locator is in view, and then plays through on its own (never while
        // the whole plate is above the screen, as a jump past it leaves it: it keeps its arrival for the way back)
        if(!tS&&lb<h&&fb>64)tS=done(now,MT);ms=tS?now-tS:0;mr=ms-Q0;run=!!tS&&ms<MT}
      else{
        // stacked, the survey comes first and plays as soon as its reach is in view; the routes leave as soon as the
        // locator on the overview below it is in view, but never before the survey's three points have landed (and here
        // too, never while the whole plate is above the screen)
        const rb=reach.getBoundingClientRect().bottom;if(!tS&&rb<h&&fb>64)tS=done(now,MS);ms=tS?now-tS:0;
        if(tS&&!tR&&lb<h&&fb>64)tR=done(now,MR)<now?now-MR-1:Math.max(now,tS+Q0);mr=tR?now-tR:-1;run=(!!tS&&ms<MS)||(!!tR&&mr<MR)}}
    hold('--c',ease(cl(ms/T1)));hold('--t',ease(cl((ms-K0)/T2)));hold('--r',ease(cl((ms-R0)/T3)));
    groups.forEach((g,i)=>{const a=i>1?ease(cl((mr-(i-2)*GAP)/TR)):(ms>=MS?1:0);if(a!==g.a){g.a=a;g.draw.forEach(d=>d.style.setProperty('--a',a.toFixed(4)))}
      const on=a>=1;if(on!==g.on){g.on=on;g.els.forEach(e=>e.classList.toggle('landed',on))}});
    // the three points pulse once, together, when the first route has landed
    if(!reduce&&groups[2].on)chart.classList.add('pulse');
    if(run)req()};
  const req=()=>{if(!mraf)mraf=requestAnimationFrame(paint)};
  new IntersectionObserver(es=>{near=es[0].isIntersecting;if(near)req()},{rootMargin:'25% 0px'}).observe(chart);
  addEventListener('scroll',()=>{if(near)req()},{passive:true});addEventListener('resize',req);
  // each drawing's type takes its size in the first frame (from an observer, where there is one), so a jump to the map finds it set
  // (the survey is sliced to its box, so its scale is set by whichever side fills)
  const unit=()=>{const a=ov.getBoundingClientRect(),b=sv.getBoundingClientRect();if(a.width)ov.style.setProperty('--u',(720/a.width).toFixed(4));if(b.width&&b.height)sv.style.setProperty('--u',Math.min(360/b.width,370/b.height).toFixed(4))};
  if(window.ResizeObserver){const ro=new ResizeObserver(unit);ro.observe(ov);ro.observe(sv)}else{unit();addEventListener('resize',unit)}
  // A row lights its market on the map, and a point on the map lights its row, under the mouse only: a tap has no leave, so
  // it would stay lit. (Each market's name in its row is the link to its page.)
  chart.querySelectorAll('.lv, svg [data-m]').forEach(n=>{n.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')chart.dataset.hl=n.dataset.m});n.addEventListener('pointerleave',()=>delete chart.dataset.hl)});

  const inIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');inIO.unobserve(e.target)}}),{threshold:.3});
  inIO.observe(chart);

  // (in a scope of its own, so its names never meet the map's)
  (() => {
  // ---- The instrument
  // The section is tall (home.css), and its board is held in the window while it scrolls past: the scroll from its top to
  // its foot runs weeks 0 to 48, a little held at each end so launch and week 48 can be read at rest. The figures are the
  // specimen's, written into the page by tools/building.py: the contracts week by week and the plan (on the curve's
  // element), and each residence's rank in the order of sale and its release (on the stacking plan's cells). Release one
  // is on sale from launch; release two opens the week release one sells out; release three stays held. The two next in
  // line after the last contract stand reserved.
  const sec = document.getElementById('weekly'), box = document.getElementById('insCurve');
  if (!sec || !box) return;
  const C = box.dataset.c.split(',').map(Number), P = box.dataset.p.split(',').map(Number);
  const N = +box.dataset.n, T = +box.dataset.t, MEET = +box.dataset.meet, RES = +box.dataset.res, OPEN = +box.dataset.open, END = C.length - 1;
  const wkEl = document.getElementById('insWk'), nEl = document.getElementById('insN'), phs = [...document.querySelectorAll('#insPh li')];
  const cells = [...sec.querySelectorAll('.ins-stack .rp-c')].map((c) => ({ el: c, r: +c.dataset.r, l: +c.dataset.l, st: '' }));
  const lang = document.documentElement.lang;
  const W = ({ es: { weeks: 'Semanas desde el lanzamiento', week: 'Semana', lim: 'Umbral del prestamista · 50%' }, 'pt-BR': { weeks: 'Semanas desde o lançamento', week: 'Semana', lim: 'Patamar do financiador · 50%' } })[lang]
    || { weeks: 'Weeks since launch', week: 'Week', lim: 'Lender’s threshold · 50%' };

  // the threshold is named as the tower's gauge above names it, so the two read as one figure
  // (the week the threshold is met is named under the line at the chart's right edge, clear of the threshold's own name above the line)
  // the curve, drawn to the size it is given, so its figures keep the page's sizes on a phone as on a desktop: the
  // threshold, the plan and the axis once a size; the contracts, the shade under them, the reading line and this week's
  // point as the week moves; and at week 48 the pace carried on to the week the threshold falls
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
    if (Wd >= 340) el(svg, 'text', { class: 'rp-t up', x: L + 2, y: f(y(T) - 9) }, W.lim);
    el(svg, 'line', { class: 'rp-axis', x1: L, x2: Wd - R, y1: f(y(0)), y2: f(y(0)) });
    const step = Wd < 340 ? 24 : 12;
    for (let v = 0; v <= WK; v += step) el(svg, 'text', { class: 'rp-t', x: f(x(v)), y: f(y(0) + 18), 'text-anchor': 'middle' }, v);
    el(svg, 'text', { class: 'rp-t up', x: Wd - R, y: Ht - 2, 'text-anchor': 'end' }, W.weeks);
    el(svg, 'path', { class: 'rp-plan', d: 'M' + P.map((v, i) => f(x(i)) + ' ' + f(y(v))).join('L') });
    g = { x, y, f, base: y(0), now: el(svg, 'line', { class: 'rp-now', y1: Tp, y2: f(y(0)) }), fill: el(svg, 'path', { class: 'rp-fill' }), act: el(svg, 'path', { class: 'rp-act' }),
      proj: el(svg, 'path', { class: 'rp-proj', d: `M${f(x(END))} ${f(y(C[END]))}L${f(x(MEET))} ${f(y(T))}` }), ring: el(svg, 'circle', { class: 'rp-ring', cx: f(x(MEET)), cy: f(y(T)), r: 3.5 }),
      meet: el(svg, 'text', { class: 'rp-m', x: Wd - R, y: f(y(T) + 22), 'text-anchor': 'end' }, W.week + ' ' + MEET), dot: el(svg, 'circle', { class: 'rp-dot', r: 4 }) };
    const at = w; w = -1; show(Math.max(0, at));
  };

  // one week on the board: its figures, the sentence for it, each residence's state and the curve up to it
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

  // The sheet opens on launch and runs to week 48 once, as the page opens (after the curtain, on a first visit), in
  // about three seconds, easing into this week; then it rests there. The slider under the reading takes it to any week
  // and back; a hand on it stops the run. With motion off it stands at week 48.
  const range = document.getElementById('insRange');
  let run = 0;
  const play = () => {
    if (reduce) { show(END); return; }
    const t0 = performance.now(), D = 3200;
    const step = (now) => { const p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3), v = Math.round(e * END); show(v); if (range) range.value = v; run = p < 1 ? requestAnimationFrame(step) : 0; };
    show(0); run = requestAnimationFrame(step);
  };
  if (range) range.addEventListener('input', () => { if (run) { cancelAnimationFrame(run); run = 0; } show(+range.value); });
  if (window.ResizeObserver) new ResizeObserver(() => draw()).observe(box); else addEventListener('resize', draw);
  draw(); show(END);
  const I = window.CentamontIntro;
  const go = () => setTimeout(play, 250);
  if (I && root.classList.contains('intro-on') && !I.open) I.go = go; else if (!reduce) { show(0); requestAnimationFrame(go); }
  })();
});
