import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Per-hero drill (#tutorial?hero=<slug>, opened by "Practise" on the hero panel): real keys against the idle drill foe.
const PAST_BANNER = 'window.__TTE__.arena.step(160)';
const BANNED = /classic|arcade|ruleset|capture/i;

async function open(page: Page, hero: string): Promise<void> {
  await page.goto(`${START}#tutorial?hero=${hero}`);
  await waitForArena(page);
  await page.evaluate(PAST_BANNER);
}

test('curomo drill: the Snag box (slot 2) only completes on a Snag hit, not on the attack box', async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page, 'curomo');
  const title = page.locator('#tutorialTitle');
  const card = page.locator('#tutorialCard');
  await expect(title).toContainText('Drill 1');
  expect(await card.innerText()).not.toMatch(BANNED);
  await expect(page.locator('#tutorialRing')).toBeVisible();
  // The idle foe starts far away: stand in range, facing it. Each press is a real key into the live sim.
  const press = async (key: string, wait: number): Promise<void> => {
    await page.evaluate('window.__TTE__.arena.place(0, 1200, 380, 0)');
    await page.keyboard.down(key);
    await page.evaluate('window.__TTE__.arena.stepLive(10)');
    await page.keyboard.up(key);
    await page.evaluate(`window.__TTE__.arena.stepLive(${String(wait)})`);
  };
  // Box 2 is Snag (slot 2): a hit by the other box (slot 1) must not complete the drill-1 step twice, and the Snag hit must not complete box 1.
  await press('Digit2', 80);
  await expect(title).toContainText('Drill 1');
  await press('Digit1', 80);
  await expect(title).toContainText('Drill 2: Snag');
  await expect(card).toContainText('Try:');
  await info.attach('practise-curomo-drill2', { body: await page.screenshot(), contentType: 'image/png' });
  await press('Digit1', 80);
  await expect(title).toContainText('Drill 2: Snag');
  // Snag is on its 400-tick cooldown from the first throw: wait it out, then the Snag hit completes box 2 and moves on to Super.
  await page.evaluate('window.__TTE__.arena.stepLive(400)');
  await press('Digit2', 80);
  await expect(title).toContainText('Drill 3: Super');
  expect(errors).toEqual([]);
});

test('hero panel: Details then Practise opens the drill for that hero', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.locator('.heroTile', { hasText: 'Curomo' }).click();
  const details = page.locator('details.heroDetails').first();
  await details.locator('summary.heroDetailsTitle').click();
  await expect(details).toHaveAttribute('open', '');
  // Practise sits inside the nested "Learn this hero" disclosure.
  await details.locator('summary.heroLessonTitle').click();
  await details.locator('.heroPractise').click();
  await expect(page).toHaveURL(/#tutorial\?hero=curomo$/);
  await waitForArena(page);
  await page.evaluate(PAST_BANNER);
  await expect(page.locator('#tutorialTitle')).toContainText('Drill 1');
  expect(errors).toEqual([]);
});

test('curomo drill: one Snag hit completes only the Snag step (exactly one step advances, Super stays pending)', async ({ page }) => {
  await open(page, 'curomo');
  const title = page.locator('#tutorialTitle');
  const hit = async (key: string): Promise<void> => {
    await page.evaluate('window.__TTE__.arena.place(0, 1200, 380, 0)');
    await page.keyboard.down(key);
    await page.evaluate('window.__TTE__.arena.stepLive(10)');
    await page.keyboard.up(key);
    await page.evaluate('window.__TTE__.arena.stepLive(80)');
  };
  await hit('Digit1');
  await expect(title).toContainText('Drill 2: Snag');
  await hit('Digit2');
  await expect(title).toHaveText(/^Drill 3: Super/);
  await expect(title).not.toContainText('Drill 4');
});

test('an unknown hero slug falls back to the plain lessons', async ({ page }) => {
  await open(page, 'nobody');
  await expect(page.locator('#tutorialTitle')).toContainText('Lesson 1');
});
