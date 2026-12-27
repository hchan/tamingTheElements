// TEMPORARY, removed after the run: the new guide test under the old stylesheet value (expected to fail), plus pictures.
import { expect, test } from '@playwright/test';
import { waitForRoute } from './parity/helpers';

const SPARE_HEIGHTS = `[...document.querySelectorAll('.guideCard')].map((card) => {
  const last = card.lastElementChild;
  const style = getComputedStyle(card);
  const end = last.getBoundingClientRect().bottom + parseFloat(getComputedStyle(last).marginBottom);
  const edge = parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth);
  return { id: card.dataset.id, spare: Math.round(card.getBoundingClientRect().bottom - end - edge) };
})`;

const OLD_CSS = '.guideCards{align-items:normal !important}';
const heights = (sel: string): string =>
  `[...document.querySelectorAll('${sel}')].map((e) => (e.dataset.id || (e.querySelector('h2,h3') || e).textContent.slice(0, 30)) + '=' + Math.round(e.getBoundingClientRect().height)).join(', ')`;

test('every Guide card is as tall as its content (old CSS, expected red)', async ({ page }) => {
  await page.goto('/?seed=7#guide');
  await waitForRoute(page, '#guide');
  await page.locator('.guideCard[data-id="cleanse"]').waitFor();
  await page.addStyleTag({ content: OLD_CSS });
  const cards = await page.evaluate<{ id: string; spare: number }[]>(SPARE_HEIGHTS);
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.filter((c) => c.spare > 2)).toEqual([]);
});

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
      const style = state === 'before' ? await page.addStyleTag({ content: OLD_CSS }) : null;
      console.log('HEIGHTS', mode, state, await page.evaluate<string>(heights('.guideCard')));
      await page.locator('.guideCard[data-id="cleanse"]').scrollIntoViewIfNeeded();
      await page.evaluate(`document.querySelector('.guideCard[data-id="cleanse"]').scrollIntoView({ block: 'start' })`);
      await page.screenshot({ path: `.scratch/shots/${mode}-${state}.png` });
      await style?.evaluate(`(s) => s.remove()`);
    }
  }
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.evaluate(`document.querySelectorAll('#menu details').forEach((d) => { d.open = true; })`);
  console.log('HELP', await page.evaluate<string>(heights('#menu .helpPanel, #menu .helpControls')));
  await page.screenshot({ path: '.scratch/shots/help-after.png', fullPage: true });
});
