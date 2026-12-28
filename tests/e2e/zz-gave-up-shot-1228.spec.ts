import { expect, test } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary: one picture of the result screen after a real give-up (computer-gave-up-note-1228). Removed once taken.
// Round 1 is a forced super KO; round 2 holds the foe at 1 HP and the player at full until the computer gives up by itself.
const SUPER = 1 << 13;
const INTRO = 71;

test('picture: the computer gave up', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  const full = await page.evaluate<number>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(me.id)}).hp`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, 300, 360, 0); a.place(${String(foe.id)}, 900, 360, 4); a.setMeter(0, 1000); a.setHp(${String(foe.id)}, 1); a.step(1, [${String(SUPER)}, 0]); a.step(300); })()`);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const results = page.locator('#arcadeResults');
  // 50 ticks a frame, so the concede watch (read once a frame) sees the fight stay hopeless for over 6 s of sim time.
  for (let i = 0; i < 40 && (await results.count()) === 0; i++) {
    await page.evaluate(`new Promise((done) => { const a = window.__TTE__ && window.__TTE__.arena; if (a) { a.setHp(${String(me.id)}, ${String(full)}); a.setHp(${String(foe.id)}, 1); a.step(50); } requestAnimationFrame(() => requestAnimationFrame(() => done(true))); })`);
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Victory!' })).toBeVisible();
  await expect(results.locator('.gaveUpNote')).toHaveText('The computer gave up.');
  await page.waitForLoadState('networkidle');
  const dir = process.env['SHOT_DIR'];
  if (dir) await page.screenshot({ path: `${dir}/computer-gave-up-1228.png` });
  expect(errors).toEqual([]);
});
