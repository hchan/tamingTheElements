import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { ARENA_READY, frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY picture spec (idea unseen-screens-look-check-1227): long gate, visual, removed before the final commit.
const SUPER = 1 << 13;
const CHARGE = 1 << 15;
const CYCLE = [16 | 32, 16 | (1 << 10), 16 | (1 << 6)];
const DIR = '.scratch/shots';
interface Box { x: number; y: number; w: number; h: number }

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(`(async () => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, c0 = 0, c1 = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(c0)}, ${String(c1)}])`);
const say = (label: string, value: unknown): void => { console.log(`STATE ${label} ${JSON.stringify(value)}`); };

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.screenshot({ path: `${DIR}/unseen-${name}.png` });
  await info.attach(`unseen-${name}`, { body: png, contentType: 'image/png' });
}

async function demo(page: Page, hero: string): Promise<void> {
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${hero}&foe=pax`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 91);
}

test.use({ viewport: { width: 1280, height: 720 } });

// name, hero, ticks after the freeze; per cast [name, caster x, caster y, foe x, foe y]. The cast auto-faces the foe, so the foe
// stands on the side the cast is meant to go.
const SUPERS: ReadonlyArray<readonly [string, string, number]> = [['beam', 'fiara', 12], ['tide', 'curomo', 9]];
const CASTS: ReadonlyArray<readonly [string, number, number, number, number]> = [
  ['up', 860, 520, 860, 260], ['down', 860, 250, 860, 500], ['left', 1150, 380, 880, 380],
];
for (const [kind, hero, after] of SUPERS) {
  test(`supers ${kind} ${hero}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    const errors = collectErrors(page);
    await demo(page, hero);
    for (const [name, x, y, fx, fy] of CASTS) {
      await run(page, `const [me, foe] = a.characters(); a.setHp(foe.id, 400); a.place(me.id, ${String(x)}, ${String(y)}, 0); a.place(foe.id, ${String(fx)}, ${String(fy)}, 4); a.setMeter(0, 1000);`);
      await step(page, 1, SUPER, 0);
      await step(page, 16 + after);
      await shot(page, info, `super-${kind}-${name}`);
      say(`super ${kind} ${name}`, await run(page, 'return { me: a.characters()[0], foe: a.characters()[1], shake: a.hitFx(), slot0: a.actionBarScreen()[0] };'));
      await step(page, 260);
    }
    expect.soft(errors).toEqual([]);
  });
}

/** Hits the foe (held 80 px to the right) until `want` grey numbers are up at once, ageing the effects about 150 ms after each hit so that hits do not merge. */
const greyRun = (page: Page, x: number, y: number, want: number): Promise<number> => run<number>(page, `
  const [me, foe] = a.characters();
  const hp = () => a.characters().find((c) => c.id === foe.id).hp;
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const grey = () => a.fx().numbers.filter((m) => m.scaled).length;
  const age = async () => {
    await frame();
    a.ageFx(true);
    for (let i = 0; i < 20 && Math.min(1000, ...a.fx().numbers.map((m) => m.age)) < 150; i++) await frame();
    a.ageFx(false);
  };
  a.setHp(foe.id, 400);
  a.place(me.id, ${String(x)}, ${String(y)}, 0);
  a.place(foe.id, ${String(x + 80)}, ${String(y)}, 4);
  const h0 = hp();
  for (let i = 0; i < 30 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
  await age();
  const cycle = ${JSON.stringify(CYCLE)};
  for (let t = 0; t < 300 && grey() < ${String(want)}; t++) {
    const before = hp();
    a.step(1, [cycle[t % cycle.length], 0]);
    if (hp() < before) await age(); else await frame();
  }
  return grey();`);

