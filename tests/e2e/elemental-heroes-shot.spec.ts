import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Ishimi, Morblass and Echo as grim elemental beings (ideas/in-progress/elemental-heroes-grim): each hero faces a foil on the Arcade stage;
// SHOT_DIR=<dir> saves headless screenshots for eyeballing (never needed to pass).

const SHOT_DIR = process.env['SHOT_DIR'];
const PAIRS = [
  { race: 'ishimi', foe: 'fiara' },
  { race: 'morblass', foe: 'curomo' },
  { race: 'echo', foe: 'rokcore' },
  { race: 'ishimi', foe: 'echo' },
  { race: 'morblass', foe: 'cyclonius' },
] as const;

for (const p of PAIRS) {
  test(`${p.race} vs ${p.foe} renders from its sheet`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(p.race);
    await page.getByLabel('AI race').selectOption(p.foe);
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`window.__TTE__.arena.step(91)`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 900, 360, 4); })()`);
    await page.evaluate(`window.__TTE__.arena.step(20)`);
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    await expect.poll(async () => page.evaluate<string[]>(`window.__TTE__.arena.sheets().then((s) => s ? s.loaded : [])`), { timeout: 90_000, message: `${p.race} and ${p.foe} sheets load` }).toEqual(expect.arrayContaining([p.race, p.foe]));
    const xs = await page.evaluate<number[]>(`window.__TTE__.arena.characters().map((c) => c.x)`);
    expect(xs.length, 'two characters in the arena').toBe(2);
    const [x0 = 0, x1 = 0] = xs;
    expect(x1 - x0, 'both placed apart as asked').toBeGreaterThan(200);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({ path: `${SHOT_DIR}/${p.race}-vs-${p.foe}.png` });
    }
    expect(errors).toEqual([]);
  });
}
