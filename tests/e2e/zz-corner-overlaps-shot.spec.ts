import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { frames, waitFor, waitForArena } from './support/wait';

// Throwaway screenshot run (hud-corner-overlaps-1227). Removed in a later commit; long gate.
const GOLDEN = new URL('../fixtures/replays/random-vs-random.replay.json', import.meta.url).pathname;
const INTRO = 91;
const KO_TO_ROUND_END = 30 + 120 + 60;
const SIZES = [[1280, 720], [1024, 576], [1920, 1080]] as const;

async function sizes(page: Page, info: TestInfo, name: string): Promise<void> {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await frames(page);
    await frames(page);
    await frames(page);
    const boxes: Record<string, unknown> = {};
    for (const sel of ['#fullscreenToggle', '#game canvas', '#joinIn', '#arcadeResults', '.matchEndHero']) {
      const l = page.locator(sel);
      if (await l.count()) boxes[sel] = await l.first().boundingBox();
    }
    console.log(`BOXES ${name} ${String(w)}x${String(h)} ${JSON.stringify(boxes)}`);
    await page.screenshot({ path: info.outputPath(`${name}-${String(w)}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}

async function loseRound(page: Page): Promise<void> {
  const [h] = await characters(page, 0);
  if (h) await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(h.id)}, 0); a.step(1); })()`);
  await page.evaluate(`window.__TTE__.arena.step(${String(KO_TO_ROUND_END)})`);
}

test('shot replay viewer corner', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/#replay');
  await page.locator('#replayFile').setInputFiles(GOLDEN);
  await waitFor(page, 'replay arena scene is up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replayPause').click();
  for (let i = 0; i < 5; i++) await page.locator('#replayStep').click();
  await sizes(page, info, 'replay');
  expect(errors).toEqual([]);
});

test('shot results join box', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('1');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await sizes(page, info, 'fight');
  await loseRound(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await loseRound(page);
  await expect(page.locator('#arcadeResults')).toBeVisible();
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await sizes(page, info, 'results');
  await page.keyboard.press('KeyJ');
  await sizes(page, info, 'results-picking');
  expect(errors).toEqual([]);
});
