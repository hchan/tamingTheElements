import type { Page } from '@playwright/test';
import { ownFirstLoad, withLoadRetry } from './transient-nav';
import { waitForArena } from './wait';

/**
 * Opens the arena demo (`?ff=arenaDemo&manual=1`) and waits until it can be stepped. A code file lost to a host network change
 * gives the game's load-failure page instead of a canvas; one reload is safe (arena-canvas-late-once-1228). That page is reported
 * at once, with the browser's own message when the page holds it (`data-cause`).
 */
export async function openArenaDemo(page: Page): Promise<void> {
  ownFirstLoad(page); // the retry here covers the whole boot, so there is one reload, not two
  await withLoadRetry(page, async () => {
    await page.goto('/?ff=arenaDemo&manual=1');
    const failure = page.locator('[role="alert"] h1');
    await page.locator('#game canvas').or(failure).first().waitFor();
    if (await failure.isVisible()) {
      const named = page.locator('[role="alert"][data-cause]');
      const cause = (await named.count()) > 0 ? await named.first().getAttribute('data-cause') : null;
      throw new Error(`the game showed its error page: ${(await failure.textContent()) ?? ''}${cause ? ` [cause: ${cause}]` : ''}`);
    }
    await waitForArena(page);
  });
}
