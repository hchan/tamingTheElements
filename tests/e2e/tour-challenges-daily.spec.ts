import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// World Tour Challenges card (slice tour-challenges-daily): the picker's Challenges button opens the card, the Daily Challenge runs one
// 1v1 fight on the lead hero (a forced KO win, manual stepping), and the card comes back with the share line and a result row that fit 1280x720.
// Screenshots are saved only for a SHOT_DIR run (never needed to pass).
const SHOT_DIR = process.env['SHOT_DIR'];
const INTRO = 91;
const KO_TO_RESULT = 30 + 120 + 60;
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

/** Knocks out the one foe, then runs the KO and round-end phases. */
async function winRound(page: Page): Promise<void> {
  const [foe] = await characters(page, 1);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foe?.id)}, 0); a.step(1); })()`);
  await step(page, KO_TO_RESULT);
}

async function inside(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).boundingBox();
  expect(box, `${selector} has a box`).not.toBeNull();
  if (!box) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  expect(box.y + box.height).toBeLessThanOrEqual(720);
}

test('World Tour Challenges: a Daily Challenge win shows its share line, and the result row and Start tour fit 1280x720', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.locator('#tourChallenges').click();
  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible();
  await expect(page.locator('#tourChallengesCard')).toContainText('Twist: ');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tour-challenges-card.png` });

  await page.locator('#tourDaily').click();
  await waitForArena(page);
  await step(page, INTRO);
  await winRound(page);
  await step(page, INTRO);
  await winRound(page);

  await expect(page.getByRole('heading', { name: 'Challenges' })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('#dailyResultLine')).toHaveCount(0); // the row's line is a class, not an id
  await expect(page.locator('.dailyResultLine')).toHaveText(/^Daily Challenge \d{4}-\d{2}-\d{2}: Victory in \d+s$/);
  await inside(page, '#dailyResultRow');
  await inside(page, '#tourChallengesBack');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tour-challenges-result.png` });

  await page.locator('#tourChallengesBack').click();
  await expect(page.locator('#tourStart')).toBeVisible();
  await inside(page, '#tourStart');
  expect(errors).toEqual([]);
});
