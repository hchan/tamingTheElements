// TEMPORARY, removed after the run: the new guide test under the old stylesheet value (expected to fail), plus pictures.
import { test } from '@playwright/test';
import { waitForRoute } from './parity/helpers';

const OLD_CSS = '.guideCards{align-items:normal !important}';
const heights = (sel: string): string =>
  `[...document.querySelectorAll('${sel}')].map((e) => (e.dataset.id || (e.querySelector('h2,h3') || e).textContent.slice(0, 30)) + '=' + Math.round(e.getBoundingClientRect().height)).join(', ')`;

test('TEMPORARY pictures and heights', async ({ page }) => {
  test.setTimeout(120_000);
  for (const mode of ['normal', 'contrast-largest']) {
    if (mode !== 'normal') {
      await page.goto('/?seed=7#settings');
      await page.getByLabel('High contrast').check();
      await page.getByLabel('Largest', { exact: false }).first().check();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await waitForRoute(page, '#main');
    }
    await page.goto('/?seed=7#guide');
    await waitForRoute(page, '#guide');
    await page.locator('.guideCard[data-id="cleanse"]').waitFor();
    console.log('STATE', mode, await page.evaluate<string>(`String(document.documentElement.dataset.highContrast)`), JSON.stringify(page.viewportSize()));
    for (const state of ['after', 'before']) {
      if (state === 'before') await page.evaluate(`{ const s = document.createElement('style'); s.id = 'tmpOldCss'; s.textContent = ${JSON.stringify(OLD_CSS)}; document.head.append(s); }`);
      console.log('ALIGN', await page.evaluate<string>(`getComputedStyle(document.querySelector('.guideCards')).alignItems + ' font ' + getComputedStyle(document.querySelector('.guideCard')).fontSize`));
      console.log('HEIGHTS', mode, state, await page.evaluate<string>(heights('.guideCard')));
      await page.locator('.guideCard[data-id="cleanse"]').scrollIntoViewIfNeeded();
      await page.evaluate(`document.querySelector('.guideCard[data-id="cleanse"]').scrollIntoView({ block: 'start' })`);
      await page.screenshot({ path: `.scratch/shots/${mode}-${state}.png` });
      await page.evaluate(`document.getElementById('tmpOldCss')?.remove()`);
    }
  }
});
