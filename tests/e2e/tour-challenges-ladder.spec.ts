import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { ARENA_READY, waitFor } from './support/wait';

// World Tour Challenges card (slice tour-challenges-ladder): Ladder plays the climb on the lead hero. A forced win climbs rung 1 to 2 and
// the card shows the share line once; a forced loss drops back to rung 1 (the tier floor). The card fits 1280x720 with all three buttons.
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
  await waitFor(page, 'a new ready arena', `(${ARENA_READY}) && window.__TTE__.arena !== window.__tteSeen`, { timeout: 30_000 });
  await page.evaluate(`window.__tteSeen = window.__TTE__.arena`);
  await step(page, INTRO);
  await koRound(page, winner ? 1 : 0);
  await step(page, INTRO);
  await koRound(page, winner ? 1 : 0);
}

test('World Tour Ladder: a win climbs to rung 2, a loss drops back to the floor, the share line shows once', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.locator('#tourChallenges').click();
  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible();
  for (const id of ['#tourDaily', '#tourSurvival', '#tourLadder']) await expect(page.locator(id)).toBeEnabled();
  await expect(page.locator('#tourChallengesCard')).toContainText('Rung 1 of 20');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tour-challenges-three-buttons.png` });

  await page.locator('#tourLadder').click();
  await fight(page, true);
  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('.dailyResultLine')).toHaveText(/^Ladder \d{4}-S[1-4]: rung 2 of 20$/);
  await expect(page.locator('#tourChallengesCard')).toContainText('Up a rung!');
  await expect(page.locator('#tourChallengesCard')).toContainText('Rung 2 of 20');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tour-challenges-ladder-result.png` });

  await page.locator('#tourLadder').click();
  await fight(page, false);
  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('.dailyResultLine')).toHaveText(/rung 1 of 20$/);
  await expect(page.locator('#tourChallengesCard')).toContainText('Down a rung.');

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
