import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { waitForArena } from './support/wait';

// Fixed-tick captures for the real-time bursts a SwiftShader frame (about 500 ms) outlasts (ideas/brainstorm/headless-screenshot-followups.md):
// the ROUND/FIGHT banner, a super cut-in and the mirror-foe cue, on each element's floor. manual=1 holds the sim, so every shot is an
// exact tick. Shots go to .scratch/headless-shots/ (or $SHOT_DIR); long gate (visual, about 5 s per case, no @smoke).
const SUPER = 1 << 13;
const LIGHT = 32;
const FLOORS: ReadonlyArray<readonly [string, string]> = [['fire', 'lavax'], ['water', 'curomo'], ['air', 'echo'], ['earth', 'rokcore']];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';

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
  test(`fixed-tick shots on the ${element} floor: banner and super`, async ({ page }, info) => {
    test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, hero, 'fiara');
    await page.evaluate('window.__TTE__.arena.step(30)');
    await shot(page, info, `banner-round-${element}`);
    await page.evaluate('window.__TTE__.arena.step(55)');
    await shot(page, info, `banner-fight-${element}`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(10); const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); a.step(15); })()`);
    await shot(page, info, `super-${element}`);
    expect(errors).toEqual([]);
  });

  test(`fixed-tick shot of the ${element} mirror foe cue`, async ({ page }, info) => {
    await open(page, hero, hero);
    await page.evaluate('window.__TTE__.arena.step(140)');
    await shot(page, info, `mirror-foe-${element}`);
  });
}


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

test('fixed-tick shot of the hit streak fan', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const hit = await landHit(page);
  const cam = await camera(page);
  // The impact on screen, in logical px: both fighters must be in frame for the shot to mean anything.
  const sx = (hit.foeX - cam.scrollX) * cam.camZoom;
  expect(sx).toBeGreaterThan(100);
  expect(sx).toBeLessThan(1180);
  await shot(page, info, 'streak-fan-landing');
  const fan = await hitFx(page);
  await page.evaluate('window.__TTE__.arena.ageFx(true)');
  await shot(page, info, 'streak-fan-aged');
  const thin = await hitFx(page);
  await shot(page, info, 'streak-fan-aged-2');
  const gone = await hitFx(page);
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  await info.attach('streak-fan-counts.json', { body: JSON.stringify({ fan, thin, gone }), contentType: 'application/json' });
  // The fan (9 streaks, 260 ms) shows at the landing; on aged frames it has thinned to a few faded darts and then none.
  expect(fan.streaks).toBeGreaterThanOrEqual(9);
  expect(thin.streaks).toBeLessThan(fan.streaks);
  expect(gone.streaks).toBe(0);
  expect(errors).toEqual([]);
});

test('fixed-tick shot of the hit-stop hold', async ({ page }, info) => {
  const hit = await landHit(page);
  const sweep = (): Promise<{ x: number; frozen: boolean }[]> => page.evaluate<{ x: number; frozen: boolean }[]>(`window.__TTE__.arena.sweepDrawn(${String(hit.hero)}, 1, [0, 0], 1)`);
  const tick = await page.evaluate<number>('window.__TTE__.arena.tick');
  await shot(page, info, 'hit-stop-landing');
  const first = await sweep();
  const second = await sweep();
  await shot(page, info, 'hit-stop-plus2');
  // The game clock stands still through the hit-stop: the view reports it frozen and the drawn body does not move while the ticks run on.
  expect(await page.evaluate<number>('window.__TTE__.arena.tick')).toBe(tick + 2);
  expect(first[0]?.frozen).toBe(true);
  expect(second[0]?.frozen).toBe(true);
  expect(second[0]?.x).toBe(first[0]?.x);
  // ... and it ends: the clock runs again within a second of sim time.
  let resumed = false;
  for (let i = 0; i < 50 && !resumed; i++) resumed = (await sweep())[0]?.frozen === false;
  expect(resumed).toBe(true);
});

test('fixed-tick shots of the camera shake, on and off', async ({ page }, info) => {
  await landHit(page);
  expect(await page.evaluate<boolean>('window.__TTE__.arena.shaking()')).toBe(true);
  // Shake on: the draw offsets the scroll by a nonzero amount on at least one of the first frames.
  let on = 0;
  for (let i = 0; i < 6 && on === 0; i++) on = await shakeOffset(page);
  await shot(page, info, 'shake-on');
  await info.attach('shake-offsets.json', { body: JSON.stringify({ on }), contentType: 'application/json' });
  expect(on).not.toBe(0);
  // Shake off: wait the effect out, then the draw is at the framing centre exactly.
  for (let i = 0; i < 40 && (await page.evaluate<boolean>('window.__TTE__.arena.shaking()')); i++) await frames(page);
  expect(await page.evaluate<boolean>('window.__TTE__.arena.shaking()')).toBe(false);
  expect(await shakeOffset(page)).toBe(0);
  await shot(page, info, 'shake-off');
});

test('fixed-tick light hit: streak count, hit-stop and no shake via the probes', async ({ page }, info) => {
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
  await shot(page, info, 'light-hit-aged-2');
  const gone = await hitFx(page);
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  expect(gone.streaks).toBe(0);
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});

// Crowd-control diminishing-returns chips (cc-dr-chip-shot): Cyclonius's Tornado dazes the foe twice; the first daze leaves the DAZE HALF chip, the
// second DAZE IMMUNE, both under the victim's bar and inside the team's chip row; a new round clears them. Tornado is on a 350-tick cooldown, longer
// than the 250 ticks a ward lasts, so the tester "No cooldowns" cheat (?cheats=1, a state edit outside the sim) makes the second cast possible.
// Long gate: visual, about 40 s, no @smoke.
test('fixed-tick shots of the daze HALF then IMMUNE chips and the new-round clear', async ({ page }, info) => {
  test.setTimeout(240_000);
  const PRIMARY = 1 << 4;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?manual=1&seed=7&ff=arcade,cc&cheats=1#arcade');
  await page.getByLabel('Your race').selectOption('cyclonius');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.locator('#testerBadge').click();
  await page.locator('#tester-opt-arcadeNoCooldowns').check();
  await page.locator('#testerClose').click();
  await page.evaluate('window.__TTE__.arena.step(91)');
  const foeId = await page.evaluate<number>('(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 300, 360, 0); a.place(f.id, 520, 360, 4); return f.id; })()');
  type Rect = { x: number; y: number; w: number; h: number };
  // The DR chips of the foe (team 1) as drawn: the text, its box in HUD px, and the chip rect that holds it.
  const chips = async (): Promise<{ text: string; box: Rect; rect: Rect | undefined }[]> => {
    await frames(page);
    const canvas = await page.locator('#game canvas').boundingBox();
    const k = (canvas?.width ?? 1280) / 1280;
    const texts = await page.evaluate<{ text: string; x: number; y: number; w: number; h: number }[]>('window.__TTE__.arena.hudTextSizes()');
    const rects = (await page.evaluate<{ chips: Rect[][] }>('window.__TTE__.arena.overlays()')).chips[1] ?? [];
    return texts.filter((t) => /DAZE (HALF|IMMUNE)/.test(t.text)).map((t) => {
      const box = { x: t.x / k, y: t.y / k, w: t.w / k, h: t.h / k };
      return { text: t.text, box, rect: rects.find((r) => box.x >= r.x - 1 && box.x <= r.x + r.w && box.y >= r.y - 1 && box.y <= r.y + r.h) };
    });
  };
  const foeDazed = (): Promise<boolean> => page.evaluate<boolean>(`window.__TTE__.arena.ccFx().then((p) => p.heroes.some((h) => h.id === ${String(foeId)} && h.kind === 'dazed'))`);
  const cast = async (): Promise<void> => {
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
    for (let i = 0; i < 90; i++) {
      await page.evaluate('window.__TTE__.arena.step(1)');
      // ccFx reads the view, which only updates on a rendered frame; the second (halved) daze lasts 25 ticks, so without a frame per tick it can start and end between two renders and never read dazed (cc-dr-second-cast-round-variance).
      await frames(page);
      if ((await page.evaluate<boolean>(`window.__TTE__.arena.ccFx().then((p) => p.heroes.some((h) => h.id === ${String(foeId)} && h.kind === 'dazed'))`))) return;
    }
    throw new Error(`the Tornado never dazed the foe: ${JSON.stringify(await page.evaluate('window.__TTE__.arena.characters()'))}`);
  };
  const inRow = (c: { box: Rect; rect: Rect | undefined }): void => {
    expect(c.rect, 'the chip text sits in a published chip rect').toBeDefined();
    const r = c.rect as Rect;
    // The measured Phaser text box includes its 2 px stroke padding on each side and the chip is a fixed width, so the box may pass the rect by up to 8 px while the glyphs sit inside.
    expect(c.box.x + c.box.w).toBeLessThanOrEqual(r.x + r.w + 8);
    expect(c.box.y + c.box.h).toBeLessThanOrEqual(r.y + r.h + 1);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1280);
  };
  await cast();
  await page.evaluate('window.__TTE__.arena.step(2)');
  const half = await chips();
  await shot(page, info, 'cc-dr-half');
  await info.attach('cc-dr-half.json', { body: JSON.stringify(half), contentType: 'application/json' });
  expect(half.map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE HALF']);
  half.forEach(inRow);
  // The daze (about 50 ticks, halved nothing yet) wears off, then the second Tornado lands at DR level 1: a 25-tick daze and the IMMUNE chip.
  // Step until the foe no longer reads dazed (bounded), so the second cast starts a new daze rather than returning on the first.
  for (let i = 0; i < 200 && (await foeDazed()); i++) await page.evaluate('window.__TTE__.arena.step(1)');
  expect(await foeDazed(), 'the first daze wore off').toBe(false);
  // The first Tornado and the foe's own moves may have shifted both fighters: put them back in range, facing each other, before the second cast.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 300, 360, 0); a.place(f.id, 520, 360, 4); })()`);
  await cast();
  await page.evaluate('window.__TTE__.arena.step(2)');
  const immune = await chips();
  await shot(page, info, 'cc-dr-immune');
  await info.attach('cc-dr-immune.json', { body: JSON.stringify(immune), contentType: 'application/json' });
  expect(immune.map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE IMMUNE']);
  immune.forEach(inRow);
  // A new round forgets every ward: KO the foe and step to the next ROUND banner.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foeId)}, 0); a.step(1); })()`);
  for (let i = 0; i < 40 && (await page.evaluate<string | undefined>('window.__TTE__.arena.rounds().then((r) => r?.main)')) !== 'ROUND 2'; i++) await page.evaluate('window.__TTE__.arena.step(10)');
  expect(await page.evaluate<string | undefined>('window.__TTE__.arena.rounds().then((r) => r?.main)')).toBe('ROUND 2');
  expect(await chips()).toEqual([]);
  await shot(page, info, 'cc-dr-new-round');
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
