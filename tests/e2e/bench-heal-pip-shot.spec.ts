import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitForArena } from './support/wait';

// bench-heal-ready-pip: a real-game 2v2 shot at 1280x720 of the bench chip with its heal plus (ready). PNG goes to $SHOT_DIR.
const shotDir = process.env['SHOT_DIR'];

test.describe('bench heal pip shot', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('2v2 bench chip shows the heal plus', async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page, { timeout: 90_000 });
    // The partner starts at its restCap (pip hidden: nothing to heal), so hurt it with the dev/test setHp hook first.
    await page.evaluate(`window.__TTE__.arena.step(110)`);
    const bench = await page.evaluate<{ id: number; active: boolean; maxHp: number }[]>(`window.__TTE__.arena.bench()`);
    const partner = bench.find((b) => !b.active);
    expect(partner).toBeDefined();
    await page.evaluate(`window.__TTE__.arena.setHp(${String(partner?.id)}, ${String(Math.floor((partner?.maxHp ?? 100) / 4))})`);
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const ready = await page.screenshot();
    await testInfo.attach('bench-heal-pip-ready', { body: ready, contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/bench-heal-pip-ready.png` });
    // Down + Element is the heal chord (Down is read from the previous command, so hold it first); it starts the shared support cooldown.
    await page.keyboard.down('ArrowDown');
    await page.evaluate(`window.__TTE__.arena.stepLive(2)`);
    await page.keyboard.down('KeyV');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('KeyV');
    await page.keyboard.up('ArrowDown');
    await page.evaluate(`window.__TTE__.arena.step(20)`);
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const cooling = await page.screenshot();
    await testInfo.attach('bench-heal-pip-cooling', { body: cooling, contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/bench-heal-pip-cooling.png` });
    // The ready and cooling states must render differently (pip plus vs cooldown).
    expect(ready.equals(cooling), 'ready and cooling shots are identical').toBe(false);
    expect(errors).toEqual([]);
  });
});
