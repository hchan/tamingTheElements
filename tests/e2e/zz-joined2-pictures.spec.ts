import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Temporary: pictures for the second joined branch, removed after one run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const shot = async (page: Page, name: string): Promise<void> => {
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}.png` });
};
interface Who { id: number; team: number }
const run = (page: Page, code: string): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; ${code} })()`);
const camera = (page: Page): Promise<unknown> => page.evaluate(`window.__TTE__.arena.camera()`);

async function fight(page: Page, foe: string): Promise<{ me: number; foe: number }> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByRole('radio', { name: /^✓?Water$/ }).click();
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await run(page, 'a.step(140, [0, 0]);');
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  const all: Who[] = await page.evaluate('window.__TTE__.arena.characters()');
  return { me: all.find((c) => c.team === 0)?.id ?? 0, foe: all.find((c) => c.team === 1)?.id ?? 0 };
}

test.describe('camera with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('a bubble pops when hit', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = collectErrors(page);
    const { me, foe } = await fight(page, 'curomo');
    const words = (): Promise<string> => page.evaluate(`window.__TTE__.arena.hudTextSizes().map((t) => t.text).join('|')`);
    let got = false;
    for (let y = 250; y <= 500 && !got; y += 80) {
      for (let x = 340; x <= 1500 && !got; x += 60) {
        await run(page, `a.place(${String(foe)}, ${String(x < 900 ? 1700 : 60)}, 300, 0); a.place(${String(me)}, ${String(x)}, ${String(y)}, 0); a.step(1, [0, 0]);`);
        await framesN(page, 2);
        got = (await words()).includes('BUBBLE');
      }
    }
    expect(got, 'a Bubble was picked up').toBe(true);
    await framesN(page, 10);
    await shot(page, 'bubble-0-on');
    let popped = false;
    for (let i = 0; i < 40 && !popped; i++) {
      await run(page, `a.place(${String(me)}, 800, 400, 2); a.place(${String(foe)}, 950, 400, 6); a.step(3, [0, ${String(i % 4 === 0 ? 1 << 4 : 0)}]);`);
      await framesN(page, 1);
      popped = !(await words()).includes('BUBBLE');
    }
    await shot(page, 'bubble-1-popped');
    await framesN(page, 4);
    await shot(page, 'bubble-2-after');
    expect(popped, 'the hit popped it').toBe(true);
    expect(errors).toEqual([]);
  });

  test('the knockout zoom keeps the winner in view, and shaking stops at the wall', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    const { me, foe } = await fight(page, 'rokcore');
    await run(page, `a.place(${String(me)}, 0, 400, 2); a.place(${String(foe)}, 120, 400, 6); a.step(1, [0, 0]);`);
    await framesN(page, 40);
    await run(page, 'a.step(3, [1 << 4, 0]);');
    for (let i = 0; i < 6; i++) {
      await run(page, 'a.step(1, [0, 0]);');
      await framesN(page, 1);
      await shot(page, `shake-wall-${String(i)}`);
    }
    await run(page, `a.place(${String(me)}, 0, 400, 2); a.place(${String(foe)}, 1800, 400, 6); a.step(1, [0, 0]);`);
    await framesN(page, 60);
    await shot(page, 'ko-0-before');
    await run(page, `a.setHp(${String(foe)}, 0); a.step(1, [0, 0]);`);
    const seen: unknown[] = [];
    for (let i = 1; i <= 6; i++) {
      await framesN(page, 3);
      seen.push(await camera(page));
      await shot(page, `ko-${String(i)}`);
    }
    await test.info().attach('ko-camera', { body: JSON.stringify(seen), contentType: 'application/json' });
    for (let i = 0; i < 80; i++) {
      await run(page, 'a.step(10, [0, 0]);');
      const r = await page.evaluate<{ main?: string } | undefined>('window.__TTE__.arena.rounds()');
      if (r?.main === 'ROUND 2') break;
    }
    await framesN(page, 1);
    await shot(page, 'round2-first-frame');
    expect(errors).toEqual([]);
  });
});

test.describe('camera with Reduce motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('heroes at both walls stay on screen', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    const { me, foe } = await fight(page, 'rokcore');
    for (const [name, x1, x2] of [['close', 760, 1000], ['walls', 0, 1800]] as const) {
      await run(page, `a.place(${String(me)}, ${String(x1)}, 400, 2); a.place(${String(foe)}, ${String(x2)}, 400, 6); a.step(1, [0, 0]);`);
      await framesN(page, 6);
      await shot(page, `reduced-${name}`);
    }
    await page.setViewportSize({ width: 900, height: 720 });
    await framesN(page, 6);
    await shot(page, 'reduced-walls-narrow');
    expect(errors).toEqual([]);
  });
});
