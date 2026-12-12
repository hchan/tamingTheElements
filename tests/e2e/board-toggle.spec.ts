import { expect, test } from '@playwright/test';
import { waitFor } from './support/wait';

// Long gate (visual, needs the Phaser chunk; ideas/brainstorm/board-run-browser-check.md): with `?ff=boardMenu` a player ticks Board on Versus, starts, lands on the Board scene,
// and Escape returns to the menu. The screenshot goes to the test output (and `info.attach`).
test('Versus with Board ticked opens the Board scene, and Escape returns to the menu', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?manual=1&seed=7&ff=boardMenu#arcade');

  const toggle = page.locator('#boardToggle');
  await expect(toggle).toBeVisible();
  await toggle.check();
  await page.locator('#arcadeStart').click();

  await page.locator('#game canvas').waitFor();
  await waitFor(page, 'Board scene is up', `!!(window.__TTE__ && window.__TTE__.board)`);
  await page.evaluate(`window.__TTE__.settled()`);
  const shot = info.outputPath('board-from-versus.png');
  const png = await page.locator('#game canvas').screenshot({ path: shot });
  await info.attach('board-from-versus', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);

  await page.keyboard.press('Escape');
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('#game canvas')).toHaveCount(0);
  expect(await page.evaluate<string>(`window.location.hash`)).toBe('#main');
  expect(errors).toEqual([]);
});
