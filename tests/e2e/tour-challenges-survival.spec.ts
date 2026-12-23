import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { ARENA_READY, ARENA_WAIT_MS, waitFor } from './support/wait';

// World Tour Challenges card (slice tour-challenges-survival): Survival chains foes on the lead hero. A forced win starts the next fight
// at once; a forced loss ends the run and the card shows the share line ("Survival: 1 win") once, with the local best, within 1280x720.
// Screenshots are saved only for a SHOT_DIR run (never needed to pass).
const SHOT_DIR = process.env['SHOT_DIR'];
const INTRO = 91;
const KO_TO_RESULT = 30 + 120 + 60;
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

/** Knocks out one side of the 1v1 (team 1 = the foe, team 0 = the lead), then runs the KO and round-end phases. */
async function koRound(page: Page, team: 0 | 1): Promise<void> {
  const [who] = await characters(page, team);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(who?.id)}, 0); a.step(1); })()`);
  await step(page, KO_TO_RESULT);
}

/** One best-of-3 fight decided 2-0. */
async function fight(page: Page, winner: boolean): Promise<void> {
  // The previous fight's arena can still be up for a moment: wait for a different, ready one.
  // Each round boots a new game (scene build plus sheet loads on SwiftShader), so it gets the shared arena wait (55 s), not the bare 30 s
  // that timed out in the 2026-12-22 nightly (load, not a missed signal: the predicate is polled and the new arena stays up).
  await waitFor(page, 'a new ready arena', `(${ARENA_READY}) && window.__TTE__.arena !== window.__tteSeen`, { timeout: ARENA_WAIT_MS });
  await page.evaluate(`window.__tteSeen = window.__TTE__.arena`);
  await step(page, INTRO);
  await koRound(page, winner ? 1 : 0);
  await step(page, INTRO);
  await koRound(page, winner ? 1 : 0);
}

test('World Tour Survival: a win chains the next foe, the first loss shows the share line once and the best', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.locator('#tourChallenges').click();
  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible();
  await expect(page.locator('#tourDaily')).toBeEnabled();
  await expect(page.locator('#tourSurvival')).toBeEnabled();
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tour-challenges-two-buttons.png` });

  await page.locator('#tourSurvival').click();
  await fight(page, true);
  await fight(page, false);

  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('.dailyResultLine')).toHaveText('Survival: 1 win');
  await expect(page.locator('#tourChallengesCard')).toContainText('New best!');
  expect(await page.locator('#tourChallengesCard').innerText()).toContain('Best: 1 win');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tour-challenges-survival-result.png` });

  const box = await page.locator('#dailyResultRow').boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    expect(box.x + box.width).toBeLessThanOrEqual(1280);
    expect(box.y + box.height).toBeLessThanOrEqual(720);
  }
  await page.locator('#tourChallengesBack').click();
  await expect(page.locator('#tourStart')).toBeVisible();
  expect(errors).toEqual([]);
});
