// @ts-check
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';

// Every section of the one-page centamont.com and a phrase from its heading.
const sections = [
  ['services', 'One firm, from the first sketch to the last closing'],
  ['developers', 'Your building, sold as if it were the only one we have'],
  ['weekly', 'One building, measured every week'],
  ['clients', 'Residences chosen for one buyer, some before they reach the market'],
  ['markets', 'South Florida and New York first'],
  ['house', 'Centum, a hundred'],
  ['contact', 'Write to the partners'],
];

// Text that a box with its overflow hidden cuts part of the way through: a label clipped at a drawing's edge, a word cut
// off at the side of a frame. Text wholly outside its box is a crop made on purpose (a map label beyond the part of the
// map shown) and passes; a cut of two pixels across, or a quarter of the line's height, does not.
const clippedText = (page) => page.evaluate(() => {
  const cut = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? 1 : 2) });
  const range = document.createRange();
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (el.closest('script, style, noscript, template, [hidden], [aria-hidden="true"]')) continue;
    if (getComputedStyle(el).visibility !== 'visible') continue;
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((q) => q.width > 0.5);
    for (let a = el; rects.length && a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      const hx = /hidden|clip/.test(s.overflowX), hy = /hidden|clip/.test(s.overflowY);
      if (!hx && !hy) { if (/auto|scroll/.test(s.overflowX + s.overflowY)) break; continue; }
      const b = a.getBoundingClientRect();
      if (b.width < 3 || b.height < 3) break; // a label hidden for screen readers only
      const L = b.left + parseFloat(s.borderLeftWidth), R = b.right - parseFloat(s.borderRightWidth);
      const T = b.top + parseFloat(s.borderTopWidth), B = b.bottom - parseFloat(s.borderBottomWidth);
      for (const q of rects) {
        if (q.right <= L || q.left >= R || q.bottom <= T || q.top >= B) continue;
        const x = hx ? Math.max(L - q.left, q.right - R, 0) : 0, y = hy ? Math.max(T - q.top, q.bottom - B, 0) : 0;
        if (x >= 2 || y >= q.height / 4) { cut.push(`"${n.textContent.trim().slice(0, 40)}" in ${a.tagName.toLowerCase()}.${a.getAttribute('class')}`); break; }
      }
      break;
    }
  }
  return cut;
});

// Skip the one-time intro so every test starts on the page itself. And no test ever sends a real letter: the letter's
// form service (tools/firm.json) is refused here unless a test answers for it itself.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('cm-intro', '1'));
  await page.route('https://formspree.io/**', (r) => r.abort('blockedbyclient'));
});

// The letter as it is where no form service is named (tools/firm.json, contact.form): no reply address under the
// signature, and the letter opens in the writer's own email.
const noForm = (page) => page.evaluate(() => {
  const f = document.getElementById('letter'); delete f.dataset.send;
  const e = f.querySelector('input[name="email"]');
  if (e) { const b = e.closest('.blank'); if (b.previousElementSibling && b.previousElementSibling.tagName === 'BR') b.previousElementSibling.remove(); b.remove(); }
  f.querySelector('button[type="submit"]').dataset.to = 'mail';
});

test('home renders cleanly', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await expect(page.locator('h1')).toContainText('The finest new buildings');
  await expect(page.locator('h1')).toHaveCount(1);
  for (const [id, heading] of sections) {
    await expect(page.locator(`#${id} h2`).first()).toContainText(heading);
  }

  // Every section introduction is on screen, not hidden by a stray style.
  for (const p of await page.locator('.head p.intro').all()) await expect(p).toBeVisible();

  // No sideways scrolling at any width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // No leftover placeholders reach the public site.
  await expect(page.locator('body')).not.toContainText(/\[[A-Z][^\]]*\]/);

  // No hidden characters (zero-width, bidi, tag or private-use) in the copy.
  const hidden = await page.evaluate(() => (document.body.innerText.match(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\uE000-\uF8FF]|\uDB40[\uDC00-\uDC7F]/g) || []).length);
  expect(hidden).toBe(0);

  // Link previews have a title, description and image.
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og\.jpg(\?v=\d+)?$/);

  // The drawing says it is an illustration.
  await expect(page.locator('.elev figcaption')).toContainText('Illustration, not a real project');

  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('first-view.png') });
  await page.screenshot({ path: info.outputPath('home.png'), fullPage: true });
});

test('old page links land on their section', async ({ page }) => {
  for (const [id, heading] of sections) {
    await page.goto("about:blank");
    await page.goto(`/#${id}`);
    // The section's top lands at the top of the screen.
    await expect.poll(() => page.evaluate((s) => Math.round(document.getElementById(s).getBoundingClientRect().top), id)).toBeLessThan(120);
    await expect(page.locator(`#${id}`)).toBeInViewport();
    await expect(page.locator(`#${id} h2`).first()).toContainText(heading);
  }
});

test('menu reaches every section', async ({ page, isMobile }) => {
  await page.goto('/');
  for (const [id] of sections) {
    if (!(await page.locator(`nav.main a[href="#${id}"]`).count())) continue;
    // (on a wide screen the bar carries five sections; the other two are the drawer's and the footer's)
    if (!isMobile && !(await page.locator(`nav.main a[href="#${id}"]`).isVisible())) continue;
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
    await page.locator(`nav.main a[href="#${id}"]`).click();
    await expect(page.locator(`#${id} h2`).first()).toBeInViewport();
  }
});

// A far jump never flies the page through its drawings: it lands at once, the address takes the section, the focus goes
// to the section's heading, and the story's drawing shows the stage of where the reader now is.
test('a far jump lands on its heading with the story in step', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  await page.locator('nav.main a[href="#contact"]').click();
  await expect(page.locator('#contact h2.display')).toBeFocused();
  await expect(page.locator('#contact h2.display')).toBeInViewport();
  expect(new URL(page.url()).hash).toBe('#contact');
  if (isMobile) await expect(page.locator('nav.main')).toBeHidden();
  // (the header's Developers and the first practice's link lead to the developer page; on the home page the hero's own
  // button leads to the story, and it is pressed where it stands, far above, so the jump is a far one)
  await page.locator('#top .row a[href="#developers"]').dispatchEvent('click');
  await expect(page.locator('#developers h2')).toBeFocused();
  await expect(page.locator('#stageName')).toHaveText('First sketch');
  await page.locator('a.totop').click();
  await expect(page.locator('.hero h1')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  expect(new URL(page.url()).hash).toBe('#top');
});

// A jump lands a place's top at the header's foot, and the header takes that place's ground: the private door's ink, and
// the sheet for the places after the door and the name.
test('the header lands on the ground of the place it lands on', async ({ page, isMobile }) => {
  await page.goto('/');
  // (the private door from the hero's button, the close from the header's Contact)
  for (const [id, ink, from] of [['clients', true, '.hero a[href="#clients"]'], ['contact', false, 'nav.main a[href="#contact"]']]) {
    if (isMobile && from.startsWith('nav')) await page.getByRole('button', { name: 'Menu' }).click();
    await page.locator(from).click();
    await expect.poll(() => page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), id)).toBe(64);
    if (ink) await expect(page.locator('header.site')).toHaveClass(/\bover\b/);
    else await expect(page.locator('header.site')).not.toHaveClass(/\bover\b/);
  }
});

// Headlines rise only at the place and the close (the hero's own headline rises with the curtain); every other head stands.
test('only two section headlines rise on the home page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.tx-rise')).toHaveCount(2);
  await expect(page.locator('#markets h2')).toHaveClass(/tx-rise/);
  await expect(page.locator('#contact h2.display')).toHaveClass(/tx-rise/);
});

test('the building rises as the story scrolls', async ({ page }, info) => {
  await page.goto('/');
  const built = async () => +(await page.locator('#tower').getAttribute('data-built'));
  const sold = async () => +(await page.locator('#tower').getAttribute('data-sold'));
  expect(await built()).toBe(0);

  const steps = page.locator('#steps .step');
  await steps.nth(3).scrollIntoViewIfNeeded();
  // (puts the reading line, mid-window on a desktop and 63% down a phone, f of the way through Ground broken)
  const through = (f) => page.evaluate((f) => {
    const s = document.querySelectorAll('#steps .step')[3];
    window.scrollTo(0, s.getBoundingClientRect().top + scrollY + s.offsetHeight * f - innerHeight * (innerWidth <= 820 ? 0.63 : 0.5));
  }, f);
  await through(0.06);
  // Ground broken: the lender's 50% threshold is met (32 of 62 residences under contract), then ground breaks (the podium framed)
  await expect.poll(built).toBe(3);
  await expect.poll(sold).toBe(32);
  // and the gauge reads what the drawing shows once it settles
  await expect.poll(() => page.locator('#gS').textContent()).toBe('32');
  await expect.poll(() => page.locator('#gB').textContent()).toBe('03');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: info.outputPath('rising.png') });
  // reading on, the frame climbs with the reader: part way through the step it stands part way up
  await through(0.5);
  await expect.poll(built).toBeGreaterThan(8);
  expect(await built()).toBeLessThan(30);
  // and at the step's foot it stands as Topped off has it, so nothing jumps there
  await through(0.995);
  await expect.poll(built).toBe(34);
  await expect.poll(sold).toBe(46);
  // reading back up takes it down again
  await through(0.06);
  await expect.poll(built).toBe(3);

  await page.evaluate(() => {
    const s = document.querySelectorAll('#steps .step')[5];
    window.scrollTo(0, s.getBoundingClientRect().top + scrollY + s.offsetHeight / 2 - innerHeight / 2);
  });
  // every residence sold, the penthouses with them; the podium and crown levels are never for sale
  await expect.poll(sold).toBe(62);
  await expect.poll(() => page.locator('#gS').textContent()).toBe('62');
});

// The instrument: reading down the pinned section moves its week from launch to week 48, and the plan, the count and
// the curve move with it, all from tools/building.py's one building (30 of 62 under contract and 2 reserved at week 48).
for (const [path, unit] of [['/', 'weeks since launch'], ['/es/', 'semanas desde el lanzamiento'], ['/pt/', 'semanas desde o lançamento']]) {
  test(`the instrument follows the reader from launch to week 48 (${path})`, async ({ page }, info) => {
    await page.goto(path);
    await expect(page.locator('.ins-wk span')).toHaveText(unit);
    const at = (f) => page.evaluate((f) => {
      document.documentElement.style.scrollBehavior = 'auto';
      const s = document.getElementById('weekly');
      scrollTo(0, s.getBoundingClientRect().top + scrollY + (s.offsetHeight - innerHeight) * f);
    }, f);
    const cells = (c) => page.locator(`.ins-stack .rp-c.${c}`).count();
    await at(0);
    await expect(page.locator('#insWk')).toHaveText('0');
    await expect(page.locator('#insN')).toHaveText('0');
    expect(await cells('sold')).toBe(0);
    // launch: release one (the middle floors, 18 residences) open, release two waiting, release three held
    expect(await cells('open')).toBe(18);
    await at(1);
    await expect(page.locator('#insWk')).toHaveText('48');
    await expect(page.locator('#insN')).toHaveText('30');
    expect(await cells('sold')).toBe(30);
    expect(await cells('res')).toBe(2);
    expect(await cells('later')).toBe(16);
    await expect(page.locator('#insPh li.on')).toHaveCount(1);
    await expect(page.locator('#insPh li').last()).toHaveClass(/\bon\b/);
    // the curve is drawn to its box, with the threshold, the plan and the contracts signed, and the forecast to week 51
    await expect(page.locator('#insCurve svg .rp-act')).toHaveCount(1);
    await expect(page.locator('#insCurve svg .rp-plan')).toHaveCount(1);
    await expect(page.locator('#insCurve svg .rp-lim')).toHaveCount(1);
    await expect(page.locator('#insCurve svg .rp-proj')).toHaveCount(1);
    await expect(page.locator('#insCurve')).toHaveAttribute('aria-label', /.+/);
    if (path === '/') await page.screenshot({ path: info.outputPath('instrument.png') });
    // reading back up takes the week back with it
    await at(0.3);
    await expect.poll(async () => +(await page.locator('#insWk').textContent())).toBeLessThan(48);
  });
}

for (const [path, heading] of [
  ['/journal/buying-pre-construction-florida.html', /Buying pre.construction in Florida/],
  ['/journal/buying-pre-construction-new-york.html', /Buying pre.construction in New York/],
  ['/journal/buying-pre-construction-texas.html', /Buying pre.construction in Texas/],
  ['/journal/buying-new-construction-california.html', /Buying new construction in California/],
  ['/new-york.html', 'New York City'],
  ['/hamptons.html', 'The Hamptons'],
  ['/es/hamptons.html', 'Los Hamptons'],
  ['/pt/hamptons.html', 'Os Hamptons'],
  ['/es/los-angeles.html', 'Los Angeles'],
  ['/pt/san-francisco.html', 'San Francisco'],
  ['/es/orange-county.html', 'Orange County'],
  ['/pt/dallas.html', 'Dallas'],
  ['/es/houston.html', 'Houston'],
  ['/pt/austin.html', 'Austin'],
  ['/es/tampa.html', 'Tampa'],
  ['/pt/naples.html', 'Naples'],
  ['/privacy.html', 'Privacy'],
  ['/terms.html', 'Terms of use'],
  ['/404.html', 'This page was never built'],
]) {
  test(`${path} renders cleanly`, async ({ page }, info) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(path);
    await expect(page.locator('h1')).toContainText(heading);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('page.png'), fullPage: true });
  });
}

