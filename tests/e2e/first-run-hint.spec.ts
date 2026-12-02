import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// The e2e harness is manually stepped (?manual=1: the tick stays 0 until stepped), so the ROUND 1 / FIGHT! banner never runs out by itself and the card, which never shows over a banner, would wait for the 7 s + 12 s fallbacks. Step past the banner first.
const PAST_BANNER = 'window.__TTE__.arena.step(160)';

// The Tour has no in-fight card (its stage card names the controls); the card is shown in Versus. The first battle shows a short "First blood" card; Got it removes it and the choice is remembered.
// QA r49/r50: a super cut-in removes the card on the spot, so it never sits over the cut-in band.
test('first-run hint shows, dismisses and is remembered', async ({ page }) => {
  const errors = collectErrors(page);
  const fight = async (): Promise<void> => {
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page);
    await page.evaluate(PAST_BANNER);
  };
  await fight();
  const card = page.locator('#firstRunHint');
  await expect(card).toBeVisible({ timeout: 15_000 });
  // The banned-words check on the card text lives in src/game/app/first-run-hint-*.dom.test.ts.
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(`localStorage.getItem('tte.firstRunHint')`)).toBe('1');
  expect(errors).toEqual([]);
});

// QA r18: at 720p the card is a slim strip clear of the action bar, and it fades by itself soon.
test('first-run hint at 1280x720 is a slim strip above the bar and fades on its own', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate(PAST_BANNER);
  const card = page.locator('#firstRunHint');
  await expect(card).toBeVisible({ timeout: 15_000 });
  const box = await card.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.height ?? 999).toBeLessThan(100);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(720 * 0.92);
  await expect(page.locator('#firstRunHint:not(.firstRunFade)')).toHaveCount(0, { timeout: 15_000 }); // faded, or already removed (PHONE-2)
  expect(errors).toEqual([]);
});

// Moved down (test-pyramid-help-firstrun-dom): the super-cut drop is pinned by src/game/app/first-run-hint-cut.dom.test.ts; the 16px floor, solid backing and contrast by the repo css test (first-run-hint-css).
