import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { frames, waitForArena } from './support/wait';

// Temporary picture spec (rooted-boxes-tell-the-truth-1228): a Treenoc rope catches Pax; removed after the run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
type Slot = { kind: string; note: string; disabled: boolean };

const notes = async (page: Page): Promise<string[]> =>
  (await page.evaluate<Slot[]>('window.__TTE__.arena.actionSlots()')).filter((s) => s.kind === 'dash' || s.kind === 'charge').map((s) => `${s.note}|${String(s.disabled)}`).sort();
const chips = async (page: Page): Promise<string[]> =>
  (await page.evaluate<{ text: string; x: number }[]>('window.__TTE__.arena.hudTextSizes()')).filter((t) => t.text.includes('ASSIST')).sort((a, b) => a.x - b.x).map((t) => t.text);
async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
}

/** Steps one tick at a time (foe walks in and throws with `primary`, the player idles) until the Dash box reads `want`. */
const until = (want: string): string => `(async () => {
  const a = window.__TTE__.arena;
  for (let i = 0; i < 900; i++) {
    if (a.actionSlots().some((s) => s.kind === 'dash' && s.note === ${JSON.stringify(want)})) return i;
    const me = a.characters().find((c) => c.team === 0), foe = a.characters().find((c) => c.team === 1);
    const gx = me.x - foe.x, gy = me.y - foe.y;
    const walk = (gx < -150 ? 4 : gx > 150 ? 8 : 0) | (gy < -10 ? 1 : gy > 10 ? 2 : 0);
    a.step(1, [0, walk | (i % 2 === 0 ? 16 : 0)]);
    // The boxes are redrawn on a rendered frame, not by a step.
    await new Promise((r) => requestAnimationFrame(() => r()));
  }
  return -1;
})()`;

test('a roped hero: the Dash and Charge boxes say why', async ({ page }) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(`(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('pax');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('treenoc');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(1, [0, 0])');
  await frames(page);
  console.log('intro', await chips(page), await notes(page));
  await page.evaluate('window.__TTE__.arena.step(110, [0, 0])');
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);

  expect(await page.evaluate<number>(until("Can't dash: stunned"))).toBeGreaterThanOrEqual(0);
  await frames(page);
  console.log('stunned', await chips(page), await notes(page));
  await shot(page, 'roped-stunned');
  expect(await page.evaluate<number>(until("Can't dash: rooted"))).toBeGreaterThanOrEqual(0);
  await frames(page);
  console.log('rooted', await chips(page), await notes(page));
  expect(await notes(page)).toEqual(["Can't charge: rooted|true", "Can't dash: rooted|true"]);
  await shot(page, 'roped-rooted');
  await page.setViewportSize({ width: 1024, height: 720 });
  await frames(page);
  await shot(page, 'roped-rooted-1024');
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