// The home carries one line to the journal, under the markets it names; the notes themselves are read on their own page.
test('the home leads to the journal', async ({ page }) => {
  await page.goto('/#markets');
  await page.getByRole('link', { name: 'Notes on new development' }).click();
  await expect(page.locator('h1')).toContainText(/Notes on new development/);
  await page.getByRole('link', { name: /Buying pre-construction in Florida/ }).first().click();
  await expect(page.locator('h1')).toContainText(/Buying pre.construction in Florida/);
});

test('Escape closes the phone menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('nav.main')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('nav.main')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
});

test('the open phone menu says close in the page language', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  for (const [path, open, shut] of [['/', 'Menu', 'Close'], ['/es/', 'Menú', 'Cerrar'], ['/pt/', 'Menu', 'Fechar']]) {
    await page.goto(path);
    const btn = page.locator('#menuBtn');
    await expect(btn).toHaveText(open);
    await btn.click();
    await expect(btn).toHaveText(shut);
    await btn.click();
    await expect(btn).toHaveText(open);
  }
});

// The drawer lists the markets open now and the page of every market; the planned and later ones wait on that page, so
// the drawer stays a short walk with the keyboard. The bar's list keeps all of them.
test('the phone menu keeps to the open markets and the page of every market', async ({ page, isMobile }) => {
  for (const [path, all] of [['/developers.html', 'markets.html'],['/es/', '/es/mercados.html'], ['/pt/', '/pt/mercados.html']]) {
    await page.goto(path);
    if (isMobile) {
      await page.locator('#menuBtn').click();
      await expect(page.locator('nav.main')).toBeVisible();
      await expect(page.locator('nav.main .mk-plan a, nav.main .mk-later a')).toHaveCount(8);
      for (const a of await page.locator('nav.main .mk-plan a, nav.main .mk-later a').all()) await expect(a).toBeHidden();
      await expect(page.locator(`nav.main a.mk-all[href$="${all}"]`)).toBeVisible();
      expect(await page.locator('nav.main a:visible').count()).toBeLessThanOrEqual(11);
    } else {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.locator('.mk-btn').click();
      for (const a of await page.locator('nav.main .mk-plan a, nav.main .mk-later a').all()) await expect(a).toBeVisible();
      // Home and End reach the first and the last market of the list
      await page.locator('.mk-panel a').first().focus();
      await page.keyboard.press('End');
      await expect(page.locator('.mk-panel a').last()).toBeFocused();
      await page.keyboard.press('Home');
      await expect(page.locator('.mk-panel a').first()).toBeFocused();
    }
  }
});

// The list of sections in the margin is reached after the page's crumbs and title, in the order they are read.
test('the list of sections follows the crumbs and the title in the tab order', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the list shows from 1320px');
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/new-york.html', '/es/sur-de-florida.html', '/journal/working-with-outside-brokers.html', '/privacy.html']) {
    await page.goto(path);
    await expect(page.locator('.toc')).toBeVisible();
    const after = await page.evaluate(() => { const t = document.querySelector('.toc'); return ['.crumbs', 'main h1'].map((s) => !!(document.querySelector(s).compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    expect(after, path).toEqual([true, true]);
  }
});

test('first visit plays the intro, then reveals the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the intro plays only on wide screens');
  await page.addInitScript(() => sessionStorage.removeItem('cm-intro'));
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/intro-on/);
  await expect(page.locator('html')).not.toHaveClass(/intro-on/, { timeout: 5000 });
  await expect(page.locator('#heroModel')).toHaveAttribute('data-built', '34');
});

// The hero's tower is rendered in WebGL2 (tower3d.js) under one of its photographed stills where a real GPU can afford it
// (tools/plates.mjs asks for one still by name); the test browser's GPU is emulated in software, which the renderer
// declines, so the test asks for it outright. It takes over from the drawing without an error, and the drawing alone
// stands where it is not asked for. (In a window narrower than the desktop hero, so the render stays in view.)
test('hero tower renders in 3D under a still when asked, and is drawn otherwise', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one engine is enough');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.addInitScript(() => { window.__cmForce3D = true; window.__cmStill = 'day'; });
  await page.goto('/');
  await expect(page.locator('#heroModel')).toHaveAttribute('data-render', '3d', { timeout: 20000 });
  // once it has faded in, the sky stands behind it as the canvas's background, or is laid on the canvas under the
  // photograph if that has taken over already (without the intro the tower stands finished at once, so it soon does)
  await expect.poll(() => page.locator('#heroModel').evaluate((c) => (c.dataset.still ? 'still' : c.style.backgroundImage)), { timeout: 10000 }).toMatch(/linear-gradient|still/);
  expect(errors).toEqual([]);
  const plain = await page.context().newPage();
  await plain.setViewportSize({ width: 1100, height: 720 });
  await plain.goto('/');
  await expect(plain.locator('#heroModel')).toHaveAttribute('data-built', '34');
  await plain.waitForTimeout(3000);
  await expect(plain.locator('#heroModel')).not.toHaveAttribute('data-render', '3d');
  expect(await plain.locator('#heroModel').evaluate((c) => c.style.backgroundImage)).toBe('');
  await plain.close();
});

// Once built, the finished tower is a photograph of this hour (hero/night-*.webp after dark, the golden hour's
// hero/gold-*.webp through the day),
// fetched once the page has loaded (at once where there is no intro), on a phone as on a desktop: one file, whichever the
// screen. The developer story below stays drawn, with no photograph. Beside it on a desktop the still's own light runs
// under the copy (the air); a phone has none. No count of sales stands over it: the tower is not a real project.
test('the hero shows this hour\'s photograph of the tower: night after dark, gold by day', async ({ page }, info) => {
  const wide = info.project.name === 'desktop';
  const asked = [];
  page.on('request', (r) => /\/hero\/[a-z0-9-]+\.webp$/.test(r.url()) && asked.push(r.url()));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-10-24T05:41:00Z') });
  await page.goto('/');
  const hero = page.locator('#heroModel');
  await expect(hero).toHaveAttribute('data-built', '34');
  await expect(hero).toHaveAttribute('data-still', 'night', { timeout: 20000 });
  if (wide) {
    await expect(page.locator('#top')).toHaveClass(/\baired\b/);
    await expect(page.locator('.hero-air')).toBeVisible();
  } else {
    // a phone shows the photograph whole above the copy: no air
    await expect(page.locator('#top')).not.toHaveClass(/\baired\b/);
  }
  await page.evaluate(() => { const s = document.querySelector('#steps .step:last-child'); scrollTo(0, s.getBoundingClientRect().top + scrollY - innerHeight * 0.3); });
  await page.waitForTimeout(1500);
  await expect(page.locator('.rise .elev img')).toHaveCount(0);
  expect(asked).toHaveLength(1);
  const day = await page.context().newPage();
  const dayAsked = [];
  day.on('request', (r) => /\/hero\/[a-z0-9-]+\.webp$/.test(r.url()) && dayAsked.push(r.url()));
  await day.emulateMedia({ reducedMotion: 'reduce' });
  await day.clock.install({ time: new Date('2026-10-24T17:00:00Z') });
  await day.goto('/');
  await expect(day.locator('#heroModel')).toHaveAttribute('data-built', '34');
  await expect(day.locator('#heroModel')).toHaveAttribute('data-still', 'gold', { timeout: 20000 });
  if (wide) await expect(day.locator('#top')).toHaveClass(/\baired\b/);
  expect(dayAsked).toHaveLength(1);
  expect(dayAsked[0]).toMatch(/\/hero\/gold-[12]x\.webp$/);
  await day.close();
});

// The photograph stands full bleed: on a phone it runs the screen's width under the caption line, the crown below the
// caption and the copy under the podium (the plate's old square cut once came out empty there), and on a desktop no
// loupe opens over it (it has no structure behind its glass to show).
test('the hero photograph fills the phone\'s width and takes no loupe', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'each window size is opened here');
  for (const [width, height] of [[390, 844], [390, 664], [768, 1024], [1363, 628]]) {
    const phone = width <= 820;
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce', baseURL: info.project.use.baseURL });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-10-24T17:00:00Z') });
    await page.goto('/');
    const hero = page.locator('#heroModel');
    await expect(hero).toHaveAttribute('data-still', 'gold', { timeout: 20000 });
    const m = await page.evaluate(() => {
      const c = document.getElementById('heroModel'), v = (k) => parseFloat(c.style.getPropertyValue(k)), h = document.getElementById('top');
      return { plated: h.classList.contains('plated'), clip: c.style.clipPath, m1: v('--m1'), m2: v('--m2'), w: c.clientWidth, foot: parseFloat(h.style.getPropertyValue('--plate-foot')), note: document.querySelector('.hero .coords').getBoundingClientRect().bottom, h1: document.querySelector('.hero h1').getBoundingClientRect().top };
    });
    expect(m.plated, `${width}x${height}`).toBe(true);
    expect(m.clip, `${width}x${height}`).toBe('');
    expect(m.m2 - m.m1, `${width}x${height}: the photograph's open band`).toBeGreaterThan(phone ? 180 : 300);
    if (phone) {
      expect(m.foot, `${width}x${height}: the podium under the caption`).toBeGreaterThan(m.note + 150);
      expect(m.h1, `${width}x${height}: the headline under the podium`).toBeGreaterThanOrEqual(m.foot - 25);
    } else {
      await page.mouse.move(width * 0.75, height * 0.3);
      await expect(page.locator('.hero')).not.toHaveClass(/loupe/);
    }
    await ctx.close();
  }
});

// The motion switch is a setting, not a section: on a wide screen it stands in the footer's legal line, written out,
// and the header keeps only the sections, the languages and night mode.
test('the motion switch stands in the footer on a wide screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'phones keep it in the menu');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/pt/');
  await expect(page.locator('.key-sold')).toHaveCount(0);
  await expect(page.locator('header #motionBtn')).toHaveCount(0);
  await expect(page.locator('footer .legal #motionBtn')).toHaveAttribute('aria-label', 'Pausar animação');
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect(page.locator('header #motionBtn')).toHaveCount(1);
});

test('day and night toggle remembers the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Night mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('every internal link lands on a real page and section', async ({ page, request }) => {
  const pages = ['/', '/journal/', '/journal/buying-pre-construction-florida.html', '/report.html', '/private-clients.html', '/privacy.html', '/404.html'];
  for (const path of pages) {
    await page.goto(path);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.href).filter((h) => h.startsWith(location.origin)));
    for (const href of new Set(hrefs)) {
      const url = new URL(href);
      expect((await request.get(url.pathname)).status(), `${path} -> ${href}`).toBe(200);
      if (url.hash.length > 1) {
        const ids = await (await request.get(url.pathname)).text();
        expect(ids, `${path} -> ${href}`).toContain(`id="${url.hash.slice(1)}"`);
      }
    }
  }
});

test('fonts are served from the site', async ({ page }) => {
  const outside = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) outside.push(r.url()); });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('300 40px "Cormorant Garamond"'))).toBe(true);
  expect(outside).toEqual([]);
});

test('a click skips the intro', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the intro plays only on wide screens');
  await page.addInitScript(() => sessionStorage.removeItem('cm-intro'));
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/intro-on/);
  await page.mouse.click(10, 10);
  await expect(page.locator('html')).not.toHaveClass(/intro-on/, { timeout: 1500 });
});

// A phone, or a link that lands mid-page, opens straight onto the page.
test('the intro waits for no one on a phone or a deep link', async ({ page }, info) => {
  await page.addInitScript(() => sessionStorage.removeItem('cm-intro'));
  await page.goto(info.project.name === 'desktop' ? '/#markets' : '/');
  await expect(page.locator('html')).not.toHaveClass(/intro-on/);
  await expect(page.locator('#heroModel')).toHaveAttribute('data-built', '34');
});

