import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { isIgnoredConsoleError } from './parity/console-filter';
import { waitForArena } from './support/wait';

// Real-game Versus shots of two ability cast cues (view only): the Chaos Orb gather (chaos-orb-cue.ts, Eternal Void casts it)
// and the Boulder Roll path (boulder-path-fx.ts, 'rollpath' in ability-aura-view.ts, Quarrak casts it). Shots go to SHOT_DIR
// when set, else the test output dir; the assertion is that frames were drawn and nothing errored.
const SECONDARY = 32;
const SHOT_DIR = process.env['SHOT_DIR'];
const CASES: ReadonlyArray<{ name: string; p1: string; foe: string; caster: 'me' | 'foe'; ticks: readonly number[] }> = [
  { name: 'chaos-orb', p1: 'lavax', foe: 'eternal-void', caster: 'foe', ticks: [2, 8, 16] },
  { name: 'boulder-roll', p1: 'quarrak', foe: 'pax', caster: 'me', ticks: [2, 10, 24] },
];

for (const c of CASES) {
  test(`${c.name} cast cue renders`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?ff=arenaDemo,arcade,roster24&manual=1&seed=7&p1=${c.p1}&foe=${c.foe}`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    const frames = (): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const dir = SHOT_DIR ?? info.outputDir;
    mkdirSync(dir, { recursive: true });
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 300, 380, 0); a.place(foe.id, 1000, 380, 4); })()`);
    const cmd = c.caster === 'me' ? `[${String(SECONDARY)}, 0]` : `[0, ${String(SECONDARY)}]`;
    await page.evaluate(`window.__TTE__.arena.step(1, ${cmd})`);
    let at = 1;
    for (const t of c.ticks) {
      await page.evaluate(`window.__TTE__.arena.step(${String(t - at)}, [0, 0])`);
      at = t;
      await frames();
      const shot = await page.locator('#game canvas').screenshot({ path: `${dir}/${c.name}-t${String(t)}.png` });
      expect(shot.length).toBeGreaterThan(2000);
    }
    expect(errors).toEqual([]);
  });
}
