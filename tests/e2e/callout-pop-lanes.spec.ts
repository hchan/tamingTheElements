import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// CALLOUT-POP-1: the clearance claims (>= 7 px from the pop, under the popCeil ceiling over the bench row, sideways slide) are pure and live in
// src/game/fx/pop-lanes-callout.test.ts. What stays here is the real-game check under reduced motion (S4) and its screenshot. Page-side code is
// passed as strings (tsconfig.node has no DOM lib).
// SHOT_DIR=<dir> saves the screenshots there (headless), else they go to the test output.
const SNAG = 16;
const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];

interface Box { x: number; y: number; w: number; h: number }
interface Overlays { pops: Box[]; callouts: Box[]; hudCallouts: Box[]; chips: Box[][]; frame: Box }

const raf2 = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const overlays = (page: Page): Promise<Overlays> => page.evaluate<Overlays>(`window.__TTE__.arena.overlays()`);

/** Space between two rects along the axis where they are furthest apart (negative: they overlap on both axes). */
const gapBetween = (a: Box, b: Box): number => Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#game canvas').screenshot({ path: SHOT_DIR ? `${SHOT_DIR}/${name}.png` : info.outputPath(`${name}.png`) });
}

async function settleCamera(page: Page): Promise<void> {
  let last = '';
  for (let i = 0; i < 40; i++) {
    const cam = JSON.stringify(await page.evaluate(`window.__TTE__.arena.camera()`));
    if (cam === last) return;
    last = cam;
    await raf2(page);
  }
}

/** Snag run: pick the two races from the menu, root the foe, then hit it so a pop rides over the ROOTED call-out. */
async function rootedWithPop(page: Page, reduced: boolean): Promise<void> {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('treenoc');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 700, 380, 0); a.place(f.id, 780, 380, 4); })()`);
  await raf2(page);
  // The Snag itself hurts (a pop) and roots (the ROOTED call-out), so both ride over the same fighter; poll tick by tick, the call-out is short.
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(SNAG)}, 0])`);
  let rooted = false;
  for (let i = 0; i < 30 && !rooted; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1)`);
    await raf2(page);
    rooted = ((await page.evaluate<{ pops: string[] } | undefined>(`window.__TTE__.arena.defence()`))?.pops ?? []).includes('ROOTED');
  }
  expect(rooted, 'the Snag rooted the foe').toBe(true);
  await raf2(page);
}

test.describe('reduced motion', () => {
  test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  test('S4: no white pop, call-outs hold still and the grey numbers keep clear of them', async ({ page }, info) => {
    const errors = collectErrors(page);
    await rootedWithPop(page, true);
    await settleCamera(page);
    expect((await page.evaluate<{ pops: number } | undefined>(`window.__TTE__.arena.shockFx()`))?.pops ?? 0).toBe(0);
    let bottoms: number[] | undefined;
    for (let i = 0; i < 8; i++) {
      await page.evaluate(`window.__TTE__.arena.step(2)`);
      await raf2(page);
      const ov = await overlays(page);
      const now = ov.callouts.map((c) => c.y + c.h);
      if (bottoms?.length === now.length) expect(now).toEqual(bottoms);
      bottoms = now;
      const fx = await page.evaluate<{ numberBoxes: Box[] } | undefined>(`window.__TTE__.arena.fx()`);
      for (const n of fx?.numberBoxes ?? []) for (const c of ov.hudCallouts) expect(gapBetween(n, c), `grey number ${JSON.stringify(n)} on call-out ${JSON.stringify(c)}`).toBeGreaterThanOrEqual(0);
    }
    expect(bottoms?.length ?? 0).toBeGreaterThan(0);
    await shot(page, info, 's4-reduced');
    expect(errors).toEqual([]);
  });
});
