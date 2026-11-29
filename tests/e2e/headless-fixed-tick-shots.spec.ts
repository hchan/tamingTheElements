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
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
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
