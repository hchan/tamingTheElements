import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// The "More below" cue (data-more, markMoreBelow in src/ui/dom.ts) must not cover the picker intro line. Shots go to SHOT_DIR (router-fetched) or the test output.
for (const [width, height] of [[1280, 720], [800, 500]] as const) {
  test(`More below cue vs intro, 2v2 picker and Versus at ${String(width)}x${String(height)}`, async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto(`${START}&ff=arcade#arcade`);
    await expect(page.getByRole('button', { name: 'Fight!' })).toBeVisible();
    const out = process.env['SHOT_DIR'];
    const path = (n: string): string => (out ? `${out}/${n}-${String(width)}x${String(height)}.png` : info.outputPath(`${n}.png`));
    await page.screenshot({ path: path('versus') });
    await page.getByRole('radio', { name: '2v2 tag team' }).click();
    await page.screenshot({ path: path('2v2') });
    const r = await page.evaluate<{ intro: number[] | null; bar: number[] | null }>(`(() => { const rc = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }; const bar = document.querySelector('#arcadePick .vsActions'); const cs = bar ? getComputedStyle(bar, '::before') : null; return { more: document.querySelector('#arcadePick .pickScroll')?.hasAttribute('data-more'), intro: rc('#arcadeIntro'), bar: rc('#arcadePick .vsActions'), pill: cs ? [cs.position, cs.top, cs.right, cs.height, cs.content] : null }; })()`);
    console.log(JSON.stringify(r));
    expect(r.intro, 'picker intro box').not.toBeNull();
    expect(r.bar, 'picker action bar box').not.toBeNull();
    const introBottom = r.intro?.[3];
    const barTop = r.bar?.[1];
    expect(introBottom, 'picker intro bottom edge').toBeDefined();
    expect(barTop, 'picker action bar top edge').toBeDefined();
    if (introBottom !== undefined && barTop !== undefined) expect(introBottom, `intro bottom ${String(introBottom)} must be at or above bar top ${String(barTop)}`).toBeLessThanOrEqual(barTop);
    expect(errors).toEqual([]);
  });
}
