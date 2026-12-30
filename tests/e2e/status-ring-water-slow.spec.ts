import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Slow ring (status 6) on the water floor: slow.png drawn desaturated amber/brass with a wider dark outline (plateStyle in src/game/fx/status-ring-art.ts).
// The stage is forced the way arcade-stage-floors.spec.ts does (Curomo calls its weather). SHOT_DIR=<dir> saves the crops (never needed to pass).
const WEATHER = 1 << 14;
const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');

/** Pixels within `tol` (sum of channel differences) of the slow tick colour 0xc8bc8a, counted in the page (string form: the e2e tsconfig has no DOM lib). */
function tickPixels(page: Page, png: Buffer): Promise<number> {
  return page.evaluate<number>(`(async () => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,${png.toString('base64')}')).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
    c.drawImage(bmp, 0, 0);
    const d = c.getImageData(0, 0, bmp.width, bmp.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 200) + Math.abs(d[i + 1] - 188) + Math.abs(d[i + 2] - 138) < 60) n++;
    return n;
  })()`);
}

async function settle(page: Page, n = 12): Promise<void> {
  for (let i = 0; i < n; i++) await frames(page); // lets the lazily loaded plate texture arrive before a shot
}

async function crop(page: Page, name: string, hero: number): Promise<Buffer> {
  const box = await page.locator('#game canvas').boundingBox();
  const at = await page.evaluate<{ x: number; y: number; w: number; h: number; cam: { camZoom: number; scrollX: number } } | undefined>(
    `(async () => { const a = window.__TTE__.arena; const c = a.characters().find((k) => k.id === ${String(hero)}); return c && { x: c.x, y: c.y, w: c.w, h: c.h, cam: await a.camera() }; })()`,
  );
  let clip: { x: number; y: number; width: number; height: number } | undefined;
  if (box && at) {
    const k = box.width / 1280;
    const cx = box.x + (at.x + at.w / 2 - at.cam.scrollX) * at.cam.camZoom * k;
    const cy = box.y + (at.y + at.h * 0.8) * at.cam.camZoom * k;
    clip = { x: Math.max(0, Math.min(1280 - 640, cx - 320)), y: Math.max(0, Math.min(720 - 400, cy - 250)), width: 640, height: 400 };
  }
  // 90 s: under SwiftShader load on the PC the default 30 s timed out in 1 of 12 runs (2026-12-20).
  const body = clip ? await page.screenshot({ clip, timeout: 90_000 }) : await page.locator('#game canvas').screenshot({ timeout: 90_000 });
  await test.info().attach(name, { body, contentType: 'image/png' });
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    writeFileSync(`${SHOT_DIR}/${name}.png`, body);
  }
  return body;
}

test('slow ring draws on the water floor', async ({ page }) => {
  test.setTimeout(240_000); // many 640 px captures on SwiftShader
    const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  // The status view is a lazy chunk: statusFx() is undefined until it mounts, so wait before the first step (as status-ring.spec.ts).
  await expect.poll(async () => (await page.evaluate<unknown>(`window.__TTE__.arena.statusFx()`)) !== undefined, { message: 'status view mounted', timeout: 60_000 }).toBe(true);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await frames(page);
  expect(await page.evaluate<{ stage: number; backdrop: string } | undefined>('window.__TTE__.arena.terrain()')).toMatchObject({ stage: 2, backdrop: 'water' });
  const me = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 1500, 360, 4); return m.id; })()`);
  await page.evaluate('window.__TTE__.arena.step(30, [0, 0])');
  await frames(page);
  const none = await crop(page, 'water-none', me);
  await page.evaluate(`window.__TTE__.arena.grantStatus(${String(me)}, 6, 100)`);
  await frames(page);
  await page.evaluate('window.__TTE__.arena.step(14)');
  await frames(page);
  await expect.poll(async () => page.evaluate<boolean>(`window.__TTE__.arena.statusFx().then((s) => !!s && s.rings.some((r) => r.id === ${String(me)} && r.status === 6))`), { message: 'slow ring on water' }).toBe(true);
  const slow = await crop(page, 'water-slow', me);
  expect(slow.equals(none), 'slow crop differs from the no-status crop on water').toBe(false);
  await settle(page);
  const lit = await crop(page, 'water-slow', me);
  const px = await tickPixels(page, lit);
  test.info().annotations.push({ type: 'tick-pixels', description: String(px) });
  expect(px, 'light brass tick pixels visible at 1x').toBeGreaterThan(60); // measured 121 on the PC (2026-12-01), about 50%
  // Loop: three frames at different tick phases.
  for (const k of [1, 2, 3]) {
    await page.evaluate('window.__TTE__.arena.step(40)');
    await frames(page);
    await crop(page, `water-slow-loop${String(k)}`, me);
  }
  // Dark-water case: the same ring over another stretch of the water floor (shots only).
  await page.evaluate(`window.__TTE__.arena.grantStatus(${String(me)}, 6, 100)`);
  await page.evaluate(`window.__TTE__.arena.place(${String(me)}, 1000, 360, 0)`);
  await page.evaluate('window.__TTE__.arena.step(2)');
  await frames(page);
  await crop(page, 'water-slow-far', me);
  expect(errors).toEqual([]);
});

// Shots owed (ring-plate-water-slow-shots-owed): the slow plate on a fire hero and an earth hero, next to the water crop above.
for (const [race, name] of [['fiara', 'fire'], ['rokcore', 'earth']] as const) {
  test.describe(`${name} plate`, () => {
  if (name === 'earth') test.use({ deviceScaleFactor: 2 }); // the earth shot is taken at 2x
  test(`slow ring next to the ${name} ring plate`, async ({ page }) => {
    test.setTimeout(240_000); // many 640 px captures on SwiftShader
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(race);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    // The status view is a lazy chunk: statusFx() is undefined until it mounts, so wait before the first step (as status-ring.spec.ts).
    await expect.poll(async () => (await page.evaluate<unknown>(`window.__TTE__.arena.statusFx()`)) !== undefined, { message: 'status view mounted', timeout: 60_000 }).toBe(true);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
    const me = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 1500, 360, 4); return m.id; })()`);
    await frames(page);
    await page.evaluate(`window.__TTE__.arena.grantStatus(${String(me)}, 6, 100)`);
    await frames(page);
    await page.evaluate('window.__TTE__.arena.step(14)');
    await frames(page);
    await expect.poll(async () => page.evaluate<boolean>(`window.__TTE__.arena.statusFx().then((s) => !!s && s.rings.some((r) => r.id === ${String(me)} && r.status === 6))`), { message: 'slow ring' }).toBe(true);
    await settle(page);
    await crop(page, `${name}-slow`, me);
    expect(errors).toEqual([]);
  });
  });
}

