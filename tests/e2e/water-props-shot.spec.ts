import { test } from '@playwright/test';
import { START } from './parity/helpers';
import { waitForArena } from './support/wait';

// Water stage terrain props (ice floes, puddles, reeds; view only). Screenshot to $SHOT_DIR when set.
const shotDir = process.env['SHOT_DIR'];
const WEATHER = 1 << 14;
const frames = (page: import('@playwright/test').Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('water stage shows terrain props', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(111)`);
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate(`window.__TTE__.arena.step(60)`);
  await frames(page);
  await page.screenshot({ path: `${shotDir ?? info.outputDir}/water-props.png` });
});
