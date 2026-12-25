// Shared by every page: the menu, day and night, and link underlines that know where they are.
// It sets up as soon as it runs: a deferred script runs once the whole page is read, so the header's buttons answer
// without waiting for the page's other scripts (the home page's drawings) to arrive.
(function (init) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); })(function () {
  document.body.classList.remove('no-js');
  const root = document.documentElement;
  root.classList.add('js');

  // Where the page is shown. Inside another site's frame it takes the whole window, or, where the browser will not let
  // it, leaves only a link to itself. Served from any address but centamont.com (a local preview, a translation or an
  // archive aside), it says so in one line and links to the original.
  const home = 'https://centamont.com', lang = (root.lang || 'en').slice(0, 2);
  let framed = false;
  try { framed = top !== self && top.location.origin !== location.origin; } catch (e) { framed = true; }
  if (framed) {
    try { top.location.replace(location.href); } catch (e) {}
    const a = document.createElement('a');
    a.href = location.href; a.target = '_top'; a.rel = 'noopener'; a.className = 'copy-note';
    a.textContent = { es: 'Abrir centamont.com', pt: 'Abrir centamont.com' }[lang] || 'Open centamont.com';
    document.body.replaceChildren(a);
    return;
  }
  if (location.protocol !== 'file:' && !/^(centamont\.com|www\.centamont\.com|localhost|127\.0\.0\.1|\[::1\]|.+\.translate\.goog|web\.archive\.org|webcache\.googleusercontent\.com)$/.test(location.hostname)) {
    const a = document.createElement('a');
    a.href = home + location.pathname; a.rel = 'noopener'; a.className = 'copy-note';
    a.textContent = { es: 'Esta página es una copia. La original está en centamont.com.', pt: 'Esta página é uma cópia. A original está em centamont.com.' }[lang] || 'This page is a copy. The original is at centamont.com.';
    document.body.prepend(a);
  }

  // Visits are counted by GoatCounter, cookie-free: the page's path, its title and the site it came from, no cookie and
  // nothing stored on the visitor's device. Only on centamont.com, never for a browser driven by a script (the tests),
  // and never when the browser sends Global Privacy Control or Do Not Track (privacy.html says so). A few moments are
  // counted as events by name: a letter sent (and from which page), the launch planner put to use, a step from the
  // planner to the letter, a way out to Instagram, an email link opened, the developer brief downloaded.
  // window.cmCount(name) counts one; instrument.js and planner.js call it.
  const counting = /^(www\.)?centamont\.com$/.test(location.hostname) && !navigator.webdriver && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  const count = (p, ev) => {
    if (!counting) return;
    const u = 'https://centamont.goatcounter.com/count?' + new URLSearchParams({ p, t: ev ? p : document.title, r: ev ? '' : document.referrer, e: ev ? 'true' : 'false', rnd: Math.random().toString(36).slice(2, 7) });
    try { if (navigator.sendBeacon && navigator.sendBeacon(u)) return; } catch (e) {}
    new Image().src = u;
  };
  window.cmCount = (name) => count(name, true);
  count(location.pathname, false);
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    if (/^https:\/\/(ig\.me|www\.instagram\.com)\//.test(a.href)) window.cmCount('instagram' + location.pathname);
    else if (/\.pdf(\?|$)/.test(a.getAttribute('href'))) window.cmCount('brief' + location.pathname);
    else if (/^mailto:/.test(a.href)) window.cmCount('email' + location.pathname);
  }, true);

  // Menu
  const nav = document.getElementById('mainNav'), btn = document.getElementById('menuBtn');
  if (nav && btn) {
    // (the word for Close is the page's own, as Menu is: a Spanish or Portuguese voice reads it in its own tongue)
    const label = btn.querySelector('span') || btn, word = label.textContent, shut = { es: 'Cerrar', pt: 'Fechar' }[lang] || 'Close';
    // While the menu is open the page behind it is inert, and Tab cycles between the links and Close.
    const behind = () => document.querySelectorAll('main, footer, .skip');
    // (opening, the page behind turns inert a frame after the drawer has painted, so the press answers at once: making the
    // whole page inert restyles all of it; closing, it is live again at once, so a place chosen in the menu can take the focus)
    let still = 0;
    const show = (o) => { nav.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); if (o) root.classList.toggle('sb', innerWidth > root.clientWidth); root.classList.toggle('menu-open', o); label.textContent = o ? shut : word;
      cancelAnimationFrame(still); if (o) still = requestAnimationFrame(() => { still = requestAnimationFrame(() => { if (nav.classList.contains('open')) behind().forEach((el) => { el.inert = true; }); }); }); else behind().forEach((el) => { el.inert = false; }); };
    nav.addEventListener('keydown', (e) => { const links = nav.querySelectorAll('a'); if (e.key === 'Tab' && e.shiftKey && nav.classList.contains('open') && document.activeElement === links[0]) { e.preventDefault(); btn.focus(); } });
    btn.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && nav.classList.contains('open')) { e.preventDefault(); nav.querySelector('a').focus(); } });
    const close = () => show(false);
    // Widening or turning the device past the drawer's breakpoint (site.css, max-width:1279px or 79.9375em) closes the drawer,
    // so the page is never left frozen behind a menu that no longer shows.
    const wide = matchMedia('(max-width:1279px),(max-width:79.9375em)'), onWide = (e) => { if (!e.matches && nav.classList.contains('open')) close(); };
    wide.addEventListener ? wide.addEventListener('change', onWide) : wide.addListener(onWide);
    // (enlarged text folds the nav at a wider screen too, by site.css's header container: once Menu goes, so does the drawer)
    addEventListener('resize', () => { if (nav.classList.contains('open') && getComputedStyle(btn).display === 'none') close(); });
    btn.addEventListener('click', () => show(!nav.classList.contains('open')));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    // (the drawer's "Write to us" opens the letter, on this page or on the home page: on this page the drawer has to go
    // first, so the letter it scrolls to is no longer inert behind it)
    const hd = document.querySelector('.tools .hd');
    if (hd) hd.addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { close(); btn.focus(); } });
    document.addEventListener('click', (e) => { if (nav.classList.contains('open') && !e.target.closest('header.site')) close(); });
  }

  // Markets: in the bar, one word opens the four markets as a list hanging from the header (a click or a key, or a mouse
  // resting on it); in the drawer the four stand as rows, and this does nothing. The home page's markets section gives
  // the word the bar's mark while it is read.
  const mk = document.querySelector('.mk');
  if (mk) {
    const mb = mk.querySelector('.mk-btn'), inBar = () => getComputedStyle(mb).display !== 'none';
    let hover = false, wait = 0;
    const set = (o) => { mk.classList.toggle('open', o); mb.setAttribute('aria-expanded', String(o)); if (!o) hover = false; };
    mb.addEventListener('click', () => { if (hover) { hover = false; set(true); } else set(!mk.classList.contains('open')); });
    mb.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); set(true); mk.querySelector('.mk-panel a').focus(); } });
    mk.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mk.classList.contains('open')) { e.stopPropagation(); set(false); mb.focus(); return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest('.mk-panel') && inBar()) {
        const ls = [...mk.querySelectorAll('.mk-panel a')], i = ls.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
        e.preventDefault(); (i < 0 ? mb : ls[Math.min(i, ls.length - 1)]).focus();
      }
      // Home and End go to the first and last market
      if ((e.key === 'Home' || e.key === 'End') && e.target.closest('.mk-panel') && inBar()) {
        const ls = [...mk.querySelectorAll('.mk-panel a')];
        e.preventDefault(); ls[e.key === 'Home' ? 0 : ls.length - 1].focus();
      }
    });
    mk.addEventListener('focusout', (e) => { if (!mk.contains(e.relatedTarget)) set(false); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.mk')) set(false); });
    mk.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || !inBar()) return; clearTimeout(wait); if (!mk.classList.contains('open')) { hover = true; set(true); } });
    mk.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse' || !hover) return; wait = setTimeout(() => { if (hover) set(false); }, 240); });
    const ms = document.getElementById('markets');
    if (ms && 'IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => mk.classList.toggle('here', e.isIntersecting)), { rootMargin: '-45% 0px -54% 0px' }).observe(ms);
  }

  // The header takes the ground beneath it: over an ink ground (the hero, the private door, the name, the private-clients
  // threshold) it is drawn in that ink, and on the sheet in ivory. The ink is a layer of its own (site.css,
  // header.site.lk::before). Over the hero it is cut each frame to the part of the bar that stands over the hero, so the
  // hero's foot passes through the bar in step with the page beneath it; the type and marks change at once, with no tween,
  // as that edge crosses the bar's middle, and the foot rule as it crosses the foot. A band takes the bar whole, at once,
  // while it stands at the row under the bar's foot, so the bar always lands on the ground of the place it lands on: a jump
  // to the private door lands under its ink, and a jump to the place after a band under the sheet.
  // While the menu is open it keeps the colours it opened with.
  const header = document.querySelector('header.site'), grounds = [...document.querySelectorAll('.hero, .band')];
  let ground = () => {};
  // Browser chrome follows the page: the one theme-color is the ground under the header (the ink of the hero or a band, or
  // the sheet; on a phone whose header has stepped aside, the ground at the top of the screen), set as the header takes its
  // ground and as day turns to night. The two tones are read once per theme, never per frame.
  // (a page carries two, the night one first under its media query, so the browser's bar is right before this runs; from
  // here on both say the same)
  const tcs = [...document.querySelectorAll('meta[name="theme-color"]')], hex = (s) => '#' + (s.match(/\d+/g) || []).slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('');
  let tones = { ink: '', page: '' }, onInk = false;
  const tone = () => { const cs = getComputedStyle(root); tones = { ink: hex(cs.getPropertyValue('--hero-rgb')), page: hex(getComputedStyle(document.body).backgroundColor) }; };
  const chrome = (ink) => { onInk = ink; const v = ink ? tones.ink : tones.page; if (v.length === 7) tcs.forEach((tc) => { if (tc.content !== v) tc.content = v; }); };
  tone(); chrome(false);
  if (header && grounds.length) {
    let raf = 0, key = '', lead = [];
    const sym = header.querySelector('.mark .sym');
    header.classList.add('lk');
    // (a ground that starts at the header's foot as the page opens, as on private-clients.html, runs up under it: the bar
    // stands in its ink from the start, and lets it go only at the ground's foot)
    const leads = () => { const F = header.offsetHeight + 1; lead = grounds.map((g) => g.getBoundingClientRect().top + scrollY <= F); };
    leads();
    // the mark, buttons and links take their new colours in the same frame as the ink, never through a tween
    const swap = (cls, on) => { if (header.classList.contains(cls) === on) return; header.classList.add('swap'); header.classList.toggle(cls, on); requestAnimationFrame(() => requestAnimationFrame(() => header.classList.remove('swap'))); };
    ground = () => {
      raf = 0;
      if (root.classList.contains('menu-open') || (nav && nav.classList.contains('jump'))) return;
      const y0 = header.getBoundingClientRect().top, H = header.clientHeight, F = header.offsetHeight, m = H / 2;
      let a = H, b = 0, over = false, foot = false;
      grounds.forEach((g, i) => {
        const r = g.getBoundingClientRect(), t = lead[i] ? -1e9 : r.top - y0, u = r.bottom - y0;
        // (the row under the bar's foot rule decides: a jump lands a place's top at the bar's foot to within half a pixel,
        // so the ground above it, ending there too, never holds the bar)
        if (!g.classList.contains('hero')) { if (t <= F && u > F) { a = 0; b = H; over = true; foot = true; } return; }
        if (u > 0 && t < H) { a = Math.min(a, Math.max(0, t)); b = Math.max(b, Math.min(H, u)); }
        if (t <= m && u > m) over = true;
        if (t <= F && u > F) foot = true;
      });
      // (an edge never stands across the bar's type: from just above the mark's peaks to 12px past the middle it steps over
      // the type at once, with the type's colour, so the mark and the links are always whole on one ground)
      const s = sym && sym.getBoundingClientRect(), lo = Math.min(m - 12, s ? s.top - y0 - 2 : m), hi = Math.max(m + 12, s ? s.bottom - y0 + 2 : m);
      if (b > lo && b < hi) b = over ? hi : lo;
      if (a > lo && a < hi) a = over ? lo : hi;
      const k = b > a ? Math.round(a) + 'px ' + Math.round(b) + 'px' : '0px 0px';
      if (k !== key) { key = k; const [ka, kb] = k.split(' '); header.style.setProperty('--ka', ka); header.style.setProperty('--kb', kb); }
      swap('over', over); swap('ink-foot', foot);
      chrome(root.classList.contains('hdr-off') ? grounds.some((g) => { const r = g.getBoundingClientRect(); return r.top <= 0 && r.bottom > 0; }) : over);
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(ground); };
    let rz = 0;
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', () => { req(); clearTimeout(rz); rz = setTimeout(() => { leads(); req(); }, 120); });
    // (and once the open menu lets go, the bar catches up with wherever the page now stands)
    new MutationObserver(req).observe(root, { attributes: true, attributeFilter: ['class'] });
    ground();
    // (while the phone header slides, the ink it carries is cut afresh each frame, so it meets the ground it slides over)
    let slide = 0;
    new MutationObserver((ms) => { if (!ms.some((m) => /\bhdr-off\b/.test(m.oldValue || '') !== root.classList.contains('hdr-off'))) return; const t0 = performance.now(); cancelAnimationFrame(slide); const f = () => { ground(); if (performance.now() - t0 < 340) slide = requestAnimationFrame(f); }; slide = requestAnimationFrame(f); }).observe(root, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }

  // On a phone the header steps aside while the reader reads on down the page (more than 8px at a time), and comes back at
  // the first move up, at the top of the page, while the menu is open, for a jump to a place and when focus comes into it
  // (site.css: html.hdr-off, and --hdr for what stands under it).
  let steady = () => {};
  if (header) {
    // (with motion reduced or paused the header stays put: a bar that blinks out and back at every turn of the scroll
    // would be a jump of its own)
    const narrow = matchMedia('(max-width:820px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
    // (the first scroll is only taken as where the reader stands: the browser's own move to a place named in the address, or
    // back to where a reloaded page was, is not reading on down)
    let lastY = -1, down = 0, hold = 0, hraf = 0;
    const off = (o) => { if (root.classList.contains('hdr-off') !== o) root.classList.toggle('hdr-off', o); };
    steady = () => { off(false); down = 0; hold = performance.now() + 1500; addEventListener('scrollend', () => { hold = performance.now() + 120; }, { once: true }); };
    const step = () => {
      hraf = 0;
      const y = Math.max(0, scrollY), d = lastY < 0 ? 0 : y - lastY; lastY = y;
      if (!narrow.matches || calm.matches || root.dataset.motion === 'off' || root.classList.contains('menu-open') || y <= header.offsetHeight || header.querySelector(':focus-visible') || d < 0) { down = 0; off(false); return; }
      if (performance.now() < hold) { down = 0; return; }
      down += d; if (down > 8) off(true);
    };
    addEventListener('scroll', () => { if (!hraf) hraf = requestAnimationFrame(step); }, { passive: true });
    header.addEventListener('focusin', () => off(false));
    addEventListener('hashchange', steady); addEventListener('popstate', steady);
    // a page opened on a place (a link from another page to one of this page's sections) lands as a jump does, the bar held
    // over it until the browser has settled the page there
    if (location.hash.length > 1) { steady(); addEventListener('load', steady, { once: true }); }
    addEventListener('pageshow', (e) => { if (e.persisted && location.hash.length > 1) steady(); });
    (narrow.addEventListener ? narrow.addEventListener('change', step) : narrow.addListener(step));
  }

  // Motion on or off, remembered per visitor, on top of the system's reduced-motion setting.
  // The page reloads so every drawing starts again in the chosen mode. The switch keeps one name, "Pause motion",
  // and says whether it is pressed. Where the browser keeps no site data, the choice rides in the address instead
  // (?motion=off, read by each page's head script), so the pause still holds on this page.
  const stillPage = matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'off';
  const motionBtn = document.getElementById('motionBtn');
  if (motionBtn) {
    const off = root.dataset.motion === 'off';
    motionBtn.setAttribute('aria-pressed', String(off));
    motionBtn.addEventListener('click', (e) => {
      let kept = false;
      try { if (off) localStorage.removeItem('cm-motion'); else localStorage.setItem('cm-motion', 'off'); kept = true; } catch (err) {}
      const u = new URL(location.href);
      if (!off && !kept) u.searchParams.set('motion', 'off'); else u.searchParams.delete('motion');
      // and the page comes back where the reader was, not where the address or the browser would put it, and, pressed from
      // the keyboard, with the focus on the switch: both ride in this page's own history entry, which a reload keeps, so
      // they hold even where the browser keeps no site data
      let moved = false;
      try { history.replaceState(Object.assign({}, typeof history.state === 'object' ? history.state : null, { cmY: { p: location.pathname, y: Math.round(scrollY) }, cmFocus: e.detail === 0 }), '', u.href); moved = true; } catch (err) {}
      if (moved || u.href === location.href) location.reload(); else location.replace(u.href);
    });
  }
  // Where the header shows its whole nav (a wide screen), the switch stands in the footer's legal line, after "Back to top",
  // rather than among the sections and the languages: it is a setting, not a place to go. Narrower, it stays in the
  // header, where the open menu shows it at its foot. (It is the same button, moved, so its name, state and focus hold.)
  const legal = document.querySelector('footer .legal > span:last-child');
  if (motionBtn && legal) {
    const home = motionBtn.parentNode, next = motionBtn.nextSibling, wide = matchMedia('(min-width:1280px) and (min-width:80em)');
    const slot = document.createElement('span'), sep = document.createElement('i');
    slot.className = 'nw mo'; sep.className = 'sep'; sep.textContent = ' · '; slot.appendChild(sep);
    const langs = legal.lastElementChild && legal.lastElementChild.querySelector('[hreflang]') ? legal.lastElementChild : null;
    const place = () => {
      if (wide.matches) { slot.appendChild(motionBtn); if (!slot.parentNode) legal.insertBefore(slot, langs); }
      else if (motionBtn.parentNode !== home) { home.insertBefore(motionBtn, next); slot.remove(); }
    };
    place(); (wide.addEventListener ? wide.addEventListener('change', place) : wide.addListener(place));
  }
  // Back from the motion switch's reload, the page stands where the reader left it (and the switch has the focus, if the
  // keyboard pressed it); the entry then lets both go.
  try {
    const hs = history.state && typeof history.state === 'object' ? history.state : null, k = hs && hs.cmY;
    if (hs && ('cmY' in hs || 'cmFocus' in hs)) {
      if (hs.cmFocus && motionBtn) motionBtn.focus({ preventScroll: true });
      const rest = Object.assign({}, hs); delete rest.cmY; delete rest.cmFocus;
      history.replaceState(rest, '');
    }
    if (k && k.p === location.pathname && k.y > 0) {
      const put = () => { steady(); scrollTo({ top: k.y, behavior: 'instant' }); };
      put(); addEventListener('load', () => { if (Math.abs(scrollY - k.y) > 2) put(); }, { once: true });
    }
  } catch (e) {}
  // Paused in the address, the pause goes along to the next page of the site: a link followed from here carries it.
  // So does night or day, when that too could only be kept in the address (?theme=, below).
  const inUrl = () => { const q = new URLSearchParams(location.search), k = []; if (q.get('motion') === 'off') k.push(['motion', 'off']); if (/^(dark|light)$/.test(q.get('theme') || '')) k.push(['theme', q.get('theme')]); return k; };
  const carry = (e) => {
    const keep = inUrl(); if (!keep.length) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.origin !== location.origin || a.hasAttribute('download')) return;
    const u = new URL(a.href);
    if (keep.some(([k, v]) => u.searchParams.get(k) !== v)) { keep.forEach(([k, v]) => u.searchParams.set(k, v)); a.href = u.href; }
  };
  document.addEventListener('click', carry, true); document.addEventListener('auxclick', carry, true);

  // Day and night, remembered per visitor. The switch is "Night mode", pressed while the page is at night, whether the
  // visitor chose it or the system did. Pages listen for 'cm-theme' to recolor drawings.
  const themeBtn = document.getElementById('themeBtn');
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const night = () => (root.dataset.theme ? root.dataset.theme === 'dark' : scheme.matches);
  const pressed = () => { if (themeBtn) themeBtn.setAttribute('aria-pressed', String(night())); };
  const changed = () => { tone(); chrome(onInk); document.dispatchEvent(new CustomEvent('cm-theme')); };
  pressed();
  // Where the browser keeps no site data, the choice rides in the address (?theme=, read by each page's head script),
  // so a reload, the motion switch's reload included, and the next page keep it.
  // The turn uncovers the new theme from the header down over the old one held still (site.css, html.theming), the
  // drawings recoloured inside it, and never the page-to-page fade; with motion reduced or paused it is instant.
  const flip = () => {
    root.dataset.theme = night() ? 'light' : 'dark';
    root.classList.add('turned');
    pressed();
    let kept = false;
    try { localStorage.setItem('cm-theme', root.dataset.theme); kept = true; } catch (e) {}
    try {
      const u = new URL(location.href);
      if (kept) u.searchParams.delete('theme'); else u.searchParams.set('theme', root.dataset.theme);
      if (u.href !== location.href) history.replaceState(history.state, '', u.href);
    } catch (e) {}
    changed();
  };
  let turns = 0;
  if (themeBtn) themeBtn.addEventListener('click', () => {
    // (a second press while the first turn runs cuts it short; only the last turn clears the marks)
    const me = ++turns, done = () => { if (me === turns) root.classList.remove('theming', 'turned'); };
    if (stillPage || matchMedia('(prefers-reduced-motion: reduce)').matches) { flip(); done(); return; }
    root.classList.add('theming');
    let vt = null;
    try { if (document.startViewTransition) vt = document.startViewTransition(flip); } catch (e) { vt = null; }
    if (vt) vt.finished.then(done, done); else { flip(); setTimeout(done, 300); }
  });
  const follow = () => { pressed(); changed(); };
  // (an engine whose media queries take only the older addListener)
  if (scheme.addEventListener) scheme.addEventListener('change', follow); else scheme.addListener(follow);

  // Reading progress on journal notes, where the browser cannot draw it with CSS alone.
  const bar = document.querySelector('.progress i');
  if (bar && !CSS.supports('animation-timeline: scroll()')) {
    const set = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; };
    addEventListener('scroll', set, { passive: true }); set();
  }
  // Read to the end, the line steps aside: once the footer reaches the header it fades, so on a screen too short for the
  // whole footer it never rules across the name as the page comes to rest under the header.
  const foot = document.querySelector('body > footer');
  if (bar && foot) {
    const line = bar.parentElement, end = () => line.classList.toggle('end', foot.getBoundingClientRect().top < line.getBoundingClientRect().bottom);
    addEventListener('scroll', end, { passive: true }); addEventListener('resize', end); end();
  }

  // On a wide screen a reading page (a market, a journal note, the privacy page) keeps its sections in the left margin:
  // a short list that stays in view, the section being read marked (site.css, .toc, shown from 1320px). It is built
  // from the page's own headings, so a page with fewer than three has none.
  const page = document.querySelector('main.page:not(.wide) > .wrap'), heads = page ? [...page.querySelectorAll('h2')] : [];
  if (heads.length >= 3) {
    const lang = (root.lang || 'en').slice(0, 2), slug = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const toc = document.createElement('nav'), box = document.createElement('div'), list = document.createElement('ol'), links = new Map();
    toc.className = 'toc';
    toc.setAttribute('aria-label', { es: 'En esta página', pt: 'Nesta página' }[lang] || 'On this page');
    const k = document.createElement('p');
    k.className = 'toc-k'; k.setAttribute('aria-hidden', 'true'); k.textContent = toc.getAttribute('aria-label');
    box.appendChild(k);
    heads.forEach((h) => {
      if (!h.id) { let id = slug(h.textContent), n = 2; while (document.getElementById(id)) id = slug(h.textContent) + '-' + n++; h.id = id; }
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + h.id; a.textContent = h.textContent.replace(/\s+/g, ' ').trim();
      li.appendChild(a); list.appendChild(li); links.set(h, a);
    });
    box.appendChild(list); toc.appendChild(box);
    // In the page's order it follows the opening (crumbs, title, standfirst, date line), so Tab reaches those first;
    // where it shows, it is hung in the margin by position, so its place in the order doesn't move it.
    const head = [...page.querySelectorAll(':scope > h1, :scope > .standfirst, :scope > .meta')]
      .filter((e) => e.compareDocumentPosition(heads[0]) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    if (head) head.after(toc); else page.prepend(toc);
    // it starts level with the first section, below the page's opening film
    const place = () => toc.style.setProperty('--toc-top', Math.round(heads[0].getBoundingClientRect().top - page.getBoundingClientRect().top) + 'px');
    place(); addEventListener('resize', place); addEventListener('load', place); if (document.fonts) document.fonts.ready.then(place);
    // the section being read: the last heading above the upper third of the screen
    const mark = () => {
      let at = heads[0];
      for (const h of heads) if (h.getBoundingClientRect().top < innerHeight / 3) at = h;
      links.forEach((a, h) => { if (h === at) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    };
    // At the page's end the list steps aside as the footer comes up beneath it, rather than ride up with the last section
    // and stand alone over the footer (site.css, .toc.end); a link in it that takes the focus brings it back.
    const close = () => toc.classList.toggle('end', !!foot && foot.getBoundingClientRect().top < box.getBoundingClientRect().bottom + 96);
    let queued = false;
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mark(); close(); }); } }, { passive: true });
    addEventListener('resize', close);
    mark(); close();
    // A page that closes on the date it was last updated (privacy, terms) carries that date in the right margin too, with
    // where to ask about it, held in view beside the text as the list of sections is on the left (reading.css, .rail);
    // it is set in the text's own column, just before that closing line, and hung out into the margin.
    const upd = page.querySelector('.prose > p.note:last-child'), on = upd && /^Last updated (.+?)\.?$/.exec(upd.textContent.trim());
    if (on) {
      const rail = document.createElement('aside'), box = document.createElement('div');
      rail.className = 'rail'; rail.setAttribute('aria-label', 'About this page');
      const row = (label, value) => { const k = document.createElement('p'), v = document.createElement('p'); k.className = 'toc-k'; k.textContent = label; v.className = 'rail-v'; v.append(value); box.append(k, v); };
      row('Last updated', on[1]);
      const ask = document.createElement('a');
      ask.className = 'ul'; ask.href = 'mailto:office@centamont.com'; ask.append('office@', document.createElement('wbr'), 'centamont.com');
      row('Questions', ask);
      rail.append(box); upd.before(rail);
    }
  }

  // The hundredth blow. The ruler's ticks strike one by one as the name band scrolls past, once its three lines have
  // risen, and the hundredth lands while the whole name is still on the screen (the ruler's top at 58% of it): the crack
  // breaks the ruler and runs down the band as a vein to the foot, and once the foot is in view the band splits there,
  // under the crack, and parts onto Contact in the shape of the mountain. With motion off, everything is shown struck and parted.
  const ruler = document.getElementById('ruler'), seam = document.getElementById('seam'), vein = document.getElementById('vein');
  const house = document.getElementById('house'), cut = document.getElementById('cut');
  if (ruler && seam && vein && house) {
    const ticks = [...ruler.querySelectorAll('line:not(.base)')];
    const hit = new Array(ticks.length).fill(false);
    let done = false, seamSeen = false, raf = 0, risen = 0;
    // The vein is drawn in the band's own pixels: down from under the hundredth tick's mark, past the end of the copy (which stops short
    // of it), to the apex of the opening, which stands under the tick unless the mountain's foot would run off the screen's
    // edge (on a phone it stands a little in, and the vein leans to meet it), then on down the opening to the foot.
    const [v1, v2, fl] = vein.querySelectorAll('path');
    const lay = () => {
      const h = house.getBoundingClientRect(), r = ruler.getBoundingClientRect(), sc = ruler.nextElementSibling.getBoundingClientRect(), c = house.querySelector('.cols').getBoundingClientRect(), s = seam.getBoundingClientRect();
      if (!h.width) return;
      const w = h.width, ht = h.height, tx = r.left - h.left + r.width * 0.98412, hb = s.height * 0.714;
      const sx = Math.max(hb + 8, Math.min(tx, w - hb - 8)), y0 = Math.max(r.bottom, sc.bottom + 4) - h.top, yc = Math.min(c.bottom - h.top + 12, s.top - h.top), ys = s.top - h.top;
      const jag = (x1, ya, x2, yb, step) => { const n = Math.max(2, Math.round((yb - ya) / step)); let d = ''; for (let i = 1; i <= n; i++) { const t = i / n, j = i < n ? (i % 2 ? 1.2 : -1) : 0; d += `L${(x1 + (x2 - x1) * t + j).toFixed(1)} ${(ya + (yb - ya) * t).toFixed(1)}`; } return d; };
      vein.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${ht.toFixed(1)}`);
      v1.setAttribute('d', `M${tx.toFixed(1)} ${y0.toFixed(1)}${jag(tx, y0, tx, yc, 46)}${jag(tx, yc, sx, ys, 14)}`);
      v2.setAttribute('d', `M${sx.toFixed(1)} ${ys.toFixed(1)}${jag(sx, ys, sx, ht, 18)}`);
      fl.setAttribute('d', `M${(sx - hb).toFixed(1)} ${ht.toFixed(1)}L${sx.toFixed(1)} ${ys.toFixed(1)}L${(sx + hb).toFixed(1)} ${ht.toFixed(1)}`);
      house.style.setProperty('--sx', `${sx.toFixed(1)}px`);
    };
    lay();
    if (window.ResizeObserver) new ResizeObserver(lay).observe(house); else addEventListener('resize', lay);
    if (document.fonts) document.fonts.ready.then(lay);
    const split = () => { if (done && (seamSeen || stillPage) && !seam.classList.contains('crack')) { setTimeout(() => { seam.classList.add('crack'); setTimeout(() => { seam.classList.add('split'); ruler.classList.add('flash'); }, stillPage ? 0 : 500); }, stillPage ? 0 : 1100); } };
    const strike = () => {
      done = true; ticks.forEach((t) => t.classList.add('hit'));
      ruler.classList.add('struck'); house.classList.add('struck');
      removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll);
      split();
    };
    const frame = () => {
      raf = 0;
      // the ticks wait for the name's lines to finish rising (most of a second after they start)
      if (!cut.classList.contains('in')) return;
      if (!risen) risen = performance.now();
      if (performance.now() - risen < 800) { setTimeout(onScroll, 800 - (performance.now() - risen)); return; }
      const r = ruler.getBoundingClientRect(), vh = innerHeight;
      // the hundredth lands with the ruler's top at 58% of the viewport, or lower on a short screen, where the name's
      // first line would already be under the header: there it lands as that line reaches the header's foot, though never
      // so low that the ruler's scale and the lead line's first words are below the screen. The strike takes a third of
      // the viewport's height of scroll before it, or what is left of it below the screen's foot.
      const end = Math.max(vh * 0.58, Math.min(r.top - cut.getBoundingClientRect().top + 96, vh - 230)), start = Math.min(vh, end + vh * 0.34);
      const p = Math.max(0, Math.min(1, (start - r.top) / Math.max(1, start - end)));
      const n = Math.floor(p * 100);
      if (n >= 100) { strike(); return; }
      for (let i = 0; i < ticks.length; i++) { const on = i < n; if (on !== hit[i]) { hit[i] = on; ticks[i].classList.toggle('hit', on); } }
    };
    function onScroll() { if (!raf) raf = requestAnimationFrame(frame); }
    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { seamSeen = true; o.disconnect(); split(); } }), { threshold: 0.5 }).observe(seam);
    if (stillPage) strike();
    else { addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll(); new MutationObserver(onScroll).observe(cut, { attributes: true, attributeFilter: ['class'] }); }
  }

  // The advisors' table: with motion off, the seats are shown taken.
  if (stillPage) document.querySelectorAll('.table').forEach((t) => t.classList.add('in'));

  // The footer signature is engraved as it arrives, left to right: begun as soon as its line is a little way into the
  // window, and quick (1.2 s), so a reader who scrolls straight down finds it signed rather than half written.
  const sig = document.querySelector('footer .sig');
  if (sig && !stillPage && 'IntersectionObserver' in window) {
    sig.classList.add('eng');
    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { o.disconnect(); requestAnimationFrame(() => requestAnimationFrame(() => sig.classList.add('in'))); } }), { rootMargin: '0px 0px -8% 0px' }).observe(sig.parentNode); // the clipped signature has no visible area of its own to observe
  }

  // The short bronze rule over each section's intro draws itself as the intro comes 15% into the screen (site.css keys
  // it to the section's .in). With motion off it stands drawn.
  // (A rule or headline the reader can already see stays as it is: on a slow phone this script can run after the first
  // paint, and hiding something painted only to draw it again reads as a flicker.)
  const painted = performance.getEntriesByType && performance.getEntriesByType('paint').some((e) => e.name === 'first-contentful-paint');
  const seen = (el) => { if (!painted) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const ruled = [...document.querySelectorAll('main .head .intro')].filter((p) => p.closest('section'));
  const ruleIn = (p) => p.closest('section').classList.add('in');
  if (stillPage || !('IntersectionObserver' in window)) ruled.forEach(ruleIn);
  else {
    const hio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { ruleIn(e.target); hio.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' });
    ruled.forEach((p) => { if (seen(p)) ruleIn(p); else hio.observe(p); });
  }

  // Three headlines rise, word by word: the place (Markets), the close (Contact) and a reading page's title. The lede under
  // a heading never waits for it, here or anywhere: it stands from the start, and only a section intro's bronze rule draws.
  // Every other head stands still, so the drawings inking themselves stay the page's motion.
  // Words keep their spaces, so text reads and copies normally.
  if (!stillPage) {
    const split = (el) => {
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/([ \t\n\r]+)/).forEach((part) => {
              if (!part) return;
              if (/^[ \t\n\r]+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              const w = document.createElement('span'); w.className = 'w';
              const inner = document.createElement('i'); inner.textContent = part;
              w.appendChild(inner); frag.appendChild(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && !n.matches('svg, .w')) walk(n);
        });
      };
      walk(el); el.classList.add('tx-rise');
    };
    // (a headline the reader can already see stays as it is, as above)
    const heads = [...document.querySelectorAll('#markets h2, .contact h2.display, .page h1')].filter((el) => !seen(el));
    heads.forEach(split);
    // stagger by line rather than by word: words on the same line rise together. A heading is measured as it arrives
    // (all its words in one pass, then marked in a second), where the page is already laid out, not while it starts.
    const lines = (el) => { let top = null, line = -1; [...el.querySelectorAll('.w > i')].map((w) => { const t = w.parentNode.offsetTop; if (top === null || Math.abs(t - top) > 4) { top = t; line++; } return [w, line]; }).forEach(([w, n]) => w.style.setProperty('--i', n)); };
    const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { if (e.target.classList.contains('tx-rise')) lines(e.target); e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('.tx-rise').forEach((el) => rio.observe(el));
  }

  // The private door: once a third of it is in view, its arch inks itself and its leaves swing open into the lit room,
  // one gesture on the stylesheet's clock (practice.css, .doorway), so its promises are readable by the time half the door
  // is on screen. With motion off it stands drawn and open.
  const doors = document.querySelectorAll('.doorway');
  if (stillPage || !('IntersectionObserver' in window)) doors.forEach((d) => d.classList.add('in'));
  else if (doors.length) {
    const dio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && (e.intersectionRatio >= 0.33 || e.intersectionRect.height >= innerHeight * 0.33)) { e.target.classList.add('in'); dio.unobserve(e.target); } }), { threshold: [0, 0.1, 0.2, 0.25, 0.3, 0.34, 0.4, 0.5, 0.6, 0.8, 1] });
    doors.forEach((d) => dio.observe(d));
  }

  // The door carries across: leaving the home page for private-clients.html while the door is in view, its arch is handed
  // to the next page's door (practice.css, view-transition-name cm-door), and that page shows its door already open.
  const arch = document.querySelector('.door .arch');
  if (arch) addEventListener('pageswap', (e) => {
    const r = arch.getBoundingClientRect(), to = e.activation && e.activation.entry && e.activation.entry.url;
    const go = !!(e.viewTransition && to && /private-clients\.html/.test(to) && r.bottom > 64 && r.top < innerHeight);
    arch.style.viewTransitionName = go ? 'cm-door' : '';
    try { if (go) sessionStorage.setItem('cm-door', '1'); else sessionStorage.removeItem('cm-door'); } catch (err) {}
  });

  // Page to page, a fade through (site.css, ::view-transition): the old page fades out over the ground the reader lands on
  // (ink on private-clients.html and under the home page's hero, the sheet elsewhere), then the new page fades in over
  // its own grounds, so ivory and ink never mix into grey. Leaving, in daylight, the fade runs only from a screen that
  // stands mostly on that same ground and under a header of the same colour; what little of the other ground shows is
  // covered in the landing ground as the page is captured. Otherwise the new page simply appears. At night both grounds
  // are dark and the fade always runs.
  const inkSpans = () => {
    const sp = [];
    document.querySelectorAll('.hero, .band').forEach((g) => { const r = g.getBoundingClientRect(), a = Math.max(0, r.top), b = Math.min(innerHeight, r.bottom); if (b > a) sp.push([a, b]); });
    sp.sort((x, y) => x[0] - y[0]);
    return sp.reduce((m, q) => { const l = m[m.length - 1]; if (l && q[0] <= l[1]) l[1] = Math.max(l[1], q[1]); else m.push(q.slice()); return m; }, []);
  };
  addEventListener('pageswap', (e) => {
    const vt = e.viewTransition, to = vt && e.activation && e.activation.entry && e.activation.entry.url;
    if (!to || night()) return;
    let u; try { u = new URL(to); } catch (err) { return; }
    const home = /\/(index\.html)?$/.test(u.pathname) && !/\/journal\/(index\.html)?$/.test(u.pathname);
    const lands = (home || /private-clients\.html$/.test(u.pathname)) && (!u.hash || u.hash === '#top');
    const sp = inkSpans(), ink = sp.reduce((t, q) => t + q[1] - q[0], 0) / innerHeight;
    const over = !!(header && header.classList.contains('over'));
    if (lands ? !over || ink < 0.85 : over || ink > 0.15) { vt.skipTransition(); return; }
    const cover = (a, b) => { if (b - a < 1) return; const c = document.createElement('div'); c.className = 'vt-cover' + (lands ? ' ink' : ''); c.setAttribute('aria-hidden', 'true'); c.style.top = a + 'px'; c.style.height = b - a + 'px'; document.body.appendChild(c); };
    if (lands) { let y = 0; sp.forEach((q) => { cover(y, q[0]); y = q[1]; }); cover(y, innerHeight); } else sp.forEach((q) => cover(q[0], q[1]));
  });
  // (a page come back from the back-forward cache drops the covers it was captured with)
  addEventListener('pageshow', () => document.querySelectorAll('.vt-cover').forEach((c) => c.remove()));
  // Arriving, the new page's own grounds stand behind it as it fades in, ink where its ink is and the sheet elsewhere.
  const groundsNow = () => {
    let y = 0; const st = [];
    inkSpans().forEach((q) => { st.push('var(--bg) ' + y + 'px ' + q[0] + 'px', 'rgb(var(--hero-rgb)) ' + q[0] + 'px ' + q[1] + 'px'); y = q[1]; });
    st.push('var(--bg) ' + y + 'px 100%');
    return 'linear-gradient(' + st.join(', ') + ')';
  };
  const landing = () => root.style.setProperty('--vt-ground', groundsNow());
  addEventListener('pagereveal', (e) => { if (e.viewTransition) landing(); });
  try { if (root.matches(':active-view-transition')) landing(); } catch (err) {}

  // One way to every place on this page (the menu, the title block, Back to top, the hero's buttons, the mark). A place
  // near at hand is scrolled to. A far one is not flown to through every drawing in between, spending their one-time
  // arrivals in a blur: a veil of the page's own grounds comes up over it where it stands (180 ms), the page moves under
  // it, and the veil, now of the grounds where the reader lands, goes (260 ms), with the header held still above it
  // (site.css, .vt-veil). Ink and ivory are never laid over each other half seen, so nothing passes through grey, and the
  // turn waits for nothing: however busy the page, the veil is whole while the grounds change under it. Under the open
  // menu the page simply changes there, and the menu draws up off it. The places passed over keep their arrivals for
  // when the reader scrolls back. The focus lands on the place's heading, and the address takes its name. With motion
  // off, every place is reached at once.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || a.classList.contains('skip') || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.pathname !== location.pathname || a.search !== location.search) return;
    let t = null; try { t = a.hash.length > 1 && document.getElementById(decodeURIComponent(a.hash.slice(1))); } catch (err) {}
    if (!t) return;
    // (a place inside a closed row, a source under the folded list, opens it first, so there is somewhere to land)
    const fold = t.closest('details:not([open])'); if (fold && t !== fold) fold.open = true;
    e.preventDefault();
    const h = t.matches('h1, h2, h3') ? t : t.querySelector('h1, h2, h3') || t;
    const land = () => {
      if (!h.matches('a[href], button, input, select, textarea, summary, [tabindex]')) { h.setAttribute('tabindex', '-1'); h.classList.add('jt'); h.addEventListener('blur', () => { h.removeAttribute('tabindex'); h.classList.remove('jt'); }, { once: true }); }
      h.focus({ preventScroll: true });
    };
    const go = (behavior) => { steady(); t.scrollIntoView({ behavior, block: 'start' }); };
    // (the address first, so going back returns to where the reader was)
    if (location.hash !== a.hash) history.pushState(history.state, '', a.hash);
    const far = Math.abs(t.getBoundingClientRect().top - 64) > 1.5 * innerHeight, drawer = !!(nav && nav.classList.contains('open'));
    // (the menu closes after this, on its own click; the page behind it takes the focus once it is no longer inert)
    if (stillPage || !far) { go(stillPage ? 'instant' : 'smooth'); requestAnimationFrame(land); return; }
    // (the drawer keeps the colours it opened with while it draws up off the new place, and the bar takes its ground after)
    if (drawer) { nav.classList.add('jump'); go('instant'); setTimeout(() => { nav.classList.remove('jump'); ground(); }, 340); requestAnimationFrame(land); return; }
    document.querySelectorAll('.vt-veil').forEach((v) => v.remove());
    const v = document.createElement('div');
    v.className = 'vt-veil'; v.setAttribute('aria-hidden', 'true'); v.style.background = groundsNow();
    document.body.appendChild(v); void v.offsetWidth; v.classList.add('on');
    let turned = false;
    const turn = () => {
      if (turned) return; turned = true;
      go('instant'); ground(); v.style.background = groundsNow(); land();
      requestAnimationFrame(() => { v.classList.add('off'); setTimeout(() => v.remove(), 400); });
    };
    v.addEventListener('transitionend', turn, { once: true }); setTimeout(turn, 300);
  }, true);

  // A button fills from the left: a copy of its label in the fill's colours, hidden from screen readers, that site.css
  // uncovers over the label (whose own colour never changes). The copy's words are drawn from an attribute (site.css,
  // .btn .fx::before), not written into the page, so the page's text, and a link's words as a search engine reads them,
  // hold the label once; only its arrow is copied.
  document.querySelectorAll('.btn').forEach((b) => {
    if (b.querySelector(':scope > .fx')) return;
    const fx = document.createElement('span'); fx.className = 'fx'; fx.setAttribute('aria-hidden', 'true');
    let words = '';
    b.childNodes.forEach((n) => { if (n.nodeType === 3) words += n.textContent; else if (n.nodeType === 1 && !n.classList.contains('vh')) { if (n.matches('svg')) fx.appendChild(n.cloneNode(true)); else words += n.textContent; } });
    fx.dataset.label = words.replace(/\s+/g, ' ').trim();
    b.appendChild(fx);
  });
  // A ruled row that leads somewhere takes an arrow at its end, drawn in as the row answers (site.css, .ra).
  const NS = 'http://www.w3.org/2000/svg';
  document.querySelectorAll('.notes-list a, .ji a').forEach((a) => {
    const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('class', 'ra'); s.setAttribute('viewBox', '0 0 18 8'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    p.setAttribute('d', 'M0 4H17L13 .5L17 4L13 7.5'); p.setAttribute('pathLength', '1');
    s.appendChild(p); a.appendChild(s);
  });
  // (a touch screen shows a press only where the page listens for touches)
  document.addEventListener('touchstart', () => {}, { passive: true });
  // A touch answers at once and lets go. The browser's own :active waits to see whether the finger means to scroll (some
  // 150 ms) and then holds on after it lifts; here the control the finger lands on is marked .press in the same event, so
  // it answers in the next frame (site.css), and the mark goes as the finger lifts, slides off into a scroll, or the page
  // is left. A mouse keeps its hover and :active.
  const pressable = 'a[href], button, summary, label, [tabindex]:not([tabindex="-1"])';
  let held = null;
  const letGo = () => { if (held) { held.classList.remove('press'); held = null; } };
  document.addEventListener('pointerdown', (e) => {
    letGo();
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const el = e.target.closest && e.target.closest(pressable);
    if (el && !el.disabled) { held = el; el.classList.add('press'); }
  }, { capture: true, passive: true });
  ['pointerup', 'pointercancel', 'dragstart'].forEach((t) => document.addEventListener(t, letGo, { capture: true, passive: true }));
  addEventListener('pagehide', letGo); addEventListener('pageshow', letGo); addEventListener('blur', letGo);

  // A row of neighborhoods that scrolls sideways (a market page on a phone) takes the keyboard's focus, so its cards can be
  // scrolled from the keys; where the cards stand in a column and nothing scrolls, it is no stop at all. (On a wide
  // screen the captions hang into the margin, so the column is wider than its box without scrolling: overflow decides.)
  // A skyline or a map that pans on a phone (Miami, Manhattan) is the same kind of stop.
  const rows = document.querySelectorAll('.hoods, .mk-el-pan, .dm-pan');
  if (rows.length) {
    const stop = () => rows.forEach((r) => { if (getComputedStyle(r).overflowX !== 'visible' && r.scrollWidth > r.clientWidth + 1) r.tabIndex = 0; else r.removeAttribute('tabindex'); });
    let st = 0; stop(); addEventListener('resize', () => { cancelAnimationFrame(st); st = requestAnimationFrame(stop); }); addEventListener('load', stop, { once: true });
  }
  // a skyline, a map, a launch strip or a row of neighborhoods that pans knows when the reader has reached its right-hand
  // end (its fade and its hint then go)
  document.querySelectorAll('.mk-el-pan, .dm-pan, .lsq, .hoods').forEach((p) => {
    const end = () => p.classList.toggle('at-end', p.scrollLeft + p.clientWidth >= p.scrollWidth - 2);
    // a skyline that opens on its landmark (data-start: the landmark's place across the drawing, out of 1200) starts
    // with it in the middle of the screen, the city to either side for the swipe
    const sv_ = p.dataset.start && p.querySelector('svg');
    if (sv_ && p.scrollWidth > p.clientWidth + 1) p.scrollLeft = sv_.getBoundingClientRect().width * p.dataset.start / 1200 - p.clientWidth / 2;
    end(); p.addEventListener('scroll', end, { passive: true }); addEventListener('resize', end);
  });

  // A drawn story (developers.html, the six steps): one figure keeps a frame for each step, and shows the frame of the
  // step being read, the one crossing the middle of the screen (practice.css, .dv-story). Its steps are named by the
  // figure's data-story selector, in the same order as its frames.
  document.querySelectorAll('[data-story]').forEach((fig) => {
    const frames = fig.querySelectorAll('.dv-st-fr > li'), steps = document.querySelectorAll(fig.dataset.story);
    if (!('IntersectionObserver' in window) || frames.length !== steps.length) return;
    const show = (k) => frames.forEach((f, i) => f.classList.toggle('on', i === k));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) show([...steps].indexOf(e.target)); }), { rootMargin: '-45% 0px -50% 0px' });
    steps.forEach((s) => io.observe(s));
  });

  // Drawings that draw themselves once they arrive: each starts as its top clears the lowest tenth of the screen, so
  // by the time it stands in the middle of the screen it is finished, and a reader scrolling past never meets one half drawn.
  // A reader in a hurry is never kept waiting for one: where it arrives during a fast scroll (over about 2.4px a
  // millisecond, a flick rather than reading) or by a jump that lands it already half way up the screen (a link, a key,
  // a restored place), it is simply there, drawn, its transitions held for that one change (window.cmHurried tells the
  // page's own drawings the same).
  let sy = scrollY, sT = 0, sv = 0;
  addEventListener('scroll', () => { const t = performance.now(), dt = t - sT; if (dt > 0 && dt < 250) sv = 0.5 * sv + 0.5 * Math.abs(scrollY - sy) / dt; else sv = 0; sy = scrollY; sT = t; }, { passive: true });
  const hurried = window.cmHurried = (r) => (performance.now() - sT < 160 && sv > 2.4) || (scrollY > 40 && r.top < innerHeight * 0.45);
  const at = (el) => { el.classList.add('at-once', 'in'); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('at-once'))); };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { if (hurried(e.boundingClientRect)) at(e.target); else e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('[data-draw]').forEach((el) => io.observe(el));

  // The two skylines drawn tower by tower (Miami, New York) carry more than a page width can show: every floor, fin and
  // crown. A loupe brings it up. With a mouse it follows the pointer over the drawing; on a touch screen a finger held
  // still for a moment raises it above the finger, and it follows until the finger lifts (a quick swipe still pans).
  // The loupe holds a copy of the drawing, made the first time it is wanted, at two and a half times the size, its
  // lines drawn finer than a plain enlargement so the detail reads as drawing rather than as a blow-up. A line in the
  // caption says how, in the page's language.
  const loupes = document.querySelectorAll('.mk-el.hd');
  if (loupes.length) {
    const Z = 2.5, lang = (document.documentElement.lang || 'en').slice(0, 2);
    const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
    const words = {
      en: ['Hover to look closer', 'Hold to look closer'],
      es: ['Pasa el cursor para ver de cerca', 'Mantén pulsado para ver de cerca'],
      pt: ['Passe o cursor para ver de perto', 'Toque e segure para ver de perto'],
    }[lang] || ['Hover to look closer', 'Hold to look closer'];
    // (a screen that takes both a mouse and a finger learns from the hand in use: a touch turns the line to "hold", a mouse
    // back to "hover")
    const hints = [];
    addEventListener('pointerdown', (e) => { const t = words[e.pointerType === 'mouse' ? 0 : 1]; hints.forEach((h) => { h.textContent = t; }); }, { passive: true });
    loupes.forEach((svg) => {
      const fig = svg.closest('figure'); if (!fig) return;
      const cap = fig.querySelector('figcaption');
      if (cap) { const h = document.createElement('span'); h.className = 'loupe-hint'; h.setAttribute('aria-hidden', 'true'); h.textContent = words[fine ? 0 : 1]; cap.prepend(h); hints.push(h); }
      let lens = null, copy = null, on = false;
      const make = () => {
        if (lens) return;
        lens = document.createElement('div'); lens.className = 'loupe'; lens.setAttribute('aria-hidden', 'true');
        copy = svg.cloneNode(true);
        ['data-draw', 'role', 'aria-label'].forEach((a) => copy.removeAttribute(a));
        copy.classList.add('in'); copy.setAttribute('focusable', 'false');
        const fu = parseFloat(getComputedStyle(svg).getPropertyValue('--fu')) || 1.1;
        copy.style.setProperty('--fu', String(fu / 1.6));
        lens.appendChild(copy); fig.appendChild(lens);
      };
      // place the loupe: (x, y) the point looked at, in the page; lift raises the loupe above a finger
      const show = (x, y, lift) => {
        make();
        const r = svg.getBoundingClientRect(), f = fig.getBoundingClientRect();
        const px = x - r.left, py = y - r.top;
        if (px < 0 || py < 0 || px > r.width || py > r.height) { hide(); return; }
        const d = lens.offsetWidth || 240, R = d / 2;
        copy.style.width = r.width * Z + 'px'; copy.style.height = r.height * Z + 'px';
        copy.style.transform = 'translate(' + (R - px * Z) + 'px,' + (R - py * Z) + 'px)';
        lens.style.transform = 'translate(' + (x - f.left - R) + 'px,' + (y - f.top - R - lift) + 'px)';
        if (!on) { on = true; lens.classList.add('on'); }
      };
      const hide = () => { if (on) { on = false; lens.classList.remove('on'); } };
      svg.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') show(e.clientX, e.clientY, 0); });
      svg.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide(); });
      // touch: hold still for 350ms to raise the loupe; once it is up, the finger moves it instead of panning
      let hold = 0, sx = 0, sy = 0, up = false;
      svg.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0]; sx = t.clientX; sy = t.clientY; clearTimeout(hold);
        hold = setTimeout(() => { up = true; show(sx, sy, 110); }, 350);
      }, { passive: true });
      svg.addEventListener('touchmove', (e) => {
        const t = e.touches[0];
        if (up) { e.preventDefault(); show(t.clientX, t.clientY, 110); }
        else if (Math.abs(t.clientX - sx) + Math.abs(t.clientY - sy) > 10) clearTimeout(hold);
      }, { passive: false });
      const end = () => { clearTimeout(hold); if (up) { up = false; hide(); } };
      svg.addEventListener('touchend', end); svg.addEventListener('touchcancel', end);
      svg.addEventListener('contextmenu', (e) => { if (up) e.preventDefault(); });
    });
  }

  // Film loops: a few muted seconds of water and light. Each loads only as it comes into view, plays while it is on
  // screen and pauses once it leaves; the still beneath it shows until the first frame is ready. With motion reduced
  // or paused, the still stays. (The page names its files on the video, data-webm and data-mp4; the sources are made
  // here, as it arrives, so the markup carries no source without a file.) A phone takes the 960px cut, data-webm-sm and
  // data-mp4-sm, a quarter of the weight; a visitor saving data, or on a slow connection, keeps the still.
  const films = document.querySelectorAll('video.loop');
  const conn = navigator.connection, lean = !!conn && (conn.saveData || /(^|-)[23]g$/.test(conn.effectiveType || ''));
  const small = matchMedia('(max-width:820px)').matches;
  if (films.length && !stillPage && !lean) {
    const fo = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting: on }) => {
      if (on) {
        if (!v.dataset.ready) {
          v.dataset.ready = '1';
          [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(([k, type]) => { const src = (small && v.dataset[k + 'Sm']) || v.dataset[k]; if (!src) return; const s = document.createElement('source'); s.src = src; s.type = type; v.appendChild(s); });
          v.addEventListener('playing', () => v.classList.add('on'), { once: true });
          v.load();
        }
        v.play().catch(() => {});
      } else v.pause();
    }), { rootMargin: '120px 0px' });
    films.forEach((v) => { v.muted = true; fo.observe(v); });
  }

  // A page opened on a place inside a closed row (a source under the folded list, named in the address) opens that row
  // and lands there; so does a jump to one by the address alone.
  const unfold = () => {
    let t = null; try { t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (err) {}
    const d = t && t.closest('details:not([open])');
    if (d && t !== d) { d.open = true; t.scrollIntoView({ block: 'start' }); }
  };
  unfold(); addEventListener('hashchange', unfold);

  // On paper, everything is drawn and every answer is open, wherever the reader had scrolled to. Answers the reader
  // had closed close again afterwards.
  let opened = [];
  // Photographs still waiting to load (and the stills under the films) are fetched at once, so none prints as an empty frame.
  addEventListener('beforeprint', () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
    document.querySelectorAll('.tx-rise, [data-draw], .cut, .doorway, main section').forEach((el) => el.classList.add('in'));
    opened = [...document.querySelectorAll('.faq details:not([open]), .cv-method:not([open]), .mk-fold:not([open])')];
    opened.forEach((d) => { d.open = true; });
  });
  addEventListener('afterprint', () => { opened.forEach((d) => { d.open = false; }); opened = []; });
});
