import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// qa-r46 #3: real-game 1920x1080 Versus picker. The wide-window block in 15-picker-720p.css scales the faces; no tile may be clipped or overflow.
test('Versus picker at 1920x1080 has no clipped or overflowing tile', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`${START}&ff=arcade#arcade`);
  const tiles = page.locator('#arcadePick .heroGrid .heroTile');
  await expect(tiles.first()).toBeVisible();
  const shots = process.env['VS_SHOTS'];
  await page.screenshot({ path: shots ? `${shots}/picker-1920x1080.png` : info.outputPath('picker-1920.png') });
  const grid = await page.locator('#arcadePick .heroGrid').first().boundingBox();
  const bar = await page.locator('#arcadePick .vsActions').boundingBox();
  expect(grid && bar).toBeTruthy();
  if (!grid || !bar) return;
  const boxes = (await Promise.all((await tiles.all()).map((t) => t.boundingBox()))).filter((b) => b !== null);
  expect(boxes.length).toBeGreaterThanOrEqual(12);
  for (const b of boxes) {
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(1920);
    expect(b.x).toBeGreaterThanOrEqual(grid.x - 0.5);
    expect(b.x + b.width).toBeLessThanOrEqual(grid.x + grid.width + 0.5);
    expect(b.y + b.height).toBeLessThanOrEqual(bar.y + 0.5);
  }
  // Text inside each tile fits (no horizontal overflow of the tile or its name).
  const overflow = await page.evaluate<number>(`Array.from(document.querySelectorAll('#arcadePick .heroTile')).filter((t) => t.scrollWidth > t.clientWidth + 1 || (t.querySelector('.heroTileName') && t.querySelector('.heroTileName').scrollWidth > t.querySelector('.heroTileName').clientWidth + 1)).length`);
  expect(overflow).toBe(0);
  const pageOverflow = await page.evaluate<number>(`document.documentElement.scrollWidth - window.innerWidth`);
  expect(pageOverflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
