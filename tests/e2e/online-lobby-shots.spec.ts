import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';

// lobby-panel-screenshot-owed: real-game headless shots of the Online lobby panel (canned `?lobbyDemo=1` rows, no network) with 4 rows
// (long list) and 1 row (the other rows are removed from the DOM and the long class dropped, as the view does under 3 rows), at 720 and 600 px tall.
// Output: .scratch/lobby-panel-screenshot-owed/. Run: corepack pnpm e2e -- tests/e2e/online-lobby-shots.spec.ts

const SHOT_DIR = process.env['SHOT_DIR'] ?? '.scratch/lobby-panel-screenshot-owed';
const BANNED = /\b(classic|arcade|ruleset|capture)\b/i;

for (const height of [720, 600]) {
  test(`lobby panel shots at 1280x${String(height)}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height });
    await page.goto('/?manual=1&seed=7&lobbyDemo=1#online');
    await expect(page.locator('#lobbyList .onlineLobbyRow')).toHaveCount(4);
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/rows4-${String(height)}.png` });
    await page.locator('#lobby').screenshot({ path: `${SHOT_DIR}/rows4-${String(height)}-panel.png` });
    expect(await page.locator('body').innerText()).not.toMatch(BANNED);
    await page.evaluate(`(() => {
      document.querySelectorAll('#lobbyList .onlineLobbyRow:nth-child(n+2)').forEach((r) => r.remove());
      document.querySelector('#lobby').classList.remove('onlineLobbyLong');
    })()`);
    await expect(page.locator('#lobbyList .onlineLobbyRow')).toHaveCount(1);
    await page.screenshot({ path: `${SHOT_DIR}/rows1-${String(height)}.png` });
    await page.locator('#lobby').screenshot({ path: `${SHOT_DIR}/rows1-${String(height)}-panel.png` });
    expect(errors).toEqual([]);
  });
}
