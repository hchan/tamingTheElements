import { expect, test } from './support/test';
import { frames, waitFor, ARENA_READY } from './support/wait';

// TEMPORARY probe for ideas own-settings-every-mode-1227: both rebound attack keys, and the old ones, in Training.
test.use({ viewport: { width: 1280, height: 720 } });

test('probe: rebound attack keys in Training', async ({ page }, info) => {
  test.setTimeout(240_000);
  await page.goto('/?seed=7#keyBindings');
  for (const [action, code] of [['slot1', 'KeyP'], ['slot2', 'Numpad0']] as const) {
    await page.locator(`#bind-${action}-0`).click();
    await page.keyboard.press(code);
    await page.locator(`#bind-${action}-1`).click();
    await page.keyboard.press('Backspace');
  }
  await page.evaluate(`window.location.hash = '#training'`);
  await waitFor(page, 'arena', ARENA_READY, { timeout: 60_000 });
  const ticksAtLeast = async (n: number): Promise<void> => {
    await waitFor(page, `tick ${String(n)}`, `!!window.__TTE__?.arena && window.__TTE__.arena.tick >= ${String(n)}`, { timeout: 90_000 });
  };
  await ticksAtLeast(150);
  const panel = page.locator('[data-row=dummyMode]').locator('..');
  const press = async (key: string): Promise<void> => {
    const start = await page.evaluate<number>(`window.__TTE__.arena.tick`);
    await page.keyboard.down(key);
    await ticksAtLeast(start + 15);
    await page.keyboard.up(key);
    await ticksAtLeast(start + 100);
    await frames(page);
    console.log(`OBS after ${key} ${JSON.stringify(await panel.innerText())}`);
  };
  for (const key of ['Space', 'Digit1', 'Enter', 'Digit2', 'Numpad0', 'KeyP']) await press(key);
  await page.screenshot({ path: info.outputPath('training-attacks.png') });
  await expect(panel).toBeVisible();
});
