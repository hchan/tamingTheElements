import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { characters, collectErrors, START } from './parity/helpers';
import { ARENA_READY, waitFor } from './support/wait';

// world-tour-result-screens-fit-viewport-1220: every World Tour card after the stage screen (resume, Challenges, defeat, game over,
// victory, Bonus Stage and its result) fits a desktop viewport with no page scroll. Shots are saved when SHOT_DIR is set. Long gate: layout.
const SIZES = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1900, height: 995 },
];
const KEY = 'tte.tour.v1';
const run = (stage: number, status: string, continues = 2): string =>
  JSON.stringify({ v: 1, seed: 7, hero: ['fiara', 'rokcore', 'curomo'], stage, continues, status });

async function seed(page: Page, json: string): Promise<void> {
  await page.goto(`${START}&ff=arcade#main`);
  await page.evaluate(`localStorage.setItem('${KEY}', ${JSON.stringify(json)})`);
  await page.goto(`${START}&ff=arcade#tour`);
}

async function check(page: Page, name: string, vp: { width: number; height: number }, lastSel: string): Promise<void> {
  await page.evaluate(`window.__TTE__.settled()`);
  // Measure before the shot: a slow screenshot on a loaded runner can outlast the Bonus Stage's 20 s timer.
  const m = await page.evaluate<{ sh: number; ih: number; last: number }>(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(lastSel)})].filter((e) => e.getClientRects().length);
    const last = els.pop();
    const se = document.scrollingElement;
    return { sh: se.scrollHeight, ih: innerHeight, last: last ? last.getBoundingClientRect().bottom : 99999 };
  })()`);
  const dir = process.env['SHOT_DIR'];
  if (dir) {
    mkdirSync(dir, { recursive: true });
    const tag = process.env['SHOT_TAG'] ?? 'after';
    await page.screenshot({ path: `${dir}/${tag}-${name}-${String(vp.width)}x${String(vp.height)}.png` });
  }
  expect(m.sh, `${name}: scrollHeight ${String(m.sh)} vs innerHeight ${String(m.ih)}`).toBeLessThanOrEqual(m.ih);
  expect(m.last, `${name}: last control bottom`).toBeLessThanOrEqual(m.ih);
}

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);
async function winRound(page: Page): Promise<void> {
  for (let k = 0; k < 3; k++) {
    const [foe] = await characters(page, 1);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foe?.id)}, 0); a.step(1); })()`);
  }
  await step(page, 30 + 120 + 60);
}

for (const vp of SIZES) {
  const label = `${String(vp.width)}x${String(vp.height)}`;
  test(`tour resume, defeat, game over, victory and Challenges cards fit ${label} without page scroll`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    await seed(page, run(3, 'playing'));
    await expect(page.locator('#tourResume')).toBeVisible();
    await check(page, 'resume', vp, '#tourResume a, #tourResume button');
    await page.locator('#tourChallenges').click();
    await expect(page.locator('#tourChallengesCard')).toBeVisible();
    await check(page, 'challenges', vp, '#tourChallengesCard a, #tourChallengesCard button');
    await seed(page, run(3, 'lost'));
    await page.locator('#tourResumeRun').click();
    await expect(page.locator('#tourLost')).toBeVisible();
    await check(page, 'defeat', vp, '#tourLost a, #tourLost button');
    // With continues left Give up asks first, as the pause menu does.
    await page.locator('#tourGiveUp').click();
    await expect(page.locator('#tourGiveUp')).toHaveText('Really give up?');
    await page.locator('#tourGiveUp').click();
    await expect(page.locator('#tourOver')).toBeVisible();
    await check(page, 'gameover', vp, '#tourOver a, #tourOver button');
    await seed(page, run(8, 'won', 1));
    await expect(page.locator('#tourEnding')).toBeVisible();
    await check(page, 'victory', vp, '#tourEnding a, #tourEnding button');
    expect(errors).toEqual([]);
  });

  test(`tour Bonus Stage and its result card fit ${label} without page scroll`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    await seed(page, run(2, 'playing'));
    await page.locator('#tourResumeRun').click();
    await page.locator('#tourFight').click();
    await waitFor(page, 'a ready arena', ARENA_READY, { timeout: 60_000 });
    for (let round = 0; round < 2; round++) {
      await step(page, 91);
      await winRound(page);
    }
    await expect(page.locator('#bonusStage')).toBeVisible({ timeout: 30_000 });
    await check(page, 'bonus', vp, '#bonusStage .bonusField button');
    const n = await page.locator('#bonusStage .bonusTarget').count();
    for (let i = 0; i < n; i++) {
      const live = page.locator('#bonusStage .bonusTarget:not([disabled])');
      if ((await live.count()) === 0) break; // every target already hit or the stage ended; no error is swallowed
      await live.first().click({ force: true, timeout: 2000 });
    }
    await expect(page.locator('#bonusResult')).toBeVisible({ timeout: 30_000 });
    await check(page, 'bonusresult', vp, '#bonusResult a, #bonusResult button');
    expect(errors).toEqual([]);
  });
}
