import { expect, test } from '@playwright/test';
import { collectErrors, fixture, seedViaGameMaster, waitForRoute } from './parity/helpers';

test('Help links to the Guide and Back returns to Help', async ({ page }) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await page.goto('/?seed=7');
  await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
  await page.evaluate(`window.location.hash = '#help'`);
  await waitForRoute(page, '#help');
  const menu = page.locator('#menu');
  await menu.getByRole('link', { name: 'Guide' }).click();
  await waitForRoute(page, '#guide');
  await expect(menu.getByRole('heading', { level: 1, name: 'Guide' })).toBeVisible();
  // Wheel, card counts, x1.25 text and banned words are pinned by src/ui/screens/guide.dom.test.ts.
  await menu.getByRole('link', { name: 'Back' }).click();
  await waitForRoute(page, '#help');
  expect(errors).toEqual([]);
});

// Long gate (no tag): a layout check, which jsdom cannot do. A grid row must not stretch a short card to the height of the
// Trap card beside it (Cleanse was about 2000 px tall and mostly empty).
// Spare height under each card's last element, past its own margin, padding and border.
const SPARE_HEIGHTS = `[...document.querySelectorAll('.guideCard')].map((card) => {
  const last = card.lastElementChild;
  const style = getComputedStyle(card);
  const end = last.getBoundingClientRect().bottom + parseFloat(getComputedStyle(last).marginBottom);
  const edge = parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth);
  return { id: card.dataset.id, spare: Math.round(card.getBoundingClientRect().bottom - end - edge) };
})`;

test('every Guide card is as tall as its content', async ({ page }) => {
  await page.goto('/?seed=7#guide');
  await waitForRoute(page, '#guide');
  await page.locator('.guideCard[data-id="cleanse"]').waitFor();
  const cards = await page.evaluate<{ id: string; spare: number }[]>(SPARE_HEIGHTS);
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.filter((c) => c.spare > 2)).toEqual([]);
});
