import { expect, test } from '@playwright/test';
import { frames, waitForArena } from './support/wait';

// Temporary: both fighters attack; the same ticks before and after the effects fix. Removed after the run.
const SHOTS = new Set([4, 8, 13, 19, 26, 34, 42]);
for (const [hero, foe] of [['sindarosa', 'fiara'], ['curomo', 'rokcore']] as const) {
  test(`temp effects pictures ${hero} ${foe}`, async ({ page }, info) => {
    test.setTimeout(300_000);
    await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&hero=${hero}&foe=${foe}`);
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(150)');
    const text = (): Promise<string> => page.evaluate('JSON.stringify(window.__TTE__.arena.characters())');
    const before = await text();
    for (let t = 1; t <= 42; t++) {
      await page.evaluate(`window.__TTE__.arena.step(1, ${t <= 3 ? '[16, 16]' : '[0, 0]'})`);
      await frames(page);
      if (SHOTS.has(t)) await page.locator('#game canvas').screenshot({ path: info.outputPath(`mv-${hero}-${String(t)}.png`) });
    }
    expect(await text(), 'the attack changed something').not.toBe(before);
  });
}
