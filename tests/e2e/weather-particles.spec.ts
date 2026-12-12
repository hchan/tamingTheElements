import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ARENA_READY, START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Weather particle art pass (view only): each element weather runs its grim textured emitter layers (set SHOT_DIR=<dir>
// to save weather-art-<kind>.png there for a visual check; no screenshot is taken otherwise, so stalled frames cannot time the test out); reduced motion runs none; Eclipse has none.
// Page-side code is passed as strings because tsconfig.node has no DOM lib. Manual stepping, effects on view ticks.

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const frames = (page: Page, n = 2): Promise<unknown> =>
  page.evaluate(`new Promise((r) => { let n = ${String(n)}; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const state = async (page: Page): Promise<{ kind: number; emitters: number; tint: number }> => {
  await frames(page);
  return page.evaluate<{ kind: number; emitters: number; tint: number }>(`window.__TTE__.arena.weather()`);
};

async function demo(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await page.waitForFunction(ARENA_READY);
  await step(page, INTRO);
}

const NAMES = ['sun', 'rain', 'sand', 'gale'] as const;

test('each element weather runs its textured particle layers and fades out with it', async ({ page }) => {
  test.setTimeout(180_000); // four 60-tick steps plus 30 frames each, and a 500-tick fade: slow on a loaded SwiftShader PC
  const errors = collectErrors(page);
  await demo(page);
  for (const kind of [1, 2, 3, 4]) { // enumerates the four kinds, one shot each, after a manual step
    await page.evaluate(`window.__TTE__.arena.setWeather(${String(kind)}, 0)`);
    await step(page, 60);
    await frames(page, 30);
    const s = await state(page);
    expect(s).toMatchObject({ kind, emitters: 3 });
    expect(s.tint).toBeGreaterThan(0);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({ path: `${SHOT_DIR}/weather-art-${NAMES[kind - 1] ?? 'x'}.png` });
    }
  }
  await page.evaluate(`window.__TTE__.arena.setWeather(5, 0)`);
  await step(page, 5);
  expect(await state(page)).toMatchObject({ kind: 5, emitters: 0 });
  await step(page, 500);
  expect(await state(page)).toMatchObject({ kind: 0, emitters: 0 });
  expect(errors).toEqual([]);
});

test('reduced motion: no particle emitters, the tint stays', async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demo(page);
  await page.evaluate(`window.__TTE__.arena.setWeather(3, 0)`);
  await step(page, 60);
  const s = await state(page);
  expect(s).toMatchObject({ kind: 3, emitters: 0 });
  expect(s.tint).toBeGreaterThan(0);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/weather-art-reduced.png` });
  }
  expect(errors).toEqual([]);
});

// Long gate (no @smoke tag): visual, one Arcade launch from the menu. The textured emitters spawn over the camera's
// visible window and follow its scroll; SHOT_DIR (+ SHOT_TAG) saves the screenshot for a before/after look.
test('pan camera scrolled right: textured weather layers run and (with SHOT_DIR) are captured', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 1560, 380, 0); a.place(foe.id, 1700, 380, 4); })()`);
  await expect.poll(async () => (await page.evaluate<{ scrollX: number }>(`window.__TTE__.arena.camera()`)).scrollX, { timeout: 15_000, message: 'camera pans right after fighters are placed' }).toBeGreaterThan(400);
  await page.evaluate(`window.__TTE__.arena.setWeather(1, 0)`);
  await step(page, 60);
  await frames(page, 30);
  expect(await state(page)).toMatchObject({ kind: 1, emitters: 3 });
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/weather-pan-right${process.env['SHOT_TAG'] ?? ''}.png` });
  }
  expect(errors).toEqual([]);
});
