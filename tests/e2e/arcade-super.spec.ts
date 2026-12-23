import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { waitForArena } from './support/wait';
import { START, collectErrors } from './parity/helpers';

// Super cinematic in the browser (WP-arcade-super-view): dim, element cut-in, camera punch-in; reduced motion keeps the
// information and drops the motion; Classic never shows it; it adds no listeners. Page-side code is passed as
// strings because tsconfig.node has no DOM lib. Manual stepping: the cinematic runs on the view tick, so it holds
// between steps and a step moves it on.
const SUPER = 1 << 13;
/** Arcade round 1's intro (FUN-DESIGN 2.10): nobody acts until tick 91; Classic has none. */
const INTRO = 91;

interface SuperFx {
  dim: number;
  bandAlpha: number;
  slide: number;
  zoom: number;
  name: string;
  sub: string;
  camZoom: number;
  fighters: unknown[];
}

// Leaving an arena page by navigation costs 8-11 s on the PC (Phaser/WebGL teardown in unload), while closing the page is
// instant: every test opens its own page in one shared context and all of them close together after the last test.
let context: BrowserContext;
test.beforeAll(async ({ browser }) => {
  context = await browser.newContext();
});
const lose = `(() => { const c = document.querySelector('#game canvas'); const g = c && (c.getContext('webgl2') || c.getContext('webgl')); const e = g && g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return !!e; })()`;
async function timedClose(page: Page, label: string, variant: number): Promise<void> {
  const t0 = Date.now();
  if (variant === 1) console.log(`MEASURE ${label} lose=${String(await page.evaluate(lose))} in ${String(Date.now() - t0)} ms`);
  const t1 = Date.now();
  await page.close(variant === 2 ? { runBeforeUnload: false } : undefined);
  console.log(`MEASURE ${label} variant=${String(variant)} page.close ${String(Date.now() - t1)} ms`);
}
test.afterAll(async () => {
  const t = Date.now();
  await context.close();
  console.log(`MEASURE context.close ${String(Date.now() - t)} ms`);
});

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const superFx = (page: Page): Promise<SuperFx | undefined> => page.evaluate<SuperFx | undefined>(`window.__TTE__.arena.superFx()`);