// Both buttons stand above the fold of the first screen, in every language (the Spanish and Portuguese lines run longer),
// on phones and desktops alike, once the headline and its row have risen into place.
test('the hero buttons stand above the fold', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'each window size is opened here, so one project covers them all');
  test.setTimeout(120000);
  for (const [width, height] of [[390, 844], [412, 915], [1024, 768], [1180, 820], [1280, 720], [1440, 900]]) {
    const phone = width <= 820;
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, baseURL: info.project.use.baseURL });
    await ctx.addInitScript(() => sessionStorage.setItem('cm-intro', '1'));
    const page = await ctx.newPage();
    for (const path of ['/', '/es/', '/pt/']) {
      await page.goto(path);
      await expect(page.locator('#heroModel')).toHaveAttribute('data-built', '34');
      const row = page.locator('.hero .row');
      await row.evaluate((r) => Promise.all([r, ...r.parentElement.querySelectorAll('h1 .ln > span, .lede')].flatMap((e) => e.getAnimations()).map((a) => a.finished)));
      const bottom = await row.evaluate((r) => Math.max(...[...r.querySelectorAll('.btn')].map((b) => b.getBoundingClientRect().bottom), r.getBoundingClientRect().bottom));
      expect(bottom, `${path} at ${width}x${height}`).toBeLessThanOrEqual(height);
    }
    await ctx.close();
  }
});

test('the drawings arrive and say what they show', async ({ page }) => {
  await page.goto('/');
  for (const sel of ['.doorway', '#chart', '#ruler']) {
    await page.locator(sel).scrollIntoViewIfNeeded();
    await expect(page.locator(sel)).toHaveClass(/\bin\b/);
  }
  await page.goto('/advisors.html');
  await page.locator('.table').scrollIntoViewIfNeeded();
  await expect(page.locator('.table')).toHaveClass(/\bin\b/);
  await page.goto('/');
  await expect(page.locator('#chart figcaption')).toContainText('simplified');
  await page.goto('/journal/buying-pre-construction-florida.html');
  await page.locator('.deposit').scrollIntoViewIfNeeded();
  await expect(page.locator('.deposit')).toHaveClass(/\bin\b/);
  await expect(page.locator('.deposit figcaption')).toContainText(/illustrative/i);
});

// The developer pages tell their six steps beside one drawing, which shows the stage of the step being read.
for (const path of ['/developers.html', '/es/desarrolladores.html', '/pt/incorporadoras.html']) {
  test(`the six steps keep their drawing in step (${path})`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('.dv-st-fr > li')).toHaveCount(6);
    await expect(page.locator('#dvSix ~ ol > li')).toHaveCount(6);
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const s = document.getElementById('step-4'); scrollTo(0, s.getBoundingClientRect().top + scrollY - innerHeight * 0.47); });
    await expect(page.locator('.dv-st-fr > li').nth(3)).toHaveClass(/\bon\b/);
    await expect(page.locator('.dv-st-fr > li.on')).toHaveCount(1);
    await expect(page.locator('.dv-st-f')).toBeVisible();
  });
}

// A link can name a building and a neighborhood, but only in plain words: never a web address or a run of digits.
test('the planner takes only plain names from its link', async ({ page }) => {
  await page.goto('/planner.html?n=The%20Bayfront&w=Coconut%20Grove');
  await expect(page.locator('#plName')).toHaveValue('The Bayfront');
  await expect(page.locator('#plWhereIn')).toHaveValue('Coconut Grove');
  await page.goto('/planner.html?n=' + encodeURIComponent('Wire to 123456789') + '&w=' + encodeURIComponent('see example.com'));
  await expect(page.locator('#plName')).toHaveValue('');
  await expect(page.locator('#plWhereIn')).toHaveValue('');
});

// Inside another site's frame a page keeps nothing but a link to itself.
test('a page framed by another site shows only a link to itself', async ({ page, baseURL }) => {
  await page.setContent('<iframe src="' + baseURL + '/privacy.html" width="800" height="600"></iframe>');
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('a.copy-note')).toHaveText('Open centamont.com');
  await expect(frame.locator('body > *')).toHaveCount(1);
});

// The launch planner draws a developer's own building, keeps the plan in its link, and hands its size to the letter.
test('the launch planner answers its inputs, keeps them in its link and says it is illustrative', async ({ page }) => {
  await page.goto('/planner.html?u=120&f=30&c=4');
  await expect(page.locator('#plUnitsOut')).toHaveText('120');
  await expect(page.locator('#plStack rect')).toHaveCount(120);
  const before = await page.locator('#plT').textContent();
  await page.locator('#plLoan').fill('70');
  await expect(page.locator('#plT')).not.toHaveText(before || '');
  await expect(page).toHaveURL(/[?&]l=70(&|$)/);
  await expect(page.locator('.lp-fine')).toContainText('illustrative');
  await page.locator('#plWhereIn').fill('Edgewater');
  await page.locator('#plWrite').click();
  await expect(page.locator('#letter input[name="units"]')).toHaveValue('120');
  await expect(page.locator('#letter input[name="where"]')).toHaveValue('Edgewater');
  // the planner's launch month, not a year, says when sales begin
  await expect(page.locator('#letter select[name="when"] option:checked')).toHaveText(/^in [A-Z][a-z]+ \d{4}$/);
  await expect(page).not.toHaveURL(/units=/);
});

// Each open market's sheet says when its figures hold and when they are next checked, and every figure points to a source on the page.
test('the market sheets are dated and every figure cites a source on its page', async ({ page }) => {
  for (const url of ['/south-florida.html', '/new-york.html', '/hamptons.html', '/es/hamptons.html', '/pt/hamptons.html', '/dallas.html', '/es/dallas.html', '/pt/dallas.html', '/los-angeles.html', '/es/los-angeles.html', '/pt/los-angeles.html']) {
    await page.goto(url);
    const sheet = page.locator('aside.ms');
    await expect(sheet.locator('time')).toHaveCount(2);
    await expect(sheet.locator('dl > div')).toHaveCount(3);
    for (const href of await sheet.locator('sup a').evaluateAll(as => as.map(a => a.getAttribute('href')))) {
      await expect(page.locator(href)).toHaveCount(1);
    }
  }
});

// The header names the three languages; each translated page links to its own counterparts, and marks its own language.
test('the header switches between English, Spanish and Portuguese', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'on a phone it waits inside the menu');
  await page.goto('/south-florida.html');
  await expect(page.locator('header .lang a[aria-current]')).toHaveAttribute('lang', 'en');
  await page.locator('header .lang a[hreflang="es"]').click({ force: true });
  await expect(page).toHaveURL(/\/es\/sur-de-florida\.html$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('header .lang a[hreflang="pt-BR"]')).toHaveAttribute('href', '/pt/sul-da-florida.html');
  await expect(page.locator('header .lang a[hreflang="en"]')).toHaveAttribute('href', '/south-florida.html');
});

// The home pages' own styles (home.css) load on the three home pages and nowhere else.
test('only the home pages load the home styles', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const sitemap = [...readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/centamont\.com\/([^<]*)<\/loc>/g)].map((m) => m[1] === '' || m[1].endsWith('/') ? m[1] + 'index.html' : m[1]);
  for (const p of [...sitemap, '404.html']) {
    const n = (readFileSync(p, 'utf8').match(/<link rel="stylesheet" href="[^"]*home\.css/g) || []).length;
    expect(n, p).toBe(['index.html', 'es/index.html', 'pt/index.html'].includes(p) ? 1 : 0);
  }
});

// Every page loads site.css, then only the sheets its template uses: the practice's pages (the home pages, developers,
// private clients, advisors, the markets hub, and their Spanish and Portuguese twins) practice.css, the market pages market.css, the reading pages (the journal,
// the buyer guides, privacy, terms, the not-found page) reading.css, and the specimen sheets sheet.css. A new page has to be
// placed in one of these, and every stylesheet a page names has to exist.
test('each page loads site.css and its own template sheet, and nothing else', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const market = ['south-florida', 'new-york', 'hamptons', 'los-angeles', 'dallas', 'austin', 'houston', 'san-francisco', 'tampa', 'naples', 'orange-county', 'es/sur-de-florida', 'pt/sul-da-florida', 'es/nueva-york', 'pt/nova-york', 'es/hamptons', 'pt/hamptons', 'es/los-angeles', 'pt/los-angeles', 'es/san-francisco', 'pt/san-francisco', 'es/orange-county', 'pt/orange-county', 'es/dallas', 'pt/dallas', 'es/austin', 'pt/austin', 'es/houston', 'pt/houston', 'es/tampa', 'pt/tampa', 'es/naples', 'pt/naples'].map((p) => p + '.html');
  const practice = ['developers', 'private-clients', 'es/clientes-privados', 'pt/clientes-privados', 'advisors', 'markets', 'es/desarrolladores', 'pt/incorporadoras', 'es/mercados', 'pt/mercados', 'es/asesores', 'pt/consultores'].map((p) => p + '.html');
  const homes = ['index.html', 'es/index.html', 'pt/index.html'];
  const sheets = ['report', 'planner', 'shortlist', 'project-site', 'es/informe-semanal', 'pt/relatorio-semanal', 'es/planificador', 'pt/planejador', 'es/seleccion', 'pt/selecao', 'es/sitio-del-proyecto', 'pt/site-do-projeto'].map((p) => p + '.html');
  // (the Spanish and Portuguese notes, the notes' index, privacy and terms)
  const readingTwins = ['es/notas.html', 'pt/notas.html', 'es/comprar-obra-nueva-california.html', 'pt/comprar-imovel-novo-california.html', 'es/comprar-obra-nueva-nueva-york.html', 'pt/comprar-imovel-novo-nova-york.html', 'es/comprar-obra-nueva-texas.html', 'pt/comprar-imovel-novo-texas.html', 'es/comprar-preconstruccion-california.html', 'pt/comprar-na-planta-california.html', 'es/comprar-preconstruccion-nueva-york.html', 'pt/comprar-na-planta-nova-york.html', 'es/comprar-preconstruccion-texas.html', 'pt/comprar-na-planta-texas.html', 'es/custodia-de-depositos-condominios-nuevos.html', 'pt/custodia-de-depositos-condominios-novos.html', 'es/precio-de-lanzamiento-y-umbral-de-preventa.html', 'pt/preco-de-lancamento-e-patamar-de-pre-venda.html', 'es/lanzar-en-miami-y-nueva-york.html', 'pt/lancar-em-miami-e-nova-york.html', 'es/leer-el-ritmo-de-ventas.html', 'pt/ler-o-ritmo-de-vendas.html', 'es/liberar-inventario-en-un-edificio-nuevo.html', 'pt/liberar-estoque-em-um-edificio-novo.html', 'es/que-debe-medir-un-informe-semanal.html', 'pt/o-que-um-relatorio-semanal-deve-medir.html', 'es/trabajar-con-corredores-externos.html', 'pt/trabalhar-com-corretores-externos.html', 'es/privacidad.html', 'pt/privacidade.html', 'es/terminos.html', 'pt/termos.html'];
  const reading = (p) => p.startsWith('journal/') || ['privacy.html', 'terms.html', '404.html'].includes(p) || /^(es|pt)\/comprar-/.test(p) || readingTwins.includes(p);
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  for (const p of pages) {
    const want = homes.includes(p) ? ['site.css', 'practice.css', 'home.css'] : practice.includes(p) ? ['site.css', 'practice.css'] : market.includes(p) ? ['site.css', 'market.css']
      : sheets.includes(p) ? ['site.css', 'sheet.css'] : reading(p) ? ['site.css', 'reading.css'] : null;
    expect(want, `${p} belongs to no template: place it in this test and link its sheet`).not.toBeNull();
    const links = [...readFileSync(p, 'utf8').matchAll(/<link rel="stylesheet" href="([^"?]*)(?:\?[^"]*)?"/g)].map((m) => m[1]);
    expect(links.map((h) => h.split('/').pop()), p).toEqual(want);
    for (const h of links) expect(existsSync(h.startsWith('/') ? h.slice(1) : join(dirname(p), h)), `${p} links ${h}, which does not exist`).toBe(true);
  }
});

