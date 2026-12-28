import { expect, test, type Page } from '@playwright/test';
import { START, CINEMATIC_READY, characters, collectErrors } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// Temporary pictures for controller-labels-story-text-1227; removed in a later commit.
const SHOTS = process.env['SHOT_DIR'];

const PAD = `(() => {
  const down = new Array(17).fill(false);
  window.__pad = down;
  navigator.getGamepads = () => [{ index: 0, id: 'fake', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: down.map((p) => ({ pressed: p, value: p ? 1 : 0 })) }];
})();`;

const shot = async (page: Page, name: string): Promise<void> => {
  await framesN(page, 10);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const pause = async (page: Page, ms: number): Promise<void> => {
  const from = await page.evaluate<number>('performance.now()');
  await waitFor(page, `${String(ms)} ms of story time`, `performance.now() > ${String(from + ms)}`);
};

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

test('pictures: the fight bar for a pad player, the result screen, and a join from it', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.addInitScript(PAD);
  await page.goto(`${START}&ff=arcade#arcade`);
  await expect(page.getByRole('button', { name: 'Fight!' })).toBeVisible();
  await page.evaluate(`window.__pad[13] = true`);
  await framesN(page, 10);
  await page.evaluate(`window.__pad[13] = false`);
  await framesN(page, 10);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, 200);
  await shot(page, 'fight-pad');
  for (let i = 0; i < 6 && !(await page.locator('#arcadeRematch').isVisible()); i++) {
    const [foe] = await characters(page, 1);
    await page.evaluate(`window.__TTE__.arena.setHp(${String(foe?.id)}, 0)`);
    await step(page, 250);
    await framesN(page, 10);
  }
  await expect(page.locator('#arcadeRematch')).toBeVisible();
  await shot(page, 'result');
  await page.keyboard.press('j');
  await expect(page.locator('#joinIn')).toContainText('Pick your hero');
  await page.locator('#joinIn button').first().click();
  await waitForArena(page);
  await step(page, 200);
  await shot(page, 'joined-two-players');
  expect(await characters(page, 1)).not.toHaveLength(0);
  expect(errors).toEqual([]);
});

test('pictures: the four story pages', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.addInitScript(PAD);
  await page.goto(START);
  await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
  await page.evaluate(`window.location.hash = '#storyMode'`);
  await waitFor(page, 'story running', CINEMATIC_READY, { timeout: 60_000 });
  for (let n = 1; n <= 4; n++) {
    await pause(page, 700);
    await shot(page, `story-${String(n)}-title`);
    await pause(page, 7000);
    await shot(page, `story-${String(n)}`);
    if (n === 4) break;
    await page.evaluate(`window.__pad[0] = true`);
    await framesN(page, 10);
    await page.evaluate(`window.__pad[0] = false`);
    await framesN(page, 10);
  }
  expect(errors).toEqual([]);
});
