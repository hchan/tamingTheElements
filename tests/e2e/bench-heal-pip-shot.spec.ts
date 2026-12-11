import { test } from '@playwright/test';
import { START } from './parity/helpers';
import { waitForArena } from './support/wait';

// bench-heal-ready-pip: a real-game 2v2 shot at 1280x720 of the bench chip with its heal plus (ready). PNG goes to $SHOT_DIR.
const shotDir = process.env['SHOT_DIR'];

test.describe('bench heal pip shot', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('2v2 bench chip shows the heal plus', async ({ page }, testInfo) => {
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page, { timeout: 90_000 });
    // The partner starts at its restCap (pip hidden: nothing to heal), so fight a while, then tag: the hurt hero is the bench partner.
    await page.evaluate(`window.__TTE__.arena.step(500)`);
    await page.keyboard.down('Digit3');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('Digit3');
    await page.evaluate(`window.__TTE__.arena.step(40)`);
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const png = await page.screenshot();
    await testInfo.attach('bench-heal-pip', { body: png, contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/bench-heal-pip.png` });
  });
});
