import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture spec (idea tidal-wave-visible-1227): long gate, visual, removed before the final commit.
const SUPER = 1 << 13;
const DIR = '.scratch/shots';

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(`(async () => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, c0 = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(c0)}, 0])`);
const foeHp = (page: Page): Promise<number> => run<number>(page, 'return a.characters().find((c) => c.team === 1).hp;');

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  console.log(`STATE ${name} hp ${String(await foeHp(page))}`);
}

// per cast [name, caster x, caster y, foe x, foe y]. The cast auto-faces the foe, so the foe stands on the side the cast is meant to go.
const CASTS: ReadonlyArray<readonly [string, number, number, number, number]> = [
  ['right', 700, 380, 1060, 380], ['left', 1180, 380, 820, 380], ['up', 860, 520, 860, 220], ['down', 860, 220, 860, 520],
];

async function cast(page: Page, [, x, y, fx, fy]: (typeof CASTS)[number]): Promise<void> {
  await run(page, `const [me, foe] = a.characters(); a.setHp(foe.id, 400); a.place(me.id, ${String(x)}, ${String(y)}, 0); a.place(foe.id, ${String(fx)}, ${String(fy)}, 4); a.setMeter(0, 1000);`);
  await step(page, 1, SUPER);
}

async function casts(page: Page, info: TestInfo, variant: string): Promise<void> {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7&p1=curomo&foe=pax');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 91);
  // Warm-up cast: the cut-in picture and the wall's art load on first use.
  await cast(page, CASTS[0] as (typeof CASTS)[number]);
  await frames(page);
  await page.waitForLoadState('networkidle');
  await frames(page);
  await step(page, 300);
  for (const c of CASTS) {
    const name = `tide-${variant}-${c[0]}`;
    await cast(page, c);
    await step(page, 16 + 1);
    await shot(page, info, `${name}-1early`);
    await step(page, 3);
    await shot(page, info, `${name}-2mid`);
    const before = await foeHp(page);
    for (let t = 0; t < 40 && (await foeHp(page)) === before; t++) await step(page, 1);
    await shot(page, info, `${name}-3hit`);
    await step(page, 14);
    await shot(page, info, `${name}-4after`);
    await step(page, 9);
    await shot(page, info, `${name}-5late`);
    await step(page, 300);
  }
  expect.soft(errors).toEqual([]);
}

test.use({ viewport: { width: 1280, height: 720 } });

test('tidal wave, normal', async ({ page }, info) => {
  await casts(page, info, 'plain');
});

test.describe('reduced motion and high contrast', () => {
  test.use({ reducedMotion: 'reduce', contrast: 'more' });
  test('tidal wave, high contrast', async ({ page }, info) => {
    await casts(page, info, 'hc');
  });
});
