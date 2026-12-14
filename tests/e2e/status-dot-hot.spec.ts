import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Over-time and hidden status overlays (ideas/done/cc-animations-dot-hot-overlays.md): burning, venom, mending, wound, thorns,
// and the stronger guard shell get a burst and a loop. SHOT_DIR=<dir> saves screenshots.

interface FxProbe {
  readonly loops: readonly { id: number; status: number }[];
  readonly bursts: readonly { id: number; status: number; age: number }[];
}
const SHOT_DIR = process.env['SHOT_DIR'];
const STATUSES = [8, 15, 16, 17, 18, 19, 20];
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
// The hero may also stand on fire terrain, which adds its own Burning (18) entry beside the granted one: compare the distinct ids.
const ids = (xs: readonly { status: number }[] | undefined): number[] | undefined => (xs ? [...new Set(xs.map((x) => x.status))].sort((a, b) => a - b) : undefined);
const probe = (page: Page): Promise<FxProbe | undefined> => page.evaluate<FxProbe | undefined>(`window.__TTE__.arena.statusFx()`);

async function start(page: Page): Promise<number> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('rokcore');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const id = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 900, 360, 4); return m.id; })()`);
  await frames(page);
  return id;
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/${name}.png` });
}

for (const reduced of [false, true]) {
  test(`dot, hot, wound, thorns and guard overlays burst and loop (${reduced ? 'reduced motion' : 'full motion'})`, async ({ page }) => {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = collectErrors(page);
    const id = await start(page);
    for (const status of STATUSES) await page.evaluate(`window.__TTE__.arena.grantStatus(${String(id)}, ${String(status)}, 200)`);
    await page.evaluate(`window.__TTE__.arena.step(4)`);
    await frames(page);
    expect(ids((await probe(page))?.bursts)).toEqual(STATUSES);
    await page.evaluate(`window.__TTE__.arena.step(40)`);
    await frames(page);
    expect(ids((await probe(page))?.loops)).toEqual(STATUSES);
    await shot(page, reduced ? 'loops-reduced' : 'loops');
    expect(errors).toEqual([]);
  });
}
