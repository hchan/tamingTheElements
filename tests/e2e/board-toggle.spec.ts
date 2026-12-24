import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { waitFor } from './support/wait';

// Long gate (visual, needs the Phaser chunk; ideas/done/board-run-browser-check.md): with no URL flag a player ticks Board on
// Versus (which switches off the choices a board run ignores), starts, lands on the Board scene, sees a contest's result card carry the same health as the caption, and Escape
// returns to the menu. Seed 7 (computed offline from src/core/board): the hook's contest is Lavax onto Durrok at (0,8); the
// defender wins with 82 board health and the computer then moves without a fight.
// Shots go to .scratch/shots/board-go-live/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots/board-go-live';
const raf2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

test.use({ viewport: { width: 1280, height: 720 } });

/** A direction counts only while the key is held across a frame. */
async function hold(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await page.evaluate(raf2);
  await page.keyboard.up(key);
  await page.evaluate(raf2);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const body = await page.screenshot({ path: `${DIR}/${name}.png` });
  await test.info().attach(name, { body, contentType: 'image/png' });
}

test('Versus with Board ticked opens the Board scene, the result card shows board health, and Escape returns to the menu', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?manual=1&seed=7#arcade');

  const toggle = page.locator('#boardToggle');
  await expect(toggle).toBeInViewport({ ratio: 1 });
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('#boardToggleSub')).toBeInViewport({ ratio: 1 });
  await shot(page, 'versus-unticked');
  await toggle.check();
  // The choices a board run ignores are off and dimmed; the description says what happens and still sits on one line.
  await expect(page.getByRole('radio', { name: 'Two players, same screen' })).toBeDisabled();
  await expect(page.getByRole('radio', { name: '2v2 tag team' })).toBeDisabled();
  await expect(page.locator('#arcadeRandom')).toBeDisabled();
  await expect(page.locator('.vsStage .heroGrid')).toHaveAttribute('inert', '');
  await expect(page.locator('#boardToggleSub')).toHaveText('Random heroes; you face the computer');
  expect((await page.locator('#boardToggleSub').boundingBox())?.height, 'one line').toBeLessThan(30);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  await expect(page.locator('.vsHints')).toBeHidden();
  await expect(page.locator('#arcadeStart')).toHaveText('Start');
  await shot(page, 'versus-ticked');
  await page.locator('#arcadeStart').click();

  await page.locator('#game canvas').waitFor();
  await waitFor(page, 'Board scene is up', `!!(window.__TTE__ && window.__TTE__.board)`);
  await page.evaluate(`window.__TTE__.settled()`);
  await shot(page, 'board-from-versus');

  expect(await page.evaluate<boolean>('window.__TTE__.board.contest(false)'), 'a contest ran').toBe(true);
  await shot(page, 'board-result-card');
  await page.evaluate('window.__cardAt = performance.now()');
  await waitFor(page, 'the result card has been up 450 ms', 'performance.now() - window.__cardAt >= 450');
  await hold(page, 'Space');
  await waitFor(page, 'the card is gone', 'window.__TTE__.board.cardShown() === false');

  // The computer answers, then the cursor walks to the winner: left and down clamp at (0,8).
  const live = page.locator('#liveRegion');
  await expect(live, 'the computer moved after the card').toContainText(' moves to', { timeout: 8000 });
  for (let i = 0; i < 8; i++) await hold(page, 'ArrowLeft');
  for (let i = 0; i < 8; i++) await hold(page, 'ArrowDown');
  await expect(live, 'the winner keeps the health the card showed').toContainText('Durrok, 82 health.', { timeout: 8000 });
  await shot(page, 'board-panel-health');

  await page.keyboard.press('Escape');
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('#game canvas')).toHaveCount(0);
  expect(await page.evaluate<string>(`window.location.hash`)).toBe('#main');
  expect(errors).toEqual([]);
});
