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

async function pick(page: Page, team: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption(team);
  await page.getByLabel('Your race').selectOption('sindarosa');
  if (team === '3') {
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('Your third hero (3v3)').selectOption('curomo');
  }
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO + 20);
}

async function knockOut(page: Page, team: number): Promise<void> {
  const [c] = await characters(page, team);
  await page.evaluate(`window.__TTE__.arena.setHp(${String(c?.id)}, 0)`);
  await step(page, 1);
}

for (const team of ['1', '3']) {
  test(`round 2 HUD ${team}`, async ({ page }) => {
    const errors = collectErrors(page);
    await pick(page, team);
    for (let i = 0; i < Number(team); i++) {
      if (i > 0) await step(page, 60);
      await knockOut(page, 1);
    }
    await step(page, KO_TO_ROUND_END + INTRO + 10);
    await page.screenshot({ path: `${DIR}/g-${team}-round2.png` });
    expect(errors).toEqual([]);
  });
}

/** Twelve screenshots three ticks apart, each saved at once, then joined into one sheet. */
async function frames(page: Page, name: string): Promise<void> {
  const shots: string[] = [];
  for (let i = 0; i < 12; i++) {
    const png = await page.screenshot({ clip: { x: 0, y: 90, width: 1280, height: 530 }, type: 'jpeg', quality: 80 });
    writeFileSync(`${DIR}/${name}-${String(i)}.jpg`, png);
    shots.push(png.toString('base64'));
    await step(page, 3);
  }
  const url = await page.evaluate<string, string[]>(async (all) => {
    const sheet = document.createElement('canvas');
    sheet.width = 1920;
    sheet.height = 1060;
    const g = sheet.getContext('2d');
    if (!g) return '';
    for (const [i, data] of all.entries()) {
      const img = new Image();
      img.src = `data:image/jpeg;base64,${data}`;
      await img.decode();
      const x = (i % 3) * 640;
      const y = Math.floor(i / 3) * 265;
      g.drawImage(img, x, y, 640, 265);
      g.strokeStyle = '#fff';
      g.strokeRect(x, y, 640, 265);
      g.fillStyle = '#fff';
      g.font = '16px monospace';
      g.fillText(`f${String(i)}`, x + 6, y + 18);
    }
    return sheet.toDataURL('image/jpeg', 0.85);
  }, shots);
  writeFileSync(`${DIR}/${name}.jpg`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

test('knockout entrances in motion', async ({ page }) => {
  const errors = collectErrors(page);
  await pick(page, '3');
  await knockOut(page, 1);
  await frames(page, 'h-ko-foe');
  const me = (await characters(page, 0))[0];
  const foe = (await characters(page, 1))[0];
  await page.evaluate(
    `window.__TTE__.arena.place(${String(me?.id)}, 1840, ${String(me?.y)}, 3); window.__TTE__.arena.place(${String(foe?.id)}, 1720, ${String(foe?.y)}, 1)`,
  );
  await step(page, 40);
  await knockOut(page, 0);
  await frames(page, 'i-ko-wall');
  expect(errors).toEqual([]);
});
