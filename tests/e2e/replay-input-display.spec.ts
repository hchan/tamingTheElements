import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor } from './support/wait';

const GOLDEN = new URL('../fixtures/replays/random-vs-random.replay.json', import.meta.url).pathname;

test('the replay viewer shows both fighters inputs and the display can be toggled', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/#replay');
  await page.locator('#replayFile').setInputFiles(GOLDEN);
  await waitFor(page, 'replay arena scene is up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replay2x').click();
  await page.locator('#replayPause').click();

  await expect(page.locator('#inputDisplay')).toBeVisible();
  await expect(page.locator('#inputList1 li').first()).toBeVisible();
  await expect(page.locator('#inputList2 li').first()).toBeVisible();
  // "Choose File" sits on the control bar: the input columns must stay above it, not across it.
  const file = await page.locator('#replayFile').boundingBox();
  const columns = await Promise.all((await page.locator('#inputDisplay .inputCol').all()).map((c) => c.boundingBox()));
  if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/replay-input-columns.png` });
  expect(columns).toHaveLength(2);
  for (const c of columns) {
    const apart = !!file && !!c && (c.x + c.width <= file.x || c.x >= file.x + file.width || c.y + c.height <= file.y || c.y >= file.y + file.height);
    expect(apart, `input column ${JSON.stringify(c)} over Choose File ${JSON.stringify(file)}`).toBe(true);
  }

  await page.locator('#replayInputs').click();
  await expect(page.locator('#inputDisplay')).toBeHidden();
  await page.locator('#replayInputs').click();
  await expect(page.locator('#inputDisplay')).toBeVisible();

  // Stepping while paused keeps the display in step with the tick counter.
  const before = await page.locator('#inputList1').getAttribute('data-key');
  for (let i = 0; i < 30; i++) await page.locator('#replayStep').click();
  await expect.poll(() => page.locator('#inputList1').getAttribute('data-key'), { message: 'input display advances after stepping the paused replay' }).not.toBe(before);

  // The copy and paste row follows the full-height arena: it must scroll clear of the fixed control bar to be clickable.
  await page.locator('#replayCopyText').click();
  await expect(page.locator('#replayStatus')).toHaveText(/replay text/);
  await page.locator('#replayPaste').click();
  await page.locator('#replayLoadText').click();

  await page.evaluate(`window.location.hash = '#main'`);
  await page.evaluate(`window.__TTE__.settled()`);
  expect(errors).toEqual([]);
});
