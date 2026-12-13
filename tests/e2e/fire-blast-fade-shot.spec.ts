import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Fire Blast trail and impact fade with the damage falloff (FUN-DESIGN 2.27, view only): Sindarosa casts a blast across the
// arena; a screenshot early in flight (full strength) and late (faded) land in the test output dir for a visual check.
const req = createRequire(import.meta.url);
const INTRO = 91;
const PRIMARY = 16;
const frames = (page: import('@playwright/test').Page): Promise<unknown> =>
  page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('Fire Blast: early and late flight render without page errors', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(${String(INTRO)}); const [me, foe] = a.characters(); a.place(me.id, 100, 360, 0); a.place(foe.id, 1800, 360, 4); })()`);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
  let at = 1;
  for (const [name, tick] of [['early', 14], ['mid', 40], ['late', 75]] as const) {
    await page.evaluate(`window.__TTE__.arena.step(${String(tick - at)}, [0, 0])`);
    at = tick;
    await frames(page);
    const png = await page.locator('#game canvas').screenshot({ path: info.outputPath(`${name}.png`) });
    expect(png.length).toBeGreaterThan(2000);
    if (name === 'late') {
      // qa-r84 P7: zoomed out for the far foe, the camera sees below the 720 px arena; that strip must be floor, not the clear colour.
      const cam = await page.evaluate<{ camZoom: number; floorScreenY: number }>(`window.__TTE__.arena.camera()`);
      expect(cam.camZoom).toBeLessThan(1);
      const shot = (req('playwright-core/lib/utilsBundle') as { PNG: { sync: { read(b: Buffer): { width: number; data: Uint8Array } } } }).PNG.sync.read(png);
      const y = Math.round(cam.floorScreenY) + 12;
      let sum = 0;
      for (const x of [100, 300, 500, 700, 900, 1100]) for (let c = 0; c < 3; c++) sum += shot.data[(y * shot.width + x) * 4 + c] ?? 0;
      expect(sum / 18, 'floor continues below the arena bottom (was clear black)').toBeGreaterThan(8);
    }
  }
  expect(errors).toEqual([]);
});
