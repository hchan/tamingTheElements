import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { isIgnoredConsoleError } from './parity/console-filter';
import { waitForArena } from './support/wait';

// Chaos Bolt / Chaos Orb halo (SPRITE_BOOST in projectile-view.ts) was only shot on the void floor. The Eternal Void boss casts
// both against a fire, water, earth and air hero, so the dark violet sprite is seen on each element's floor. Shots go to
// SHOT_DIR when set, else the test output dir; the assertion is only that a frame was drawn and nothing errored.
const PRIMARY = 16;
const SECONDARY = 32;
const FLOORS: ReadonlyArray<readonly [string, string]> = [['fire', 'lavax'], ['water', 'curomo'], ['earth', 'rokcore'], ['air', 'echo']];
const SHOT_DIR = process.env['SHOT_DIR'];

for (const [element, hero] of FLOORS) {
  test(`Eternal Void Chaos Bolt and Orb read on the ${element} floor`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?ff=arenaDemo&manual=1&seed=7&p1=${hero}&foe=eternal-void`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    const frames = (): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const dir = SHOT_DIR ?? info.outputDir;
    mkdirSync(dir, { recursive: true });
    for (const [name, cmd] of [['bolt', PRIMARY], ['orb', SECONDARY]] as const) {
      await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 160, 380, 0); a.place(foe.id, 700, 380, 4); })()`);
      await page.evaluate(`window.__TTE__.arena.step(1, [0, ${String(cmd)}])`);
      await page.evaluate('window.__TTE__.arena.step(14, [0, 0])');
      await frames();
      const shot = await page.locator('#game canvas').screenshot({ path: `${dir}/chaos-${name}-${element}.png` });
      expect(shot.length).toBeGreaterThan(2000);
      await page.evaluate('window.__TTE__.arena.step(150, [0, 0])');
    }
    expect(errors).toEqual([]);
  });
}
