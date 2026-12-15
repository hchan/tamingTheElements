import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';

// lobby-11: `?lobbyDemo=1#online` shows the open-games panel with canned rows and no network (dev and test builds only).
// Real-game headless shot goes to .scratch/lobby-11-lobby-demo/. Run: corepack pnpm e2e -- tests/e2e/online-lobby-demo.spec.ts

const SHOT_DIR = process.env['SHOT_DIR'] ?? '.scratch/lobby-11-lobby-demo';

test('lobbyDemo shows the open-games list with Host and a Join per row', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?manual=1&seed=7&lobbyDemo=1#online');
  const panel = page.locator('#lobby');
  await expect(panel).toBeVisible();
  await expect(page.locator('#lobbyList .onlineLobbyRow')).toHaveCount(4);
  await expect(page.locator('#lobbyList .onlineLobbyName')).toHaveText(['Ember', 'Tidecaller', 'Gale', 'Boulder']);
  await expect(page.locator('#lobbyList .onlineLobbyJoin')).toHaveCount(4);
  // Only the long-listed game is aging: faded and labelled Old.
  await expect(page.locator('#lobbyList .onlineLobbyOld')).toHaveCount(1);
  await expect(page.locator('#lobbyList .onlineLobbyAge')).toHaveText(['Old']);
  await expect(page.locator('#lobbyHost')).toBeVisible();
  await expect(page.locator('#lobbyCancel')).toBeHidden();
  mkdirSync(SHOT_DIR, { recursive: true });
  await panel.screenshot({ path: `${SHOT_DIR}/lobby-demo.png` });
  await page.screenshot({ path: `${SHOT_DIR}/lobby-demo-page.png` });
  expect(errors).toEqual([]);
});

test('lobbyDemo shows the share code only for my own private game', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?manual=1&seed=7&lobbyDemo=1&lobbyHost=public#online');
  await expect(page.locator('#lobbyCancel')).toBeVisible();
  await expect(page.locator('#lobbyCode')).toBeHidden();
  await page.goto('/?manual=1&seed=7&lobbyDemo=1&lobbyHost=private#online');
  await expect(page.locator('#lobbyCode')).toHaveText('Game code: ABC 234');
  // The code line is left-aligned like the status line and Cancel button, not centred. The <p> is a full-width block, so measure
  // where its text starts (a Range over the contents), not the box edge.
  const textLeft = (sel: string): Promise<number> =>
    page.evaluate<number>(
      `(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(${JSON.stringify(sel)})); return r.getBoundingClientRect().left; })()`,
    );
  const codeLeft = await textLeft('#lobbyCode');
  const cancelBox = await page.locator('#lobbyCancel').boundingBox();
  if (!cancelBox) throw new Error('no box for #lobbyCancel');
  expect(Math.abs(codeLeft - cancelBox.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(codeLeft - (await textLeft('#lobbyMine')))).toBeLessThanOrEqual(2);
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#lobby').screenshot({ path: `${SHOT_DIR}/lobby-private-code.png` });
  expect(errors).toEqual([]);
});

test('without the flag the Online route does not show the canned list', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?manual=1&seed=7#online');
  await expect(page.locator('#lobbyList .onlineLobbyRow')).toHaveCount(0);
  expect(errors).toEqual([]);
});
