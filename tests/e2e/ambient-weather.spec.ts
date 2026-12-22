import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Ambient stage weather crossfade (weather-d1-crossfade-view, view only): stepping a manual Arcade demo until the schedule is
// mid-crossfade shows a partial tint and emitters; a cast weather ducks it to nothing; reduced motion shows the state as a
// still tint with no emitters. Set SHOT_DIR=<dir> to save ambient-*.png there. Page code is passed as strings (no DOM lib).

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
type Ambient = { state: string; blend: number; duck: number; weight: number; tint: number; emitters: number };
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const ambient = async (page: Page): Promise<Ambient> => {
  await framesN(page, 2);
  return page.evaluate<Ambient>(`window.__TTE__.arena.ambientWeather()`);
};

async function demo(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, INTRO);
}

/**
 * ONE in-page loop (no per-step round trips): lets two frames render, reads the ambient state, and steps until `cond`
 * (a JS expression over `a`) holds. `fine` is the small step used while a crossfade is in flight (0 = always `big`).
 * Fails with the last state after MAX_ITERS iterations.
 */
const MAX_ITERS = 200;
async function seek(page: Page, what: string, cond: string, big: number, fine: number): Promise<Ambient> {
  const r = await page.evaluate<{ ok: boolean; a: Ambient }>(`(async () => {
    const t = window.__TTE__.arena;
    const frames = () => new Promise((res) => { let n = 2; const f = () => (--n <= 0 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    let a;
    for (let i = 0; i < ${String(MAX_ITERS)}; i++) {
      await frames();
      a = await t.ambientWeather();
      if (${cond}) return { ok: true, a };
      t.step(a.state === 'clear' || a.blend === 1000 || ${String(fine)} === 0 ? ${String(big)} : ${String(fine)}, [0, 0]);
    }
    return { ok: false, a };
  })()`);
  if (!r.ok) throw new Error(`${what}: not reached in ${String(MAX_ITERS)} iterations; last ambient ${JSON.stringify(r.a)}`);
  return r.a;
}

/** Steps until the ambient state is non-clear and mid-crossfade (blend 350..650). */
const toMidCrossfade = (page: Page): Promise<Ambient> =>
  seek(page, 'no mid-crossfade', `a.state !== 'clear' && a.blend >= 350 && a.blend <= 650 && a.duck === 1000`, 25, 5);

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
  await framesN(page, 20);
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
  const a = await seek(page, 'no settled non-clear state', `a.state !== 'clear' && a.blend === 1000`, 25, 0);
  await framesN(page, 5);
  const o = await overlay();
  expect(o.state).toBe(a.state);
  expect(o.emitters).toBeGreaterThan(0);
  await framesN(page, 30);
  await shot(page, 'overlay-state');
  await page.evaluate(`window.__TTE__.arena.setWeather(2, 0)`);
  await step(page, 200);
  await framesN(page, 5);
  expect((await overlay()).state).toBe('clear');
  expect(errors).toEqual([]);
});

test('reduced motion: the state shows as a still tint with no emitters and no crossfade', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demo(page);
  const a = await seek(page, 'no non-clear state', `a.state !== 'clear'`, 25, 0);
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
    await framesN(page, 20);
    await shot(page, `stage-${label.toLowerCase()}`);
    expect(errors).toEqual([]);
  });
}
