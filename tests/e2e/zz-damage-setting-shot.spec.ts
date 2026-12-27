import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture spec (idea damage-number-setting-hides-all-1227), removed before the final commit.
const SUPER = 1 << 13;
const CHARGE = 1 << 15;
const DIR = '.scratch/shots/dns';

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(`(async () => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, c0 = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(c0)}, 0])`);
const foeHp = (page: Page): Promise<number> => run<number>(page, 'return a.characters().find((c) => c.team === 1).hp;');

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
}

async function open(page: Page, value: 'on' | 'off'): Promise<void> {
  await page.addInitScript((v) => { localStorage.setItem('tte.damageNumbers', v); }, value);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7&p1=curomo&foe=pax');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 91);
}

async function cast(page: Page): Promise<void> {
  await run(page, `const [me, foe] = a.characters(); a.setHp(foe.id, 400); a.place(me.id, 520, 360, 0); a.place(foe.id, 680, 360, 4); a.setMeter(0, 1000);`);
  await step(page, 1, SUPER);
}

async function untilHit(page: Page, cmd: number): Promise<void> {
  const before = await foeHp(page);
  for (let i = 0; i < 60 && (await foeHp(page)) === before; i++) await step(page, 1, cmd);
  expect(await foeHp(page)).toBeLessThan(before);
}

type Shock = { superNumbers: number; pops: number; superNumberTexts: string[] };
const shock = (page: Page): Promise<Shock> => run<Shock>(page, 'return (await a.shockFx()) ?? { superNumbers: 0, pops: 0, superNumberTexts: [] };');

test.use({ viewport: { width: 1280, height: 720 } });

for (const value of ['off', 'on'] as const) {
  test(`super hit, damage numbers ${value}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    const errors = collectErrors(page);
    await open(page, value);
    // Warm-up cast: the cut-in picture and the Super's art load on first use.
    await cast(page);
    await frames(page);
    await page.waitForLoadState('networkidle');
    await frames(page);
    await step(page, 400);
    await run(page, 'await a.shockSeek(5000);');
    await cast(page);
    await untilHit(page, 0);
    await step(page, 3);
    await run(page, 'await a.shockSeek(150);');
    await shot(page, info, `super-${value}`);
    const s = await shock(page);
    console.log(`STATE super-${value} ${JSON.stringify(s)}`);
    expect(s.superNumbers > 0).toBe(value === 'on');
    expect(errors).toEqual([]);
  });

  test(`plain hit, damage numbers ${value}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    const errors = collectErrors(page);
    await open(page, value);
    await run(page, `const [me, foe] = a.characters(); a.place(me.id, 700, 380, 0); a.place(foe.id, 780, 380, 4);`);
    await untilHit(page, CHARGE);
    await shot(page, info, `plain-${value}`);
    const s = await shock(page);
    const hud = await run<string[]>(page, 'return (await a.fx()).numbers;');
    console.log(`STATE plain-${value} ${JSON.stringify(s)} hud ${JSON.stringify(hud)}`);
    expect(s.pops > 0).toBe(value === 'on');
    expect(errors).toEqual([]);
  });
}
