import { expect, test, type Page } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// World Tour tile names are 16 px (a11y review #3) and no name is clipped. Screenshots go to .scratch/tour-tiles/.
const SHOT_DIR = process.env.TT_SHOT_DIR ?? '.scratch/tour-tiles';

// The app ships no @font-face (system stack), so document.fonts.ready is a no-op and was not the race. The measured quantities
// (font size, scrollWidth vs clientWidth, tile rects) depend on layout, which under load can still be mid-settle (grid
// column count, picker re-render, media query) when the first tile turns visible. So: wait two animation frames, then
// poll the violations until they are empty; a real defect still fails with the offending rows in the message.
const SETTLE = `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`;

async function violations(page: Page, scope: string, minSize: number): Promise<string[]> {
  await page.evaluate(SETTLE);
  return page.evaluate<string[]>(
    `[...document.querySelectorAll(${JSON.stringify(`${scope} .heroTileName`)})].filter(e => e.getClientRects().length).flatMap(e => {
      const tile = e.closest('.heroTile').getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(e);
      const q = range.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(e).fontSize);
      const out = [];
      if (size < ${String(minSize)}) out.push(e.textContent + ': font ' + size + ' px');
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || e.getBoundingClientRect().right > tile.right + 1) out.push(e.textContent + ': clipped');
      if (q.left < tile.left || q.right > tile.right) out.push(e.textContent + ': text outside tile');
      return out;
    })`,
  );
}

for (const [name, width, height] of [
  ['1280x720', 1280, 720],
  ['1920x1080', 1920, 1080],
] as const) {
  test(`tour tile names are 16 px and not clipped at ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto(`${START}&ff=arcade#tour`);
    await expect(page.locator('#tourPick .heroTile').first()).toBeVisible();
    await page.evaluate('document.fonts.ready');
    const shown = await page.locator('#tourPick .heroTileName:visible').count();
    expect(shown).toBeGreaterThan(0);
    await expect.poll(() => violations(page, '#tourPick', 16), { message: `tour ${name}`, timeout: 10_000 }).toEqual([]);
    // idea-b60: the name text itself fits inside the tile, with the same check on Versus.
    for (const hash of ['#tour', '#arcade']) {
      await page.goto(`${START}&ff=arcade${hash}`);
      await expect(page.locator('.heroTile').first()).toBeVisible();
      await page.evaluate('document.fonts.ready');
      await expect.poll(() => violations(page, '', 0), { message: hash, timeout: 10_000 }).toEqual([]);
    }
    await page.screenshot({ path: `${SHOT_DIR}/page-${name}.png` });
    expect(errors).toEqual([]);
  });
}
