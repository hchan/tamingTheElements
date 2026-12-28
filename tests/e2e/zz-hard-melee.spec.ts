import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { frames, waitForArena } from './support/wait';
import { START, collectErrors } from './parity/helpers';

// TEMPORARY look at a Hard melee computer opponent against a player who stands still (computer-uses-every-move-1228).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
type Char = { id: number; team: number; x: number; y: number; hp: number; maxHp: number };

for (const foe of ['durrok', 'cyclonius']) {
  test(`hard ${foe} closes in and hits`, async ({ page }) => {
    test.slow();
    mkdirSync(DIR, { recursive: true });
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('fiara');
    await page.getByLabel('AI race').selectOption(foe);
    await page.locator('#arcadeLevel').selectOption('hard');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.stepLive(91)');
    const log: string[] = [];
    for (let i = 0; i < 24; i++) {
      await page.evaluate('window.__TTE__.arena.stepLive(25)');
      const chars = await page.evaluate<Char[]>('window.__TTE__.arena.characters()');
      log.push(chars.map((c) => `${String(Math.round(c.x))},${String(Math.round(c.y))} hp ${String(c.hp)}/${String(c.maxHp)}`).join(' | '));
      if (i % 4 === 3) {
        await frames(page);
        await page.locator('#game canvas').screenshot({ path: `${DIR}/hard-${foe}-${String(i).padStart(2, '0')}.png` });
      }
    }
    console.log(`LOG ${foe}\n${log.join('\n')}`);
    expect(errors).toEqual([]);
  });
}
