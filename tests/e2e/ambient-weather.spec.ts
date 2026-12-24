import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Ambient stage weather crossfade, page-level journey only (weather-d1-crossfade-view): stepping a manual Arcade demo until the schedule is
// mid-crossfade shows a partial tint and emitters; a cast weather ducks it to nothing. The per-state overlay layers, reduced motion and
// the four stages are unit-tested in src/game/fx/ambient-weather-wiring.test.ts (e2e-trophy-c5-batch-1223). Set SHOT_DIR=<dir> to save
// ambient-*.png there. Page code is passed as strings (no DOM lib).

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
