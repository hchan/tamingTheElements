import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// TEMPORARY walk (versus-after-the-fight-1229): screenshots only, deleted before the final commit.
const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';

async function look(page: Page, name: string): Promise<void> {
  const w = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: `${DIR}/${String(w)}-${name}.png` });
  const info = await page.evaluate<string>(`(() => {
    const t = (document.querySelector('#menu') ?? document.body).innerText.replace(/\\n+/g, ' | ').slice(0, 900);
    return location.hash + ' sh=' + document.documentElement.scrollHeight + ' :: ' + t;
  })()`);
  console.log(`LOOK ${String(w)}-${name} ${info}`);
}
// The main menu entries are buttons.
const settled = (page: Page): Promise<void> => waitFor(page, 'teardown settled', 'window.__TTE__.settled()');

/** No manual=1 here: it holds the sim paused, so Escape would not open the pause dialog. */
async function fight(page: Page, name: string): Promise<void> {
  await waitForArena(page);
  const hint = page.getByRole('button', { name: 'Got it' });
  if (await hint.isVisible()) await hint.click();
  await page.evaluate(`window.__TTE__.arena.stepLive(150)`);
  await look(page, `${name}-fight`);
}

async function giveUp(page: Page, id: string, name: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.locator(`#${id}`).waitFor();
  await look(page, `${name}-pause`);
  await page.locator(`#${id}`).click();
  await look(page, `${name}-confirm`);
  await page.locator(`#${id}`).click();
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 40_000 });
  await settled(page);
  await page.waitForTimeout(1200);
  await look(page, `${name}-results`);
}

for (const size of SIZES) {
  test(`walk two players ${String(size.width)}`, async ({ page }) => {
    test.setTimeout(420_000);
    page.setDefaultTimeout(20_000);
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await page.goto('/?seed=11');
    await page.getByRole('button', { name: /^Versus/ }).click();
    await page.getByRole('radio', { name: 'Two players, same screen' }).click();
    await page.getByRole('radio', { name: '2v2 tag team' }).click();
    await page.locator('#arcadePlayer').selectOption('lavax');
    await page.locator('#arcadeEnemy').selectOption('nykra');
    await look(page, 'f1-picker');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await fight(page, 'f2');
    await giveUp(page, 'pauseGiveUpTwo', 'f3');
    await page.locator('#arcadeRematch').click();
    await fight(page, 'f4-rematch');
    await giveUp(page, 'pauseGiveUp', 'f5');
    await page.locator('#arcadeChange').click();
    await page.locator('#arcadePick').waitFor();
    await settled(page);
    await look(page, 'f6-change');
    await page.getByRole('radio', { name: 'Computer', exact: true }).click();
    await look(page, 'f7-computer');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await fight(page, 'f8-computer');
    await giveUp(page, 'pauseGiveUp', 'f9');
    await page.locator('#arcadeResults a.menuButton').click();
    await settled(page);
    await look(page, 'g1-main');
    await page.getByRole('button', { name: /^Versus/ }).click();
    await page.locator('#arcadePick').waitFor();
    await look(page, 'g2-versus-again');
    await page.goto('/?seed=11#replay');
    await page.locator('#replayPlay').click();
    await look(page, 'g3-viewer-play-empty');
    expect(errors).toEqual([]);
  });
}
