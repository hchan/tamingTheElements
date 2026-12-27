import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY picture job (archon-luminance-sim-slot go-live branch), removed again before the branch is finished.
// Long gate: pictures only.

const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const SUPER = 1 << 13;
const ASSIST = 1 << 17;
const INTRO = 91;
const KO_TO_RESULT = 150;

interface Char { id: number; x: number; y: number; hp: number; maxHp: number }

const run = <T = unknown>(page: Page, code: string): Promise<T> => page.evaluate<T>(code);
const step = (page: Page, n: number, a = 0, b = 0): Promise<unknown> => run(page, `window.__TTE__.arena.step(${String(n)}, [${String(a)}, ${String(b)}])`);
const chars = (page: Page): Promise<Char[]> => run<Char[]>(page, 'window.__TTE__.arena.characters()');
const chip = (page: Page): Promise<string> =>
  run<string>(page, `window.__TTE__.arena.hudTextSizes().map((t) => t.text).filter((t) => /favoured|balance/i.test(t)).join('|')`);
const banner = (page: Page): Promise<string> => run<string>(page, `window.__TTE__.arena.rounds().then((r) => String(r?.main ?? ''))`);
const alive = (page: Page): Promise<unknown> => run(page, `(() => { const a = window.__TTE__.arena; for (const c of a.characters()) a.setHp(c.id, c.maxHp); })()`);
const place = (page: Page, id: number, x: number, y: number, dir: number): Promise<unknown> =>
  run(page, `window.__TTE__.arena.place(${String(id)}, ${String(x)}, ${String(y)}, ${String(dir)})`);

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await framesN(page, 3);
  const info = await run<{ lightAlpha: number }>(page, 'window.__TTE__.arena.ambientWeather()');
  console.log(`${name} chip=[${await chip(page)}] banner=${await banner(page)} alpha=${info.lightAlpha.toFixed(3)}`);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  expect(png.length).toBeGreaterThan(2000);
}

/** Steps `n` game ticks in slices, topping up health so no round ends on the way. */
async function fight(page: Page, n: number): Promise<void> {
  for (let done = 0; done < n; done += 40) {
    await alive(page);
    await step(page, Math.min(40, n - done));
  }
  await alive(page);
}

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function demo(page: Page, query: string): Promise<void> {
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&${query}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
}

interface Pick { seed?: number; stage?: 'Water' | 'Air'; team?: '2'; hero?: string; partner?: string; foe?: string }

async function versus(page: Page, pick: Pick): Promise<void> {
  // The first-run hint would dismiss itself on a wall-clock timer; hold it so it can be closed on purpose.
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a); })()`);
  await page.goto(`/?manual=1&seed=${String(pick.seed ?? 12)}&ff=arcade#arcade`);
  if (pick.team) await page.getByLabel('Team').selectOption(pick.team);
  if (pick.stage) await page.getByRole('radio', { name: pick.stage, exact: true }).click();
  if (pick.hero) await page.getByLabel('Your race').selectOption(pick.hero);
  if (pick.partner) await page.getByLabel('Your partner (2v2)').selectOption(pick.partner);
  if (pick.foe) await page.getByLabel('AI race').selectOption(pick.foe);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 5);
  const hint = page.locator('#firstRunHint:not(.firstRunWait)');
  await hint.waitFor({ state: 'attached', timeout: 30_000 }).catch(() => { console.log('no first-run hint'); });
  const got = page.getByRole('button', { name: 'Got it' });
  if (await got.isVisible()) await got.click();
  const stage = await run<{ stage: number } | undefined>(page, 'window.__TTE__.arena.terrain()');
  const root = await run<string>(page, 'JSON.stringify(document.documentElement.dataset)');
  console.log(`versus ${JSON.stringify(pick)} stage=${String(stage?.stage)} root=${root}`);
}

/** Puts the two leads face to face in the open, so both read in the picture. */
async function faceOff(page: Page, y?: number): Promise<void> {
  const cs = await chars(page);
  const me = cs[0];
  const foe = cs[cs.length - 1];
  if (!me || !foe) return;
  await place(page, me.id, 470, y ?? me.y, 0);
  await place(page, foe.id, 810, y ?? foe.y, 4);
}

for (const stage of ['Water', 'Air'] as const) {
  test(`high contrast: ${stage} stage, chip and fighters`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.emulateMedia({ contrast: 'more' });
    const errors = watch(page);
    await versus(page, { stage });
    await fight(page, 200);
    await faceOff(page);
    await step(page, 2);
    await shot(page, `30-hc-${stage.toLowerCase()}-a`);
    await fight(page, 750);
    await faceOff(page);
    await step(page, 2);
    await shot(page, `31-hc-${stage.toLowerCase()}-b`);
    expect(errors).toEqual([]);
  });
}

