import type { Page } from '@playwright/test';
import { expect, test } from './support/test';
import { START, collectErrors } from './parity/helpers';

// PB1: the Fight / Start bar takes its own space under one scroll region (.pickScroll), so at scroll 0 it never covers the
// partner slot, a hero tile or a focused control. Page-side code is passed as strings (no DOM lib in tsconfig.node).

interface Rect {
  top: number;
  bottom: number;
}
const rectOf = (page: Page, sel: string): Promise<Rect | null> =>
  page.evaluate<Rect | null>(
    `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; })()`,
  );

function need<T>(v: T | null | undefined): T {
  expect(v).toBeTruthy();
  return v as T;
}

const BAR = '#arcadePick .vsActions, #tourPick .heroActions';

const VIEWPORTS: ReadonlyArray<readonly [string, number, number]> = [
  ['1280x720', 1280, 720],
  ['1920x1080', 1920, 1080],
  ['1024x768', 1024, 768],
  ['800x600', 800, 600],
];

for (const [name, width, height] of VIEWPORTS) {
  test.describe(`picker bar ${name}`, () => {
    test.use({
      viewport: { width, height },
    });

    test('Versus: the bar is below the scroll region, the page does not scroll sideways', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await page.goto(`${START}&ff=arcade#arcade`);
      await expect(page.getByRole('button', { name: 'Fight!' })).toBeVisible();
      const region = await rectOf(page, '.pickScroll');
      const bar = await rectOf(page, BAR);
      expect(region).not.toBeNull();
      expect(bar).not.toBeNull();
      expect(need(region).bottom).toBeLessThanOrEqual(need(bar).top + 1);
      expect(need(bar).bottom).toBeLessThanOrEqual(height + 1);
      const wide = await page.evaluate('document.documentElement.scrollWidth > innerWidth + 1');
      expect(wide).toBe(false);
      expect(errors).toEqual([]);
    });

    test('Play: the three slots and the first tile row are above the bar at scroll 0', async ({
      page,
    }) => {
      await page.goto(`${START}&ff=arcade#tour`);
      await expect(page.locator('#tourPick')).toBeVisible();
      const bar = await rectOf(page, BAR);
      const slot = await rectOf(page, '#tourSlot3');
      const tile = await rectOf(page, '#tourPick .heroTile');
      expect(bar).not.toBeNull();
      // Tile names stay readable (>= 14 px) and are not clipped by their tile (desktop viewports).
      if (width >= 800) {
        const names = await page.evaluate<Array<[number, boolean]>>(
          `[...document.querySelectorAll('#tourPick .heroTileName')].map(n => [parseFloat(getComputedStyle(n).fontSize), n.scrollWidth > n.clientWidth + 1])`,
        );
        expect(names.length).toBeGreaterThan(0);
        for (const [size, clipped] of names) {
          expect(size).toBeGreaterThanOrEqual(14);
          expect(clipped).toBe(false);
        }
      }
      // Hard targets from 1024x768 up; phones may scroll to the tiles inside the region.
      if (width >= 800 && height >= 600) {
        expect(need(slot).bottom).toBeLessThanOrEqual(need(bar).top + 1);
        expect(need(tile).bottom).toBeLessThanOrEqual(need(bar).top + 1);
      } else {
        expect(need(slot).top).toBeLessThan(need(bar).top);
      }
    });
  });
}

