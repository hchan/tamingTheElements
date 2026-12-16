import { expect, test, type Page } from '@playwright/test';
import { collectErrors, goToHash } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// The "Show damage numbers" setting (device-local, applies at once): off hides the floating numbers in battle, on draws them.
// Shots go to $SHOT_DIR when set (headless only).
const shotDir = process.env['SHOT_DIR'];
const PRIMARY = 16;
const CHARGE = 1 << 15;
const SECONDARY = 32;
const INTRO = 91;

test.use({ viewport: { width: 1280, height: 720 } });
test.setTimeout(180_000);

async function setNumbers(page: Page, on: boolean): Promise<void> {
  await page.goto('/');
  await goToHash(page, '#settings');
  const box = page.getByLabel('Show damage numbers');
  await box.waitFor();
  await box.setChecked(on);
  await expect(box).toHaveCount(1);
}

/** Fights in the arcade arena until the HUD model holds a damage number; returns the drawn number boxes. */
async function fightAndProbe(page: Page, name: string): Promise<number> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate(`(() => {
    const a = window.__TTE__.arena;
    a.step(${String(INTRO)});
    const [me, foe] = a.characters();
    a.place(me.id, 700, 380, 0);
    a.place(foe.id, 780, 380, 4);
  })()`);
  const hpOfFoe = (): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.characters()[1].hp`);
  const h0 = await hpOfFoe();
  // Charge first (its arrival hit connects), then keep attacking with the foe pinned; the Arena feeds the HUD model per rendered frame.
  for (let i = 0; i < 20 && (await hpOfFoe()) === h0; i++) await page.evaluate(`window.__TTE__.arena.step(1, [${String(CHARGE)}, 0])`);
  const cycle = [PRIMARY | SECONDARY, PRIMARY | (1 << 10), PRIMARY | (1 << 6)];
  let live = 0;
  for (let t = 0; t < 240 && live === 0; t++) {
    await page.evaluate(`window.__TTE__.arena.place(window.__TTE__.arena.characters()[1].id, 780, 380, 4)`);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(cycle[t % cycle.length])}, 0])`);
    await frames(page);
    live = await page.evaluate<number>(`window.__TTE__.arena.fx().numbers.length`);
  }
  expect(live, 'the fight produced a damage number in the HUD model').toBeGreaterThan(0);
  await frames(page);
  const drawn = await page.evaluate<number>(`window.__TTE__.arena.fx().numberBoxes.length`);
  if (shotDir) await page.screenshot({ path: `${shotDir}/damage-numbers-${name}.png` });
  return drawn;
}

test('Show damage numbers off hides the floating numbers, on draws them', async ({ page }) => {
  const errors = collectErrors(page);
  await setNumbers(page, false);
  expect(await fightAndProbe(page, 'off'), 'numbers drawn while the setting is off').toBe(0);
  await setNumbers(page, true);
  expect(await fightAndProbe(page, 'on'), 'numbers drawn while the setting is on').toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
