import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { framesN, waitForArena } from './support/wait';

// THROWAWAY (archon-light-dark-cycle): pictures of the day phase sky. Reverted before the branch is finished.

const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const PHASES = [0, 1, 2, 3, 4, 5, 6, 7];
const INTO = [-1, 1, 38, 75, 112, 150];

const run = <T = unknown>(page: Page, code: string): Promise<T> => page.evaluate<T>(code);
const step = (page: Page, n: number, a = 0, b = 0): Promise<unknown> => run(page, `window.__TTE__.arena.step(${String(n)}, [${String(a)}, ${String(b)}])`);
const sky = (page: Page, phase: number, into = 200): Promise<unknown> => run(page, `window.__SKY__ = { phase: ${String(phase)}, into: ${String(into)} }`);
const natural = (page: Page): Promise<unknown> => run(page, `window.__SKY__ = undefined`);

async function note(page: Page, label: string): Promise<void> {
  await framesN(page, 3);
  const a = await run<{ lightAlpha: number }>(page, 'window.__TTE__.arena.ambientWeather()');
  const chip = await run<string[]>(page, `window.__TTE__.arena.hudTextSizes().map((t) => t.text).filter((t) => /favoured|balance/i.test(t))`);
  console.log(`${label} alpha=${a.lightAlpha.toFixed(3)} chip=${chip.join('|')}`);
}

async function shot(page: Page, name: string, settle = 3): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await framesN(page, settle);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  expect(png.length).toBeGreaterThan(2000);
}

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?${query}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  const t = await run<{ stage: number } | undefined>(page, 'window.__TTE__.arena.terrain()');
  const root = await run<string>(page, 'JSON.stringify(document.documentElement.dataset)');
  console.log(`open ${query} stage=${String(t?.stage)} root=${root}`);
  return errors;
}

/** A trap, the stage hazard warning, a projectile and the foe's ground shock box, all on one paused frame. */
async function telegraphs(page: Page): Promise<void> {
  await step(page, 91);
  const cs = await run<{ id: number; x: number; y: number }[]>(page, 'window.__TTE__.arena.characters()');
  console.log(`chars ${JSON.stringify(cs)}`);
  const [a, b] = cs;
  if (a && b) {
    await run(page, `window.__TTE__.arena.place(${String(a.id)}, 500, ${String(a.y)}, 1)`);
    await run(page, `window.__TTE__.arena.place(${String(b.id)}, 800, ${String(b.y)}, 3)`);
  }
  await step(page, 2, 64, 0);
  await step(page, 40);
  if (a) await run(page, `window.__TTE__.arena.place(${String(a.id)}, 640, ${String(a.y)}, 1)`);
  let warned = false;
  for (let i = 0; i < 24 && !warned; i++) {
    await step(page, 20);
    await framesN(page, 2);
    const h = await run<{ phase: string }[] | undefined>(page, 'window.__TTE__.arena.hazard()');
    warned = h?.[0]?.phase === 'warn';
  }
  await step(page, 1, 16, 32);
  await step(page, 6);
  await framesN(page, 3);
  const dz = await run(page, 'JSON.stringify(window.__TTE__.arena.dangerZones ? window.__TTE__.arena.dangerZones() : null)');
  console.log(`telegraphs warned=${String(warned)} danger=${String(dz)}`);
}

test('earth stage: the natural change, telegraphs in every phase, crossfades and weather', async ({ page }) => {
  test.setTimeout(900_000);
  // Natural clock first (no override): the demo seed changes phase at game tick 750.
  let errors = await open(page, 'ff=arenaDemo,arcade&manual=1');
  await step(page, 700);
  for (let n = 700; n <= 960; n += 20) {
    await note(page, `natural stepped=${String(n)}`);
    if (n === 740 || n === 820 || n === 920) await shot(page, `natural-${String(n)}`);
    await step(page, 20);
  }
  expect(errors).toEqual([]);
  errors = await open(page, 'ff=arenaDemo,arcade&manual=1');
  await telegraphs(page);
  for (const p of PHASES) {
    await sky(page, p);
    await note(page, `earth phase ${String(p)}`);
    await shot(page, `earth-p${String(p)}`);
  }
  for (const p of [0, 3, 4, 6]) {
    for (const into of INTO) {
      await sky(page, p, into);
      await note(page, `fade into ${String(p)} tick ${String(into)}`);
      await shot(page, `fade-p${String(p)}-t${String(into < 0 ? 'prev' : into)}`);
    }
  }
  for (const kind of [1, 2, 3, 4, 5]) {
    await run(page, `window.__TTE__.arena.setWeather(${String(kind)}, 0)`);
    await step(page, kind === 1 ? 160 : 3);
    for (const p of [0, 2, 4, 6, 7]) {
      await sky(page, p);
      await shot(page, `weather-k${String(kind)}-p${String(p)}`, 12);
    }
  }
  await natural(page);
  expect(errors).toEqual([]);
});

test('void stage in every phase', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = await open(page, 'ff=arenaDemo,arcade&manual=1&foe=eternal-void');
  await telegraphs(page);
  for (const p of PHASES) {
    await sky(page, p);
    await note(page, `void phase ${String(p)}`);
    await shot(page, `void-p${String(p)}`);
  }
  expect(errors).toEqual([]);
});

test('high contrast: earth, void and fire', async ({ page }) => {
  test.setTimeout(700_000);
  await page.emulateMedia({ contrast: 'more', reducedMotion: 'no-preference' });
  let errors = await open(page, 'ff=arenaDemo,arcade&manual=1');
  await telegraphs(page);
  for (const p of PHASES) {
    await sky(page, p);
    await note(page, `hc earth phase ${String(p)}`);
    await shot(page, `hc-earth-p${String(p)}`);
  }
  expect(errors).toEqual([]);
  errors = await open(page, 'ff=arenaDemo,arcade&manual=1&foe=eternal-void');
  await telegraphs(page);
  for (const p of [2, 4, 6]) {
    await sky(page, p);
    await shot(page, `hc-void-p${String(p)}`);
  }
  expect(errors).toEqual([]);
  errors = await open(page, 'ff=arenaDemo,arcade&manual=1&seed=7');
  await telegraphs(page);
  for (const p of [0, 2, 4, 6]) {
    await sky(page, p);
    await shot(page, `hc-fire-p${String(p)}`);
  }
  expect(errors).toEqual([]);
});

test('reduced motion switches the sky at once', async ({ page }) => {
  test.setTimeout(400_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await open(page, 'ff=arenaDemo,arcade&manual=1');
  await telegraphs(page);
  for (const [p, into] of [[3, 200], [4, -1], [4, 1], [4, 75], [4, 200], [6, 200], [0, 200]] as const) {
    await sky(page, p, into);
    await note(page, `reduced p${String(p)} into ${String(into)}`);
    await shot(page, `rm-p${String(p)}-t${String(into < 0 ? 'prev' : into)}`);
  }
  expect(errors).toEqual([]);
});

test('2v2 team fight in every phase', async ({ page }) => {
  test.setTimeout(500_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(`(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await framesN(page, 2);
  const assist = 1 << 17;
  await step(page, 1, assist, assist);
  await step(page, 30);
  await step(page, 3, 16, 16);
  const cs = await run(page, 'JSON.stringify(window.__TTE__.arena.characters())');
  console.log(`2v2 chars ${String(cs)}`);
  for (const p of PHASES) {
    await sky(page, p);
    await note(page, `2v2 phase ${String(p)}`);
    await shot(page, `team-p${String(p)}`);
  }
  expect(errors).toEqual([]);
});
