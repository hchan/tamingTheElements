import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

// Versus pick screen: the Daily best and Survival best captions (aria-describedby targets) are visible and not clipped at 1280x720.
test('Versus pick shows the Daily best and Survival best captions unclipped', async ({ page }, info) => {
  test.setTimeout(180_000); // shots stall under load (e2e-shot-timeout-guard)
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem('tte.dailyChallengeBest', JSON.stringify({ [today]: { won: true, timeSec: 42 } }));
    localStorage.setItem('tte.survivalBest', JSON.stringify(5));
  });
  await page.goto(`${START}&ff=arcade#arcade`);
  for (const [button, id, text] of [
    ['arcadeDaily', 'arcadeDailyBest', /\S/],
    ['arcadeSurvival', 'arcadeSurvivalBest', 'Best: 5 wins'],
  ] as const) {
    await expect(page.locator(`#${button}`)).toHaveAttribute('aria-describedby', id);
    const cap = page.locator(`#${id}`);
    await expect(cap).toBeVisible();
    await expect(cap).toHaveText(text);
    await cap.scrollIntoViewIfNeeded();
    const box = await cap.boundingBox();
    if (!box) throw new Error(`${id} has no box`);
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1280);
    // Not clipped by its own box: the text fits without horizontal or vertical overflow.
    const clipped = await page.evaluate<boolean>(
      `(() => { const e = document.getElementById('${id}'); return !e || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1; })()`,
    );
    expect(clipped, `${id} is not clipped`).toBe(false);
  }
  if (errors.length > 0) throw new Error(errors.join('\n'));
  await page.screenshot({ path: info.outputPath('versus-pick-captions.png') });
  await page.screenshot({ path: `${process.env.TTE_SCRATCH ?? '.scratch'}/versus-pick-captions.png` });
});
