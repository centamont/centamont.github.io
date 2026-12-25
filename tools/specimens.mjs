// The three specimen pictures under "What you receive" on the developers page (and its Spanish and Portuguese twins):
// the price list, the project site and the weekly report, each lifted from its own specimen page as it stands today, so
// when a sheet changes, running this again redraws its picture. Each is a 4:3 crop from the top of its sheet, read at
// 1100 wide and twice over, in its finished state (motion reduced), then written at 960 and 480 wide as AVIF, WebP and
// JPEG (Pillow does the scaling and the encoding). Run it from the repo root:
//   node tools/specimens.mjs              writes every picture below
//   node tools/specimens.mjs price        writes only the pictures whose name holds one of the words given
import { existsSync, readFileSync, statSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const VW = 1100;
// the picture, its page, the frame it is cut around (a selector on the page; the first match), and how far the crop
// stands clear of that frame
const SHOTS = [
  { out: 'specimen-weekly-report', page: 'report.html', sel: '.sheet-rp' },
  { out: 'specimen-weekly-report-es', page: 'es/informe-semanal.html', sel: '.sheet-rp' },
  { out: 'specimen-weekly-report-pt', page: 'pt/relatorio-semanal.html', sel: '.sheet-rp' },
  { out: 'specimen-price-list', page: 'report.html', sel: '.sheet-rp.px' },
  { out: 'specimen-price-list-es', page: 'es/informe-semanal.html', sel: '.sheet-rp.px' },
  { out: 'specimen-price-list-pt', page: 'pt/relatorio-semanal.html', sel: '.sheet-rp.px' },
  { out: 'specimen-project-site', page: 'project-site.html', sel: '.ps-site' },
];
const PAD = 24;

async function chromiumLib() {
  try { return (await import('@playwright/test')).chromium; } catch {}
  const dirs = [...(process.env.NODE_PATH || '').split(':').filter(Boolean), '/opt/node22/lib/node_modules'];
  for (const d of dirs) for (const name of ['@playwright/test', 'playwright']) {
    try { return createRequire(join(d, 'noop.js'))(name).chromium; } catch {}
  }
  throw new Error('Playwright not found: run `npm ci`, or set NODE_PATH to a folder that holds playwright');
}
async function launch(chromium) {
  try { return await chromium.launch(); } catch (e) {
    if (existsSync('/opt/pw-browsers/chromium')) return chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
    throw e;
  }
}

// ---- a static server for the repo (the es/ and pt/ pages link their sheets from the site root)
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = resolve(ROOT, '.' + p);
  if (!f.startsWith(ROOT + sep) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const want = process.argv.slice(2);
const shots = SHOTS.filter((s) => !want.length || want.some((w) => s.out.includes(w) || s.page.includes(w)));
const tmp = mkdtempSync(join(tmpdir(), 'specimens-'));
const browser = await launch(await chromiumLib());
const ctx = await browser.newContext({ viewport: { width: VW, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce', bypassCSP: true });
const jobs = [];
for (const s of shots) {
  const page = await ctx.newPage();
  await page.goto(BASE + s.page, { waitUntil: 'load' });
  // no header over the sheet; every drawing that waits for the reader stands drawn
  await page.addStyleTag({ content: 'header.site{visibility:hidden!important}' });
  await page.evaluate(() => document.querySelectorAll('[data-draw]').forEach((e) => e.classList.add('in')));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  const box = await page.locator(s.sel).first().boundingBox();
  const w = box.width + 2 * PAD, h = Math.round(w * 3 / 4);
  const png = join(tmp, s.out + '.png');
  await page.screenshot({ path: png, fullPage: true, clip: { x: box.x - PAD, y: box.y - PAD, width: w, height: h } });
  jobs.push([png, s.out]);
  await page.close();
}
await browser.close();
server.close();

// Pillow scales each crop to 960 and 480 wide and writes the three formats the page's <picture> offers
const py = `
import sys
from PIL import Image
for png, out in zip(sys.argv[1::2], sys.argv[2::2]):
    im = Image.open(png).convert('RGB')
    for w in (960, 480):
        r = im.resize((w, w * 3 // 4), Image.LANCZOS)
        base = 'media/%s-%d' % (out, w)
        r.save(base + '.jpg', quality=84, progressive=True)
        r.save(base + '.webp', quality=82, method=6)
        r.save(base + '.avif', quality=62)
        print(base)
`;
process.stdout.write(execFileSync('python3', ['-I', '-c', py, ...jobs.flat()], { cwd: ROOT }).toString());
rmSync(tmp, { recursive: true, force: true });
