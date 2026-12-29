import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';
import { INTRO, KO_TO_ROUND_END, step } from './support/arcade-tag';

// TEMPORARY (trio-fights-seen-1229): a look at team fights; deleted before the branch is finished.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
test.describe.configure({ retries: 0 });
test.beforeEach(() => {
  test.setTimeout(90_000);
  mkdirSync(DIR, { recursive: true });
});

async function pick(page: Page, url: string, team: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await page.getByLabel('Team').selectOption(team);
  await page.getByLabel('Your race').selectOption('sindarosa');
  if (team === '3') {
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('Your third hero (3v3)').selectOption('curomo');
  }
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

test('1v1 round 2 HUD', async ({ page }) => {
  const errors = collectErrors(page);
  await pick(page, `${START}&ff=arcade#arcade`, '1');
  await step(page, INTRO + 20);
  const [foe] = await characters(page, 1);
  await page.evaluate(`window.__TTE__.arena.setHp(${String(foe?.id)}, 0)`);
  await step(page, 1);
  await step(page, KO_TO_ROUND_END + INTRO + 10);
  await page.screenshot({ path: `${DIR}/e-1v1-round2.png` });
  expect(errors).toEqual([]);
});

/** Runs `before` in the page, then copies 12 consecutive rendered frames of the live game into one sheet. */
async function film(page: Page, name: string, before: string): Promise<void> {
  const url = await page.evaluate<string>(`(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const sheet = document.createElement('canvas'); sheet.width = 1920; sheet.height = 1080;
    const g = sheet.getContext('2d');
    const arena = window.__TTE__.arena;
    const of = (team) => arena.characters().find((c) => c.team === team);
    await (async () => { ${before} })();
    const t0 = performance.now();
    for (let i = 0; i < 12; i++) {
      await frame();
      const src = document.querySelector('#game canvas');
      const x = (i % 3) * 640, y = Math.floor(i / 3) * 270;
      g.drawImage(src, 0, src.height / 4, src.width, (src.height * 3) / 4, x, y, 640, 270);
      const label = 'f' + i + ' ' + Math.round(performance.now() - t0) + 'ms ' + arena.characters().map((c) => c.team + ':' + c.id + '@' + Math.round(c.x)).join(' ');
      g.fillStyle = '#fff'; g.fillRect(x, y + 252, 300, 18); g.fillStyle = '#000'; g.font = '14px monospace'; g.fillText(label, x + 4, y + 266);
      g.strokeStyle = '#fff'; g.strokeRect(x, y, 640, 270);
    }
    return sheet.toDataURL('image/png');
  })()`);
  writeFileSync(`${DIR}/${name}.png`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

const nap = (ms: number): string => `await new Promise((r) => setTimeout(r, ${String(ms)}));`;

test('live entrances 3v3', async ({ page }) => {
  const errors = collectErrors(page);
  await pick(page, '/?seed=7&ff=arcade#arcade', '3');
  await film(page, 'f-live-tag', `${nap(4000)} arena.tag && window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit9', key: '9', keyCode: 57, bubbles: true }));`);
  await film(
    page,
    'f-live-wall-left',
    `${nap(1500)} const me = of(0), foe = of(1); arena.place(foe.id, 4, foe.y, 1); arena.place(me.id, 110, me.y, 3); ${nap(900)} arena.setHp(of(1).id, 0);`,
  );
  await film(
    page,
    'f-live-wall-right',
    `${nap(1500)} const me = of(0), foe = of(1); arena.place(me.id, 1840, me.y, 3); arena.place(foe.id, 1720, foe.y, 1); ${nap(900)} arena.setHp(of(0).id, 0);`,
  );
  expect(errors).toEqual([]);
});
