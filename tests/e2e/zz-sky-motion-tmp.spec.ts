import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// THROWAWAY (archon-light-dark-cycle): real-game pictures of the changed noon tint. Reverted before the branch is finished.

const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const run = <T = unknown>(page: Page, code: string): Promise<T> => page.evaluate<T>(code);
const step = (page: Page, n: number, a = 0, b = 0): Promise<unknown> => run(page, `window.__TTE__.arena.step(${String(n)}, [${String(a)}, ${String(b)}])`);
const sky = (page: Page, phase: number): Promise<unknown> => run(page, `window.__SKY__ = { phase: ${String(phase)}, into: 200 }`);

/** Morning, noon and afternoon on one paused frame. */
async function shots(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  for (const p of [1, 2, 3]) {
    await sky(page, p);
    await framesN(page, 4);
    const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/noon-${name}-p${String(p)}.png` });
    expect(png.length).toBeGreaterThan(2000);
  }
}

test('noon beside morning and afternoon on the earth demo, plain and high contrast', async ({ page }) => {
  test.setTimeout(300_000);
  for (const [name, contrast] of [['earth', 'no-preference'], ['hcearth', 'more']] as const) {
    await page.emulateMedia({ contrast });
    await page.goto('/?ff=arenaDemo,arcade&manual=1');
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await step(page, 200);
    await shots(page, name);
  }
});

// The hero of an element casts its weather to swap the stage; the sim then runs until the weather has worn off.
for (const [element, hero, stage] of [['fire', 'sindarosa', 1], ['water', 'curomo', 2], ['air', 'echo', 4]] as const) {
  test(`noon beside morning and afternoon on the ${element} stage`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await step(page, 91);
    await run(page, 'window.__TTE__.arena.setWeatherCharge(0, 1000)');
    await step(page, 1, 1 << 14, 0);
    await step(page, 620);
    await framesN(page, 3);
    console.log(`${element} terrain ${await run<string>(page, `window.__TTE__.arena.terrain().then((t) => JSON.stringify({ stage: t?.stage }))`)} want ${String(stage)}`);
    await shots(page, element);
  });
}
