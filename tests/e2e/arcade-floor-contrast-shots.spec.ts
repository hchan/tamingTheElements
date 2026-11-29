import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Floor-contrast shots (ideas/brainstorm/floor-contrast-per-element-shots.md): the fixed-tick shots of headless-fixed-tick-shots.spec.ts
// go through the arcade stage pick, so each element's real tile floor is behind the hero. The hero calls its own weather to swap the
// stage (as arcade-stage-floors.spec.ts), then banner-free idle and super shots are taken at exact ticks (manual=1 holds the sim).
// Shots go to .scratch/floor-contrast/ (or $SHOT_DIR) and are attached. Long gate (visual, no @smoke).
const WEATHER = 1 << 14;
const SUPER = 1 << 13;
const CASES: ReadonlyArray<readonly [string, string, number]> = [['fire', 'sindarosa', 1], ['water', 'curomo', 2], ['air', 'echo', 4], ['earth', 'rokcore', 3]];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/floor-contrast';
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

for (const [element, hero, stage] of CASES) {
  test(`floor contrast shots on the arcade ${element} stage`, async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
    await page.evaluate(FRAMES);
    const t = await page.evaluate<{ stage: number; backdrop: string } | undefined>('window.__TTE__.arena.terrain()');
    expect(t).toMatchObject({ stage, backdrop: element });
    mkdirSync(DIR, { recursive: true });
    const shot = async (name: string): Promise<void> => {
      await page.evaluate(FRAMES);
      const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}-${element}.png` });
      await info.attach(`${name}-${element}`, { body: png, contentType: 'image/png' });
      expect(png.length).toBeGreaterThan(2000);
    };
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 500, 360, 0); a.place(f.id, 900, 360, 4); a.step(150, [0, 0]); })()`);
    await shot('idle');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); a.step(15, [0, 0]); })()`);
    await shot('super');
    expect(errors).toEqual([]);
  });
}