test.describe('Versus 2v2 at 1280x720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('the partner slot is visible above the bar at scroll 0', async ({ page }) => {
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('radio', { name: /^✓?2v2 tag team$/ }).click();
    const partner = await rectOf(page, '#arcadePick #roster-partner');
    const bar = await rectOf(page, BAR);
    expect(partner).not.toBeNull();
    expect(need(partner).bottom).toBeLessThanOrEqual(need(bar).top + 1);
  });

  test('a focused hero tile scrolls into the region, clear of the bar', async ({ page }) => {
    await page.goto(`${START}&ff=arcade#arcade`);
    const last = page.locator('#arcadePick .heroTile').last();
    await last.focus();
    const t = await last.boundingBox();
    const bar = await rectOf(page, BAR);
    expect(t).not.toBeNull();
    expect(need(t).y + need(t).height).toBeLessThanOrEqual(need(bar).top + 1);
  });

  // A 1v1 fits 1280x720 whole, so the two More below tests take a shorter window.
  test('the More below strip shows while the region continues and goes at its end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto(`${START}&ff=arcade#arcade`);
    const box = page.locator('.pickScroll');
    await expect(box).toHaveAttribute('data-more', '');
    await page.evaluate(
      `(() => { const e = document.querySelector('.pickScroll'); e.scrollTop = e.scrollHeight; })()`,
    );
    await expect(box).not.toHaveAttribute('data-more', '');
  });

  test('the More below pill sits inside the bar at the right, small, and covers no card or button (WP-HF1)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto(`${START}&ff=arcade#arcade`);
    await expect(page.locator('.pickScroll')).toHaveAttribute('data-more', '');
    const tab = await page.evaluate<{ top: number; bottom: number; barTop: number; barBottom: number; right: number; width: number; barRight: number; content: string; hits: boolean[]; clash: boolean }>(`(() => {
      const bar = document.querySelector(${JSON.stringify(BAR)});
      const bb = bar.getBoundingClientRect();
      const cs = getComputedStyle(bar, '::before');
      const width = parseFloat(cs.width);
      const height = parseFloat(cs.height);
      const right = bb.right - parseFloat(cs.right);
      const buttons = [...bar.querySelectorAll('button, a')].map((b) => b.getBoundingClientRect());
      const pillTop = bb.top + (bb.height - height) / 2;
      const clash = buttons.some((r) => r.left < right && r.right > right - width && r.top < pillTop + height && r.bottom > pillTop);
      const styleEl = document.createElement('style');
      styleEl.textContent = '.pickScroll[data-more] + .vsActions::before, .pickScroll[data-more] + .heroActions::before { pointer-events: auto !important; }';
      document.head.append(styleEl);
      const region = document.querySelector('.pickScroll').getBoundingClientRect();
      const hits = [...document.querySelectorAll('.pickScroll .heroTile')].map((t) => t.getBoundingClientRect())
        .filter((r) => r.top >= region.top && r.bottom <= region.bottom && r.height > 0)
        .map((r) => { const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('.heroTile'); });
      styleEl.remove();
      return { top: pillTop, bottom: pillTop + height, barTop: bb.top, barBottom: bb.bottom, right, width, barRight: bb.right, content: cs.content, hits, clash };
    })()`);
    expect(tab.content).toContain('More below');
    expect(tab.top).toBeGreaterThanOrEqual(tab.barTop);
    expect(tab.bottom).toBeLessThanOrEqual(tab.barBottom);
    expect(tab.width).toBeLessThanOrEqual(160);
    expect(tab.barRight - tab.right).toBeGreaterThanOrEqual(11);
    expect(tab.clash).toBe(false);
    expect(tab.hits.length).toBeGreaterThan(0);
    expect(tab.hits.every(Boolean)).toBe(true);
    await page.evaluate(`(() => { const e = document.querySelector('.pickScroll'); e.scrollTop = e.scrollHeight; })()`);
    await expect(page.locator('.pickScroll')).not.toHaveAttribute('data-more', '');
    expect(await page.evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(BAR)}), '::before').content`)).toBe('none');
  });

  test('picking from the select moves the detail pane (A8)', async ({ page }) => {
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('lavax');
    await expect(page.locator('.heroPanel .heroName')).toHaveText('Lavax');
  });
});

// screens-at-common-sizes-1227. Long gate (desktop geometry, a few seconds).
test.describe('Versus at common desktop sizes', () => {
  const hidden = (page: Page): Promise<number> =>
    page.evaluate<number>(`(() => { const e = document.querySelector('.pickScroll'); return e.scrollHeight - e.clientHeight; })()`);
  const team = (page: Page, n: string): Promise<void> => page.getByRole('radio', { name: new RegExp(`^✓?${n} tag team$`) }).click();

  test('1920x1080 has nothing to scroll to, so no More below pill', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`${START}&ff=arcade#arcade`);
    for (const who of [/Computer$/, /Two players, same screen$/]) {
      await page.getByRole('radio', { name: who }).click();
      for (const n of ['2v2', '3v3']) {
        await team(page, n);
        await expect.poll(() => hidden(page), { message: `px below the fold, ${n}` }).toBeLessThanOrEqual(2);
        await expect(page.locator('.pickScroll')).not.toHaveAttribute('data-more', '');
      }
    }
  });

  test('1366x768 shows the whole pad hint of a 2v2 above the bar', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`${START}&ff=arcade#arcade`);
    await team(page, '2v2');
    const hint = await rectOf(page, '#arcadePadHint');
    const region = await rectOf(page, '.pickScroll');
    expect(need(hint).bottom).toBeLessThanOrEqual(need(region).bottom);
  });
});

