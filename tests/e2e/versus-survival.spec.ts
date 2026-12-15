import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Survival on the Versus screen: the Survival button on the pick screen, one match won, the next lost, then the share line
// ("Survival: 1 win") in #dailyResultRow. Shots go to SHOT_DIR (router-fetched) or the test output. Page-side code is passed as strings.
const SUPER = 1 << 13;
const INTRO = 71;
const KO_TO_ROUND_END = 30 + 120 + 60;

/** One round: `win` KOs the foe, `lose` KOs the player (forced super, as match-end.spec does). */
async function koRound(page: Page, side: 'win' | 'lose'): Promise<void> {
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  const win = side === 'win';
  const [victim, team, inputs] = win ? [foe, 0, `[${String(SUPER)}, 0]`] : [me, 1, `[0, ${String(SUPER)}]`];
  const places = win ? ['300, 360, 0', '900, 360, 4'] : ['900, 360, 4', '300, 360, 0'];
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(${String(INTRO)}); a.place(${String(me.id)}, ${String(places[0])}); a.place(${String(foe.id)}, ${String(places[1])}); a.setMeter(${String(team)}, 1000); a.setHp(${String(victim.id)}, ${win ? '1' : '0'}); a.step(1, ${inputs}); a.step(${String(90 + KO_TO_ROUND_END)}); })()`);
}

test('Survival: the pick screen button, then the share line after a lost round', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${START}&ff=arcade#arcade`);
  const button = page.locator('#arcadeSurvival');
  await expect(button).toBeVisible();
  await expect(button).toHaveText('Survival');
  const dir = process.env['SHOT_DIR'];
  const path = (n: string): string => (dir ? `${dir}/${n}.png` : info.outputPath(`${n}.png`));
  await page.screenshot({ path: path('survival-pick') });
  await button.click();
  await waitForArena(page);
  // Round 1 of the run: win the match (two round wins); the next foe starts on its own.
  await koRound(page, 'win');
  await koRound(page, 'win');
  await waitFor(page, 'teardown settled', 'window.__TTE__.settled()');
  await waitForArena(page);
  await waitFor(page, 'the next foe is in the arena', `!!window.__TTE__.arena && window.__TTE__.arena.viewsReady() && window.__TTE__.arena.characters().some((c) => c.team === 1 && c.hp === c.maxHp)`);
  // Round 2: lose the match (two round losses), which ends the run.
  await koRound(page, 'lose');
  await koRound(page, 'lose');
  const row = page.locator('#dailyResultRow');
  await expect(row).toBeVisible();
  await expect(row.locator('.dailyResultLine')).toHaveText('Survival: 1 win');
  await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
  // The share line and Copy result sit fully inside the 1280x720 viewport.
  for (const target of [row.locator('.dailyResultLine'), row.getByRole('button', { name: 'Copy result' })]) {
    const box = await target.boundingBox();
    expect(box, 'share row element has a box').not.toBeNull();
    expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(720);
  }
  // The share row sits above the action buttons (order, so the check also fails when the viewport happens to be tall enough).
  const rowBox = await row.boundingBox();
  const firstActionBox = await page.locator('#arcadeResults .matchEndActions').first().boundingBox();
  expect(rowBox && firstActionBox, 'share row and action buttons have boxes').toBeTruthy();
  expect((rowBox?.y ?? 0) + (rowBox?.height ?? 0), 'share row bottom is above the action buttons').toBeLessThanOrEqual((firstActionBox?.y ?? 0) + 1);
  // Every action button (Rematch, Change fighters, Download replay, Copy result) sits fully inside the viewport.
  const buttons = page.locator('#arcadeResults button:visible');
  const n = await buttons.count();
  expect(n, 'results action buttons present').toBeGreaterThanOrEqual(3);
  for (let i = 0; i < n; i++) {
    const box = await buttons.nth(i).boundingBox();
    const label = await buttons.nth(i).innerText();
    expect(box, `${label} has a box`).not.toBeNull();
    expect(box?.y ?? -1, `${label} top`).toBeGreaterThanOrEqual(0);
    expect((box?.y ?? 0) + (box?.height ?? 0), `${label} bottom inside 720`).toBeLessThanOrEqual(720);
  }
  await page.screenshot({ path: path('survival-share-line') });
  expect(await page.locator('body').innerText(), 'no join-in prompt on the Survival results').not.toContain('Press to join in');
  const text = await page.locator('body').innerText();
  for (const word of ['Classic', 'Arcade', 'ruleset', 'Capture']) expect(text, word).not.toContain(word);
  expect(errors).toEqual([]);
});
