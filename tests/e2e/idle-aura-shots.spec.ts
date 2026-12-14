import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { isIgnoredConsoleError } from './parity/console-filter';
import { waitForArena } from './support/wait';

// Idle element auras (idea idle-element-auras, IA9): the halo, rim and motes of a standing hero had no real-game shot. One arena
// demo per element hero; shots go to SHOT_DIR when set, else the test output dir. Asserts only that a frame was drawn cleanly.
const HEROES: ReadonlyArray<readonly [string, string]> = [['fire', 'lavax'], ['water', 'curomo'], ['air', 'echo'], ['earth', 'rokcore']];
const SHOT_DIR = process.env['SHOT_DIR'];

for (const [element, hero] of HEROES) {
  test(`idle ${element} aura on a standing ${hero}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?ff=arenaDemo&manual=1&seed=7&hero=${hero}&foe=dummy`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(120, [0, 0])');
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const dir = SHOT_DIR ?? info.outputDir;
    mkdirSync(dir, { recursive: true });
    const shot = await page.locator('#game canvas').screenshot({ path: `${dir}/idle-aura-${element}.png` });
    expect(shot.length).toBeGreaterThan(2000);
    expect(errors).toEqual([]);
  });
}
