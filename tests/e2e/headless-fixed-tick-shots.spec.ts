import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { pickCases, utcDayNumber, wantsAll, type TickCase } from './support/headless-tick-pick';
import { waitForArena } from './support/wait';

// Fixed-tick captures for the real-time bursts a SwiftShader frame (about 500 ms) outlasts (ideas/done/headless-screenshot-followups.md):
// the ROUND/FIGHT banner, a super cut-in and the mirror-foe cue, on each element's floor. manual=1 holds the sim, so every shot is an
// exact tick. Shots go to .scratch/headless-shots/ (or $SHOT_DIR); long gate (visual, about 5 s per case, no @smoke).
const SUPER = 1 << 13;
const LIGHT = 32;
// Two floors for the banner and super (fire and earth, the two ends of the roster); the other floors differ only in art, which the shots
// assert nothing about (each asserts a non-trivial PNG and no page error). One mirror-foe cue, on water (the cue is hero-independent).
const FLOORS: ReadonlyArray<readonly [string, string]> = [['fire', 'lavax'], ['earth', 'rokcore']];
const MIRROR: readonly [string, string] = ['water', 'curomo'];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';

// Day rotation (e2e-headless-fixed-tick-rotate-1223): each case costs a page load plus SwiftShader shots (about 30 s), so a day runs
// about two of the five and every case runs at least once in three UTC days. No case is cited in docs/QA-REGRESSIONS.md or
// tools/ci/known-red.json, so none is pinned (add `pinned: true` when one is). TTE_E2E_HEADLESS_TICK_FULL=1 or a SHOT_DIR run runs all.
const names = {
  fire: 'fixed-tick shots on the fire floor: banner and super',
  earth: 'fixed-tick shots on the earth floor: banner and super',
  mirror: 'fixed-tick shot of the water mirror foe cue',
  fan: 'fixed-tick shot of the hit streak fan, camera shake and hit-stop hold',
  light: 'fixed-tick light hit: streak count, hit-stop and no shake via the probes',
};
const ORDER: readonly TickCase[] = [{ name: names.fire }, { name: names.earth }, { name: names.mirror }, { name: names.fan }, { name: names.light }];
const today = new Set(pickCases(ORDER, utcDayNumber(new Date()), wantsAll(process.env)));
const when = (name: string): boolean => today.has(name);

const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
async function open(page: Page, hero: string, foe: string): Promise<void> {
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${hero}&foe=${foe}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
}
// Saved to DIR and also attached: a run routed to the PC only ships report attachments back, not files written there.
async function shot(page: Page, info: TestInfo, name: string): Promise<Buffer> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  return png;
}

for (const [element, hero] of FLOORS) {
  if (when(`fixed-tick shots on the ${element} floor: banner and super`))
  test(`fixed-tick shots on the ${element} floor: banner and super`, async ({ page }, info) => {
    test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, hero, 'fiara');
    await page.evaluate('window.__TTE__.arena.step(30)');
    if (element === FLOORS[0]?.[0]) await shot(page, info, `banner-round-${element}`); // the banner is hero-independent: one floor shoots it
    await page.evaluate('window.__TTE__.arena.step(55)');
    if (element === FLOORS[0]?.[0]) await shot(page, info, `banner-fight-${element}`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(10); const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); a.step(15); })()`);
    await shot(page, info, `super-${element}`);
    expect(errors).toEqual([]);
  });
}

if (when(names.mirror))
test(names.mirror, async ({ page }, info) => {
  await open(page, MIRROR[1], MIRROR[1]);
  await page.evaluate('window.__TTE__.arena.step(140)');
  await shot(page, info, `mirror-foe-${MIRROR[0]}`);
});


// Hit bursts: a super lands at melee range (manual=1 holds the sim, so the view stays on the landing tick). The streak fan and the shake run on
// wall-clock view time, so ageFx lets the view effects age on real frames while the sim stays paused.
// The pan camera eases on real frames: let it settle on the pair first, or the foe sits off screen (or behind a big hero) in the shot.
interface Cam { centerX: number; camZoom: number; scrollX: number; centerY: number; viewHeight: number }
const camera = (page: Page): Promise<Cam> => page.evaluate<Cam>('window.__TTE__.arena.camera()');
const hitFx = (page: Page): Promise<{ streaks: number; streakAge: number; shakeX: number; shakeY: number }> => page.evaluate('window.__TTE__.arena.hitFx()');
async function settleCamera(page: Page): Promise<void> {
  let last = Number.NaN;
  for (let i = 0; i < 40; i++) {
    await frames(page);
    const c = await camera(page);
    if (Math.abs(c.centerX - last) < 0.5) return;
    last = c.centerX;
  }
  throw new Error('the camera never settled');
}
/** The shake offset applied to the scroll in the latest drawn frame, in logical px (the hitFx probe). */
async function shakeOffset(page: Page): Promise<number> {
  await frames(page);
  return (await hitFx(page)).shakeX;
}
interface Landed { hero: number; foe: number; foeX: number; foeY: number }
async function landHit(page: Page, cmd = SUPER, gap = 140, hero = 'fiara', foeX = 900): Promise<Landed> {
  // Lavax is drawn about 500 px wide at melee range and hides the foe (and the fan on it), so the pair is two mid-size heroes.
  await open(page, hero, 'echo');
  await page.evaluate('window.__TTE__.arena.step(100)');
  const [m, f] = await page.evaluate<{ id: number; hp: number }[]>('window.__TTE__.arena.characters()');
  if (!m || !f) throw new Error('no characters');
  // Melee range (gap in px; a light blow reaches less far than a super), but wide enough that the big Lavax body does not cover the foe.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(m.id)}, ${String(foeX - gap)}, 360, 0); a.place(${String(f.id)}, ${String(foeX)}, 360, 4); a.setMeter(0, 1000); a.step(1); })()`);
  await settleCamera(page);
  // One press: a super lands at once, a light shot within a few ticks.
  const hold = 1;
  for (let i = 0; i < 90; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(i < hold ? cmd : 0)}, 0])`);
    const hp = await page.evaluate<number>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(f.id)}).hp`);
    if (hp < f.hp) return { hero: m.id, foe: f.id, foeX, foeY: 360 };
  }
  throw new Error('the blow never landed');
}

