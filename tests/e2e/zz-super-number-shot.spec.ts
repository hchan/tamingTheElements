import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture spec (idea super-hits-readable-1227): long gate, visual, removed before the final commit.
const SUPER = 1 << 13;
const DIR = '.scratch/shots/shr';

interface Nums { superNumbers: number; pops: number; held: number; superNumberTexts: string[] }

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(`(async () => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, c0 = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(c0)}, 0])`);
const foeHp = (page: Page): Promise<number> => run<number>(page, 'return a.characters().find((c) => c.team === 1).hp;');
const nums = (page: Page): Promise<Nums | undefined> => run<Nums | undefined>(page, 'return await a.shockFx();');

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
}

async function cast(page: Page): Promise<void> {
  await run(page, `const [me, foe] = a.characters(); a.setHp(foe.id, 400); a.place(me.id, 520, 360, 0); a.place(foe.id, 680, 360, 4); a.setMeter(0, 1000);`);
  await step(page, 1, SUPER);
}

/** Numbers age on drawn frames only, so clear the warm-up cast's ones until the layer is empty. */
async function drain(page: Page): Promise<void> {
  await expect.poll(async () => {
    await run(page, 'a.shockSeek(5000);');
    await frames(page);
    const n = await nums(page);
    return n === undefined ? 0 : n.superNumbers + n.pops + n.held;
  }).toBe(0);
}

/** A fresh page per picture: cast, step to the first hit and three ticks on (400 ms into the close-up), picture the popped number. */
async function hero(page: Page, info: TestInfo, slug: string, variant: string, old: boolean): Promise<void> {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const foe = slug === 'pax' ? 'lavax' : 'pax';
  await page.addInitScript(`window.__tteOldDepth = ${String(old)}`);
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${slug}&foe=${foe}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 91);
  // Warm-up cast: the cut-in picture and the Super's art load on first use.
  await cast(page);
  await frames(page);
  await page.waitForLoadState('networkidle');
  await frames(page);
  await step(page, 400);
  await drain(page);
  const name = `${slug}-${variant}-${old ? 'before' : 'after'}`;
  await cast(page);
  const before = await foeHp(page);
  let ticks = 0;
  for (; ticks < 60 && (await foeHp(page)) === before; ticks++) await step(page, 1);
  await step(page, 3);
  await frames(page);
  await run(page, 'a.shockSeek(150);');
  await shot(page, info, name);
  const n = await nums(page);
  console.log(`STATE ${name} hit after ${String(ticks)} ticks, hp ${String(before)} to ${String(await foeHp(page))}, numbers ${JSON.stringify(n)}`);
  expect.soft(n?.superNumbers).toBeGreaterThan(0);
  expect.soft(errors).toEqual([]);
}

test.use({ viewport: { width: 1280, height: 720 } });

for (const slug of ['curomo', 'abyssor', 'lavax', 'wispera', 'pax', 'zephra']) {
  for (const old of [true, false]) {
    test(`super number, ${slug}, ${old ? 'before' : 'after'}`, async ({ page }, info) => {
      await hero(page, info, slug, 'plain', old);
    });
  }
}

test.describe('high contrast', () => {
  test.use({ contrast: 'more' });
  test('super number, high contrast', async ({ page }, info) => {
    await hero(page, info, 'brazgor', 'hc', false);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('super number, reduced motion', async ({ page }, info) => {
    await hero(page, info, 'ishimi', 'rm', false);
  });
});
