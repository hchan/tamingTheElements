import { expect, test, type Page } from '@playwright/test';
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

// One page serves all three tests (a new context and cold chunk cache per test cost more than the checks): each test navigates
// afresh, so every arena is new; the reduced-motion emulation of the first test is reset at its end.
let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  const T1=Date.now();
  await page.close();
  console.log('TIMING L1 '+(Date.now()-T1)+' '+'await page.close();');
});

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const superFx = (page: Page): Promise<SuperFx | undefined> => page.evaluate<SuperFx | undefined>(`window.__TTE__.arena.superFx()`);

/** Demo arena (Curomo vs Pax) with a full bar for Curomo, who presses the super and holds `ticks` more into the freeze. */
async function castSuper(page: Page, ff: string, ticks: number): Promise<void> {
  const T2=Date.now();
  await page.goto(`/?ff=${ff}&manual=1&seed=7`);
  console.log('TIMING L2 '+(Date.now()-T2)+' '+'await page.goto(`/?ff=${ff}&manual=1&seed=7`);');
  const T3=Date.now();
  await page.locator('#game canvas').waitFor();
  console.log('TIMING L3 '+(Date.now()-T3)+' '+"await page.locator('#game canvas').waitFor();");
  const T4=Date.now();
  await waitForArena(page);
  console.log('TIMING L4 '+(Date.now()-T4)+' '+'await waitForArena(page);');
  const T5=Date.now();
  await cast(page, ticks, ff.includes('arcade'));
  console.log('TIMING L5 '+(Date.now()-T5)+' '+"await cast(page, ticks, ff.includes('arcade'));");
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
  // One arena boot serves three checks: the full cinematic, then the same page with the OS reduced-motion preference
  // (re-read live, as in move-backward), and the listener count across both casts.
  const errors = collectErrors(page);
  const T6=Date.now();
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  console.log('TIMING L6 '+(Date.now()-T6)+' '+"await page.goto('/?ff=arenaDemo,arcade&manual=1&se");
  const T7=Date.now();
  await page.locator('#game canvas').waitFor();
  console.log('TIMING L7 '+(Date.now()-T7)+' '+"await page.locator('#game canvas').waitFor();");
  const T8=Date.now();
  await waitForArena(page);
  console.log('TIMING L8 '+(Date.now()-T8)+' '+'await waitForArena(page);');
  const T9=Date.now();
  const listeners = await page.evaluate<number>(`window.__TTE__.listeners()`);
  console.log('TIMING L9 '+(Date.now()-T9)+' '+'const listeners = await page.evaluate<number>(`win');
  const T10=Date.now();
  await cast(page, 5);
  console.log('TIMING L10 '+(Date.now()-T10)+' '+'await cast(page, 5);');
  // The cinematic code loads on the first super, then follows the view tick.
  const T11=Date.now();
  await expect.poll(async () => (await superFx(page))?.name, { message: 'GLACIER CRASH super cut-in shows' }).toBe('GLACIER CRASH');
  console.log('TIMING L11 '+(Date.now()-T11)+' '+'await expect.poll(async () => (await superFx(page)');
  const T12=Date.now();
  await frames(page);
  console.log('TIMING L12 '+(Date.now()-T12)+' '+'await frames(page);');
  const T13=Date.now();
  const f = await superFx(page);
  console.log('TIMING L13 '+(Date.now()-T13)+' '+'const f = await superFx(page);');
  expect(f?.sub).toBe('WATER');
  expect(f?.dim).toBeCloseTo(0.2, 2);
  expect(f?.bandAlpha).toBe(1);
  expect(f?.zoom).toBeGreaterThan(1);
  expect(f?.camZoom).toBeCloseTo(f?.zoom ?? 0, 3);
  // Paused frames hold it; stepping past the 40-tick freeze ends it and restores the camera.
  const T14=Date.now();
  await frames(page);
  console.log('TIMING L14 '+(Date.now()-T14)+' '+'await frames(page);');
  // (the live `fighters` read-out is left out: it follows the camera)
  expect({ ...(await superFx(page)), fighters: [] }).toEqual({ ...f, fighters: [] });
  const T15=Date.now();
  await page.evaluate(`window.__TTE__.arena.step(40)`);
  console.log('TIMING L15 '+(Date.now()-T15)+' '+'await page.evaluate(`window.__TTE__.arena.step(40)');
  const T16=Date.now();
  await frames(page);
  console.log('TIMING L16 '+(Date.now()-T16)+' '+'await frames(page);');
  const T17=Date.now();
  expect(await superFx(page)).toBeUndefined();
  console.log('TIMING L17 '+(Date.now()-T17)+' '+'expect(await superFx(page)).toBeUndefined();');
  // The pan camera (the demo hook mounts it too) takes the camera back: the real zoom is the pan framing's again.
  const T18=Date.now();
  const cam = await page.evaluate<{ zoom: number; camZoom: number }>(`window.__TTE__.arena.camera()`);
  console.log('TIMING L18 '+(Date.now()-T18)+' '+'const cam = await page.evaluate<{ zoom: number; ca');
  expect(cam.camZoom).toBeCloseTo(cam.zoom, 3);
  expect(cam.zoom).toBeLessThanOrEqual(1);
  const T19=Date.now();
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(listeners);
  console.log('TIMING L19 '+(Date.now()-T19)+' '+'expect(await page.evaluate<number>(`window.__TTE__');

  // Reduced motion: no slide or punch-in, but the dim, band and name stay.
  const T20=Date.now();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  console.log('TIMING L20 '+(Date.now()-T20)+' '+"await page.emulateMedia({ reducedMotion: 'reduce' ");
  // The first cast's shake is a real-time effect; let it run out so the check below sees only the second cast.
  const T21=Date.now();
  await expect.poll(() => page.evaluate<boolean>(`window.__TTE__.arena.shaking()`), { message: 'first cast shake ends' }).toBe(false);
  console.log('TIMING L21 '+(Date.now()-T21)+' '+'await expect.poll(() => page.evaluate<boolean>(`wi');
  const T22=Date.now();
  await cast(page, 10, false);
  console.log('TIMING L22 '+(Date.now()-T22)+' '+'await cast(page, 10, false);');
  const T23=Date.now();
  await expect.poll(async () => (await superFx(page))?.name, { message: 'GLACIER CRASH super cut-in shows (reduced motion)' }).toBe('GLACIER CRASH');
  console.log('TIMING L23 '+(Date.now()-T23)+' '+'await expect.poll(async () => (await superFx(page)');
  const T24=Date.now();
  await frames(page);
  console.log('TIMING L24 '+(Date.now()-T24)+' '+'await frames(page);');
  const T25=Date.now();
  const r = await superFx(page);
  console.log('TIMING L25 '+(Date.now()-T25)+' '+'const r = await superFx(page);');
  expect(r?.slide).toBe(0);
  expect(r?.zoom).toBe(1);
  expect(r?.camZoom).toBe(1);
  expect(r?.dim).toBeCloseTo(0.2, 2);
  expect(r?.bandAlpha).toBe(1);
  const T26=Date.now();
  expect(await page.evaluate<boolean>(`window.__TTE__.arena.shaking()`)).toBe(false);
  console.log('TIMING L26 '+(Date.now()-T26)+' '+'expect(await page.evaluate<boolean>(`window.__TTE_');
  const T27=Date.now();
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(listeners);
  console.log('TIMING L27 '+(Date.now()-T27)+' '+'expect(await page.evaluate<number>(`window.__TTE__');
  const T28=Date.now();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  console.log('TIMING L28 '+(Date.now()-T28)+' '+"await page.emulateMedia({ reducedMotion: 'no-prefe");
  expect(errors).toEqual([]);
});

