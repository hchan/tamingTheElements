import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { pickDaySubset, utcDay } from './support/day-subset';
import { framesN, waitForArena } from './support/wait';

// Weather particle art pass (view only): each element weather runs its grim textured emitter layers (set SHOT_DIR=<dir>
// to save weather-art-<kind>.png there for a visual check; no screenshot is taken otherwise, so stalled frames cannot time the test out); reduced motion runs none; Eclipse has none.
// Page-side code is passed as strings because tsconfig.node has no DOM lib. Manual stepping, effects on view ticks.

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const frames = (page: Page, n = 2): Promise<unknown> => framesN(page, n);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const state = async (page: Page): Promise<{ kind: number; emitters: number; tint: number }> => {
  await frames(page);
  return page.evaluate<{ kind: number; emitters: number; tint: number }>(`window.__TTE__.arena.weather()`);
};

async function demo(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, INTRO);
}

const NAMES = ['sun', 'rain', 'sand', 'gale'] as const;
// Two of the four kinds per UTC day (all four within two days); TTE_E2E_WEATHER_PARTICLES_FULL=1 or a SHOT_DIR run takes all four (e2e-weather-particles-trim-1223b).
const FULL = process.env['TTE_E2E_WEATHER_PARTICLES_FULL'] === '1' || SHOT_DIR !== undefined;
const KINDS = pickDaySubset([1, 2, 3, 4], { day: utcDay(Date.now()), slots: 2, full: FULL });

test('each element weather runs its textured particle layers and fades out with it', async ({ page }) => {
  test.setTimeout(180_000); // up to four 60-tick steps (30 frames each only with SHOT_DIR), and a 500-tick fade: slow on a loaded SwiftShader PC
  const errors = collectErrors(page);
  await demo(page);
  for (const kind of KINDS) { // the day's kinds (all four when FULL), one shot each, after a manual step
    await page.evaluate(`window.__TTE__.arena.setWeather(${String(kind)}, 0)`);
    await step(page, 60);
    if (SHOT_DIR) await frames(page, 30); // settle frames only matter for the screenshot
    await expect.poll(async () => (await state(page)).emitters, { message: `weather ${String(kind)} emitters` }).toBe(3);
    const s = await state(page);
    expect(s).toMatchObject({ kind, emitters: 3 });
    expect(s.tint).toBeGreaterThan(0);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({ path: `${SHOT_DIR}/weather-art-${NAMES[kind - 1] ?? 'x'}.png` });
    }
  }
  await page.evaluate(`window.__TTE__.arena.setWeather(5, 0)`);
  await step(page, 5);
  expect(await state(page)).toMatchObject({ kind: 5, emitters: 0 });
  await step(page, 500);
  expect(await state(page)).toMatchObject({ kind: 0, emitters: 0 });
  expect(errors).toEqual([]);
});

test('reduced motion: no particle emitters, the tint stays', async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demo(page);
  await page.evaluate(`window.__TTE__.arena.setWeather(3, 0)`);
  await step(page, 60);
  const s = await state(page);
  expect(s).toMatchObject({ kind: 3, emitters: 0 });
  expect(s.tint).toBeGreaterThan(0);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/weather-art-reduced.png` });
  }
  expect(errors).toEqual([]);
});
