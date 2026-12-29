import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors, CINEMATIC_READY } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// Temporary: pictures for the joined branch, removed after one run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const shot = async (page: Page, name: string): Promise<void> => {
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}.png` });
};
test.use({ reducedMotion: 'no-preference' });

test('a fire hero on the water stage', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByRole('radio', { name: /^✓?Water$/ }).click();
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(140, [0, 0])');
  await expect.poll(() => page.evaluate('window.__TTE__.arena.terrain().then((t) => (t ? t.stage : 0))'), { timeout: 20_000 }).toBe(2);
  await framesN(page, 90);
  await shot(page, 'joined-fire-hero-water-stage');
  expect(errors).toEqual([]);
});

test('the Void fight at the end of the tour', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#main`);
  await page.evaluate(`localStorage.setItem('tte.tour.v1', '{"v":1,"seed":7,"hero":["fiara","rokcore","curomo"],"stage":8,"continues":2,"status":"playing"}')`);
  await page.goto(`${START}&ff=arcade,holdSplash#tour`);
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Fight' }).click();
  await page.locator('#tourSplash').waitFor();
  await page.keyboard.press('Enter');
  await waitForArena(page);
  await framesN(page, 3);
  await shot(page, 'joined-void-first-frames');
  await page.evaluate('window.__TTE__.arena.step(140, [0, 0])');
  await framesN(page, 90);
  await shot(page, 'joined-void-fight');
  expect(errors).toEqual([]);
});

test('the Skip button and a click on a story page', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?ff=cinematicDemo');
  await waitFor(page, 'cinematic ready', CINEMATIC_READY);
  await page.waitForTimeout(25_000);
  await shot(page, 'joined-story-page');
  await page.mouse.click(400, 400);
  await framesN(page, 30);
  await shot(page, 'joined-story-after-click');
  expect(errors).toEqual([]);
});

test('a watched replay names the players', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade,record#arcade`);
  await page.locator('#arcadeLevel').selectOption('hard');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  // Player 1 stands still, so the computer wins both rounds with real blows a replay can repeat.
  for (let i = 0; i < 200 && (await page.evaluate('!!window.__TTE__.arena')); i++) await page.evaluate('window.__TTE__.arena?.stepLive(100)');
  await expect.poll(() => page.evaluate('window.__TTE__.state().route'), { timeout: 60_000 }).not.toBe('#loading');
  await page.evaluate('window.__TTE__.settled()');
  await page.goto('/?ff=arcade#replay');
  await page.getByRole('button', { name: /^#1/ }).first().click();
  await waitForArena(page);
  await page.locator('#replay2x').click();
  await waitFor(page, 'a round result card in the replay', 'window.__TTE__.arena && window.__TTE__.arena.rounds().then((r) => !!r && r.result.visible)', { timeout: 150_000 });
  await shot(page, 'joined-replay-result');
  const r = await page.evaluate<{ main: string; result: { title: string; headline: string } }>('window.__TTE__.arena.rounds()');
  expect(`${r.main} ${r.result.title}`).not.toMatch(/YOU/);
  expect(errors).toEqual([]);
});

test('weather previews with Reduce motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#guide');
  for (const kind of ['sandstorm', 'gale', 'rain']) {
    const box = page.locator(`.preview-${kind}`).first();
    await box.scrollIntoViewIfNeeded();
    await shot(page, `joined-still-${kind}`);
  }
});
