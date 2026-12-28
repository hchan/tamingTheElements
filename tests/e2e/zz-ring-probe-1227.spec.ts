import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { waitForArena } from './support/wait';

// TEMPORARY (focus-ring-foe-label-1227): reports how much of each hero tile's focus ring is cut or covered, and takes pictures. Deleted after use.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
test.describe.configure({ timeout: 600_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const MEASURE = `(() => {
  const t = document.activeElement;
  if (!t || !t.matches('.heroTile')) return null;
  const extent = (el) => {
    const s = getComputedStyle(el);
    const clear = s.outlineColor === 'transparent' || /, 0\\)$/.test(s.outlineColor);
    const outline = s.outlineStyle !== 'none' && !clear ? parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset) : 0;
    let shadow = 0;
    if (s.boxShadow !== 'none') for (const part of s.boxShadow.split(/,(?![^(]*\\))/)) {
      if (part.includes('inset')) continue;
      const n = (part.replace(/rgba?\\([^)]*\\)/, '').match(/-?[\\d.]+px/g) || []).map(parseFloat);
      if ((n[2] || 0) === 0) shadow = Math.max(shadow, n[3] || 0);
    }
    return { outline, shadow, all: Math.max(outline, shadow) };
  };
  const e = extent(t);
  const r = t.getBoundingClientRect();
  const ring = { l: r.left - e.all, t: r.top - e.all, r: r.right + e.all, b: r.bottom + e.all };
  const cuts = [];
  const cut = (name, box, x, y) => {
    const d = { l: x ? box.l - ring.l : 0, r: x ? ring.r - box.r : 0, t: y ? box.t - ring.t : 0, b: y ? ring.b - box.b : 0 };
    for (const k of Object.keys(d)) if (d[k] > 0.5) cuts.push(name + ':' + k + '=' + d[k].toFixed(1));
  };
  for (let a = t.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
    const s = getComputedStyle(a);
    const x = s.overflowX !== 'visible', y = s.overflowY !== 'visible';
    if (!x && !y) continue;
    const q = a.getBoundingClientRect();
    cut(a.className || a.id, { l: q.left + a.clientLeft, t: q.top + a.clientTop, r: q.left + a.clientLeft + a.clientWidth, b: q.top + a.clientTop + a.clientHeight }, x, y);
  }
  cut('viewport', { l: 0, t: 0, r: innerWidth, b: innerHeight }, true, true);
  const z = (el) => { const v = getComputedStyle(el).zIndex; return v === 'auto' ? 0 : Number(v); };
  for (const o of t.parentElement.children) {
    if (o === t || getComputedStyle(o).position === 'static') continue;
    if (!(z(o) > z(t) || (z(o) === z(t) && (t.compareDocumentPosition(o) & 4)))) continue;
    const q = o.getBoundingClientRect(), oe = extent(o).all;
    const w = Math.min(ring.r, q.right + oe) - Math.max(ring.l, q.left - oe);
    const h = Math.min(ring.b, q.bottom + oe) - Math.max(ring.t, q.top - oe);
    if (w > 0.5 && h > 0.5) cuts.push('covered-by:' + (o.dataset.hero || o.className) + '=' + Math.min(w, h).toFixed(1));
  }
  return { hero: t.dataset.hero, visible: t.matches(':focus-visible'), ring: e, cuts };
})()`;

interface Row { hero: string; visible: boolean; ring: { outline: number; shadow: number; all: number }; cuts: string[] }

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

async function walk(page: Page, root: string, contrast: boolean): Promise<Record<string, unknown>> {
  await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: '${String(contrast)}', reduceMotion: 'true' })`);
  const tiles = page.locator(`${root} .heroGrid .heroTile`);
  const count = await tiles.count();
  await tiles.first().focus();
  await page.keyboard.press('Shift+Tab');
  const rows: Row[] = [];
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < count; i++) {
      if (key === 'Tab' || i > 0) await page.keyboard.press(key);
      await frames(page);
      const m = await page.evaluate<Row | null>(MEASURE);
      if (m) rows.push(m);
      if (key === 'Tab' && (i === 0 || i === count - 1)) {
        await page.screenshot({ path: `${DIR}/ring-${root.slice(1)}-${contrast ? 'hc' : 'normal'}-${i === 0 ? 'first' : 'last'}.png` });
      }
    }
  }
  return { count, measured: rows.length, ring: rows[0]?.ring, notVisible: rows.filter((r) => !r.visible).length, bad: rows.filter((r) => r.cuts.length > 0).map((r) => `${r.hero} ${r.cuts.join(' ')}`) };
}

test('probe: hero tile focus ring', async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  const out: Record<string, unknown> = {};
  for (const [hash, root] of [['arcade', '#arcadePick'], ['tour', '#tourPick']] as const) {
    await page.goto(`${START}&ff=arcade#${hash}`);
    await page.locator(`${root} .heroGrid .heroTile`).first().waitFor();
    for (const contrast of [false, true]) {
      const r = await walk(page, root, contrast);
      out[`${hash}-${contrast ? 'hc' : 'normal'}`] = r;
      console.log(`RINGPROBE ${hash} hc=${String(contrast)} ${JSON.stringify(r)}`);
    }
  }
  writeFileSync(`${DIR}/ring-report.json`, JSON.stringify(out, null, 1));
});

for (const contrast of [false, true]) {
  test(`probe: FOE label ${contrast ? 'high contrast' : 'normal'}`, async ({ page }) => {
    mkdirSync(DIR, { recursive: true });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('kindrel');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    if (contrast) await page.evaluate(`document.documentElement.dataset.highContrast = 'true'`);
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`window.__TTE__.arena.step(200)`);
    await frames(page);
    const tag = contrast ? 'hc' : 'normal';
    await page.screenshot({ path: `${DIR}/foe-${tag}.png` });
    await page.screenshot({ path: `${DIR}/foe-${tag}-crop.png`, clip: { x: 640, y: 0, width: 640, height: 90 } });
  });
}
