import { expect, test, type Page } from '@playwright/test';
import { isIgnoredConsoleError } from './parity/console-filter';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Long gate (not @smoke): a browser run of one quiet second try for a dropped code file (idea quiet-code-retry-1227). The unit
// and dom tests cover the rules; this shows that a real browser fetches the file again after a failed import().
const GAME_CHUNK = /\/assets\/phaser-config-[^/]*\.js$/;
const SECOND_TRY = 'A code file did not load, trying once more';

/** Opens Versus, fails the game chunk's first `drops` requests with `fail`, presses Fight; returns what the page saw. */
async function fightWithDrops(page: Page, drops: number, fail: 'abort' | 404): Promise<{ errors: string[]; warnings: string[]; requests: () => number }> {
  const errors = collectErrors(page);
  const warnings: string[] = [];
  page.on('console', (m) => { if (m.type() === 'warning' && !isIgnoredConsoleError(m.text())) warnings.push(m.text()); });
  let requests = 0;
  await page.route(GAME_CHUNK, async (route) => {
    requests++;
    if (requests > drops) await route.continue();
    else if (fail === 'abort') await route.abort('connectionreset');
    else await route.fulfill({ status: 404, body: '' });
  });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  return { errors, warnings, requests: () => requests };
}

test('one dropped code file: the fight starts and no error page shows', async ({ page }) => {
  const seen = await fightWithDrops(page, 1, 'abort');
  await waitForArena(page);
  await expect(page.getByText('Part of the game did not load')).toHaveCount(0); // the fight keeps an empty alert region of its own
  // The warning is the proof that the import() itself failed (not just a preload), so without the second try the page would show.
  expect(seen.warnings.filter((w) => w.includes(SECOND_TRY))).not.toHaveLength(0);
  expect(seen.requests()).toBeGreaterThan(1);
  expect(seen.errors.filter((e) => !e.includes('Failed to load resource'))).toEqual([]);
});

test('a code file that stays missing still shows the page with Reload page', async ({ page }) => {
  const seen = await fightWithDrops(page, Number.POSITIVE_INFINITY, 404);
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Part of the game did not load');
  await expect(alert.getByRole('button', { name: 'Reload page' })).toBeVisible();
  await expect(page.locator('#game canvas')).toHaveCount(0);
  expect(seen.warnings.filter((w) => w.includes(SECOND_TRY))).not.toHaveLength(0);
});
