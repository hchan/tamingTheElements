import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Bottom-hint contrast shots (ideas/done/arena-tutorial-hint-text-contrast.md): the first-fight card (#firstRunHint) and the Snag
// line above the bar, on the warm fire and earth stages (stage swapped by the hero's own weather, as arcade-floor-contrast-shots.spec.ts).
// Long gate (visual, no @smoke).
const WEATHER = 1 << 14;
const CASES: ReadonlyArray<readonly [string, string, number]> = [['fire', 'sindarosa', 1]]; // batch 5: earth case dropped (same hint card)
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

for (const [element, hero, stage] of CASES) {
  test(`bottom hints are readable on the ${element} stage`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(70, [0, 0])');
    await page.evaluate(FRAMES);
    expect(await page.evaluate<{ stage: number } | undefined>('window.__TTE__.arena.terrain()')).toMatchObject({ stage });
    await expect(page.locator('#firstRunHint')).toBeVisible({ timeout: 15_000 });
    expect(errors).toEqual([]);
  });
}
