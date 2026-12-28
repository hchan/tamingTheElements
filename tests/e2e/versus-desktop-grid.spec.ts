import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// QA r80/r81: on a 1280x720 desktop the Versus option rows took about half the height, so the hero grid sat half behind the Fight bar and the
// roster needed an awkward scroll. The whole first hero row must be on screen with the Fight button, with no scrolling.
const SIZES: ReadonlyArray<readonly [number, number]> = [[1280, 720], [1366, 768]];
for (const [width, height] of SIZES) {
  test(`Versus hero grid and Fight are both visible at ${String(width)}x${String(height)}`, async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto(`${START}&ff=arcade#arcade`);
    const tiles = page.locator('#arcadePick .heroGrid .heroTile');
    const fight = page.getByRole('button', { name: 'Fight!' });
    await expect(tiles.first()).toBeVisible();
    await expect(fight).toBeVisible();
    const shots = process.env['VS_SHOTS'];
    await page.screenshot({ path: shots ? `${shots}/desktop-${String(width)}x${String(height)}.png` : info.outputPath('desktop.png') });
    const bar = await page.locator('#arcadePick .vsActions').boundingBox();
    const fb = await fight.boundingBox();
    const first = await tiles.first().boundingBox();
    expect(bar && fb && first).toBeTruthy();
    if (!bar || !fb || !first) return;
    expect(fb.y).toBeGreaterThanOrEqual(0);
    expect(fb.y + fb.height).toBeLessThanOrEqual(height);
    // The roster is not scrolled, a full first row (3 tiles) shares the top line, and every tile (Earth row included) is fully above the bar.
    const boxes = (await Promise.all((await tiles.all()).map((t) => t.boundingBox()))).filter((b) => b !== null);
    expect(boxes.length).toBeGreaterThanOrEqual(12);
    expect(boxes.filter((b) => Math.abs(b.y - first.y) < 4).length).toBeGreaterThanOrEqual(3);
    expect(first.y).toBeGreaterThanOrEqual(0);
    expect(Math.max(...boxes.map((b) => b.y + b.height))).toBeLessThanOrEqual(bar.y + 0.5);
    const scrolled = await page.evaluate<number>(`document.querySelector('#arcadePick .pickScroll').scrollTop`);
    expect(scrolled).toBe(0);
    expect(errors).toEqual([]);
  });
}

// focus-ring-foe-label-1227: the keyboard focus ring reaches past the tile, over a grid gap narrower than itself, and the next tile painted over
// it. For the focused tile: the outline's reach (width plus offset) against every clipping ancestor and against each sibling drawn above it.
// Long gate (layout geometry, about 20 s, not @smoke).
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

for (const [screen, hash, root] of [['Versus', 'arcade', '#arcadePick'], ['World Tour', 'tour', '#tourPick']] as const) {
  test(`${screen}: the keyboard focus ring on every hero tile is neither cut nor covered, in normal and high contrast`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${START}&ff=arcade#${hash}`);
    const tiles = page.locator(`${root} .heroGrid .heroTile`);
    await expect(tiles.first()).toBeVisible();
    const count = await tiles.count();
    expect(count).toBeGreaterThanOrEqual(12);
    for (const contrast of ['false', 'true']) {
      await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: '${contrast}', reduceMotion: 'true' })`);
      // Real Tab presses: step back off the first tile, then walk the whole grid.
      await tiles.first().focus();
      await page.keyboard.press('Shift+Tab');
      const bad: string[] = [];
      const seen = new Set<string>();
      for (let i = 0; i < count; i++) {
        await page.keyboard.press('Tab');
        const ring = await page.evaluate<Ring>(MEASURE_RING);
        expect(ring.visible, `a hero tile has keyboard focus after Tab ${String(i + 1)}`).toBe(true);
        expect(ring.reach, `${ring.hero}: the ring is drawn outside the tile`).toBeGreaterThanOrEqual(3);
        seen.add(ring.hero);
        if (ring.hidden.length > 0) bad.push(`${ring.hero}: ${ring.hidden.join(', ')}`);
      }
      expect(seen.size).toBe(count);
      expect(bad, `high contrast ${contrast}`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
