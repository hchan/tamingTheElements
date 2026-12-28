import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture spec (idea tips-card-small-windows-1228). Removed before the final commit.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/tips-card-shots';

const MEASURE = `(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
  const card = document.querySelector('#firstRunHint');
  const done = document.querySelector('#firstRunHint .firstRunDone');
  const keys = document.querySelector('#arcadeKeysHint');
  const d = done && done.getBoundingClientRect();
  const hit = d && document.elementFromPoint(d.left + d.width / 2, d.top + d.height / 2);
  return JSON.stringify({ win: [innerWidth, innerHeight], game: r(document.querySelector('#game')), picture: r(document.querySelector('#game canvas')),
    card: r(card), done: r(done), doneHit: hit === done, keys: keys && getComputedStyle(keys).visibility !== 'hidden' ? r(keys) : null,
    font: card && getComputedStyle(card).fontSize, fighters: window.__TTE__.arena.characters().map((c) => [c.team, Math.round(c.x), Math.round(c.y)]) });
})()`;

async function run(page: Page, name: string, two: boolean, smallest = false): Promise<void> {
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 || ms === 8000 ? 600000 : ms, ...a); })()`);
  await page.goto(`${START}&ff=arcade#arcade`);
  if (smallest) await page.addStyleTag({ content: '#game { --canvas-fraction: 0.625 !important; }' });
  if (two) await page.getByLabel('Who plays').selectOption('local');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page, { timeout: 90_000 });
  await page.evaluate(`window.__TTE__.arena.step(110)`);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await frames(page);
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/${name}.json`, await page.evaluate<string>(MEASURE));
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

for (const [width, height] of [[800, 1000], [1000, 500], [900, 450], [1280, 720]] as const) {
  const size = `${String(width)}x${String(height)}`;
  test.describe(size, () => {
    test.use({ viewport: { width, height } });
    for (const two of [false, true]) {
      test(`tips card ${two ? 'two players' : 'one player'} ${size}`, async ({ page }) => {
        test.setTimeout(240_000);
        const errors = collectErrors(page);
        await run(page, `${size}-${two ? '2p' : '1p'}`, two);
        expect(errors).toEqual([]);
      });
    }
  });
}

for (const [width, height, smallest] of [[960, 950, false], [960, 900, false], [800, 1000, true], [900, 450, true]] as const) {
  const size = `${String(width)}x${String(height)}${smallest ? '-smallest' : ''}`;
  test.describe(size, () => {
    test.use({ viewport: { width, height } });
    for (const two of [false, true]) {
      test(`tips card ${two ? 'two players' : 'one player'} ${size}`, async ({ page }) => {
        test.setTimeout(240_000);
        const errors = collectErrors(page);
        await run(page, `${size}-${two ? '2p' : '1p'}`, two, smallest);
        expect(errors).toEqual([]);
      });
    }
  });
}
