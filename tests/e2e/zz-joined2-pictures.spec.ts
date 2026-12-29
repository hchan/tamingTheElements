import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors, fixture, goToHash, seedViaGameMaster, storedSave } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Temporary: pictures for the second joined branch, removed after one run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const shot = async (page: Page, name: string): Promise<void> => {
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}.png` });
};
test.use({ reducedMotion: 'no-preference' });

interface Who { id: number; team: number; x: number; y: number; w: number; h: number }

test('gem power-ups in a two against two fight on water', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByRole('radio', { name: /^✓?Water$/ }).click();
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(140, [0, 0])');
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  const all = (): Promise<Who[]> => page.evaluate('window.__TTE__.arena.characters()');
  const words = (): Promise<string> => page.evaluate(`window.__TTE__.arena.hudTextSizes().map((t) => t.text).join('|')`);
  const me = (await all()).find((c) => c.team === 0) as Who;
  const foe = (await all()).find((c) => c.team === 1) as Who;
  const seen = new Set<string>();
  let popped = false;
  for (let y = 250; y <= 640 && !popped; y += 90) {
    for (let x = 40; x <= 1180 && !popped; x += 60) {
      await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(foe.id)}, ${String(x < 600 ? 1150 : 40)}, 600, 0); a.place(${String(me.id)}, ${String(x)}, ${String(y)}, 0); a.step(1, [0, 0]); })()`);
      await framesN(page, 2);
      const word = /BUBBLE|SHARDS|TIDAL/.exec(await words())?.[0];
      if (word === undefined || seen.has(word)) continue;
      seen.add(word);
      await framesN(page, 10);
      await shot(page, `gem2v2-${word.toLowerCase()}`);
      if (word !== 'BUBBLE') continue;
      for (let i = 0; i < 40 && !popped; i++) {
        await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, 500, 600, 1); a.place(${String(foe.id)}, 560, 600, -1); a.step(3, [0, ${String(i % 4 === 0 ? 1 << 4 : 0)}]); })()`);
        await framesN(page, 1);
        popped = !(await words()).includes('BUBBLE');
        if (popped || i % 8 === 0) await shot(page, `gem2v2-bubble-hit-${popped ? 'popped' : String(i)}`);
      }
      await framesN(page, 4);
      await shot(page, 'gem2v2-bubble-after');
    }
  }
  await test.info().attach('gem-words', { body: `${[...seen].join(',')} popped=${String(popped)}`, contentType: 'text/plain' });
  expect([...seen], 'a gem chip shows in a team fight').not.toEqual([]);
  expect(errors).toEqual([]);
});

test('the words after a save is brought in are on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await seedViaGameMaster(page, fixture('v0-ch2'));
  await goToHash(page, '#settings');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  const cur = await storedSave(page) as object;
  const body = JSON.stringify({ format: 'tte-save', schemaVersion: 1, savedAt: 1, data: { ...cur, chapter: 4 } });
  await page.locator('input[type=file]').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  await page.getByRole('alertdialog').getByRole('button', { name: 'Overwrite save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Save imported.' })).toBeInViewport({ ratio: 1 });
  await shot(page, 'settings-imported');
});

const RIGHT = 1 << 3;
const DOWN = 1 << 1;
const PRIMARY = 1 << 4;
const SECONDARY = 1 << 5;
const TRAP = 1 << 6;
/** Hero, what the picture is called, the held buttons, the ticks after the press to shoot at, and whether the foe stands on the spot. */
const MOVES: readonly (readonly [string, string, number, readonly number[], number])[] = [
  ['nykra', 'hoof-crash', PRIMARY, [3, 5, 5], 70],
  ['curomo', 'ice-shock-diagonal', PRIMARY | RIGHT | DOWN, [3, 5], 70],
  ['curomo', 'leech', TRAP, [30, 60, 40], 60],
  ['treenoc', 'strangling-diagonal', SECONDARY | RIGHT | DOWN, [3, 5], 70],
  ['treenoc', 'gnarlroot', TRAP, [60], 260],
  ['hyalia', 'filament', PRIMARY, [4, 6], 260],
  ['glimmaw', 'abyss-flash', SECONDARY, [13, 4, 4], 80],
];
for (const hero of [...new Set(MOVES.map((m) => m[0]))]) {
  test(`moves of ${hero} are drawn where they hit`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('rokcore');
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(170, [0, 0])');
    await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
    const all = await page.evaluate<Who[]>('window.__TTE__.arena.characters()');
    const me = all.find((c) => c.team === 0) as Who;
    const foe = all.find((c) => c.team === 1) as Who;
    for (const [, name, cmd, waits, gap] of MOVES.filter((m) => m[0] === hero)) {
      const diagonal = (cmd & DOWN) !== 0;
      await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(100, [0, 0]); a.place(${String(me.id)}, 500, 450, 2); a.place(${String(foe.id)}, ${String(500 + gap)}, ${String(diagonal ? 450 + gap : 450)}, 6); a.step(2, [${String(cmd)}, 0]); })()`);
      let at = 2;
      for (const wait of waits) {
        await page.evaluate(`window.__TTE__.arena.step(${String(wait)}, [0, ${name === 'leech' ? String(RIGHT) : '0'}])`);
        at += wait;
        await framesN(page, 3);
        await shot(page, `move-${name}-${String(at)}`);
      }
    }
  });
}
