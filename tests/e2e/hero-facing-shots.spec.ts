import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Hero facing re-audit (idea hero-facing-reaudit-after-roster24-art): one real-game idle and attack frame per hero, as P1 (left)
// and as the foe (right), to check each baked sheet looks at its opponent. Shots go to SHOT_DIR when set, else the output dir.
// Asserts nothing about pixels; the verdict is made by eye from the contact sheets (see the idea file).
const HEROES = ['abyssor', 'brazgor', 'curomo', 'cyclonius', 'durrok', 'echo', 'fiara', 'glimmaw', 'hyalia', 'ishimi', 'kindrel', 'lavax',
  'morblass', 'nykra', 'ouroth', 'pax', 'quarrak', 'rokcore', 'sindarosa', 'treenoc', 'umbrel', 'vortigal', 'wispera', 'zephra'];
const SHOT_DIR = process.env['SHOT_DIR'];
const raf = (page: import('@playwright/test').Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');

for (const slug of HEROES) {
  const other = slug === 'fiara' ? 'brazgor' : 'fiara';
  for (const side of ['p1', 'foe'] as const) {
    test(`facing ${slug} as ${side}`, async ({ page }, info) => {
      const errors = collectErrors(page);
      const [hero, foe] = side === 'p1' ? [slug, other] : [other, slug];
      await page.goto(`/?manual=1&seed=7&hero=${hero}&foe=${foe}`);
      await page.locator('#game canvas').waitFor();
      await waitForArena(page);
      await page.evaluate('window.__TTE__.arena.step(260)');
      await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
      const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
      // Guard: a live fight has both teams, so a blank page fails.
      expect(chars.some((c) => c.team === 0) && chars.some((c) => c.team === 1)).toBe(true);
      const me = chars.find((c) => c.team === 0);
      const them = chars.find((c) => c.team === 1);
      await page.evaluate(`window.__TTE__.arena.place(${String(me?.id)}, 500, 300, 0); window.__TTE__.arena.place(${String(them?.id)}, 700, 300, 0); window.__TTE__.arena.step(1)`);
      await raf(page);
      const dir = SHOT_DIR ?? info.outputDir;
      mkdirSync(dir, { recursive: true });
      const shot = async (n: string): Promise<void> => { await page.locator('#game canvas').screenshot({ path: `${dir}/facing-${slug}-${side}-${n}.png` }); };
      await shot('idle');
      // The attacked side swings: P1 holds the attack bit, the foe's own frame is the idle one plus its reaction.
      const cmds = side === 'p1' ? '[16, 0]' : '[0, 0]';
      await page.evaluate(`window.__TTE__.arena.step(6, ${cmds})`);
      await raf(page);
      await shot('attack');
      expect(errors).toEqual([]);
    });
  }
}
