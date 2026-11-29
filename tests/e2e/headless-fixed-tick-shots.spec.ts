import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { waitForArena } from './support/wait';

// Fixed-tick captures for the real-time bursts a SwiftShader frame (about 500 ms) outlasts (ideas/brainstorm/headless-screenshot-followups.md):
// the ROUND/FIGHT banner, a super cut-in and the mirror-foe cue, on each element's floor. manual=1 holds the sim, so every shot is an
// exact tick. Shots go to .scratch/headless-shots/ (or $SHOT_DIR); long gate (visual, about 5 s per case, no @smoke).
const SUPER = 1 << 13;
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
/** The shake offset in logical px: the drawn view's left edge minus the framing centre's (the shake moves only the scroll, for the render). */
async function shakeOffset(page: Page): Promise<number> {
  await frames(page);
  const c = await camera(page);
  return c.scrollX - (c.centerX - 640 / c.camZoom);
}
interface Landed { hero: number; foe: number; foeX: number; foeY: number }
async function landHit(page: Page): Promise<Landed> {
  // Lavax is drawn about 500 px wide at melee range and hides the foe (and the fan on it), so the pair is two mid-size heroes.
  await open(page, 'fiara', 'echo');
  await page.evaluate('window.__TTE__.arena.step(100)');
  const [m, f] = await page.evaluate<{ id: number; hp: number }[]>('window.__TTE__.arena.characters()');
  if (!m || !f) throw new Error('no characters');
  // Melee range, but wide enough that the big Lavax body does not cover the foe.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(m.id)}, 760, 360, 0); a.place(${String(f.id)}, 900, 360, 4); a.setMeter(0, 1000); a.step(1); })()`);
  await settleCamera(page);
  for (let i = 0; i < 40; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(i === 0 ? SUPER : 0)}, 0])`);
    const hp = await page.evaluate<number>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(f.id)}).hp`);
    if (hp < f.hp) return { hero: m.id, foe: f.id, foeX: 900, foeY: 360 };
  }
  throw new Error('the blow never landed');
}

/** Counts the streak-coloured pixels (saturated gold, which the floors and heroes barely reach) of PNGs inside a clip given in logical 1280x720 px (decoded in the page; the string keeps the DOM types out of this file). */
function streakPixels(page: Page, pngs: Buffer[], clip: { x: number; y: number; w: number; h: number }): Promise<number[]> {
  const args = JSON.stringify({ pngs: pngs.map((p) => p.toString('base64')), clip });
  return page.evaluate<number[]>(`(async () => {
    const { pngs, clip } = ${args};
    const out = [];
    for (const s of pngs) {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const k = bmp.width / 1280;
      const cv = new OffscreenCanvas(Math.round(clip.w * k), Math.round(clip.h * k));
      const g = cv.getContext('2d');
      g.drawImage(bmp, clip.x * k, clip.y * k, clip.w * k, clip.h * k, 0, 0, cv.width, cv.height);
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] >= 245 && d[i + 1] >= 170 && d[i + 1] <= 225 && d[i + 2] <= 130) n++;
      out.push(Math.round(n / (k * k)));
    }
    return out;
  })()`);
}

test('fixed-tick shot of the hit streak fan', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const hit = await landHit(page);
  const cam = await camera(page);
  // The impact on screen, in logical px: both fighters must be in frame for the shot to mean anything.
  const sx = (hit.foeX - cam.scrollX) * cam.camZoom;
  const sy = (hit.foeY - (cam.centerY - cam.viewHeight / 2)) * cam.camZoom;
  expect(sx).toBeGreaterThan(100);
  expect(sx).toBeLessThan(1180);
  const clip = { x: Math.max(0, sx - 220), y: Math.max(0, sy - 220), w: 440, h: 440 };
  const landing = await shot(page, info, 'streak-fan-landing');
  await page.evaluate('window.__TTE__.arena.ageFx(true)');
  const aged = await shot(page, info, 'streak-fan-aged');
  const aged2 = await shot(page, info, 'streak-fan-aged-2');
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  // The fan (9 streaks, 260 ms) shows at the landing; on aged frames it has thinned to a few faded darts and then none.
  const [fan = 0, thin = 0, gone = 0] = await streakPixels(page, [landing, aged, aged2], clip);
  await info.attach('streak-fan-counts.json', { body: JSON.stringify({ fan, thin, gone, clip }), contentType: 'application/json' });
  expect(fan).toBeGreaterThan(400);
  expect(thin).toBeLessThan(fan * 0.6);
  expect(gone).toBeLessThan(fan * 0.3);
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
