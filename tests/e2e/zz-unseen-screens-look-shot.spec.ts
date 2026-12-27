import { mkdirSync } from 'node:fs';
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

// name, hero, ticks after the freeze, then [facing, caster x, caster y, foe x, foe y] per cast.
const SUPERS: ReadonlyArray<readonly [string, string, number]> = [['beam', 'fiara', 12], ['tide', 'curomo', 9], ['quake', 'rokcore', 14]];
const CASTS: ReadonlyArray<readonly [string, number, number, number, number, number]> = [
  ['up', 2, 860, 500, 1300, 540], ['down', 6, 860, 230, 1300, 215], ['left', 4, 1150, 380, 1380, 240],
];
for (const [kind, hero, after] of SUPERS) {
  test(`supers ${kind} ${hero}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    const errors = collectErrors(page);
    await demo(page, hero);
    for (const [name, dir, x, y, fx, fy] of CASTS) {
      const place = `const [me, foe] = a.characters(); a.setHp(foe.id, foe.maxHp ?? foe.hp); a.place(me.id, ${String(x)}, ${String(y)}, ${String(dir)}); a.place(foe.id, ${String(fx)}, ${String(fy)}, 4);`;
      await run(page, `${place} a.setMeter(0, 1000);`);
      await step(page, 1, SUPER, 0);
      await step(page, 16 + after);
      say(`super ${kind} ${name}`, await run(page, 'return { me: a.characters()[0], cam: a.camera() };'));
      await shot(page, info, `super-${kind}-${name}`);
      await step(page, 260);
    }
    expect.soft(errors).toEqual([]);
  });
}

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

    test(`practice cleanse ${variant}`, async ({ page }, info) => {
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await page.goto(`${START}#tutorial`);
      await waitForArena(page);
      await expect(page.locator('#tutorialSkip')).toBeVisible();
      await step(page, 160);
      for (const detail of [{ kind: 'hit', ability: 3 }, { kind: 'hit', ability: 0x102 }, { kind: 'super', caster: 0 }, { kind: 'hit', ability: 3 }, { kind: 'hit', ability: 3 }, { kind: 'weather', stage: 0 }]) {
        await page.evaluate(`window.dispatchEvent(new CustomEvent('tte:sim-event', { detail: ${JSON.stringify(detail)} }))`);
        await frames(page);
      }
      await expect(page.locator('#tutorialTitle')).toContainText('Lesson 6');
      await waitForArena(page);
      await step(page, 160);
      await frames(page);
      await shot(page, info, `cleanse-prompt-${variant}`);
      const slots = await run<{ kind: string; label: string }[]>(page, 'return a.actionSlots().map((s) => ({ kind: s.kind, label: s.label }));');
      const i = slots.findIndex((s) => s.kind === 'cleanse');
      expect(i, JSON.stringify(slots)).toBeGreaterThanOrEqual(0);
      const at = await run<{ x: number; y: number; size: number }>(page, `return a.actionBarScreen()[${String(i)}];`);
      await page.mouse.move(at.x + at.size / 2 - 3, at.y + at.size / 2);
      await page.mouse.move(at.x + at.size / 2, at.y + at.size / 2);
      await frames(page);
      say(`cleanse ${variant}`, { at, card: await page.locator('#tutorialCard').boundingBox(), texts: await run(page, "return a.hudTextSizes().map((t) => [t.text, Math.round(t.x), Math.round(t.y), Math.round(t.w), Math.round(t.h)]);") });
      await shot(page, info, `cleanse-tooltip-${variant}`);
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

    // Numbers must age at the game's own rate to stand where a player sees them: a fake clock gives each frame exactly one 20 ms tick.
    test(`grey numbers ${variant}`, async ({ page }, info) => {
      test.setTimeout(900_000);
      const errors = collectErrors(page);
      await page.clock.install();
      await demo(page, 'curomo');
      await page.clock.pauseAt(Date.now() + 60_000);
      const tick = async (cmd: number): Promise<{ grey: number; all: number }> => {
        await run(page, `
          const [me, foe] = a.characters();
          a.setHp(foe.id, foe.hp < 60 ? 200 : foe.hp);
          a.place(me.id, 880, 380, 0); a.place(foe.id, 960, 380, 4);
          a.ageFx(true);
          a.step(1, [${String(cmd)}, 0]);`);
        await page.clock.runFor(20);
        return run(page, 'const n = a.fx().numbers; return { grey: n.filter((m) => m.scaled).length, all: n.length };');
      };
      let shots = 0;
      let last = -100;
      let peak = 0;
      for (let t = 0; t < 420 && shots < 4; t++) {
        const n = await tick(t < 20 ? CHARGE : (CYCLE[t % CYCLE.length] ?? 0));
        peak = Math.max(peak, n.grey);
        if (n.grey >= 1 && n.all >= 2 && t - last >= 25) {
          await run(page, 'a.ageFx(false);');
          await page.clock.runFor(40);
          say(`grey ${variant} ${String(shots)}`, await run(page, 'return { t: ' + String(t) + ', numbers: a.fx().numbers.map((m) => [m.amount, m.scaled, Math.round(m.x), Math.round(m.y), m.age]), boxes: a.fx().numberBoxes };'));
          const png = await page.screenshot({ path: `${DIR}/unseen-grey-${variant}-${String(shots)}.png` });
          await info.attach(`unseen-grey-${variant}-${String(shots)}`, { body: png, contentType: 'image/png' });
          shots += 1;
          last = t;
        }
      }
      say(`grey ${variant} peak`, { peak, shots });
      expect.soft(shots, 'no grey number was caught beside another number').toBeGreaterThan(0);
      expect.soft(errors).toEqual([]);
    });
  });
}