async function fight(page: Page): Promise<void> {
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a); })()`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
}

/** Hits the foe (held in place) until the left combo counter shows `want` hits; returns the hits reached. */
const combo = (page: Page, x: number, y: number, want: number): Promise<number> => run<number>(page, `
  const [me, foe] = a.characters();
  const hold = () => { a.place(me.id, ${String(x)}, ${String(y)}, 0); a.place(foe.id, ${String(x + 80)}, ${String(y)}, 4); };
  const hp = () => a.characters().find((c) => c.id === foe.id).hp;
  a.setHp(foe.id, hp() < 60 ? 200 : hp());
  hold();
  const h0 = hp();
  for (let i = 0; i < 30 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
  const cycle = ${JSON.stringify(CYCLE)};
  let hits = 0;
  for (let t = 0; t < 300 && hits < ${String(want)}; t++) {
    a.step(1, [cycle[t % cycle.length], 0]);
    await new Promise((r) => requestAnimationFrame(r));
    hits = a.fx().comboBoxes.find((b) => b.team === 0)?.hits ?? 0;
  }
  return hits;`);

for (const variant of ['normal', 'hc-rm'] as const) {
  test.describe(variant, () => {
    if (variant === 'hc-rm') test.use({ reducedMotion: 'reduce', contrast: 'more' });

    test(`ladder rungs 7 and 8 ${variant}`, async ({ page }, info) => {
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await page.addInitScript(`(() => { const d = new Date(); if (!localStorage.getItem('tte.climb')) localStorage.setItem('tte.climb', JSON.stringify({ season: d.getUTCFullYear() + '-S' + (Math.floor(d.getUTCMonth() / 3) + 1), rung: 6 })); })()`);
      await page.goto(`${START}&ff=arcade#tour`);
      await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
      await page.locator('#tourChallenges').click();
      for (const rung of [7, 8]) {
        await page.locator('#tourLadder').click();
        await waitFor(page, 'a new ready arena', `(${ARENA_READY}) && window.__TTE__.arena !== window.__tteSeen`, { timeout: 30_000 });
        await run(page, 'window.__tteSeen = a;');
        for (let round = 0; round < 2; round++) {
          await step(page, 91);
          await run(page, 'const foe = a.characters().find((c) => c.team === 1); a.setHp(foe.id, 0); a.step(1);');
          await step(page, 210);
        }
        await expect(page.locator('#tourChallengesCard')).toContainText(`Rung ${String(rung)} of 20, You up.`, { timeout: 15_000 });
        await run(page, 'await window.__TTE__.settled();').catch(() => undefined);
        say(`ladder ${variant} ${String(rung)}`, { card: await page.locator('#tourChallengesCard').boundingBox(), back: await page.locator('#tourChallengesBack').boundingBox() });
        await shot(page, info, `ladder-rung${String(rung)}-${variant}`);
      }
      expect.soft(errors).toEqual([]);
    });

    test(`combo tally and join in ${variant}`, async ({ page }, info) => {
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await fight(page);
      say(`prompt ${variant}`, await page.locator('#joinIn').boundingBox());
      for (const [x, y] of [[920, 200], [880, 240], [1000, 300]] as const) {
        const hits = await combo(page, x, y, 3);
        for (let i = 0; i < 12; i++) await frames(page);
        say(`combo ${variant} ${String(x)},${String(y)}`, { hits, prompt: await page.locator('#joinIn').boundingBox(), boxes: await run<(Box & { team: number; mode: string })[]>(page, 'return a.fx().comboBoxes.map((b) => ({ team: b.team, mode: b.mode, alpha: b.alpha, css: b.css }));') });
        await shot(page, info, `combo-join-${variant}-y${String(y)}`);
        await step(page, 200);
        await run(page, 'a.ageFx(true); for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r)); a.ageFx(false);');
      }
      expect.soft(errors).toEqual([]);
    });

    test(`grey numbers ${variant}`, async ({ page }, info) => {
      test.setTimeout(900_000);
      const errors = collectErrors(page);
      await fight(page);
      for (const [x, y] of [[920, 200], [1000, 300]] as const) {
        const grey = await greyRun(page, x, y, 3);
        await frames(page);
        const prompt = await page.locator('#joinIn').boundingBox();
        const boxes = await run<Box[]>(page, 'return a.fx().numberBoxes;');
        say(`grey ${variant} y${String(y)}`, { grey, prompt, boxes, numbers: await run(page, 'return a.fx().numbers.map((m) => [m.amount, m.scaled, m.age]);') });
        await shot(page, info, `grey-${variant}-y${String(y)}`);
        expect.soft(grey, 'grey numbers up at once').toBeGreaterThanOrEqual(2);
        for (const [i, p] of boxes.entries()) {
          for (const q of boxes.slice(i + 1)) expect.soft(p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h, `${JSON.stringify(p)} on ${JSON.stringify(q)}`).toBe(false);
          if (prompt) expect.soft(p.x < prompt.x + prompt.width && prompt.x < p.x + p.w && p.y < prompt.y + prompt.height && prompt.y < p.y + p.h, `${JSON.stringify(p)} under the prompt`).toBe(false);
        }
        await step(page, 200);
        await run(page, 'a.ageFx(true); for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r)); a.ageFx(false);');
      }
      expect.soft(errors).toEqual([]);
    });
  });
}
