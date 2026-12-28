import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Sky tint of the day phase (archon-luminance-sim-slot). View only. SHOT_DIR=<dir> saves light-cycle-*.png.

const SHOT_DIR = process.env['SHOT_DIR'];
type Light = { light?: { phase: string; blend: number }; lightAlpha: number; tick?: number };
const frames = (page: Page, n = 4): Promise<unknown> => framesN(page, n);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const ambient = async (page: Page): Promise<Light> => {
  await frames(page);
  return page.evaluate<Light>(`window.__TTE__.arena.ambientWeather()`);
};
/** The settled tint alphas of the eight phases (PHASE_TINTS in src/game/fx/light-cycle.ts). */
const PHASE_ALPHAS = [0.04, 0.1, 0.14, 0.2, 0.28, 0.32];
const isPhaseAlpha = (a: number): boolean => PHASE_ALPHAS.some((p) => Math.abs(p - a) < 0.001);

test('the sky tint follows the day phase, with no DAY or NIGHT badge', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 10);
  const first = await ambient(page);
  expect(first.light).toBeUndefined();
  expect(isPhaseAlpha(first.lightAlpha), `opening alpha ${String(first.lightAlpha)}`).toBe(true);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/light-cycle-opening.png` });
  }
  // Two phases of 750 game ticks on, past the 150 tick crossfade: that phase never has the opening one's alpha.
  for (let i = 0; i < 80; i++) await step(page, 25);
  const later = await ambient(page);
  expect(later.light).toBeUndefined();
  expect(isPhaseAlpha(later.lightAlpha), `later alpha ${String(later.lightAlpha)}`).toBe(true);
  expect(later.lightAlpha).not.toBeCloseTo(first.lightAlpha, 3);
  const w = await page.evaluate<{ skyBadge: string }>(`window.__TTE__.arena.weather()`);
  expect(w.skyBadge).not.toMatch(/^(DAY|NIGHT)$/);
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/light-cycle-later.png` });
  expect(errors).toEqual([]);
});
