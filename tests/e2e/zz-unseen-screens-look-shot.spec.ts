import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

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

// per cast [name, caster x, caster y, foe x, foe y]. The cast auto-faces the foe, so the foe stands on the side the cast is meant to go.
const CASTS: ReadonlyArray<readonly [string, number, number, number, number]> = [
  ['up', 860, 520, 860, 220], ['down', 860, 220, 860, 520], ['left', 1180, 380, 820, 380],
];
test('supers tide curomo', async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await demo(page, 'curomo');
  for (const [name, x, y, fx, fy] of CASTS) {
    await run(page, `const [me, foe] = a.characters(); a.setHp(foe.id, 400); a.place(me.id, ${String(x)}, ${String(y)}, 0); a.place(foe.id, ${String(fx)}, ${String(fy)}, 4); a.setMeter(0, 1000);`);
    await step(page, 1, SUPER, 0);
    await step(page, 16 + 2);
    // The frames right after the hit, while the camera shakes: each drawn picture is read in the frame it is rendered.
    const hit = await run<{ frames: unknown[]; png: string; next: string }>(page, `
      const hp = () => a.characters().find((c) => c.team === 1).hp;
      const h0 = hp();
      for (let t = 0; t < 40 && hp() === h0; t++) a.step(1);
      const canvas = document.querySelector('#game canvas');
      const seen = [];
      let png = '';
      let worst = 0;
      let next = '';
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const s = a.hitFx();
        if (i === 1) next = canvas.toDataURL('image/png');
        const now = Math.abs(s.shakeX) + Math.abs(s.shakeY);
        if (now > worst) { worst = now; png = canvas.toDataURL('image/png'); }
        seen.push({ shake: [s.shakeX, s.shakeY], slot0: a.actionBarScreen()[0] });
      }
      return { frames: seen, png, next };`);
    say(`super tide ${name}`, hit.frames);
    if (hit.png) writeFileSync(`${DIR}/unseen-super-tide-${name}-shaking.png`, Buffer.from(hit.png.split(',')[1] ?? '', 'base64'));
    if (hit.next) writeFileSync(`${DIR}/unseen-super-tide-${name}-next.png`, Buffer.from(hit.next.split(',')[1] ?? '', 'base64'));
    // Age the cut-in away (the sim stands still, so the wave itself stays) and look at the wave.
    await run(page, 'a.ageFx(true); const t0 = performance.now(); while (performance.now() - t0 < 700) await new Promise((r) => requestAnimationFrame(r)); a.ageFx(false);');
    await shot(page, info, `super-tide-${name}-wave`);
    await step(page, 260);
  }
  expect.soft(errors).toEqual([]);
});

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

    test(`combo tally and join in ${variant}`, async ({ page }, info) => {
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await fight(page);
      say(`prompt ${variant}`, await page.locator('#joinIn').boundingBox());
      for (const [x, y] of [[920, 200], [880, 240]] as const) {
        const hits = await combo(page, x, y, 3);
        for (let i = 0; i < 12; i++) await frames(page);
        say(`combo ${variant} ${String(x)},${String(y)}`, { hits, prompt: await page.locator('#joinIn').boundingBox(), boxes: await run<(Box & { team: number; mode: string })[]>(page, 'return a.fx().comboBoxes.map((b) => ({ team: b.team, mode: b.mode, alpha: b.alpha, css: b.css }));') });
        await shot(page, info, `combo-join-${variant}-y${String(y)}`);
        await step(page, 200);
        await run(page, 'a.ageFx(true); for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r)); a.ageFx(false);');
      }
      expect.soft(errors).toEqual([]);
    });
  });
}