if (when(names.fan))
test(names.fan, async ({ page }, info) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load (nightly 2026-12-15)
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const hit = await landHit(page);
  const cam = await camera(page);
  // The impact on screen, in logical px: both fighters must be in frame for the shot to mean anything.
  const sx = (hit.foeX - cam.scrollX) * cam.camZoom;
  expect(sx).toBeGreaterThan(100);
  expect(sx).toBeLessThan(1180);
  // Shake on: a super shakes the camera, and the draw offsets the scroll by a nonzero amount on at least one of the first frames.
  expect(await page.evaluate<boolean>('window.__TTE__.arena.shaking()')).toBe(true);
  let on = 0;
  for (let i = 0; i < 6 && on === 0; i++) on = await shakeOffset(page);
  expect(on).not.toBe(0);
  await shot(page, info, 'streak-fan-landing');
  const fan = await hitFx(page);
  await page.evaluate('window.__TTE__.arena.ageFx(true)');
  await shot(page, info, 'streak-fan-aged');
  const thin = await hitFx(page);
  await frames(page); // a second aged frame: the fan is gone by now (counts below), no second PNG needed
  const gone = await hitFx(page);
  // Shake off: the effect aged out with the fan, and the draw is at the framing centre exactly.
  for (let i = 0; i < 40 && (await page.evaluate<boolean>('window.__TTE__.arena.shaking()')); i++) await frames(page);
  expect(await page.evaluate<boolean>('window.__TTE__.arena.shaking()')).toBe(false);
  expect(await shakeOffset(page)).toBe(0);
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  // The hit-stop hold, on the same landing (one boot instead of two): sweeps step the sim one tick each.
  const sweep = (): Promise<{ x: number; frozen: boolean }[]> => page.evaluate<{ x: number; frozen: boolean }[]>(`window.__TTE__.arena.sweepDrawn(${String(hit.hero)}, 1, [0, 0], 1)`);
  const tick = await page.evaluate<number>('window.__TTE__.arena.tick');
  const first = await sweep();
  const second = await sweep();
  // The game clock stands still through the hit-stop: the view reports it frozen and the drawn body does not move while the ticks run on.
  expect(await page.evaluate<number>('window.__TTE__.arena.tick')).toBe(tick + 2);
  expect(first[0]?.frozen).toBe(true);
  expect(second[0]?.frozen).toBe(true);
  expect(second[0]?.x).toBe(first[0]?.x);
  // ... and it ends: the clock runs again within a second of sim time.
  let resumed = false;
  for (let i = 0; i < 50 && !resumed; i++) resumed = (await sweep())[0]?.frozen === false;
  expect(resumed).toBe(true);
  await info.attach('streak-fan-counts.json', { body: JSON.stringify({ fan, thin, gone, on }), contentType: 'application/json' });
  // The fan (9 streaks, 260 ms) shows at the landing; on aged frames it has thinned to a few faded darts and then none.
  expect(fan.streaks).toBeGreaterThanOrEqual(9);
  expect(thin.streaks).toBeLessThan(fan.streaks);
  expect(gone.streaks).toBe(0);
  expect(errors).toEqual([]);
});

// The camera-shake on and off checks live in the streak-fan test (one landHit instead of three; each cost 23-41 s on the PC).

if (when(names.light))
test(names.light, async ({ page }, info) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load (nightly 2026-12-15)
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // A closer gap than the super case (the old 140 px light gap was too far), clear of the stage rock that stops a light shot at x 840 to 900 (the demo seed is fixed, the URL seed is ignored), and Cyclonius's Wind Cone, a light hit on the secondary button.
  const hit = await landHit(page, LIGHT, 60, 'cyclonius', 640);
  await shot(page, info, 'light-hit-landing');
  const fan = await hitFx(page);
  expect(fan.streaks).toBeGreaterThan(0);
  const sweep = (): Promise<{ frozen: boolean }[]> => page.evaluate<{ frozen: boolean }[]>(`window.__TTE__.arena.sweepDrawn(${String(hit.hero)}, 1, [0, 0], 1)`);
  expect((await sweep())[0]?.frozen).toBe(true);
  // Unlike a super, a light blow does not shake the camera (measured: shaking() is false on the landing tick).
  expect(await page.evaluate<boolean>('window.__TTE__.arena.shaking()')).toBe(false);
  expect(await shakeOffset(page)).toBe(0);
  await page.evaluate('window.__TTE__.arena.ageFx(true)');
  await shot(page, info, 'light-hit-aged');
  await frames(page); // second aged frame, no second PNG
  const gone = await hitFx(page);
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  expect(gone.streaks).toBe(0);
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
