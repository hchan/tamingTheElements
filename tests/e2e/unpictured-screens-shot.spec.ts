import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, characters, collectErrors, fixture, seedViaGameMaster } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// Throwaway screenshot run (unpictured-screens-1227). Removed in a later commit; long gate.
const INTRO = 91;
const KO_TO_ROUND_END = 30 + 120 + 60;
const SIZES = [[1280, 720], [1366, 768], [1920, 1080]] as const;

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  await frames(page);
  await frames(page);
  await page.screenshot({ path: info.outputPath(`${name}.png`) });
}
async function sizes(page: Page, info: TestInfo, name: string): Promise<void> {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(600);
    await shot(page, info, `${name}-${String(w)}`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(600);
}
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

/** Live ticks with the player walking in and attacking. */
async function play(page: Page, ticks: number): Promise<void> {
  await page.keyboard.down('KeyD');
  for (let i = 0; i < ticks; i += 10) {
    if (i % 40 === 0) await page.keyboard.down('Space');
    await page.evaluate('window.__TTE__.arena.stepLive(10)');
    if (i % 40 === 20) await page.keyboard.up('Space');
    if (i === 60) await page.keyboard.up('KeyD');
    await frames(page);
  }
  await page.keyboard.up('KeyD');
  await page.keyboard.up('Space');
}
async function dismissCard(page: Page): Promise<void> {
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
}
async function pickTour(page: Page): Promise<void> {
  await page.getByLabel('Hero 1 (lead)').selectOption('sindarosa');
  await page.getByLabel('Hero 2').selectOption('pax');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
}
async function tourFight(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Fight' }).click();
  await waitForArena(page);
}
/** Knocks out every foe of one round, then runs the KO and round-end phases. */
async function winRound(page: Page): Promise<void> {
  for (let k = 0; k < 3; k++) {
    const [foe] = await characters(page, 1);
    if (!foe) break;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foe.id)}, 0); a.step(1); })()`);
  }
  await step(page, KO_TO_ROUND_END);
}
async function loseRound(page: Page, side: number, heroes: number): Promise<void> {
  for (let k = 0; k < heroes; k++) {
    const [h] = await characters(page, side);
    if (!h) break;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(h.id)}, 0); a.step(1); })()`);
  }
  await step(page, KO_TO_ROUND_END);
}

test('shot tour fight', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#tour`);
  await pickTour(page);
  await tourFight(page);
  await shot(page, info, 'tour-start');
  await step(page, INTRO);
  await play(page, 120);
  await shot(page, info, 'tour-mid-card');
  await dismissCard(page);
  await play(page, 120);
  await sizes(page, info, 'tour-mid');
  await play(page, 200);
  await shot(page, info, 'tour-later');
  expect(errors).toEqual([]);
});

test('shot 3v3 status chips', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('3');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await dismissCard(page);
  await play(page, 60);
  const grant = async (ids: readonly number[]): Promise<void> => {
    for (const team of [0, 1]) {
      const [h] = await characters(page, team);
      for (const s of ids) await page.evaluate(`window.__TTE__.arena.grantStatus(${String(h?.id)}, ${String(s)}, 1500)`);
    }
  };
  await grant([1, 18, 6]);
  await step(page, 5);
  await shot(page, info, 'v3-chips-three');
  await grant([3, 19, 20, 17, 16, 10]);
  await page.evaluate('window.__TTE__.arena.setWeather(1, 0)');
  await step(page, 5);
  await sizes(page, info, 'v3-chips-many');
  await play(page, 80);
  await shot(page, info, 'v3-chips-later');
  expect(errors).toEqual([]);
});

test('shot results loss 1v1', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('1');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await loseRound(page, 0, 1);
  await step(page, INTRO);
  await loseRound(page, 0, 1);
  await expect(page.locator('#arcadeResults')).toBeVisible();
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await sizes(page, info, 'loss-1v1');
  expect(errors).toEqual([]);
});

test('shot results two players', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption('3');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await loseRound(page, 0, 3);
  await step(page, INTRO);
  await loseRound(page, 0, 3);
  await expect(page.locator('#arcadeResults')).toBeVisible();
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await sizes(page, info, 'two-players');
  await page.screenshot({ path: info.outputPath('two-players-full.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('shot bonus stage paused', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#main`);
  await page.evaluate(`localStorage.setItem('tte.tour.v1', '{"v":1,"seed":7,"hero":["sindarosa","pax","curomo"],"stage":2,"continues":3,"status":"playing"}')`);
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByRole('button', { name: 'Resume' }).click();
  await tourFight(page);
  await step(page, INTRO);
  await winRound(page);
  await step(page, INTRO);
  await winRound(page);
  await expect(page.locator('#bonusStage')).toBeVisible();
  await page.locator('#bonusStage .bonusTarget').first().click();
  await page.evaluate(`window.dispatchEvent(new Event('blur'))`);
  await expect(page.locator('#bonusStage .bonusStatus')).toContainText('paused');
  await sizes(page, info, 'bonus-paused');
  await page.evaluate(`window.dispatchEvent(new Event('focus'))`);
  await shot(page, info, 'bonus-resumed');
  expect(errors).toEqual([]);
});

const BLOCK_STORAGE = `Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
Object.defineProperty(window, 'indexedDB', { configurable: true, get() { return undefined; } });`;

test('shot blocked storage in a fight', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript({ content: BLOCK_STORAGE });
  await page.goto(`${START}&ff=arcade#settings`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await shot(page, info, 'blocked-settings');
  await page.evaluate(`window.location.hash = '#tour'`);
  await pickTour(page);
  await shot(page, info, 'blocked-tour-card');
  await tourFight(page);
  await step(page, INTRO);
  await play(page, 100);
  await sizes(page, info, 'blocked-fight');
  await dismissCard(page);
  await shot(page, info, 'blocked-fight-nocard');
  await page.keyboard.press('Escape');
  await shot(page, info, 'blocked-fight-pause');
  expect(errors).toEqual([]);
});

test('shot notice arriving mid-fight', async ({ context }, info) => {
  test.setTimeout(240_000);
  const page = await context.newPage();
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('1');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await dismissCard(page);
  await play(page, 60);
  const other = await context.newPage();
  await seedViaGameMaster(other, fixture('v0-ch3'));
  await other.close();
  await page.bringToFront();
  await expect(page.locator('#storeNotice')).toBeVisible();
  const resume = page.getByRole('button', { name: 'Resume' });
  if (await resume.isVisible()) { await shot(page, info, 'notice-mid-paused'); await resume.click(); }
  await page.waitForTimeout(1500);
  await play(page, 40);
  await shot(page, info, 'notice-mid-1280');
  expect(errors).toEqual([]);
});

test('shot help board', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/?seed=7#help');
  await page.locator('nav.helpJump').getByRole('button', { name: 'The Board', exact: true }).click();
  await expect(page.locator('.helpBoard li').first()).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, info, 'help-board-jump');
  await page.locator('.helpBoard').screenshot({ path: info.outputPath('help-board-section.png') });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(600);
  await page.locator('.helpBoard').screenshot({ path: info.outputPath('help-board-section-1920.png') });
  expect(errors).toEqual([]);
});
