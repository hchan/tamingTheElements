import { expect, test, type Page } from '@playwright/test';
import { collectErrors, fixture, seedViaGameMaster, waitForRoute } from './parity/helpers';
import { pickDaySubset, utcDay } from './support/day-subset';
import { waitFor, waitForArena } from './support/wait';

// e2e-keyboard-trim-1223: each case re-seeds and reloads the menu (about 6 s on the nightly PC). Settings and keyBindings (the
// lazy chunk) stay pinned every night; the other no-trap routes and the sticky-bar check rotate over 3 UTC days
// (each at least every 3 days). TTE_E2E_KEYBOARD_FULL=1 (weekly rest run) runs every case.
const FULL = process.env['TTE_E2E_KEYBOARD_FULL'] === '1';
const DAY = utcDay(Date.now());

// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const ACTIVE_TEXT = `(() => {
  const e = document.activeElement;
  if (!e) return '';
  const label = e.labels && e.labels[0] ? e.labels[0].textContent : '';
  return (e.getAttribute('aria-label') || label || e.textContent || '').trim();
})()`;
const ACTIVE_OUTLINE = `(() => { const s = getComputedStyle(document.activeElement); return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }; })()`;

async function activeText(page: Page): Promise<string> {
  return page.evaluate<string>(ACTIVE_TEXT);
}

/** Tabs until the focused control's text starts with `text`; fails rather than looping forever. */
async function tabTo(page: Page, text: string, max = 40, exact = false): Promise<void> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const now = await activeText(page);
    if (exact ? now === text : now.startsWith(text)) return;
  }
  throw new Error(`Tab never reached "${text}" in ${String(max)} presses (last: "${await activeText(page)}")`);
}

/**
 * Waits until the new screen has mounted and its async content has rendered. `waitForRoute` only sees `location.hash`,
 * which changes synchronously on click; the router mounts the screen on the later `hashchange` task, and until then the
 * main menu (with its own h1) is still on screen, so a Tab pressed now cycles the main menu (measured: ~3% of runs).
 * Settings and other save-backed screens then show "Loading..." until the IndexedDB load resolves.
 */
async function loaded(page: Page): Promise<void> {
  await expect(page.locator('#menu h1')).not.toHaveText('Taming the Elements');
  await expect(page.locator('#menu').getByText('Loading...', { exact: true })).toHaveCount(0);
}

async function seededMenu(page: Page): Promise<void> {
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await page.goto('/?seed=7');
  await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
}

test.describe('keyboard-only menu navigation', () => {
  test('tab order follows the visual order and focus is clearly visible', async ({ page }) => {
    await seededMenu(page);
    const seen: string[] = [];
    // The menu focuses its first entry on load, so Play is already active.
    seen.push(await activeText(page));
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      seen.push(await activeText(page));
    }
    expect(seen).toEqual(['World Tour', 'Versus', 'Online', 'Settings', 'Help']);
    const outline = await page.evaluate<{ style: string; width: number }>(ACTIVE_OUTLINE);
    expect(outline.style).not.toBe('none');
    expect(outline.width).toBeGreaterThanOrEqual(2);
  });

  test('the five menu entries are all enabled without a save', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { level: 1 }).waitFor();
    expect(await activeText(page)).toBe('World Tour');
    for (const next of ['Versus', 'Online', 'Settings', 'Help']) {
      await page.keyboard.press('Tab');
      expect(await activeText(page)).toBe(next);
    }
  });

  test('Enter opens a screen, Escape goes back, Space activates a link', async ({ page }) => {
    await seededMenu(page);
    await tabTo(page, 'Help');
    await page.keyboard.press('Enter');
    await waitForRoute(page, '#help');
    await tabTo(page, 'Wiki');
    await page.keyboard.press('Enter');
    await waitForRoute(page, '#wiki');
    // The new screen's heading takes focus and the document is named after it.
    await expect(page).toHaveTitle('Wiki - Taming the Elements');
    expect(await page.evaluate<string>(`document.activeElement.tagName`)).toBe('H1');
    // The Wiki is opened from Help, so Escape goes back there.
    await page.keyboard.press('Escape');
    await expect(page).toHaveTitle('Help - Taming the Elements');
    // Space on a link and Escape routing rules are pinned in src/ui/menu-keys.test.ts; one real Space press stays as the browser smoke.
    await tabTo(page, 'About');
    await page.keyboard.press('Space');
    await expect(page).toHaveTitle('About - Taming the Elements');
  });

  for (const route of pickDaySubset(['settings', 'keyBindings', 'help', 'about', 'wiki', 'garrison', 'race_fiara', 'currentObjectives'], { day: DAY, slots: 3, full: FULL, pinned: [0, 1] })) {
    test(`no keyboard trap on #${route}: Tab reaches Back and Enter leaves`, async ({ page }) => {
      await seededMenu(page);
      await page.evaluate(`window.location.hash = '#${route}'`);
      await waitForRoute(page, `#${route}`);
      await loaded(page);
      if (route === 'keyBindings') await expect(page.locator('#menu .padBindings')).toBeVisible(); // lazy chunk
      const stops = await page.locator(
        '#menu :is(a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex]:not([tabindex="-1"]))',
      ).count();
      // Exact match: the Help sections each carry a "Back to top, from ..." button that startsWith('Back') also matched; Enter on it scrolls and never leaves (the 2026-11-29 nightly red).
      await tabTo(page, 'Back', stops + 2, true); // +2: the BODY stop and one spare; a real trap never reaches Back
      await page.keyboard.press('Enter');
      await waitForRoute(page, route === 'wiki' ? '#help' : '#main');
    });
  }

  // keyBindings runs every night (pinned); settings rotates, its Escape and Space cases below cover that screen daily.
  for (const route of pickDaySubset(['keyBindings', 'settings'], { day: DAY, slots: 2, full: FULL, pinned: [0] })) {
    test(`#${route}: Shift+Tab upward never leaves the focused control behind the sticky bar (WCAG 2.4.11)`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await seededMenu(page);
      await page.evaluate(`window.location.hash = '#${route}'`);
      await waitForRoute(page, `#${route}`);
      await loaded(page);
      if (route === 'keyBindings') await expect(page.locator('#menu .padBindings')).toBeVisible();
      const stops = await page.locator(
        '#menu :is(a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex]:not([tabindex="-1"]))',
      ).count();
      // Walk to the last control (scrolls the page down), then Shift+Tab back up through all of them.
      await page.keyboard.press('Shift+Tab');
      for (let i = 0; i < stops; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      // Settings keeps Back/Save last in tab order (idea-b72), so its bar sits at the page end instead of pinning to the top; either way the focused control must never overlap the bar while the bar is on screen.
      const probe = `(() => { const bar = document.querySelector('.settingsBar').getBoundingClientRect(); const r = document.activeElement.getBoundingClientRect(); return { barTop: bar.top, barBottom: bar.bottom, top: r.top, bottom: r.bottom, inBar: !!document.activeElement.closest('.settingsBar') || document.activeElement === document.body, onScreen: bar.bottom > 0 && bar.top < window.innerHeight }; })()`;
      let checked = 0;
      for (let i = 0; i < stops; i++) {
        const m = await page.evaluate<{ barTop: number; barBottom: number; top: number; bottom: number; inBar: boolean; onScreen: boolean }>(probe);
        if (!m.inBar && m.onScreen) { // only while the bar is on screen can it cover anything
          const clear = m.top >= m.barBottom || m.bottom <= m.barTop;
          expect(clear, `focused control ${String(m.top)}-${String(m.bottom)} overlaps bar ${String(m.barTop)}-${String(m.barBottom)} (step ${String(i)})`).toBe(true);
          checked++;
        }
        await page.keyboard.press('Shift+Tab');
      }
      expect(checked).toBeGreaterThan(5);
    });
  }

  test('settings: checkboxes toggle with Space, Enter on Save persists and returns', async ({ page }) => {
    await seededMenu(page);
    await tabTo(page, 'Settings');
    await page.keyboard.press('Enter');
    await waitForRoute(page, '#settings');
    await loaded(page);
    await tabTo(page, 'Reduce motion');
    await page.keyboard.press('Space');
    await expect(page.getByLabel('Reduce motion')).toBeChecked();
    await tabTo(page, 'Save');
    await page.keyboard.press('Enter');
    await waitForRoute(page, '#main');
    expect(await page.evaluate<string>(`document.documentElement.dataset.reduceMotion`)).toBe('true');
  });

  test('settings: Escape goes back to the main menu even with a slider or checkbox focused (QA r120 N2)', async ({ page }) => {
    await seededMenu(page);
    await tabTo(page, 'Settings');
    await page.keyboard.press('Enter');
    await waitForRoute(page, '#settings');
    await loaded(page);
    await tabTo(page, 'Music');
    expect(await page.evaluate<string>(`document.activeElement.type`)).toBe('range');
    await page.keyboard.press('Escape');
    await waitForRoute(page, '#main');
    await page.evaluate(`window.location.hash = '#settings'`);
    await waitForRoute(page, '#settings');
    await loaded(page);
    await tabTo(page, 'Reduce motion');
    expect(await page.evaluate<string>(`document.activeElement.type`)).toBe('checkbox');
    await page.keyboard.press('Escape');
    await waitForRoute(page, '#main');
  });

  test('menu to battle to pause dialog and back using only the keyboard', { tag: '@smoke' }, async ({ page }) => {
    const errors = collectErrors(page);
    await seededMenu(page);
    await page.evaluate(`window.location.hash = '#garrison'`);
    await waitForRoute(page, '#garrison');
    await loaded(page);

    await tabTo(page, 'Fiara');
    await page.keyboard.press('Space');
    // Selecting re-renders the list; focus stays on the same row, now pressed.
    expect(await page.evaluate<string>(`document.activeElement.getAttribute('aria-pressed')`)).toBe('true');
    await page.keyboard.press('Enter');
    expect(await page.evaluate<string>(`document.activeElement.getAttribute('aria-pressed')`)).toBe('false');
    await page.keyboard.press('Space');

    await tabTo(page, 'Practice');
    await page.keyboard.press('Enter');
    await waitForArena(page);
    await waitFor(page, 'the sim has ticked', `window.__TTE__.state().tick > 0`);

    // Match start is announced in the (assertive) live region.
    await expect(page.locator('#liveRegionAssertive')).toContainText('Match started');

    // Pause: a modal dialog takes focus and traps Tab.
    await page.keyboard.press('Shift+P');
    const dialog = page.getByRole('dialog', { name: 'Paused' });
    await expect(dialog).toBeVisible();
    expect(await activeText(page)).toBe('Resume');
    await page.keyboard.press('Tab');
    expect(await activeText(page)).toBe('Quit to menu');
    await page.keyboard.press('Tab');
    expect(await activeText(page)).toBe('Resume');
    await page.keyboard.press('Shift+Tab');
    expect(await activeText(page)).toBe('Quit to menu');

    // Escape resumes and the sim runs again.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await waitFor(page, 'the sim is running again after Escape', `window.__TTE__.state().paused === false`);

    // Pause again and leave through the dialog's link.
    await page.keyboard.press('Shift+P');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await waitForRoute(page, '#main');
    await page.evaluate(`window.__TTE__.settled()`);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(0);
    expect(errors).toEqual([]);
  });
});
