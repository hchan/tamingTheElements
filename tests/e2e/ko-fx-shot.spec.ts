import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// The KO punch frame: the final blow desaturates the picture; reduced motion shows no wash. The sim stays paused (manual
// stepping), so the wash is jumped to its peak with the shockSeek probe and screenshotted there.
// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const INTRO = 91;

interface Shock {
  washAge: number;
  wash: number;
  split: number;
  rings: number;
}
const shock = (page: Page): Promise<Shock | undefined> => page.evaluate<Shock | undefined>(`window.__TTE__.arena.shockFx()`);

async function ko(page: Page, arm = ''): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO + 20)})`);
  const [foe] = await characters(page, 1);
  if (arm !== '') await page.evaluate(arm);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foe?.id)}, 0); a.step(1); })()`);
}

test('Arcade: the KO drains the colour; the peak frame is captured', async ({ page }, info) => {
  const errors = collectErrors(page);
  await ko(page);
  await expect.poll(async () => (await shock(page))?.washAge, { message: 'shockwave wash age starts at 0' }).toBe(0);
  await page.evaluate(`window.__TTE__.arena.shockSeek(200)`);
  expect((await shock(page))?.wash).toBeGreaterThan(0.3);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const shot = await page.locator('#game canvas').screenshot({ path: info.outputPath('ko-peak.png') });
  expect(shot.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});

test('Arcade: the KO splits red and blue for a beat (before/after frames captured)', async ({ page }, info) => {
  const errors = collectErrors(page);
  await ko(page);
  await expect.poll(async () => (await shock(page))?.washAge, { message: 'shockwave wash age starts at 0' }).toBe(0);
  const frame = (): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  // The filter module loads lazily: wait until it exists (the split is not driven while the sim is paused), then jump to the peak.
  await expect.poll(async () => { await page.evaluate(`window.__TTE__.arena.shockSeek(40)`); return (await shock(page))?.split; }, { message: 'shockwave split grows after seeking' }).toBeGreaterThan(0.002);
  expect((await shock(page))?.split).toBeGreaterThan(0.002);
  await frame();
  await page.locator('#game canvas').screenshot({ path: info.outputPath('ko-split-on.png') });
  await page.evaluate(`window.__TTE__.arena.shockSeek(400)`);
  expect((await shock(page))?.split).toBe(0);
  await frame();
  await page.locator('#game canvas').screenshot({ path: info.outputPath('ko-split-off.png') });
  expect(errors).toEqual([]);
});

// The punch-in runs on the render clock (the camera's update), not the sim tick, so the paused sim still plays it. Its window is
// only 700 ms and a slow SwiftShader frame can skip over the peak, so the sampler is ARMED before the KO step (the lazy camera
// probe import is warmed first, so the first frame is not lost) and keeps sampling frames for a generous wall window; the peak
// total zoom over the pan zoom is read afterwards (QA r19; flaky 1 of 3 on main, peak 1.02).
const ARM_PEAK = `(() => {
  window.__koPeak = (async () => {
    const cam = () => window.__TTE__.arena.camera();
    await cam();
    let max = 1;
    const end = performance.now() + 3000;
    while (performance.now() < end) {
      const c = await cam();
      max = Math.max(max, c.camZoom / c.zoom);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return max;
  })();
})()`;
const READ_PEAK = `window.__koPeak`;

test('Arcade: the KO punch-in zooms the camera past 1.05x at its peak', async ({ page }) => {
  const errors = collectErrors(page);
  await ko(page, ARM_PEAK);
  expect(await page.evaluate<number>(READ_PEAK)).toBeGreaterThan(1.05);
  expect(errors).toEqual([]);
});

test('reduced motion: the KO punch-in does not zoom', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = collectErrors(page);
  await ko(page, ARM_PEAK);
  expect(await page.evaluate<number>(READ_PEAK)).toBeLessThan(1.001);
  expect(errors).toEqual([]);
});

test('reduced motion: no KO wash and no ring', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = collectErrors(page);
  await ko(page);
  const s = await shock(page);
  expect(s?.washAge ?? -1).toBe(-1);
  expect(s?.split ?? 0).toBe(0);
  expect(s?.rings ?? 0).toBe(0);
  expect(errors).toEqual([]);
});

// A super's hit (strength 3) rings the victim. Reduced motion draws none.
const SUPER = 1 << 13;
async function heavyHit(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate(`(() => {
    const a = window.__TTE__.arena;
    a.step(${String(INTRO)});
    const [me, foe] = a.characters();
    a.place(me.id, 300, 360, 0);
    a.place(foe.id, 450, 360, 4);
    a.setMeter(0, 1000);
    a.step(1, [${String(SUPER)}, 0]);
    a.step(60);
  })()`);
}

test('Arcade: a heavy hit throws a shockwave ring (peak frame captured); none under reduced motion', async ({ page }, info) => {
  const errors = collectErrors(page);
  await heavyHit(page);
  expect((await shock(page))?.rings).toBeGreaterThan(0);
  await page.evaluate(`window.__TTE__.arena.shockSeek(110)`);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const shot = await page.locator('#game canvas').screenshot({ path: info.outputPath('ring-peak.png') });
  expect(shot.length).toBeGreaterThan(2000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await heavyHit(page);
  expect((await shock(page))?.rings).toBe(0);
  expect(errors).toEqual([]);
});
