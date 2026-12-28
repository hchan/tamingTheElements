import { test } from '@playwright/test';
import { frames, waitForArena } from './support/wait';

// Temporary: the same moments of the same fights, before and after the effects fix. Removed after the run.
for (const [hero, foe] of [['sindarosa', 'fiara'], ['curomo', 'rokcore'], ['zephra', 'pax']] as const) {
  test(`temp effects pictures ${hero} ${foe}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&hero=${hero}&foe=${foe}`);
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(150)');
    for (let i = 0; i < 8; i++) {
      for (let k = 0; k < 14; k++) {
        await page.evaluate('window.__TTE__.arena.step(1)');
        await frames(page);
      }
      await page.locator('#game canvas').screenshot({ path: info.outputPath(`mv-${hero}-${String(i)}.png`) });
    }
  });
}
