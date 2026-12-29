import { test } from '@playwright/test';
import { frames, waitFor } from './support/wait';

test('tmp: full screen button on the Board at 640x360', async ({ page }, info) => {
  await page.goto('/?manual=1&seed=7#arcade');
  await page.locator('#boardToggle').check();
  await page.locator('#arcadeStart').click();
  await waitFor(page, 'Board scene is up', `!!(window.__TTE__ && window.__TTE__.board)`);
  await page.evaluate(`window.__TTE__.settled()`);
  await page.setViewportSize({ width: 640, height: 360 });
  await frames(page);
  await info.attach('board-640', { body: await page.screenshot({ path: info.outputPath('board-640.png') }), contentType: 'image/png' });
});
