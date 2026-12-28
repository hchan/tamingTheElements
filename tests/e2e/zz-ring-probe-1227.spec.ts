import { mkdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// TEMPORARY (focus-ring-foe-label-1227): after-fix pictures. Deleted after use.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
test.describe.configure({ timeout: 300_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('after: hero tile focus ring', async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  for (const [hash, root] of [['arcade', '#arcadePick'], ['tour', '#tourPick']] as const) {
    await page.goto(`${START}&ff=arcade#${hash}`);
    const tiles = page.locator(`${root} .heroGrid .heroTile`);
    await tiles.first().waitFor();
    for (const contrast of [false, true]) {
      await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: '${String(contrast)}', reduceMotion: 'true' })`);
      const tag = `${hash}-${contrast ? 'hc' : 'normal'}`;
      for (const [name, i] of [['first', 0], ['lastrow', 18]] as const) {
        await tiles.nth(i).focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await frames(page);
        await page.screenshot({ path: `${DIR}/after-ring-${tag}-${name}.png` });
      }
    }
  }
});

for (const contrast of [false, true]) {
  test(`after: FOE label ${contrast ? 'high contrast' : 'normal'}`, async ({ page }) => {
    mkdirSync(DIR, { recursive: true });
    await page.goto(`${START}&ff=arcade#settings`);
    if (contrast) {
      await page.getByLabel('High contrast').check();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await waitFor(page, 'main menu mounted', `window.__TTE__.state().mountedRoute === '#main'`);
    }
    await page.evaluate(`window.location.hash = '#arcade'`);
    await page.getByLabel('Your race').selectOption('kindrel');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    expect(await page.evaluate<string>(`String(document.documentElement.dataset.highContrast)`)).toBe(String(contrast));
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`window.__TTE__.arena.step(200)`);
    await frames(page);
    const tag = contrast ? 'hc' : 'normal';
    await page.screenshot({ path: `${DIR}/after-foe-${tag}.png` });
    await page.screenshot({ path: `${DIR}/after-foe-${tag}-crop.png`, clip: { x: 640, y: 0, width: 640, height: 90 } });
  });
}

