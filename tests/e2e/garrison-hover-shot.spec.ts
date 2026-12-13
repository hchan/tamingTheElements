import { expect, test } from '@playwright/test';
import { collectErrors, fixture, goToHash, seedViaGameMaster, waitForRoute } from './parity/helpers';

// Garrison screen with a seeded 12-hero profile at 1280x720: hover and Tab-focus on a hero tile and on a locked (aria-disabled) mode button.
test.use({ viewport: { width: 1280, height: 720 } });

test('Garrison: hover and focus states with a seeded profile (screenshots)', async ({ page }, info) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-complete'));
  await goToHash(page, '#garrison');
  await waitForRoute(page, '#garrison');
  const rows = page.locator('#garrisonTable .garrisonRow');
  expect(await rows.count()).toBeGreaterThan(3);
  const shot = async (name: string): Promise<void> => {
    await info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
    await page.screenshot({ path: `.scratch/garrison-hover-shot/${name}.png` });
  };
  await shot('0-idle');
  await rows.nth(1).hover();
  await shot('1-hero-hover');
  await page.mouse.move(0, 0);
  await rows.first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(rows.first()).toBeFocused();
  await shot('2-hero-focus');
  const locked = page.locator('button[aria-disabled="true"]').first();
  await locked.scrollIntoViewIfNeeded();
  await locked.hover();
  await shot('3-locked-hover');
  await page.mouse.move(0, 0);
  await locked.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(locked).toBeFocused();
  await shot('4-locked-focus');
  expect(errors).toEqual([]);
});

// Runs in the page (the e2e tsconfig has no DOM lib): per mode button, text/background contrast, opacity, box and wrap.
const MEASURE = `(() => {
  const lum = (c) => {
    const n = (c.match(/[\\d.]+/g) || ['0', '0', '0']).slice(0, 3).map(Number);
    const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n[0]) + 0.7152 * f(n[1]) + 0.0722 * f(n[2]);
  };
  const bg = (e) => {
    for (let n = e; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (!/rgba\\(.*, 0\\)|transparent/.test(c)) return c;
    }
    return 'rgb(0, 0, 0)';
  };
  const sel = '#enterBattlegroundContainer, #enterPracticeContainer, #enterPortalContainer';
  return [...document.querySelectorAll(sel)].map((b) => {
    const cs = getComputedStyle(b);
    const r = b.getBoundingClientRect();
    const a = lum(cs.color);
    const d = lum(bg(b));
    return { id: b.id, disabled: b.getAttribute('aria-disabled') === 'true', ratio: (Math.max(a, d) + 0.05) / (Math.min(a, d) + 0.05),
      opacity: Number(cs.opacity), top: r.top, bottom: r.bottom, height: r.height, fontSize: parseFloat(cs.fontSize), whiteSpace: cs.whiteSpace };
  });
})()`;

interface BtnBox {
  id: string;
  disabled: boolean;
  ratio: number;
  opacity: number;
  top: number;
  bottom: number;
  height: number;
  fontSize: number;
  whiteSpace: string;
}

// Long gate: visual/measured, about 10 s.
test('Garrison: mode buttons keep 4.5:1 text, a gap and one line (measured)', async ({ page }) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-complete'));
  await goToHash(page, '#garrison');
  await waitForRoute(page, '#garrison');
  const m = await page.evaluate<BtnBox[]>(MEASURE);
  console.log(JSON.stringify(m));
  expect(m.length).toBeGreaterThan(1);
  for (const b of m) {
    if (b.disabled) expect(b.ratio, `${b.id} contrast`).toBeGreaterThanOrEqual(4.5);
    expect(b.opacity, `${b.id} opacity`).toBe(1);
    expect(b.whiteSpace, `${b.id} wraps`).toBe('nowrap');
    expect(b.height, `${b.id} height`).toBeLessThan(b.fontSize * 2.4);
  }
  for (let i = 1; i < m.length; i++) {
    const gap = (m[i] as BtnBox).top - (m[i - 1] as BtnBox).bottom;
    expect(gap, 'gap between buttons').toBeGreaterThanOrEqual(6);
  }
  expect(errors).toEqual([]);
});