test('high contrast: the Void', async ({ page }) => {
  test.setTimeout(400_000);
  await page.emulateMedia({ contrast: 'more' });
  const errors = watch(page);
  await demo(page, 'foe=eternal-void&seed=12');
  await fight(page, 200);
  await faceOff(page);
  await step(page, 2);
  await shot(page, '32-hc-void');
  expect(errors).toEqual([]);
});

test('reduced motion: before and after a phase change', async ({ page }) => {
  test.setTimeout(500_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = watch(page);
  await demo(page, 'seed=12');
  await fight(page, 700);
  await faceOff(page);
  await step(page, 2);
  const first = await chip(page);
  let changed = false;
  for (let i = 0; i < 80 && !changed; i++) {
    await shot(page, '33-rm-before');
    await alive(page);
    await step(page, 4);
    await framesN(page, 2);
    changed = (await chip(page)) !== first && (await chip(page)) !== '';
  }
  expect(changed, 'the chip names a new phase').toBe(true);
  await shot(page, '34-rm-after');
  await fight(page, 200);
  await shot(page, '35-rm-later');
  expect(errors).toEqual([]);
});

test('2v2: the called partner on screen and the chip', async ({ page }) => {
  test.setTimeout(500_000);
  const errors = watch(page);
  await versus(page, { team: '2', hero: 'sindarosa', partner: 'curomo', foe: 'fiara' });
  await fight(page, 200);
  await faceOff(page);
  await alive(page);
  await step(page, 1, ASSIST, 0);
  for (const [n, name] of [[12, '36-team-call-a'], [18, '37-team-call-b'], [30, '38-team-call-c']] as const) {
    await alive(page);
    await step(page, n);
    console.log(`team chars ${JSON.stringify(await chars(page))} tag=${await run<string>(page, 'JSON.stringify(window.__TTE__.arena.tag() ?? null)')}`);
    await shot(page, name);
  }
  expect(errors).toEqual([]);
});

/** Ends round 1 with the given rounds already won, then walks to the next round's intro. */
async function toNextIntro(page: Page, won: readonly [number, number], everyone: boolean, label: string): Promise<void> {
  await step(page, INTRO);
  await run(page, `(() => { const a = window.__TTE__.arena; a.setRoundsWon(${String(won[0])}, ${String(won[1])}); const cs = a.characters(); for (const c of ${everyone ? 'cs' : 'cs.slice(0, 1)'}) a.setHp(c.id, 0); a.step(1); })()`);
  await step(page, KO_TO_RESULT);
  await step(page, 20);
  await shot(page, label);
  await step(page, 40);
}

for (const [name, won, everyone, words] of [['39-final', [1, 0], false, 'FINAL ROUND'], ['42-sudden', [1, 1], true, 'SUDDEN DEATH']] as const) {
  test(`${words}: the chip hides behind the name cards and comes back`, async ({ page }) => {
    test.setTimeout(400_000);
    const errors = watch(page);
    await versus(page, {});
    await toNextIntro(page, won, everyone, `${name}-0-result`);
    expect(await banner(page)).toBe(words);
    await step(page, 5);
    await shot(page, `${name}-a-intro-early`);
    expect(await chip(page), 'no chip behind the name cards').toBe('');
    await step(page, 35);
    await shot(page, `${name}-b-intro-mid`);
    await alive(page);
    await step(page, 80);
    await shot(page, `${name}-c-after`);
    expect(await chip(page), 'the chip is back').not.toBe('');
    expect(errors).toEqual([]);
  });
}

for (const [name, y] of [['45-super-floor', 560], ['46-super-mid', 360], ['47-super-high', 180]] as const) {
  test(`super banner over fighters at y ${String(y)}: the chip`, async ({ page }) => {
    test.setTimeout(400_000);
    const errors = watch(page);
    await versus(page, { hero: 'fiara', foe: 'pax' });
    await fight(page, 200);
    await faceOff(page, y);
    await run(page, 'window.__TTE__.arena.setMeter(0, 1000)');
    await step(page, 1, SUPER, 0);
    await framesN(page, 30);
    for (const [n, at] of [[4, 'a'], [14, 'b'], [30, 'c']] as const) {
      await step(page, n);
      await shot(page, `${name}-${at}`);
    }
    await fight(page, 150);
    await shot(page, `${name}-d-gone`);
    expect(await chip(page), 'the chip is back after the banner').not.toBe('');
    expect(errors).toEqual([]);
  });
}
