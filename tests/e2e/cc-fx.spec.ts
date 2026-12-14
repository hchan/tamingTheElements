import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Crowd-control overlay (idea crowd-control-animations, CA4): a Puddle gives the mired look, a stun of 40+ ticks gives motes,
// a Classic Tornado release cracks, reduced motion paints equal parts across two steps. SHOT_DIR=<dir> saves screenshots
// (headless; never needed to pass). Page-side code is passed as strings (no DOM lib in tsconfig.node).

interface Probe {
  readonly heroes: readonly { id: number; kind: string; release: string; parts: number; segs: number; age: number }[];
  readonly parts: number;
  readonly segs: number;
  readonly cracks: number;
  readonly started: { ring: number; crack: number; puff: number; denied: number };
  readonly reduced: boolean;
}
const INTRO = 91;
const PRIMARY = 16;
const TRAP = 64; // Cmd.trap = 1 << 6
const SHOT_DIR = process.env['SHOT_DIR'];

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const probe = async (page: Page): Promise<Probe> => {
  await frames(page);
  const p = await page.evaluate<Probe | undefined>(`window.__TTE__.arena.ccFx()`);
  expect(p).toBeDefined();
  return p as Probe;
};
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/${name}.png` });
};

async function arcade(page: Page, me: string, foe: string, flags = "arcade,cc"): Promise<void> {
  await page.goto(`${START}&ff=${flags}#arcade`);
  await page.getByLabel('Your race').selectOption(me);
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
}
const place = (page: Page, mx: number, fx: number): Promise<unknown> =>
  page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, ${String(mx)}, 360, 0); a.place(f.id, ${String(fx)}, 360, 4); })()`);

/** Lays a Puddle where the hero stands (600), arms it, then puts the foe on it. Curomo's Puddle is a Brine Leech since SIM_VERSION 165: it crawls
 *  toward the foe once armed, so the foe is put where the trap is NOW (read from the traps probe), not where it was laid. */
async function puddle(page: Page): Promise<void> {
  await arcade(page, 'curomo', 'pax');
  await place(page, 600, 1500);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(TRAP)}, 0])`);
  await page.evaluate(`window.__TTE__.arena.step(90)`);
  // The traps probe reads what the (lazy) trap view drew: poll until a frame has drawn it, then read where the trap is now.
  const trapX = (): Promise<number> => page.evaluate<number>(`Promise.resolve(window.__TTE__.arena.traps()).then((t) => (t && t[0] ? t[0].x : -1))`);
  await expect.poll(trapX, { message: 'the armed Puddle is drawn on the field', timeout: 20_000 }).toBeGreaterThan(0);
  // The leech keeps crawling toward the foe and the trap view lags the sim by a frame: re-seat the foe on it until the mired look shows.
  for (let i = 0; i < 8; i++) {
    await place(page, 1500, await trapX());
    await page.evaluate(`window.__TTE__.arena.step(4)`);
    const p = await probe(page);
    if (p.heroes.some((h) => h.kind === 'mired' && h.parts > 0)) break;
  }
}

test('a Puddle under the foe gives the mired look', async ({ page }) => {
  const errors = collectErrors(page);
  await puddle(page);
  const p = await probe(page);
  expect(p.heroes.some((h) => h.kind === 'mired' && h.parts > 0)).toBe(true);
  await shot(page, 'mired');
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('a stun of 40 or more ticks gives a look (Tornado: gust bands)', async ({ page }) => {
  const errors = collectErrors(page);
  await arcade(page, 'cyclonius', 'pax', 'arcade');
  await place(page, 300, 520);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
  let seen = 0;
  for (let i = 0; i < 90 && seen === 0; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1)`);
    const p = await probe(page);
    seen = p.heroes.filter((h) => h.kind !== 'none' && h.parts + h.segs > 0).length;
  }
  expect(seen).toBeGreaterThan(0);
  await shot(page, 'stun');
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('a Tornado hit with the cc flag gives the dazed body look (motes, not the generic reel)', async ({ page }) => {
  const errors = collectErrors(page);
  await arcade(page, 'cyclonius', 'pax');
  await place(page, 300, 520);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
  let dazed = 0;
  for (let i = 0; i < 90 && dazed === 0; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1)`);
    const p = await probe(page);
    dazed = p.heroes.filter((h) => h.kind === 'dazed' && h.parts > 0).length;
  }
  expect(dazed).toBeGreaterThan(0);
  await shot(page, 'dazed');
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('a Classic Tornado hit cracks when the freeze lets go', async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo&manual=1&seed=7&p1=cyclonius');
  await waitForArena(page);
  await place(page, 100, 520);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
  let cracked = 0;
  for (let i = 0; i < 400 && cracked === 0; i++) {
    await page.evaluate(`window.__TTE__.arena.step(2)`);
    cracked = (await probe(page)).started.crack;
  }
  expect(cracked).toBeGreaterThan(0);
  await shot(page, 'crack');
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('reduced motion paints the same parts across two steps', async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await puddle(page);
  const a = await probe(page);
  await page.evaluate(`window.__TTE__.arena.step(2)`);
  const b = await probe(page);
  expect(a.reduced).toBe(true);
  expect(a.parts).toBeGreaterThan(0);
  expect(b.parts).toBe(a.parts);
  expect(b.segs).toBe(a.segs);
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});
