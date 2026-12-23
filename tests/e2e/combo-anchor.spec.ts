import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// COMBO-ANCHOR-1: on desktop the Arcade combo counter rides over the victim's head, clamped like damage numbers (inside the frame, under the
// HUD ceiling, clear of pops, call-outs, the number lane and the other counter) and settles instead of jumping. Long gate: visual, two
// viewports, about 60-90 s. Helpers are copied (not imported) from callout-pop-lanes.spec.ts; page-side code is passed as strings.
// Manual mode: the model only ages while ageFx(true) is on, so the pop stays at its peak and the hold never expires on its own.
// SHOT_DIR=<dir> saves the screenshots there (headless), else they go to the test output.
const CHARGE = 1 << 15;
const PRIMARY = 16;
const SECONDARY = 32;
const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const CYCLE = [PRIMARY | SECONDARY, PRIMARY | (1 << 10), PRIMARY | (1 << 6)];

interface Box { x: number; y: number; w: number; h: number }
interface Combo {
  team: 0 | 1; hits: number; live: boolean; anchored: boolean; mode: 'anchored' | 'band'; stuck: boolean; settled: boolean;
  x: number; y: number; w: number; h: number;
  base: { x: number; y: number }; target: { x: number; y: number };
  scale: number; popMax: number; alpha: number; dx: number; dy: number;
  ax: number; ay: number; headX: number; headY: number;
  lane: Box; laneTop: number; ceil: number; numberH: number; maxSlide: number;
  avoid: Box[]; frame: Box; view: Box; s: number; css: Box;
}
interface Fx { numberBoxes: Box[]; popBoxes: Box[]; comboBoxes: Combo[] }
interface Char { id: number; team: number; x: number; y: number; w: number; h: number }

const VIEWS = [
  { name: '1280x720', size: { width: 1280, height: 720 } },
  { name: '1680x720', size: { width: 1680, height: 720 } },
] as const;

const raf2 = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const fx = (page: Page): Promise<Fx> => page.evaluate<Fx>(`window.__TTE__.arena.fx()`);
const chars = (page: Page): Promise<Char[]> => page.evaluate<Char[]>(`window.__TTE__.arena.characters()`);
const run = (page: Page, js: string): Promise<unknown> => page.evaluate(js);
const vp = (page: Page): string => { const v = page.viewportSize(); return v ? `${String(v.width)}x${String(v.height)}` : 'unknown viewport'; };
const fmt = (b: Box): string => `box x=${String(b.x)} y=${String(b.y)} w=${String(b.w)} h=${String(b.h)}`;

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#game canvas').screenshot({ path: SHOT_DIR ? `${SHOT_DIR}/${name}.png` : info.outputPath(`${name}.png`) });
}

async function settleCamera(page: Page): Promise<void> {
  let last = '';
  for (let i = 0; i < 40; i++) {
    const cam = JSON.stringify(await page.evaluate(`window.__TTE__.arena.camera()`));
    if (cam === last) return;
    last = cam;
    await raf2(page);
  }
}

/** Team 0's counter, asserted anchored (never the band slot) so a pass is not vacuous. */
async function mine(page: Page): Promise<Combo> {
  const c = (await fx(page)).comboBoxes.find((b) => b.team === 0);
  expect(c, `[${vp(page)}] team 0 (the player) has no visible combo counter in fx().comboBoxes`).toBeDefined();
  const combo = c as Combo;
  expect(combo.mode, `[${vp(page)}] the combo counter is in mode '${combo.mode}' (the fixed band slot) instead of 'anchored' over the victim's head on desktop`).toBe('anchored');
  return combo;
}

/** Polls (bounded) until the counter has eased onto its target. */
async function settled(page: Page): Promise<Combo> {
  let c = await mine(page);
  for (let i = 0; i < 90 && !c.settled; i++) {
    await raf2(page);
    c = await mine(page);
  }
  expect(c.settled, `[${vp(page)}] the combo counter never settled onto its target within 90 frames (${fmt(c)})`).toBe(true);
  return c;
}

async function openDemo(page: Page, view: { width: number; height: number }, reduced = false): Promise<number> {
  await page.setViewportSize(view);
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  return page.evaluate<number>(`(() => {
    const a = window.__TTE__.arena;
    a.step(${String(INTRO)});
    const [me, foe] = a.characters();
    a.place(me.id, 700, 380, 0);
    a.place(foe.id, 780, 380, 4);
    return foe.id;
  })()`);
}

