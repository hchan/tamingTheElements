import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { open1v1 } from './support/facing-shots';
import { frames } from './support/wait';

// Facing proof (ideas/done/facing-picker-hud-proof-1215): real-game shots of the World Tour roster icons and of the in-fight HUD portraits
// and arena for nykra, zephra and umbrel. Judged by eye; nothing asserts pixels. SHOT_DIR=<dir> saves them (default .scratch/facing-shots).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/facing-shots';
const FIGHTS = [['nykra', 'umbrel'], ['zephra', 'nykra']] as const;

test.describe('roster icons facing shots', () => {
  test.setTimeout(180_000);

  test('World Tour picker roster grid', async ({ page }) => {
    const errors = collectErrors(page);
    mkdirSync(DIR, { recursive: true });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`${START}&ff=arcade#tour`);
    const grid = page.locator('#tourPick .heroGrid').first();
    await expect(grid).toBeVisible();
    await expect(page.locator('#tourPick .heroTile')).toHaveCount(24);
    await frames(page);
    await grid.screenshot({ path: `${DIR}/picker-grid.png` });
    await page.screenshot({ path: `${DIR}/picker-page.png` });
    const tiles = await page.locator('#tourPick .heroTile').all();
    for (const [i, t] of tiles.entries()) await t.screenshot({ path: `${DIR}/icon-${String(i).padStart(2, '0')}.png` });
    expect(errors).toEqual([]);
  });

  for (const [p1, p2] of FIGHTS) {
    test(`${p1} vs ${p2}: HUD portraits and arena`, async ({ page }) => {
      const errors = collectErrors(page);
      mkdirSync(DIR, { recursive: true });
      await page.setViewportSize({ width: 1920, height: 1080 });
      await open1v1(page, p1, p2);
      await frames(page);
      await page.screenshot({ path: `${DIR}/fight-${p1}-vs-${p2}.png` });
      await page.screenshot({ path: `${DIR}/hud-${p1}-vs-${p2}.png`, clip: { x: 0, y: 0, width: 1920, height: 200 } });
      expect(errors).toEqual([]);
    });
  }
});