// Each translated page and its English original name one another: in the header's language switch and in the head.
test('translated pages and their originals link to one another', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const sets = [['private-clients.html', 'es/clientes-privados.html', 'pt/clientes-privados.html'],
    ['south-florida.html', 'es/sur-de-florida.html', 'pt/sul-da-florida.html'],
    ['new-york.html', 'es/nueva-york.html', 'pt/nova-york.html'],
    ['hamptons.html', 'es/hamptons.html', 'pt/hamptons.html'],
    ['los-angeles.html', 'es/los-angeles.html', 'pt/los-angeles.html'],
    ['san-francisco.html', 'es/san-francisco.html', 'pt/san-francisco.html'],
    ['orange-county.html', 'es/orange-county.html', 'pt/orange-county.html'],
    ['dallas.html', 'es/dallas.html', 'pt/dallas.html'],
    ['austin.html', 'es/austin.html', 'pt/austin.html'],
    ['houston.html', 'es/houston.html', 'pt/houston.html'],
    ['tampa.html', 'es/tampa.html', 'pt/tampa.html'],
    ['naples.html', 'es/naples.html', 'pt/naples.html'],
    ['journal/buying-pre-construction-florida.html', 'es/comprar-preconstruccion-florida.html', 'pt/comprar-na-planta-florida.html'],
    ['journal/buying-new-construction-florida.html', 'es/comprar-obra-nueva-florida.html', 'pt/comprar-imovel-novo-florida.html'],
    ['developers.html', 'es/desarrolladores.html', 'pt/incorporadoras.html'],
    ['markets.html', 'es/mercados.html', 'pt/mercados.html'],
    ['journal/', 'es/notas.html', 'pt/notas.html'],
    ['journal/buying-new-construction-california.html', 'es/comprar-obra-nueva-california.html', 'pt/comprar-imovel-novo-california.html'],
    ['journal/buying-new-construction-new-york.html', 'es/comprar-obra-nueva-nueva-york.html', 'pt/comprar-imovel-novo-nova-york.html'],
    ['journal/buying-new-construction-texas.html', 'es/comprar-obra-nueva-texas.html', 'pt/comprar-imovel-novo-texas.html'],
    ['journal/buying-pre-construction-california.html', 'es/comprar-preconstruccion-california.html', 'pt/comprar-na-planta-california.html'],
    ['journal/buying-pre-construction-new-york.html', 'es/comprar-preconstruccion-nueva-york.html', 'pt/comprar-na-planta-nova-york.html'],
    ['journal/buying-pre-construction-texas.html', 'es/comprar-preconstruccion-texas.html', 'pt/comprar-na-planta-texas.html'],
    ['journal/deposit-escrow-for-new-condominiums.html', 'es/custodia-de-depositos-condominios-nuevos.html', 'pt/custodia-de-depositos-condominios-novos.html'],
    ['journal/launch-price-and-the-pre-sale-threshold.html', 'es/precio-de-lanzamiento-y-umbral-de-preventa.html', 'pt/preco-de-lancamento-e-patamar-de-pre-venda.html'],
    ['journal/launching-in-miami-and-new-york.html', 'es/lanzar-en-miami-y-nueva-york.html', 'pt/lancar-em-miami-e-nova-york.html'],
    ['journal/reading-the-pace-of-sales.html', 'es/leer-el-ritmo-de-ventas.html', 'pt/ler-o-ritmo-de-vendas.html'],
    ['journal/releasing-inventory-in-a-new-building.html', 'es/liberar-inventario-en-un-edificio-nuevo.html', 'pt/liberar-estoque-em-um-edificio-novo.html'],
    ['journal/what-a-weekly-sales-report-should-measure.html', 'es/que-debe-medir-un-informe-semanal.html', 'pt/o-que-um-relatorio-semanal-deve-medir.html'],
    ['journal/working-with-outside-brokers.html', 'es/trabajar-con-corredores-externos.html', 'pt/trabalhar-com-corretores-externos.html'],
    ['privacy.html', 'es/privacidad.html', 'pt/privacidade.html'],
    ['terms.html', 'es/terminos.html', 'pt/termos.html'],
    ['shortlist.html', 'es/seleccion.html', 'pt/selecao.html'],
    ['project-site.html', 'es/sitio-del-proyecto.html', 'pt/site-do-projeto.html']];
  for (const set of sets) for (const p of set) {
    const html = readFileSync(p.endsWith('/') ? p + 'index.html' : p, 'utf8');
    const lang = (html.match(/<nav class="lang"[\s\S]*?<\/nav>/) || [''])[0];
    for (const q of set) expect(lang, `${p}: the language switch links /${q}`).toContain(`href="/${q}"`);
    for (const [hl, q] of [['en', set[0]], ['es', set[1]], ['pt-BR', set[2]], ['x-default', set[0]]])
      expect(html, `${p}: hreflang ${hl}`).toContain(`<link rel="alternate" hreflang="${hl}" href="https://centamont.com/${q}">`);
  }
});

// The specimen short list shows three residences and says its figures are invented.
test('the specimen short list shows three residences and says it is invented', async ({ page }) => {
  await page.goto('/shortlist.html');
  await expect(page.locator('.sl-res')).toHaveCount(3);
  await expect(page.locator('.rp-foot')).toContainText('invented');
  await expect(page.locator('.standfirst')).toContainText('invented');
});

// The specimen project site's register form is a demonstration: it checks its fields and confirms on the page, and
// nothing typed into it ever leaves the browser.
test('the specimen register form confirms on the page and sends nothing', async ({ page }) => {
  await page.goto('/project-site.html');
  await expect(page.locator('.rp-foot')).toContainText('invented');
  await expect(page.locator('.standfirst')).toContainText('invented');
  await page.waitForLoadState('networkidle');
  const sent = [];
  page.on('request', (r) => sent.push(r.method() + ' ' + r.url()));
  const form = page.locator('#psForm');
  await form.getByRole('button', { name: 'Register interest' }).click();
  await expect(page.locator('#psName')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#psEmailE')).not.toBeEmpty();
  await expect(page.locator('#psName')).toBeFocused();
  await page.locator('#psName').fill('Ana Ribeiro');
  await page.locator('#psEmail').fill('ana@example');
  await page.locator('#psWant').selectOption('Three bedrooms');
  await form.getByRole('button', { name: 'Register interest' }).click();
  await expect(page.locator('#psEmail')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#psEmail').fill('ana@example.com');
  await form.getByRole('button', { name: 'Register interest' }).click();
  await expect(page.locator('#psDone')).toBeVisible();
  await expect(page.locator('#psDone')).toBeFocused();
  await expect(page.locator('#psThanks')).toHaveText('Thank you, Ana.');
  await expect(page.locator('#psDone')).toContainText('sent nothing');
  await expect(form).toBeHidden();
  await page.locator('#psAgain').click();
  await expect(form).toBeVisible();
  await expect(page.locator('#psName')).toHaveValue('');
  await page.waitForTimeout(300);
  expect(sent).toEqual([]);
});

test('the sales curve answers the launch price, and says it is illustrative', async ({ page }) => {
  await page.goto('/');
  await page.locator('#curve').scrollIntoViewIfNeeded();
  const before = await page.locator('#cvMonth').textContent();
  await page.locator('#cvPrice').fill('8');
  await expect(page.locator('#cvPriceOut')).toHaveText('8% above');
  await expect(page.locator('#cvMonth')).not.toHaveText(before || '');
  await expect(page.locator('#cvSay')).toContainText('8 percent more');
  await expect(page.locator('.cv-fig figcaption')).toContainText('illustrative');
});

test('on a phone the price slider sits right under the sales curve', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  await page.locator('#curve').scrollIntoViewIfNeeded();
  const box = (s) => page.locator(s).boundingBox();
  const fig = await box('.cv-fig'), svg = await box('#cvSvg'), price = await box('#cvPrice'), read = await box('.cv-read'), loan = await box('#cvLoan');
  // chart, then the price slider (only its label between them), then the readings, then the lender's slider
  expect(svg.y + svg.height).toBeLessThanOrEqual(price.y);
  expect(price.y - (fig.y + fig.height)).toBeLessThan(140);
  expect(price.y + price.height).toBeLessThanOrEqual(read.y);
  expect(read.y + read.height).toBeLessThanOrEqual(loan.y);
});

// The home on a phone held upright stays within sixteen screens in every language: each page measured at 390x844 must
// stand within 16 x 844 = 13,504px. Anything added comes in against this.
for (const path of ['/', '/es/', '/pt/']) {
  const cap = 16 * 844;
  test(`the phone home stays within its length (${path})`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone only');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForLoadState('load');
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(height).toBeLessThanOrEqual(cap);
    // the questions stand with the letter, behind one row, and every question is still on the page
    await expect(page.locator('.qa > summary')).toBeVisible();
    await expect(page.locator('.faq details:not(.fq-more)')).toHaveCount(6);
    await page.locator('.qa > summary').click();
    await expect(page.locator('.faq .fq-more > summary')).toBeVisible();
    // and the footer's set of sheets folds behind one row
    await expect(page.locator('footer .ss-d > summary')).toBeVisible();
  });
}

// Every market page, in every language, stands within the same sixteen screens on a phone held upright. There the sources,
// a developer's rules past the first two and the launch's steps stand behind one ruled row each, and a footnote opens its row.
const marketPages = ['', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f))
  .filter((f) => readFileSync(f, 'utf8').includes('market.css?v='));
for (const file of marketPages) {
  test(`the phone market page stays within its length (${file})`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone only');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/' + file);
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(16 * 844);
  });
}
test('a footnote opens the folded sources on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/south-florida.html');
  const fold = page.locator('#s1').locator('xpath=ancestor::details');
  await expect(fold).not.toHaveAttribute('open', '');
  await page.locator('sup a[href="#s1"]').first().click();
  await expect(fold).toHaveAttribute('open', '');
  await expect(page.locator('#s1')).toBeInViewport();
  await page.goto('/es/sur-de-florida.html#s3');
  await expect(page.locator('#s3')).toBeInViewport();
});

