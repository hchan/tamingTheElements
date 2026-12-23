import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Ambient SKY badge in the Hud (weather-d5-badge-wiring). Long gate: visual, about 30 s. SHOT_DIR=<dir> saves weather-d5b-*.png.

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const AMBIENT_SETTLED = 1700 - INTRO;
type Ambient = { state: string };
type Sky = { skyBadge: string; skyAlpha: number };
const frames = (page: Page, n = 3): Promise<unknown> => framesN(page, n);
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
  // The ambient schedule is a pure function of (stage, seed, tick) (ambient-weather.ts, unit-tested): the first change
  // starts by tick 1500 and has finished crossfading by 1650, so one jump replaces the old 25-tick search loop.
  await step(page, AMBIENT_SETTLED);
  await frames(page);
  const a = await page.evaluate<Ambient>(`window.__TTE__.arena.ambientWeather()`);
  expect(a.state).not.toBe('clear');
  await step(page, 200);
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

type Sample = { state: string; prev: string; blend: number };

/** Step into the first crossfade out of clear and on to a blend inside 500..999 (the badge names the new state from the midpoint). */
async function intoCrossfade(page: Page): Promise<Sample> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, INTRO);
  await step(page, 750 - INTRO); // the first change cannot start before tick 750 (AMBIENT_FIRST_MIN_TICKS)
  await frames(page);
  let a: Sample = { state: 'clear', prev: 'clear', blend: 1000 };
  for (let i = 0; i < 400 && (a.state === 'clear' || a.blend >= 1000 || a.blend < 500); i++) {
    // While clear, 50 ticks cannot reach blend 500: the crossfade is AMBIENT_CROSSFADE_TICKS (150, pinned in ambient-weather-more.test.ts), 6 blend per tick.
    await step(page, a.state === 'clear' ? 50 : 5);
    await frames(page, 1);
    a = await page.evaluate<Sample>(`window.__TTE__.arena.ambientWeather()`);
    if (a.state !== 'clear' && a.blend >= 1000) break;
  }
  return a;
}

test.describe('SKY badge fade', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('fades in (alpha 0.5..1) while the state crossfades in', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    const a = await intoCrossfade(page);
    expect(a.blend).toBeGreaterThanOrEqual(500);
    expect(a.blend).toBeLessThan(1000);
    const s = await sky(page);
    expect(s.skyBadge).toMatch(/^SKY [A-Z ]+$/);
    expect(s.skyAlpha).toBeGreaterThanOrEqual(0.5);
    expect(s.skyAlpha).toBeLessThan(1);
    await step(page, 200);
    expect((await sky(page)).skyAlpha).toBe(1);
    expect(errors).toEqual([]);
  });
});

test.describe('SKY badge reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('is fully opaque mid-crossfade, and a status chip row pushes it clear (shot)', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    const a = await intoCrossfade(page);
    expect(a.blend).toBeLessThan(1000);
    const s = await sky(page);
    expect(s.skyAlpha).toBe(1);
    expect(s.skyBadge).toMatch(/^SKY [A-Z ]+$/);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.grantStatus(m.id, 1, 900); a.grantStatus(m.id, 3, 900); a.grantStatus(f.id, 10, 900); a.grantStatus(f.id, 11, 900); })()`);
    await step(page, 2);
    const after = await sky(page);
    expect(after.skyBadge).toBe(s.skyBadge);
    expect(after.skyAlpha).toBe(1);
    await testInfo.attach('sky-chips-reduced', { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });
});
