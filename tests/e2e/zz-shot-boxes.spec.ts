import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Temporary: pictures of upright and diagonal shots, removed after one run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
interface Who { id: number; team: number }
const run = (page: Page, code: string): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; ${code} })()`);
const AIMS = { north: [450, 200], south: [200, 450] } as const;

for (const [hero, bit] of [['fiara', 5], ['hyalia', 4]] as const) {
  test(`shots of ${hero}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('rokcore');
    await page.getByRole('radio', { name: /^✓?Water$/ }).click();
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page);
    await run(page, 'a.step(140, [0, 0]);');
    await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
    const all: Who[] = await page.evaluate('window.__TTE__.arena.characters()');
    const me = String(all.find((c) => c.team === 0)?.id ?? 0);
    const foe = String(all.find((c) => c.team === 1)?.id ?? 0);
    mkdirSync(DIR, { recursive: true });
    for (const [name, [mine, theirs]] of Object.entries(AIMS)) {
      for (const wait of [2, 4, 6]) {
        await run(page, `a.step(150, [0, 0]); a.place(${me}, 600, ${String(mine)}, 0); a.place(${foe}, 600, ${String(theirs)}, 0); a.step(1, [${String(1 << bit)}, 0]); a.step(${String(wait)}, [0, 0]);`);
        await framesN(page, 4);
        await page.screenshot({ path: `${DIR}/up-${hero}-${name}-${String(wait)}.png` });
      }
    }
    expect(errors).toEqual([]);
  });
}
