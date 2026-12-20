import { expect, test, type Page } from '@playwright/test';
import { FIT_VIEWPORTS, fitChecked, detectPageScroll } from './helpers/viewport-fit';
import { collectErrors, START } from './parity/helpers';

// qa-viewport-fit-all-screens: every non-exempt DOM screen in the helper list fits each desktop viewport with no page scroll.
// The World Tour stage screen has its own spec (tour-stage-fits-viewport). Long gate: layout, one page load per screen and size.
test.setTimeout(180_000);

// Screens that overflow today (none since qa-fix-overflowing-screens-1220). Keyed by route, value is the one-line reason.
const OVERFLOWS_TODAY: Readonly<Record<string, string>> = {};

for (const screen of fitChecked()) {
  const reason = OVERFLOWS_TODAY[screen.route];
  for (const { width, height } of FIT_VIEWPORTS) {
    const name = `${screen.route} screen (${screen.hash}) fits ${String(width)}x${String(height)} without page scroll`;
    const body = async ({ page }: { page: Page }): Promise<void> => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width, height });
      await page.goto(`${START}&ff=arcade${screen.hash}`);
      await page.evaluate(`window.__TTE__.settled()`);
      const { scrolls, metrics } = await detectPageScroll(page);
      expect(
        scrolls,
        `screen ${screen.route} at ${String(width)}x${String(height)}: scrollHeight ${String(metrics.scrollHeight)}, clientHeight ${String(metrics.clientHeight)}, innerHeight ${String(metrics.innerHeight)}`,
      ).toBe(false);
      expect(errors).toEqual([]);
    };
    if (reason === undefined) test(name, body);
    else test.fixme(name, body);
  }
}
