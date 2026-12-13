import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitForArena } from './support/wait';

// idea tag-damage-number-overlaps-tag-call: a real-game 2v2 shot at 1280x720 of a tag with a damage number in flight. The number waits
// (NUMBER_CALL_HOLD_MS) while the TAG! call shows, so the two never sit on each other. PNG goes to $SHOT_DIR for review.
const shotDir = process.env['SHOT_DIR'];

test.describe('tag damage number shot', () => {
  test.setTimeout(170_000);
  test.use({ viewport: { width: 1280, height: 720 } });
  test('a number landing during the TAG! call is held back, then shows', async ({ page }, testInfo) => {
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
    // The incoming hit lands on the freshly tagged-in hero while the call shows; world coords of the arena centre.
    await page.evaluate(`window.__TTE__.arena.step(2)`);
    const c = await page.evaluate<{ x: number; y: number }>(`(() => { const a = window.__TTE__.arena.characters().find((q) => q.team === 0); return { x: a.x, y: a.y }; })()`);
    await page.evaluate(`window.__TTE__.arena.hudNumber(${String(c.x)}, ${String(c.y)}, 122)`);
    await page.evaluate(`window.__TTE__.arena.step(1)`);
    await page.evaluate(raf);
    const held = await page.evaluate<{ call: string; numbers: string[] }>(`(async () => ({ call: (await window.__TTE__.arena.tag()).call, numbers: (await window.__TTE__.arena.fx()).numbers }))()`);
    expect(held.call).not.toBe('');
    expect(held.numbers).toEqual(['122']);
    await testInfo.attach('tag-dmg-number-during-call', { body: await page.screenshot(), contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/tag-dmg-number-during-call.png` });
    // Past the hold (0.4 s = 20 ticks, rendered live) the number draws and ages normally.
    await page.evaluate(`window.__TTE__.arena.ageFx(true)`);
    await page.evaluate(`new Promise((r) => { let n = 0; const f = () => (++n > 36 ? r(0) : requestAnimationFrame(f)); f(); })`);
    await testInfo.attach('tag-dmg-number-after-hold', { body: await page.screenshot(), contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/tag-dmg-number-after-hold.png` });
    expect(errors).toEqual([]);
  });
});
