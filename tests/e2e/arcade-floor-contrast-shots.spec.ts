import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Floor-contrast shots (ideas/done/floor-contrast-per-element-shots.md): the fixed-tick shots of headless-fixed-tick-shots.spec.ts
// go through the arcade stage pick, so each element's real tile floor is behind the hero. The hero calls its own weather to swap the
// stage (as arcade-stage-floors.spec.ts), then banner-free idle and super shots are taken at exact ticks (manual=1 holds the sim).
// Shots go to .scratch/floor-contrast/ (or $SHOT_DIR) and are attached. Long gate (visual, no @smoke).
const WEATHER = 1 << 14;
const SUPER = 1 << 13;
const CASES: ReadonlyArray<readonly [string, string, number]> = [['fire', 'sindarosa', 1], ['water', 'curomo', 2], ['air', 'echo', 4], ['earth', 'rokcore', 3]];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/floor-contrast';
// locator.screenshot waits for the element's box to be unchanged over two animation frames ("element to be stable"), which stalled to the
// 60 s timeout once on the fire stage under load. The sim is held (manual=1) and the callers wait two frames first, so clip the page instead.
async function canvasShot(page: Page, path: string): Promise<Buffer> {
  const box = await page.locator('#game canvas').boundingBox();
  if (!box) throw new Error('no #game canvas box');
  return page.screenshot({ path, clip: box });
}
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

// Cost (e2e-floor-contrast-rotate-1222): each element case boots the arcade and takes SwiftShader shots (about 80 s each). By default
// only ONE of the four runs per night, rotating by UTC day as hero-portrait-shot.spec.ts does, so every element is checked at least
// once every 4 nights (the earth case keeps the trap-telegraph shots). TTE_E2E_FLOOR_FULL=1 or SHOT_DIR runs all four.
const FULL = process.env['TTE_E2E_FLOOR_FULL'] === '1' || process.env['SHOT_DIR'] !== undefined;
const SLOT = Number(process.env['TTE_E2E_FLOOR_SLOT'] ?? Math.floor(Date.now() / 86_400_000) % CASES.length);
CASES.forEach(([element, hero, stage], i) => {
  if (!FULL && i !== SLOT) return;
  test(`floor contrast shots on the arcade ${element} stage`, async ({ page }, info) => {
    test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
    await page.evaluate(FRAMES);
    const t = await page.evaluate<{ stage: number; backdrop: string } | undefined>('window.__TTE__.arena.terrain()');
    expect(t).toMatchObject({ stage, backdrop: element });
    mkdirSync(DIR, { recursive: true });
    const shot = async (name: string): Promise<void> => {
      await page.evaluate(FRAMES);
      const png = await canvasShot(page, `${DIR}/${name}-${element}.png`);
      await info.attach(`${name}-${element}`, { body: png, contentType: 'image/png' });
      expect(png.length).toBeGreaterThan(2000);
    };
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 500, 360, 0); a.place(f.id, 900, 360, 4); a.step(150, [0, 0]); })()`);
    await shot('idle');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); a.step(15, [0, 0]); })()`);
    await shot('super');
    if (element === 'earth') {
      // Telegraph readability on the sand floor: lay a trap as trap-art.spec.ts does, then shoot it arming and armed.
      type Laid = readonly { kind: number; label: string }[] | undefined;
      await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 700, 360, 0); a.place(f.id, 1700, 360, 4); a.step(120, [0, 0]); })()`); // let the super and its lockout end first
      const gotIt = page.getByRole('button', { name: 'Got it' });
      if (await gotIt.isVisible()) await gotIt.click();
      await page.keyboard.down('KeyZ');
      await page.evaluate('window.__TTE__.arena.stepLive(1)');
      await page.keyboard.up('KeyZ');
      await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m] = a.characters(); a.place(m.id, 520, 560, 0); })()`);
      await page.evaluate('window.__TTE__.arena.stepLive(14)');
      await page.evaluate(FRAMES);
      const arming = await page.evaluate<Laid>('window.__TTE__.arena.traps()');
      expect(arming?.length).toBeGreaterThan(0); // a telegraph is in view before the shot
      expect(arming?.[0]?.kind).toBe(stage);
      expect(arming?.[0]?.label).toContain('arming');
      await shot('trap-arming');
      await page.evaluate('window.__TTE__.arena.stepLive(30)');
      await page.evaluate(FRAMES);
      const armed = await page.evaluate<Laid>('window.__TTE__.arena.traps()');
      expect(armed?.length).toBeGreaterThan(0);
      expect(armed?.[0]?.label).not.toContain('arming');
      await shot('trap-armed');
    }
    expect(errors).toEqual([]);
  });
});

