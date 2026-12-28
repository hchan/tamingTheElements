import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY pictures (idea assist-banner-over-stun-1228): removed in a later commit.
// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots/assist';
const SUPER = 1 << 13;
const ASSIST = 1 << 17;

interface Box { text: string; x: number; y: number; w: number; h: number }

const arena = <T>(page: Page, js: string): Promise<T> => page.evaluate<T>(`(() => { const a = window.__TTE__.arena; ${js} })()`);
const step = (page: Page, n: number, cmds = '[0, 0]'): Promise<unknown> => arena(page, `a.step(${String(n)}, ${cmds});`);
const texts = (page: Page): Promise<Box[]> => arena<Box[]>(page, 'return a.arenaTexts();');

async function shot(page: Page, name: string, largest: boolean): Promise<void> {
  if (largest) {
    await page.goto('/#settings');
    await page.getByLabel('Largest', { exact: false }).first().check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await waitFor(page, 'settings saved', `window.location.hash === '#main'`);
  }
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('rokcore');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 200);
  await frames(page);
  let found: Box[] | undefined;
  for (let attempt = 0; attempt < 4 && !found; attempt++) {
    await arena(page, `a.setMeter(1, 1000); const cs = a.characters(); const me = cs.find((c) => c.team === 0); const foe = cs.find((c) => c.team === 1);
      for (const c of cs) a.setHp(c.id, c.maxHp); a.place(me.id, 620, me.y, 0); a.place(foe.id, 700, me.y, 4);`);
    await step(page, 1, `[0, ${String(ASSIST)}]`);
    await step(page, 2);
    await step(page, 1, `[0, ${String(SUPER)}]`);
    for (let i = 0; i < 120 && !found; i++) {
      await step(page, 1);
      await frames(page);
      const now = await texts(page);
      if (now.some((t) => t.text.startsWith('Stunned')) && now.some((t) => t.text === 'ASSIST')) {
        await frames(page);
        found = await texts(page);
      }
    }
  }
  const pick = (found ?? await texts(page))
    .filter((t) => t.text !== '' && t.y > 440)
    .map((t) => ({ text: t.text.slice(0, 50), x: Math.round(t.x), y: Math.round(t.y), w: Math.round(t.w), h: Math.round(t.h) }));
  console.log(`BOXES ${name} both=${String(!!found)} ${JSON.stringify(pick)}`);
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120_000 });
}

for (const [width, height, largest] of [[1280, 720, false], [900, 700, false], [800, 1000, false], [1920, 1080, true]] as const) {
  const name = `${String(width)}x${String(height)}${largest ? '-largest' : ''}`;
  test(`assist-stun-tmp: ${name}`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await shot(page, name, largest);
    expect(errors).toEqual([]);
  });
}
