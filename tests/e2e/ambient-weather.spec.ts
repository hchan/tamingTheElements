import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Ambient stage weather crossfade (weather-d1-crossfade-view, view only): stepping a manual Arcade demo until the schedule is
// mid-crossfade shows a partial tint and emitters; a cast weather ducks it to nothing; reduced motion shows the state as a
// still tint with no emitters. Set SHOT_DIR=<dir> to save ambient-*.png there. Page code is passed as strings (no DOM lib).

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
type Ambient = { state: string; blend: number; duck: number; weight: number; tint: number; emitters: number };
const frames = (page: Page, n = 2): Promise<unknown> =>
  page.evaluate(`new Promise((r) => { let n = ${String(n)}; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const ambient = async (page: Page): Promise<Ambient> => {
  await frames(page);
  return page.evaluate<Ambient>(`window.__TTE__.arena.ambientWeather()`);
};

async function demo(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, INTRO);
}

/** Steps until the ambient state is non-clear and mid-crossfade (blend 350..650). */
async function toMidCrossfade(page: Page): Promise<Ambient> {
  for (let i = 0; i < 200; i++) {
    const a = await ambient(page);
    if (a.state !== 'clear' && a.blend >= 350 && a.blend <= 650 && a.duck === 1000) return a;
    await step(page, a.state === 'clear' || a.blend === 1000 ? 25 : 5);
  }
  throw new Error('no mid-crossfade reached');
}

const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/ambient-${name}.png` });
};

test('mid-crossfade shows a partial tint and particles; a cast weather ducks it; it fades back after', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await demo(page);
  const a = await toMidCrossfade(page);
  expect(a.weight).toBeGreaterThan(0);
  expect(a.weight).toBeLessThan(1);
  expect(a.tint).toBeGreaterThan(0);
  expect(a.emitters).toBeGreaterThan(0);
  await frames(page, 20);
  await shot(page, 'mid-crossfade');
  await page.evaluate(`window.__TTE__.arena.setWeather(2, 0)`);
  await step(page, 200);
  const cast = await ambient(page);
  expect(cast).toMatchObject({ duck: 0, weight: 0, emitters: 0 });
  expect(errors).toEqual([]);
});

test('the schedule drives the per-state overlay layers, and a cast weather clears them', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await demo(page);
  const overlay = (): Promise<{ state: string; emitters: number }> =>
    page.evaluate(`window.__TTE__.arena.ambientOverlay()`);
  let a = await ambient(page);
  for (let i = 0; i < 200 && !(a.state !== 'clear' && a.blend === 1000); i++) {
    await step(page, 25);
    a = await ambient(page);
  }
  await frames(page, 5);
  const o = await overlay();
  expect(o.state).toBe(a.state);
  expect(o.emitters).toBeGreaterThan(0);
  await frames(page, 30);
  await shot(page, 'overlay-state');
  await page.evaluate(`window.__TTE__.arena.setWeather(2, 0)`);
  await step(page, 200);
  await frames(page, 5);
  expect((await overlay()).state).toBe('clear');
  expect(errors).toEqual([]);
});

test('reduced motion: the state shows as a still tint with no emitters and no crossfade', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demo(page);
  let a = await ambient(page);
  for (let i = 0; i < 200 && a.state === 'clear'; i++) {
    await step(page, 25);
    a = await ambient(page);
  }
  expect(a.state).not.toBe('clear');
  expect(a.tint).toBeGreaterThan(0);
  expect(a.emitters).toBe(0);
  await shot(page, 'reduced');
  expect(errors).toEqual([]);
});

// One shot per stage mid-crossfade: the Versus Arena pick steers the seed to the stage (as versus-stage-pick.spec.ts).
const STAGES: ReadonlyArray<readonly [string, number]> = [['Fire', 1], ['Water', 2], ['Earth', 3], ['Air', 4]];

for (const [label, stage] of STAGES) {
  test(`${label} stage: mid-crossfade shows a partial tint and particles`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('radio', { name: new RegExp(`^✓?${label}$`) }).click();
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await step(page, INTRO);
    const a = await toMidCrossfade(page);
    expect(a.tint).toBeGreaterThan(0);
    expect(a.emitters).toBeGreaterThan(0);
    const t = await page.evaluate<{ stage: number } | undefined>(`window.__TTE__.arena.terrain()`);
    expect(t?.stage).toBe(stage);
    await frames(page, 20);
    await shot(page, `stage-${label.toLowerCase()}`);
    expect(errors).toEqual([]);
  });
}
