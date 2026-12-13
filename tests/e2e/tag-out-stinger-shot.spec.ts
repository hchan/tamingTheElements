import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitForArena } from './support/wait';

// idea tag-out-stinger: a real-game 2v2 shot at 1280x720 a few ticks after a tag, while the outgoing hero's ghost slides off.
// PNG goes to $SHOT_DIR for review.
const shotDir = process.env['SHOT_DIR'];

test.describe('tag-out stinger shot', () => {
  test.setTimeout(170_000);
  test.use({ viewport: { width: 1280, height: 720 } });
  test('the tag shows the outgoing hero ghost', async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('Your partner (2v2)').selectOption('curomo');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page, { timeout: 90_000 });
    await page.evaluate(`window.__TTE__.arena.step(110)`);
    const raf = `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`;
    await page.keyboard.down('Digit9');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('Digit9');
    // Ticks 10 and 12 after the tag: the ghost is mid-slide while the entrance flash has faded.
    let at = 0;
    for (const tick of [10, 12]) {
      await page.evaluate(`window.__TTE__.arena.step(${String(tick - at)})`);
      at = tick;
      await page.evaluate(raf);
      const t = await page.evaluate<{ call: string; flashes: number }>(`window.__TTE__.arena.tag()`);
      expect(t).toMatchObject({ call: 'TAG!', flashes: 1 });
      await testInfo.attach(`tag-out-stinger-t${String(tick)}`, { body: await page.screenshot(), contentType: 'image/png' });
      if (shotDir) await page.screenshot({ path: `${shotDir}/tag-out-stinger-t${String(tick)}.png` });
    }
    expect(errors).toEqual([]);
  });
});
