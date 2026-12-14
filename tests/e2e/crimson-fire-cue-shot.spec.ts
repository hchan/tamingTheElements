import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { isIgnoredConsoleError } from './parity/console-filter';
import { waitForArena } from './support/wait';

// Crimson Fire cast cue (src/game/fx/crimson-fire-cue.ts) was merged without anyone viewing the wedge. Lavax owns crimson-fire as
// its primary. Shots go to SHOT_DIR when set, else the test output dir; the assertion is only that frames were drawn, no errors.
const PRIMARY = 16;
const SHOT_DIR = process.env['SHOT_DIR'];

for (const reduced of [false, true]) {
  test(`Lavax Crimson Fire wedge cue${reduced ? ' (reduced motion)' : ''}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?ff=arenaDemo&manual=1&seed=7&p1=lavax&foe=eternal-void');
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    const frames = (): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const dir = SHOT_DIR ?? info.outputDir;
    mkdirSync(dir, { recursive: true });
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 260, 380, 0); a.place(foe.id, 760, 380, 4); })()`);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
    let done = 1;
    for (const at of [2, 4, 7, 12]) {
      await page.evaluate(`window.__TTE__.arena.step(${String(at - done)}, [0, 0])`);
      done = at;
      await frames();
      const shot = await page.locator('#game canvas').screenshot({ path: `${dir}/crimson-${reduced ? 'reduced-' : ''}t${String(at)}.png` });
      expect(shot.length).toBeGreaterThan(2000);
    }
    expect(errors).toEqual([]);
  });
}
