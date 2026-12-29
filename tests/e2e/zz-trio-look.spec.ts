import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';
import { INTRO, KO_TO_ROUND_END, step, tag } from './support/arcade-tag';

// TEMPORARY (trio-fights-seen-1229): a look at 3v3 fights; deleted before the branch is finished.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';

interface Frame { t: string; b: Buffer }

async function sheet(page: Page, frames: Frame[], name: string): Promise<void> {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 1920, height: 360 });
  const cells = frames
    .map((f) => `<div style="position:relative;width:640px;height:360px"><img width="640" height="360" src="data:image/png;base64,${f.b.toString('base64')}"><b style="position:absolute;left:4px;bottom:4px;background:#fff;color:#000;font:16px monospace">${f.t}</b></div>`)
    .join('');
  await p.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;width:1920px">${cells}</body>`);
  await p.screenshot({ path: `${DIR}/${name}.png`, fullPage: true });
  await p.close();
}

async function sequence(page: Page, name: string, ticks: number[]): Promise<void> {
  const frames: Frame[] = [];
  let at = 0;
  for (const t of ticks) {
    await step(page, t - at);
    at = t;
    const chars = await characters(page);
    const info = chars.map((c) => `${String(c.team)}:${String(c.id)}@${String(Math.round(c.x))},${String(Math.round(c.y))}`).join(' ');
    await tag(page);
    frames.push({ t: `t+${String(t)} ${info}`, b: await page.screenshot() });
  }
  await sheet(page, frames, name);
}

const first = async (page: Page, team: number): Promise<{ id: number; x: number; y: number; h: number; maxHp: number }> => {
  const [c] = await characters(page, team);
  expect(c).toBeDefined();
  return c as never;
};
const setHp = (page: Page, id: number, hp: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.setHp(${String(id)}, ${String(Math.round(hp))})`);
const place = (page: Page, id: number, x: number, y: number, dir: number): Promise<unknown> =>
  page.evaluate(`window.__TTE__.arena.place(${String(id)}, ${String(x)}, ${String(y)}, ${String(dir)})`);
const press = async (page: Page, code: string): Promise<void> => {
  await page.keyboard.down(code);
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up(code);
};

const ENTRY = [1, 2, 3, 4, 6, 8, 10, 13, 16, 22, 30, 45];

for (const [w, h] of [[1280, 720], [1920, 1080]] as const) {
  test(`3v3 look ${String(w)}`, async ({ page }) => {
    test.setTimeout(420_000);
    mkdirSync(DIR, { recursive: true });
    const n = (s: string): string => `${String(w)}-${s}`;
    const shot = async (s: string): Promise<void> => {
      await tag(page);
      await page.screenshot({ path: `${DIR}/${n(s)}.png` });
    };
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('3');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('Your third hero (3v3)').selectOption('curomo');
    await page.getByLabel('AI race').selectOption('fiara');
    await shot('picker');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await step(page, 40);
    await shot('intro');
    await step(page, INTRO - 40 + 20);
    await shot('hud-start');

    // Tag entrance by key, with the leaving hero hurt.
    const lead = await first(page, 0);
    await setHp(page, lead.id, lead.maxHp * 0.45);
    await press(page, 'Digit9');
    await sequence(page, n('seq-tag'), ENTRY);
    const second = await first(page, 0);
    await setHp(page, second.id, second.maxHp * 0.6);
    await step(page, 160);
    await press(page, 'Digit0');
    await step(page, 70);
    await shot('hud-bench-hurt');
    const third = await first(page, 0);
    await setHp(page, third.id, third.maxHp * 0.2);
    await step(page, 5);
    await shot('hud-low');

    // KO entrances in open ground, both sides.
    await setHp(page, (await first(page, 1)).id, 0);
    await sequence(page, n('seq-ko-foe'), ENTRY);
    await shot('hud-after-ko-foe');
    await step(page, 60);
    await setHp(page, (await first(page, 0)).id, 0);
    await sequence(page, n('seq-ko-you'), ENTRY);
    await step(page, 60);
    await shot('hud-after-ko-you');

    // KO entrances at the walls.
    let me = await first(page, 0);
    let foe = await first(page, 1);
    await place(page, foe.id, 4, foe.y, 1);
    await place(page, me.id, 110, me.y, 3);
    await step(page, 1);
    await shot('wall-left-before');
    await setHp(page, (await first(page, 1)).id, 0);
    await sequence(page, n('seq-ko-wall-left'), ENTRY);
    await step(page, 60);
    me = await first(page, 0);
    foe = await first(page, 1);
    await place(page, me.id, 1840, me.y, 3);
    await place(page, foe.id, 1720, foe.y, 1);
    await step(page, 1);
    await setHp(page, (await first(page, 0)).id, 0);
    await sequence(page, n('seq-ko-wall-right'), ENTRY);
    await step(page, 60);
    await shot('hud-last-two');

    // Round end with the last foe down.
    await setHp(page, (await first(page, 1)).id, 0);
    await sequence(page, n('seq-round-end'), [1, 8, 20, 35, 60, 100, 150, 190, 215, 230, 260, 300]);
    await step(page, KO_TO_ROUND_END + INTRO - 300 + 20);
    await shot('round2-start');

    for (let k = 0; k < 3; k++) {
      await setHp(page, (await first(page, 1)).id, 0);
      await step(page, k < 2 ? 30 : 1);
    }
    await sequence(page, n('seq-match-end'), [1, 20, 60, 120, 160, 190]);
    await step(page, KO_TO_ROUND_END);
    await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#game canvas')).toHaveCount(0);
    await page.screenshot({ path: `${DIR}/${n('results')}.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}
