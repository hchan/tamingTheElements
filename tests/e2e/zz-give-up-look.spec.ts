import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { waitFor, waitForArena } from './support/wait';

test('look: two-player pause menu', async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync('.scratch/shots', { recursive: true });
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption('1');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.keyboard.press('Escape');
  await waitFor(page, 'game paused', `window.__TTE__.state().paused === true`);
  for (const [w, h] of [[1280, 720], [1024, 576], [800, 450]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.screenshot({ path: `.scratch/shots/giveup-${String(w)}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('#pauseGiveUpTwo').click();
  await expect(page.locator('#pauseGiveUpTwo')).toHaveText('Player 2: really give up?');
  await page.screenshot({ path: '.scratch/shots/giveup-armed.png' });
  await page.locator('#pauseGiveUpTwo').click();
  await expect(page.getByText(/Player 1 wins/).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: '.scratch/shots/giveup-result.png' });
});
