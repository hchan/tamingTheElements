import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { isIgnoredConsoleError } from './parity/console-filter';
import { waitForArena } from './support/wait';

// Real-game shot of Morblass's Icicles (secondary, sprite fx/icicles.png) in flight, after the keyed art integration.
// Shots go to SHOT_DIR when set, else the test output dir; the assertion is that frames were drawn and nothing errored.
const SECONDARY = 32;
const SHOT_DIR = process.env['SHOT_DIR'];

test('icicles fx renders in flight', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?ff=arenaDemo&manual=1&seed=7&hero=morblass&foe=fiara');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  const frames = (): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const dir = SHOT_DIR ?? info.outputDir;
  mkdirSync(dir, { recursive: true });
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 300, 380, 0); a.place(foe.id, 1000, 380, 4); })()`);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(SECONDARY)}, 0])`);
  let at = 1;
  for (const t of [4, 8, 14]) {
    await page.evaluate(`window.__TTE__.arena.step(${String(t - at)}, [0, 0])`);
    at = t;
    await frames();
    const shot = await page.locator('#game canvas').screenshot({ path: `${dir}/icicles-t${String(t)}.png` });
    expect(shot.length).toBeGreaterThan(2000);
  }
  expect(errors).toEqual([]);
});
