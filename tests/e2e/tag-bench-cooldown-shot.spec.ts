import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitForArena } from './support/wait';

// idea-b116: a real-game 2v2 shot at 1280x720 of the tag cooldown pill after a tag (pill seconds are 17 px, pillFontPx).
// The pill is canvas text, so the probe's tag lines carry the text ("TAG 2.4s") and the PNG goes to $SHOT_DIR for review.
// The tag is pressed on the 3 key with live ticks (as arcade-tag.spec.ts); arena.tag() only reports after the key.
const shotDir = process.env['SHOT_DIR'];

test.describe('tag bench cooldown shot', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('2v2 after a tag: the cooldown pill shows seconds', async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page, { timeout: 90_000 });
    await page.evaluate(`window.__TTE__.arena.step(110)`);
    await page.keyboard.down('Digit9');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('Digit9');
    await page.evaluate(`window.__TTE__.arena.step(40)`);
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const t = await page.evaluate<{ lines: string[][] } | undefined>(`window.__TTE__.arena.tag()`);
    expect(t?.lines[0]?.[2]).toMatch(/^TAG \d\.\ds$/);
    const png = await page.screenshot();
    await testInfo.attach('tag-bench-cooldown', { body: png, contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/tag-bench-cooldown.png` });
    expect(errors).toEqual([]);
  });
});