// The markets hub's rows carry each market page's own date (tools/hub.py writes them): a page updated without rerunning
// it would leave its row behind.
test('the markets hub dates each market as its page does', () => {
  for (const hub of ['markets.html', 'es/mercados.html', 'pt/mercados.html']) {
    const html = readFileSync(hub, 'utf8');
    const rows = [...html.matchAll(/<li><a href="([^"]+)"[^>]*><picture class="mk-v">.*?<time datetime="([^"]+)">/g)];
    expect(rows.length).toBeGreaterThanOrEqual(11);
    for (const [, href, date] of rows) {
      const page = readFileSync(href.replace(/^\//, ''), 'utf8');
      expect(page.match(/<div class="meta">.*?<time datetime="([^"]+)">/)[1], `${hub} → ${href}`).toBe(date);
    }
  }
});

test('the letter turns the fields into a message to copy', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.goto('/');
  await noForm(page);
  await page.locator('#letter').scrollIntoViewIfNeeded();
  await page.locator('#letter label', { hasText: 'A buyer' }).click();
  await expect(page.locator('#letter p[data-for="buy"]')).toBeVisible();
  await expect(page.locator('#letter p[data-for="dev"]')).toBeHidden();
  // a buyer signs with a name alone: the company blank goes with the developer's paragraph
  await expect(page.locator('#letter .sign [data-for="dev"]')).toBeHidden();
  await page.locator('#letter input[name="area"]').fill('Miami Beach');
  await page.locator('#letter button[data-to="mail"]').click();
  // the reminder names the blank that is missing, and the field says it is invalid
  await expect(page.locator('#letterNote')).toContainText('Fill in your name first');
  await expect(page.locator('#letter input[name="name"]')).toBeFocused();
  await expect(page.locator('#letter input[name="name"]')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#letter input[name="name"]').fill('Ana Ruiz');
  await expect(page.locator('#letter input[name="name"]')).not.toHaveAttribute('aria-invalid', /.*/);
  await page.locator('#letter button[data-to="mail"]').click();
  await expect(page.locator('#letterNote')).toContainText('office@centamont.com');
});

// No clipboard permission granted in advance, as for a first-time visitor. Chrome and Edge only allow the copy while
// the click still counts as the visitor's own, so the copy must start before the email app takes the letter.
test('the letter opens as an email to the office and is copied, without a clipboard permission', async ({ page, context, browserName }) => {
  await page.goto('/');
  await noForm(page);
  await page.locator('#letter').scrollIntoViewIfNeeded();
  await page.locator('#letter input[name="where"]').fill('Edgewater');
  await page.locator('#letter input[name="units"]').fill('60');
  await page.locator('#letter input[name="name"]').fill('Ana Ruiz');
  await page.locator('#letter input[name="company"]').fill('Ruiz Development');
  await page.locator('#letter button[data-to="mail"]').click();
  // the copy settles at once (copied, or the letter shown to copy by hand), never left waiting on a prompt
  await expect(page.locator('#letterNote')).toContainText('office@centamont.com', { timeout: 2000 });
  // and the address in the note opens the same letter, its subject naming who is writing, the writer and the building
  const href = await page.locator('#letterNote a').getAttribute('href');
  expect(href.startsWith('mailto:office@centamont.com?subject=')).toBe(true);
  const q = new URLSearchParams(href.split('?')[1]);
  expect(q.get('subject')).toBe('Developer: Ana Ruiz of Ruiz Development · Edgewater, 60 residences');
  expect(q.get('body')).toBe('Dear partners,\n\nWe are developing a building in Edgewater with about 60 residences. The project is in schematic design, and we hope to launch sales next year. We would like to talk about its launch.\n\nWith regards,\nAna Ruiz of Ruiz Development');
  // the page itself stays where it was
  await expect(page).toHaveURL(/127\.0\.0\.1:4173\/$/);
  if (browserName === 'chromium') {
    await expect(page.locator('#letterNote')).toContainText('it is copied too');
    await context.grantPermissions(['clipboard-read']);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Dear partners,\n\nWe are developing a building in Edgewater with about 60 residences. The project is in schematic design, and we hope to launch sales next year. We would like to talk about its launch.\n\nWith regards,\nAna Ruiz of Ruiz Development');
  }
});

// Where tools/firm.json names a form service, tools/firm.py writes its address on the letter (data-send) and an email
// blank under the signature, and the letter is sent from the page; if the service fails or can't be reached, the writer
// gets the letter to open in their own email and to copy. A stand-in answers for the service here.
test('the letter sends through its form service, and falls back to email', async ({ page }) => {
  for (const status of [200, 500, 0]) {
    let sent = null;
    await page.goto('/');
    const to = await page.locator('#letter').getAttribute('data-send');
    expect(to, 'the letter names its form service').toMatch(/^https:\/\//);
    await page.route(to, async (r) => { sent = r.request().postDataJSON(); if (status) await r.fulfill({ status, contentType: 'application/json', body: '{}' }); else await r.abort('failed'); });
    await page.locator('#letter').scrollIntoViewIfNeeded();
    await page.locator('#letter input[name="where"]').fill('Edgewater');
    await page.locator('#letter input[name="units"]').fill('60');
    await page.locator('#letter input[name="name"]').fill('Ana Ruiz');
    await page.locator('#letter input[name="company"]').fill('Ruiz Development');
    await page.locator('#letter button[data-to="send"]').click();
    await expect(page.locator('#letterNote')).toContainText('Fill in your email first');
    await page.locator('#letter input[name="email"]').fill('ana@ruiz');
    await page.locator('#letter button[data-to="send"]').click();
    await expect(page.locator('#letterNote')).toContainText('Check your email address');
    await page.locator('#letter input[name="email"]').fill('ana@ruiz.example');
    await page.locator('#letter button[data-to="send"]').click();
    if (status === 200) await expect(page.locator('#letterNote')).toContainText('Your letter is with the partners');
    else {
      await expect(page.locator('#letterNote')).toContainText('could not be sent from here');
      expect((await page.locator('#letterNote a').getAttribute('href')).startsWith('mailto:office@centamont.com?subject=')).toBe(true);
      await expect(page.locator('#letterCopy')).toBeVisible();
    }
    expect(sent.email).toBe('ana@ruiz.example');
    expect(sent._subject).toBe('Developer: Ana Ruiz of Ruiz Development · Edgewater, 60 residences');
    expect(sent.message.startsWith('Dear partners,')).toBe(true);
    await expect(page).toHaveURL(/127\.0\.0\.1:4173\/$/);
    await page.unroute(to);
  }
});

// The Spanish and Portuguese developer pages write the developer's letter in their own language, reminder included.
test('the developer letter composes in Spanish and Portuguese', async ({ page, context, browserName }) => {
  for (const [path, ask, copied, letter, subject] of [
    ['/es/desarrolladores.html', 'Complete primero su nombre', 'también está copiada', 'Estimados socios:\n\nEstamos desarrollando un edificio en Edgewater con unas 60 residencias. El proyecto está en diseño esquemático, y esperamos lanzar las ventas el próximo año. Nos gustaría hablar de su lanzamiento.\n\nSaludos cordiales,\nAna Ruiz, de Ruiz Development', 'Desarrollador: Ana Ruiz, de Ruiz Development · Edgewater, 60 residencias'],
    ['/pt/incorporadoras.html', 'Preencha primeiro o seu nome', 'ela também foi copiada', 'Prezados sócios,\n\nEstamos incorporando um edifício em Edgewater com cerca de 60 residências. O projeto está em anteprojeto, e esperamos lançar as vendas no ano que vem. Gostaríamos de conversar sobre o lançamento.\n\nAtenciosamente,\nAna Ruiz, Ruiz Development', 'Incorporadora: Ana Ruiz, Ruiz Development · Edgewater, 60 residências']]) {
    await page.goto(path);
    await noForm(page);
    await page.locator('#letter').scrollIntoViewIfNeeded();
    await expect(page.locator('#letter fieldset.as')).toBeHidden();
    await page.locator('#letter input[name="where"]').fill('Edgewater');
    await page.locator('#letter input[name="units"]').fill('60');
    await page.locator('#letter input[name="company"]').fill('Ruiz Development');
    await page.locator('#letter button[data-to="mail"]').click();
    await expect(page.locator('#letterNote')).toContainText(ask);
    await page.locator('#letter input[name="name"]').fill('Ana Ruiz');
    await page.locator('#letter button[data-to="mail"]').click();
    await expect(page.locator('#letterNote')).toContainText('office@centamont.com');
    expect(new URLSearchParams((await page.locator('#letterNote a').getAttribute('href')).split('?')[1]).get('subject')).toBe(subject);
    if (browserName === 'chromium') {
      await expect(page.locator('#letterNote')).toContainText(copied);
      await context.grantPermissions(['clipboard-read']);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(letter);
    }
  }
});

// The private-clients page writes its own letter, already set to a buyer, without the sales curve beside it.
test('the buyer letter on private clients composes and copies', async ({ page, context, browserName }) => {
  await page.goto('/private-clients.html');
  await noForm(page);
  await page.locator('#letter').scrollIntoViewIfNeeded();
  await expect(page.locator('#letter fieldset.as')).toBeHidden();
  await expect(page.locator('#letter [data-for="buy"]')).toBeVisible();
  await page.locator('#letter input[name="area"]').fill('Palm Beach');
  await page.locator('#letter input[name="name"]').fill('Ana Ruiz');
  await page.locator('#letter button[data-to="mail"]').click();
  await expect(page.locator('#letterNote')).toContainText('office@centamont.com', { timeout: 2000 });
  if (browserName === 'chromium') {
    await expect(page.locator('#letterNote')).toContainText('it is copied too');
    await context.grantPermissions(['clipboard-read']);
    // the budget waits for the buyer (no band chosen for them), and the letter closes on its request
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Dear partners,\n\nI am looking for a residence in Palm Beach, with a budget I will share, and hope to move within six months. I would like to ask for an invitation.\n\nWith regards,\nAna Ruiz');
    expect(new URLSearchParams((await page.locator('#letterNote a').getAttribute('href')).split('?')[1]).get('subject')).toBe('Private client: Ana Ruiz · Palm Beach');
  }
});

// Each page carries its own Content-Security-Policy, which allows its inline scripts by hash.
// Editing an inline script without updating that page's hash would silently switch it off.
test('every page runs under its security policy with nothing refused', async ({ page }) => {
  // some hundred pages, each loaded and scrolled, so the walk gets more than the default half minute
  test.setTimeout(240000);
  const pages = ['/', '/privacy.html', '/terms.html', '/404.html', '/private-clients.html', '/planner.html', '/shortlist.html', '/report.html', '/south-florida.html', '/new-york.html', '/hamptons.html', '/los-angeles.html', '/dallas.html', '/austin.html', '/houston.html', '/san-francisco.html', '/tampa.html', '/naples.html', '/orange-county.html', '/developers.html', '/markets.html', '/project-site.html', '/es/', '/es/clientes-privados.html', '/es/sur-de-florida.html', '/pt/', '/pt/clientes-privados.html', '/pt/sul-da-florida.html', '/es/nueva-york.html', '/pt/nova-york.html', '/es/hamptons.html', '/pt/hamptons.html', '/es/los-angeles.html', '/pt/los-angeles.html', '/es/san-francisco.html', '/pt/san-francisco.html', '/es/orange-county.html', '/pt/orange-county.html', '/es/dallas.html', '/pt/dallas.html', '/es/austin.html', '/pt/austin.html', '/es/houston.html', '/pt/houston.html', '/es/tampa.html', '/pt/tampa.html', '/es/naples.html', '/pt/naples.html', '/es/comprar-preconstruccion-florida.html', '/es/comprar-obra-nueva-florida.html', '/pt/comprar-na-planta-florida.html', '/pt/comprar-imovel-novo-florida.html', '/es/desarrolladores.html', '/pt/incorporadoras.html', '/es/mercados.html', '/pt/mercados.html', '/es/asesores.html', '/pt/consultores.html', '/es/planificador.html', '/pt/planejador.html', '/es/informe-semanal.html', '/pt/relatorio-semanal.html',
    '/journal/', '/journal/buying-pre-construction-florida.html', '/journal/buying-new-construction-florida.html', '/journal/buying-pre-construction-new-york.html', '/journal/buying-new-construction-new-york.html',
    '/journal/launch-price-and-the-pre-sale-threshold.html', '/journal/what-a-weekly-sales-report-should-measure.html', '/journal/launching-in-miami-and-new-york.html',
    '/journal/buying-pre-construction-texas.html', '/journal/buying-new-construction-texas.html', '/journal/buying-pre-construction-california.html', '/journal/buying-new-construction-california.html', '/journal/deposit-escrow-for-new-condominiums.html', '/journal/reading-the-pace-of-sales.html', '/journal/working-with-outside-brokers.html', '/journal/releasing-inventory-in-a-new-building.html',
    '/es/notas.html', '/pt/notas.html', '/es/comprar-obra-nueva-california.html', '/pt/comprar-imovel-novo-california.html', '/es/comprar-obra-nueva-nueva-york.html', '/pt/comprar-imovel-novo-nova-york.html', '/es/comprar-obra-nueva-texas.html', '/pt/comprar-imovel-novo-texas.html', '/es/comprar-preconstruccion-california.html', '/pt/comprar-na-planta-california.html', '/es/comprar-preconstruccion-nueva-york.html', '/pt/comprar-na-planta-nova-york.html', '/es/comprar-preconstruccion-texas.html', '/pt/comprar-na-planta-texas.html', '/es/custodia-de-depositos-condominios-nuevos.html', '/pt/custodia-de-depositos-condominios-novos.html', '/es/precio-de-lanzamiento-y-umbral-de-preventa.html', '/pt/preco-de-lancamento-e-patamar-de-pre-venda.html', '/es/lanzar-en-miami-y-nueva-york.html', '/pt/lancar-em-miami-e-nova-york.html', '/es/leer-el-ritmo-de-ventas.html', '/pt/ler-o-ritmo-de-vendas.html', '/es/liberar-inventario-en-un-edificio-nuevo.html', '/pt/liberar-estoque-em-um-edificio-novo.html', '/es/que-debe-medir-un-informe-semanal.html', '/pt/o-que-um-relatorio-semanal-deve-medir.html', '/es/trabajar-con-corredores-externos.html', '/pt/trabalhar-com-corretores-externos.html', '/es/privacidad.html', '/pt/privacidade.html', '/es/terminos.html', '/pt/termos.html', '/es/seleccion.html', '/pt/selecao.html', '/es/sitio-del-proyecto.html', '/pt/site-do-projeto.html'];
  const refused = [];
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error('CSP refused ' + e.violatedDirective + ' ' + e.blockedURI)));
  page.on('console', (m) => m.text().startsWith('CSP refused') && refused.push(page.url() + ' ' + m.text()));
  for (const path of pages) {
    await page.goto(path);
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);
    await page.mouse.wheel(0, 3000);
    await page.waitForTimeout(300);
  }
  expect(refused).toEqual([]);
});

// One address for every inquiry, written out in every page's title block and behind the menu's handle.
test('every page gives the office address', async () => {
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  const missing = pages.filter((p) => {
    const html = readFileSync(p, 'utf8');
    return !html.includes('<a href="mailto:office@centamont.com">office@<wbr>centamont.com</a></dd>') || !html.includes('<a class="hd" href="mailto:office@centamont.com">');
  });
  expect(missing).toEqual([]);
});

// Every page asks the browser to fetch the next page while a link is hovered or pressed, so the click lands at once.
// Prefetch only: a prerender would start the next page's scripts (the tower) unseen.
test('every page prefetches the page a visitor is about to open', async ({ page }) => {
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  const missing = pages.filter((p) => {
    const m = readFileSync(p, 'utf8').match(/<script type="speculationrules">(.*?)<\/script>/s);
    return !m || !JSON.parse(m[1]).prefetch || JSON.parse(m[1]).prerender;
  });
  expect(missing).toEqual([]);
  await page.goto('/');
  expect(await page.evaluate(() => HTMLScriptElement.supports('speculationrules'))).toBe(true);
});

// The report sheet is about 3,000px tall, so on a short phone screen it can never be a quarter in view:
// each chart list draws its own bars as it arrives.
test('the report bars draw on a short phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/report.html');
  for (const sel of ['.rp-funnel', '.rp-src']) {
    await page.locator(sel).scrollIntoViewIfNeeded();
    await expect(page.locator(sel)).toHaveClass(/\bin\b/);
  }
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.rp-funnel .bar i, .rp-src .bar i')].every((i) => getComputedStyle(i).transform === 'none'))).toBe(true);
});

// The stylesheets and shared scripts are written, with their notes, in _src/; tools/version.py builds the copies pages load
// without them. A hand edit to a built file, or a source change without a rebuild, would ship what differs from the source.
test('the stylesheet is built from its source', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  let out = '';
  try { execFileSync('python3', ['tools/version.py', '--check'], { encoding: 'utf8' }); }
  catch (e) { out = String(e.stdout || e.message); }
  expect(out, 'a built stylesheet or script, or a ?v= token, is stale: run python3 tools/version.py').toBe('');
});