// Border / veil tuning shots (ideas/done/terrain-border-and-veil-tuning-shots.md): the same idle tick per stage with the
// patch border on and off, and the air stage with the veil at 0 / 0.32 / 0.5 (dev/test-only window.__TTE_TERRAIN_TUNE__).
// The veil shots are their own test: five shots in one air test took 57 s on the PC (limit 60 s); now each test takes 2 or 3.
const TUNE_DIR = process.env['SHOT_DIR'] ?? '.scratch/terrain-tuning';
const VEILS = [0, 0.32, 0.5];
type Tune = [string, { border: boolean; veil?: number }];
async function tuningShots(page: Page, info: TestInfo, element: string, hero: string, stage: number, variants: Tune[]): Promise<void> {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(hero);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await page.evaluate(FRAMES);
  expect(await page.evaluate<{ stage: number } | undefined>('window.__TTE__.arena.terrain()')).toMatchObject({ stage });
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 500, 360, 0); a.place(f.id, 900, 360, 4); a.step(150, [0, 0]); })()`);
  mkdirSync(TUNE_DIR, { recursive: true });
  for (const [name, tune] of variants) {
    await page.evaluate(`window.__TTE_TERRAIN_TUNE__ = ${JSON.stringify(tune)}`);
    await page.evaluate(FRAMES);
    await page.evaluate(FRAMES);
    const png = await canvasShot(page, `${TUNE_DIR}/${element}-${name}.png`);
    await info.attach(`${element}-${name}`, { body: png, contentType: 'image/png' });
    expect(png.length).toBeGreaterThan(2000);
  }
  expect(errors).toEqual([]);
}
// Cost (e2e-floor-border-rotate-1222): the four border cases (30-52 s each) rotate by the same UTC-day SLOT as the floor cases above, so
// each element's border on/off pair runs once every 4 nights. Kept daily: the veil test (it sets border: true on the air stage, so the
// tuning hook stays exercised), the gale test (the only coverage of the GALE_WARN outline shot), and arcade-stage-floors.spec.ts
// (the stage swap per element). TTE_E2E_FLOOR_FULL=1 or SHOT_DIR runs all four.
CASES.forEach(([element, hero, stage], i) => {
  test(`border tuning shots on the arcade ${element} stage`, async ({ page }, info) => {
    if (!FULL && i !== SLOT) test.skip(true, `rotated: runs on UTC-day slot ${String(i)} (TTE_E2E_FLOOR_FULL=1 runs all)`);
    test.setTimeout(180_000);
    await tuningShots(page, info, element, hero, stage, [['border-on', { border: true }], ['border-off', { border: false }]]);
  });
});
test('veil tuning shots on the arcade air stage', async ({ page }, info) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load (nightly 2026-12-16)
  await tuningShots(page, info, 'air', 'echo', 4, VEILS.map((v): Tune => [`veil-${String(v)}`, { border: true, veil: v }]));
});

// Gale border shot (ideas/done/arena-floor-art-r2-minors-rest.md item 4): the air stage's gust warning half way through, the 3 px
// outline and dark underlay (GALE_WARN) over the real air floor with Echo on it. Visual review set, long gate (no @smoke).
test('gale telegraph border shot on the arcade air stage', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('echo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await page.evaluate(FRAMES);
  expect(await page.evaluate<{ stage: number } | undefined>('window.__TTE__.arena.terrain()')).toMatchObject({ stage: 4 });
  let warn: { kind: number; phase: string } | undefined;
  for (let i = 0; i < 160 && !(warn?.kind === 4 && warn.phase === 'warn'); i++) {
    await page.evaluate('window.__TTE__.arena.step(10, [0, 0])');
    await page.evaluate(FRAMES);
    warn = (await page.evaluate<readonly { kind: number; phase: string }[] | undefined>('window.__TTE__.arena.hazard()'))?.[0];
  }
  expect(warn).toMatchObject({ kind: 4, phase: 'warn' });
  await page.evaluate('window.__TTE__.arena.step(25, [0, 0])'); // the gust warning is 50 ticks: half way, the outline has firmed up
  await page.evaluate(FRAMES);
  mkdirSync(DIR, { recursive: true });
  const png = await canvasShot(page, `${DIR}/gale-border-air.png`);
  await info.attach('gale-border-air', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
