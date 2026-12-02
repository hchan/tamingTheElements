import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Tilemap noise backdrop (src/game/fx/stage-noise.ts): on each element stage the noise layer exists and is shown.
// SHOT_DIR=<dir> saves one screenshot per element (headless) so the backdrop can be judged by eye.
const WEATHER = 1 << 14;
const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const RACES: readonly [string, string, number][] = [
  ['fire', 'sindarosa', 1],
  ['water', 'curomo', 2],
  ['earth', 'rokcore', 3],
  ['air', 'cyclonius', 4],
];

interface Read { stage: number; noise: { made: boolean; visible: boolean; alpha: number }; floorLight: { made: boolean; visible: boolean; alpha: number; lights: number } }
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);
const read = async (page: Page): Promise<Read | undefined> => {
  await frames(page);
  return page.evaluate<Read | undefined>(`window.__TTE__.arena.terrain()`);
};

for (const [element, race, kind] of RACES) {
  test(`${element} stage shows the noise backdrop`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(race);
    await page.getByLabel('AI race').selectOption(race);
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await step(page, INTRO);
    await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
    await step(page, 60);
    await expect.poll(async () => (await read(page))?.stage, { message: 'the forced weather sets the stage kind' }).toBe(kind);
    const t = await read(page);
    expect(t?.noise.made).toBe(true);
    expect(t?.noise.visible).toBe(true);
    expect(t?.noise.alpha).toBeGreaterThan(0);
    // Floor Lighting (src/game/fx/floor-light.ts): a lit sheet with a light per fighter.
    expect(t?.floorLight.made).toBe(true);
    expect(t?.floorLight.visible).toBe(true);
    expect(t?.floorLight.lights).toBeGreaterThan(0);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/floorlight-${element}.png` });
    }
    expect(errors).toEqual([]);
  });
}