// The firm's own facts (the letter's form, booking, telephone, reply time, partners, record, press, a developer's words,
// the journal's byline) are written into the pages by tools/firm.py from tools/firm.json, and only from there.
test('the firm\'s facts are written from one file', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  let out = '';
  try { execFileSync('python3', ['tools/firm.py', '--check'], { encoding: 'utf8' }); }
  catch (e) { out = String(e.stdout || e.message); }
  expect(out, 'a page is stale: run python3 tools/firm.py').toBe('');
});

// The one building every specimen shows (the tower on the home page: its elevation, stacking plan, pace, price list,
// plan and the developer page's six steps) is drawn by tools/building.py between <!-- building:NAME --> markers.
test('the specimen drawings are written from the tower\'s model', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  let out = '';
  try { execFileSync('python3', ['tools/building.py', '--check'], { encoding: 'utf8' }); }
  catch (e) { out = String(e.stdout || e.message); }
  expect(out, 'a drawing is stale: run python3 tools/building.py').toBe('');
});

// Every page's footer, the drawing's title block, is written by tools/footer.py from one table, and its date and revision
// from the page's own changes. A page changed without a new footer, a hand edit to one, or a page with no row in the table
// fails here; and the date a reader sees is the date the page carries, never one still to come.
test('every footer is drawn from the sheet table and dated by its revisions', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  let out = '';
  try { execFileSync('python3', ['tools/footer.py', '--check'], { encoding: 'utf8' }); }
  catch (e) { out = String(e.stdout || e.message); }
  expect(out, 'a footer is stale: run python3 tools/footer.py').toBe('');
  const today = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const pages = ['.', 'journal', 'es', 'pt'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.html')).map((f) => (d === '.' ? f : d + '/' + f)));
  let blocks = 0;
  for (const p of pages) {
    for (const m of readFileSync(p, 'utf8').matchAll(/<div class="t-dr">[\s\S]*?<time datetime="([\d-]+)">([^<]+)<\/time>/g)) {
      blocks++;
      expect(m[2], `${p}: the date shown is the date it carries`).toBe(m[1].split('-').join(' · '));
      expect(m[1] <= today, `${p}: drawn ${m[1]}, a date still to come`).toBe(true);
    }
  }
  expect(blocks).toBeGreaterThanOrEqual(55);
});

// Stylesheet and scripts are linked with one shared ?v= token taken from their contents (tools/version.py), so a
// returning visitor never pairs a new page with an old stylesheet. A change to any of them needs a new token.
test('assets carry the current version', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const assets = ['site.css', 'site.js', 'model.js', 'instrument.js', 'tower3d.js', 'planner.js', 'home.css', 'project-site.js', 'practice.css', 'market.css', 'reading.css', 'sheet.css', 'home.js', 'media/maps.svg', 'media/sig.svg'];
  const h = createHash('sha256');
  for (const a of assets) h.update(readFileSync(a));
  const token = h.digest('hex').slice(0, 8);
  const pages = ['index.html', 'privacy.html', 'terms.html', '404.html', 'private-clients.html', 'planner.html', 'shortlist.html', 'report.html', 'south-florida.html', 'new-york.html', 'hamptons.html', 'los-angeles.html', 'dallas.html', 'austin.html', 'houston.html', 'san-francisco.html', 'tampa.html', 'naples.html', 'orange-county.html', 'developers.html', 'markets.html', 'project-site.html', 'es/index.html', 'es/clientes-privados.html', 'es/sur-de-florida.html', 'pt/index.html', 'pt/clientes-privados.html', 'pt/sul-da-florida.html', 'es/nueva-york.html', 'pt/nova-york.html', 'es/hamptons.html', 'pt/hamptons.html', 'es/comprar-preconstruccion-florida.html', 'es/comprar-obra-nueva-florida.html', 'pt/comprar-na-planta-florida.html', 'pt/comprar-imovel-novo-florida.html', 'es/desarrolladores.html', 'pt/incorporadoras.html', 'es/mercados.html', 'pt/mercados.html', 'es/asesores.html', 'pt/consultores.html', 'es/planificador.html', 'pt/planejador.html', 'es/informe-semanal.html', 'pt/relatorio-semanal.html', 'journal/index.html',
    'journal/buying-pre-construction-florida.html', 'journal/buying-new-construction-florida.html', 'journal/buying-pre-construction-new-york.html', 'journal/buying-new-construction-new-york.html', 'journal/launch-price-and-the-pre-sale-threshold.html', 'journal/what-a-weekly-sales-report-should-measure.html', 'journal/launching-in-miami-and-new-york.html', 'journal/buying-pre-construction-texas.html', 'journal/buying-new-construction-texas.html', 'journal/buying-pre-construction-california.html', 'journal/buying-new-construction-california.html', 'journal/deposit-escrow-for-new-condominiums.html', 'journal/reading-the-pace-of-sales.html', 'journal/working-with-outside-brokers.html', 'journal/releasing-inventory-in-a-new-building.html',
    'es/notas.html', 'pt/notas.html', 'es/comprar-obra-nueva-california.html', 'pt/comprar-imovel-novo-california.html', 'es/comprar-obra-nueva-nueva-york.html', 'pt/comprar-imovel-novo-nova-york.html', 'es/comprar-obra-nueva-texas.html', 'pt/comprar-imovel-novo-texas.html', 'es/comprar-preconstruccion-california.html', 'pt/comprar-na-planta-california.html', 'es/comprar-preconstruccion-nueva-york.html', 'pt/comprar-na-planta-nova-york.html', 'es/comprar-preconstruccion-texas.html', 'pt/comprar-na-planta-texas.html', 'es/custodia-de-depositos-condominios-nuevos.html', 'pt/custodia-de-depositos-condominios-novos.html', 'es/precio-de-lanzamiento-y-umbral-de-preventa.html', 'pt/preco-de-lancamento-e-patamar-de-pre-venda.html', 'es/lanzar-en-miami-y-nueva-york.html', 'pt/lancar-em-miami-e-nova-york.html', 'es/leer-el-ritmo-de-ventas.html', 'pt/ler-o-ritmo-de-vendas.html', 'es/liberar-inventario-en-un-edificio-nuevo.html', 'pt/liberar-estoque-em-um-edificio-novo.html', 'es/que-debe-medir-un-informe-semanal.html', 'pt/o-que-um-relatorio-semanal-deve-medir.html', 'es/trabajar-con-corredores-externos.html', 'pt/trabalhar-com-corretores-externos.html', 'es/privacidad.html', 'pt/privacidade.html', 'es/terminos.html', 'pt/termos.html', 'es/seleccion.html', 'pt/selecao.html', 'es/sitio-del-proyecto.html', 'pt/site-do-projeto.html'];
  let refs = 0;
  for (const p of pages) {
    for (const m of readFileSync(p, 'utf8').matchAll(/(?:href|src)="[^"]*?(site\.css|home\.css|practice\.css|market\.css|reading\.css|sheet\.css|site\.js|model\.js|instrument\.js|planner\.js|project-site\.js|home\.js|maps\.svg|sig\.svg)(\?v=[0-9a-f]*)?(#[\w-]+)?"/g)) {
      refs++;
      expect(m[2], `${p} links ${m[1]} without the current token: run python3 tools/version.py`).toBe('?v=' + token);
    }
  }
  expect(refs).toBeGreaterThanOrEqual(23);
});

// Inline scripts carry no notes either: a commented one is written in _src/inline/ and marked
// <script data-source="_src/inline/NAME.js">, and tools/version.py writes the page's copy without them.
test('inline scripts are published without their notes', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  const noted = [];
  let sourced = 0;
  for (const p of pages) {
    for (const m of readFileSync(p, 'utf8').matchAll(/<script([^>]*)>(.*?)<\/script>/gs)) {
      if (/src=|ld\+json|speculationrules/.test(m[1].replace(/data-source="[^"]*"/, ''))) continue;
      if (m[1].includes('data-source=')) sourced++;
      if (m[2].split('\n').some((l) => /^\s*(\/\/|\/\*)/.test(l))) noted.push(p);
    }
  }
  expect(noted, 'move the commented script into _src/inline/ and mark it data-source').toEqual([]);
  expect(sourced).toBeGreaterThanOrEqual(10);
});

// The markets maps on the home pages and the markets hub place their plain layers (state lines, borders, the world
// inset, the survey's coast and islands) from one cached drawing, media/maps.svg, and the Spanish and Portuguese home pages read their sun note's words from the page's language.
test('the markets maps draw their coastlines from the shared drawing', async ({ page }) => {
  for (const [path, sun] of [['/', /^Sun /], ['/markets.html', null], ['/es/', /^Sol /], ['/pt/mercados.html', null]]) {
    await page.goto(path);
    await page.locator('.chart .map').scrollIntoViewIfNeeded();
    // masks and clip paths draw from the page's own land; only plain layers come from the shared file
    expect(await page.locator('.chart :is(mask, clipPath) use').evaluateAll((us) => us.filter((u) => !u.getAttribute('href').startsWith('#')).length), path).toBe(0);
    for (const sel of ['.chart .ov use.lnd', '.chart .ov use.st', '.chart .ov use.wo', '.chart .sv .coast use', '.chart .sv .isle use']) {
      await expect.poll(() => page.locator(sel).first().evaluate((u) => Math.round(u.getBBox().width)), `${path} ${sel}`).toBeGreaterThan(20);
    }
    if (sun) await expect(page.locator('#sunline')).toHaveText(sun);
  }
});

// An id names one element on its page: a second one (a drawing's pattern, say) silently loses to the first, and whatever
// points at it by url(#id) takes the wrong one.
test('no page repeats an id', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['index.html', 'privacy.html', 'terms.html', '404.html', 'private-clients.html', 'planner.html', 'shortlist.html', 'report.html', 'south-florida.html', 'new-york.html', 'hamptons.html', 'los-angeles.html', 'dallas.html', 'austin.html', 'houston.html', 'san-francisco.html', 'tampa.html', 'naples.html', 'orange-county.html', 'developers.html', 'markets.html', 'project-site.html', 'es/index.html', 'es/clientes-privados.html', 'es/sur-de-florida.html', 'pt/index.html', 'pt/clientes-privados.html', 'pt/sul-da-florida.html', 'es/nueva-york.html', 'pt/nova-york.html', 'es/hamptons.html', 'pt/hamptons.html', 'es/comprar-preconstruccion-florida.html', 'es/comprar-obra-nueva-florida.html', 'pt/comprar-na-planta-florida.html', 'pt/comprar-imovel-novo-florida.html', 'es/desarrolladores.html', 'pt/incorporadoras.html', 'es/mercados.html', 'pt/mercados.html', 'es/asesores.html', 'pt/consultores.html', 'es/planificador.html', 'pt/planejador.html', 'es/informe-semanal.html', 'pt/relatorio-semanal.html', 'journal/index.html',
    'journal/buying-pre-construction-florida.html', 'journal/buying-new-construction-florida.html', 'journal/buying-pre-construction-new-york.html', 'journal/buying-new-construction-new-york.html', 'journal/launch-price-and-the-pre-sale-threshold.html', 'journal/what-a-weekly-sales-report-should-measure.html', 'journal/launching-in-miami-and-new-york.html', 'journal/buying-pre-construction-texas.html', 'journal/buying-new-construction-texas.html', 'journal/buying-pre-construction-california.html', 'journal/buying-new-construction-california.html', 'journal/deposit-escrow-for-new-condominiums.html', 'journal/reading-the-pace-of-sales.html', 'journal/working-with-outside-brokers.html', 'journal/releasing-inventory-in-a-new-building.html',
    'es/notas.html', 'pt/notas.html', 'es/comprar-obra-nueva-california.html', 'pt/comprar-imovel-novo-california.html', 'es/comprar-obra-nueva-nueva-york.html', 'pt/comprar-imovel-novo-nova-york.html', 'es/comprar-obra-nueva-texas.html', 'pt/comprar-imovel-novo-texas.html', 'es/comprar-preconstruccion-california.html', 'pt/comprar-na-planta-california.html', 'es/comprar-preconstruccion-nueva-york.html', 'pt/comprar-na-planta-nova-york.html', 'es/comprar-preconstruccion-texas.html', 'pt/comprar-na-planta-texas.html', 'es/custodia-de-depositos-condominios-nuevos.html', 'pt/custodia-de-depositos-condominios-novos.html', 'es/precio-de-lanzamiento-y-umbral-de-preventa.html', 'pt/preco-de-lancamento-e-patamar-de-pre-venda.html', 'es/lanzar-en-miami-y-nueva-york.html', 'pt/lancar-em-miami-e-nova-york.html', 'es/leer-el-ritmo-de-ventas.html', 'pt/ler-o-ritmo-de-vendas.html', 'es/liberar-inventario-en-un-edificio-nuevo.html', 'pt/liberar-estoque-em-um-edificio-novo.html', 'es/que-debe-medir-un-informe-semanal.html', 'pt/o-que-um-relatorio-semanal-deve-medir.html', 'es/trabajar-con-corredores-externos.html', 'pt/trabalhar-com-corretores-externos.html', 'es/privacidad.html', 'pt/privacidade.html', 'es/terminos.html', 'pt/termos.html', 'es/seleccion.html', 'pt/selecao.html', 'es/sitio-del-proyecto.html', 'pt/site-do-projeto.html'];
  for (const p of pages) {
    // (a template's content is inert, apart from the page, so the not-found page's Spanish and Portuguese copies are left out)
    const ids = [...readFileSync(p, 'utf8').replace(/<template\b[\s\S]*?<\/template>/g, '').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((v, i) => ids.indexOf(v) !== i), `${p} repeats an id`).toEqual([]);
  }
});

