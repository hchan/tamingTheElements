import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// THROWAWAY (owed-fight-pictures-1227): takes the two owed pictures and prints the text boxes. Not part of the suite.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
type Box = { text: string; x: number; y: number; w: number; h: number };

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
}

async function boxes(page: Page, name: string): Promise<void> {
  const hud = await page.evaluate<Box[]>('window.__TTE__.arena.hudTextSizes()');
  const arena = await page.evaluate<Box[]>('window.__TTE__.arena.arenaTexts()');
  const bar = await page.evaluate('window.__TTE__.arena.actionBarScreen()');
  const canvas = await page.locator('#game canvas').boundingBox();
  const brief = (b: Box[]): string => b.filter((t) => t.text !== '').map((t) => `${JSON.stringify(t.text)} ${[t.x, t.y, t.w, t.h].map(Math.round).join(',')}`).join(' | ');
  console.log(`BOXES ${name} canvas=${JSON.stringify(canvas)}\nHUD ${brief(hud)}\nARENA ${brief(arena)}\nBAR ${JSON.stringify(bar)}`);
}

async function fight(page: Page, url: string, race: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await page.getByLabel('Your race').selectOption(race);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate('window.__TTE__.arena.step(101)');
  await frames(page);
}

for (const race of ['fiara', 'curomo']) {
  test(`one-player round card with SUPERS line (${race})`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await fight(page, '/?manual=1&seed=7&ff=arcade#arcade', race);
    const found = await page.evaluate<string>(`(async () => {
      const a = window.__TTE__.arena;
      const me = a.characters().find((c) => c.team === 0);
      const foe = a.characters().find((c) => c.team === 1);
      a.place(me.id, 500, 360, 0);
      a.place(foe.id, 640, 360, 4);
      a.setHp(foe.id, 20);
      a.setMeter(0, 1000);
      for (let i = 0; i < 400; i++) {
        a.step(2, [i < 25 ? ${String(1 << 13)} : 0, 0]);
        const r = await a.rounds();
        if (r && r.result.visible) return JSON.stringify({ i, lines: r.result.lines });
      }
      return 'none';
    })()`);
    console.log(`CARD ${race} ${found}`);
    await page.evaluate('window.__TTE__.arena.step(14)');
    await shot(page, `card-${race}`);
    await boxes(page, `card-${race}`);
    expect(found).toContain('SUPERS 1');
    expect(errors).toEqual([]);
  });
}

async function press(page: Page, code: string): Promise<string> {
  await page.keyboard.down(code);
  await page.evaluate('window.__TTE__.arena.stepLive(2)');
  await page.keyboard.up(code);
  await page.evaluate('window.__TTE__.arena.stepLive(1)');
  await frames(page);
  return page.evaluate<string>('window.__TTE__.arena.swapNotice()');
}

test('refused Freeze press (water hero, 1 orb)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await fight(page, '/?manual=1&seed=7&ff=arcade#arcade', 'curomo');
  console.log(`NOTICE curomo ${await press(page, 'KeyV')}`);
  await shot(page, 'refused-freeze');
  await boxes(page, 'refused-freeze');
  expect(errors).toEqual([]);
});

test('refused Cleanse press (fire hero after Ember, 0 orbs)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await fight(page, '/?manual=1&seed=7&ff=arcade#arcade', 'fiara');
  await press(page, 'KeyV');
  await page.evaluate('window.__TTE__.arena.step(20)');
  console.log(`NOTICE fiara ${await press(page, 'Equal')}`);
  await shot(page, 'refused-cleanse');
  await boxes(page, 'refused-cleanse');
  expect(errors).toEqual([]);
});
