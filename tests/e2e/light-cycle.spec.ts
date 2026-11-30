import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Day/night sky tint and badge (archon-light-dark-cycle slice A). View only. SHOT_DIR=<dir> saves light-cycle-*.png.

const SHOT_DIR = process.env['SHOT_DIR'];
type Light = { light?: { phase: string; blend: number }; lightAlpha: number; tick?: number };
const frames = (page: Page, n = 4): Promise<unknown> =>
  page.evaluate(`new Promise((r) => { let n = ${String(n)}; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const ambient = async (page: Page): Promise<Light> => {
  await frames(page);
  return page.evaluate<Light>(`window.__TTE__.arena.ambientWeather()`);
};

test('the sky tints for day then night and a badge names the phase', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 10);
  const day = await ambient(page);
  expect(day.light?.phase).toBe('day');
  expect(day.lightAlpha).toBeCloseTo(0.05, 2);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/light-cycle-day.png` });
  }
  // Past the first half cycle (1500 ticks) and its 150 tick crossfade.
  for (let i = 0; i < 70; i++) await step(page, 25);
  const night = await ambient(page);
  expect(night.light?.phase).toBe('night');
  expect(night.lightAlpha).toBeGreaterThan(0.2);
  const w = await page.evaluate<{ skyBadge: string }>(`window.__TTE__.arena.weather()`);
  expect(w.skyBadge).toMatch(/^(NIGHT|SKY [A-Z ]+)$/);
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/light-cycle-night.png` });
  expect(errors).toEqual([]);
});
