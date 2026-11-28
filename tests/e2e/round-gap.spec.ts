import { expect, test } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Round-gap measurement (ideas/brainstorm/round-transition-pacing.md): per-phase presentation durations between round 1's KO and
// round 2's FIGHT!, in ms, attached as a test annotation and JSON. Read-only: it asserts only that the phases appear in order.
// Manual stepping (?manual=1 not needed: the Versus arena is stepped via __TTE__.arena.step), one view tick = 20 ms (50 Hz).

const TICK_MS = 20;
const INTRO = 91;

test('round gap: K.O. gap, result card and intro durations in ms', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await expect.poll(() => page.evaluate<string | undefined>(`window.__TTE__.arena.rounds().then((r) => r?.main)`), { message: 'round 1 banner shows' }).toBe('ROUND 1');
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO + 40)})`);
  const [foe] = await characters(page, 1);
  // Drop the foe, then step one tick at a time and log the first tick each banner/card shows.
  const trace = await page.evaluate<Array<[number, string, boolean]>>(`(async () => {
    const a = window.__TTE__.arena;
    a.setHp(${String(foe?.id)}, 0);
    const out = [];
    let last = '';
    for (let t = 0; t < 500; t++) {
      a.step(1);
      const r = await a.rounds();
      const key = r.main + '|' + r.sub + '|' + r.visible;
      if (key !== last) { out.push([t + 1, r.main, r.visible]); last = key; }
      if (r.main === 'FIGHT!' && r.won[0] + r.won[1] > 0) break;
    }
    return out;
  })()`);
  const first = (main: string): number | undefined => trace.find(([, m, v]) => m === main && v)?.[0];
  const ko = first('K.O.');
  // The result words are set at the end of the K.O. banner (hidden banner, card phase running); ROUND 2 follows when the 60-tick card ends.
  const result = trace.find(([, m]) => m === 'PERFECT')?.[0];
  const round2 = first('ROUND 2');
  const fight = trace.find(([t, m, v]) => m === 'FIGHT!' && v && t > (round2 ?? Infinity))?.[0];
  expect(ko, JSON.stringify(trace)).toBeDefined();
  expect(result).toBeGreaterThan(ko ?? 0);
  expect(round2).toBeGreaterThan(result ?? 0);
  expect(fight).toBeGreaterThan(round2 ?? 0);
  const ms = {
    koGapMs: ((result ?? 0) - (ko ?? 0)) * TICK_MS,
    resultCardMs: ((round2 ?? 0) - (result ?? 0)) * TICK_MS,
    introMs: ((fight ?? 0) - (round2 ?? 0)) * TICK_MS,
    koToNextFightMs: ((fight ?? 0) - (ko ?? 0)) * TICK_MS,
  };
  info.annotations.push({ type: 'round-gap-ms', description: JSON.stringify(ms) });
  await info.attach('round-gap.json', { body: JSON.stringify({ ms, trace }, null, 2), contentType: 'application/json' });
  console.log(`round-gap ms ${JSON.stringify(ms)}`);
  await page.evaluate(`window.location.hash = '#main'`);
  await page.evaluate(`window.__TTE__.settled()`);
  expect(errors).toEqual([]);
});