// 2x device scale: the ticks stay visible; and reduced motion: a static plate with all 12 ticks lit.
test.describe('2x and reduced motion', () => {
  test.use({ deviceScaleFactor: 2 });
  for (const reduced of [false, true]) {
    test(`water slow ring at 2x${reduced ? ' (reduced motion)' : ''}`, async ({ page }) => {
      if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
      test.setTimeout(240_000); // many 640 px captures on SwiftShader
    const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${START}&ff=arcade#arcade`);
      await page.getByLabel('Your race').selectOption('curomo');
      await page.getByLabel('AI race').selectOption('pax');
      await page.getByRole('button', { name: 'Fight!' }).click();
      await waitForArena(page);
      // The status view is a lazy chunk: statusFx() is undefined until it mounts, so wait before the first step (as status-ring.spec.ts).
      await expect.poll(async () => (await page.evaluate<unknown>(`window.__TTE__.arena.statusFx()`)) !== undefined, { message: 'status view mounted', timeout: 60_000 }).toBe(true);
      await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
      await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
      await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
      await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
      const me = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 1500, 360, 4); return m.id; })()`);
      await page.evaluate(`window.__TTE__.arena.grantStatus(${String(me)}, 6, 100)`);
      await frames(page);
      await page.evaluate('window.__TTE__.arena.step(14)');
      await frames(page);
      await expect.poll(async () => page.evaluate<boolean>(`window.__TTE__.arena.statusFx().then((s) => !!s && s.rings.some((r) => r.id === ${String(me)} && r.status === 6))`), { message: 'slow ring' }).toBe(true);
      await settle(page);
      const shot = await crop(page, reduced ? 'water-slow-reduced-2x' : 'water-slow-2x', me);
      const px = await tickPixels(page, shot);
      test.info().annotations.push({ type: 'tick-pixels-2x', description: String(px) });
      expect(px, 'light brass tick pixels visible at 2x').toBeGreaterThan(200); // measured 409 (986 reduced motion) on the PC, about 50%
      expect(errors).toEqual([]);
    });
  }
});

// The timer arc after hit-stop (status-ring-timer-game-clock-1230): the slowed hero lands hits, which hold the game clock. The arc counts that clock. Long gate (no @smoke): visual, about 1 min.
test('slow ring timer arc after hit-stop', async ({ page }) => {
  test.setTimeout(240_000); // many 640 px captures on SwiftShader
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('rokcore');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await expect.poll(async () => (await page.evaluate<unknown>(`window.__TTE__.arena.statusFx()`)) !== undefined, { message: 'status view mounted', timeout: 60_000 }).toBe(true);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
  const [me, foe] = await page.evaluate<[number, number]>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 700, 360, 4); return [m.id, f.id]; })()`);
  const foeHp = (): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(foe)}).hp`);
  const before = await foeHp();
  await page.evaluate(`window.__TTE__.arena.grantStatus(${String(me)}, 6, 150)`);
  await frames(page);
  await page.evaluate('window.__TTE__.arena.step(14, [0, 0])');
  await settle(page);
  await crop(page, 'hitstop-arc-start', me);
  // 140 more ticks of attacking (154 since the 150-tick grant): on the view tick the arc would be empty, on the game clock it is not.
  for (let i = 0; i < 14; i++) {
    await page.evaluate(`window.__TTE__.arena.place(${String(foe)}, 700, 360, 4)`);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(1 << 5)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(9, [0, 0])');
  }
  await frames(page);
  expect(await foeHp(), 'hits landed, so the game clock was held').toBeLessThan(before);
  await crop(page, 'hitstop-arc-after', me);
  expect(errors).toEqual([]);
});