// A note's dates are written in five places. They must agree: the date on the page, the share tags, the structured
// data and the feed say the same published and revised days, and the sitemap never claims an older change.
test('journal dates agree everywhere they are written', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const feed = readFileSync('journal/feed.xml', 'utf8');
  const sitemap = readFileSync('sitemap.xml', 'utf8');
  const notes = ['buying-pre-construction-florida.html', 'buying-new-construction-florida.html', 'buying-pre-construction-new-york.html', 'buying-new-construction-new-york.html', 'launch-price-and-the-pre-sale-threshold.html', 'what-a-weekly-sales-report-should-measure.html', 'launching-in-miami-and-new-york.html', 'buying-pre-construction-texas.html', 'buying-new-construction-texas.html', 'buying-pre-construction-california.html', 'buying-new-construction-california.html', 'deposit-escrow-for-new-condominiums.html', 'reading-the-pace-of-sales.html', 'working-with-outside-brokers.html', 'releasing-inventory-in-a-new-building.html'];
  for (const n of notes) {
    const html = readFileSync('journal/' + n, 'utf8');
    const url = 'https://centamont.com/journal/' + n;
    const og = (p) => (html.match(new RegExp(`<meta property="article:${p}" content="([^"]+)"`)) || [])[1];
    const ld = JSON.parse((html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]);
    const article = ld['@graph'].find((x) => x['@type'] === 'Article');
    const meta = (html.match(/<div class="meta">([\s\S]*?)<\/div>/) || [])[1] || '';
    const times = [...meta.matchAll(/<time datetime="([^"]+)">/g)].map((m) => m[1]);
    const shownPublished = times[0];
    const shownRevised = /Revised <time/.test(meta) ? times[times.length - 1] : times[0];
    const entry = feed.split('<entry>').find((e) => e.includes(`<id>${url}</id>`)) || '';
    const feedPublished = (entry.match(/<published>(\d{4}-\d\d-\d\d)/) || [])[1];
    const feedUpdated = (entry.match(/<updated>(\d{4}-\d\d-\d\d)/) || [])[1];
    const lastmod = (sitemap.match(new RegExp(`<loc>${url.replace(/\./g, '\\.')}</loc><lastmod>([^<]+)</lastmod>`)) || [])[1];
    expect(shownPublished, `${n}: page date`).toBeTruthy();
    for (const [where, v] of [['article:published_time', og('published_time')], ['JSON-LD datePublished', article.datePublished], ['feed published', feedPublished]])
      expect(v, `${n}: ${where}`).toBe(shownPublished);
    for (const [where, v] of [['article:modified_time', og('modified_time')], ['JSON-LD dateModified', article.dateModified], ['feed updated', feedUpdated]])
      expect(v, `${n}: ${where}`).toBe(shownRevised);
    expect(lastmod, `${n}: sitemap lastmod`).toBeTruthy();
    expect(lastmod >= shownRevised, `${n}: sitemap lastmod ${lastmod} is older than the revision ${shownRevised}`).toBe(true);
  }
});

// Opening the menu on a tablet and then widening the window (or turning the tablet) must not leave the page frozen.
test('the menu lets go when the window widens past it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'resizes a desktop window');
  await page.setViewportSize({ width: 1000, height: 1300 });
  await page.goto('/privacy.html');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('html')).toHaveClass(/menu-open/);
  await page.setViewportSize({ width: 1300, height: 1000 });
  await expect(page.locator('html')).not.toHaveClass(/menu-open/);
  expect(await page.evaluate(() => document.querySelector('main').inert)).toBe(false);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
});

// WCAG 2.2.2: the hero tower orbits on its own, so phones need the pause switch too. It waits in the open menu.
test('phones can pause the motion from the menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  await expect(page.locator('#motionBtn')).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  // it sits in the menu's keyboard loop: from the last link, Tab reaches it
  await page.locator('nav.main a').last().focus();
  // (past the three language links, which head the open menu)
  for (let i = 0; i < 4 && !(await page.locator('#motionBtn').evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(page.locator('#motionBtn')).toBeFocused();
  await page.locator('#motionBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('#motionBtn')).toHaveAttribute('aria-pressed', 'true');
});

// Reduced motion: final states at once. Nothing on the page keeps animating (the scroll-linked reading bar aside).
test('reduced motion leaves nothing running', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const sel of ['.facade', '#chart']) {
    await page.locator(sel).scrollIntoViewIfNeeded();
    await expect(page.locator(sel)).toHaveClass(/\bin\b/);
  }
  // On a phone the motion switch fades in at the foot of the open menu, so open it too.
  if (isMobile) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.locator('#motionBtn')).toBeVisible();
  }
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName || a.constructor.name))).toEqual([]);
});