/** Charges (its arrival hit stuns), then keeps hitting the pinned foe until the player's counter shows `hits`. One page round trip (SwiftShader frames are slow). */
async function comboTo(page: Page, foe: number, hits: number, at?: { x: number; y: number }): Promise<void> {
  const n = await page.evaluate<number>(`(async () => {
    const a = window.__TTE__.arena;
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const hp = () => a.characters().find((c) => c.id === ${String(foe)}).hp;
    const h0 = hp();
    for (let i = 0; i < 20 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
    const cycle = ${JSON.stringify(CYCLE)};
    let n = 0;
    for (let t = 0; t < 300; t++) {
      ${at ? `a.place(${String(foe)}, ${String(at.x)}, ${String(at.y)}, 4);` : ''}
      a.step(1, [cycle[t % cycle.length], 0]);
      await raf();
      const c = a.fx().comboBoxes.find((b) => b.team === 0);
      n = c ? c.hits : 0;
      if (n >= ${String(hits)}) break;
    }
    return n;
  })()`);
  expect(n, `[${vp(page)}] the combo counter never reached ${String(hits)} hits within 300 ticks (last count ${String(n)})`).toBeGreaterThanOrEqual(hits);
}

// Cost (e2e-combo-anchor-view-rotate-1222): tests 1 and 6 each ran at both widths (about 396 s for the file). The 1280x720 copies always run;
// the 1680x720 copies run one per night (test 1 or test 6), rotating by UTC day like hero-portrait-shot.spec.ts, so each is covered every
// SLOTS (2) nights. TTE_E2E_COMBO_FULL=1 (or any SHOT_DIR screenshot run) runs both every time; TTE_E2E_COMBO_SLOT=<0|1> pins the slot.
const SLOTS = 2;
const FULL = process.env['TTE_E2E_COMBO_FULL'] === '1' || SHOT_DIR !== undefined;
const SLOT = Number(process.env['TTE_E2E_COMBO_SLOT'] ?? Math.floor(Date.now() / 86_400_000) % SLOTS);
const wideSkipped = (view: { name: string }, slot: number): boolean => view.name === '1680x720' && !FULL && slot !== SLOT;

for (const view of VIEWS) {
  test.describe(`combo anchor, ${view.name}`, () => {
    test.use({ viewport: view.size, hasTouch: false });
    test.slow();

    test('1: the combo counter is anchored over the foe\'s head and tracks the camera projection', async ({ page }, info) => {
      test.skip(wideSkipped(view, 0), 'the 1680x720 copy runs on its rotating slot (TTE_E2E_COMBO_FULL=1 runs every time)');
      const errors = collectErrors(page);
      const foe = await openDemo(page, view.size);
      await comboTo(page, foe, 2);
      await settleCamera(page);
      const c = await settled(page);
      const f = (await chars(page)).find((ch) => ch.id === foe) as Char;
      const W = `[${view.name}] case 1`;
      const fb = `foe box x=${String(f.x)} y=${String(f.y)} w=${String(f.w)} h=${String(f.h)}`;
      expect(c.ax, `${W}: the counter's anchor x (${String(c.ax)}) is left of the foe's left edge; ${fb}`).toBeGreaterThanOrEqual(f.x);
      expect(c.ax, `${W}: the counter's anchor x (${String(c.ax)}) is right of the foe's right edge; ${fb}`).toBeLessThanOrEqual(f.x + f.w);
      expect(c.ay, `${W}: the counter's anchor y (${String(c.ay)}) is below the foe's top edge; ${fb}`).toBeLessThanOrEqual(f.y);
      expect(Math.abs(c.headX - (c.frame.x + ((c.ax - c.view.x) / c.view.w) * c.frame.w)), `${W}: the counter's head x (${String(c.headX)}) is more than 1 px from the projected anchor`).toBeLessThanOrEqual(1);
      expect(Math.abs(c.headY - (c.frame.y + ((c.ay - c.view.y) / c.view.h) * c.frame.h)), `${W}: the counter's head y (${String(c.headY)}) is more than 1 px from the projected anchor`).toBeLessThanOrEqual(1);
      await shot(page, info, `mid-${view.name}`);
      expect(errors, `[${vp(page)}] the page logged console or page errors during this case`).toEqual([]);
    });
    test('6: the combo counter in its frozen hold keeps its anchor while the foe moves away', async ({ page }) => {
      test.skip(wideSkipped(view, 1), 'the 1680x720 copy runs on its rotating slot (TTE_E2E_COMBO_FULL=1 runs every time)');
      const errors = collectErrors(page);
      const foe = await openDemo(page, view.size);
      await comboTo(page, foe, 2);
      await run(page, `(async () => {
        const a = window.__TTE__.arena;
        const raf = () => new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 400; i++) {
          a.step(1);
          await raf();
          const c = a.fx().comboBoxes.find((b) => b.team === 0);
          if (!c || !c.live) break;
        }
      })()`);
      let c = await mine(page);
      expect(c.live, `[${view.name}] case 6: the combo counter never went into its frozen hold (still live after 400 ticks)`).toBe(false);
      expect(c.hits, `[${view.name}] case 6: the frozen counter shows 0 hits`).toBeGreaterThan(0);
      await settleCamera(page);
      c = await settled(page);
      const { ax, ay } = c;
      await run(page, `window.__TTE__.arena.place(${String(foe)}, 1200, 200, 4)`);
      await settleCamera(page);
      const after = await settled(page);
      expect(after.ax, `[${view.name}] case 6: the frozen counter's anchor x moved from ${String(ax)} to ${String(after.ax)} when the foe moved away`).toBe(ax);
      expect(after.ay, `[${view.name}] case 6: the frozen counter's anchor y moved from ${String(ay)} to ${String(after.ay)} when the foe moved away`).toBe(ay);
      expect(Math.abs(after.headX - (after.frame.x + ((ax - after.view.x) / after.view.w) * after.frame.w)), `[${view.name}] case 6: the frozen counter's head x (${String(after.headX)}) is more than 1 px from the projection of its kept anchor`).toBeLessThanOrEqual(1);
      expect(errors, `[${vp(page)}] the page logged console or page errors during this case`).toEqual([]);
    });
  });
}