/** Demo arena (Curomo vs Pax) with a full bar for Curomo, who presses the super and holds `ticks` more into the freeze. */
async function castSuper(page: Page, ff: string, ticks: number): Promise<void> {
  await page.goto(`/?ff=${ff}&manual=1&seed=7`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await cast(page, ticks, ff.includes('arcade'));
}

async function cast(page: Page, ticks: number, arcade = true): Promise<void> {
  await page.evaluate(`(() => {
    const a = window.__TTE__.arena;
    a.step(${String(arcade ? INTRO : 0)});
    const [me, foe] = a.characters();
    a.place(me.id, 300, 360, 0);
    a.place(foe.id, 900, 360, 4);
    a.setMeter(0, 1000);
    a.step(1, [${String(SUPER)}, 0]);
    a.step(${String(ticks)});
  })()`);
}

test('Arcade: a super dims the arena, slides in the element cut-in and punches the camera in; reduced motion keeps the information; no listeners added', async () => {
  const page = await context.newPage();
  await page.bringToFront();
  // One arena boot serves three checks: the full cinematic, then the same page with the OS reduced-motion preference
  // (re-read live, as in move-backward), and the listener count across both casts.
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  const listeners = await page.evaluate<number>(`window.__TTE__.listeners()`);
  await cast(page, 5);
  // The cinematic code loads on the first super, then follows the view tick.
  await expect.poll(async () => (await superFx(page))?.name, { message: 'GLACIER CRASH super cut-in shows' }).toBe('GLACIER CRASH');
  await frames(page);
  const f = await superFx(page);
  expect(f?.sub).toBe('WATER');
  expect(f?.dim).toBeCloseTo(0.2, 2);
  expect(f?.bandAlpha).toBe(1);
  expect(f?.zoom).toBeGreaterThan(1);
  expect(f?.camZoom).toBeCloseTo(f?.zoom ?? 0, 3);
  // Paused frames hold it; stepping past the 40-tick freeze ends it and restores the camera.
  await frames(page);
  // (the live `fighters` read-out is left out: it follows the camera)
  expect({ ...(await superFx(page)), fighters: [] }).toEqual({ ...f, fighters: [] });
  await page.evaluate(`window.__TTE__.arena.step(40)`);
  await frames(page);
  expect(await superFx(page)).toBeUndefined();
  // The pan camera (the demo hook mounts it too) takes the camera back: the real zoom is the pan framing's again.
  const cam = await page.evaluate<{ zoom: number; camZoom: number }>(`window.__TTE__.arena.camera()`);
  expect(cam.camZoom).toBeCloseTo(cam.zoom, 3);
  expect(cam.zoom).toBeLessThanOrEqual(1);
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(listeners);

  // Reduced motion: no slide or punch-in, but the dim, band and name stay.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // The first cast's shake is a real-time effect; let it run out so the check below sees only the second cast.
  await expect.poll(() => page.evaluate<boolean>(`window.__TTE__.arena.shaking()`), { message: 'first cast shake ends' }).toBe(false);
  await cast(page, 10, false);
  await expect.poll(async () => (await superFx(page))?.name, { message: 'GLACIER CRASH super cut-in shows (reduced motion)' }).toBe('GLACIER CRASH');
  await frames(page);
  const r = await superFx(page);
  expect(r?.slide).toBe(0);
  expect(r?.zoom).toBe(1);
  expect(r?.camZoom).toBe(1);
  expect(r?.dim).toBeCloseTo(0.2, 2);
  expect(r?.bandAlpha).toBe(1);
  expect(await page.evaluate<boolean>(`window.__TTE__.arena.shaking()`)).toBe(false);
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(listeners);
  expect(errors).toEqual([]);
  await timedClose(page, 't1', 1);
});

test('Arcade: a super pressed during FIGHT! takes the centre; the banner is not drawn under it and does not return', async () => {
  const page = await context.newPage();
  await page.bringToFront();
  // fight-banner-overlap-super-effect: the lane rule (banner-lanes.ts) drops FIGHT! while the cut-in is up, so the two never overlap.
  const errors = collectErrors(page);
  const visible = (): Promise<boolean | undefined> => page.evaluate<boolean | undefined>(`window.__TTE__.arena.rounds().then((r) => r?.visible)`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  // The round HUD is a lazy chunk: wait for it, then the intro (tick 91) is where FIGHT! starts and the super is pressed.
  await expect.poll(async () => page.evaluate<string | undefined>(`window.__TTE__.arena.rounds().then((r) => r?.main)`), { message: 'round HUD shows ROUND 1' }).toBe('ROUND 1');
  await cast(page, 5);
  await expect.poll(async () => (await superFx(page))?.name, { message: 'super cut-in shows' }).toBeTruthy();
  await frames(page);
  expect(await visible()).toBe(false);
  if (process.env['SHOT_DIR']) await page.locator('#game canvas').screenshot({ path: `${process.env['SHOT_DIR']}/fight-banner-super.png` });
  // Past the freeze the cut-in is gone and the dropped FIGHT! does not come back over the burst.
  await page.evaluate(`window.__TTE__.arena.step(45)`);
  await frames(page);
  expect(await superFx(page)).toBeUndefined();
  expect(await visible()).toBe(false);
  expect(errors).toEqual([]);
  await timedClose(page, 't2', 2);
});

test('Classic: the super bit does nothing and no cinematic shows', async () => {
  const page = await context.newPage();
  await page.bringToFront();
  const errors = collectErrors(page);
  await castSuper(page, 'arenaDemo', 5);
  await frames(page);
  expect(await superFx(page)).toBeUndefined();
  expect(errors).toEqual([]);
  await timedClose(page, 't3', 0);
});
