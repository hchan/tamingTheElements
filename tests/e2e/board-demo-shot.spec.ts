import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// `?ff=boardDemo` (ideas/brainstorm/board-layer-phaser-scene.md): the Board scene mounts, an arrow key moves the cursor and R shows the
// reach preview. Shot goes to .scratch/board-demo/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/board-demo';
const frames = (page: import('@playwright/test').Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');

test('board demo renders the board and the reach preview', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${START}&ff=boardDemo&seed=1`);
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await expect(canvas).toBeVisible();
  await frames(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('KeyR');
  await frames(page);
  mkdirSync(DIR, { recursive: true });
  const png = await canvas.screenshot({ path: `${DIR}/board-reach.png` });
  await info.attach('board-reach', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  await expect(canvas).toBeVisible();
  expect(errors).toEqual([]);
});
