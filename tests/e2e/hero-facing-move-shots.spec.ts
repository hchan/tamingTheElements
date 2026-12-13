import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Hero facing while moving (idea hero-facing-wrong-direction-1212): one test per hero, shots of the hero as P1 on the left and on the
// right of its foe, idle, walking toward, walking away and walking up and down. Asserts nothing about pixels; judged by eye.
const HEROES = ['abyssor', 'brazgor', 'curomo', 'cyclonius', 'durrok', 'echo', 'fiara', 'glimmaw', 'hyalia', 'ishimi', 'kindrel', 'lavax',
  'morblass', 'nykra', 'ouroth', 'pax', 'quarrak', 'rokcore', 'sindarosa', 'treenoc', 'umbrel', 'vortigal', 'wispera', 'zephra'];
const SHOT_DIR = process.env['SHOT_DIR'];
const raf = (page: import('@playwright/test').Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
// Command bits: up 1, down 2, left 4, right 8.
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8;

for (const slug of HEROES) {
  const other = slug === 'fiara' ? 'brazgor' : 'fiara';
  test(`facing moves ${slug}`, async ({ page }, info) => {
    test.setTimeout(300_000); // nine screenshots under SwiftShader, well over the 60 s default
    const errors = collectErrors(page);
    await page.goto(`/?manual=1&seed=7&hero=${slug}&foe=${other}`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(260)');
    await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
    const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
    const me = String(chars.find((c) => c.team === 0)?.id);
    const them = String(chars.find((c) => c.team === 1)?.id);
    // Guard: a live fight has both teams, so a blank page fails.
    expect(chars.some((c) => c.team === 0) && chars.some((c) => c.team === 1)).toBe(true);
    const dir = SHOT_DIR ?? info.outputDir;
    mkdirSync(dir, { recursive: true });
    const put = (mx: number, my: number, fx: number): Promise<unknown> =>
      page.evaluate(`window.__TTE__.arena.place(${me}, ${String(mx)}, ${String(my)}, 0); window.__TTE__.arena.place(${them}, ${String(fx)}, 300, 0); window.__TTE__.arena.step(1)`);
    const shot = async (n: string, cmd: number, ticks: number): Promise<void> => {
      await page.evaluate(`window.__TTE__.arena.step(${String(ticks)}, [${String(cmd)}, 0])`);
      await raf(page);
      await page.locator('#game canvas').screenshot({ path: `${dir}/move-${slug}-${n}.png` });
    };
    await put(500, 300, 700);
    await shot('left-idle', 0, 6);
    await put(500, 300, 700);
    await shot('left-toward', RIGHT, 8);
    await put(500, 300, 700);
    await shot('left-away', LEFT, 8);
    await put(500, 300, 700);
    await shot('left-up', UP, 8);
    await put(500, 300, 700);
    await shot('left-down', DOWN, 8);
    await put(700, 300, 500);
    await shot('right-idle', 0, 6);
    await put(700, 300, 500);
    await shot('right-toward', LEFT, 8);
    await put(700, 300, 500);
    await shot('right-away', RIGHT, 8);
    await put(700, 300, 500);
    await shot('right-up', UP, 8);
    expect(errors).toEqual([]);
  });
}