// One picture for docs/qa: the FOE header (normal) over the high-contrast focused first tile and its neighbours.
test('after: combined picture', async ({ page }) => {
  await page.goto(`${START}&ff=arcade#arcade`);
  const tiles = page.locator('#arcadePick .heroGrid .heroTile');
  await tiles.first().waitFor();
  await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: 'true', reduceMotion: 'true' })`);
  await tiles.first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await frames(page);
  const ring = await page.screenshot({ clip: { x: 280, y: 206, width: 440, height: 100 } });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('kindrel');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(200)`);
  await frames(page);
  const foe = await page.screenshot({ clip: { x: 840, y: 0, width: 440, height: 80 } });
  const src = (b: Buffer): string => `data:image/png;base64,${b.toString('base64')}`;
  await page.setContent(`<body style="margin:0;background:#000;width:880px"><img style="display:block;width:880px" src="${src(foe)}"><img style="display:block;width:880px;margin-top:8px" src="${src(ring)}"></body>`);
  await page.setViewportSize({ width: 880, height: 368 });
  await page.screenshot({ path: `${DIR}/after-combined.png` });
  expect(readFileSync(`${DIR}/after-combined.png`).length).toBeGreaterThan(1000);
});
interface Ring { hero: string; visible: boolean; reach: number; hidden: string[] }
const MEASURE_RING = `(() => {
  const t = document.activeElement;
  const reach = (el) => {
    const s = getComputedStyle(el);
    const clear = s.outlineStyle === 'none' || s.outlineColor === 'transparent' || /^rgba\\(.*, 0\\)$/.test(s.outlineColor);
    return clear ? 0 : parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
  };
  const r = t.getBoundingClientRect(), n = reach(t);
  const ring = { left: r.left - n, top: r.top - n, right: r.right + n, bottom: r.bottom + n };
  const hidden = [];
  for (let a = t.parentElement; a && a !== document.body; a = a.parentElement) {
    const s = getComputedStyle(a);
    if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
    const q = a.getBoundingClientRect(), left = q.left + a.clientLeft, top = q.top + a.clientTop;
    if (ring.left < left - 0.5 || ring.top < top - 0.5 || ring.right > left + a.clientWidth + 0.5 || ring.bottom > top + a.clientHeight + 0.5) hidden.push('cut by ' + a.className);
  }
  if (ring.left < 0 || ring.top < 0 || ring.right > innerWidth || ring.bottom > innerHeight) hidden.push('off screen');
  const z = (el) => Number(getComputedStyle(el).zIndex) || 0;
  for (const o of t.parentElement.children) {
    if (o === t || getComputedStyle(o).position === 'static') continue;
    if (z(o) < z(t) || (z(o) === z(t) && !(t.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING))) continue;
    const q = o.getBoundingClientRect(), m = Math.max(0, reach(o));
    if (Math.min(ring.right, q.right + m) - Math.max(ring.left, q.left - m) > 0.5 && Math.min(ring.bottom, q.bottom + m) - Math.max(ring.top, q.top - m) > 0.5) hidden.push('covered by ' + (o.dataset.hero || o.className));
  }
  // A heading or bar over the ring: the middle of each side of it may hit only the grid, its tiles or the boxes around them.
  const mx = (r.left + r.right) / 2, my = (r.top + r.bottom) / 2, k = n - 1;
  for (const [x, y] of [[r.left - k, my], [r.right + k, my], [mx, r.top - k], [mx, r.bottom + k]]) {
    const e = document.elementFromPoint(x, y);
    if (e && !e.contains(t) && !t.parentElement.contains(e)) hidden.push('under ' + e.className);
  }
  return { hero: t.dataset.hero || '', visible: t.matches('.heroTile:focus-visible'), reach: n, hidden };
})()`;
const UNFIX = `(() => {
  let n = 0;
  const walk = (rules) => {
    for (const r of rules) {
      if (r.styleSheet) walk(r.styleSheet.cssRules);
      if (r.cssRules) walk(r.cssRules);
      if (r.selectorText && r.selectorText.includes('.heroTile:focus-visible') && r.style.zIndex) { r.style.removeProperty('z-index'); n++; }
    }
  };
  for (const s of document.styleSheets) walk(s.cssRules);
  return n;
})()`;

for (const [screen, hash, root] of [['Versus', 'arcade', '#arcadePick'], ['World Tour', 'tour', '#tourPick']] as const) {
  test(`red proof ${screen}: without the fix the focus ring is covered`, async ({ page }) => {
    await page.goto(`${START}&ff=arcade#${hash}`);
    const tiles = page.locator(`${root} .heroGrid .heroTile`);
    await tiles.first().waitFor();
    expect(await page.evaluate<number>(UNFIX)).toBeGreaterThanOrEqual(1);
    const count = await tiles.count();
    let failed = 0;
    for (const contrast of ['false', 'true']) {
      await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: '${contrast}', reduceMotion: 'true' })`);
      await tiles.first().focus();
      await page.keyboard.press('Shift+Tab');
      const bad: string[] = [];
      for (let i = 0; i < count; i++) {
        await page.keyboard.press('Tab');
        const ring = await page.evaluate<Ring>(MEASURE_RING);
        if (ring.hidden.length > 0) bad.push(`${ring.hero}: ${ring.hidden.join(', ')}`);
      }
      try {
        expect(bad, `${screen}, high contrast ${contrast}: ${String(bad.length)} of ${String(count)} rings hidden`).toEqual([]);
      } catch (e) {
        failed++;
        console.log(String(e).slice(0, 700));
      }
    }
    expect(failed).toBe(2);
  });
}
