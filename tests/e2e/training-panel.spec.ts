import { expect, test } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';

// Training page (#training, linked from Help): the options panel and the held-keys display. Headless, real build.
const BANNED = /classic|arcade|ruleset|capture/i;

test('Help links to Training, which shows the panel and live keys', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.locator('li[data-route="training"] a').click();
  await waitForRoute(page, '#training');
  await expect(page.locator('#trainingPanel button')).toHaveCount(3);
  // Layout: at 1280x720 the panel and keys display sit beside the arena, inside the first screen.
  const arenaBox = await page.locator('#trainingArena').boundingBox();
  const panelBox = await page.locator('#trainingPanel').boundingBox();
  const keysBox = await page.locator('#trainingInput').boundingBox();
  if (!arenaBox || !panelBox || !keysBox) throw new Error('training layout boxes missing');
  expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(720);
  expect(keysBox.y + keysBox.height).toBeLessThanOrEqual(720);
  expect(panelBox.x).toBeGreaterThanOrEqual(arenaBox.x + arenaBox.width - 1);
  await page.locator('[data-row=infiniteMeter]').click();
  await expect(page.locator('[data-row=infiniteMeter]')).toHaveText('Infinite meter: On');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyE');
  await expect(page.locator('#trainingInputKeys')).toHaveText('→ + Dash');
  expect(await page.locator('#menu').innerText()).not.toMatch(BANNED);
  await info.attach('training-1280x720', { body: await page.screenshot({ path: '.scratch/training-page-layout-arena-beside-panel/training.png' }), contentType: 'image/png' });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyE');
  await expect(page.locator('#trainingInputKeys')).toHaveText('·');
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