// Header switches, scrolling and the page's own script hygiene (batch 4 details).
test.describe('switches and script hygiene', () => {
  // The night-mode switch keeps one name and reports its state; with no choice stored it follows the system.
  test('night mode reports its state and follows the system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/privacy.html');
    const night = page.getByRole('button', { name: 'Night mode' });
    await expect(night).toHaveAttribute('aria-pressed', 'false');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    await night.click();
    await expect(night).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  // Pausing motion also stops smooth scrolling, and a keyboard press lands back on the switch after the reload.
  test('pausing motion makes scrolling instant and keeps focus', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the switch sits in the menu on phones; covered above');
    await page.goto('/privacy.html');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('smooth');
    await page.locator('#motionBtn').focus();
    await Promise.all([page.waitForEvent('load'), page.keyboard.press('Enter')]);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
    await expect(page.locator('#motionBtn')).toBeFocused();
    await expect(page.locator('#motionBtn')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#motionBtn')).toHaveAttribute('aria-label', 'Pause motion');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  });

  // Trusted Types are enforced: no page script may hand a string to the HTML parser.
  test('the HTML parser only takes markup from the page itself', async ({ page }) => {
    const violations = [];
    page.on('console', (m) => /Trusted Type|Content Security Policy/i.test(m.text()) && violations.push(m.text()));
    await page.goto('/');
    expect(await page.evaluate(() => { try { document.createElement('div').innerHTML = '<b>x</b>'; return 'parsed'; } catch (e) { return e.name; } })).toBe('TypeError');
    // the curve's sentence is set as text; moving the slider leaves no markup behind
    await page.locator('#cvPrice').scrollIntoViewIfNeeded();
    await page.locator('#cvPrice').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#cvSay')).toContainText('percent at par');
    expect(await page.locator('#cvSay *').count()).toBe(0);
    expect(violations).toEqual([]);
  });
});

// Print shows every answer from the stylesheet alone, before (or without) the script opening them.
test.describe('printing without the script', () => {
  test.use({ javaScriptEnabled: false });
  test('every question prints with its answer', async ({ page }) => {
    await page.goto('/');
    await page.emulateMedia({ media: 'print', reducedMotion: 'no-preference' });
    const rows = await page.$$eval('.faq details', (ds) => ds.map((d) => [d.getBoundingClientRect().height, d.querySelector('summary').getBoundingClientRect().height]));
    expect(rows.length).toBeGreaterThan(0);
    for (const [row, summary] of rows) expect(row).toBeGreaterThan(summary + 20);
  });
});

// Every published page, read from sitemap.xml so a new page is covered the day it is listed, plus the 404.
test.describe('every page in the sitemap', () => {
  const pages = [...readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/centamont\.com(\/[^<]*)<\/loc>/g)]
    .map((m) => m[1]).concat('/404.html');

  for (const path of pages) {
    test(`${path} renders cleanly`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expect(page.locator('body')).not.toContainText(/\[[A-Z][^\]]*\]/);
      expect(await page.evaluate(() => (document.body.innerText.match(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\uE000-\uF8FF]|\uDB40[\uDC00-\uDC7F]/g) || []).length)).toBe(0);
      // a mistyped entity leaves its name on screen ("nbsp;financed."), and a list item opened inside another one
      // leaves the parser holding loose text or a list item directly inside a list item
      await expect(page.locator('body')).not.toContainText(/\b(nbsp|amp|rsquo|lsquo|rdquo|ldquo|mdash|ndash|hellip|thinsp);/);
      expect(await page.evaluate(() => [...document.querySelectorAll('ul, ol')].flatMap((l) => [...l.childNodes]
        .filter((n) => n.nodeType === 1 ? !['LI', 'SCRIPT', 'TEMPLATE'].includes(n.nodeName) : n.nodeType === 3 && n.textContent.trim())
        .map((n) => (n.textContent || '').trim().slice(0, 60)))
        .concat([...document.querySelectorAll('li > li')].map((n) => 'li in li: ' + n.textContent.trim().slice(0, 60))))).toEqual([]);
      // a drawing of a building always says it is an illustration
      const label = { es: 'Ilustración, no un proyecto real', 'pt-BR': 'Ilustração, não um projeto real' }[await page.locator('html').getAttribute('lang')] || 'Illustration, not a real project';
      for (const cap of await page.locator('figure.elev figcaption').all()) await expect(cap).toContainText(label);
      await page.mouse.wheel(0, 4000);
      await page.waitForTimeout(300);
      expect(errors).toEqual([]);
    });
  }

  // Every page is read whole, no text cut off by the box that holds it, and checked against the accessibility guidelines
  // (WCAG 2.2 AA) by axe: on a computer by day and by night, on a phone by day. Motion is reduced so the drawings stand
  // at rest, not caught mid-fade.
  for (const path of pages) {
    test(`${path} reads whole and passes the accessibility check`, async ({ page, isMobile }) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
      await page.goto(path);
      await page.waitForTimeout(300);
      expect(await clippedText(page)).toEqual([]);
      const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
      const check = async (when) => {
        const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
        expect(violations.map((v) => `${when} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      };
      await check('day');
      // and on the smallest phones in use, 320 wide, where drawings sized for legibility leave their labels least room
      if (isMobile) {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.waitForTimeout(300);
        expect(await clippedText(page)).toEqual([]);
        return;
      }
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
      await page.waitForTimeout(500);
      await check('night');
    });
  }

  test('every internal link on every page lands on a real page and section', async ({ page, request }, info) => {
    test.skip(info.project.name !== 'desktop', 'the same links on every device, so once');
    test.setTimeout(180000);
    const bodies = new Map();
    const get = async (p) => { if (!bodies.has(p)) { const r = await request.get(p); bodies.set(p, [r.status(), await r.text()]); } return bodies.get(p); };
    for (const path of pages) {
      await page.goto(path);
      const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.href).filter((h) => h.startsWith(location.origin)));
      for (const href of new Set(hrefs)) {
        const url = new URL(href);
        const [status, html] = await get(url.pathname);
        expect(status, `${path} -> ${href}`).toBe(200);
        if (url.hash.length > 1) expect(html, `${path} -> ${href}`).toContain(`id="${url.hash.slice(1)}"`);
      }
    }
  });

  // The smallest phones in use are 320 wide, and a short screen is where sticky drawings and bars run out of room.
  test('no page scrolls sideways on a 320 x 640 phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone only');
    // every page in turn, more than a hundred in three languages, so the walk gets more than the default half minute
    test.setTimeout(180000);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of pages) {
      await page.goto(path);
      await page.mouse.wheel(0, 2000);
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, menu: document.querySelector('.menu-btn').getBoundingClientRect().right }));
      expect(r.over, path).toBeLessThanOrEqual(0);
      expect(r.menu, path).toBeLessThanOrEqual(320);
    }
  });

  // With motion reduced the story's drawing changes stage without animating; a jump from past the story back to
  // its start must still bring the first stage back, not leave the last one beside step 01.
  test('a jump back to the story shows its first stage with reduced motion', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const [y0, y1] = await page.evaluate(() => [document.getElementById('developers').offsetTop, document.getElementById('markets').offsetTop]);
    for (let y = y0; y <= y1; y += 160) { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(25); }
    await expect(page.locator('#stageName')).not.toHaveText('First sketch');
    await page.locator('#top .row a[href="#developers"]').dispatchEvent('click');
    await expect(page.locator('#stageName')).toHaveText('First sketch');
  });

  test('the empty lot on the 404 stays inside its cell', async ({ page }) => {
    await page.goto('/404.html');
    const [fig, cell] = await page.evaluate(() => [document.querySelector('.vacant'), document.querySelector('.lot .wrap')].map((e) => { const r = e.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY }; }));
    expect(fig.top).toBeGreaterThanOrEqual(cell.top - 1);
    expect(fig.bottom).toBeLessThanOrEqual(cell.bottom + 1);
  });

  // A larger browser text size (and text-only zoom) folds the sections into the menu instead of pushing the header
  // controls off the screen, and the hidden skip link stays wholly above it.
  test('larger default text folds the nav into the menu', async ({ page, browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name !== 'desktop', 'sets the default text size through Chromium');
    await page.setViewportSize({ width: 1440, height: 900 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Page.enable');
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await page.goto('/report.html');
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
    const [over, skipBottom] = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector('.skip').getBoundingClientRect().bottom]);
    expect(over).toBe(0);
    expect(skipBottom).toBeLessThan(0);
  });
});

// The developer and markets pages set their sections as ruled rows; a stylesheet change that drops those rules would
// leave them as bare stacked text, so the grid itself is checked.
test('the developer and markets pages keep their ruled rows', async ({ page }) => {
  for (const path of ['/developers.html', '/markets.html', '/es/desarrolladores.html', '/pt/incorporadoras.html', '/es/mercados.html', '/pt/mercados.html']) {
    await page.goto(path);
    await expect(page.locator('.co-row').first()).toHaveCSS('display', 'grid');
  }
});

// Every page's header names the same places: Developers and Private clients are the two pages of the practice (in the
// page's own language), and Contact is the page's own letter where it has one, the home page's letter everywhere else.
test('the header leads Developers and Private clients to their pages on every page', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  const own = { en: ['/developers.html', '/private-clients.html', '/'], es: ['/es/desarrolladores.html', '/es/clientes-privados.html', '/es/'], pt: ['/pt/incorporadoras.html', '/pt/clientes-privados.html', '/pt/'] };
  const letters = ['developers.html', 'private-clients.html', 'es/desarrolladores.html', 'es/clientes-privados.html', 'pt/incorporadoras.html', 'pt/clientes-privados.html'];
  for (const p of pages) {
    const html = readFileSync(p, 'utf8');
    const nav = html.match(/<nav class="main"[\s\S]*?<\/nav>/)[0];
    const links = [...nav.replace(/<div class="mk">[\s\S]*?<\/div><\/div>/, '').matchAll(/<a[^>]* href="([^"]*)"[^>]*>([^<]*)</g)];
    const at = (href) => new URL(href, 'https://centamont.com/' + p).pathname.replace(/index\.html$/, '');
    const [dev, pc, home] = own[p.startsWith('es/') ? 'es' : p.startsWith('pt/') ? 'pt' : 'en'];
    expect(at(links[1][1]), `${p}: ${links[1][2]}`).toBe(dev);
    expect(at(links[2][1]), `${p}: ${links[2][2]}`).toBe(pc);
    const contact = links[links.length - 1][1];
    expect(contact.endsWith('#contact'), p).toBe(true);
    expect(at(contact), `${p}: Contact`).toBe(letters.includes(p) ? '/' + p : home);
    if (letters.includes(p)) expect(html, p).toContain('id="contact"');
  }
});

// On a Spanish or Portuguese page, every link in the menu, the footer or the path that leads to a page only in English
// is marked, for the browser (hreflang) and for the reader (a small EN, and "in English" for a screen reader).
test('Spanish and Portuguese menus and footers mark their English-only links', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['es/', 'pt/'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.html')).map((f) => d + f));
  for (const p of pages) {
    const html = readFileSync(p, 'utf8');
    const parts = [/<nav class="main"[\s\S]*?<\/nav>/, /<footer>[\s\S]*?<\/footer>/, /<nav class="crumbs"[\s\S]*?<\/nav>/].map((r) => (html.match(r) || [''])[0]).join('');
    for (const m of parts.matchAll(/<a href="(\/[^"]*)"([^>]*)>([\s\S]*?)<\/a>/g)) {
      const [, href, attrs, body] = m;
      if (href === '/' || /^\/(es|pt)\//.test(href) || / lang="/.test(attrs)) continue;
      expect(attrs, `${p}: ${href}`).toContain('hreflang="en"');
      expect(body, `${p}: ${href}`).toContain('class="en-tag"');
    }
  }
});

// And in the reading itself: a link in the body of a Spanish or Portuguese page that leads to a page only in English is
// marked the same way, or, on a card that names its language in its own small print ("En inglés"), carries hreflang.
test('Spanish and Portuguese pages mark their English-only links in the body', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['es/', 'pt/'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.html')).map((f) => d + f));
  for (const p of pages) {
    const main = (readFileSync(p, 'utf8').match(/<main[\s\S]*?<\/main>/) || [''])[0];
    for (const m of main.matchAll(/<a\s([^>]*?)href="(\/[^"]*)"([^>]*)>([\s\S]*?)<\/a>/g)) {
      const [, pre, href, post, body] = m;
      if (href === '/' || /^\/(es|pt)\//.test(href)) continue;
      expect(pre + post, `${p}: ${href}`).toContain('hreflang="en"');
      expect(/class="en-tag"|En(&nbsp;| )inglés|Em(&nbsp;| )inglês/.test(body), `${p}: ${href}`).toBe(true);
    }
  }
});

// The not-found page's Spanish and Portuguese menus and footers lead to the Spanish and Portuguese page wherever one
// exists (an English page names its twins in its hreflang alternates), and mark the rest as English.
test('the not-found page sends each language to its own pages', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const html = readFileSync('404.html', 'utf8');
  const twin = (href, lang) => {
    const f = href.replace(/^\//, '').replace(/#.*$/, '') || 'index.html';
    let src = ''; try { src = readFileSync(f, 'utf8'); } catch (e) { return null; }
    const m = src.match(new RegExp('<link rel="alternate" hreflang="' + (lang === 'pt' ? 'pt-BR' : 'es') + '" href="https://centamont.com([^"]*)"'));
    return m ? m[1] : null;
  };
  for (const lang of ['es', 'pt']) {
    const t = html.match(new RegExp('<template id="nf-' + lang + '">([\\s\\S]*?)</template>'))[1];
    for (const m of t.matchAll(/<a\s[^>]*?href="(\/[^"#]*)[^"]*"([^>]*)>/g)) {
      const href = m[1];
      if (href === '/' || href.startsWith('/' + lang + '/') || / lang="/.test(m[0])) continue;
      expect(twin(href, lang), `nf-${lang}: ${href} has a ${lang} page`).toBe(null);
      expect(m[0], `nf-${lang}: ${href}`).toContain('hreflang="en"');
    }
  }
});

// GitHub Pages answers every missing address with /404.html; under /es/ or /pt/ the page reads in that language, and
// in any language it offers the practice's four ways in.
test('the not-found page answers in the language of the address', async ({ page }) => {
  const body = readFileSync('404.html');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [path, lang, h1, dev] of [['/es/no-existe', 'es', 'Esta página nunca se construyó.', '/es/desarrolladores.html'], ['/pt/nao-existe', 'pt-BR', 'Esta página nunca foi construída.', '/pt/incorporadoras.html'], ['/no-such-page', 'en', 'This page was never built.', '/developers.html']]) {
    await page.route('**' + path, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('h1')).toHaveText(h1);
    await expect(page.locator('.ways a')).toHaveCount(4);
    await expect(page.locator('.ways a').first()).toHaveAttribute('href', dev);
    await expect(page.locator('header nav.main > a').nth(1)).toHaveAttribute('href', dev);
    expect(await page.locator('[id]').evaluateAll((els) => els.map((e) => e.id).filter((v, i, a) => a.indexOf(v) !== i))).toEqual([]);
  }
  expect(errors).toEqual([]);
});

// The share cards stay small enough for a messaging app to show them, the descriptions short enough for a search result,
// and no image is both lazy and first in line (lazy loading hides it from the preload scanner, so the priority does nothing).
test('share cards, descriptions and the first image stay within their limits', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  for (const p of pages) {
    const html = readFileSync(p, 'utf8');
    const img = (html.match(/<meta property="og:image" content="https:\/\/centamont\.com\/([^"?]*)/) || [])[1];
    if (img) expect(statSync(img).size, `${p}: ${img}`).toBeLessThanOrEqual(250 * 1024);
    const d = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    if (d) expect(d.replace(/&[a-z#0-9]+;/g, '.').length, `${p}: description`).toBeLessThanOrEqual(160);
    for (const tag of html.matchAll(/<img\b[^>]*>/g)) expect(/fetchpriority="high"/.test(tag[0]) && /loading="lazy"/.test(tag[0]), `${p}: ${tag[0].slice(0, 80)}`).toBe(false);
  }
});

// Every sheet of the set carries a share card of its own, drawn by tools/og-pages.mjs (or og-markets.mjs, og.mjs), in its
// own language; the home's card (og.jpg, by tools/og-home.mjs) is also the general card, kept for the general sheets
// (privacy, terms) and the vacant lot.
test('every sheet of the set has a share card of its own', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const pages = ['', 'journal/', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  const general = ['privacy.html', 'terms.html', '404.html', 'es/privacidad.html', 'pt/privacidade.html', 'es/terminos.html', 'pt/termos.html'];
  for (const p of pages.filter((p) => !general.includes(p))) {
    const html = readFileSync(p, 'utf8');
    const img = (html.match(/<meta property="og:image" content="https:\/\/centamont\.com\/([^"?]*)/) || [])[1];
    expect(img, `${p}: og:image`).toBeTruthy();
    if (!/(^|\/)index\.html$/.test(p) || p.startsWith('journal/')) expect(img, `${p}: uses the general card`).not.toMatch(/(^|\/)og\.jpg$/);
    if (/^(es|pt)\//.test(p)) expect(img.startsWith(p.slice(0, 3)), `${p}: ${img} is not in its language`).toBe(true);
  }
});

// The developer notes read in sequence: from the newest, each one's Next note leads on until every note is read.
test('every developer note is reached by following Next from the newest', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'file check, once');
  const index = readFileSync('journal/index.html', 'utf8');
  const list = index.slice(index.indexOf('id="developer-notes"'), index.indexOf('id="buyer-guides"'));
  const notes = [...list.matchAll(/<li><a href="([^"]+\.html)"/g)].map((m) => m[1]);
  expect(notes.length).toBeGreaterThan(3);
  const seen = [];
  for (let n = notes[0]; n && notes.includes(n) && !seen.includes(n);) {
    seen.push(n);
    n = (readFileSync('journal/' + n, 'utf8').match(/<a class="next" href="([^"]+)"/) || [])[1];
  }
  expect([...seen].sort()).toEqual([...notes].sort());
});

// On a wide screen a market's neighborhoods stand in a column whose captions hang into the margin: nothing scrolls, so
// it is no tab stop. On a phone the row scrolls sideways and takes the focus.
test('the neighborhoods are a tab stop only where they scroll', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own widths');
  for (const [w, stop] of [[1440, false], [390, true]]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/new-york.html');
    await page.waitForLoadState('load');
    expect(await page.locator('.hoods').first().getAttribute('tabindex'), `${w}px`).toBe(stop ? '0' : null);
  }
});

// The market films load as they come into view: a phone takes the 960px cut, a wider window the full one, and a visitor
// saving data keeps the still. The opener's still is fetched first.
test('the films fit the screen and wait for a visitor saving data', async ({ page, isMobile }) => {
  for (const path of ['/new-york.html', '/es/sur-de-florida.html']) {
    await page.goto(path);
    await expect(page.locator('.opener img')).toHaveAttribute('fetchpriority', 'high');
    await page.locator('video.loop').scrollIntoViewIfNeeded();
    await expect(page.locator('video.loop source')).toHaveCount(2);
    for (const src of await page.locator('video.loop source').evaluateAll((s) => s.map((e) => e.getAttribute('src')))) {
      expect(src.includes('-960.'), `${path} ${src}`).toBe(isMobile);
    }
  }
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true, effectiveType: '4g' }) }));
  await page.goto('/new-york.html');
  await page.locator('video.loop').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await expect(page.locator('video.loop source')).toHaveCount(0);
});

// Without scripts the Markets list never opens, but it still hangs hidden from the header: it must not reach past the
// window on a wide screen, where the longer Spanish and Portuguese lists once made the page scroll sideways.
test('without scripts no page scrolls sideways on a wide screen', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop widths only');
  test.setTimeout(120000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false, baseURL: info.project.use.baseURL });
  const page = await ctx.newPage();
  const pages = ['', 'es/', 'pt/'].flatMap((d) => readdirSync(d || '.').filter((f) => f.endsWith('.html')).map((f) => d + f));
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of pages) {
      await page.goto('/' + path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
  await ctx.close();
});
