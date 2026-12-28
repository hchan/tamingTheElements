import { test, type Page } from '@playwright/test';
import { START, characters, waitForReady } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary: one picture run of the big desktop sizes. Removed in a later commit.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const KO_TO_ROUND_END = 30 + 120 + 60;
const SUPER = 1 << 13;

async function settle(page: Page): Promise<void> {
  await page.evaluate(`document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`);
}

async function shot(page: Page, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120_000 });
}

async function open(page: Page, w: number, h: number, hash: string): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${START}&ff=arcade${hash}`);
  await waitForReady(page);
  await page.evaluate(`window.__TTE__.settled()`);
  await page.evaluate(`Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)))`);
}

test('big screens: menus', async ({ page }) => {
  test.slow();
  const screens: readonly (readonly [string, number, number, string])[] = [
    ['main-3440', 3440, 1440, '#main'],
    ['main-5120', 5120, 1440, '#main'],
    ['tour-pick-3840', 3840, 2160, '#play'],
    ['versus-3840', 3840, 2160, '#versus'],
    ['versus-5120', 5120, 1440, '#versus'],
    ['settings-3840', 3840, 2160, '#settings'],
    ['help-3440', 3440, 1440, '#help'],
    ['online-5120', 5120, 1440, '#online'],
  ];
  for (const [name, w, h, hash] of screens) {
    await open(page, w, h, hash);
    await shot(page, name);
  }
  await open(page, 3440, 1440, '#play');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.locator('#tourStage').waitFor();
  await page.evaluate(`window.__TTE__.settled()`);
  await shot(page, 'tour-stage-3440');
});

async function fight(page: Page, url: string, me = 'sindarosa'): Promise<void> {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto(url);
  await page.getByLabel('Your race').selectOption(me);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

async function koRound(page: Page): Promise<void> {
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, 300, 360, 0); a.place(${String(foe.id)}, 900, 360, 4); a.setMeter(0, 1000); a.setHp(${String(foe.id)}, 1); a.step(1, [${String(SUPER)}, 0]); a.step(${String(90 + KO_TO_ROUND_END)}); })()`);
}

test('big screens: fight and result', async ({ page }) => {
  test.slow();
  await fight(page, `${START}&ff=arcade#arcade`);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  await shot(page, 'fight-3440');
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.evaluate(`window.__TTE__.arena.step(150)`);
  await shot(page, 'fight-2560');
  await page.setViewportSize({ width: 3440, height: 1440 });
  await koRound(page);
  await shot(page, 'round-banner-3440');
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  await koRound(page);
  await page.locator('#arcadeResults h1').waitFor();
  await shot(page, 'result-3440');
});

test('big screens: pause', async ({ page }) => {
  test.slow();
  await fight(page, '/?seed=7&ff=arcade#arcade');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor();
  await shot(page, 'pause-3440');
});

test('big screens: rain on the far side', async ({ page }) => {
  test.slow();
  await fight(page, `${START}&ff=arcade,fastAnnounce#arcade`, 'curomo');
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, 1300, 360, 0); a.place(${String(foe.id)}, 1700, 360, 4); a.setWeatherCharge(0, 1000); a.step(1, [${String(1 << 14)}, 0]); a.step(60); })()`);
  await settle(page);
  await page.evaluate(`window.__TTE__.arena.step(20)`);
  await shot(page, 'rain-3440');
});
