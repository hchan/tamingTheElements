import type { Page } from '@playwright/test';

/**
 * Leaves a live arena by closing its page and opening another in the same context, so saved storage stays. Loading
 * about:blank over a live arena took over 20 s on a loaded PC and crossed the test timeout (e2e-boots-survive-lost-file-1229);
 * closing a page was measured at 2-75 ms (ideas/done/arena-fast-teardown-hook-1223.md). The old page's listeners, init
 * scripts and own viewport are not carried over, and the context must not come from `browser.newPage()`.
 */
export async function freshPage(old: Page): Promise<Page> {
  const context = old.context();
  await old.close();
  return context.newPage();
}