test.describe('combo anchor, two counters and 2v2', () => {
  test.use({ viewport: { width: 1280, height: 720 }, hasTouch: false });
  test.slow();

  test('4: in 2v2 a victim under the bench chips still gets its combo counter under the HUD ceiling', async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('cyclonius');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await run(page, `window.__TTE__.arena.step(${String(INTRO)})`);
    const all = await chars(page);
    const me = all.find((c) => c.team === 0);
    const foe = all.find((c) => c.team === 1);
    expect(me && foe, '[1280x720] case 4: the 2v2 arena has no team 0 or no team 1 character').toBeTruthy();
    const started = await page.evaluate<boolean>(`(async () => {
      const a = window.__TTE__.arena;
      const raf = () => new Promise((r) => requestAnimationFrame(r));
      const cycle = ${JSON.stringify(CYCLE)};
      const pin = (y) => { a.place(${String((me as Char).id)}, 700, y, 0); a.place(${String((foe as Char).id)}, 780, y, 4); };
      pin(380);
      for (let i = 0; i < 20; i++) { a.step(1, [${String(CHARGE)}, 0]); await raf(); }
      let hit = false;
      for (let t = 0; t < 300 && !hit; t++) {
        pin(380);
        a.step(1, [cycle[t % cycle.length], 0]);
        await raf();
        hit = a.fx().comboBoxes.some((b) => b.team === 0);
      }
      for (let t = 0; t < 6; t++) { pin(90); a.step(1, [cycle[t % cycle.length], 0]); await raf(); }
      return hit;
    })()`);
    expect(started, '[1280x720] case 4: no combo counter appeared for team 0 within 300 ticks in 2v2').toBe(true);
    await settleCamera(page);
    // The bench chips publish their rects on a HUD frame of their own; under load the first settled read can predate them (nightly flake), so
    // poll (bounded) for the raised ceiling before asserting on it.
    let s = await settled(page);
    for (let i = 0; i < 90 && s.ceil <= 120; i++) {
      await raf2(page);
      s = await settled(page);
    }
    expect(s.ceil, `[1280x720] case 4: the HUD ceiling (${String(s.ceil)}) is not above 120, so the bench chips did not raise it`).toBeGreaterThan(120);
    expect(s.base.y - s.h, `[1280x720] case 4: the counter's natural top (${String(s.base.y - s.h)}) is not above the ceiling (${String(s.ceil)}), so the clamp was not exercised`).toBeLessThan(s.ceil);
    expect(s.y, `[1280x720] case 4: the counter's top (${String(s.y)}) is above the HUD ceiling (${String(s.ceil)}); ${fmt(s)}`).toBeGreaterThanOrEqual(s.ceil - 1);
    await shot(page, info, 'tag-2v2');
    expect(errors, `[${vp(page)}] the page logged console or page errors during this case`).toEqual([]);
  });
});