test('Arcade: a super pressed during FIGHT! takes the centre; the banner is not drawn under it and does not return', async () => {
  // fight-banner-overlap-super-effect: the lane rule (banner-lanes.ts) drops FIGHT! while the cut-in is up, so the two never overlap.
  const errors = collectErrors(page);
  const visible = (): Promise<boolean | undefined> => page.evaluate<boolean | undefined>(`window.__TTE__.arena.rounds().then((r) => r?.visible)`);
  const T29=Date.now();
  await page.goto(`${START}&ff=arcade#arcade`);
  console.log('TIMING L29 '+(Date.now()-T29)+' '+'await page.goto(`${START}&ff=arcade#arcade`);');
  const T30=Date.now();
  await page.getByRole('button', { name: 'Fight!' }).click();
  console.log('TIMING L30 '+(Date.now()-T30)+' '+"await page.getByRole('button', { name: 'Fight!' })");
  const T31=Date.now();
  await waitForArena(page);
  console.log('TIMING L31 '+(Date.now()-T31)+' '+'await waitForArena(page);');
  // The round HUD is a lazy chunk: wait for it, then the intro (tick 91) is where FIGHT! starts and the super is pressed.
  const T32=Date.now();
  await expect.poll(async () => page.evaluate<string | undefined>(`window.__TTE__.arena.rounds().then((r) => r?.main)`), { message: 'round HUD shows ROUND 1' }).toBe('ROUND 1');
  console.log('TIMING L32 '+(Date.now()-T32)+' '+'await expect.poll(async () => page.evaluate<string');
  const T33=Date.now();
  await cast(page, 5);
  console.log('TIMING L33 '+(Date.now()-T33)+' '+'await cast(page, 5);');
  const T34=Date.now();
  await expect.poll(async () => (await superFx(page))?.name, { message: 'super cut-in shows' }).toBeTruthy();
  console.log('TIMING L34 '+(Date.now()-T34)+' '+'await expect.poll(async () => (await superFx(page)');
  const T35=Date.now();
  await frames(page);
  console.log('TIMING L35 '+(Date.now()-T35)+' '+'await frames(page);');
  const T36=Date.now();
  expect(await visible()).toBe(false);
  console.log('TIMING L36 '+(Date.now()-T36)+' '+'expect(await visible()).toBe(false);');
  if (process.env['SHOT_DIR']) await page.locator('#game canvas').screenshot({ path: `${process.env['SHOT_DIR']}/fight-banner-super.png` });
  // Past the freeze the cut-in is gone and the dropped FIGHT! does not come back over the burst.
  const T37=Date.now();
  await page.evaluate(`window.__TTE__.arena.step(45)`);
  console.log('TIMING L37 '+(Date.now()-T37)+' '+'await page.evaluate(`window.__TTE__.arena.step(45)');
  const T38=Date.now();
  await frames(page);
  console.log('TIMING L38 '+(Date.now()-T38)+' '+'await frames(page);');
  const T39=Date.now();
  expect(await superFx(page)).toBeUndefined();
  console.log('TIMING L39 '+(Date.now()-T39)+' '+'expect(await superFx(page)).toBeUndefined();');
  const T40=Date.now();
  expect(await visible()).toBe(false);
  console.log('TIMING L40 '+(Date.now()-T40)+' '+'expect(await visible()).toBe(false);');
  expect(errors).toEqual([]);
});

test('Classic: the super bit does nothing and no cinematic shows', async () => {
  const errors = collectErrors(page);
  const T41=Date.now();
  await castSuper(page, 'arenaDemo', 5);
  console.log('TIMING L41 '+(Date.now()-T41)+' '+"await castSuper(page, 'arenaDemo', 5);");
  const T42=Date.now();
  await frames(page);
  console.log('TIMING L42 '+(Date.now()-T42)+' '+'await frames(page);');
  const T43=Date.now();
  expect(await superFx(page)).toBeUndefined();
  console.log('TIMING L43 '+(Date.now()-T43)+' '+'expect(await superFx(page)).toBeUndefined();');
  expect(errors).toEqual([]);
});
