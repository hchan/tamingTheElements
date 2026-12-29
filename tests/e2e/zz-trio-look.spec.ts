import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';
import { INTRO, KO_TO_ROUND_END, step } from './support/arcade-tag';

// TEMPORARY (trio-fights-seen-1229): a look at 3v3 fights; deleted before the branch is finished.
// Sequences are copied from the game canvas in-page (one rAF per frame), not with page.screenshot: that is too slow here.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
test.describe.configure({ retries: 0 });
test.beforeEach(() => {
  test.setTimeout(90_000);
  mkdirSync(DIR, { recursive: true });
});

const ENTRY = [1, 2, 3, 4, 6, 8, 10, 13, 16, 22, 30, 45];

/** Frames at `ticks` after now, the arena band (lower 3/4) of each drawn into one sheet; the file is rewritten every row. */
async function sequence(page: Page, name: string, ticks: number[]): Promise<void> {
  const rows = Math.ceil(ticks.length / 3);
  await page.evaluate(`(() => { const s = (window.__sheet = document.createElement('canvas')); s.width = 1920; s.height = ${String(rows * 270)}; })()`);
  let at = 0;
  for (const [i, t] of ticks.entries()) {
    await step(page, t - at);
    at = t;
    const label = `t+${String(t)} ${(await characters(page)).map((c) => `${String(c.team)}:${String(c.id)}@${String(Math.round(c.x))},${String(Math.round(c.y))}`).join(' ')}`;
    await page.evaluate(`new Promise((done) => requestAnimationFrame(() => {
      const src = document.querySelector('#game canvas'); const g = window.__sheet.getContext('2d');
      const x = ${String((i % 3) * 640)}, y = ${String(Math.floor(i / 3) * 270)};
      g.drawImage(src, 0, src.height / 4, src.width, (src.height * 3) / 4, x, y, 640, 270);
      g.fillStyle = '#fff'; g.fillRect(x, y + 252, 300, 18); g.fillStyle = '#000'; g.font = '14px monospace'; g.fillText(${JSON.stringify(label)}, x + 4, y + 266);
      g.strokeStyle = '#fff'; g.strokeRect(x, y, 640, 270); done();
    }))`);
    if (i % 3 === 2 || i === ticks.length - 1) {
      const url = await page.evaluate<string>(`window.__sheet.toDataURL('image/png')`);
      writeFileSync(`${DIR}/${name}.png`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    }
  }
}

const first = async (page: Page, team: number): Promise<{ id: number; x: number; y: number; maxHp: number }> => {
  const [c] = await characters(page, team);
  expect(c).toBeDefined();
  return c as never;
};
const setHp = (page: Page, id: number, hp: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.setHp(${String(id)}, ${String(Math.round(hp))})`);
const ko = async (page: Page, team: number): Promise<void> => {
  await setHp(page, (await first(page, team)).id, 0);
};
const place = (page: Page, id: number, x: number, y: number, dir: number): Promise<unknown> =>
  page.evaluate(`window.__TTE__.arena.place(${String(id)}, ${String(x)}, ${String(y)}, ${String(dir)})`);
const press = async (page: Page, code: string): Promise<void> => {
  await page.keyboard.down(code);
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up(code);
};
const shot = async (page: Page, name: string): Promise<void> => {
  await page.screenshot({ path: `${DIR}/${name}.png` });
};

async function fight(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('3');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('Your third hero (3v3)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO + 20);
}

test('HUD and tag 1280', async ({ page }) => {
  const errors = collectErrors(page);
  await fight(page, 1280, 720);
  await shot(page, 'a-hud-start');
  const lead = await first(page, 0);
  await setHp(page, lead.id, lead.maxHp * 0.45);
  await press(page, 'Digit9');
  await sequence(page, 'a-seq-tag', ENTRY);
  const second = await first(page, 0);
  await setHp(page, second.id, second.maxHp * 0.6);
  await step(page, 160);
  await press(page, 'Digit0');
  await step(page, 70);
  const third = await first(page, 0);
  await setHp(page, third.id, third.maxHp * 0.2);
  await step(page, 5);
  await shot(page, 'a-hud-hurt');
  expect(errors).toEqual([]);
});

test('knockout entrances 1280', async ({ page }) => {
  const errors = collectErrors(page);
  await fight(page, 1280, 720);
  await ko(page, 1);
  await sequence(page, 'b-seq-ko-foe', ENTRY);
  await step(page, 40);
  await ko(page, 0);
  await sequence(page, 'b-seq-ko-you', ENTRY);
  await shot(page, 'b-hud-after-kos');
  await step(page, 40);
  let me = await first(page, 0);
  let foe = await first(page, 1);
  await place(page, foe.id, 4, foe.y, 1);
  await place(page, me.id, 110, me.y, 3);
  await step(page, 1);
  await ko(page, 1);
  await sequence(page, 'b-seq-ko-wall-left', ENTRY.slice(0, 9));
  await step(page, 40);
  me = await first(page, 0);
  foe = await first(page, 1);
  await place(page, me.id, 1840, me.y, 3);
  await place(page, foe.id, 1720, foe.y, 1);
  await step(page, 1);
  await ko(page, 0);
  await sequence(page, 'b-seq-ko-wall-right', ENTRY.slice(0, 9));
  await shot(page, 'b-hud-last-two');
  expect(errors).toEqual([]);
});

/** Knocks the whole foe team out, one new hero per tick. */
async function sweep(page: Page): Promise<void> {
  for (let k = 0; k < 3; k++) {
    await ko(page, 1);
    await step(page, 1);
  }
}

test('round end and results 1280', async ({ page }) => {
  const errors = collectErrors(page);
  await fight(page, 1280, 720);
  await sweep(page);
  await sequence(page, 'c-seq-round-end', [1, 20, 60, 120, 170, 200, 215, 240, 290]);
  await step(page, KO_TO_ROUND_END + INTRO - 290 + 10);
  await shot(page, 'c-round2-start');
  await sweep(page);
  await step(page, KO_TO_ROUND_END);
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await shot(page, 'c-results');
  expect(errors).toEqual([]);
});

test('HUD and results 1920', async ({ page }) => {
  const errors = collectErrors(page);
  await fight(page, 1920, 1080);
  const lead = await first(page, 0);
  await setHp(page, lead.id, lead.maxHp * 0.45);
  await press(page, 'Digit9');
  await step(page, 70);
  await shot(page, 'd-hud-1920');
  await sweep(page);
  await step(page, KO_TO_ROUND_END + INTRO);
  await sweep(page);
  await step(page, KO_TO_ROUND_END);
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await shot(page, 'd-results-1920');
  expect(errors).toEqual([]);
});
