import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Idle element auras (ideas/done/idle-element-auras.md, IA2): every active hero carries a faint element look (fire embers
// and heat, air wisps and a rare spark, earth grit and pebbles, water motes and a sheen) that scales with its tier, stops
// moving under reduced motion, thins to a crisp few parts under high contrast, and never flashes more than three times a second.
// SHOT_DIR=<dir> saves a screenshot per element (headless). Reduced motion and high contrast are pinned by src/game/fx/idle-aura.test.ts.

// Mirrors IdleAuraProbe in src/game/fx/idle-aura-view.ts (not imported: the e2e project has no DOM lib).
// Pixel visibility (QA r50/r51: the aura was barely visible at real game scale). The same frame is screenshotted with the aura
// shown and hidden (arena.idleAuraHide); the arena band (below the HUD, above the hotbar) must differ in enough pixels, with
// enough luminance, and more than the noise of two hidden shots.
const diffInPage = `async ([a, b, y0, y1]) => {
  const load = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  const w = ia.width, h = ia.height;
  const rd = (im) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, Math.floor(h * y0), w, Math.floor(h * (y1 - y0))).data; };
  const da = rd(ia), db = rd(ib);
  let n = 0, sum = 0;
  for (let i = 0; i < da.length; i += 4) {
    const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
    if (d > 24) { n++; sum += d; }
  }
  return { n, sum, total: da.length / 4 };
}`;
const dataUrl = async (page: Page): Promise<string> => `data:image/png;base64,${(await page.locator('#game canvas').screenshot()).toString('base64')}`;
async function pixelDiff(page: Page, a: string, b: string): Promise<{ n: number; sum: number; total: number }> {
  return page.evaluate(`(${diffInPage})(${JSON.stringify([a, b, 0.14, 0.88])})`);
}
const hide = (page: Page, on: boolean): Promise<unknown> => page.evaluate(`window.__TTE__.arena.idleAuraHide(${String(on)})`);

interface IdleAuraProbe {
  heroes: { id: number; element: string; parts: number; front: number; dim: number; age: number }[];
  parts: number;
  front: number;
  segs: number;
  strikes: { id: number; tick: number }[];
  reduced: boolean;
  highContrast: boolean;
  cap: number;
}
const INTRO = 91;
// setup() draws ~100 SwiftShader frames: the aura tests take 54-59 s alone on the PC (60 s default) and the pixel tests over 60 s.
test.describe.configure({ timeout: 180_000 });
const SHOT_DIR = process.env['SHOT_DIR'];
const RACES: readonly [string, string][] = [
  ['sindarosa', 'fire'],
  ['cyclonius', 'air'],
  ['rokcore', 'earth'],
  ['curomo', 'water'],
];
// Cost (e2e-idle-aura-rotate-1223): each race boots the arcade and draws ~150 SwiftShader frames (about 60 s each). By default only
// ONE of the four runs per night, rotating by UTC day as hero-portrait-shot.spec.ts does, so every race is checked at least once every
// 4 nights. TTE_E2E_IDLE_AURA_FULL=1 or SHOT_DIR runs all four; TTE_E2E_IDLE_AURA_SLOT=<0-3> pins one.
const FULL = process.env['TTE_E2E_IDLE_AURA_FULL'] === '1' || SHOT_DIR !== undefined;
const SLOT = Number(process.env['TTE_E2E_IDLE_AURA_SLOT'] ?? Math.floor(Date.now() / 86_400_000) % RACES.length);

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
/** Several frames: a toggle only shows once Phaser has drawn it, and under load (parallel agents) two rAFs can pass before that. */
const settle = async (page: Page): Promise<void> => {
  await page.evaluate(`new Promise((r) => { let n = 0; const f = () => (++n >= 6 ? r(undefined) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
};
/** N drawn frames in one round trip (one rAF each, not two per await). */
const draw = (page: Page, n: number): Promise<unknown> =>
  page.evaluate(`new Promise((r) => { let n = 0; const f = () => (++n >= ${String(n)} ? r(undefined) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
const probe = async (page: Page): Promise<IdleAuraProbe> => {
  await frames(page);
  const p = await page.evaluate<IdleAuraProbe | undefined>(`window.__TTE__.arena.idleAura()`);
  expect(p).toBeDefined();
  return p as IdleAuraProbe;
};
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

async function setup(page: Page, race: string): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(race);
  await page.getByLabel('AI race').selectOption(race);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await step(page, 40);
  await frames(page);
  // The aura ramps in over 16 ticks (RAMP_TICKS) from the first frame that draws the hero, and a manual step() batch may render
  // nothing until its last frame, so the hero can still be mid-ramp (alpha ~0: parts and front parts undrawn, counts unstable).
  // Step past the ramp, tick-based, so every probe sees a fully faded-in aura.
  await step(page, 20);
  await frames(page);
  // The FIGHT! banner dims by an eased factor per drawn frame while a fighter sits under it (round-view / banner-clear.ts, 66a1708e;
  // fire and earth heroes do, air and water do not). Draw enough frames (about 25 settle it) that the shown and hidden shots see
  // the same banner; otherwise two hidden shots differ by ~40k px and the visibility check below drowns in "noise".
  // The eased factor (0.25 per drawn frame, 1 -> 0.3) lands within 0.01 of its target after 15 frames: draw 28 in one round trip.
  await draw(page, 28);
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/idle-${name}.png` });
}

// One boot per race: setup() draws ~100 SwiftShader frames, so the probe, pixel-visibility and (fire only) calm-hero checks share it.
RACES.forEach(([race, element], i) => {
  if (!FULL && i !== SLOT) return;
  test(`${race}: a ${element} aura rides each hero, ages with the match and is clearly visible in pixels`, async ({ page }) => {
    const errors = collectErrors(page);
    await setup(page, race);
    const a = await probe(page);
    expect(a.heroes.length).toBeGreaterThanOrEqual(1);
    for (const h of a.heroes) {
      expect(h.element).toBe(element);
      expect(h.parts).toBeGreaterThan(0);
      expect(h.parts).toBeLessThanOrEqual(a.cap);
    }
    expect(a.parts + a.segs).toBeGreaterThan(0);
    expect(a.reduced).toBe(false);
    expect(a.highContrast).toBe(false);
    if (race === 'sindarosa') {
      // An undisturbed hero is not dimmed and carries a front layer.
      expect(a.heroes.every((h) => h.dim === 1)).toBe(true);
      expect(a.front).toBeGreaterThan(0);
    }
    await step(page, 20);
    const b = await probe(page);
    expect(b.heroes[0]?.age ?? 0).toBeGreaterThan(a.heroes[0]?.age ?? 0);
    await shot(page, element);

    // Pixel visibility, same frame shown vs hidden.
    await hide(page, true);
    await settle(page);
    const off1 = await dataUrl(page);
    const off2 = await dataUrl(page);
    await hide(page, false);
    await settle(page);
    const on = await dataUrl(page);
    const noise = await pixelDiff(page, off1, off2);
    const d = await pixelDiff(page, on, off1);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      writeFileSync(`${SHOT_DIR}/idle-${element}-vis-on.png`, Buffer.from(on.split(',')[1] ?? '', 'base64'));
      writeFileSync(`${SHOT_DIR}/idle-${element}-vis-off.png`, Buffer.from(off1.split(',')[1] ?? '', 'base64'));
    }
    // Two heroes of ~160x160 px: the aura must change at least ~2500 px of the band and add real light, beyond shot noise.
    expect(d.n, `${element} changed pixels (noise ${String(noise.n)})`).toBeGreaterThan(Math.max(2500, noise.n * 3));
    expect(d.sum / Math.max(1, d.n), `${element} mean change`).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });
});
