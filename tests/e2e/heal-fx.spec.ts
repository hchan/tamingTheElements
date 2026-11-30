import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Heal presentation (ideas/brainstorm/archon-freeze-heal-remove.md, slice A): a Fire Heal cast on a hurt hero shows the green
// rising pulse with motes (a static ring only with reduced motion). SHOT_DIR=<dir> also saves a screenshot (headless).

interface HealProbe { readonly heals: number; readonly healMotes: number }
const PRIMARY = 16;
const SHOT_DIR = process.env['SHOT_DIR'];
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const probe = (page: Page): Promise<HealProbe | undefined> => page.evaluate<HealProbe | undefined>(`window.__TTE__.arena.defence()`);

async function healed(page: Page, name: string): Promise<HealProbe | undefined> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 700, 360, 0); a.place(f.id, 1500, 360, 4); a.setHp(m.id, 40); })()`);
  await frames(page);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
  await page.evaluate(`window.__TTE__.arena.step(3)`);
  await frames(page);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/${name}.png` });
  }
  return probe(page);
}

test('fire heal on a hurt hero: a pulse with motes', async ({ page }) => {
  const errors = collectErrors(page);
  const d = await healed(page, 'heal-fx');
  expect(d?.heals).toBeGreaterThanOrEqual(1);
  expect(d?.healMotes).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the pulse is a static ring with no motes', async ({ page }) => {
    const d = await healed(page, 'heal-fx-reduced');
    expect(d?.heals).toBeGreaterThanOrEqual(1);
    expect(d?.healMotes).toBe(0);
  });
});
