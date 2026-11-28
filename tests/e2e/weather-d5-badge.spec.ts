import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Ambient SKY badge in the Hud (weather-d5-badge-wiring). Long gate: visual, about 30 s. SHOT_DIR=<dir> saves weather-d5b-*.png.

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
type Ambient = { state: string };
type Sky = { skyBadge: string; skyAlpha: number };
const frames = (page: Page, n = 3): Promise<unknown> =>
  page.evaluate(`new Promise((r) => { let n = ${String(n)}; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const sky = async (page: Page): Promise<Sky> => {
  await frames(page);
  return page.evaluate<Sky>(`window.__TTE__.arena.weather()`);
};

test('a non-clear sky draws the SKY badge; a cast weather replaces it', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, INTRO);
  let a: Ambient = { state: 'clear' };
  for (let i = 0; i < 200 && a.state === 'clear'; i++) {
    await step(page, 25);
    await frames(page);
    a = await page.evaluate<Ambient>(`window.__TTE__.arena.ambientWeather()`);
  }
  expect(a.state).not.toBe('clear');
  await step(page, 200);
  await frames(page, 10);
  const s = await sky(page);
  expect(s.skyBadge).toMatch(/^SKY [A-Z ]+$/);
  expect(s.skyAlpha).toBeGreaterThan(0);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/weather-d5b-sky.png` });
  }
  await page.evaluate(`window.__TTE__.arena.setWeather(2, 0)`);
  await step(page, 5);
  expect((await sky(page)).skyBadge).toBe('');
  expect(errors).toEqual([]);
});
