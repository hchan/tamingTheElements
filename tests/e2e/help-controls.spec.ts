import { expect, test } from '@playwright/test';
import { collectErrors, fixture, seedViaGameMaster, waitForRoute } from './parity/helpers';

test('Help lists the controls', async ({ page }) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await page.goto('/?seed=7');
  await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
  await page.evaluate(`window.location.hash = '#help'`);
  await waitForRoute(page, '#help');
  const menu = page.locator('#menu');
  // Controls is closed by default; it is both a Jump button and a section summary, so scope the button to the nav.
  await page.locator('nav.helpJump').getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(menu.getByRole('heading', { level: 2, name: 'Controls' })).toBeVisible();
  const p1 = menu.getByRole('table', { name: 'Keyboard, Player 1' });
  await expect(p1).toBeVisible();
  // Table names, the Trap row and the banned words are asserted in src/ui/screens/help.dom.test.ts.
  expect(errors).toEqual([]);
});

// QA r51 #11: no elemental orb (crest) over the hero art on the Help page.
test('Help has no crest orb over the hero art', async ({ page }) => {
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  const content = await page.evaluate<string>(`getComputedStyle(document.querySelector('#menu .helpLinks'), '::before').content`);
  expect(content === 'none' || content === 'normal').toBe(true);
});

// QA r63 #3: the Help page was 4863 px tall at desktop and 6674 px on a phone; sections now collapse.
// help-page-height-over-2000: the open "How to fight" lessons grew (BURN/MEND, Sky, Changing sky, the number-keys note, arena notes) and measured 2034 px
// at 1280x720; merging lessons and a 3-column list did not shorten it (2025 / 2041), so the budget became 2100.
// SIM 192 added the Run stun break and said that rooted heroes cannot Dash, Charge or Run: 2120 to 2140 px, so 2200 (measured plus about 3 %).
for (const [w, h, max] of [
  [1280, 720, 2200],
] as const) {
  test(`Help page height at ${String(w)}x${String(h)} stays within ${String(max)}px with the default sections`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?seed=7#help');
    await waitForRoute(page, '#help');
    const height = await page.evaluate<number>('document.documentElement.scrollHeight');
    expect(height).toBeLessThanOrEqual(max);
  });
}

// Back to top focusing the help title is asserted in src/ui/screens/help.dom.test.ts; the in-view scroll needs a real layout, so this keeps it.
test('Help: Back to top from the Controls section scrolls the title into view', async ({ page }) => {
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.locator('nav.helpJump').getByRole('button', { name: 'Controls', exact: true }).click();
  await page.locator('section.helpControls button.helpTop').click();
  await expect.poll(() => page.evaluate(`document.getElementById('helpTitle').getBoundingClientRect().top`), { message: 'help title is scrolled into view' }).toBeGreaterThanOrEqual(0);
});

// Moved down (test-pyramid-help-firstrun-dom): the 3x2 Jump to chip grid and the Ways to play -> Practice link are pinned in src/ui/screens/help.dom.test.ts.
