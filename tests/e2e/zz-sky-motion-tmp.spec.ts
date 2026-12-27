import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { framesN, waitForArena } from './support/wait';

// THROWAWAY (archon-light-dark-cycle): the pictures the first run did not reach. Reverted before the branch is finished.

const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const run = <T = unknown>(page: Page, code: string): Promise<T> => page.evaluate<T>(code);
const step = (page: Page, n: number, a = 0, b = 0): Promise<unknown> => run(page, `window.__TTE__.arena.step(${String(n)}, [${String(a)}, ${String(b)}])`);
const sky = (page: Page, phase: number): Promise<unknown> => run(page, `window.__SKY__ = { phase: ${String(phase)}, into: 200 }`);

async function shot(page: Page, name: string, settle = 3): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await framesN(page, settle);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  expect(png.length).toBeGreaterThan(2000);
}

async function demo(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 91);
}

test('earth morning and noon, then the eclipse under the dark phases', async ({ page }) => {
  test.setTimeout(300_000);
  await demo(page);
  for (const p of [1, 2]) {
    await sky(page, p);
    await shot(page, `new-earth-p${String(p)}`);
  }
  await page.emulateMedia({ contrast: 'more' });
  await demo(page);
  for (const p of [1, 2]) {
    await sky(page, p);
    await shot(page, `new-hc-earth-p${String(p)}`);
  }
  await page.emulateMedia({ contrast: 'no-preference' });
  await demo(page);
  await run(page, 'window.__TTE__.arena.setWeather(5, 0)');
  await step(page, 160);
  for (const p of [4, 6, 7]) {
    await sky(page, p);
    await shot(page, `new-eclipse-p${String(p)}`, 12);
  }
});

test('high contrast on the fire stage (2v2)', async ({ page }) => {
  test.setTimeout(300_000);
  await page.emulateMedia({ contrast: 'more' });
  await page.addInitScript(`(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  console.log(`root ${await run<string>(page, 'JSON.stringify(document.documentElement.dataset)')}`);
  for (const p of [1, 2, 4, 6]) {
    await sky(page, p);
    await shot(page, `new-hc-fire-p${String(p)}`);
  }
});
